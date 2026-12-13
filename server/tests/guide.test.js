import { answer } from '../src/guide.js'
import test from 'node:test'
import assert from 'node:assert/strict'
test('guide keeps recorded evidence on failure or invented number', async () => {
  const data = { count: 10, missing: 2, duplicates: 0 }
  for (const send of [
    async () => {
      throw Error()
    },
    async () => ({
      json: async () => ({
        models: [{ name: 'llama3.2:3b' }],
        response: '99%',
      }),
    }),
  ]) {
    const r = await answer(data, null, 'Explain median', send)
    assert.match(r.source, /offline/)
    assert.match(r.evidence, /2 missing/)
  }
})
test('feature explanations use stored effects and keep untrusted names local', async () => {
  const summary = { count: 40, missing: 0, duplicates: 0 }
  const report = {
    test: 0.8,
    training: 0.9,
    classes: ['A', 'B'],
    importance: [{ feature: 'internal field', impact: 0.3 }],
  }
  let sent = false
  const result = await answer(
    summary,
    report,
    'Which features influence predictions?',
    async () => {
      sent = true
    },
  )
  assert.equal(sent, false)
  assert.match(result.text, /internal field/)
  assert.match(result.text, /causation/)
})
test('assistant sends aggregate evidence without examples', async () => {
  let prompt
  const result = await answer(
    {
      count: 40,
      missing: 2,
      duplicates: 0,
      sample: [{ secret: 'private row' }],
    },
    null,
    'Explain median',
    async (url, opts) => {
      if (opts.body) prompt = JSON.parse(JSON.parse(opts.body).prompt)
      return {
        json: async () => ({
          models: [{ name: 'llama3.2:3b' }],
          response: 'Consider the median.',
        }),
      }
    },
  )
  assert.equal(prompt.question, 'Explain median')
  assert.doesNotMatch(JSON.stringify(prompt), /private row/)
  assert.match(result.source, /local suggestion/)
})
