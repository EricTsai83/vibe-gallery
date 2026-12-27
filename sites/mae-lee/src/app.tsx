import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Globe,
  Download,
  Menu,
} from "lucide-react";
import Dialog from "./dialog";
import Album from "./album";
import { AirKiss, Monogram, Wordmark } from "./wordmark";

const sections = {
  Album: "앨범",
  Portfolio: "콘셉트 포토",
  Profile: "프로필",
  Contact: "문의",
};
const categories = {
  All: "전체",
  Outdoor: "야외",
  Studio: "스튜디오",
  Beauty: "뷰티",
};
const photos = [
  {
    title: "Still / Moving",
    kind: "Outdoor",
    city: "Seoul",
    alt: "Wind lifts her hair against the summer sky.",
    ko: "여름 하늘을 배경으로 바람에 흩날리는 머리카락.",
  },
  {
    title: "Redline",
    kind: "Outdoor",
    city: "Tokyo",
    alt: "A red racing jacket catches the flash on a Tokyo street.",
    ko: "도쿄 거리에서 플래시에 반짝이는 빨간 레이싱 재킷.",
  },
  {
    title: "Off Beat",
    kind: "Studio",
    city: "Tokyo",
    alt: "A dancer in a black blazer holds a low pose in the studio.",
    ko: "검은 재킷을 입고 스튜디오에서 낮은 자세를 취한 댄서.",
  },
  {
    title: "Pink Noise",
    kind: "Beauty",
    city: "Seoul",
    alt: "Crystal eyeliner and chrome nails in a pink close-up.",
    ko: "눈가의 크리스털과 크롬 네일이 돋보이는 핑크빛 클로즈업.",
  },
] as const;

function photoUrl(index: number, card = false) {
  // Cards use a lighter copy. The viewer and Save photo use the original.
  return "./Mae-Lee-Air-Kiss-0" + (index + 1) + (card ? "-card" : "") + ".webp";
}

function move(by: number, index: number) {
  return (index + by + photos.length) % photos.length;
}

export default function App() {
  const [menu, open] = useState(false);
  const [index, select] = useState<number>();
  const [type, filter] = useState("All");
  const [ko, setKo] = useState(false);
  const t = (en: string, kr: string) => (ko ? kr : en);
  const current = index === undefined ? undefined : photos[index];

  useEffect(() => {
    document.documentElement.lang = ko ? "ko" : "en";
  }, [ko]);

  const nav = Object.entries(sections).map(([name, translation]) => (
    <a key={name} href={"#" + name} onClick={() => open(false)}>
      {t(name === "Portfolio" ? "Concept Photos" : name, translation)}
      {name === "Contact" && <ArrowUpRight size={16} />}
    </a>
  ));

  return (
    <main>
      <section className="hero" id="Top">
        <picture>
          {/* Tall screens only show this slice of the photo. It keeps the
              74% object position, so the framing matches the full image. */}
          <source
            media="(max-aspect-ratio: 3/4)"
            srcSet="./hero-portrait.webp"
          />
          <img
            className="cover"
            src="./hero.webp"
            fetchPriority="high"
            alt={t(
              "A windblown portrait with silver hoops against the blue sky.",
              "푸른 하늘 아래 바람을 맞는 실버 링 귀걸이의 모델.",
            )}
          />
        </picture>
        <header className="topbar">
          <a className="logo" href="#Top" aria-label="Mae Lee">
            <Monogram />
          </a>
          <nav>{nav}</nav>
          <div className="language">
            <Globe size={17} strokeWidth={1.7} />
            <button lang="en" aria-pressed={!ko} onClick={() => setKo(false)}>
              EN
            </button>
            <span>/</span>
            <button lang="ko" aria-pressed={ko} onClick={() => setKo(true)}>
              KR
            </button>
          </div>
          <button
            className="menu"
            aria-label={t("Menu", "메뉴")}
            onClick={() => open(true)}
          >
            <Menu size={28} strokeWidth={1.6} />
          </button>
        </header>
        <div className="identity">
          <p className="label">
            {t("The 1st Mini Album", "첫 번째 미니 앨범")}
          </p>
          <h1>
            <a href="#Album" aria-label="Mae Lee — Air Kiss">
              <Wordmark />
              <AirKiss />
            </a>
          </h1>
        </div>
        <a className="explore label" href="#Album">
          <span className="circle">
            <ArrowDown />
          </span>
          {t("Explore the album", "앨범 보기")}
        </a>
      </section>
      <Album ko={ko} />
      <section className="collection" id="Portfolio">
        <div className="section-heading">
          <h2>{t("Concept Photos", sections.Portfolio)}</h2>
          <div className="filters">
            {Object.entries(categories).map(([key, translation]) => (
              <button
                key={key}
                aria-pressed={type === key}
                onClick={() => filter(key)}
              >
                {t(key, translation)}
              </button>
            ))}
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-x-[3vw] gap-y-12">
          {photos.map(
            (photo, i) =>
              (type === "All" || type === photo.kind) && (
                <button
                  key={photo.title}
                  className="photo"
                  aria-label={t("View ", "사진 보기 ") + photo.title}
                  onClick={() => select(i)}
                >
                  <span className="print">
                    <img
                      src={photoUrl(i, true)}
                      loading="lazy"
                      alt={t(photo.alt, photo.ko)}
                    />
                  </span>
                  <span className="caption">
                    <span className="label">0{i + 1}</span>
                    {photo.title}
                    <ArrowUpRight />
                  </span>
                </button>
              ),
          )}
        </div>
      </section>
      <section id="Profile">
        <div>
          <h2>{t("Profile", sections.Profile)}</h2>
          <p className="profile-name">
            {t("Mae Lee", "메이 리")} <span>{t("메이 리", "Mae Lee")}</span>
          </p>
          <p>
            {t(
              "Mae Lee is a singer and dancer based in Seoul. Her first solo mini album, Air Kiss, grew out of late-night rehearsals in Seoul and a summer spent recording in Tokyo.",
              "메이 리는 서울을 기반으로 활동하는 가수이자 댄서입니다. 서울에서 밤늦게까지 이어진 안무 연습과 도쿄에서 녹음하며 보낸 여름이 첫 솔로 미니 앨범 Air Kiss에 담겨 있습니다.",
            )}
          </p>
        </div>
        <figure>
          <img
            loading="lazy"
            src="./profile.webp"
            srcSet="./profile-560.webp 560w, ./profile-1000.webp 1000w, ./profile.webp 1254w"
            sizes="(max-width: 700px) 65vw, 34vw"
            alt={t(
              "Mae Lee smiles and makes a finger heart beside her cheek backstage.",
              "대기실에서 환하게 웃으며 볼 옆에 손가락 하트를 만드는 메이 리.",
            )}
          />
          <figcaption>
            <Monogram />
            <span className="label">Mae Lee ✦ Air Kiss</span>
          </figcaption>
        </figure>
      </section>
      <footer id="Contact">
        <span className="label">{t("Contact", sections.Contact)}</span>
        <a className="contact-link" href="mailto:studio@maelee.example">
          studio@maelee.example <ArrowUpRight />
        </a>
        <a
          className="circle"
          href="#Top"
          aria-label={t("Back to top", "맨 위로")}
        >
          <ArrowUp />
        </a>
      </footer>
      {menu && (
        <Dialog
          title={t("Menu", "메뉴")}
          dismiss={t("Close", "닫기")}
          close={() => open(false)}
        >
          <nav>{nav}</nav>
        </Dialog>
      )}
      {index !== undefined && current && (
        <Dialog
          title={t("Photograph", "사진")}
          dismiss={t("Close", "닫기")}
          close={() => select(undefined)}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") select(move(-1, index));
            if (event.key === "ArrowRight") select(move(1, index));
          }}
        >
          <div className="viewer">
            <div className="viewer-top label">
              0{index + 1} / 0{photos.length}
              <a href={photoUrl(index)} download>
                <Download size={17} />
                {t("Save photo", "사진 저장")}
              </a>
            </div>
            <img src={photoUrl(index)} alt={t(current.alt, current.ko)} />
            <div className="controls">
              <button
                className="circle"
                aria-label={t("Previous photograph", "이전 사진")}
                onClick={() => select(move(-1, index))}
              >
                <ArrowLeft />
              </button>
              <div aria-live="polite">
                {current.title}
                <small className="label">
                  {t(current.city, current.city === "Tokyo" ? "도쿄" : "서울")}{" "}
                  ✦ Air Kiss
                </small>
              </div>
              <button
                className="circle"
                aria-label={t("Next photograph", "다음 사진")}
                onClick={() => select(move(1, index))}
              >
                <ArrowRight />
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </main>
  );
}
