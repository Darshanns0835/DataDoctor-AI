import React, { useEffect, useRef, useState } from 'react'
import {
  FileUp,
  FileText,
  ListChecks,
  Table2,
  ShieldCheck,
  ChartNoAxesCombined,
  Users,
  ArrowRight,
} from 'lucide-react'
import { Mascot } from './Mascot'
import { api, transfer } from './api'
import { Table } from './main'
export default function Upload({
  act,
  base,
  call,
  set,
  go,
  complete,
  prepare,
  uploaded,
}) {
  const [samples, expand] = useState(false)
  const [limits, configure] = useState({}),
    [status, report] = useState('')
  const { xlsMB, workingRows } = limits
  const [file, pick] = useState(),
    [limit, max] = useState(),
    [sheet, select] = useState(0),
    [book, preview] = useState(),
    [percent, update] = useState(null),
    [drag, hover] = useState(false)
  const input = useRef(),
    controller = useRef()
  useEffect(() => {
    act(async () => {
      const limits = await (prepare ? api('limits') : call('limits'))
      max(limits.maxMB)
      configure(limits)
    })
    return () => controller.current?.abort()
  }, [])
  const excel = (f) => /\.xlsx?$/i.test(f?.name)
  const cap = (f) => (/\.xls$/i.test(f?.name) ? xlsMB : limit)
  const valid = (f) =>
    f?.size > 0 &&
    f.size <= cap(f) * 1e6 &&
    /\.(csv|tsv|json|jsonl|ndjson|xlsx?|parquet)$/i.test(f.name)
  const busy = percent !== null
  async function send(f, index = 0, key = 'upload', target) {
    if (controller.current && !controller.current.signal.aborted && busy) return
    controller.current = new AbortController()
    report('')
    update(0)
    const data = new FormData()
    data.append('file', f)
    data.append('sheet', index)
    try {
      const path = target || base || (await prepare(f))
      const r = await transfer(
        path + '/' + key,
        data,
        controller.current.signal,
        update,
      )
      if (key === 'sheets') preview(r)
      else if (uploaded) uploaded(r)
      else {
        complete(0)
        set(r)
        go(1)
      }
    } catch (e) {
      report(
        controller.current.signal.aborted
          ? 'Cancelled'
          : 'Could not inspect file',
      )
      throw e
    } finally {
      update(null)
    }
  }
  function choose(f, index = 0) {
    if (busy) return
    report('')
    pick(f)
    select(index)
    preview(null)
    if (valid(f) && excel(f)) act(() => send(f, index, 'sheets'))
  }
  return (
    <>
      <div className="intake">
        {prepare && (
          <h2>
            Now let’s see yours.
            <svg viewBox="0 0 100 70" aria-hidden="true">
              <path
                d="M4 16Q63 -16 83 60M68 49L84 62L95 43"
                fill="none"
                stroke="var(--yellow)"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </h2>
        )}
        <div className="upload-layout">
          <div
            className={'drop ' + (drag ? 'drag' : '')}
            onDragOver={(e) => {
              e.preventDefault()
              hover(true)
            }}
            onDragLeave={() => hover(false)}
            onDrop={(e) => {
              e.preventDefault()
              hover(false)
              choose(e.dataTransfer.files[0])
            }}
          >
            <h3>Drop your file here</h3>
            <p>
              CSV, TSV, JSON, JSONL, NDJSON, XLSX or Parquet · {limit ?? '…'} MB
              <br />
              Legacy XLS · {xlsMB ?? '…'} MB
            </p>
            <input
              hidden
              type="file"
              ref={input}
              accept=".csv,.tsv,.json,.jsonl,.ndjson,.xlsx,.xls,.parquet"
              onChange={(e) => {
                choose(e.target.files[0])
                e.target.value = ''
              }}
            />
            <div>
              <button disabled={busy} onClick={() => input.current.click()}>
                {file ? 'Replace' : 'Choose file'}
              </button>
              {file && !busy && (
                <button disabled={busy} onClick={() => choose()}>
                  Remove
                </button>
              )}
            </div>
          </div>
          <div className="file-card">
            <Mascot mood="peek" />
            {file ? (
              <div className="file-summary" aria-live="polite">
                <FileText />
                <strong>{file.name}</strong>
                <span>{file.size.toLocaleString('en-US')} bytes</span>
                <b>{file.name.split('.').at(-1).toUpperCase()}</b>
                <span>
                  {busy
                    ? percent === 100
                      ? 'Inspecting…'
                      : percent + '% transferred'
                    : status ||
                      (!valid(file)
                        ? 'Invalid file'
                        : excel(file) && !book
                          ? 'Awaiting sheet'
                          : 'Ready to inspect')}
                </span>
              </div>
            ) : (
              <div className="waiting">
                <h3>Your dataset</h3>
                <p>Choose a file to begin your checkup.</p>
              </div>
            )}
            {file && !valid(file) && (
              <p role="alert">
                Choose a supported nonempty file within the size limit.
              </p>
            )}
            {book && (
              <>
                <label>
                  Excel sheet
                  <select
                    value={sheet}
                    onChange={(e) => choose(file, Number(e.target.value))}
                  >
                    {book.names.map((s, i) => (
                      <option key={s} value={i}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <Table rows={book.preview} />
              </>
            )}
            {busy ? (
              <>
                <progress value={percent} max="100" />
                {percent}% transferred{' '}
                {percent === 100 && '· Inspecting file… '}
                <button onClick={() => controller.current.abort()}>
                  Cancel
                </button>
              </>
            ) : (
              <button
                className="wide"
                disabled={!valid(file) || (excel(file) && !book)}
                onClick={() => act(() => send(file, sheet))}
              >
                Inspect data
              </button>
            )}
            <button
              className="sample-link"
              aria-expanded={samples}
              onClick={() => expand(!samples)}
            >
              Try a sample instead
            </button>
          </div>
        </div>
        {samples && (
          <div className="sample-list">
            <div className="cards">
              {[0, 1, 2, 3, 4].map((seed) => {
                const sales = seed % 2,
                  kind = sales ? 'Sales' : 'Renewals'
                return (
                  <section key={seed}>
                    {sales ? <ChartNoAxesCombined /> : <Users />}
                    <h3>
                      {kind} · {seed + 1}
                    </h3>
                    <p>
                      {sales
                        ? 'Estimate sales · Regression'
                        : 'Predict renewal · Classification'}
                    </p>
                    <small>160 rows · 3 columns</small>
                    <p>
                      Missing visits, inconsistent region, extreme value and
                      duplicate row.
                    </p>
                    <button
                      aria-label={kind + ' · ' + (seed + 1)}
                      disabled={busy}
                      onClick={() =>
                        act(async () => {
                          const target =
                            base ||
                            (await prepare({ name: kind + ' · ' + (seed + 1) }))
                          const { csv } = await api(target + '/demo', { seed })
                          await send(
                            new File([csv], 'sample-' + seed + '.csv'),
                            0,
                            'upload',
                            target,
                          )
                        })
                      }
                    >
                      Load dataset
                    </button>
                  </section>
                )
              })}
            </div>
          </div>
        )}
        <div className="fine-print">
          <small>
            Analysis and training use up to the first{' '}
            {workingRows?.toLocaleString('en-US') ?? '…'} rows, subject to the
            working file budget.
          </small>
          <details className="upload-help">
            <summary>
              <ListChecks size={18} /> Before you upload
            </summary>
            <div className="help-content">
              <div className="example">
                <small>Illustrative example · Missing age highlighted</small>
                <Table
                  rows={[
                    { name: 'Asha', age: 29, city: 'Mysuru' },
                    { name: 'Ravi', age: null, city: 'Hubli' },
                    { name: 'Meera', age: 34, city: 'Udupi' },
                  ]}
                />
              </div>
              <div>
                <p>
                  <Table2 />
                  Use a header row and one table per file or sheet.
                </p>
                <p>
                  <ListChecks />
                  Leave missing values blank. Review them after inspection.
                </p>
                <p>
                  <ShieldCheck />
                  Remove unnecessary sensitive information.
                </p>
              </div>
            </div>
          </details>
        </div>
      </div>
    </>
  )
}
