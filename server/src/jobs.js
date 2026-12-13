import { spawn, execFileSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { records } from './models.js'
import { location } from './uploads.js'
import { z } from 'zod'

const queue = []
let active
const config = z.object({
  folds: z.number().int().min(2).max(5).optional(),
  seed: z.number().int().min(0).max(1000000).optional(),
  budget: z.number().int().min(10).max(120).optional(),
  target: z.string(),
  task: z.enum(['classification', 'regression']),
  exclude: z.array(z.string()),
  group: z.string(),
  time: z.string(),
  fill: z.enum(['mean', 'median']),
  scale: z.boolean(),
  balance: z.boolean(),
  select: z.boolean(),
  interactions: z.boolean(),
  text: z.string(),
  search: z.enum(['grid', 'random']),
  models: z
    .array(z.enum(['Linear', 'Forest', 'Boost', 'Margin', 'Tree', 'Neighbors']))
    .min(1)
    .max(6),
})
async function pump() {
  if (active || !queue.length) return
  const item = (active = queue.shift())
  const { job, scope, read, params } = item
  let timer, monitor
  try {
    const python = execFileSync(
      'conda',
      [
        'run',
        '-n',
        'datadoctor',
        'python',
        '-c',
        'import sys;print(sys.executable)',
      ],
      { encoding: 'utf8' },
    ).trim()
    const ref = await read()
    if (item.cancel) return
    const child = (item.child = spawn(python, ['ml-engine/worker.py'], {
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        OMP_NUM_THREADS: '1',
        OPENBLAS_NUM_THREADS: '1',
        MKL_NUM_THREADS: '1',
        VECLIB_MAXIMUM_THREADS: '1',
      },
    }))
    const exit = new Promise((resolve, reject) => {
      child.once('error', reject)
      child.once('close', resolve)
    })
    const start = Date.now()
    const meta = { models: params.config.models, started: start }
    await job.updateOne({ data: { status: 'running', ...meta } })
    timer = setTimeout(
      () => child.kill('SIGKILL'),
      (params.config.budget || 120) * 1000,
    )
    monitor = setInterval(() => {
      try {
        if (
          Number(execFileSync('ps', ['-o', 'rss=', '-p', String(child.pid)])) >
          1500000
        )
          child.kill('SIGKILL')
      } catch {}
    }, 500)
    child.stderr.pipe(process.stderr, { end: false })
    child.stdin.on('error', () => {})
    child.stdin.end(
      JSON.stringify({
        ...params,
        path: location({ id: ref.projectId }, ref.fileId),
        live: true,
      }),
    )
    let result
    for await (const line of createInterface({ input: child.stdout })) {
      const data = JSON.parse(line)
      if (data.board) result = data
      else
        await job.updateOne({ data: { status: 'running', ...meta, ...data } })
    }
    if ((await exit) !== 0 || !result || item.cancel) throw Error()
    const experiment = await records.experiments.create({
      ...scope,
      data: { ...result, durationMs: Date.now() - start },
    })
    await job.updateOne({ data: { status: 'done', experiment: experiment.id } })
  } catch {
    await job.updateOne({
      data: { status: item.cancel ? 'cancelled' : 'failed' },
    })
  } finally {
    clearTimeout(timer)
    clearInterval(monitor)
    active = null
    void pump()
  }
}
export function jobs(routes, raw, engine) {
  routes.post('/recommend', async (req, res) => {
    const { name, sheet } = req.project.state
    res.json(
      await engine('recommend', await raw(req), {
        name,
        sheet,
        config: config.parse(req.body),
      }),
    )
  })
  routes.post('/train', async (req, res) => {
    const { name, sheet } = req.project.state
    const params = { name, sheet, config: config.parse(req.body) }
    if (queue.length >= 8) return res.sendStatus(429)
    const job = await records.jobs.create({
      ...req.scope,
      data: { status: 'queued' },
    })
    queue.push({ job, scope: req.scope, params, read: () => raw(req) })
    void pump()
    res.json(job)
  })
  routes.post('/cancel', async (req, res) => {
    const item = [active, ...queue].find(
      (i) =>
        i &&
        i.scope.owner === req.owner &&
        i.scope.project === req.project.id &&
        i.job.id === req.body.id,
    )
    if (!item) return res.sendStatus(404)
    item.cancel = true
    if (item === active) item.child?.kill('SIGKILL')
    else queue.splice(queue.indexOf(item), 1)
    await item.job.updateOne({ data: { status: 'cancelled' } })
    res.json({})
  })
}
