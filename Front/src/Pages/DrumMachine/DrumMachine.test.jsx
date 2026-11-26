import { forwardRef, useImperativeHandle } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DrumMachine from "./DrumMachine";

vi.mock("./DrumMachineDeck", () => ({
  default: forwardRef(function MockDrumMachineDeck({ machine }, ref) {
    useImperativeHandle(ref, () => ({
      prepare: async () => {},
      startTransport: () => {},
      pause: () => {},
      stop: () => {},
    }), []);
    return <article aria-label={machine} />;
  }),
}));

const machineMenu = () => within(screen.getByRole("navigation", { name: "Coleção de drum machines" }));
const selectMachine = (name) => fireEvent.click(machineMenu().getByRole("button", { name }));
const panels = () => screen.getAllByRole("article").map((panel) => panel.getAttribute("aria-label"));

describe("Drum Studio transport and machine menu", () => {
  beforeEach(() => localStorage.clear());

  it("opens in solo with the saved selection and swaps the only deck", () => {
    localStorage.setItem("sustenido-studio-active-machines", JSON.stringify(["tr909", "tr808"]));
    render(<DrumMachine />);

    expect(screen.getByRole("button", { name: "Solo", pressed: true })).toBeInTheDocument();
    expect(panels()).toEqual(["tr909"]);
    selectMachine("TR-808");
    expect(panels()).toEqual(["tr808"]);
    selectMachine("TR-808");
    expect(panels()).toEqual(["tr808"]);
  });

  it("adds, removes and replaces decks only in duo and keeps the focused deck on return to solo", () => {
    const { container } = render(<DrumMachine />);
    fireEvent.click(screen.getByRole("button", { name: "Duo" }));
    expect(screen.getByRole("button", { name: "Duo", pressed: true })).toBeInTheDocument();
    expect(panels()).toEqual(["tr808"]);

    selectMachine("TR-909");
    expect(panels()).toEqual(["tr808", "tr909"]);
    expect(within(screen.getByRole("banner"))
      .getByRole("group", { name: "Transporte do estúdio" })).toBeInTheDocument();
    expect(screen.getAllByRole("group", { name: "Transporte do estúdio" })).toHaveLength(1);
    selectMachine("TR-909");
    expect(panels()).toEqual(["tr808"]);

    selectMachine("TR-909");
    selectMachine("LM-1");
    expect(panels()).toEqual(["tr909", "lm1"]);
    expect(container.firstElementChild.style.getPropertyValue("--studio-panel")).toBe("#d7c9ad");

    fireEvent.click(screen.getByRole("button", { name: "Solo" }));
    expect(panels()).toEqual(["lm1"]);
  });

  it("marks both decks in playback and clears the indicators on stop", async () => {
    render(<DrumMachine />);
    fireEvent.click(screen.getByRole("button", { name: "Duo" }));
    selectMachine("TR-909");
    fireEvent.click(screen.getByRole("button", { name: "Tocar todas as máquinas" }));

    await waitFor(() => expect(machineMenu().getAllByRole("button", { name: /em reprodução/ })).toHaveLength(2));
    fireEvent.click(screen.getByRole("button", { name: "Solo" }));
    await waitFor(() => expect(machineMenu().getAllByRole("button", { name: /em reprodução/ })).toHaveLength(1));
    expect(machineMenu().getByRole("button", { name: "TR-909, em reprodução" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Parar todas as máquinas" }));
    expect(machineMenu().queryByRole("button", { name: /em reprodução/ })).not.toBeInTheDocument();
  });
});
