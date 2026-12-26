export function Pasta({ stamp = false }: { stamp?: boolean }) {
  return (
    <svg
      className={stamp ? undefined : "dish"}
      width="94"
      height="68"
      viewBox="0 0 94 68"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <g className={stamp ? undefined : "steam"}>
        <path d="M36 21c4-6-8-8 1-16m9 14c7-7-8-8 2-17m8 19c5-6-6-7 2-15" />
      </g>
      <path d="M11 44c3 19 69 19 72 0M18 51q12 14 29 12t29-12M23 39C-7 43 17 51 47 51s54-8 24-12" />
      <path d="M19 44c3-10 10-9 14-13s11-6 18-4q9-1 14 7 7 1 10 10M24 45q4-8 15-8t20-8m-30 6q11-1 19-8M31 46q5-6 13-6t19-8M40 46q11-1 23-10m-11 9q9-3 15-10m-5 10 8-7" />
      <path
        fill="currentColor"
        d="M35 32q-9 1-10-8 10-1 10 8m1-1q-2-8 5-9 2 6-5 9M18 51q29 8 58 0-7 7-29 7t-29-7"
      />
      <path d="M9 26l7 5M5 35l7 1m67-6 6-6m-3 12 7-2" />
    </svg>
  );
}

export default function Seal() {
  return (
    <svg className="seal" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <path id="upper" d="M 15 60 A 45 45 0 0 1 105 60" />
        <path id="lower" d="M 8 60 A 52 52 0 0 0 112 60" />
      </defs>
      <g fill="currentColor" textAnchor="middle">
        <text>
          <textPath href="#upper" startOffset="50%">
            TRATTORIA TAVOLA
          </textPath>
        </text>
        <text>
          <textPath href="#lower" startOffset="50%">
            ROMA · ITALIA
          </textPath>
        </text>
        <path d="M11 54q0 6 5 6-5 0-5 6 0-6-5-6 5 0 5-6m98 0q0 6 5 6-5 0-5 6 0-6-5-6 5 0 5-6" />
      </g>
      <g transform="translate(22 31) scale(.81)">
        <Pasta stamp />
      </g>
    </svg>
  );
}
