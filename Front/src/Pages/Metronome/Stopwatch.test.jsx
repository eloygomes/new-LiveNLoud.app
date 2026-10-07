import { act, fireEvent, render, screen, within } from "@testing-library/react";
import Stopwatch from "./Stopwatch";
import { createCalendarEvent } from "../../Tools/Controllers";

vi.mock("../../Tools/Controllers", () => ({
  createCalendarEvent: vi.fn(),
}));

describe("Stopwatch training persistence", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    window.localStorage.clear();
    createCalendarEvent.mockResolvedValue({ _id: "training-1" });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("saves start, end and lap details to the calendar", async () => {
    render(<Stopwatch variant="desktopEditorial" bpm={132} />);

    fireEvent.click(screen.getByRole("button", { name: "Start!" }));
    vi.advanceTimersByTime(1250);
    fireEvent.click(screen.getByRole("button", { name: "Lap" }));
    vi.advanceTimersByTime(750);
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    fireEvent.click(screen.getByRole("button", { name: "Save training" }));
    const dialog = screen.getByRole("dialog", { name: "Name your training" });
    expect(dialog).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Training name"), {
      target: { value: "Speed and precision" },
    });
    fireEvent.change(screen.getByLabelText(/Lap 1/), {
      target: { value: "Chromatic warm-up" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save training" }));

    await act(async () => {
      await Promise.resolve();
    });

    expect(createCalendarEvent).toHaveBeenCalledTimes(1);

    expect(createCalendarEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Speed and precision",
        eventType: "training",
        startsAt: expect.any(String),
        endsAt: expect.any(String),
        metadata: expect.objectContaining({
          bpm: 132,
          lapCount: 1,
          trainingName: "Speed and precision",
          icon: "metronome",
          iconColor: "#daa520",
          laps: [
            expect.objectContaining({
              lapNumber: 1,
              name: "Chromatic warm-up",
              splitMs: expect.any(Number),
              totalTimeMs: expect.any(Number),
            }),
          ],
        }),
      }),
    );
  });

  it("keeps a running stopwatch alive while the metronome page is unmounted", () => {
    const firstView = render(<Stopwatch variant="desktopEditorial" bpm={120} />);

    fireEvent.click(screen.getByRole("button", { name: "Start!" }));
    vi.advanceTimersByTime(1000);
    firstView.unmount();

    vi.advanceTimersByTime(4000);
    render(<Stopwatch variant="desktopEditorial" bpm={120} />);

    expect(screen.getByRole("button", { name: "Stop" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "00:05:00" })).toBeInTheDocument();
  });
});
