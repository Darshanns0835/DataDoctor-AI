import { DeleteAction } from './Controls'
import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  Folders,
  Database,
  HeartPulse,
  FlaskConical,
  BrainCircuit,
} from 'lucide-react'
import Shell, { Header, Metric, pages } from './Shell'
import { api, steps } from './api'
import { Table } from './main'
export default function Projects({ act, logout }) {
  const [list, set] = useState([]),
    [activity, show] = useState({ jobs: [], experiments: [] }),
    nav = useNavigate()
  const [filter, choose] = useState(''),
    [compare, select] = useState([])
  const [query, search] = useState('')
  const matches = list.filter((p) =>
    [p.name, p.state?.name].some((s) =>
      s?.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  )
  const page = Math.max(
    0,
    ['/', '/projects', '/library', '/history'].indexOf(useLocation().pathname),
  )
  const reload = async () => {
    const [p, a] = await Promise.all([api('projects'), api('activity')])
    set(p)
    show(a)
  }
  useEffect(() => {
    act(reload)
  }, [])
  const stage = (p) => (p.state ? Number(localStorage.getItem(p._id) || 1) : 0)
  const completion = (p) =>
    JSON.parse(localStorage.getItem('completed-' + p._id) || '[]').length
  const link = (p) => '/' + p._id + '/' + stage(p)
  const data = list.filter((p) => p.state)
  const project = (id) => list.find((p) => p._id === id)?.name
  const runs = activity.experiments.map((e) => {
    const d = e.data,
      r = d.board[d.lock ?? 0]
    const url = 'projects/' + e.project + '/experiments/' + e._id
    const checked = compare.includes(e._id)
    const actions = (
      <div className="rowActions">
        <Link to={'/' + e.project + '/5?run=' + e._id}>Review</Link>
        {d.report && (
          <a
            download
            href={
              '/api/projects/' +
              e.project +
              '/download/' +
              e._id +
              '/project.zip'
            }
          >
            ZIP
          </a>
        )}
        <DeleteAction
          label={'Delete run ' + e._id}
          description={
            'Permanently remove this experiment and its fitted model from ' +
            project(e.project) +
            '?'
          }
          remove={() =>
            act(async () => {
              await api(url, { confirm: e._id }, 'DELETE')
              select([])
              await reload()
            })
          }
        />
      </div>
    )
    return {
      project: project(e.project),
      actions,
      compare: (
        <input
          type="checkbox"
          aria-label={'Compare run ' + e._id}
          checked={checked}
          onChange={() =>
            select(
              checked
                ? compare.filter((id) => id !== e._id)
                : [...compare, e._id],
            )
          }
        />
      ),
      target: d.config.target,
      type: d.config.task,
      model: r.model,
      validation: r.validation,
      durationSeconds: d.durationMs != null ? d.durationMs / 1000 : undefined,
      test: d.report?.test,
      status: d.report ? 'Tested' : 'Validated',
      created: new Date(e.createdAt).toLocaleString(),
    }
  })
  const remove = (p) => (
    <DeleteAction
      label={'Delete ' + p.name}
      match={p.name}
      description="This permanently removes the project, its dataset, experiments and fitted models."
      remove={() =>
        act(async () => {
          await api('projects/' + p._id, { confirm: p.name }, 'DELETE')
          await reload()
        })
      }
    />
  )
  return (
    <Shell {...{ act, logout, page }}>
      <Header
        title={page ? pages[page] : 'Your data clinic.'}
        text={
          page
            ? 'Your private workspace'
            : 'Manage your datasets, treatments and trained models.'
        }
      />
      {!page && (
        <div className="metrics">
          {[
            'Active projects',
            'Uploaded datasets',
            'Needs attention',
            'Completed experiments',
            'Trained models',
          ].map((label, i) => (
            <Metric
              key={label}
              label={label}
              icon={
                [Folders, Database, HeartPulse, FlaskConical, BrainCircuit][i]
              }
              value={
                [
                  list.length,
                  data.length,
                  data.filter((p) => p.state.summary.quality < 95).length,
                  runs.length,
                  runs.filter((r) => r.status === 'Tested').length,
                ][i]
              }
            />
          ))}
        </div>
      )}
      {page < 2 && (
        <>
          <h2>My projects</h2>
          {data.length > 0 && (
            <Link className="consult" to={'/' + data[0]._id + '/1#ask'}>
              Ask DataDoctor about {data[0].name} →
            </Link>
          )}
          <form
            className="inline"
            onSubmit={(e) => {
              e.preventDefault()
              const name = e.target.elements.name.value
              act(async () =>
                nav('/' + (await api('projects', { name }))._id + '/0'),
              )
            }}
          >
            <label>
              Project name
              <input
                name="name"
                placeholder="Monthly sales"
                required
                maxLength={80}
              />
            </label>
            <button>New project</button>
            <button
              className="quiet"
              type="button"
              onClick={() =>
                act(async () =>
                  nav(
                    '/' +
                      (
                        await api('projects', {
                          name: 'Dataset ' + new Date().toLocaleString(),
                        })
                      )._id +
                      '/0',
                  ),
                )
              }
            >
              Upload dataset
            </button>
          </form>
          {!list.length && (
            <section>
              <h3>Start with a sample</h3>Create a project and choose Renewals
              or Sales on the upload screen. Both include common data quality
              issues to practice on.
            </section>
          )}
          {list.length > 0 && (
            <label>
              Search projects or files
              <input
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
          )}
          {list.length > 0 && !matches.length && <p>No matching projects.</p>}
          <div className="cards">
            {matches.map((p) => (
              <section key={p._id}>
                <h3>
                  <Link to={link(p)}>{p.name}</Link>
                </h3>
                <small>{new Date(p.updatedAt).toLocaleString()}</small>
                <p>
                  {p.state
                    ? p.state.name +
                      ' · ' +
                      (p.state.total ?? p.state.summary.count) +
                      ' × ' +
                      p.state.summary.columns.length
                    : 'No dataset yet'}
                </p>
                {p.state && (
                  <small>
                    Health · {p.state.summary.quality}/100{' '}
                    {p.state.sampled ? '(sample)' : ''}
                  </small>
                )}
                <progress max={8} value={completion(p)} />
                <small>{completion(p)}/8 actions recorded on this device</small>
                Last viewed · {steps[stage(p)]}
                <article>
                  <Link to={link(p)}>Continue project →</Link>
                  {remove(p)}
                </article>
              </section>
            ))}
          </div>
        </>
      )}
      {!page && data.length > 0 && (
        <div className="cards">
          <section>
            <h3>Dataset health</h3>
            {data.slice(0, 6).map((p) => (
              <label key={p._id}>
                {p.name} · {p.state.summary.quality}/100{' '}
                {p.state.sampled ? '(sample)' : ''}
                <progress max={100} value={p.state.summary.quality} />
              </label>
            ))}
          </section>
          <section>
            <h3>Workflow completion</h3>
            <small>Actions recorded on this device</small>
            {['0–2', '3–5', '6–8'].map((band, i) => {
              const count = list.filter(
                (p) => Math.floor(completion(p) / 3) === i,
              ).length
              return (
                <label key={band}>
                  {band} steps · {count} projects
                  <progress max={list.length} value={count} />
                </label>
              )
            })}
          </section>
        </div>
      )}
      {page === 2 && (
        <section>
          <Table
            interactive
            rows={data.map((p) => ({
              dataset: p.state.name,
              actions: (
                <div className="rowActions">
                  <Link to={'/' + p._id + '/1'}>Inspect</Link>
                  <a download href={'/api/projects/' + p._id + '/original'}>
                    Download
                  </a>
                  {remove(p)}
                </div>
              ),
              format: p.state.name.split('.').at(-1),
              bytes: p.state.size,
              rows: p.state.total ?? p.state.summary.count,
              columns: p.state.summary.columns.length,
              revision: p.__v,
              uploaded:
                p.state.uploaded && new Date(p.state.uploaded).toLocaleString(),
              project: p.name,
            }))}
          />
        </section>
      )}
      {(!page || page === 3) && (
        <>
          <section>
            <h2>Recent performance</h2>
            <p>
              Classification uses accuracy. Regression uses mean absolute error.
              Compare runs on the same target and split.
            </p>
            <label>
              Problem type
              <select value={filter} onChange={(e) => choose(e.target.value)}>
                <option value="">All tasks</option>
                <option>classification</option>
                <option>regression</option>
              </select>
            </label>
            <Table
              key={filter}
              interactive
              rows={runs.filter((r) => !filter || r.type === filter)}
            />
            {compare.length > 0 && (
              <>
                <h3>Selected experiments</h3>
                <Table
                  rows={runs
                    .filter((r, i) =>
                      compare.includes(activity.experiments[i]._id),
                    )
                    .map(({ actions, compare, ...metrics }) => metrics)}
                />
              </>
            )}
          </section>
          <section>
            <h2>Training jobs</h2>
            <Table
              rows={activity.jobs.map((j) => ({
                project: project(j.project),
                status: j.data.status,
                started: new Date(j.createdAt).toLocaleString(),
              }))}
            />
          </section>
        </>
      )}
    </Shell>
  )
}
