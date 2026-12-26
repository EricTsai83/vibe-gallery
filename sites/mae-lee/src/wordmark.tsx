const m = "M0 140V0H73L96 73L120 0H192V140H143V57L116 140H75L48 57V140Z";
const a = "M0 140L54 0H128L181 140H122L116 119H63L56 140ZM74 83H105L90 35Z";
const e = "M0 0H137V36H54V53H131V86H54V104H137V140H0Z";
const l = "M0 0H55V99H127V140H0Z";
const flare =
  "M0 -57C3 -11 8 -6 53 0C8 4 4 10 0 57C-4 10 -9 5 -53 0C-9 -5 -4 -11 0 -57Z";

export function Monogram() {
  return (
    <svg viewBox="0 0 380 185" fill="currentColor" aria-hidden="true">
      <g transform="translate(45 29) skewX(-17)">
        <path d={m} />
        <path d={l} transform="translate(200)" />
      </g>
      <path d={flare} transform="translate(324 56)" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <svg
      viewBox="0 0 600 355"
      fill="currentColor"
      role="img"
      aria-label="Mae Lee"
    >
      <ellipse
        cx="289"
        cy="177"
        rx="315"
        ry="95"
        transform="rotate(-27 289 177)"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      <g transform="translate(63 34) skewX(-17)">
        <path d={m} />
        <path d={a} fillRule="evenodd" transform="translate(198)" />
        <path d={e} transform="translate(385)" />
        <path d={l} transform="translate(85 147)" />
        <path d={e} transform="translate(220 147)" />
        <path d={e} transform="translate(365 147)" />
      </g>
      <path d={flare} transform="translate(535 235) scale(1.07)" />
      <path d={flare} transform="translate(576 178) scale(.45)" />
    </svg>
  );
}

// Hand-lettered title shared by the poster and the album sleeve.
export function AirKiss() {
  return (
    <svg
      className="air-kiss"
      viewBox="0 0 566 181"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="8"
      aria-hidden="true"
    >
      <path d="M8 148C40 103 118 8 140 11C149 15 98 95 92 138Q91 149 119 119M16 104Q68 88 157 85" />
      <path d="M154 78C110 140 138 135 188 81L165 127Q212 60 221 76Q208 102 241 85M169 53L177 44" />
      <path d="M300 13Q264 71 233 141M393 11C372 12 288 71 256 85C280 79 295 162 374 135" />
      <path d="M361 76C315 143 355 136 404 72M379 49L388 40M420 70C405 59 368 87 395 99C443 119 353 143 374 116L460 71M472 68C457 57 420 85 448 96C506 116 407 147 425 120Q435 105 485 95" />
      <path
        strokeWidth="6"
        d="M484 77C444 6 502 21 502 49C553 -12 595 36 484 77ZM59 172C160 147 436 145 530 131Q509 138 494 151"
      />
    </svg>
  );
}
