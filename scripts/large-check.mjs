import { execFileSync } from 'node:child_process'
import { stat } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { openAsBlob } from 'node:fs'
import { mkdtemp, open, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const origin = 'http://127.0.0.1:' + (process.env.CLIENT_PORT || 5174)
const headers = { origin }
async function api(route, data, method = data ? 'POST' : 'GET') {
  const form = data instanceof FormData
  const res = await fetch(origin + '/api/' + route, {
    method,
    headers: form
      ? headers
      : { ...headers, 'content-type': 'application/json' },
    body: form ? data : JSON.stringify(data),
  })
  assert.equal(res.status, 200, route + ' ' + res.status)
  if (res.headers.has('set-cookie'))
    headers.cookie = res.headers.get('set-cookie').split(';')[0]
  return res.json()
}
await fetch(origin + '/api/ready').then((r) => assert.equal(r.status, 200))
headers['x-csrf'] = (
  await api('register', {
    email: randomUUID() + '@example.org',
    password: randomUUID(),
  })
).csrf
const capacity = process.env.DD_CAPACITY === '1'
for (const mb of [
  ...(capacity ? [250] : [50, 100]),
  'tsv',
  'json',
  'jsonl',
  'parquet',
  'xlsx',
  'xls',
]) {
  const csv = typeof mb === 'number',
    filename = 'fixture.' + (csv ? 'csv' : mb)
  const name = 'Ingestion check ' + randomUUID()
  const dir = await mkdtemp(join(tmpdir(), 'dd-check-'))
  const path = join(dir, filename)
  const base = 'projects/' + (await api('projects', { name }))._id
  try {
    let expected = mb * 10000
    if (csv) {
      const fd = await open(path, 'wx')
      const block = ('1,' + 'a'.repeat(97) + '\n').repeat(10000)
      await fd.writeFile('id,label\n')
      for (let i = 0; i < mb; i++)
        await fd.writeFile(
          mb === 250 && i === 0 ? block.slice(0, -10) + '\n' : block,
        )
      await fd.close()
    } else {
      expected = Number(
        execFileSync(
          'conda',
          [
            'run',
            '-n',
            'datadoctor',
            'python',
            'scripts/format-fixture.py',
            path,
          ],
          { encoding: 'utf8' },
        ).trim(),
      )
    }
    const size = (await stat(path)).size
    assert(mb === 'xls' ? size > 19e6 && size <= 20e6 : size > 20e6)
    if (mb === 250) {
      const oversized = new FormData()
      oversized.append(
        'file',
        new Blob([await openAsBlob(path), 'x']),
        'over.csv',
      )
      const rejection = await fetch(origin + '/api/' + base + '/upload', {
        method: 'POST',
        headers,
        body: oversized,
      })
      assert.equal(rejection.status, 413)
      console.log('250000001 bytes rejected with HTTP 413')
    }
    const form = new FormData()
    form.append('file', await openAsBlob(path), filename)
    if (['xlsx', 'xls'].includes(mb)) {
      const book = await api(base + '/sheets', form)
      assert.equal(book.preview.length, 5)
    }
    const start = performance.now()
    const { state } = await api(base + '/upload', form)
    assert.equal(state.total, expected)
    assert.equal(state.size, csv ? mb * 1000000 + (mb === 250 ? 0 : 9) : size)
    const working =
      mb === 'xls'
        ? Math.floor((19_000_000 - 9) / 1227)
        : Math.min(20000, expected)
    assert.equal(state.sampled, expected > working)
    assert.equal(state.summary.count, working)
    const page = await api(base + '/page', {
      sort: state.summary.columns[0],
      desc: false,
      query: '',
      offset: state.retained - 20,
    })
    assert.equal(page.rows.length, 20)
    const res = await fetch(origin + '/api/' + base + '/original', { headers })
    assert.equal(Number(res.headers.get('content-length')), state.size)
    await res.body.cancel()
    console.log(
      filename,
      size,
      'bytes',
      state.total,
      'rows',
      state.retained,
      'working',
      Math.round(performance.now() - start),
      'ms including preview and original size check',
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
    await api(base, { confirm: name }, 'DELETE')
  }
}
await api('logout', {})
