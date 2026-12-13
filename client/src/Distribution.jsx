import React from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts'

function label(text) {
  const range = text.match(/^\(([-.\d]+), ([-.\d]+)\]$/)
  if (range)
    return range
      .slice(1)
      .map((x) => Number(Number(x).toFixed(1)))
      .join('–')
  return text.length > 16 ? text.slice(0, 14) + '…' : text
}
export default function Distribution({ data }) {
  return (
    <>
      <ResponsiveContainer
        width="100%"
        height={Math.max(150, 38 * data.length + 36)}
      >
        <BarChart data={data} layout="vertical" margin={{ right: 52 }}>
          <XAxis stroke="var(--sub)" type="number" allowDecimals={false} />
          <YAxis
            stroke="var(--sub)"
            type="category"
            dataKey="label"
            interval={0}
            width={114}
            tick={{ fontSize: 14 }}
            tickFormatter={label}
          />
          <Tooltip
            contentStyle={{ background: 'var(--paper)', color: 'var(--ink)' }}
          />
          <Bar
            dataKey="count"
            fill="var(--accent)"
            isAnimationActive={false}
            label={{ position: 'right', fontSize: 14, fill: 'var(--ink)' }}
          />
        </BarChart>
      </ResponsiveContainer>
      <details>
        <summary>Exact values and counts</summary>
        {data.map(({ label, count }) => (
          <p key={label}>
            {label} · {count}
          </p>
        ))}
      </details>
    </>
  )
}
