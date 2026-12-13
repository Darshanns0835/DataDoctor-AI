import { randomUUID } from 'node:crypto'
import { rm } from 'node:fs/promises'
import { uploads, location } from './uploads.js'
import { answer } from './guide.js'
import { jobs } from './jobs.js'
import { z } from 'zod'
import { records } from './models.js'

export async function engine(action, raw, options, history = []) {
  const response = await fetch(
    'http://127.0.0.1:' + (process.env.ML_PORT || 8001) + '/run',
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-internal': process.env.ML_SECRET,
      },
      body: JSON.stringify({
        action,
        ...(raw.token || raw.projectId ? raw : { raw: raw.toString('base64') }),
        options,
        history,
      }),
    },
  )
  if (!response.ok)
    throw Object.assign(Error('Invalid dataset'), { status: 422 })
  return response.json()
}
export function install(routes, store, load) {
  jobs(routes, raw, engine)
  routes.post('/explore', async (req, res) => {
    const { name, sheet, history } = req.project.state
    const params = z
      .object({
        x: z.string(),
        y: z.string(),
        dates: z.boolean(),
        query: z.string().max(120),
      })
      .parse(req.body)
    res.json(
      await engine(
        'explore',
        await raw(req),
        { ...params, name, sheet },
        history,
      ),
    )
  })
  routes.post('/advanced', async (req, res) => {
    const { name, sheet, history } = req.project.state
    res.json(
      await engine(
        'advanced',
        await raw(req),
        { name, sheet, method: req.body.method },
        history,
      ),
    )
  })
  routes.get('/download/:id/:part', async (req, res) => {
    const id = z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .parse(req.params.id)
    const part = z
      .enum([
        'experiment.ipynb',
        'train_model.py',
        'config.json',
        'cleaned.csv',
        'report.html',
        'model.joblib',
        'project.zip',
      ])
      .parse(req.params.part)
    const exp = await records.experiments.findOne({ ...req.scope, _id: id })
    const artifact = await records.artifacts.findOne({
      ...req.scope,
      'data.experiment': id,
    })
    if (!exp?.data.report || !artifact) return res.sendStatus(404)
    const bytes = await load(req.project, artifact.file)
    res.attachment(part)
    if (part === 'model.joblib') return res.send(bytes)
    const { name, sheet, history } = req.project.state
    const opts = { name, sheet, result: exp.data }
    if (part === 'project.zip') {
      opts.model = bytes.toString('base64')
      opts.experiments = await records.experiments.find(
        req.scope,
        'data createdAt',
      )
      opts.decisions = await records.decisions.find(req.scope, 'data createdAt')
      const zipId = randomUUID()
      const path = location(req.project, zipId)
      try {
        await engine('export', { ...(await raw(req)), zipId }, opts, history)
        await new Promise((ok, fail) =>
          res.download(path, 'project.zip', (err) => (err ? fail(err) : ok())),
        )
      } finally {
        await rm(path, { force: true })
      }
      return
    } else opts.part = part
    const out = await engine('export', await raw(req), opts, history)
    res.send(out.zip ? Buffer.from(out.zip, 'base64') : out.content)
  })
  routes.post('/guide', async (req, res) => {
    const exp = await records.experiments
      .findOne({ ...req.scope, 'data.report': { $exists: true } })
      .sort('-createdAt')
    res.json(
      await answer(
        req.project.state.summary,
        exp?.data.report,
        req.body.question,
      ),
    )
  })
  routes.post('/predict', async (req, res) => {
    const id = z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .parse(req.body.id)
    const artifact = await records.artifacts.findOne({
      ...req.scope,
      'data.experiment': id,
    })
    const exp = await records.experiments.findOne({ ...req.scope, _id: id })
    if (!artifact || !exp?.data.report) return res.sendStatus(404)
    res.json(
      await engine('predict', await load(req.project, artifact.file), {
        report: exp.data.report,
        items: req.body.items,
      }),
    )
  })
  routes.post('/finalize', async (req, res) => {
    const { id, index } = z
      .object({
        id: z.string().regex(/^[a-f0-9]{24}$/),
        index: z.number().int().nonnegative(),
      })
      .parse(req.body)
    const exp = await records.experiments.findOneAndUpdate(
      {
        ...req.scope,
        _id: id,
        'data.lock': { $exists: false },
        ['data.board.' + index]: { $exists: true },
      },
      { $set: { 'data.lock': index } },
      { returnDocument: 'after' },
    )
    if (!exp) return res.sendStatus(409)
    const { name, sheet } = req.project.state
    const previous = await records.decisions.findOne({
      ...req.scope,
      'data.mode': 'test',
    })
    const reused =
      !!previous ||
      (await records.experiments.countDocuments({
        ...req.scope,
        'data.lock': { $exists: true },
      })) > 1
    await records.decisions.create({
      ...req.scope,
      data: { mode: 'test', experiment: id },
    })
    const { report, model } = await engine('finalize', await raw(req), {
      name,
      sheet,
      result: exp.data,
      index,
    })
    const file = await store(req.project, Buffer.from(model, 'base64'))
    await records.artifacts.create({
      ...req.scope,
      file,
      data: { experiment: id },
    })
    exp.data = { ...exp.data, report: { ...report, reused } }
    await exp.save()
    res.json({ _id: id, data: exp.data })
  })
  async function raw(req) {
    const original = await records.versions.findOne({
      ...req.scope,
      'data.index': 0,
    })
    if (!original)
      throw Object.assign(Error('Missing dataset'), { status: 409 })
    return {
      projectId: req.project.id,
      fileId: original.file,
      sourceId: original.data.original || original.file,
    }
  }
  routes.delete('/experiments/:id', async (req, res) => {
    const id = z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .parse(req.params.id)
    if (req.body?.confirm !== id) return res.sendStatus(400)
    const exp = await records.experiments.findOneAndDelete({
      ...req.scope,
      _id: id,
      $or: [
        { 'data.lock': { $exists: false } },
        { 'data.report': { $exists: true } },
      ],
    })
    if (!exp) return res.sendStatus(404)
    const artifact = await records.artifacts.findOneAndDelete({
      ...req.scope,
      'data.experiment': id,
    })
    if (artifact)
      await rm(location(req.project, artifact.file), { force: true })
    await records.jobs.deleteMany({ ...req.scope, 'data.experiment': id })
    res.json({})
  })
  routes.post('/clean', async (req, res) => {
    const p = req.project,
      s = p.state
    const { mode, change, revision, version, changes, offset, limit } = z
      .object({
        offset: z.number().int().min(0).max(20000).default(0),
        limit: z
          .union([z.literal(10), z.literal(25), z.literal(50)])
          .default(10),
        version: z.number().int().nonnegative().optional(),
        changes: z
          .array(z.object({ method: z.string(), column: z.string() }))
          .min(1)
          .max(50)
          .optional(),
        mode: z.enum([
          'preview',
          'approve',
          'undo',
          'restore',
          'batch',
          'review',
        ]),
        revision: z.number(),
        change: z.object({ method: z.string(), column: z.string() }).optional(),
      })
      .parse(req.body)
    if (revision !== p.__v) return res.sendStatus(409)
    const bytes = await raw(req)
    if (['preview', 'approve'].includes(mode) && !change)
      return res.sendStatus(400)
    if (['batch', 'review'].includes(mode) && !changes)
      return res.sendStatus(400)
    if (mode === 'review' && s.history.length + changes.length > 100)
      return res.sendStatus(400)
    if (mode === 'preview' || mode === 'review')
      return res.json(
        await engine(
          'preview',
          bytes,
          {
            name: s.name,
            sheet: s.sheet,
            change,
            changes: mode === 'review' ? changes : undefined,
            offset,
            limit,
          },
          s.history,
        ),
      )
    if (mode === 'undo' && !s.history.length) return res.sendStatus(400)
    let history
    if (mode === 'restore') {
      if (version == null || version >= revision) return res.sendStatus(400)
      const previous = await records.versions.findOne({
        ...req.scope,
        'data.index': version,
      })
      if (!previous) return res.sendStatus(404)
      history = previous.data.history || []
    } else if (mode === 'batch') {
      if (!changes) return res.sendStatus(400)
      history = [...s.history, ...changes]
    } else
      history =
        mode === 'undo' ? s.history.slice(0, -1) : [...s.history, change]
    if (history.length > 100) return res.sendStatus(400)
    const summary = await engine(
      'inspect',
      bytes,
      { name: s.name, sheet: s.sheet },
      history,
    )

    const updated = await p.constructor.findOneAndUpdate(
      { _id: p.id, owner: req.owner, __v: revision },
      { $set: { state: { ...s, summary, history } }, $inc: { __v: 1 } },
      { returnDocument: 'after' },
    )
    if (!updated) return res.sendStatus(409)
    await records.decisions.create({
      ...req.scope,
      data: { mode, change, revision, version, changes },
    })
    await records.versions.create({
      ...req.scope,
      data: { index: revision + 1, history },
    })
    res.json(updated)
  })
  uploads(routes, engine)
  routes.get('/original', async (req, res) => {
    const v = await records.versions.findOne({ ...req.scope, 'data.index': 0 })
    if (!v) return res.sendStatus(404)
    res.download(
      location(req.project, v.data.original || v.file),
      req.project.state.name,
    )
  })
  routes.post('/page', async (req, res) => {
    const { name, sheet, history } = req.project.state
    const params = z
      .object({
        offset: z.number().int().nonnegative(),
        sort: z.string(),
        desc: z.boolean(),
        query: z.string().max(120),
      })
      .parse(req.body)
    res.json(
      await engine('page', await raw(req), { ...params, name, sheet }, history),
    )
  })
  routes.post('/demo', async (req, res) =>
    res.json(await engine('demo', Buffer.alloc(0), { seed: req.body.seed })),
  )
}
