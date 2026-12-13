import { test, expect } from 'vitest'
import { steps } from './api'
test('eight steps from upload to export', () =>
  expect([steps.length, steps[0], steps.at(-1)]).toEqual([
    8,
    'Upload',
    'Export',
  ]))

import { vi } from 'vitest'
import { transfer } from './api'
test('cancelled preparation cannot start a late transfer', async () => {
  const send = vi.fn()
  vi.stubGlobal(
    'XMLHttpRequest',
    class {
      upload = {}
      open() {}
      setRequestHeader() {}
      send = send
    },
  )
  try {
    await expect(
      transfer('upload', new FormData(), AbortSignal.abort(), () => {}),
    ).rejects.toThrow('cancelled')
    expect(send).not.toHaveBeenCalled()
  } finally {
    vi.unstubAllGlobals()
  }
})
