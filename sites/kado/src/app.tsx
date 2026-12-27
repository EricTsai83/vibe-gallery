import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Plus } from "lucide-react";
import Dialog from "./dialog";
import Cover from "./cover";

const projects = [
  {
    name: "中庭の家",
    place: "東京",
    year: 2026,
    image: "./0.webp",
    detail: "./hero.webp",
    alt: "楓の木陰から見た中庭と深い軒のある家",
    text: "障子を開けると、中庭の楓が目の前に広がります。朝の光は縁側を渡り、畳の縁まで届きます。",
  },
  {
    name: "森の間",
    place: "長野",
    year: 2025,
    image: "./1.webp",
    alt: "森に面した窓と木の天井に囲まれた書斎",
    text: "椅子に腰掛けると、低く抑えた天井の先に森が広がります。引き戸を開け放てば、小さな書斎がそのまま縁側になります。",
  },
  {
    name: "岬の家",
    place: "伊豆",
    year: 2024,
    image: "./2.webp",
    alt: "海を望む白い石造りのテラス",
    text: "白い壁に沿って歩き、最後の角を曲がると海が現れます。床に座ったときに、水平線が目の高さにくるように窓を設けました。",
  },
];

const approach = [
  [
    "敷地を読む",
    "敷地で一日を過ごし、時間とともに移ろう光や、通りから聞こえる音を記録します。",
  ],
  [
    "模型で確かめる",
    "五十分の一の模型をつくり、椅子に座ったときの眺めを確かめながら、窓の高さを決めます。",
  ],
  [
    "原寸で納める",
    "木と塗り壁が接する部分などは、大工や左官職人と原寸の見本をつくり、納まりを決めます。",
  ],
];

function Method({ title, text }: { title: string; text: string }) {
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();

  return (
    <div className="method">
      <h4>
        <button
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded(!expanded)}
        >
          {title}
          <Plus aria-hidden="true" />
        </button>
      </h4>
      <div id={panelId} className="method-panel" inert={!expanded}>
        <div>
          <p>{text}</p>
        </div>
      </div>
    </div>
  );
}

// The native lazy-load margin can include every project on the first screen.
// Reserve the square photo slots and let each approach the viewport first.
function SectionPhoto({ src, alt = "" }: { src: string; alt?: string }) {
  const photo = useRef<HTMLImageElement>(null);
  const [load, setLoad] = useState(() => !("IntersectionObserver" in window));
  useEffect(() => {
    if (load) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setLoad(true);
      },
      { rootMargin: "240px 0px" },
    );
    observer.observe(photo.current!);
    return () => observer.disconnect();
  }, [load]);
  return (
    <img
      ref={photo}
      className="aspect-square w-full"
      src={load ? src : undefined}
      width={615}
      height={615}
      alt={load ? alt : ""}
    />
  );
}

export default function App() {
  const [selected, show] = useState<number>();
  const [note, read] = useState(false);
  const current = selected === undefined ? null : projects[selected];
  const next = ((selected ?? 0) + 1) % projects.length;
  return (
    <main>
      <Cover project={projects[0]} open={() => show(0)} />
      <section id="Projects" className="page-section">
        <h2>作品一覧</h2>
        <div className="grid sm:grid-cols-3 gap-x-[2vw] gap-y-12">
          {projects.map(({ name, place, year, image }, i) => (
            <button key={name} onClick={() => show(i)} className="project">
              <SectionPhoto src={image} />
              <span className="project-name">
                {name}
                <ArrowUpRight aria-hidden="true" />
              </span>
              <small>
                {place}　{year}年竣工
              </small>
            </button>
          ))}
        </div>
      </section>
      <section
        className="page-section grid md:grid-cols-2 gap-[6vw]"
        id="Studio"
      >
        <SectionPhoto src="./3.webp" alt="設計図と住宅模型が並ぶ事務所の作業台" />
        <div>
          <h2>事務所</h2>
          <p className="studio-text">
            2013年、東京でカド建築設計事務所を開きました。窓辺に差す光や、その土地の素材、庭と部屋のつながりを大切に、全国で住宅や小さな公共施設を設計しています。
          </p>
          <section id="Approach">
            <h3>設計手法</h3>
            {approach.map(([title, text]) => (
              <Method key={title} title={title} text={text} />
            ))}
          </section>
        </div>
      </section>
      <footer className="grid sm:grid-cols-2 gap-12">
        <div id="Journal">
          <h3>設計日誌</h3>
          <button onClick={() => read(true)}>
            模型室の影 <ArrowUpRight aria-hidden="true" />
          </button>
        </div>
        <div id="Contact">
          <h3>ご相談</h3>
          <a href="mailto:studio@kado.example">
            メールで問い合わせる <ArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </footer>
      {current && (
        <Dialog
          key={selected}
          title={current.name}
          close={() => show(undefined)}
        >
          <h2>{current.name}</h2>
          <small>
            {current.place}　{current.year}年竣工
          </small>
          <img
            className="max-h-[44vh] w-full object-cover"
            src={current.detail ?? current.image}
            alt={current.alt}
          />
          <p>{current.text}</p>
          <button className="next" onClick={() => show(next)}>
            <small>次の作品</small>
            {projects[next].name}
            <ArrowRight aria-hidden="true" />
          </button>
        </Dialog>
      )}
      {note && (
        <Dialog title="模型室の影" close={() => read(false)}>
          <h2>模型室の影</h2>
          <img src="./3.webp" alt="冬の光が差し込む模型室の作業台" />
          <p>
            冬の午後、「中庭の家」の模型を窓辺に置くと、食卓に細い影が落ちました。厚紙でつくった屋根を六ミリだけ切り詰めてみると、食卓の奥まで日が差しました。実際の家では、軒の出を三十センチ短くしました。
          </p>
        </Dialog>
      )}
    </main>
  );
}
