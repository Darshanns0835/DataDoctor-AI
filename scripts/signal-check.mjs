import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import net from 'node:net'
const env = {
  ...process.env,
  DD_TEST: '1',
  CLIENT_PORT: '15174',
  PORT: '13001',
  ML_PORT: '18001',
}
async function listening(port) {
  return new Promise((resolve) => {
    const probe = net.connect(port, '127.0.0.1', () => {
      probe.destroy()
      resolve(true)
    })
    probe.on('error', () => resolve(false))
  })
}
for (const signal of ['SIGINT', 'SIGTERM']) {
  const ports = [15174, 13001, 18001]
  for (const port of ports) assert.equal(await listening(port), false)
  const supervisor = spawn(process.execPath, ['scripts/dev.mjs'], {
    env,
    stdio: 'inherit',
  })
  const exit = once(supervisor, 'exit')
  try {
    let ready = false
    for (let i = 0; i < 60 && supervisor.exitCode === null; i++) {
      ready = await fetch('http://127.0.0.1:15174/api/ready', {
        signal: AbortSignal.timeout(1500),
      }).then(
        (r) => r.ok,
        () => false,
      )
      if (ready) break
      await sleep(500)
    }
    assert(ready)
  } finally {
    if (supervisor.exitCode === null) supervisor.kill(signal)
  }
  assert.deepEqual(await exit, [0, null])
  for (const port of ports) assert.equal(await listening(port), false)
  console.log(signal, 'released all three test ports')
}
