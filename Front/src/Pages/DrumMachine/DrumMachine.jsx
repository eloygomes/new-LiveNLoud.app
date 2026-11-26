import { useCallback, useEffect, useRef, useState } from "react";
import { FaChevronLeft, FaChevronRight, FaMinus, FaPause, FaPlay, FaPlus, FaStop } from "react-icons/fa";
import DrumMachineDeck from "./DrumMachineDeck";
import { MACHINE_PROFILES } from "./machineProfiles";
import { adjacentMachine, normalizeActiveMachines, selectStudioMachine, setStudioMode, STUDIO_PROFILES } from "./studioModel";
import "./DrumMachine.css";

const ACTIVE_MACHINES_KEY = "sustenido-studio-active-machines";
const BPM_KEY = "sustenido-studio-bpm";

function loadStudio() {
  let focusedMachine = "tr808";
  try {
    [focusedMachine] = normalizeActiveMachines(JSON.parse(localStorage.getItem(ACTIVE_MACHINES_KEY)));
  } catch {
    // A sessão ainda pode ser usada quando o armazenamento local está indisponível.
  }
  return { mode: "solo", activeMachines: [focusedMachine], focusedMachine };
}

function loadBpm() {
  try {
    return Math.min(240, Math.max(40, Number(localStorage.getItem(BPM_KEY)) || 120));
  } catch {
    return 120;
  }
}

export default function DrumMachine() {
  const [studio, setStudio] = useState(loadStudio);
  const { activeMachines, focusedMachine, mode } = studio;
  const profile = MACHINE_PROFILES.find(({ id }) => id === focusedMachine) ?? MACHINE_PROFILES[0];
  const [bpm, setBpm] = useState(loadBpm);
  const [playing, setPlaying] = useState(false);
  const [mix, setMix] = useState({});
  const isDuo = activeMachines.length === 2;
  const anySolo = isDuo && activeMachines.some((id) => mix[id]?.solo);
  const isAudible = (id) => !isDuo || (!mix[id]?.mute && (!anySolo || mix[id]?.solo));
  const [swing] = useState(0);
  const [notice, setNotice] = useState("Escolha uma máquina e pressione Play");
  const deckRefs = useRef({});
  const bpmDragRef = useRef(null);
  const pendingStart = useRef(null);
  const restart = useRef(false);

  useEffect(() => { document.title = "Drum Studio | Sustenido"; }, []);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_MACHINES_KEY, JSON.stringify([
        focusedMachine, ...activeMachines.filter((id) => id !== focusedMachine),
      ]));
    } catch { /* O armazenamento é opcional. */ }
  }, [activeMachines, focusedMachine]);

  useEffect(() => {
    try { localStorage.setItem(BPM_KEY, String(bpm)); } catch { /* O armazenamento é opcional. */ }
  }, [bpm]);

  const stopAll = useCallback(() => {
    pendingStart.current = null;
    Object.values(deckRefs.current).forEach((deck) => deck?.stop());
    setPlaying(false);
    setNotice("Parado — todas as máquinas voltaram ao início");
  }, []);

  const togglePlay = useCallback(async () => {
    const decks = activeMachines.map((id) => deckRefs.current[id]).filter(Boolean);
    if (playing) {
      decks.forEach((deck) => deck.pause());
      setPlaying(false);
      setNotice("Pausado");
      return;
    }
    if (pendingStart.current) {
      stopAll();
      return;
    }
    if (decks.length === 0) return;
    const start = Promise.all(decks.map((deck) => deck.prepare()));
    pendingStart.current = start;
    try {
      await start;
      if (pendingStart.current !== start) return;
      decks[0].startTransport();
      setPlaying(true);
      setNotice("Reproduzindo");
    } catch {
      if (pendingStart.current !== start) return;
      stopAll();
      setNotice("Não foi possível iniciar o áudio");
    } finally {
      if (pendingStart.current === start) pendingStart.current = null;
    }
  }, [activeMachines, playing, stopAll]);

  useEffect(() => {
    if (!restart.current || playing) return;
    restart.current = false;
    togglePlay();
  }, [playing, togglePlay]);

  useEffect(() => {
    const keydown = (event) => {
      if (event.code !== "Space" || event.target.closest?.("textarea, input:not([type='number']):not([type='range']), [contenteditable='true']")) return;
      event.preventDefault();
      if (!event.repeat) togglePlay();
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [togglePlay]);

  const applyStudio = (next) => {
    const changed = next.activeMachines.join() !== activeMachines.join();
    if (changed) {
      restart.current = playing || Boolean(pendingStart.current);
      stopAll();
    }
    setStudio(next);
  };

  const chooseMachine = (machine) => {
    const next = selectStudioMachine(studio, machine);
    applyStudio(next);
    const names = next.activeMachines.map((id) => MACHINE_PROFILES.find((item) => item.id === id).name);
    setNotice(names.join(" + "));
  };

  const changeMode = (nextMode) => {
    if (nextMode === mode) return;
    applyStudio(setStudioMode(studio, nextMode));
    setNotice(nextMode === "duo"
      ? "DUO ativado. Escolha a segunda máquina no menu."
      : "SOLO ativado. A máquina selecionada continua ativa.");
  };

  const cycleFocusedMachine = (direction) => {
    let next = adjacentMachine(focusedMachine, direction);
    let guard = 0;
    while (activeMachines.includes(next) && next !== focusedMachine && guard < MACHINE_PROFILES.length) {
      next = adjacentMachine(next, direction);
      guard += 1;
    }
    applyStudio({
      ...studio,
      activeMachines: activeMachines.map((id) => id === focusedMachine ? next : id),
      focusedMachine: next,
    });
    setNotice(`${MACHINE_PROFILES.find(({ id }) => id === next)?.name} selecionada`);
  };

  const startBpmDrag = (event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    bpmDragRef.current = { y: event.clientY, bpm };
  };
  const moveBpmDrag = (event) => {
    if (!bpmDragRef.current) return;
    const delta = Math.round((bpmDragRef.current.y - event.clientY) / 3);
    setBpm(Math.min(240, Math.max(40, bpmDragRef.current.bpm + delta)));
  };
  const endBpmDrag = () => { bpmDragRef.current = null; };

  const transport = (
    <div className="studio-master" role="group" aria-label="Transporte do estúdio">
      <div className="active-machine-nav">
        <button type="button" onClick={() => cycleFocusedMachine(-1)} aria-label="Máquina anterior"><FaChevronLeft /></button>
        <div className="studio-mode" role="group" aria-label="Modo de reprodução">
          <button type="button" aria-pressed={mode === "solo"} onClick={() => changeMode("solo")}>Solo</button>
          <button type="button" aria-pressed={mode === "duo"} onClick={() => changeMode("duo")}>Duo</button>
        </div>
        <button type="button" onClick={() => cycleFocusedMachine(1)} aria-label="Próxima máquina"><FaChevronRight /></button>
      </div>
      <div className="master-tempo"><span>BPM</span><button type="button" onClick={() => setBpm((value) => Math.max(40, value - 1))} aria-label="Diminuir BPM"><FaMinus /></button><strong
        role="spinbutton"
        tabIndex={0}
        aria-label="Tempo em batidas por minuto"
        aria-valuemin={40}
        aria-valuemax={240}
        aria-valuenow={bpm}
        title="Arraste para cima ou para baixo"
        onPointerDown={startBpmDrag}
        onPointerMove={moveBpmDrag}
        onPointerUp={endBpmDrag}
        onPointerCancel={endBpmDrag}
        onKeyDown={(event) => {
          if (["ArrowUp", "ArrowRight"].includes(event.key)) { event.preventDefault(); setBpm((value) => Math.min(240, value + 1)); }
          if (["ArrowDown", "ArrowLeft"].includes(event.key)) { event.preventDefault(); setBpm((value) => Math.max(40, value - 1)); }
        }}
      >{bpm}</strong><button type="button" onClick={() => setBpm((value) => Math.min(240, value + 1))} aria-label="Aumentar BPM"><FaPlus /></button></div>
      <div className="master-transport">
        <button type="button" className="master-stop" onClick={stopAll} aria-label="Parar todas as máquinas"><FaStop /></button>
        <button type="button" className={`master-play ${playing ? "playing" : ""}`} onClick={togglePlay} aria-label={playing ? "Pausar todas as máquinas" : "Tocar todas as máquinas"}>
          {playing ? <FaPause /> : <FaPlay />}
          <span>{playing ? "Pause" : "Start"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="drum-studio-page" style={{
      "--studio-panel": profile.panel,
      "--studio-ink": profile.ink,
      "--studio-key": profile.secondary,
      "--studio-accent": profile.accent,
    }}>
      <section className="studio-shell" aria-label="Sustenido Drum Studio">
        <header className="studio-topbar">
          <div className="studio-commandbar">
            <h1>Drum Machine</h1>
            {transport}
          </div>
          <nav className="machine-rail" aria-label="Coleção de drum machines">
            {STUDIO_PROFILES.map((machineProfile) => {
              const { id, name, inspiredBy, secondary, stepColors } = machineProfile;
              const active = activeMachines.includes(id);
              const sounding = active && playing && isAudible(id);
              const label = inspiredBy;
              return <button
                type="button"
                key={id}
                className={`${active ? "active" : ""} ${focusedMachine === id ? "focused" : ""}`}
                data-playing={sounding || undefined}
                aria-pressed={active}
                aria-label={sounding ? `${label}, em reprodução` : label}
                style={{ "--machine-light": secondary, "--machine-run": stepColors[0] }}
                onClick={() => chooseMachine(id)}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                  event.preventDefault();
                  const buttons = [...event.currentTarget.parentElement.querySelectorAll("button")];
                  const index = buttons.indexOf(event.currentTarget);
                  buttons[(index + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
                }}
                title={name}
              ><i aria-hidden="true" /><span>{label}</span></button>;
            })}
          </nav>

        </header>

        <div className={`studio-stage ${activeMachines.length === 1 ? "single" : "dual"}`}>
          {activeMachines.map((machine) => <DrumMachineDeck
            ref={(controller) => {
              if (controller) deckRefs.current[machine] = controller;
              else delete deckRefs.current[machine];
            }}
            key={machine}
            machine={machine}
            bpm={bpm}
            swing={swing}
            playing={playing}
            audible={isAudible(machine)}
            mix={mix[machine]}
            onMix={isDuo ? (control) => setMix((current) => ({
              ...current,
              [machine]: { ...current[machine], [control]: !current[machine]?.[control] },
            })) : undefined}
            onTogglePlay={togglePlay}
            onStopAll={stopAll}
            onNotice={setNotice}
          />)}
        </div>

        <p className="studio-status" role="status">{notice}</p>
      </section>
    </div>
  );
}
