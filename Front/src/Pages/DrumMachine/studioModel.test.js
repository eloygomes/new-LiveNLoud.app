import { describe, expect, it } from "vitest";
import { adjacentMachine, normalizeActiveMachines, toggleStudioMachine } from "./studioModel";

describe("drum studio machine selection", () => {
  it("always keeps one or two valid unique machines", () => {
    expect(normalizeActiveMachines([])).toEqual(["tr808"]);
    expect(normalizeActiveMachines(["tr808", "tr808", "missing"])).toEqual(["tr808"]);
    expect(normalizeActiveMachines(["tr808", "tr909", "lm1"])).toEqual(["tr808", "tr909"]);
  });

  it("adds a second deck, removes it, and replaces the oldest deck at capacity", () => {
    expect(toggleStudioMachine(["tr808"], "tr909")).toEqual(["tr808", "tr909"]);
    expect(toggleStudioMachine(["tr808", "tr909"], "tr909")).toEqual(["tr808"]);
    expect(toggleStudioMachine(["tr808", "tr909"], "lm1")).toEqual(["tr909", "lm1"]);
    expect(toggleStudioMachine(["tr808"], "tr808")).toEqual(["tr808"]);
  });

  it("cycles through the collection", () => {
    expect(adjacentMachine("tr808", 1)).toBe("lm1");
    expect(adjacentMachine("tr808", -1)).toBe("dr55");
  });
});
