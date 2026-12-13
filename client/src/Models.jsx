import { Mode } from './Shell'
import { Evaluation } from './Analytics'
import React, { useState, useEffect } from 'react'
import { Table } from './main'

export function Models({ s, call, act, go }) {
  const advanced = React.useContext(Mode)
  const columns = s.summary.columns
  const [rec, set] = useState()

  function submit(e) {
    e.preventDefault()
    const form = new FormData(e.target)
    const c = Object.fromEntries(form)
    for (const k of ['folds', 'seed', 'budget']) c[k] = Number(c[k])
    c.exclude = form.getAll('exclude')
    c.models = rec ? form.getAll('models') : ['Linear']
    for (const k of ['balance', 'scale', 'select', 'interactions'])
      c[k] = form.has(k)
    act(async () => {
      if (rec) {
        await call('train', c)
        go(5)
      } else {
        set(await call('recommend', c))
      }
    })
  }
  const fields = columns.map((c) => <option key={c}>{c}</option>)
  return (
    <form
      onSubmit={submit}
      onChange={(e) => {
        if (e.target.name !== 'models') set(null)
      }}
    >
      <p>
        We start from the original table to learn repairs on training rows only.
        You have seen full-data summaries. The reserved rows are for one final
        test.
      </p>
      <label>
        What should we predict?
        <select name="target" defaultValue={columns.at(-1)}>
          {fields}
        </select>
      </label>
      <label>
        Type of answer
        <select
          name="task"
          defaultValue={
            s.summary.fields.at(-1).distinct <= 15
              ? 'classification'
              : 'regression'
          }
        >
          <option value="classification">Category (classification)</option>
          <option value="regression">Number (regression)</option>
        </select>
      </label>
      <details id="features" open={advanced}>
        <summary>Split and feature settings</summary>
        <h2>Build stronger features.</h2>
        <p>
          Numeric imputation → optional polynomial terms (up to 12 numeric
          inputs) → scaling. Categories use most frequent fill and one-hot
          encoding. Text uses up to 300 TF-IDF terms.
        </p>
        <p>
          Default split reserves about 20% and keeps repeated examples together.
          Choose a group or an ordered time column if needed.
        </p>
        {['group', 'time', 'text', 'exclude'].map((k) => (
          <label key={k}>
            {
              {
                group: 'Keep related rows together',
                time: 'Order rows by time',
                text: 'Text to learn from',
                exclude: 'Ignore these columns',
              }[k]
            }
            <select name={k} multiple={k === 'exclude'}>
              {k !== 'exclude' && <option value="">None</option>}
              {fields}
            </select>
          </label>
        ))}
        <label>
          Numeric gap fill
          <select name="fill">
            <option>median</option>
            <option>mean</option>
          </select>
        </label>
        <div className="cards">
          <label>
            Validation folds
            <input
              type="number"
              name="folds"
              defaultValue={3}
              min={2}
              max={5}
              required
            />
          </label>
          <label>
            Random seed
            <input
              type="number"
              name="seed"
              defaultValue={42}
              min={0}
              max={1000000}
              required
            />
          </label>
          <label>
            Budget in seconds
            <input
              type="number"
              name="budget"
              defaultValue={120}
              min={10}
              max={120}
              required
            />
          </label>
        </div>
        <label>
          Parameter search
          <select name="search">
            <option>grid</option>
            <option>random</option>
          </select>
        </label>
        {['scale', 'balance', 'interactions', 'select'].map((k) => (
          <label key={k}>
            <input
              style={{ width: 'auto', display: 'inline' }}
              type="checkbox"
              name={k}
              defaultChecked={k === 'scale'}
            />{' '}
            {
              {
                scale: 'Put numbers on a common scale',
                balance: 'Resample categories equally',
                interactions: 'Combine numeric inputs in pairs',
                select: 'Keep the strongest 75% of features',
              }[k]
            }
          </label>
        ))}
      </details>
      {rec && (
        <section>
          <h2>Three starting points</h2>
          <p>
            {rec.training} training · {rec.reserved} reserved
          </p>
          <p>
            {rec.folds} validation folds ·{' '}
            {rec.task === 'classification'
              ? 'Maximize accuracy'
              : 'Minimize mean absolute error'}
          </p>
          <details open={advanced}>
            <summary>
              Feature preview · {rec.inputs.length} inputs → {rec.dimensions}{' '}
              transformed features
            </summary>
            <p>
              Fitted on the first training fold only. Feature counts can vary
              between folds. Change the settings above and request
              recommendations again to revise this preview.
            </p>
            <b>Original inputs</b>
            <p>{rec.inputs.join(' · ')}</p>
            <b>Transformed features · first 50 at most</b>
            <p>{rec.transformed.join(' · ')}</p>
          </details>
          <div className="cards">
            {rec.top.map((r) => (
              <section key={r.model}>
                <label>
                  <input
                    type="checkbox"
                    name="models"
                    value={r.model}
                    defaultChecked
                  />{' '}
                  {r.model}
                </label>
                <h3>
                  {
                    {
                      Linear:
                        rec.task === 'classification'
                          ? 'Logistic regression'
                          : 'Ridge regression',
                      Margin:
                        rec.task === 'classification'
                          ? 'Linear SVM'
                          : 'Linear SVR',
                      Tree: 'Decision tree',
                      Forest: 'Random forest',
                      Boost: 'Gradient boosting',
                    }[r.model]
                  }
                </h3>
                {r.reason}
                <p>
                  {
                    {
                      Linear:
                        'Fast and interpretable. Scale inputs. May miss nonlinear patterns.',
                      Forest:
                        'Handles interactions. More memory and less transparent than a single tree.',
                      Tree: 'Low compute. Can overfit small samples.',
                      Boost:
                        'Sequential trees. Higher compute and limited interpretability.',
                      Margin:
                        'Linear boundary. Scale features and check convergence.',
                    }[r.model]
                  }
                </p>
              </section>
            ))}
          </div>
          <h3>Other candidates</h3>
          {rec.all
            .filter((m) => !rec.top.some((r) => r.model === m))
            .map((m) => (
              <label key={m}>
                <input
                  type="checkbox"
                  style={{ width: 'auto', display: 'inline' }}
                  name="models"
                  value={m}
                  defaultChecked={rec.top.some((r) => r.model === m)}
                />{' '}
                {m}
              </label>
            ))}
        </section>
      )}
      <button>{rec ? 'Train selected models' : 'Recommend models'}</button>
    </form>
  )
}

export function Results({ call, act }) {
  const advanced = React.useContext(Mode)
  const [job, set] = useState(),
    [exp, save] = useState()
  const [history, list] = useState([])
  useEffect(() => {
    let alive = true,
      timer
    async function poll() {
      const [j] = await call('jobs')
      if (!alive) return
      set(j)
      const experiments = await call('experiments')
      if (!alive) return
      list(experiments)
      const requested = experiments.find(
        (e) => e._id === new URLSearchParams(location.search).get('run'),
      )
      if (requested) save(requested)
      if (j?.data.status === 'done')
        save(requested || experiments.find((e) => e._id === j.data.experiment))
      else if (j && ['queued', 'running'].includes(j.data.status))
        timer = setTimeout(
          () => poll().catch((e) => act(() => Promise.reject(e))),
          600,
        )
    }
    act(poll)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [])
  useEffect(() => {
    const follow = () => {
      if (location.hash === '#importance')
        document.getElementById('importance')?.scrollIntoView()
    }
    follow()
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [exp])
  const score = (value) =>
    exp?.data.config.task === 'classification'
      ? (value * 100).toFixed(1) + '%'
      : value.toFixed(2)
  if (!job) return <p>Choose models first.</p>
  const d = job.data
  return (
    <section>
      <h2>{d.status === 'done' ? 'Training complete' : d.status}</h2>
      {['running', 'queued'].includes(d.status) && (
        <>
          <p role="status">
            {d.done || 0} of {d.total || '…'} checks complete. Each check trains
            on part of the data and scores unseen rows.
          </p>
          {d.started && (
            <p>
              {d.models.join(' · ')} ·{' '}
              {Math.floor((Date.now() - d.started) / 1000)} seconds elapsed
            </p>
          )}
          {d.boardSoFar?.length > 0 && (
            <Table
              rows={d.boardSoFar.map(({ model, value, validation }) => ({
                model,
                value,
                validation,
              }))}
            />
          )}
          <progress className="fits" value={d.done || 0} max={d.total || 1} />
          <button onClick={() => act(() => call('cancel', { id: job._id }))}>
            Cancel
          </button>
        </>
      )}
      <details id="comparison" open={location.hash === '#comparison'}>
        <summary>Experiment history</summary>
        {history.map((e) => (
          <article key={e._id}>
            <button className="quiet" onClick={() => save(e)}>
              {new Date(e.createdAt).toLocaleString()} · {e.data.config.target}{' '}
              · {e.data.board[0].model} ·{' '}
              {Number(e.data.board[0].validation.toFixed(4))}
            </button>
            <button
              onClick={() =>
                act(async () => {
                  await call('train', e.data.config)
                  location.reload()
                })
              }
            >
              Run a copy
            </button>
          </article>
        ))}
      </details>
      {exp && (
        <>
          <p>
            {exp.data.config.task === 'classification'
              ? 'Accuracy · higher is better'
              : 'Mean absolute error · lower is better'}
            . Spread shows how much validation varied. Baseline ignores the
            inputs.
          </p>
          <Table
            interactive
            rows={exp.data.board.map((r, i) => ({
              rank: i + 1,
              model: r.model,
              validation: score(r.validation),
            }))}
          />
          <details open={advanced}>
            <summary>Settings and variation across folds</summary>
            <p>
              Setting means tree depth for Forest, Tree and Boost, number of
              neighbors for Neighbors, and regularization strength or its
              inverse for linear models.
            </p>
            <Table
              rows={exp.data.board.map((r, i) => ({
                rank: i + 1,
                setting: r.model === 'Baseline' ? '—' : r.value,
                spread: score(r.spread),
                folds: r.folds.map(score).join(' · '),
              }))}
            />
          </details>
          {exp.data.report ? (
            <>
              <h3>Final test · {score(exp.data.report.test)}</h3>
              <p>
                {exp.data.durationMs != null &&
                  (exp.data.durationMs / 1000).toFixed(1) + ' s · '}
                Training · {score(exp.data.report.training)} · selected row{' '}
                {exp.data.lock + 1}.{' '}
                {exp.data.report.reused &&
                  'Holdout reused. Use fresh data for independent confirmation.'}
              </p>
              <div id="importance">
                <Evaluation data={exp.data} />
              </div>
              <h3>What mattered?</h3>
              <p>
                Shuffling each column on {exp.data.report.importanceRows}{' '}
                validation examples shows how much the score suffered. Larger
                values mean stronger reliance, not cause.
              </p>
              <Table rows={exp.data.report.importance} />
              <h3>Does scaling help?</h3>
              <p>
                Validation with your settings ·{' '}
                {score(exp.data.board[exp.data.lock].validation)}. Switching
                scaling on or off · {score(exp.data.report.alternate)}.{' '}
                {exp.data.report.recommendation}
              </p>
              <details>
                <summary>Detailed evaluation</summary>
                <Table
                  rows={exp.data.report.features.map((feature) => ({
                    feature,
                    input: exp.data.report.numbers.includes(feature)
                      ? 'Number'
                      : 'Category or text',
                  }))}
                  interactive
                />
                <a
                  download="evaluation.json"
                  href={
                    'data:application/json;charset=utf-8,' +
                    encodeURIComponent(JSON.stringify(exp.data.report))
                  }
                >
                  Download full evaluation
                </a>
              </details>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const index = Number(e.target.elements.winner.value)
                act(async () =>
                  save(await call('finalize', { id: exp._id, index })),
                )
              }}
            >
              <label>
                Lock one model for the final test
                <select name="winner">
                  {exp.data.board.map((r, i) => (
                    <option key={i} value={i}>
                      {i + 1} · {r.model} ({r.value})
                    </option>
                  ))}
                </select>
              </label>
              <button>Lock and test</button>
            </form>
          )}
        </>
      )}
    </section>
  )
}
