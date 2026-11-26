import { useEffect, useRef, useState } from "react";

export default function DrumKnob({ label, value, onChange, min = 0, max = 100 }) {
  const dragRef = useRef(null);
  const knobRef = useRef(null);
  const [draft, setDraft] = useState(null);
  const clamp = (next) => Math.max(min, Math.min(max, Math.round(next)));
  const change = (delta) => {
    const drag = dragRef.current;
    drag.value = Math.max(min, Math.min(max, drag.value + delta * (max - min) / 150));
    onChange(clamp(drag.value));
  };
  const position = (value - min) / (max - min);
  useEffect(() => {
    const knob = knobRef.current;
    const release = () => {
      dragRef.current = null;
      if (document.pointerLockElement === knob) document.exitPointerLock();
    };
    const lockChanged = () => {
      if (document.pointerLockElement === knob && !dragRef.current) release();
    };
    window.addEventListener("mouseup", release);
    window.addEventListener("blur", release);
    document.addEventListener("pointerlockchange", lockChanged);
    return () => {
      window.removeEventListener("mouseup", release);
      window.removeEventListener("blur", release);
      document.removeEventListener("pointerlockchange", lockChanged);
      release();
    };
  }, []);
  const start = (event) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { y: event.clientY, value };
    if (event.pointerType === "mouse") {
      event.currentTarget.requestPointerLock?.()?.catch(() => {});
    }
  };
  const move = (event) => {
    if (!dragRef.current) return;
    const drag = dragRef.current;
    change(document.pointerLockElement === knobRef.current ? -event.movementY : drag.y - event.clientY);
    drag.y = event.clientY;
  };
  const end = () => {
    dragRef.current = null;
    if (document.pointerLockElement === knobRef.current) document.exitPointerLock();
  };
  return <div className="drum-knob-control" title={`${label}: ${value}`}>
    <span ref={knobRef} className="drum-knob" style={{ "--knob-angle": `${-135 + position * 270}deg` }} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onDoubleClick={() => onChange(Math.round((min + max) / 2))}><i /></span>
    <b>{label}</b>
    <input type="number" aria-label={label} min={min} max={max} value={draft ?? value}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft !== null && draft !== "" && Number.isFinite(Number(draft))) onChange(clamp(Number(draft)));
        setDraft(null);
      }}
      onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
    />
  </div>;
}
