import { MACHINE_PROFILES } from "./machineProfiles";

export const STUDIO_PROFILES = MACHINE_PROFILES.filter(({ id }) => id !== "custom");
const machineIds = new Set(STUDIO_PROFILES.map(({ id }) => id));

export function normalizeActiveMachines(value) {
  const valid = Array.isArray(value) ? value.filter((id, index) => machineIds.has(id) && value.indexOf(id) === index) : [];
  return valid.slice(0, 2).length ? valid.slice(0, 2) : ["tr808"];
}

export function toggleStudioMachine(activeMachines, machine) {
  const active = normalizeActiveMachines(activeMachines);
  if (!machineIds.has(machine)) return active;
  if (active.includes(machine)) return active.length === 1 ? active : active.filter((id) => id !== machine);
  if (active.length === 1) return [...active, machine];
  return [active[1], machine];
}

export function selectStudioMachine(studio, machine) {
  if (!machineIds.has(machine)) return studio;

  const activeMachines = studio.mode === "duo"
    ? toggleStudioMachine(studio.activeMachines, machine)
    : [machine];
  const focusedMachine = activeMachines.includes(machine) ? machine : activeMachines[0];

  return { ...studio, activeMachines, focusedMachine };
}

export function setStudioMode(studio, mode) {
  if (studio.mode === mode) return studio;
  return {
    ...studio,
    mode,
    activeMachines: mode === "solo" ? [studio.focusedMachine] : studio.activeMachines,
  };
}

export function adjacentMachine(machine, direction) {
  const index = Math.max(0, STUDIO_PROFILES.findIndex(({ id }) => id === machine));
  return STUDIO_PROFILES[(index + direction + STUDIO_PROFILES.length) % STUDIO_PROFILES.length].id;
}
