import { limits } from './uploads.js'
import express from 'express'
import { install } from './flow.js'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdir, rm, writeFile, readFile } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import { User, Session, Project, records } from './models.js'

const {
  JWT_SECRET,
  CLIENT_PORT = 5174,
  DATA_DIR = 'private-data',
} = process.env
const id = z.string().regex(/^[a-f0-9]{24}$/)
export const owned = (owner, key) => ({ owner, _id: id.parse(key) })
export const csrf = (method, token, expected) =>
  method === 'GET' || Boolean(token && token === expected)
export const credentials = z.object({
  email: z.email().max(254).toLowerCase(),
  password: z
    .string()
    .min(10)
    .refine((v) => Buffer.byteLength(v) <= 72),
})
const dir = (p) => path.resolve(DATA_DIR, id.parse(p.id))
export async function store(p, bytes) {
  await mkdir(dir(p), { recursive: true, mode: 0o700 })
  const file = randomUUID()
  await writeFile(path.join(dir(p), file), bytes, { mode: 0o600, flag: 'wx' })
  return file
}
export const load = (p, file) =>
  readFile(path.join(dir(p), z.uuid().parse(file)))
export const app = express()
const api = express.Router()
app.use('/api', helmet(), cookieParser(), express.json({ limit: '1mb' }), api)
api.get('/limits', limits)
api.get('/ready', async (req, res) => {
  try {
    const r = await fetch(
      'http://127.0.0.1:' + (process.env.ML_PORT || 8001) + '/health',
      {
        headers: { 'x-internal': process.env.ML_SECRET },
        signal: AbortSignal.timeout(1500),
      },
    )
    if (!r.ok) return res.sendStatus(503)
    await Project.db.db.command({ ping: 1 })
    res.json({ ready: true })
  } catch {
    res.sendStatus(503)
  }
})
api.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (
    req.method !== 'GET' &&
    req.get('origin') !== 'http://127.0.0.1:' + CLIENT_PORT
  )
    return res.sendStatus(403)
  next()
})
const authLimit = rateLimit({ windowMs: 60000, limit: 15 })
for (const action of ['register', 'login'])
  api.post('/' + action, authLimit, async (req, res) => {
    const { email, password } = credentials.parse(req.body)
    let user
    if (action === 'register')
      user = await User.create({ email, hash: await bcrypt.hash(password, 12) })
    else {
      user = await User.findOne({ email })
      if (!user || !(await bcrypt.compare(password, user.hash)))
        return res.sendStatus(401)
    }
    const maxAge = 8 * 3600000
    const session = await Session.create({
      owner: user.id,
      csrf: randomBytes(32).toString('hex'),
      expires: new Date(Date.now() + maxAge),
    })
    res.cookie(
      'dd_session',
      jwt.sign({ sid: session.id }, JWT_SECRET, { expiresIn: '8h' }),
      { httpOnly: true, sameSite: 'strict', maxAge, path: '/api' },
    )
    res.json({ csrf: session.csrf })
  })
api.use(async (req, res, next) => {
  let token
  try {
    token = jwt.verify(req.cookies.dd_session, JWT_SECRET, {
      algorithms: ['HS256'],
    })
  } catch {
    return res.sendStatus(401)
  }
  req.session = await Session.findOne({
    _id: token.sid,
    expires: { $gt: new Date() },
  })
  if (!req.session) return res.sendStatus(401)
  if (!csrf(req.method, req.get('x-csrf'), req.session.csrf))
    return res.sendStatus(403)
  req.owner = req.session.owner
  next()
})
api.get('/session', (req, res) => res.json({ csrf: req.session.csrf }))
api.post('/logout', async (req, res) => {
  await req.session.deleteOne()
  res.clearCookie('dd_session', { path: '/api' }).json({})
})
api.get('/health', async (req, res) => {
  const check = async (url, headers = {}) =>
    fetch('http://127.0.0.1:' + url, {
      headers,
      signal: AbortSignal.timeout(2000),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
  const [db, ml, ai] = await Promise.all([
    Project.db.db.command({ ping: 1 }).catch(() => null),
    check((process.env.ML_PORT || 8001) + '/health', {
      'x-internal': process.env.ML_SECRET,
    }),
    check('11434/api/tags'),
  ])
  res.json({
    Database: !!db?.ok,
    'ML engine': !!ml?.ready,
    'Local AI': !!ai?.models?.some((m) => m.name === 'llama3.2:3b'),
  })
})
api.get('/activity', async (req, res) => {
  const owner = { owner: req.owner }
  const experiments = await records.experiments
    .find(
      owner,
      'project createdAt data.durationMs data.config.task data.config.target data.board data.report.test data.lock',
    )
    .sort('-createdAt')
  const jobs = await records.jobs
    .find(owner, 'project createdAt data.status')
    .sort('-createdAt')
    .limit(10)
  res.json({ experiments, jobs })
})
api.get('/projects', async (req, res) =>
  res.json(
    await Project.find(
      { owner: req.owner },
      'name updatedAt state.name state.size state.uploaded state.total state.sampled state.summary.count state.summary.columns state.summary.quality __v',
    ).sort('-updatedAt'),
  ),
)
api.post('/projects', async (req, res) =>
  res.json(
    await Project.create({
      owner: req.owner,
      name: z.string().trim().min(1).max(80).parse(req.body.name),
    }),
  ),
)
export const routes = express.Router()
api.use(
  '/projects/:id',
  async (req, res, next) => {
    req.project = await Project.findOne(owned(req.owner, req.params.id))
    if (!req.project) return res.sendStatus(404)
    req.scope = { owner: req.owner, project: req.project.id }
    next()
  },
  routes,
)
routes.get('/', (req, res) => res.json(req.project))
routes.delete('/', async (req, res) => {
  if (req.body?.confirm !== req.project.name) return res.sendStatus(400)
  await rm(dir(req.project), { recursive: true, force: true })
  for (const model of Object.values(records)) await model.deleteMany(req.scope)
  await req.project.deleteOne()
  res.json({})
})
for (const [key, model] of Object.entries(records))
  routes.get('/' + key, async (req, res) =>
    res.json(
      await model
        .find(
          req.scope,
          key === 'versions'
            ? 'data.index data.history data.name createdAt'
            : 'data createdAt',
        )
        .sort('-createdAt'),
    ),
  )
install(routes, store, load)
app.use((err, req, res, next) => {
  const status =
    err.code === 'LIMIT_FILE_SIZE'
      ? 413
      : err.name === 'MulterError'
        ? 400
        : err instanceof z.ZodError
          ? 400
          : err.code === 11000
            ? 409
            : err.status || 500
  res.status(status).json({
    error:
      status === 409
        ? 'Already exists'
        : status < 500
          ? 'Check your input'
          : 'Operation failed',
  })
})
