import library from "./patterns.generated.json";
import { BARS, DRUM_VOICES, emptyStep } from "../drumMachineModel";

export const BOOK_INSTRUMENT_MAP = Object.freeze({
  BD: "kick",
  SD: "snare",
  RS: "snare",
  CH: "closedHat",
  OH: "openHat",
  HT: "highTom",
  MT: "highTom",
  LT: "lowTom",
  CPS: "clap",
  CB: "cowbell",
  CY: "cymbal",
});

export const GROOVE_LIBRARY = Object.freeze(library.presets);

export const GROOVE_CATEGORIES = Object.freeze(
  [...new Set(GROOVE_LIBRARY.map((preset) => preset.category))].map((category) => ({
    name: category,
    count: GROOVE_LIBRARY.filter((preset) => preset.category === category).length,
  })),
);

export function validateGrooveLibrary(presets = GROOVE_LIBRARY) {
  const ids = new Set();
  const errors = [];
  presets.forEach((preset) => {
    if (!preset.id || ids.has(preset.id)) errors.push(`Invalid or duplicate id: ${preset.id}`);
    ids.add(preset.id);
    if (![12, 16].includes(preset.stepCount)) errors.push(`${preset.id}: unsupported step count`);
    Object.entries(preset.hits).forEach(([instrument, steps]) => {
      if (!BOOK_INSTRUMENT_MAP[instrument]) errors.push(`${preset.id}: unknown instrument ${instrument}`);
      if (steps.some((step) => step < 0 || step >= preset.stepCount)) errors.push(`${preset.id}: step out of range`);
    });
  });
  return errors;
}

export function applyLibraryPreset(pattern, bank, preset) {
  const next = structuredClone(pattern);
  next.stepCount = preset.stepCount;
  next.resolution = preset.resolution;
  next.timeSignature = preset.timeSignature;
  next.sourcePresetId = preset.id;
  next.name = preset.name;

  for (const targetBank of ["A", "B"]) {
    for (const voice of DRUM_VOICES) {
      next.banks[targetBank][voice] = Array.from({ length: BARS }, () =>
        Array.from({ length: preset.stepCount }, emptyStep),
      );
    }
  }

  Object.entries(preset.hits).forEach(([bookInstrument, sourceSteps]) => {
    const voice = BOOK_INSTRUMENT_MAP[bookInstrument];
    if (!voice) return;
    for (let bar = 0; bar < BARS; bar += 1) {
      sourceSteps.forEach((stepIndex) => {
        const current = next.banks[bank][voice][bar][stepIndex];
        next.banks[bank][voice][bar][stepIndex] = {
          ...current,
          active: true,
          velocity: preset.accents.includes(stepIndex) ? 1 : Math.max(current.velocity, 0.82),
          flam: Boolean(preset.flams?.[bookInstrument]?.includes(stepIndex)),
        };
      });
    }
  });
  next.updatedAt = new Date().toISOString();
  return next;
}
