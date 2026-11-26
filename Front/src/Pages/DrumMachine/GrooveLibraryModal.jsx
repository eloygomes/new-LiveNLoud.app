import { useMemo, useState } from "react";
import { FaPause, FaPlay, FaSearch, FaStop, FaTimes } from "react-icons/fa";
import { GROOVE_CATEGORIES, GROOVE_LIBRARY } from "./patternLibrary/grooveLibrary";

export default function GrooveLibraryModal({ open, onClose, onSelect, playing, onTogglePlay, onStop }) {
  const [category, setCategory] = useState(GROOVE_CATEGORIES[0].name);
  const [query, setQuery] = useState("");
  const [selectedPresetId, setSelectedPresetId] = useState(null);
  const patterns = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return GROOVE_LIBRARY.filter((preset) =>
      normalized
        ? `${preset.name} ${preset.category} ${preset.type}`.toLowerCase().includes(normalized)
        : preset.category === category,
    );
  }, [category, query]);

  if (!open) return null;
  return (
    <div className="groove-library-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="groove-library-modal" role="dialog" aria-modal="true" aria-labelledby="groove-library-title">
        <header>
          <div><small>260 DRUM MACHINE PATTERNS</small><h2 id="groove-library-title">GROOVE LIBRARY</h2></div>
          <button onClick={onClose} aria-label="Close groove library"><FaTimes /></button>
        </header>
        <div className="groove-library-toolbar"><label className="groove-library-search"><FaSearch /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search patterns or styles" /></label><div className="groove-library-transport"><button type="button" className="stop" onClick={onStop}><FaStop /><span>STOP</span></button><button type="button" className="play" onClick={onTogglePlay}>{playing ? <FaPause /> : <FaPlay />}<span>{playing ? "PAUSE" : "PLAY"}</span></button></div></div>
        <div className="groove-library-columns">
          <nav aria-label="Groove categories">
            {GROOVE_CATEGORIES.map((item) => <button key={item.name} className={!query && category === item.name ? "active" : ""} onClick={() => { setCategory(item.name); setQuery(""); }}><span>{item.name}</span><b>{item.count}</b></button>)}
          </nav>
          <div className="groove-library-patterns">
            <div className="groove-library-summary"><strong>{query ? "Search results" : category}</strong><span>{patterns.length} patterns</span></div>
            {["groove", "break", "ending"].map((type) => {
              const items = patterns.filter((preset) => preset.type === type);
              return items.length ? <section key={type}><h3>{type === "break" ? "BREAKS / FILLS" : `${type.toUpperCase()}S`}</h3><div>{items.map((preset) => <button key={preset.id} className={selectedPresetId === preset.id ? "selected" : ""} aria-pressed={selectedPresetId === preset.id} onClick={() => { setSelectedPresetId(preset.id); onSelect(preset); }}><strong>{preset.name}</strong><span>{preset.timeSignature} · {preset.stepCount} steps</span><small>PDF p. {preset.source.bookPage}</small></button>)}</div></section> : null;
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
