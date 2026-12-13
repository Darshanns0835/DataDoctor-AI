import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'

function run(command, ...args) {
  execFileSync(command, args, { stdio: 'inherit' })
}

const { envs } = JSON.parse(execFileSync('conda', ['env', 'list', '--json']))
const target = ['-n', 'datadoctor']
const create = ['create', ...target, '--override-channels', '-c', 'conda-forge', 'python=3.12', 'pip', '-y']
const python = ['run', ...target, 'python']
const install = [...python, '-m', 'pip', 'install', '--only-binary=:all:', '-r', 'ml-engine/requirements.txt']
const missing = !envs.some(path => path.endsWith('/datadoctor'))
if (missing) {
  run('conda', ...create, '--dry-run')
  run('conda', ...create)
}
run('conda', ...python, '-c', 'import platform,sys; print(sys.prefix,platform.python_version(),platform.machine()); sys.exit(0 if sys.version_info[:2]==(3,12) and platform.machine()=="arm64" and sys.prefix.endswith("/datadoctor") else "Expected datadoctor Python 3.12 arm64")')
run('npm', 'ci', '--dry-run', '--engine-strict', '--ignore-scripts')
run('conda', ...install, '--dry-run')
run('npm', 'ci', '--engine-strict')
run('conda', ...install)
run('conda', ...python, '-m', 'pip', 'check')
if (!existsSync('.env')) {
  const secret = () => randomBytes(32).toString('hex')
  writeFileSync('.env', 'JWT_SECRET=' + secret() + '\nML_SECRET=' + secret() + '\n', { flag: 'wx', mode: 0o600 })
}
