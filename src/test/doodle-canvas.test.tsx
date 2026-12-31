import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { DoodleCanvas } from "@/games/doodle-liar/DoodleCanvas";

class TestPointerEvent extends MouseEvent {
  pointerId: number;
  isPrimary: boolean;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 1;
    this.isPrimary = init.isPrimary ?? true;
  }
}

beforeAll(() => {
  vi.stubGlobal("PointerEvent", TestPointerEvent);
});
afterEach(cleanup);

function setup(canDraw = true) {
  const onStroke = vi.fn().mockResolvedValue(true);
  render(<DoodleCanvas strokes={[]} colorOf={() => "black"} canDraw={canDraw} myColor="black" onStroke={onStroke} />);
  const canvas = screen.getByTestId("doodle-canvas");
  canvas.setPointerCapture = vi.fn();
  canvas.hasPointerCapture = vi.fn().mockReturnValue(true);
  canvas.releasePointerCapture = vi.fn();
  vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200, toJSON: () => ({}) });
  return { canvas, onStroke };
}

const touch = (pointerId: number, clientX: number, clientY: number, isPrimary = true) => ({ pointerId, clientX, clientY, isPrimary, pointerType: "touch", button: 0 });

describe("Phone drawing", () => {
  it("submits one stroke on finger lift, including the final position", () => {
    const { canvas, onStroke } = setup();
    fireEvent.pointerDown(canvas, touch(1, 20, 20));
    fireEvent.pointerMove(canvas, touch(1, 40, 40));
    fireEvent.pointerUp(canvas, touch(1, 60, 60));
    fireEvent.lostPointerCapture(canvas, touch(1, 60, 60));
    expect(onStroke).toHaveBeenCalledExactlyOnceWith([100, 100, 200, 200, 300, 300]);
  });

  it("ignores a second finger without ending the first finger's stroke", () => {
    const { canvas, onStroke } = setup();
    fireEvent.pointerDown(canvas, touch(1, 20, 20));
    fireEvent.pointerDown(canvas, touch(2, 100, 100, false));
    fireEvent.pointerMove(canvas, touch(2, 150, 150, false));
    fireEvent.pointerUp(canvas, touch(2, 150, 150, false));
    expect(onStroke).not.toHaveBeenCalled();
    fireEvent.pointerUp(canvas, touch(1, 60, 60));
    expect(onStroke).toHaveBeenCalledExactlyOnceWith([100, 100, 300, 300]);
  });

  it("discards an interrupted touch and lets the player try again", () => {
    const { canvas, onStroke } = setup();
    fireEvent.pointerDown(canvas, touch(1, 20, 20));
    fireEvent.pointerMove(canvas, touch(1, 60, 60));
    fireEvent.pointerCancel(canvas, touch(1, 60, 60));
    expect(onStroke).not.toHaveBeenCalled();
    fireEvent.pointerDown(canvas, touch(3, 40, 40));
    fireEvent.pointerUp(canvas, touch(3, 80, 80));
    expect(onStroke).toHaveBeenCalledExactlyOnceWith([200, 200, 400, 400]);
  });

  it("does not draw outside the player's turn", () => {
    const { canvas, onStroke } = setup(false);
    fireEvent.pointerDown(canvas, touch(1, 20, 20));
    fireEvent.pointerUp(canvas, touch(1, 60, 60));
    expect(onStroke).not.toHaveBeenCalled();
    expect(canvas.setPointerCapture).not.toHaveBeenCalled();
  });

  it("allows retrying after a failed submission", async () => {
    const { canvas, onStroke } = setup();
    onStroke.mockRejectedValueOnce(new Error("offline"));
    fireEvent.pointerDown(canvas, touch(1, 20, 20));
    fireEvent.pointerUp(canvas, touch(1, 60, 60));
    await waitFor(() => expect(canvas.querySelector("polyline")).toBeNull());
    fireEvent.pointerDown(canvas, touch(3, 40, 40));
    fireEvent.pointerUp(canvas, touch(3, 80, 80));
    expect(onStroke).toHaveBeenCalledTimes(2);
  });
});