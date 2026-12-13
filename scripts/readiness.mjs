import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import bcrypt from 'bcrypt'
import 'vite'

assert.equal(process.arch, 'arm64')
assert(bcrypt.compareSync('probe', bcrypt.hashSync('probe', 4)))
const lock = JSON.parse(readFileSync('package-lock.json')).packages
for (const folder of ['', 'client', 'server']) {
  const pkg = JSON.parse(readFileSync((folder ? folder + '/' : '') + 'package.json'))
  for (const [name, pin] of Object.entries({...pkg.dependencies, ...pkg.devDependencies})) {
    const entry = lock[folder + '/node_modules/' + name] ?? lock['node_modules/' + name]
    assert.equal(entry?.version, pin, name)
  }
}
function check(cmd, ...args) {
  execFileSync(cmd, args, {stdio:'inherit'})
}
check('npm','ls','--depth=0')
check('conda','run','-n','datadoctor','python','-m','pip','check')
check('conda','run','-n','datadoctor','python','-c',`
import platform, sys, pathlib, importlib.metadata as metadata
import fastapi, uvicorn, python_multipart, numpy, pandas, scipy, sklearn, joblib, pyarrow, openpyxl, xlrd, defusedxml, pytest, httpx
print(sys.prefix, platform.python_version(), platform.machine())
if pathlib.Path(sys.prefix).name != "datadoctor" or sys.version_info[:2] != (3,12) or platform.machine() != "arm64":
    raise RuntimeError("Expected datadoctor Python 3.12 arm64")
pins = pathlib.Path("ml-engine/requirements.txt").read_text().splitlines()
for line in pins:
    name, pin = line.split("==")
    if metadata.version(name) != pin:
        raise RuntimeError(line)
print(len(pins), "Python pins verified")
`)
try {
  await mongoose.connect('mongodb://127.0.0.1:27017/datadoctor_ai',{serverSelectionTimeoutMS:3000})
  const reply = await mongoose.connection.db.command({ping:1})
  assert.equal(reply.ok,1)
  console.log('MongoDB ping OK')
} catch (error) {
  console.error('MongoDB:',error.message)
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
try {
  const response = await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(3000)})
  assert(response.ok)
  console.log('Ollama models:',(await response.json()).models.map(m=>m.name))
} catch (error) {
  console.warn('Ollama unavailable:',error.cause?.message ?? error.message)
}
