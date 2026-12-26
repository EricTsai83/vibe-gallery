import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AlbumPackage } from "./disc";
import "./album.css";

const tracks = [
  {
    title: "Air Kiss",
    note: "I blew a kiss at the mirror at the end of a run-through. Our choreographer kept it. Now it’s the first move in the chorus.",
    ko: "연습이 끝나고 거울을 보며 손키스를 날렸는데 안무가 선생님이 그걸 보셨어요. 지금은 후렴 첫 동작이 됐죠.",
  },
  {
    title: "Still / Moving",
    note: "I wanted one moment where the whole room holds its breath. We stop dancing for two counts and let the drums catch up.",
    ko: "모두가 숨을 죽이는 순간을 만들고 싶었어요. 두 박자 동안 춤을 멈추고 드럼이 따라오길 기다려요.",
  },
  {
    title: "Redline",
    note: "I recorded the lights changing at a crossing in Tokyo. Listen closely and you’ll hear that little chirp just before the beat drops.",
    ko: "도쿄 횡단보도에서 신호가 바뀌는 소리를 녹음했어요. 비트가 떨어지기 직전에 작은 새소리가 들릴 거예요.",
  },
  {
    title: "Off Beat",
    note: "We kept the take where I came in half a beat late. I love how it sounds like I’ve just turned around to tell you a secret.",
    ko: "반 박자 늦게 들어간 테이크를 골랐어요. 뒤돌아서 너한테만 비밀을 말하는 것 같아서요.",
  },
  {
    title: "Pink Noise",
    note: "This one started as a voice memo on the last train home. I kept the hum of the carriage under the final chorus.",
    ko: "집에 가는 막차 안에서 녹음한 음성 메모로 시작한 곡이에요. 마지막 후렴에 열차가 달리는 소리를 남겨 뒀어요.",
  },
];

export default function Album({ ko }: { ko: boolean }) {
  const section = useRef<HTMLElement>(null);
  const [arrived, setArrived] = useState(false);
  const [turns, setTurns] = useState(0);

  useEffect(() => {
    // The standalone page mounts after the browser first looks for the fragment.
    if (window.location.hash === "#Album") {
      section.current!.scrollIntoView({ behavior: "instant" });
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.2) {
          setArrived(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="Album"
      ref={section}
      data-arrived={arrived}
      aria-labelledby="album-title"
    >
      <AlbumPackage ko={ko} turns={turns} />
      <div className="tracklist">
        <p className="label">
          {ko ? "첫 번째 미니 앨범" : "The 1st mini album"}
        </p>
        <h2 id="album-title">Air Kiss</h2>
        <p className="notes-heading">
          {ko ? "메이의 트랙 노트" : "Track notes by Mae"}
        </p>
        {tracks.map((track, i) => (
          <details
            key={track.title}
            name="tracks"
            onToggle={(event) => {
              if (event.currentTarget.open) setTurns((n) => n + 1);
            }}
          >
            <summary>
              <span className="label">0{i + 1}</span>
              {track.title}
              {i === 0 && (
                <span className="title-track">{ko ? "타이틀" : "Title"}</span>
              )}
              <Plus aria-hidden="true" />
            </summary>
            <div>
              <p>{ko ? track.ko : track.note}</p>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
