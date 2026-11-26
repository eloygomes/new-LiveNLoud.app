import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { FaChevronLeft, FaChevronRight, FaDownload, FaEraser, FaFileAudio, FaFolderOpen, FaHeadphones, FaSave, FaVolumeMute } from "react-icons/fa";
import { z } from "zod";
import { DrumAudioEngine } from "./DrumAudioEngine";
import DrumKnob from "./DrumKnob";
import GrooveLibraryModal from "./GrooveLibraryModal";
import { BARS, DRUM_VOICES, GROOVE_PRESETS, STEPS, VOICE_LABELS, applyGroovePreset, createEmptyPattern, createFactoryPattern, cycleStep, randomizeBar } from "./drumMachineModel";
import { downloadJson, loadDeckProject, loadVoiceSamples, saveDeckProject, saveVoiceSample } from "./drumMachineStorage";
import { MACHINE_PROFILES } from "./machineProfiles";
import { applyLibraryPreset } from "./patternLibrary/grooveLibrary";
import { VOICE_CONTROLS, createDefaultVoiceParameters } from "./voiceControls";

const clone = (value) => structuredClone(value);
const projectSchema = z.object({
  pattern: z.object({ banks: z.object({ A: z.record(z.string(), z.any()), B: z.record(z.string(), z.any()) }) }),
}).passthrough();

const shortVoice = {
  kick: "BD", snare: "SD", closedHat: "CH", openHat: "OH", clap: "CP",
  lowTom: "LT", highTom: "HT", cowbell: "CB", cymbal: "CY",
};

const DrumMachineDeck = forwardRef(function DrumMachineDeck({
  machine, bpm, swing, playing, onTogglePlay, onStopAll, onNotice, audible, mix, onMix,
}, ref) {
  const profile = MACHINE_PROFILES.find(({ id }) => id === machine) || MACHINE_PROFILES[0];
  const [pattern, setPattern] = useState(createFactoryPattern);
  const [bank, setBank] = useState("A");
  const [bar, setBar] = useState(0);
  const [voice, setVoice] = useState("kick");
  const [volume] = useState(0.76);
  const [playhead, setPlayhead] = useState(0);
  const [activeBars, setActiveBars] = useState([0]);
  const [activeVoices, setActiveVoices] = useState([]);
  const [muted, setMuted] = useState({});
  const [soloed, setSoloed] = useState({});
  const [clipboard, setClipboard] = useState(null);
  const [grooveIndex, setGrooveIndex] = useState(-1);
  const [grooveLibraryOpen, setGrooveLibraryOpen] = useState(false);
  const [voiceParameters, setVoiceParameters] = useState(createDefaultVoiceParameters);
  const [sampleNames, setSampleNames] = useState({});
  const [ready, setReady] = useState(false);
  const stateRef = useRef({});
  const engineRef = useRef(null);
  const flashTimerRef = useRef(null);
  const fileRef = useRef(null);
  const sampleFileRef = useRef(null);
  const sampleUrlsRef = useRef([]);

  const stepCount = pattern.stepCount || pattern.banks?.[bank]?.kick?.[0]?.length || STEPS;
  const resolution = pattern.resolution || "16n";
  const project = useMemo(() => ({ version: 2, machine, pattern, bank, bar, swing, volume, muted, soloed, activeBars, voiceParameters }), [machine, pattern, bank, bar, swing, volume, muted, soloed, activeBars, voiceParameters]);
  stateRef.current = { pattern, bank, muted, soloed, activeBars, stepCount };

  useEffect(() => {
    let live = true;
    loadDeckProject(machine).then((saved) => {
      if (!live || !saved) return;
      const restored = saved.pattern;
      setPattern({ ...restored, stepCount: restored.stepCount || restored.banks?.A?.kick?.[0]?.length || STEPS, resolution: restored.resolution || "16n", timeSignature: restored.timeSignature || "4/4" });
      setBank(saved.bank || "A");
      setBar(saved.bar || 0);
      setMuted(saved.muted || {});
      setSoloed(saved.soloed || {});
      setActiveBars(saved.activeBars?.length ? saved.activeBars : [0]);
      if (saved.voiceParameters) setVoiceParameters((current) => ({ ...current, ...saved.voiceParameters }));
    }).catch(() => onNotice("O armazenamento local não está disponível"))
      .finally(() => live && setReady(true));
    return () => { live = false; };
  }, [machine, onNotice]);

  useEffect(() => {
    if (!ready) return undefined;
    const timeout = window.setTimeout(() => saveDeckProject(machine, project).catch(() => {}), 400);
    return () => window.clearTimeout(timeout);
  }, [machine, project, ready]);

  useEffect(() => {
    let mounted = true;
    const engine = new DrumAudioEngine((step, activeBar, hits = []) => {
      setPlayhead(step % (stateRef.current.stepCount || STEPS));
      setBar(activeBar);
      setActiveVoices(hits.map((hit) => hit.voice));
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => setActiveVoices([]), 105);
    });
    engine.setPatternReader((absoluteStep) => {
      const current = stateRef.current;
      const loopBars = current.activeBars?.length ? current.activeBars : [0];
      const count = current.stepCount || STEPS;
      const loopStep = absoluteStep % (loopBars.length * count);
      const activeBar = loopBars[Math.floor(loopStep / count)];
      const currentStep = loopStep % count;
      const hasSolo = Object.values(current.soloed).some(Boolean);
      const hits = DRUM_VOICES.flatMap((item) => {
        const beat = current.pattern.banks[current.bank][item][activeBar][currentStep];
        const audible = hasSolo ? current.soloed[item] : !current.muted[item];
        return beat?.active && audible && Math.random() <= (beat.probability ?? 1)
          ? [{ voice: item, velocity: beat.velocity, flam: Boolean(beat.flam) }]
          : [];
      });
      return { hits, bar: activeBar };
    });
    engine.setMachine(machine);
    engineRef.current = engine;
    loadVoiceSamples().then(async (samples) => {
      for (const sample of samples) {
        if (!mounted) break;
        const url = URL.createObjectURL(sample.blob);
        sampleUrlsRef.current.push(url);
        await engine.setCustomSample(sample.voice, url);
        if (!mounted) break;
        setSampleNames((current) => ({ ...current, [sample.voice]: sample.name }));
      }
    }).catch(() => {});
    return () => {
      mounted = false;
      window.clearTimeout(flashTimerRef.current);
      sampleUrlsRef.current.forEach(URL.revokeObjectURL);
      sampleUrlsRef.current = [];
      engineRef.current = null;
      engine.dispose();
    };
  }, [machine]);

  useEffect(() => { engineRef.current?.setBpm(bpm); }, [bpm]);
  useEffect(() => { engineRef.current?.setSwing(swing); }, [swing]);
  useEffect(() => { engineRef.current?.setVolume(audible ? volume : 0); }, [audible, volume]);
  useEffect(() => { engineRef.current?.setVoiceParameters(voiceParameters); }, [voiceParameters]);
  useEffect(() => { engineRef.current?.setTiming(stepCount, resolution); }, [stepCount, resolution]);
  useImperativeHandle(ref, () => ({
    async prepare() {
      engineRef.current?.setBpm(bpm);
      engineRef.current?.setSwing(swing);
      engineRef.current?.setVolume(audible ? volume : 0);
      await engineRef.current?.prepare();
    },
    startTransport() { engineRef.current?.startTransport(); },
    pause() { engineRef.current?.pause(); },
    stop() {
      engineRef.current?.stop();
      setPlayhead(0);
      setBar((current) => activeBars[0] ?? current);
      setActiveVoices([]);
    },
  }), [activeBars, audible, bpm, swing, volume]);

  const audition = async (item) => {
    await engineRef.current?.init();
    engineRef.current?.trigger(item);
    setVoice(item);
  };
  const toggleLoopBar = (index) => setActiveBars((current) => current.includes(index)
    ? current.length === 1 ? current : current.filter((item) => item !== index)
    : [...current, index].sort());
  const updateStep = (item, index) => {
    setVoice(item);
    setPattern((current) => {
      const next = clone(current);
      next.banks[bank][item][bar][index] = cycleStep(next.banks[bank][item][bar][index]);
      return next;
    });
  };
  const updateVoiceParameter = (item, parameter, value) => setVoiceParameters((current) => ({ ...current, [item]: { ...current[item], [parameter]: value } }));
  const clearVoice = () => setPattern((current) => {
    const next = clone(current);
    next.banks[bank][voice][bar].forEach((step) => { step.active = false; });
    return next;
  });
  const clearVoiceEveryBar = (item) => setPattern((current) => {
    const next = clone(current);
    next.banks[bank][item].flat().forEach((step) => { step.active = false; });
    return next;
  });
  const loadGroove = (index) => {
    const nextIndex = (index + GROOVE_PRESETS.length) % GROOVE_PRESETS.length;
    const preset = GROOVE_PRESETS[nextIndex];
    setPattern((current) => applyGroovePreset(current, bank, preset));
    setGrooveIndex(nextIndex);
    setActiveBars([0, 1, 2, 3]);
    onNotice(`${profile.name}: ${preset.name} carregado no Pattern ${bank}`);
  };
  const loadLibraryPreset = (preset) => {
    setPattern((current) => applyLibraryPreset(current, bank, preset));
    setBar(0);
    setActiveBars([0, 1, 2, 3]);
    onNotice(`${profile.name}: ${preset.name} carregado no Pattern ${bank}`);
  };
  const copyBar = () => {
    setClipboard(clone(Object.fromEntries(DRUM_VOICES.map((item) => [item, pattern.banks[bank][item][bar]]))));
    onNotice(`${profile.name}: compasso ${bar + 1} copiado`);
  };
  const pasteBar = () => {
    if (!clipboard) return;
    setPattern((current) => {
      const next = clone(current);
      DRUM_VOICES.forEach((item) => { next.banks[bank][item][bar] = clone(clipboard[item]); });
      return next;
    });
    onNotice(`${profile.name}: colado no compasso ${bar + 1}`);
  };
  const clearPattern = () => {
    if (window.confirm(`Limpar os Patterns A e B de ${profile.name}?`)) setPattern(createEmptyPattern());
  };
  const importProject = async (event) => {
    try {
      const raw = JSON.parse(await event.target.files[0].text());
      const value = projectSchema.parse(raw.pattern ? raw : { pattern: raw });
      setPattern(value.pattern);
      setMuted(value.muted || {});
      setSoloed(value.soloed || {});
      onNotice(`${profile.name}: projeto importado`);
    } catch { onNotice("Arquivo de projeto Sustenido inválido"); }
    event.target.value = "";
  };
  const importVoiceSample = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      await saveVoiceSample(voice, file);
      const url = URL.createObjectURL(file);
      sampleUrlsRef.current.push(url);
      await engineRef.current?.setCustomSample(voice, url);
      setSampleNames((current) => ({ ...current, [voice]: file.name }));
      onNotice(`${file.name} carregado em ${VOICE_LABELS[voice]}`);
    } catch { onNotice("Não foi possível decodificar este áudio"); }
    event.target.value = "";
  };

  return (
    <article
      className="studio-deck"
      style={{
        "--machine-accent": profile.accent,
        "--machine-label": profile.label,
        "--machine-secondary": profile.secondary,
        "--machine-panel": profile.panel,
        "--machine-ink": profile.ink,
        "--step-count": stepCount,
        "--step-color-1": profile.stepColors[0],
        "--step-color-2": profile.stepColors[1],
        "--step-color-3": profile.stepColors[2],
        "--step-color-4": profile.stepColors[3],
      }}
      aria-label={`${profile.name} drum machine`}
    >
      <GrooveLibraryModal open={grooveLibraryOpen} onClose={() => setGrooveLibraryOpen(false)} onSelect={loadLibraryPreset} playing={playing} onTogglePlay={onTogglePlay} onStop={onStopAll} />


      <section className="pattern-matrix" aria-label={`Sequenciador de ${profile.name}`}>
        {["closedHat", "openHat", "cymbal", "cowbell", "clap", "highTom", "lowTom", "snare", "kick"].map((item) => (
          <div className={`matrix-row ${voice === item ? "selected" : ""}`} key={item}>
            <button type="button" className="matrix-voice" onClick={() => audition(item)} aria-label={`Ouvir ${VOICE_LABELS[item]}`} aria-pressed={voice === item}>
              {shortVoice[item]}
            </button>
            <div className="matrix-steps">
              {pattern.banks[bank][item][bar].map((step, index) => (
                <button type="button" key={index} onClick={() => updateStep(item, index)}
                  className={`${step.active ? step.velocity === 1 ? "accent" : "on" : ""} ${playing && playhead === index ? "playhead" : ""}`}
                  aria-pressed={step.active}
                  aria-label={`${VOICE_LABELS[item]}, passo ${index + 1}${step.active && step.velocity === 1 ? ", acentuado" : ""}`}>
                  <i />
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      <header className="deck-identity">
        <h2>{profile.name}</h2>
        {onMix && <div className="deck-mix" role="group" aria-label={`Mix de ${profile.name}`}>
          <button type="button" aria-pressed={mix?.solo ?? false} onClick={() => onMix("solo")}>Solo</button>
          <button type="button" aria-pressed={mix?.mute ?? false} onClick={() => onMix("mute")}>Mute</button>
        </div>}
        <span>{profile.id === "custom" ? profile.engine : profile.inspiredBy}</span>
      </header>

      <section className="deck-face" aria-label={`Painel de ${profile.name}`}>
        <div className="deck-step-scale" aria-hidden="true">
          <strong>{bank}{bar + 1}</strong>
          <div className="matrix-numbers">{Array.from({ length: stepCount }, (_, index) => <span key={index} className={playing && playhead === index ? "current" : ""}>{index + 1}</span>)}</div>
        </div>
        <div className="deck-face-controls">
          <section className="hardware-panel" aria-label={`Controles de ${profile.name}`}>
            <div className="voice-panel-heading">
              <div><small>Fine tuning</small><strong>{VOICE_LABELS[voice]}</strong></div>
              <div className="channel-actions" aria-label={VOICE_LABELS[voice]} title={sampleNames[voice] || VOICE_LABELS[voice]}>
                <button type="button" aria-pressed={Boolean(muted[voice])} onClick={() => setMuted((current) => ({ ...current, [voice]: !current[voice] }))} aria-label={`Silenciar ${VOICE_LABELS[voice]}`}><FaVolumeMute /></button>
                <button type="button" aria-pressed={Boolean(soloed[voice])} onClick={() => setSoloed((current) => ({ ...current, [voice]: !current[voice] }))} aria-label={`Solo ${VOICE_LABELS[voice]}`}><FaHeadphones /></button>
                <button type="button" onClick={() => clearVoiceEveryBar(voice)} aria-label={`Limpar ${VOICE_LABELS[voice]} em todos os compassos`}><FaEraser /></button>
              </div>
            </div>
            <div className="channel-strips">
              {DRUM_VOICES.map((item) => (
                <button key={item} type="button"
                  className={`channel-pad ${activeVoices.includes(item) ? "sounding" : ""}`}
                  aria-label={VOICE_LABELS[item]} aria-pressed={voice === item}
                  onClick={() => audition(item)}
                >{shortVoice[item]}</button>
              ))}
            </div>
            <div className="voice-lab-knobs">{VOICE_CONTROLS[voice].map((parameter) => <DrumKnob key={parameter} label={parameter} value={voiceParameters[voice][parameter]} onChange={(value) => updateVoiceParameter(voice, parameter, value)} />)}</div>
          </section>
          <section className="layer-panel" aria-label="Camadas do pattern">
            <div className="layer-group">
              <small>First Layer</small>
              <div className="face-bank" role="group" aria-label="Pattern">
                {["A", "B"].map((item) => (
                  <button type="button" key={item} aria-pressed={bank === item} onClick={() => setBank(item)}>{item}</button>
                ))}
              </div>
            </div>
            <div className="layer-group">
              <small>Second Layer</small>
              <div className="console-group" role="group" aria-label="Compassos">{Array.from({ length: BARS }, (_, index) => <button type="button" key={index} className={`${activeBars.includes(index) ? "active" : ""} ${bar === index ? "current" : ""}`} aria-pressed={activeBars.includes(index)} aria-current={bar === index ? "true" : undefined} onClick={() => { setBar(index); toggleLoopBar(index); }}>{index + 1}</button>)}</div>
            </div>
          </section>
          <section className="deck-console" aria-label="Pattern e grooves">
            <div className="library-heading">
              <small>Library</small>
              <div className="deck-project-actions">
                <button type="button" onClick={() => sampleFileRef.current?.click()} title={`Carregar sample em ${VOICE_LABELS[voice]}`} aria-label={`Carregar sample em ${VOICE_LABELS[voice]}`}><FaFileAudio /></button>
                <button type="button" onClick={() => saveDeckProject(machine, project).then(() => onNotice(`${profile.name}: projeto salvo`))} title="Salvar projeto" aria-label="Salvar projeto"><FaSave /></button>
                <button type="button" onClick={() => fileRef.current?.click()} title="Importar projeto" aria-label="Importar projeto"><FaFolderOpen /></button>
                <button type="button" onClick={() => downloadJson(project, `sustenido-${machine}.json`)} title="Exportar projeto" aria-label="Exportar projeto"><FaDownload /></button>
                <input ref={fileRef} hidden type="file" accept="application/json,.json" onChange={importProject} />
                <input ref={sampleFileRef} hidden type="file" accept="audio/*" onChange={importVoiceSample} />
              </div>
            </div>
            <button type="button" className="face-key" onClick={() => setGrooveLibraryOpen(true)}>Groove Lib</button>
            <small className="groove-caption">Let's rock!</small>
            <div className="groove-navigator"><button type="button" onClick={() => loadGroove(grooveIndex - 1)} aria-label="Groove anterior"><FaChevronLeft /></button><button type="button" className="groove-name" onClick={() => loadGroove(grooveIndex + 1)}><span>{grooveIndex < 0 ? "Load Examples" : GROOVE_PRESETS[grooveIndex].name}</span></button><button type="button" onClick={() => loadGroove(grooveIndex + 1)} aria-label="Próximo groove"><FaChevronRight /></button></div>
            <div className="deck-console-row tools">
              <button type="button" onClick={clearVoice}>Clear Voice</button>
              <button type="button" onClick={copyBar}>Copy</button>
              <button type="button" disabled={!clipboard} onClick={pasteBar}>Paste</button>
              <button type="button" onClick={() => setPattern((current) => randomizeBar(current, bank, bar))}>Random</button>
              <button type="button" className="face-clear" onClick={clearPattern} aria-label="Clear patterns">Clear All</button>
            </div>
          </section>
        </div>
      </section>
    </article>
  );
});

export default DrumMachineDeck;
