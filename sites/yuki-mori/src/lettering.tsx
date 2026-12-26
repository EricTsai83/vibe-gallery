import { artist } from "./content";

export function HomeLink({ onClick }: { onClick?: () => void }) {
  return (
    <a className="logo" href="#top" aria-label={`${artist.name} home`} onClick={onClick}>
      <svg
        className="w-full"
        aria-hidden="true"
        viewBox="0 0 224 70"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <g strokeWidth="3.4">
          <path
            fill="#fff9e6"
            d="M17 31C4 6 21 -6 31 23C35 -4 59 -4 45 28C71 46 55 64 31 64C5 64 -4 46 17 31Z"
          />
          <path fill="var(--red)" d="M7 35C-5 26 13 15 30 19Q43 21 36 28Q20 28 7 35ZM15 20L12 15" />
          <path d="M21 43v3m19-3v3M29 48h3m-1 1q-4 7-6 2m6-2q4 7 6 2" />
          <path d="M12 49l4-1m30 0 4 1" stroke="var(--red)" />
        </g>
        <path
          strokeWidth="7.5"
          d="M78 28l21-3-4 23M71 50l34-3M128 17l8 38m-19-24 26-5m-27 18 32-6M159 25l23-2m-25 15 29-3M168 27l1 18q0 11 16 6M199 21l.2 16m16-19q3 27-10 36"
        />
      </svg>
    </a>
  );
}

export function Poppy() {
  return (
    <svg aria-hidden="true" viewBox="0 0 62 60" fill="var(--red)">
      <path d="M26 18C17 -2 43 -7 41 17C56 2 71 25 46 30C70 41 51 60 38 43C39 67 13 62 21 42C1 56 -8 29 15 29C-3 14 19 0 26 18Z" />
      <path d="M24 32C20 22 37 17 39 28C41 39 26 42 24 32" fill="#ffce19" />
      <path
        d="M29 22q-11 5-4 13m13-8q3 8-7 11"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

// Both layouts print the same hand-drawn letters.
export function Lettering() {
  return (
    <h1 className="relative">
      <span className="sr-only">{artist.name}</span>
      <svg aria-hidden="true" className="stacked" viewBox="-8 0 560 506">
        <defs>
          <g id="yuki">
            <path d="M18 139Q11 129 22 119L50 97Q66 86 79 102L112 148C140 113 166 75 195 60C219 48 235 71 219 93C196 126 160 159 135 199C120 224 115 266 85 275C61 282 44 265 54 241L76 199Q44 170 18 139Z" />
            <path d="M184 147C201 116 236 123 228 154C223 171 211 190 215 196C226 197 247 168 258 133C266 107 301 107 304 129C306 144 296 185 295 216C294 242 260 246 252 222L251 212C209 271 149 249 166 196Q172 169 184 147Z" />
            <path d="M319 78C325 35 375 28 371 68L360 127C379 108 401 80 417 86C454 100 412 133 382 158L415 187C436 208 408 234 384 220L349 190Q346 230 321 229C293 228 307 186 308 169Z" />
            <path d="M445 107C452 78 497 76 493 106L476 185C473 211 428 215 430 185Q433 150 445 107ZM453 46C454 11 512 3 510 34C509 71 449 79 453 46Z" />
          </g>
          <g id="mori">
            <path d="M14 457C31 415 61 335 87 306Q102 291 120 295C147 295 138 347 142 368C165 335 185 291 211 276C232 263 251 274 249 302L235 442C233 473 184 483 183 452L186 381L149 435C133 458 111 454 105 434L96 380L62 464C49 496 1 489 14 457Z" />
            <path
              fillRule="evenodd"
              d="M252 393C252 337 293 294 334 294C415 294 378 449 295 449C266 449 252 425 252 393ZM297 391C299 419 344 382 333 349C327 324 294 366 297 391Z"
            />
            <path d="M393 311C397 286 426 277 433 296C457 261 492 275 477 308C470 320 452 324 438 345C427 362 427 382 422 401C416 429 375 432 376 402Z" />
            <path
              d="M490 310C497 282 531 281 530 304L518 384C512 411 473 419 474 391ZM483 249C483 214 536 205 530 239C526 270 481 282 483 249Z"
              transform="translate(-5 -4)"
            />
          </g>
        </defs>
        <use href="#yuki" />
        <use href="#mori" />
      </svg>
      <svg aria-hidden="true" className="inline-name hidden" viewBox="-8 0 1110 300">
        <use href="#yuki" />
        <use href="#mori" x="548" y="-205" />
      </svg>
      <svg aria-hidden="true" className="rays" viewBox="0 0 100 100" fill="var(--yellow)">
        <path d="M62 69Q111 34 91 29T56 60ZM30 46Q53 -4 34 0T21 45ZM68 94Q98 100 99 89T67 85Z" />
      </svg>
      <svg aria-hidden="true" className="glint" viewBox="0 0 100 130" fill="var(--yellow)">
        <path d="M34 10Q34 54 0 70Q33 68 41 111Q43 71 77 61Q44 55 34 10Z" />
        <path
          fill="var(--cream)"
          d="M85 82Q85 99 65 106Q82 108 86 128Q88 109 100 104Q87 99 85 82Z"
        />
      </svg>
    </h1>
  );
}
