import Cleaning from './Cleaning'
import { Profile, Relationships, Box, ChartDownload } from './Analytics'
import React from 'react'
import { Models, Results } from './Models'
const Distribution = React.lazy(() => import('./Distribution'))
import { Table } from './main'
export default function Stage({
  n,
  s,
  set,
  act,
  call,
  base,
  go,
  revision,
  complete,
}) {
  const d = s.summary
  const [tab, view] = React.useState(
    location.hash === '#tests' ? 'Statistical tests' : 'Overview',
  )
  React.useEffect(() => {
    const follow = () => {
      if (location.hash === '#tests') view('Statistical tests')
    }
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [])
  const [analysis, result] = React.useState()
  const [column, pick] = React.useState(d.columns[0])
  const field = d.fields.find((f) => f.column === column)
  if (n === 1) return <Profile {...{ d, call }} />
  if (n === 2) return <Cleaning {...{ s, call, revision, set }} />
  if (n === 3)
    return (
      <section>
        <div className="tabs">
          {[
            'Overview',
            'Distributions',
            'Relationships',
            'Correlations',
            'Outliers',
            'Statistical tests',
            'Date trends',
          ].map((t) => (
            <button
              key={t}
              className={t === tab ? '' : 'quiet'}
              onClick={() => view(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {['Relationships', 'Statistical tests', 'Date trends'].includes(
          tab,
        ) && <Relationships key={tab} {...{ d, act, call, tab }} />}
        {['Overview', 'Distributions'].includes(tab) && (
          <>
            <h2>How often values occur</h2>
            <select
              aria-label="Explore column"
              value={column}
              onChange={(e) => pick(e.target.value)}
            >
              {d.columns.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <p>
              Ten ranges or the ten most common categories, excluding blanks.
            </p>
            <div>
              <React.Suspense fallback={<p>Loading chart…</p>}>
                <Distribution data={d.charts[d.columns.indexOf(column)]} />
              </React.Suspense>
              <ChartDownload />
            </div>
            <Box field={field} />
          </>
        )}
        {['Overview', 'Correlations'].includes(tab) && (
          <>
            <h3>Values that move together</h3>
            <p>
              Closer to 1 or −1 means a stronger linear relationship. This does
              not establish cause.
            </p>
            {d.heatmap?.columns.length > 1 && (
              <div className="scroll">
                <table>
                  <caption>
                    Pearson correlation · first 15 numeric columns at most
                  </caption>
                  <thead>
                    <tr>
                      <th>Feature</th>
                      {d.heatmap.columns.map((c) => (
                        <th key={c}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {d.heatmap.values.map((row, i) => (
                      <tr key={i}>
                        <th>{d.heatmap.columns[i]}</th>
                        {row.map((v, j) => (
                          <td
                            key={j}
                            style={{
                              backgroundColor:
                                v == null
                                  ? 'transparent'
                                  : v < 0
                                    ? 'rgba(254,158,196,' +
                                      Math.abs(v) * 0.42 +
                                      ')'
                                    : 'rgba(61,221,151,' + v * 0.45 + ')',
                            }}
                          >
                            {v ?? '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Table rows={d.pairs} />
          </>
        )}
        {['Overview', 'Outliers'].includes(tab) && (
          <>
            <details open={tab === 'Outliers'}>
              <summary>Find unusual rows and groups</summary>
              <p>
                First 2,000 rows and 25 numeric columns. A flag is a reason to
                review a row. No rows are removed. Forecast repeats the last
                observed value of the first numeric column in file order.
              </p>
              {[
                'Isolation Forest',
                'LOF',
                'DBSCAN',
                'One-Class SVM',
                'KMeans',
                'Forecast',
              ].map((method) => (
                <button
                  key={method}
                  onClick={() =>
                    act(async () =>
                      result({
                        method,
                        ...(await call('advanced', { method })),
                      }),
                    )
                  }
                >
                  {method}
                </button>
              ))}
              {analysis && (
                <div role="status">
                  <h3>{analysis.method}</h3>
                  {analysis.method === 'Forecast' ? (
                    <p>
                      Next {analysis.column} estimate ·{' '}
                      {analysis.nextValue.toFixed(2)}. Average past error ·{' '}
                      {analysis.rollingMAE.toFixed(2)}.
                    </p>
                  ) : (
                    <>
                      <p>
                        {analysis.flagged} of {analysis.rows} rows flagged for
                        review.
                      </p>
                      {analysis.firstRows.length > 0 && (
                        <p>
                          First flagged row numbers ·{' '}
                          {analysis.firstRows.join(', ')}
                        </p>
                      )}
                      {['KMeans', 'DBSCAN'].includes(analysis.method) && (
                        <Table
                          rows={Object.entries(analysis.counts).map(
                            ([group, rows]) => ({
                              group: group === '-1' ? 'Unassigned' : group,
                              rows,
                            }),
                          )}
                        />
                      )}
                    </>
                  )}
                </div>
              )}
            </details>
            <Table
              rows={d.fields
                .filter((f) => f.high != null)
                .map(({ column, IQR, Z, MAD }) => ({ column, IQR, Z, MAD }))}
            />
          </>
        )}
      </section>
    )
  if (n === 4) return <Models {...{ s, act, call, go }} />
  if (n === 5) return <Results {...{ act, call }} />
  if (n === 6) return <Predict {...{ act, call }} />
  if (n === 7)
    return (
      <>
        <section>
          <h2>Checkup summary</h2>
          <p>
            {d.count} rows analyzed · {d.columns.length} columns · Quality{' '}
            {d.quality}/100 · {d.missing} missing values
          </p>
        </section>
        <Downloads {...{ act, call, base, complete }} />
      </>
    )
  return null
}

function Predict({ act, call }) {
  const [exp, set] = React.useState(),
    [values, show] = React.useState(),
    [batch, toggle] = React.useState(false)
  React.useEffect(() => {
    act(async () => set((await call('experiments')).find((e) => e.data.report)))
  }, [])
  if (!exp) return <p>Lock and test a model first.</p>
  const read = (f, form) => {
    if (f)
      act(async () => {
        if (f.size > 950000) throw Error('Use a JSON batch under 950 KB')
        form.elements.batch.value = await f.text()
      })
  }
  const r = exp.data.report
  const predict = (items) =>
    act(async () => {
      show(null)
      const { values, probabilities } = await call('predict', {
        id: exp._id,
        items,
      })
      show(
        values.map((prediction, i) => ({
          row: i + 1,
          prediction,
          ...(probabilities ? { probability: probabilities[i] } : {}),
        })),
      )
    })
  return (
    <section>
      <button className={batch ? 'quiet' : ''} onClick={() => toggle(false)}>
        Individual prediction
      </button>
      <button className={!batch ? 'quiet' : ''} onClick={() => toggle(true)}>
        Batch prediction
      </button>
      <h3>{exp.data.board[exp.data.lock].model}</h3>
      <form
        hidden={batch}
        onSubmit={(e) => {
          e.preventDefault()
          predict([Object.fromEntries(new FormData(e.target))])
        }}
      >
        <h2>Predict {exp.data.config.target}</h2>
        <p>
          These example values come from a training row. Replace them with your
          own.
        </p>
        {r.features.map((k) => (
          <label key={k}>
            {k}
            <input
              type={r.numbers.includes(k) ? 'number' : 'text'}
              step="any"
              name={k}
              defaultValue={r.example[k]}
              required
            />
          </label>
        ))}
        <button>Predict one</button>
      </form>
      <form
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          read(e.dataTransfer.files[0], e.currentTarget)
        }}
        hidden={!batch}
        onSubmit={(e) => {
          e.preventDefault()
          const text = e.target.elements.batch.value
          act(() => predict(JSON.parse(text)))
        }}
      >
        <label>
          Drop or upload JSON records
          <input
            type="file"
            accept=".json"
            onChange={(e) => read(e.target.files[0], e.target.form)}
          />
        </label>
        <details>
          <summary>Review or paste batch input</summary>
          <label>
            Batch · paste up to 1,000 JSON records
            <textarea
              name="batch"
              rows={5}
              defaultValue={JSON.stringify([r.example, r.example], null, 2)}
            />
          </label>
        </details>
        <button>Predict batch</button>
      </form>
      {values && (
        <>
          <a
            download="predictions.json"
            href={
              'data:application/json;charset=utf-8,' +
              encodeURIComponent(JSON.stringify(values))
            }
          >
            Download prediction results
          </a>
          <Table rows={values} interactive={values.length > 20} />
        </>
      )}
    </section>
  )
}

function Downloads({ act, call, base, complete }) {
  const [list, set] = React.useState([])
  React.useEffect(() => {
    act(async () =>
      set((await call('experiments')).filter((e) => e.data.report)),
    )
  }, [])
  if (!list.length) return <p>Lock and test a model before downloading.</p>
  return list.map((e) => (
    <section key={e._id}>
      <h2>
        {e.data.config.target} · {new Date(e.createdAt).toLocaleString()}
      </h2>
      <p>
        The ZIP includes your private original table, current cleaning history,
        notebook, model and Python scripts. Keep it private.
      </p>
      <p>
        Extract the archive. In a private Python 3.12 environment run{' '}
        <code>pip install -r requirements.txt</code>, then{' '}
        <code>python train_model.py</code> and <code>python predict.py</code>.
      </p>
      <article>
        <a download href={'/api/' + base + '/original'}>
          Download original dataset
        </a>
      </article>
      <div className="cards">
        {[
          'project.zip',
          'config.json',
          'experiment.ipynb',
          'train_model.py',
          'cleaned.csv',
          'report.html',
          'model.joblib',
        ].map((k) => (
          <section key={k} className={k === 'project.zip' ? 'help' : ''}>
            <h3>{k.split('.').at(-1).toUpperCase()}</h3>
            <p>
              {
                {
                  'project.zip':
                    'Full source, working data, reports and replay tools',
                  'config.json': 'Experiment settings and fold assignments',
                  'experiment.ipynb':
                    'Notebook for replay in the extracted project',
                  'train_model.py': 'Training script for the extracted project',
                  'cleaned.csv': 'Approved descriptive changes',
                  'report.html': 'Reserved test and model diagnostics',
                  'model.joblib': 'Fitted model and preprocessing pipeline',
                }[k]
              }
            </p>
            <a
              download
              onClick={() => {
                if (k === 'project.zip') complete(7)
              }}
              href={'/api/' + base + '/download/' + e._id + '/' + k}
            >
              Download {k}
            </a>
          </section>
        ))}
      </div>
    </section>
  ))
}
