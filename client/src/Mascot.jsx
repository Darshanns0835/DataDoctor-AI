import React from 'react'
const ink = '#14122a'
export function Mascot({ mood = 'happy' }) {
  const sick = mood === 'sick',
    peek = mood === 'peek'
  return (
    <svg
      aria-hidden="true"
      className={'mascot ' + mood}
      viewBox={sick ? '0 0 180 176' : peek ? '0 0 130 86' : '0 0 114 124'}
    >
      <g
        transform={
          sick
            ? 'translate(10 10) rotate(-8 65 76)'
            : peek
              ? 'translate(12 3)'
              : 'translate(2 2)'
        }
      >
        <g
          transform={sick ? 'scale(1.17 1.26)' : peek ? 'scale(.96)' : ''}
          stroke={ink}
          strokeWidth={sick ? 4 : 5}
          strokeLinejoin="round"
        >
          {sick && (
            <rect x="6" y="6" width="110" height="120" rx="16" fill={ink} />
          )}
          <rect width="110" height="120" rx="17" fill="white" />
          <path
            d="M0 27V17Q0 0 17 0H93Q110 0 110 17V27Z"
            stroke={sick || peek ? ink : 'none'}
            fill="#3ddd97"
          />
          <g fill={ink} stroke="none">
            {sick || peek ? (
              <>
                {[36, 74].map((x) => (
                  <g key={x}>
                    <circle cx={x} cy="56" r={peek ? 9 : 7.5} />
                    {peek && <circle cx={x + 3} cy="53" r="2.5" fill="white" />}
                  </g>
                ))}
              </>
            ) : (
              <>
                <path
                  d="M32 62Q40 49 48 62M64 62Q72 49 80 62"
                  stroke={ink}
                  strokeLinecap="round"
                  fill="none"
                />
                <path d="M32 80H80Q56 113 32 80" />
              </>
            )}
            <ellipse cx="20" cy="75" rx="10" ry="6" fill="#fe9ec4" />
            <ellipse cx="90" cy="75" rx="10" ry="6" fill="#fe9ec4" />
          </g>
          {sick && (
            <>
              <path
                d="M39 91Q46 81 54 89T66 90"
                fill="none"
                strokeLinecap="round"
              />
              <g transform="translate(63 85) rotate(21)">
                <rect width="66" height="8" rx="4" fill="white" />
                <circle cx="68" cy="4" r="9" fill="#ff5935" />
              </g>
            </>
          )}
          {peek &&
            [0, 110].map((x) => (
              <ellipse
                key={x}
                cx={x}
                cy="82"
                rx="12"
                ry="7"
                fill="white"
                strokeWidth="3.5"
              />
            ))}
        </g>
      </g>
    </svg>
  )
}
export function Badge({ index }) {
  return (
    <svg
      viewBox="0 0 96 96"
      className="badge"
      aria-hidden="true"
      stroke={ink}
      strokeWidth="5"
      strokeLinejoin="round"
    >
      <circle cx="48" cy="48" r="45" fill="white" />
      {index === 0 ? (
        <g transform="rotate(-42 48 48)">
          <rect x="18" y="36" width="60" height="24" rx="12" fill="#ff5935" />
          <path d="M48 36V60" />
        </g>
      ) : index === 1 ? (
        <g fill="#2c35d8">
          <path d="M24 48H72" />
          {[21, 64].map((x) => (
            <rect key={x} x={x} y="33" width="11" height="30" rx="5" />
          ))}
        </g>
      ) : (
        <path
          d="M48 19L57 39L77 42L62 56L66 76L48 66L30 76L34 56L19 42L39 39Z"
          fill="#fec530"
        />
      )}
    </svg>
  )
}
