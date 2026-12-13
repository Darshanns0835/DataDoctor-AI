import net from 'node:net'
import { spawn, execFileSync } from 'node:child_process'
import { loadEnvFile } from 'node:process'
import { resolve } from 'node:path'
import { chmod, lstat, unlink } from 'node:fs/promises'
loadEnvFile()
const { CLIENT_PORT = '5174', PORT = '3001', ML_PORT = '8001' } = process.env
const ports = [CLIENT_PORT, PORT, ML_PORT].map(Number)
if (
  new Set(ports).size !== 3 ||
  ports.some((p) => !Number.isInteger(p) || p < 1 || p > 65535)
)
  throw Error('Choose three distinct valid ports')
Object.assign(process.env, { CLIENT_PORT, PORT, ML_PORT })
const socket = resolve(
  process.env.DD_TEST ? '.studio-test.sock' : '.studio.sock',
)
// A crashed supervisor can leave a socket even when all ports are free.
async function releaseStaleSocket() {
  const before = await lstat(socket).catch((e) => {
    if (e.code !== 'ENOENT') throw e
  })
  if (!before?.isSocket() || before.uid !== process.getuid()) return
  const refused = await new Promise((resolve) => {
    const probe = net.connect(socket, () => {
      probe.destroy()
      resolve(false)
    })
    probe.once('error', (e) => resolve(e.code === 'ECONNREFUSED'))
  })
  if (!refused) return
  const now = await lstat(socket)
  if (
    now.isSocket() &&
    now.dev === before.dev &&
    now.ino === before.ino &&
    now.ctimeMs === before.ctimeMs
  )
    await unlink(socket)
}
const command = process.argv[2]
if (command) {
  const client = net.connect(socket, () => client.end(command + '\n'))
  client.on('data', (data) => process.stdout.write(data))
  client.on('error', (e) => {
    if (!['ENOENT', 'ECONNREFUSED'].includes(e.code)) throw e
    console.log('No active studio supervisor')
  })
} else {
  const children = []
  let stopping = false
  const control = net.createServer((c) => {
    c.on('error', () => {})
    c.once('data', (data) => {
      if (data.toString().trim() === 'stop') {
        c.end('Stopping studio\n')
        stop(0)
      } else
        c.end(
          JSON.stringify({
            ports,
            pids: children.map((c) => c.pid),
            stopping,
          }) + '\n',
        )
    })
  })
  function stop(code) {
    if (stopping) return
    stopping = true
    process.exitCode = code
    control.close()
    for (const c of children)
      if (c.pid && c.exitCode === null && !c.signalCode) {
        try {
          process.kill(-c.pid, 'SIGTERM')
        } catch (e) {
          if (e.code !== 'ESRCH') throw e
        }
      }
  }
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => stop(0))
  try {
    for (const port of ports)
      await new Promise((ok, fail) => {
        const probe = net.createServer()
        probe
          .once('error', fail)
          .listen(port, '127.0.0.1', () => probe.close(ok))
      })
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
    await releaseStaleSocket()
    if (stopping) process.exit(0)
    await new Promise((ok, fail) =>
      control.once('error', fail).listen(socket, ok),
    )
    await chmod(socket, 0o600)
    for (const [cmd, ...args] of [
      [
        python,
        '-m',
        'uvicorn',
        'app.main:app',
        '--app-dir',
        'ml-engine',
        '--host',
        '127.0.0.1',
        '--port',
        ML_PORT,
      ],
      [process.execPath, 'server/src/index.js'],
      [
        process.execPath,
        'node_modules/vite/bin/vite.js',
        'client',
        '--host',
        '127.0.0.1',
        '--strictPort',
        '--port',
        CLIENT_PORT,
      ],
    ]) {
      if (stopping) break
      const child = spawn(cmd, args, { stdio: 'inherit', detached: true })
      children.push(child)
      child.on('error', (e) => {
        console.error(e.message)
        stop(1)
      })
      child.on('exit', (code) => stop(code ?? 1))
    }
  } catch (e) {
    console.error(e.message)
    stop(1)
  }
}
