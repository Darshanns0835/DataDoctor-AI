import { Button, Loading } from './Controls'
import React, { useRef, useState, useEffect } from 'react'
import {
  ShieldCheck,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react'
import { Table } from './main'

const methods = {
  mean: [
    'The mean preserves the observed average for roughly symmetric data.',
    'Median or mode',
    'Extremes can distort the fill.',
  ],
  median: [
    'The median resists extreme values and skew.',
    'Mean or mode',
    'Filling gaps reduces variation.',
  ],
  mode: [
    'The most frequent observed value is a simple fill.',
    'Keep gaps or drop rows',
    'Common values can become overrepresented.',
  ],
  normalize: [
    'Trim spaces and lowercase text to merge formatting variants.',
    'Keep original labels',
    'Case may distinguish different categories.',
  ],
  'cap IQR': [
    'Limit extremes to 1.5 interquartile ranges beyond the quartiles.',
    'Keep outliers for review',
    'Genuine extremes may carry predictive information.',
  ],
  'drop rows': [
    'Remove records with missing values in this column.',
    'Fill missing cells',
    'Removal may bias the sample.',
  ],
  deduplicate: [
    'Keep the first occurrence of each exact row.',
    'Keep repeated observations',
    'Identical events may be legitimate.',
  ],
}
const display = (v) =>
  v == null
    ? 'Missing'
    : typeof v === 'number'
      ? Number(v.toPrecision(8)).toLocaleString('en-US', {
          maximumSignificantDigits: 8,
        })
      : String(v)
function suggestions(d) {
  const items = []
  for (const f of d.fields) {
    const add = (issue, count, method) =>
      items.push({
        issue,
        count,
        method,
        column: f.column,
        missing: f.missing,
        replacement: f.replacement,
      })
    if (f.missing)
      add('Missing values', f.missing, f.distinct ? f.suggestion : null)
    if (f.spaces || f.variants)
      add(
        'Inconsistent text',
        f.normalized ?? f.spaces ?? f.variants,
        'normalize',
      )
    if (f.IQR) add('IQR outliers', f.IQR, 'cap IQR')
    if (f.distinct === 1) add('Constant feature', d.count - f.missing, null)
  }
  if (d.duplicates)
    items.push({
      issue: 'Duplicate rows',
      count: d.duplicates,
      method: 'deduplicate',
      column: d.columns[0],
    })
  return items
}

export function ActionFooter({ busy, reject, approve, disabled, label }) {
  return (
    <footer className="action-footer">
      <span>
        <ShieldCheck size={17} />
        Original dataset remains unchanged
      </span>
      <Button variant="outline" disabled={busy} onClick={reject}>
        Reject
      </Button>
      <Button aria-label={label} disabled={busy || disabled} onClick={approve}>
        {busy
          ? 'Processing…'
          : label === 'Approve change'
            ? 'Approve changes'
            : label}
      </Button>
    </footer>
  )
}

function Preview({ result, actions, d, busy, review, reject, approve, batch }) {
  const { offset, limit, changes, affected, after } = result
  const ref = useRef()
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' })
    ref.current?.focus({ preventScroll: true })
  }, [])
  const multiple = actions.length > 1
  return (
    <section
      className="change-preview"
      tabIndex={-1}
      ref={ref}
      aria-labelledby="preview-heading"
      aria-busy={busy}
    >
      <h2 id="preview-heading">Cleaning preview</h2>
      <div className="proposals">
        {actions.map(({ column, method }, i) => (
          <div key={i}>
            <strong>
              {method === 'deduplicate' ? 'Whole table' : column} · {method}
            </strong>{' '}
            {methods[method][0]}
          </div>
        ))}
      </div>
      <div className="change-summary">
        <b>
          {affected.toLocaleString('en-US')} {affected === 1 ? 'row' : 'rows'}{' '}
          will be affected.
        </b>
        <span>
          Current health <b>{d.quality}/100</b>
        </span>
        <span>
          Estimated health <b>{after.quality}/100</b>
        </span>
      </div>
      <div
        className="preview-scroll"
        key={offset + ':' + limit}
        tabIndex={0}
        role="region"
        aria-label="Proposed changes"
      >
        <table>
          <thead>
            <tr>
              <th>Row</th>
              {multiple && <th>Column</th>}
              <th>Original value</th>
              <th>Proposed value</th>
              <th>Transformation</th>
            </tr>
          </thead>
          <tbody>
            {changes.map((r) => {
              const names = Object.keys(r.before)
              const values = (record) =>
                names.map((k) => (
                  <div key={k}>
                    {names.length > 1 && <strong>{k} · </strong>}
                    {display(record[k])}
                  </div>
                ))
              return (
                <tr key={r.row}>
                  <td>{r.row}</td>
                  {multiple && (
                    <td>{r.removed ? 'Whole row' : names.join(', ')}</td>
                  )}
                  <td className="original">
                    {r.removed ? (
                      <details>
                        <summary>View record</summary>
                        {values(r.before)}
                      </details>
                    ) : (
                      values(r.before)
                    )}
                  </td>
                  <td className="proposed">
                    {r.removed ? 'Remove row' : values(r.after)}
                  </td>
                  <td>{r.methods.join(' → ')}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="preview-pages">
        <details>
          <summary>Affected row IDs</summary>
          <small>On this page · {result.examples.join(', ') || 'None'}</small>
        </details>
        <label>
          Rows per page
          <select
            aria-label="Rows per page"
            disabled={busy}
            value={limit}
            onChange={(e) => review(0, Number(e.target.value))}
          >
            {[10, 25, 50].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <div>
          <button
            className="outline"
            aria-label="Previous changes"
            disabled={busy || !offset}
            onClick={() => review(offset - limit, limit)}
          >
            <ChevronLeft />
          </button>
          <span>
            {affected ? offset + 1 : 0}–{Math.min(offset + limit, affected)} of{' '}
            {affected}
          </span>
          <button
            className="outline"
            aria-label="Next changes"
            disabled={busy || offset + limit >= affected}
            onClick={() => review(offset + limit, limit)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <ActionFooter
        {...{ busy, reject, approve }}
        disabled={!affected}
        label={batch ? 'Apply selected changes' : 'Approve change'}
      />
    </section>
  )
}

export default function Cleaning({ s, revision, set, call }) {
  const d = s.summary
  const [column, pick] = useState(d.columns[0]),
    [method, choose] = useState(d.fields[0].suggestion)
  const [proposal, show] = useState(null),
    [queue, edit] = useState([]),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [notice, notify] = useState('')
  const locked = useRef(false)
  const field = d.fields.find((f) => f.column === column)
  const options = [
    ...(field.high != null ? ['median', 'mean', 'cap IQR'] : ['normalize']),
    'mode',
    'drop rows',
    'deduplicate',
  ]
  const items = React.useMemo(() => suggestions(d), [d])
  function select(c, m) {
    pick(c)
    choose(m)
    show(null)
    notify('')
    fail('')
  }
  async function submit(mode, actions = [], offset = 0, limit = 10, version) {
    if (locked.current) return
    locked.current = true
    wait(true)
    fail('')
    notify('')
    try {
      const batch = ['review', 'batch'].includes(mode)
      const result = await call('clean', {
        mode,
        revision,
        offset,
        limit,
        version,
        ...(batch ? { changes: actions } : { change: actions[0] }),
      })
      if (['preview', 'review'].includes(mode)) show({ result, actions, batch })
      else {
        set(result)
        show(null)
        edit([])
        notify(
          { undo: 'Last change undone', restore: 'Version restored' }[mode] ||
            'Changes approved',
        )
      }
    } catch (e) {
      fail(e.message)
    } finally {
      locked.current = false
      wait(false)
    }
  }
  return (
    <section className="cleaner">
      <h2>Health · {d.quality}/100</h2>
      {notice && (
        <p role="status" className="saved">
          <CheckCircle2 />
          {notice} · Current health {d.quality}/100
        </p>
      )}
      <div className="issues">
        {items.map(
          ({ column: c, method: m, issue, count, missing, replacement }, i) => (
            <section key={i}>
              <small>
                {m === 'deduplicate' ? 'Whole table' : c} ·{' '}
                {missing == null
                  ? ((100 * d.missing) / (d.count * d.columns.length)).toFixed(
                      1,
                    )
                  : ((100 * missing) / d.count).toFixed(1)}
                % missing
              </small>
              <h3>
                {issue} · {count.toLocaleString()}{' '}
                {count === 1 ? 'row' : 'rows'}
              </h3>
              {m ? (
                <>
                  <strong>
                    {m}
                    {issue === 'Missing values' && replacement != null
                      ? ' · ' + display(replacement)
                      : ''}
                  </strong>
                  <p>{methods[m][0]}</p>
                  <small>Alternative · {methods[m][1]}</small>
                  <small>Risk · {methods[m][2]}</small>
                  <button
                    disabled={busy}
                    className="outline"
                    onClick={() => {
                      select(c, m)
                      submit('preview', [{ column: c, method: m }])
                    }}
                  >
                    Preview {m}
                  </button>
                </>
              ) : (
                <p>
                  Keep this column for reference or exclude it in feature
                  settings. It has no observed variation. Check its meaning
                  before exclusion.
                </p>
              )}
            </section>
          ),
        )}
      </div>
      {!items.length && (
        <p>
          No automatic repairs suggested. Review the column values before
          continuing.
        </p>
      )}
      <div className="clean-controls">
        <label>
          Column
          <select
            disabled={busy}
            value={column}
            onChange={(e) => {
              const c = e.target.value
              select(c, d.fields.find((f) => f.column === c).suggestion)
            }}
          >
            {d.columns.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Change
          <select
            disabled={busy}
            value={method}
            onChange={(e) => select(column, e.target.value)}
          >
            {options.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <button
          disabled={busy}
          onClick={() => submit('preview', [{ column, method }])}
        >
          Preview change
        </button>
        <button
          className="outline"
          disabled={busy || queue.length >= 50}
          onClick={() => {
            show(null)
            edit([...queue, { column, method }])
          }}
        >
          Add to selection
        </button>
      </div>
      {queue.length > 0 && (
        <div>
          <h3>Selected changes</h3>
          <Table rows={queue} />
          <button disabled={busy} onClick={() => submit('review', queue)}>
            Preview selected changes
          </button>
          <button
            className="quiet"
            disabled={busy}
            onClick={() => {
              edit([])
              show(null)
            }}
          >
            Clear selection
          </button>
        </div>
      )}
      {busy && <Loading label="Processing change" />}
      {error && <p role="alert">{error}</p>}
      {proposal && (
        <Preview
          {...proposal}
          {...{ d, busy }}
          review={(offset, limit) =>
            submit(
              proposal.batch ? 'review' : 'preview',
              proposal.actions,
              offset,
              limit,
            )
          }
          reject={() => {
            show(null)
            fail('')
          }}
          approve={() =>
            submit(proposal.batch ? 'batch' : 'approve', proposal.actions)
          }
        />
      )}
      <h3>Transformation history</h3>
      {s.history.length > 0 && (
        <button disabled={busy} onClick={() => submit('undo')}>
          Undo last change
        </button>
      )}
      {revision > 0 && (
        <details>
          <summary>Restore previous version</summary>
          {Array.from({ length: revision }, (_, i) => (
            <button
              disabled={busy}
              key={i}
              onClick={() => {
                if (
                  confirm(
                    'Restore revision ' + i + '? This creates a new revision.',
                  )
                )
                  submit('restore', [], 0, 10, i)
              }}
            >
              {i === 0 ? 'Original' : 'Revision ' + i}
            </button>
          ))}
        </details>
      )}
      <Table rows={s.history} />
    </section>
  )
}
