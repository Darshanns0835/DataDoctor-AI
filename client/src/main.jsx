import { EmptyState, Loading } from './Controls'
import React, { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  useNavigate,
  useParams,
} from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { api, steps } from './api'
import Shell, { Header, Brand, Pulse } from './Shell'
import Projects from './Projects'
import Upload from './Upload'
const Stage = React.lazy(() => import('./Stage'))

import './studio.css'
import './clinic.css'
import Landing from './Landing'
import { Mascot } from './Mascot'
import { useLocation } from 'react-router-dom'

function App() {
  const [signed, set] = useState(null),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  const nav = useNavigate()
  const location = useLocation()
  useEffect(() => {
    const expire = () => {
      set(false)
      fail('Your session has expired. Sign in again to continue.')
    }
    window.addEventListener('session-expired', expire)
    api('session').then(
      () => set(true),
      () => set(false),
    )
    return () => window.removeEventListener('session-expired', expire)
  }, [])
  async function act(fn) {
    wait(true)
    fail('')
    try {
      await fn()
    } catch (e) {
      fail(e.message)
    } finally {
      wait(false)
    }
  }
  if (signed === null) return <p>Opening studio…</p>
  const logout = () =>
    act(async () => {
      await api('logout', {})
      set(false)
      nav('/')
    })
  return (
    <>
      {busy && <Loading />}
      {error && (
        <div role="alert">
          {error}
          <button onClick={() => fail('')}>Dismiss</button>
        </div>
      )}
      {location.pathname === '/' ? (
        <Landing {...{ signed, set, act, logout }} />
      ) : !signed ? (
        <Welcome
          act={act}
          set={() => {
            set(true)
            if (location.pathname === '/signin') nav('/clinic')
          }}
        />
      ) : (
        <Routes>
          <Route
            path="/:id/:step"
            element={<Studio act={act} logout={logout} />}
          />
          <Route path="*" element={<Projects act={act} logout={logout} />} />
        </Routes>
      )}
    </>
  )
}
export function Welcome({ act, set, embedded = false }) {
  const [err, showError] = useState('')
  const [join, toggle] = useState(false),
    [visible, reveal] = useState(false)
  return (
    <main className={embedded ? 'welcome embedded' : 'welcome'}>
      <section>
        <Brand />
        <Mascot mood={join ? 'happy' : 'sick'} />
        <h1>{join ? 'Join the clinic.' : 'Time for a checkup.'}</h1>
      </section>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const data = Object.fromEntries(new FormData(e.target))
          act(async () => {
            try {
              await api(join ? 'register' : 'login', data)
            } catch (e) {
              showError(
                join
                  ? 'Check your details or try a different email.'
                  : 'Check your email and password and try again.',
              )
              return
            }
            set(true)
          })
        }}
      >
        {err && <p role="alert">{err}</p>}
        <h2>{join ? 'Create account' : 'Welcome back'}</h2>
        <label>
          Email
          <input type="email" name="email" required />
        </label>
        <label>
          Password · 10 characters minimum
          <input
            type={visible ? 'text' : 'password'}
            name="password"
            minLength={10}
            required
          />
        </label>
        <button
          type="button"
          className="quiet"
          onClick={() => reveal(!visible)}
        >
          {visible ? 'Hide' : 'Show'} password
        </button>
        <button className="wide">
          {join ? 'Create account' : 'Sign in'}
          <ArrowRight />
        </button>
        <button className="quiet" type="button" onClick={() => toggle(!join)}>
          {join ? 'Use existing account' : 'Create an account'}
        </button>
      </form>
    </main>
  )
}
const hints = [
  'Choose one table so we can check for problems.',
  'Review your first rows to catch import mistakes.',
  'Review suggested repairs before changing any values.',
  'Find patterns that could help explain your outcome.',
  'Choose the column you want to predict.',
  'Compare models on the same examples before testing the winner.',
  'Try new examples to see how the model responds.',
  'Save your work so you can repeat it later.',
]
function Studio({ act, logout }) {
  const { id, step } = useParams(),
    n = /^[0-7]$/.test(step) ? Number(step) : 0,
    nav = useNavigate()
  const [p, set] = useState()
  const base = 'projects/' + id,
    go = (i, fragment = '') => nav('/' + id + '/' + i + fragment)
  const complete = (i) => {
    const key = 'completed-' + id
    const done = new Set(JSON.parse(localStorage.getItem(key) || '[]'))
    done.add(i)
    localStorage.setItem(key, JSON.stringify([...done]))
  }
  const next = () => {
    if (n < 4) complete(n)
    go(n + 1)
  }
  useEffect(() => {
    act(async () => set(await api(base)))
  }, [id])
  useEffect(() => {
    localStorage.lastProject = id
    localStorage.setItem(id, String(n))
    document
      .querySelector('nav [aria-current]')
      ?.scrollIntoView({ inline: 'center', block: 'nearest' })
    window.scrollTo(0, 0)
  }, [id, step, Boolean(p)])
  if (!p || p._id !== id)
    return (
      <main>
        <Link to="/clinic">← Projects</Link>
        <progress />
      </main>
    )
  const s = p.state
  const call = async (key, data) => {
    const value = await api(base + '/' + key, data)
    const stage = { train: 4, finalize: 5, predict: 6 }[key]
    if (stage != null) complete(stage)
    return value
  }
  const titles = [
    'Now let’s see yours.',
    "Let's check your data's health.",
    'Time for a little treatment.',
    "What's your data telling you?",
    "Let's find your data a good match.",
    'Your models are getting stronger.',
    "Let's put your model to work.",
    'Your data is feeling much better.',
  ]
  return (
    <Shell key={id} {...{ act, p, n, go, call, logout }}>
      <div className={'stage-title stage-' + n}>
        <Header
          title={titles[n]}
          text={
            [
              'Upload a dataset and discover its quality, patterns and machine learning potential.',
              'Understand what your data contains and identify potential problems.',
            ][n] || hints[n]
          }
        />
        {n === 7 && s && (
          <p>
            {s.name} · {s.summary.count} working rows · {s.history.length}{' '}
            approved treatments
          </p>
        )}
      </div>
      {!s ? (
        <Upload {...{ act, set, base, call, go, complete }} />
      ) : (
        <>
          {s.sampled && (
            <p className="notice">
              Sample · {s.total.toLocaleString()} original rows. Analysis,
              cleaning, training and cleaned exports use{' '}
              {s.retained?.toLocaleString() ?? 'a subset of'} leading rows (
              {s.summary.count} rows after cleaning). Later rows may differ.
            </p>
          )}
          {n === 0 && (
            <section>
              <h2>{s.name}</h2>
              <Table rows={s.summary.sample} />
            </section>
          )}
          <React.Suspense fallback={<progress />}>
            <Stage
              key={step}
              revision={p.__v}
              {...{ n, s, set, act, call, base, go, complete }}
            />
          </React.Suspense>
          {n < 7 && n !== 4 && (
            <button onClick={next}>
              Next · {steps[n + 1]} <ArrowRight />
            </button>
          )}
        </>
      )}
    </Shell>
  )
}
export function Table({ rows = [], interactive = false, remote }) {
  const [query, filter] = useState(''),
    [sort, order] = useState(''),
    [desc, reverse] = useState(false),
    [page, jump] = useState(0)
  const [result, save] = useState()
  useEffect(() => {
    if (!remote) return
    let alive = true
    const t = setTimeout(
      () =>
        remote({ query, sort, desc, offset: page * 20 }).then(
          (r) => {
            if (alive) save(r)
          },
          () => {
            if (alive) save({ error: true })
          },
        ),
      250,
    )
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [query, sort, desc, page, remote])
  if (!rows?.length) return <EmptyState />
  const keys = Object.keys(rows[0])
  const filtered = remote
    ? result?.rows || []
    : rows.filter((r) =>
        Object.values(r).some((v) =>
          String(v).toLowerCase().includes(query.toLowerCase()),
        ),
      )
  if (sort && !remote)
    filtered.sort(
      (a, b) =>
        (desc ? -1 : 1) *
        (typeof a[sort] === 'number' && typeof b[sort] === 'number'
          ? a[sort] - b[sort]
          : String(a[sort]).localeCompare(String(b[sort]), undefined, {
              numeric: true,
            })),
    )
  const total = remote ? result?.count || 0 : filtered.length
  const shown =
    interactive && !remote
      ? filtered.slice(page * 20, page * 20 + 20)
      : filtered
  return (
    <>
      {interactive && (
        <input
          placeholder="Search rows"
          aria-label="Search rows"
          maxLength={120}
          value={query}
          onChange={(e) => {
            filter(e.target.value)
            jump(0)
          }}
        />
      )}
      {result?.error && <p role="alert">Could not load rows.</p>}
      {remote && !result && <Loading label="Loading rows" />}
      {result && !result.error && !total && (
        <EmptyState>No matching rows.</EmptyState>
      )}
      <div className="scroll" tabIndex={0}>
        <table>
          <thead>
            <tr>
              {keys.map((k) => (
                <th key={k}>
                  {interactive && !React.isValidElement(rows[0][k]) ? (
                    <button
                      type="button"
                      className="quiet"
                      onClick={() => {
                        order(k)
                        reverse(sort === k && !desc)
                        jump(0)
                      }}
                    >
                      {k} {k === sort ? (desc ? '↓' : '↑') : '↕'}
                    </button>
                  ) : (
                    k
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={i}>
                {keys.map((k) => (
                  <td
                    className={
                      r[k] === null
                        ? 'missing'
                        : k === 'after'
                          ? 'approved'
                          : ''
                    }
                    key={k}
                  >
                    {typeof r[k] === 'number'
                      ? Number(r[k].toFixed(4))
                      : typeof r[k] === 'boolean'
                        ? String(r[k])
                        : (r[k] ?? '—')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {interactive && (
        <article>
          <button type="button" disabled={!page} onClick={() => jump(page - 1)}>
            Previous
          </button>
          {total} rows · Page {page + 1}
          <button
            type="button"
            disabled={(page + 1) * 20 >= total}
            onClick={() => jump(page + 1)}
          >
            Next page
          </button>
        </article>
      )}
    </>
  )
}
createRoot(document.querySelector('#root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
