import multer from 'multer'
import { mkdir, rename, rm, readdir, stat } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { resolve, join } from 'node:path'
import { z } from 'zod'
import { records } from './models.js'

const root = resolve(process.env.DATA_DIR || 'private-data')
const incoming = join(root, 'incoming')
export const maxMB = z.coerce
  .number()
  .int()
  .min(1)
  .max(500)
  .parse(process.env.MAX_UPLOAD_MB || 250)
const xlsMB = Math.min(
  maxMB,
  z.coerce
    .number()
    .int()
    .min(1)
    .max(20)
    .parse(process.env.MAX_XLS_MB || 20),
)
const workingRows = z.coerce
  .number()
  .int()
  .min(1)
  .max(20000)
  .parse(process.env.MAX_WORKING_ROWS || 20000)
const quota =
  z.coerce
    .number()
    .positive()
    .parse(process.env.MAX_STORAGE_MB || 2000) * 1e6
export const location = (p, file) =>
  join(
    root,
    z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .parse(p.id),
    z.uuid().parse(file),
  )
const storage = multer.diskStorage({
  destination(req, file, cb) {
    mkdir(incoming, { recursive: true, mode: 0o700 }).then(
      () => cb(null, incoming),
      cb,
    )
  },
  filename(req, file, cb) {
    req.temp = join(incoming, randomUUID())
    cb(null, req.temp.split('/').pop())
  },
})
const receive = multer({
  storage,
  limits: { files: 1, fileSize: maxMB * 1e6 + 1, fields: 3, fieldSize: 100 },
  fileFilter(req, file, cb) {
    cb(
      null,
      /^[^/\\\x00-\x1f]{1,200}\.(csv|tsv|json|jsonl|ndjson|xlsx?|parquet)$/i.test(
        file.originalname,
      ),
    )
  },
}).single('file')
let occupied = false
async function usage() {
  let size = 0
  for (const entry of await readdir(root, {
    recursive: true,
    withFileTypes: true,
  }))
    if (entry.isFile())
      size += (await stat(join(entry.parentPath, entry.name))).size
  return size
}
export const limits = (req, res) => res.json({ maxMB, xlsMB, workingRows })
export function uploads(routes, engine) {
  routes.get('/limits', limits)
  for (const action of ['upload', 'sheets'])
    routes.post('/' + action, async (req, res) => {
      const p = req.project
      if (p.state || occupied)
        return res.status(409).json({
          error: p.state
            ? 'This project already has a dataset.'
            : 'Another upload is being processed. Please retry shortly.',
        })
      occupied = true
      const moved = []
      let saved = false
      try {
        await new Promise((ok, fail) =>
          receive(req, res, (e) => (e ? fail(e) : ok())),
        )
        if (!req.file) return res.sendStatus(400)
        const { originalname: name, size, path, filename: token } = req.file
        const sheet = z.coerce
          .number()
          .int()
          .min(0)
          .parse(req.body.sheet || 0)
        if (size > maxMB * 1e6 || (/\.xls$/i.test(name) && size > xlsMB * 1e6))
          return res.sendStatus(413)
        const options = { name, sheet, size }
        if (res.destroyed) return
        // The scanner checks the temporary file between blocks. Never remove a published file.
        const cancel = () => {
          if (!res.writableFinished)
            void rm(path, { force: true }).catch(() => {})
        }
        res.once('close', cancel)
        const scan = await engine(action, { token }, options)
        res.off('close', cancel)
        if (res.destroyed) return
        if (action === 'sheets') return res.json(scan)
        if ((await usage()) > quota)
          return res
            .status(413)
            .json({ error: 'Private storage limit reached.' })
        const work = scan.kept ? path + '.work' : path
        const summary = await engine(
          'inspect',
          { token, working: true, subset: Boolean(scan.kept) },
          options,
        )
        if (res.destroyed) return
        await mkdir(join(root, p.id), { recursive: true, mode: 0o700 })
        async function move(source) {
          const id = randomUUID(),
            dest = location(p, id)
          await rename(source, dest)
          moved.push(dest)
          return id
        }
        const original = await move(path)
        const file = scan.kept ? await move(work) : original
        const state = {
          ...options,
          total: scan.total ?? summary.count,
          sampled: scan.total > scan.kept,
          retained: scan.kept,
          summary,
          history: [],
          uploaded: new Date(),
        }
        const created = await p.constructor.findOneAndUpdate(
          { _id: p.id, owner: req.owner, state: { $exists: false } },
          { $set: { state } },
          { returnDocument: 'after' },
        )
        if (!created) return res.sendStatus(409)
        try {
          await records.versions.create({
            ...req.scope,
            file,
            data: { index: 0, original, ...options },
          })
        } catch (e) {
          await p.constructor.updateOne(
            { _id: p.id, owner: req.owner },
            { $unset: { state: 1 } },
          )
          throw e
        }
        saved = true
        res.json(created)
      } catch (error) {
        if (res.destroyed) return
        if (error.status === 422)
          return res.status(422).json({
            error:
              'Could not read this dataset. Check the format, headers, sheet and processing limits.',
          })
        throw error
      } finally {
        occupied = false
        if (req.temp)
          await Promise.all(
            [req.temp, req.temp + '.work', ...(saved ? [] : moved)].map((f) =>
              rm(f, { force: true }),
            ),
          )
      }
    })
}
