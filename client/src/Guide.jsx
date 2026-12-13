import React from 'react'
export default function Guide({ call, act, n, ready }) {
  const [chat, set] = React.useState([]),
    [busy, wait] = React.useState(false),
    [question, ask] = React.useState('')
  return (
    <>
      <p>
        {ready
          ? 'llama3.2:3b available'
          : 'Local AI unconfirmed · fallback available'}
      </p>
      {chat.map(({ question, source, text, evidence }, i) => (
        <section key={i}>
          <b>{question}</b>
          <p>{evidence}</p>
          {text}
          <small>{source}</small>
          <button
            className="quiet"
            onClick={() =>
              act(() => navigator.clipboard.writeText(text + ' ' + evidence))
            }
          >
            Copy answer
          </button>
        </section>
      ))}
      <button
        className="quiet"
        onClick={() =>
          ask(
            [
              'What should I check first?',
              'What problems exist in this dataset?',
              'Why use median imputation?',
              'What does correlation mean?',
              'Which model should I choose?',
              'Why might test performance be lower?',
              'What influences predictions?',
              'How can I reproduce my work?',
            ][n],
          )
        }
      >
        Suggest a question
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          wait(true)
          act(async () => {
            try {
              const reply = await call('guide', { question })
              set((c) => [...c, { question, ...reply }])
              ask('')
            } finally {
              wait(false)
            }
          })
        }}
      >
        <label>
          Ask about this project
          <input
            value={question}
            onChange={(e) => ask(e.target.value)}
            maxLength={500}
            required
          />
        </label>
        <button disabled={busy}>
          {busy ? 'Checking evidence…' : 'Ask local assistant'}
        </button>
      </form>
      <button className="quiet" onClick={() => set([])}>
        Clear conversation
      </button>
    </>
  )
}
