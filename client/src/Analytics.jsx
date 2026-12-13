import React, { useState, useMemo } from 'react'
import { Table } from './main'
import { Metric } from './Shell'
export function Profile({ d, call }) {
  const remote = useMemo(() => (params) => call('page', params), [])
  const nums = d.fields.filter((f) => f.high != null).length
  const missing = d.fields.filter((f) => f.missing)
  return (
    <>
      <div className="metrics">
        {Object.entries({
          'Rows analyzed': d.count,
          Columns: d.columns.length,
          Missing: d.missing,
          Duplicates: d.duplicates,
          Numeric: nums,
          'Other types': d.columns.length - nums,
        }).map(([label, value]) => (
          <Metric key={label} {...{ label, value }} />
        ))}
      </div>
      <div className="split">
        <section>
          <div className="gauge" style={{ '--score': d.quality + '%' }}>
            <b>{d.quality}</b>
          </div>
          <h2>Quality · {d.quality}/100</h2>
          <b>
            {d.quality >= 95
              ? 'Healthy'
              : d.quality >= 75
                ? 'Needs attention'
                : 'Critical'}
          </b>
          <p>
            100 × fraction of filled cells × fraction of unique rows.{' '}
            {d.duplicates} duplicate rows beyond the first occurrence.
          </p>
          <h3>Missing values</h3>
          {missing.length
            ? missing.map((f) => (
                <label key={f.column}>
                  {f.column} · {f.missing} of {d.count}
                  <progress value={f.missing} max={d.count} />
                </label>
              ))
            : 'All cells filled.'}
        </section>
        <section className="help">
          <h3>Data insights</h3>
          <p>
            {missing.length
              ? 'Review gaps in ' +
                missing.map((f) => f.column).join(', ') +
                '. Compare treatments in Clean.'
              : 'Check for outliers before training.'}
          </p>
          <b>Possible classification targets</b>
          <p>
            {d.fields
              .filter((f) => f.distinct >= 2 && f.distinct <= 30)
              .map((f) => f.column)
              .join(', ') || 'None detected'}
          </p>
          <small>
            Based on category count alone. Choose the outcome you want to
            predict.
          </small>
        </section>
      </div>
      <section>
        <h2>Data preview</h2>
        <Table rows={d.sample} interactive remote={remote} />
      </section>
      <section>
        <h2>Schema and statistics</h2>
        <Table
          interactive
          rows={d.fields.map((f) => ({
            column: f.column,
            'Doctor’s note':
              [
                f.missing && 'Fill gaps',
                (f.IQR || f.Z || f.MAD) && 'Review outliers',
                (f.spaces || f.variants) && 'Check spelling',
              ]
                .filter(Boolean)
                .join(' · ') || 'No flags',
            type: f.type,
            distinct: f.distinct,
            missing: f.missing,
            mean: f.mean,
            median: f.median,
            min: f.low,
            max: f.high,
            IQR_flags: f.IQR,
            Z_flags: f.Z,
            MAD_flags: f.MAD,
            spaces: f.spaces,
            variants: f.variants,
          }))}
        />
      </section>
    </>
  )
}
export function Evaluation({ data }) {
  const { report: r, board, lock, config } = data
  const [tab, pick] = useState('Metrics')
  const clf = config.task === 'classification'
  const score = (v) => (clf ? (v * 100).toFixed(2) + '%' : v.toFixed(3))
  return (
    <>
      <h2>Understand how your models perform.</h2>
      <div className="cards">
        <Metric label="Selected model" value={board[lock].model} />
        <Metric label="Validation" value={score(board[lock].validation)} />
        <Metric label="Reserved test" value={score(r.test)} />
        <Metric label="Train − test" value={score(r.training - r.test)} />
      </div>
      {['Metrics', 'Feature weights'].map((t) => (
        <button
          className={t === tab ? '' : 'quiet'}
          key={t}
          onClick={() => pick(t)}
        >
          {t}
        </button>
      ))}
      {tab === 'Feature weights' ? (
        <Table
          interactive
          rows={Object.entries(r.weights || {}).map(([feature, weight]) => ({
            feature,
            weight,
          }))}
        />
      ) : clf ? (
        <>
          {r.balanced != null && (
            <p>
              Balanced accuracy · {score(r.balanced)} (mean recall across
              observed classes)
            </p>
          )}
          <h3>Confusion matrix</h3>
          <p>Rows are actual labels. Columns show predictions.</p>
          <Table
            rows={r.matrix.map((row, i) => ({
              actual: r.classes[i],
              ...Object.fromEntries(
                row.map((v, j) => ['Predicted ' + r.classes[j], v]),
              ),
            }))}
          />
          <p>
            Precision measures how often a prediction is right. Recall measures
            how many real cases were found. F1 balances both.
          </p>
          <Table
            rows={Object.entries(r.scores)
              .filter(([, v]) => typeof v === 'object')
              .map(([label, v]) => ({ label, ...v }))}
          />
          {r.auc != null && (
            <p>
              ROC AUC · {r.auc.toFixed(3)} · Average precision ·{' '}
              {r.ap.toFixed(3)}
            </p>
          )}
        </>
      ) : (
        <>
          <p>
            RMSE emphasizes larger errors. R² compares predictions with always
            guessing the mean.
          </p>
          <Table
            rows={[{ MAE: r.test, RMSE: r.rmse, MSE: r.rmse ** 2, 'R²': r.r2 }]}
          />
          <h3>Residuals · actual minus predicted</h3>
          <Plot points={r.residuals.slice(0, 400).map((y, i) => [i, y])} />
          {r.actual && (
            <>
              <h3>Actual versus predicted</h3>
              <Plot points={r.actual.map((x, i) => [x, r.predicted[i]])} />
            </>
          )}
        </>
      )}
      <h2>Understand what drives predictions.</h2>
      {r.importance.map(({ feature, impact }) => (
        <label key={feature}>
          {feature} · {impact.toFixed(4)}
          <progress
            max={Math.max(
              0.001,
              ...r.importance.map((i) => Math.abs(i.impact)),
            )}
            value={Math.abs(impact)}
          />
        </label>
      ))}
      <small>
        Bars show absolute change. A negative score means shuffling improved
        performance.
      </small>
    </>
  )
}
function Plot({ points }) {
  const range = (i) => {
    const v = points.map((p) => p[i])
    return [Math.min(...v), Math.max(...v)]
  }
  const [a, b] = range(0),
    [c, d] = range(1)
  return (
    <figure>
      <svg viewBox="0 0 600 180" width="100%" aria-label="Scatter plot">
        {points.map(([x, y], i) => (
          <circle
            key={i}
            cx={6 + (588 * (x - a)) / (b - a || 1)}
            cy={174 - (168 * (y - c)) / (d - c || 1)}
            r="3"
            fill="var(--accent)"
          >
            <title>
              {x} · {y}
            </title>
          </circle>
        ))}
      </svg>
      <figcaption>
        First {points.length} points · X {a.toFixed(2)} to {b.toFixed(2)} · Y{' '}
        {c.toFixed(2)} to {d.toFixed(2)}
      </figcaption>
    </figure>
  )
}

export function Relationships({ d, call, act, tab }) {
  const nums = d.fields.filter((f) => f.high != null).map((f) => f.column)
  const [data, save] = useState()
  const dates = tab === 'Date trends'
  if (nums.length < (dates ? 1 : 2))
    return (
      <p>
        Select a dataset with{' '}
        {dates ? 'a date and a numeric column' : 'two numeric columns'}.
      </p>
    )
  return (
    <form
      onChange={() => save(null)}
      onSubmit={(e) => {
        e.preventDefault()
        const params = Object.fromEntries(new FormData(e.target))
        act(async () => save(await call('explore', { ...params, dates })))
      }}
    >
      <div className="cards">
        <label>
          {dates ? 'Date' : 'X axis'}
          <select name="x">
            {(dates ? d.columns : nums).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Y axis
          <select name="y" defaultValue={nums.at(-1)}>
            {nums.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          First column contains
          <input name="query" maxLength={120} />
        </label>
      </div>
      <button>Analyze columns</button>
      {data && (
        <>
          {data.points ? (
            <>
              <p>
                First 500 complete pairs at most · {data.pairs} usable pairs
                from {data.count} matching rows.
              </p>
              <Plot points={data.points} />
              <Table rows={data.tests} />
              <p>
                These exploratory tests assume independent observations. Pearson
                measures linear association and Spearman measures rank
                association. Small p-values alone do not establish a meaningful
                effect.
              </p>
            </>
          ) : data.dates?.length ? (
            <>
              <h3>Daily mean · first 365 days at most</h3>
              <Plot points={data.dates.map(([, v], i) => [i + 1, v])} />
              <Table
                interactive
                rows={data.dates.map(([date, mean]) => ({ date, mean }))}
              />
            </>
          ) : (
            <p>
              Choose distinct columns with enough valid, varying observations.
            </p>
          )}
          <a
            download="filtered.json"
            href={
              'data:application/json,' +
              encodeURIComponent(JSON.stringify(data))
            }
          >
            Download displayed results
          </a>
        </>
      )}
    </form>
  )
}
export function Box({ field: f }) {
  if (f.q1 == null) return null
  const x = (v) => 10 + (480 * (v - f.low)) / (f.high - f.low || 1)
  return (
    <figure>
      <svg viewBox="0 0 500 64" width="100%">
        <path d="M10 32H490M10 20V44M490 20V44" stroke="currentColor" />
        <rect
          x={x(f.q1)}
          y="8"
          width={x(f.q3) - x(f.q1)}
          height="48"
          fill="var(--accent)"
        />
        <path
          d={'M' + x(f.median) + ' 8v48'}
          stroke="var(--gold)"
          strokeWidth="3"
        />
      </svg>
      <figcaption>
        Minimum, quartiles and maximum ·{' '}
        {[f.low, f.q1, f.median, f.q3, f.high]
          .map((v) => Number(v.toFixed(2)))
          .join(' / ')}
      </figcaption>
    </figure>
  )
}
export function ChartDownload() {
  return (
    <button
      className="quiet"
      onClick={(e) => {
        const svg = e.currentTarget.parentNode.querySelector('svg')
        if (!svg) return
        const a = document.createElement('a')
        a.href =
          'data:image/svg+xml;charset=utf-8,' +
          encodeURIComponent(new XMLSerializer().serializeToString(svg))
        a.download = 'distribution.svg'
        a.click()
      }}
    >
      Download chart
    </button>
  )
}
