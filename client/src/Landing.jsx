import React, { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, steps } from './api'
import Upload from './Upload'
import { Mascot, Badge } from './Mascot'
import { Welcome } from './main'

function PatientChart() {
  const [after, toggle] = useState(false)
  const records = [
    ['Asha', 29, 'Mysuru', 81, 'Healthy'],
    [
      'Ravi',
      after ? 34 : 'blank',
      'Hubli',
      74,
      after ? 'Example fill · 34' : 'Missing age',
    ],
    [
      'Meera',
      34,
      after ? 'Udupi' : 'udupi',
      90,
      after ? 'Spelling fixed' : 'Untidy spelling',
    ],
    [
      'Kiran',
      after ? 41 : 'forty one',
      'Mangaluru',
      68,
      after ? 'Converted to number' : 'Words in a number',
    ],
  ]
  if (!after) records.push(['Asha', 29, 'Mysuru', 81, 'Repeated row'])
  return (
    <div className="patient">
      <div className="patient-top">
        <h2 aria-live="polite">
          <svg viewBox="0 0 52 52" aria-hidden="true">
            <circle
              cx="26"
              cy="26"
              r="23"
              stroke="currentColor"
              strokeWidth="4"
              fill={after ? 'var(--mint)' : 'var(--yellow)'}
            />
            <path
              d={
                after
                  ? 'M17 21v2m18-2v2M16 31q10 9 20 0'
                  : 'M17 21v2m18-2v2M16 36q10-9 20 0'
              }
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="4"
            />
          </svg>
          Patient chart: {after ? '4 things treated' : '4 things to treat'}
        </h2>
        <div className="switcher">
          {['Before', 'After cleaning'].map((s, i) => (
            <button
              key={s}
              aria-pressed={after === Boolean(i)}
              onClick={() => toggle(Boolean(i))}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <div
        className="patient-scroll"
        tabIndex={0}
        role="region"
        aria-label="Illustrative patient chart"
      >
        <table>
          <colgroup>
            {[17, 17, 20, 17, 29].map((w, i) => (
              <col key={i} style={{ width: w + '%' }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {['name', 'age', 'city', 'score', 'doctor’s note'].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {records.map((r, i) => (
              <tr key={i}>
                {r.map((v, j) => {
                  const note = j === 4,
                    highlight =
                      note ||
                      i === 4 ||
                      (i === 2 && j === 2) ||
                      ([1, 3].includes(i) && j === 1)
                  return (
                    <td key={j}>
                      <span
                        className={
                          highlight
                            ? after || !i
                              ? 'well'
                              : i % 2
                                ? 'warn'
                                : 'fix'
                            : ''
                        }
                      >
                        {v}
                      </span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <small>
        Illustrative data, to show how DataDoctor AI works.{' '}
        {after
          ? 'One duplicate removed. Ravi’s age is an example.'
          : 'Try the switch above the table.'}
      </small>
    </div>
  )
}
export default function Landing({ signed, set, act, logout }) {
  const nav = useNavigate(),
    dialog = useRef(),
    pending = useRef(),
    draft = useRef()
  const [hint, explain] = useState('')
  const [current, select] = useState(),
    [trained, ready] = useState(false)
  useEffect(() => {
    if (!signed) {
      draft.current = null
      select(undefined)
      ready(false)
      return
    }
    let live = true
    act(async () => {
      const list = await api('projects')
      const p = list.find((p) => p._id === localStorage.lastProject) || list[0]
      if (live) select(p)
      if (p?.state) {
        const runs = await api('projects/' + p._id + '/experiments')
        if (live) ready(runs.some((e) => e.data.report))
      }
    })
    return () => {
      live = false
    }
  }, [signed])
  async function prepare(file) {
    if (!signed) {
      const granted = await new Promise((resolve) => {
        pending.current = resolve
        dialog.current.showModal()
      })
      if (!granted) throw Error('Sign in to inspect your file.')
    }
    if (!draft.current)
      draft.current = await api('projects', { name: file.name.slice(0, 80) })
    return 'projects/' + draft.current._id
  }
  const done = new Set(
    current?.state
      ? JSON.parse(localStorage.getItem('completed-' + current._id) || '[]')
      : [],
  )
  if (current?.state) done.add(0)
  if (trained) done.add(5)
  else [5, 6, 7].forEach((i) => done.delete(i))
  const scroll = (id) =>
    document
      .getElementById(id)
      ?.scrollIntoView({
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      })
  return (
    <div className="landing">
      <div className="coral-block">
        <div className="frame">
          <div className="front-nav">
            <Link
              to={signed ? '/clinic' : '/'}
              aria-label={
                signed ? 'DataDoctor AI · Open clinic' : 'DataDoctor AI'
              }
            >
              DataDoctor AI
            </Link>
            <button onClick={() => scroll('plan')}>How it works</button>
            <button onClick={() => scroll('upload')}>Upload</button>
            <button
              className="sign"
              onClick={signed ? logout : () => nav('/signin')}
            >
              {signed ? 'Sign out' : 'Sign in'}
            </button>
          </div>
          <div className="slogan">
            <Mascot mood="sick" />
            <h1>
              Your data looks
              <br />a little unwell.
            </h1>
            <div className="aah">
              Say
              <br />
              “aah”
            </div>
          </div>
          <button className="front-cta" onClick={() => scroll('upload')}>
            Check my table ↓
          </button>
          <PatientChart />
        </div>
      </div>
      <div id="upload" className="blue-block">
        <div className="frame">
          <Upload
            act={act}
            prepare={prepare}
            uploaded={(p) => {
              localStorage.setItem('completed-' + p._id, '[0]')
              nav('/' + p._id + '/1')
            }}
          />
        </div>
      </div>
      <div id="plan" className="plan-block">
        <div className="frame">
          <h2>Your treatment plan.</h2>
          {signed && (
            <Link className="project-link" to="/clinic">
              {current?.name || 'Your data clinic'} · Open clinic →
            </Link>
          )}
          {hint && <p role="status">{hint}</p>}
          <div className="plan-grid">
            {['First, heal it.', 'Then, train it.', 'Then, use it.'].map(
              (title, index) => (
                <div key={title} className="plan-item">
                  <Badge index={index} />
                  <h3>{title}</h3>
                  {[
                    [0, 1, 2, 3],
                    [4, 5],
                    [6, 7],
                  ][index].map((i) => {
                    const reason =
                      i === 0
                        ? ''
                        : !current?.state
                          ? 'Inspect a dataset first'
                          : i >= 6 && !trained
                            ? 'Lock and test a model first'
                            : ''
                    return (
                      <button
                        key={i}
                        aria-disabled={!!reason}
                        aria-label={
                          i +
                          1 +
                          ' ' +
                          steps[i] +
                          (reason ? ' · ' + reason : '')
                        }
                        title={reason || steps[i]}
                        onClick={() => {
                          if (reason) explain(reason)
                          else
                            i
                              ? nav('/' + current._id + '/' + i)
                              : scroll('upload')
                        }}
                      >
                        <b>{done.has(i) ? '✓' : i + 1}</b>
                        {steps[i]}
                      </button>
                    )
                  })}
                  <strong>
                    Goal:{' '}
                    {
                      [
                        'a table you understand.',
                        'a model you’ve tested.',
                        'results you can take with you.',
                      ][index]
                    }
                  </strong>
                </div>
              ),
            )}
          </div>
        </div>
      </div>
      <footer className="closing">
        <div className="frame">
          <Mascot />
          <h2>Much better.</h2>
          <button onClick={() => scroll('upload')}>Upload your table</button>
        </div>
      </footer>
      <dialog
        ref={dialog}
        className="auth-dialog"
        onClose={() => {
          pending.current?.(false)
          pending.current = null
        }}
      >
        <button
          className="dismiss"
          aria-label="Close sign in"
          onClick={() => dialog.current.close()}
        >
          ×
        </button>
        {!signed && (
          <Welcome
            embedded
            act={act}
            set={() => {
              set(true)
              pending.current?.(true)
              pending.current = null
              dialog.current.close()
            }}
          />
        )}
      </dialog>
    </div>
  )
}
