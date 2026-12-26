import { useState, useEffect } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import Dialog from "./dialog";
const projects = [
  [
    "Courtyard House",
    "中庭の家",
    "Tokyo",
    "東京",
    "2026",
    "Two concrete walls frame a courtyard around a mature maple. The living room opens along its full length to a low stone terrace.",
    "二枚のコンクリートの壁が、古い楓を囲む中庭をつくります。居間の全面は石のテラスに開きます。",
  ],
  [
    "Forest Room",
    "森の間",
    "Nagano",
    "長野",
    "2025",
    "A low oak ceiling draws the eye to the forest. Sliding doors turn a small reading room into an open porch.",
    "低いオークの天井が森へと視線を導きます。引き戸を開けると、小さな書斎は縁側に変わります。",
  ],
  [
    "House at the Cape",
    "岬の家",
    "Izu",
    "伊豆",
    "2024",
    "Pale walls keep the sea out of sight until the last turn. A single opening holds the horizon just above the floor.",
    "白い壁に沿って進むと、最後の曲がり角で海が現れます。大きな開口部が水平線を切り取ります。",
  ],
];
const approach = [
  [
    "Listen",
    "聞く",
    "We spend a day at the site, following the light and mapping the sounds of the street.",
    "敷地で一日を過ごし、光の動きと街の音を記録します。",
  ],
  [
    "Model",
    "つくる",
    "Cardboard studies at 1:50 let us test a view from a seated position before fixing the height of a window.",
    "縮尺五十分の一の模型で座った位置からの眺めを確かめ、窓の高さを決めます。",
  ],
  [
    "Build",
    "建てる",
    "At full scale we work with carpenters and plasterers to refine the places where two materials meet.",
    "大工や左官職人とともに、素材の継ぎ目を原寸で検討します。",
  ],
];
export default function App() {
  const [jp, switchLanguage] = useState(false);
  const t = (a: string, b: string) => (jp ? b : a);
  const [selected, show] = useState<number>();
  const [note, read] = useState(false);
  useEffect(() => {
    document.documentElement.lang = jp ? "ja" : "en";
  }, [jp]);
  const current = selected === undefined ? null : projects[selected];
  return (
    <main>
      <header className="topbar">
        <a href="#" className="logo">
          KADO
        </a>
        <nav>
          {["Projects", "Studio", "Approach", "Journal", "Contact"].map(
            (s, i) => (
              <a href={"#" + s} key={s}>
                {t(s, ["作品", "事務所", "設計手法", "日誌", "ご相談"][i])}
              </a>
            ),
          )}
        </nav>
        <div className="flex gap-1">
          <button aria-pressed={jp} onClick={() => switchLanguage(true)}>
            JP
          </button>
          /
          <button aria-pressed={!jp} onClick={() => switchLanguage(false)}>
            EN
          </button>
        </div>
      </header>
      <h1>
        <svg viewBox="0 0 740 124" role="img" aria-label="Kado">
          <g fill="currentColor">
            <path d="M0 2H20V63L117 2H155L56 63L154 122H116L38 75L20 87V122H0Z" />
            <path
              fillRule="evenodd"
              d="M126 122L221 2H248L344 122H318L294 92H175L151 122ZM190 74H280L235 17Z"
            />
            <path
              fillRule="evenodd"
              d="M348 2H453C566 2 566 122 453 122H348ZM369 19V105H452C537 105 537 19 452 19Z"
            />
            <path
              fillRule="evenodd"
              d="M642 0C709 0 740 21 740 62S709 124 642 124 544 103 544 62 575 0 642 0ZM642 17C589 17 565 32 565 62S589 107 642 107 719 92 719 62 695 17 642 17Z"
            />
          </g>
        </svg>
      </h1>
      <div className="strap">
        <p>
          {t("Architecture", "建築設計")}
          <br />
          {t("Studio", "事務所")}
          <br />
          {t("Tokyo", "東京")}
        </p>
        <p>
          {t("Spaces for", "静かに")}
          <br />
          {t("a quieter life.", "暮らす空間。")}
        </p>
      </div>
      <button
        className="block w-full"
        aria-label={t("Open Courtyard House", "中庭の家を見る")}
        onClick={() => show(0)}
      >
        <img
          className="house"
          src="./hero.webp"
          alt={t("Courtyard House", "中庭の家")}
        />
      </button>
      <section id="Projects" className="p-[3vw] py-20">
        <h2>{t("Projects", "作品")}</h2>
        <div className="grid sm:grid-cols-3 gap-6">
          {projects.map(([en, ja, city, place, year], i) => (
            <button className="group" key={en} onClick={() => show(i)}>
              <div className="overflow-hidden">
                <img
                  className="group-hover:scale-105 w-full"
                  src={"./" + i + ".webp"}
                  alt=""
                />
              </div>
              <span className="flex justify-between mt-4">
                {t(en, ja)}
                <ArrowUpRight />
              </span>
              <small className="block text-left">
                {t(city, place)} · {year}
              </small>
            </button>
          ))}
        </div>
      </section>
      <section className="grid md:grid-cols-2 p-[3vw] gap-[6vw] border-t">
        <img src="./3.webp" alt={t("Studio", "事務所")} />
        <div id="Studio">
          <h2>{t("Studio", "事務所")}</h2>
          <p className="text-xl">
            {t(
              "Kado is a Tokyo architecture studio founded in 2013. We design homes and small public spaces across Japan with an emphasis on daylight, local materials and the garden beyond the room.",
              "カドは2013年に東京で設立された建築設計事務所です。自然光、土地の素材、部屋の先に広がる庭を大切に、住宅や小さな公共空間を設計しています。",
            )}
          </p>
          <section id="Approach" className="mt-10">
            <h3>{t("Approach", "設計手法")}</h3>
            {approach.map(([en, ja, desc, text]) => (
              <details key={en} className="border-t py-4">
                <summary className="cursor-pointer flex justify-between">
                  {t(en, ja)}
                  <Plus />
                </summary>
                <p className="py-4">{t(desc, text)}</p>
              </details>
            ))}
          </section>
        </div>
      </section>
      <footer className="grid sm:grid-cols-2 p-[4vw] py-16 gap-12 bg-black text-white">
        <div id="Journal">
          <h3>{t("Journal", "日誌")}</h3>
          <button className="underline" onClick={() => read(true)}>
            {t("01 — Shadows in the model room", "01 — 模型室の影")} ↗
          </button>
        </div>
        <div id="Contact">
          <h3>{t("Contact", "ご相談")}</h3>
          <a href="mailto:studio@kado.example">studio@kado.example ↗</a>
        </div>
      </footer>
      {current && (
        <Dialog
          key={selected}
          title={t(current[0], current[1])}
          close={() => show(undefined)}
        >
          <h2>{t(current[0], current[1])}</h2>
          <img
            className="max-h-[42vh] w-full object-cover"
            src={"./" + selected + ".webp"}
            alt=""
          />
          <p>
            {t(current[2], current[3])} · {current[4]}
          </p>
          <p>{t(current[5], current[6])}</p>
          <button
            className="mt-6 underline"
            onClick={() => show(((selected ?? 0) + 1) % projects.length)}
          >
            {t("Next project", "次の作品")} →
          </button>
        </Dialog>
      )}
      {note && (
        <Dialog title={t("Journal", "日誌")} close={() => read(false)}>
          <h2>{t("Shadows in the model room", "模型室の影")}</h2>
          <img src="./3.webp" alt="" />
          <p>
            {t(
              "In the winter sun, a model of Courtyard House cast a thin line across the dining table. We cut a second roof out of card, just six millimetres shorter. That afternoon the model filled with light. The real eave moved back thirty centimetres.",
              "冬の日差しの中で、中庭の家の模型の食卓に細い影が落ちていました。屋根を六ミリだけ短く作り直すと、午後には光が部屋を満たしました。実際の軒も三十センチ短くなりました。",
            )}
          </p>
        </Dialog>
      )}
    </main>
  );
}
