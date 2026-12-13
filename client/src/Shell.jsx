import { Mascot } from './Mascot'
import React, { useEffect, useState } from 'react'
import {
  Activity,
  LayoutDashboard,
  Folders,
  Database,
  History,
  PanelLeft,
  Sun,
  Moon,
  Sparkles,
  Settings,
  BookOpen,
  Check,
  UserRound,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, steps } from './api'
import Guide from './Guide'

export const Mode = React.createContext(false)
export const pages = [
  'Overview',
  'All projects',
  'Dataset library',
  'Experiment history',
]
export function Brand() {
  return (
    <Link className="brand" to="/">
      <Mascot />
      <span>
        DataDoctor AI<small>Data Intelligence Studio</small>
      </span>
    </Link>
  )
}
export function Pulse() {
  return (
    <svg className="pulse" viewBox="0 0 220 60" aria-hidden="true">
      <path
        d="M0 32H47L55 23L64 32H82L93 4L106 55L117 23L125 32H156L166 24L175 32H214"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      <circle cx="214" cy="32" r="5" fill="#f2b544" />
    </svg>
  )
}
export function Metric({ label, value, icon: Icon = Activity }) {
  return (
    <section className="metric">
      <Icon size={18} />
      <small>{label}</small>
      <strong>{value ?? '—'}</strong>
    </section>
  )
}
export function Header({ title, text }) {
  return (
    <div className="hero">
      <div>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
      <Mascot />
    </div>
  )
}
export default function Shell({
  children,
  p,
  n,
  go,
  call,
  act,
  logout,
  page = 0,
}) {
  const [compact, collapse] = useState(false),
    [mobile, open] = useState(false),
    [drawer, show] = useState(location.hash === '#ask' ? 'Ask DataDoctor' : ''),
    [health, set] = useState({})
  const [dark, theme] = useState(localStorage.theme === 'dark'),
    [advanced, mode] = useState(localStorage.mode === 'advanced')
  useEffect(() => {
    document.documentElement.dataset.theme = localStorage.theme = dark
      ? 'dark'
      : 'light'
  }, [dark])
  useEffect(() => {
    localStorage.mode = advanced ? 'advanced' : 'guided'
    document.documentElement.dataset.mode = localStorage.mode
  }, [advanced])
  useEffect(() => {
    const check = () => api('health').then(set, () => set({}))
    check()
    const t = setInterval(check, 30000)
    const close = (e) => {
      if (e.key === 'Escape') {
        show('')
        open(false)
      }
    }
    window.addEventListener('keydown', close)
    return () => {
      clearInterval(t)
      window.removeEventListener('keydown', close)
    }
  }, [])
  const select = (i, fragment = '') => {
    go(i, fragment)
    open(false)
    show('')
  }
  const toggle = (k) => show(drawer === k ? '' : k)
  const guide = () => {
    open(false)
    toggle('Ask DataDoctor')
  }
  const completed = p
    ? JSON.parse(localStorage.getItem('completed-' + p._id) || '[]')
    : []
  const services = (
    <div className="services">
      {['Database', 'ML engine', 'Local AI'].map((k) => (
        <span
          key={k}
          title={
            k +
            ' · ' +
            (health[k] == null
              ? 'Checking'
              : health[k]
                ? 'Ready'
                : 'Unavailable')
          }
        >
          <i data-ok={health[k]} />
          {k}
        </span>
      ))}
    </div>
  )
  return (
    <div
      className={
        'shell ' + (compact ? 'compact ' : '') + (mobile ? 'opened' : '')
      }
    >
      {mobile && (
        <button
          aria-label="Close navigation"
          className="veil"
          onClick={() => open(false)}
        />
      )}
      <nav
        onClick={(e) => {
          if (e.target.closest('a')) open(false)
        }}
      >
        <Brand />
        {p && (
          <Link className="back" aria-label="← Projects" to="/projects">
            ← Projects
          </Link>
        )}
        {p && (
          <div className="identity">
            <b>{p.name.slice(0, 2).toUpperCase()}</b>
            <span>
              {p.name}
              <small>
                {p.state?.name || 'Awaiting dataset'} · {completed.length}/8
              </small>
            </span>
          </div>
        )}
        {!p && <small>Workspace</small>}
        {p && (
          <details>
            <summary>Workspace</summary>
            {pages.map((label, i) => (
              <Link
                key={label}
                to={['/clinic', '/projects', '/library', '/history'][i]}
              >
                {label}
              </Link>
            ))}
          </details>
        )}
        {!p &&
          pages.map((label, i) => {
            const Icon = [LayoutDashboard, Folders, Database, History][i]
            return (
              <Link
                key={label}
                title={label}
                className={p ? 'workspace' : ''}
                aria-current={!p && page === i ? 'page' : undefined}
                to={['/clinic', '/projects', '/library', '/history'][i]}
              >
                <Icon />
                {label}
              </Link>
            )
          })}
        {p &&
          steps.map((title, i) => (
            <React.Fragment key={title}>
              {[0, 4, 6].includes(i) && (
                <small>
                  {i === 0 ? 'Prepare' : i === 4 ? 'Build a model' : 'Use it'}
                </small>
              )}
              <button
                title={!p.state && i ? 'Inspect a dataset first' : title}
                aria-current={i === n ? 'step' : undefined}
                disabled={!p.state && i > 0}
                onClick={() => select(i)}
              >
                <b>
                  {completed.includes(i) || (i === 0 && p.state) ? (
                    <Check size={14} />
                  ) : (
                    i + 1
                  )}
                </b>
                {title}
              </button>
            </React.Fragment>
          ))}
        {p?.state && (
          <details>
            <summary>Advanced tools</summary>
            {[
              'Feature engineering',
              'Statistical tests',
              'Hyperparameter tuning',
              'Explainability',
              'Experiment comparison',
            ].map((t, i) => (
              <button
                key={t}
                onClick={() => {
                  mode(true)
                  select(
                    [4, 3, 4, 5, 5][i],
                    [
                      '#features',
                      '#tests',
                      '#features',
                      '#importance',
                      '#comparison',
                    ][i],
                  )
                }}
              >
                {t}
              </button>
            ))}
          </details>
        )}
        <div className="foot">
          {p?.state && (
            <button aria-label="Ask DataDoctor" onClick={guide}>
              <Sparkles />
              Ask DataDoctor
            </button>
          )}
          <button
            title="Settings"
            onClick={() => {
              open(false)
              toggle('Settings')
            }}
          >
            <Settings />
            Settings
          </button>
          <button
            title="Documentation"
            onClick={() => {
              open(false)
              toggle('Documentation')
            }}
          >
            <BookOpen />
            Documentation
          </button>
          {services}
        </div>
        {p && (
          <div className="tip">
            Up next · {steps[n + 1] || 'Replay'}
            <small>
              {!p.state
                ? 'Inspect your data to move on.'
                : n === 7
                  ? 'Run the exported notebook locally.'
                  : 'Review this stage before continuing.'}
            </small>
          </div>
        )}
      </nav>
      <main>
        <header>
          <button
            aria-label="Toggle sidebar"
            onClick={() =>
              matchMedia('(max-width: 1000px)').matches
                ? open(!mobile)
                : collapse(!compact)
            }
          >
            <PanelLeft />
          </button>
          <span className="crumb">
            {p ? p.name + ' / ' + steps[n] : pages[page]}
          </span>
          <select
            aria-label="Mode"
            value={advanced ? 'Advanced' : 'Guided'}
            onChange={(e) => mode(e.target.value === 'Advanced')}
          >
            <option>Guided</option>
            <option>Advanced</option>
          </select>
          <button aria-label="Toggle theme" onClick={() => theme(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </button>
          {p?.state && (
            <button aria-label="Ask DataDoctor" onClick={guide}>
              <Sparkles />
              <span>Ask DataDoctor</span>
            </button>
          )}
          <button aria-label="Profile" onClick={() => toggle('Profile')}>
            <UserRound />
          </button>
        </header>
        {p && (
          <div className="stepper">
            Step {n + 1} of 8{' '}
            {steps.map((s, i) => (
              <i title={s} key={s} className={i <= n ? 'filled' : ''} />
            ))}
          </div>
        )}
        <Mode.Provider value={advanced}>
          {advanced && p && (
            <small className="technical">
              {
                [
                  'Dataset ingestion',
                  'Data profiling',
                  'Data cleaning',
                  'Exploratory data analysis',
                  'Feature engineering and model selection',
                  'Cross-validation and test evaluation',
                  'Model inference',
                  'Reproducible artifacts',
                ][n]
              }
            </small>
          )}
          {children}
        </Mode.Provider>
      </main>
      {p?.state && (
        <aside hidden={drawer !== 'Ask DataDoctor'}>
          <button
            className="close"
            aria-label="Close panel"
            onClick={() => show('')}
          >
            ×
          </button>
          <Mascot />
          <h2>Ask DataDoctor</h2>
          <Guide {...{ call, act, n }} ready={health['Local AI']} />
        </aside>
      )}
      {drawer && drawer !== 'Ask DataDoctor' && (
        <aside>
          <button
            className="close"
            aria-label="Close panel"
            onClick={() => show('')}
          >
            ×
          </button>
          <h2>{drawer}</h2>
          {drawer === 'Profile' && <button onClick={logout}>Sign out</button>}
          {drawer === 'Settings' && (
            <>
              <button onClick={() => theme(!dark)}>
                Use {dark ? 'light' : 'dark'} theme
              </button>
              <button onClick={() => mode(!advanced)}>
                Use {advanced ? 'guided' : 'advanced'} mode
              </button>
              <h3>Service health</h3>
              {services}
            </>
          )}
          {drawer === 'Documentation' && (
            <>
              <p>
                Start a project for each table. Inspect the import, preview
                repairs and approve changes individually.
              </p>
              <p>
                Explore distributions, then select a target. Compare validation
                scores before locking one model. Use the reserved test once. Try
                predictions and download your private ZIP.
              </p>
              <p>
                Advanced mode expands feature and evaluation settings. Training
                starts from original values to prevent leakage.
              </p>
            </>
          )}
        </aside>
      )}
    </div>
  )
}
