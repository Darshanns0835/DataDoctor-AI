import { spawn, execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
const ready = async () =>
  fetch(
    'http://127.0.0.1:' + (process.env.CLIENT_PORT || 5174) + '/api/ready',
    {
      signal: AbortSignal.timeout(1500),
    },
  ).then(
    (r) => r.ok,
    () => false,
  )
const run = (...args) =>
  execFileSync('npm', ['run', ...args], { encoding: 'utf8' })
assert.match(run('status'), /No active/)
assert(!(await ready()))
const dev = spawn('npm', ['run', 'dev'], { stdio: 'inherit' })
const exit = new Promise((ok) => dev.once('exit', ok))
try {
  for (let i = 0; i < 60 && !(await ready()) && dev.exitCode === null; i++)
    await sleep(500)
  assert.equal(dev.exitCode, null)
  assert(await ready())
  const status = run('status')
  console.log(status)
  assert.match(status, /pids/)
  assert.throws(() => run('dev'), /EADDRINUSE/)
  assert(await ready())
  execFileSync(process.execPath, ['scripts/large-check.mjs'], {
    stdio: 'inherit',
  })
} finally {
  if (dev.exitCode === null && run('status').includes('pids'))
    console.log(run('stop'))
}
assert.equal(await exit, 0)
assert(!(await ready()))
console.log(run('status'))
