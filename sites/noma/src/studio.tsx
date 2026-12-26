import { useState } from "react";
import { useSection } from "./use-section";
import { ArrowUpRight } from "lucide-react";
import Photo from "./photo";
import { studies, type Piece } from "./catalog";

type Study = (typeof studies)[number];

export default function Studio({
  inspect,
  journal,
}: {
  inspect: (piece: Piece) => void;
  journal: () => void;
}) {
  const { section, near } = useSection("300px 0px");
  const [choice, choose] = useState(studies[0]);
  const [loaded, setLoaded] = useState<Study[]>([]);
  const [visible, show] = useState(studies[0]);
  const product = visible.piece;

  // Keep the previous photograph and its caption until the new image loads.
  function select(study: Study) {
    choose(study);
    if (loaded.includes(study)) show(study);
  }

  return (
    <section id="about" ref={section} aria-label="Noma studio">
      <div className="textures" aria-hidden="true">
        {near &&
          studies.map(
            (study) =>
              (study === choice || loaded.includes(study)) && (
                <Photo
                  key={study.texture}
                  src={`./${study.texture}.webp`}
                  alt=""
                  className={
                    study === visible ? "texture visible-texture" : "texture"
                  }
                  onLoad={() => {
                    setLoaded((previous) =>
                      previous.includes(study)
                        ? previous
                        : [...previous, study],
                    );
                    if (study === choice) show(study);
                  }}
                  onError={() => {
                    if (choice === study) choose(visible);
                  }}
                />
              ),
          )}
      </div>
      <div className="study-copy">
        <h2>
          Made for <em>slow days.</em>
        </h2>
        <div className="study-notes" aria-live="polite">
          {studies.map((study) => (
            <p key={study.texture} aria-hidden={study !== visible}>
              {study.note}
            </p>
          ))}
        </div>
        <button className="studio-journal" onClick={journal}>
          From the journal <ArrowUpRight size={19} />
        </button>
      </div>
      <div className="samples" role="group" aria-label="Explore materials">
        {studies.map((study) => (
          <button
            key={study.texture}
            aria-label={study.piece.material}
            title={study.piece.material}
            aria-pressed={choice === study}
            onClick={() => select(study)}
          >
            {near && (
              <img
                draggable={false}
                src={`./optimized/${study.texture}-sample.webp`}
                alt=""
                width="112"
                height="112"
              />
            )}
          </button>
        ))}
        <span>{visible.piece.material}</span>
      </div>
      <button
        className="studio-piece"
        onClick={() => inspect(product)}
        aria-label={`Explore ${product.name}`}
      >
        <span className="study-print">
          {near && (
            <Photo key={product.image} src={product.image} alt="" thumbnail />
          )}
        </span>
        <span>
          {product.name} <ArrowUpRight size={18} />
        </span>
      </button>
    </section>
  );
}
