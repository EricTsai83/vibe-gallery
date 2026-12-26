import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { filters, stories, type Filter, type Story } from "./content";
import DeferredImage from "./deferred-image";
import Dialog from "./dialog";

type Reader = { read: (story: Story) => void };
type ReaderDialog = Reader & { close: () => void };

export function Journal({
  filter,
  setFilter,
  read,
}: Reader & { filter: Filter; setFilter: (filter: Filter) => void }) {
  const visible = stories.filter(
    (story) => filter === "All stories" || filter === story.category,
  );
  return (
    <section className="journal" id="issue">
      <div className="section-head">
        <p className="label">Tavola journal</p>
        <h2>
          Kitchen <em>stories</em>
        </h2>
        <div className="tabs" role="group" aria-label="Filter stories">
          {filters.map((name) => (
            <button
              key={name}
              aria-pressed={filter === name}
              onClick={() => setFilter(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="stories">
        {visible.map((story) => (
          <button
            className="story"
            data-category={story.category}
            key={story.image}
            aria-haspopup="dialog"
            onClick={() => read(story)}
          >
            <span className="print">
              <span className="stamp">
                <DeferredImage src={story.image} alt="" />
              </span>
            </span>
            <small>
              {story.category} <ArrowUpRight size={18} />
            </small>
            <h3>{story.title}</h3>
            {story.summary}
          </button>
        ))}
      </div>
    </section>
  );
}

export function StoryDialog({
  story,
  read,
  close,
}: ReaderDialog & { story: Story }) {
  const next = stories[(stories.indexOf(story) + 1) % stories.length];
  return (
    <Dialog title={story.title} close={close}>
      <small>Tavola journal / {story.category}</small>
      <h2 className="mt-5">{story.title}</h2>
      <img
        className="story-plate"
        data-category={story.category}
        src={story.image}
        alt=""
      />
      {story.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      <button className="next-story" onClick={() => read(next)}>
        Next story <ArrowUpRight size={17} />
      </button>
    </Dialog>
  );
}

const searchIndex = stories.map((story) => ({
  story,
  text: [story.title, story.category, story.summary, ...story.paragraphs]
    .join(" ")
    .toLowerCase(),
}));

export function SearchDialog({ read, close }: ReaderDialog) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => input.current?.focus({ preventScroll: true }), []);

  const term = query.trim().toLowerCase();
  const matches = searchIndex.filter(({ text }) => text.includes(term));
  return (
    <Dialog title="Search" close={close}>
      <p className="label">Kitchen stories</p>
      <h2>Search</h2>
      <input
        type="search"
        className="w-full p-2 border-b my-6"
        aria-label="Stories and recipes"
        placeholder="Stories and recipes"
        ref={input}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="results">
        {matches.length === 0 && (
          <span role="status">No matching stories.</span>
        )}
        {matches.map(({ story }) => (
          <button key={story.image} onClick={() => read(story)}>
            <img src={story.image} alt="" />
            {story.title} <ArrowUpRight size={18} />
          </button>
        ))}
      </div>
    </Dialog>
  );
}
