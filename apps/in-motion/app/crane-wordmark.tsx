// D4 lettering. The fine gaps in the strokes let the background show through.
const lowerE =
  "M17 81C17 103 38 109 59 89Q49 112 27 112C-9 112 -9 60 29 48Q53 40 58 66L17 81Z M17 76L41 65C42 45 22 47 17 76Z M8 69Q1 93 21 106Q4 92 8 69Z";
const lowerL =
  "M-1 10L23 -3L27 4L21 91Q21 103 35 95L17 113Q2 111 4 94L9 26Q10 14 -1 10Z M14 31L10 88L14 54Z";

export default function CraneWordmark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="-3 -29 788 192"
      fill="currentColor"
      fillRule="evenodd"
    >
      <path
        d="M0 13Q17 11 31 4Q37 6 41 18L66 91L99 4L127 9C99 19 85 82 60 118L48 108L20 31Q15 16 0 13Z M26 27L53 102L36 51Z M77 72Q98 18 108 13Q97 21 77 72Z"
      />
      <path
        transform="translate(105)"
        d="M-3 55L21 43L26 49L23 91Q23 103 37 96L19 113Q6 112 6 98L8 69Q8 59 -3 55Z"
      />
      <path fill="var(--fillet)" d="M114 28L125 18L136 27L125 37Z" />
      <path
        transform="translate(149)"
        d="M-5 6L21 -6L25 0L22 60Q53 35 67 55C89 85 50 128 14 108L1 115L5 23Q6 9 -5 6Z M21 65L20 93Q23 108 40 106C60 102 63 52 36 58Q28 59 21 65Z M11 22L9 96L12 72Z"
      />
      <path transform="translate(231)" d={lowerE} />
      <path
        d="M415 43C408 26 396 14 379 14C353 14 335 34 338 64C341 91 363 110 383 109C398 109 406 99 400 77Q389 78 373 72C396 74 410 56 428 70C410 73 416 97 418 105C364 130 309 93 324 47C333 20 363 4 395 12Q406 15 412 10C417 16 419 31 415 43Z M343 28C320 48 327 85 355 101 329 83 323 49 343 28Z"
      />
      <path
        transform="translate(435)"
        d="M0 63Q34 32 49 53C57 69 37 110 64 94L48 112Q35 111 34 102C11 124 -12 104 5 89L35 74C40 47 24 48 16 70Z M35 79C8 92 15 114 33 98Z"
      />
      <path transform="translate(501)" d={lowerL} />
      <path transform="translate(543 -5) scale(1 1.044)" d={lowerL} />
      <path transform="translate(583)" d={lowerE} />
      <path
        transform="translate(651)"
        d="M-2 56L20 44Q26 47 24 64Q43 41 52 46L48 63C20 55 30 96 17 108L1 114Q8 92 7 67Q7 59 -2 56Z"
      />
      <path
        d="M711 48C735 47 733 82 747 99C755 79 768 57 757 44Q773 47 779 55C757 77 751 126 721 145C694 162 664 143 634 142C678 137 714 160 740 109C723 101 727 62 711 48Z M693 149Q720 145 739 116Q723 144 693 149Z"
      />
      <path
        fill="var(--fillet)"
        d="M643 146C672 147 692 168 724 146C693 173 672 150 643 146Z"
      />
    </svg>
  );
}
