import { useLayoutEffect, useRef, type ReactNode } from "react";
import { ETCH, hasEtch, type Finish } from "./renderer";
import { level, type Pose } from "./reflection";

type Point = { x: number; y: number };
const maxPitch = 16;
const maxYaw = 20;
const etchDuration = 360;
const clamp = (v: number) => Math.min(1, Math.max(-1, v));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

type Props = {
  children: ReactNode;
  label: string;
  playing: boolean;
  reveal: () => void;
  finish?: Pick<Finish, "draw">;
  mode: number;
  pose: React.RefObject<Pose>;
};

export function TiltCard({
  children,
  label,
  playing,
  reveal,
  finish,
  mode,
  pose: poseRef,
}: Props) {
  const surface = useRef<HTMLSpanElement>(null);
  const target = useRef(level);
  const follow = useRef(level);
  const etchGoal = Number(hasEtch(mode));
  const etchProgress = useRef(etchGoal);
  const press = useRef<Point | null>(null);
  const dragged = useRef(false);
  const wake = useRef<() => void>(() => {});

  // A fresh mode switch starts flat, including when the previous return
  // animation was interrupted by clicking the mode control.
  useLayoutEffect(() => {
    poseRef.current = level;
  }, [poseRef]);

  useLayoutEffect(() => {
    const card = surface.current!;
    let frame = 0;
    let last = 0;
    if (reduced.matches || playing || !finish) etchProgress.current = etchGoal;
    // Preserve the current depth on reversal. Keep rendering the raised
    // layer until the last frame, even when the foil itself is off.
    const fading = () => etchProgress.current !== etchGoal;
    // The reveal uses snapshots of both prints at this exact angle. Hold
    // that pose until playback ends, then ease toward the latest pointer.
    function render() {
      const { pitch, yaw } = poseRef.current;
      card.style.setProperty("--rx", pitch + "deg");
      card.style.setProperty("--ry", yaw + "deg");
      card.style.setProperty("--dx", String(-yaw / maxYaw));
      card.style.setProperty("--dy", String(pitch / maxPitch));
      const t = etchProgress.current;
      finish?.draw({
        pose: poseRef.current,
        mode: t > 0 ? mode | ETCH : mode,
        etchStrength: t * t * (3 - 2 * t),
      });
    }
    function tick(now: number) {
      frame = 0;
      const delta = last ? Math.min(now - last, 40) : 16;
      last = now;
      const { pitch, yaw } = poseRef.current;
      const goal = reduced.matches ? level : target.current;
      // Ease into a turn as well as out of it. Two short passes keep the
      // highlight moving continuously when the pointer reverses or leaves.
      const k = 1 - Math.exp(-delta / (goal === level ? 78 : 62));
      const approach = (from: Pose, to: Pose) => ({
        pitch: from.pitch + k * (to.pitch - from.pitch),
        yaw: from.yaw + k * (to.yaw - from.yaw),
      });
      follow.current = approach(follow.current, goal);
      const settled = reduced.matches || (
        Math.hypot(goal.pitch - pitch, goal.yaw - yaw) < 0.04 &&
        Math.hypot(goal.pitch - follow.current.pitch, goal.yaw - follow.current.yaw) < 0.04
      );
      if (settled) follow.current = goal;
      poseRef.current = settled ? goal : approach(poseRef.current, follow.current);
      if (fading()) {
        const step = reduced.matches ? 1 : delta / etchDuration;
        etchProgress.current = etchGoal
          ? Math.min(1, etchProgress.current + step)
          : Math.max(0, etchProgress.current - step);
      }
      render();
      if (!settled || fading()) frame = requestAnimationFrame(tick);
      else last = 0;
    }
    function schedule() {
      if (!playing && !frame) frame = requestAnimationFrame(tick);
    }
    wake.current = schedule;
    render();
    if (target.current !== poseRef.current || fading()) schedule();
    reduced.addEventListener("change", schedule);
    return () => {
      cancelAnimationFrame(frame);
      reduced.removeEventListener("change", schedule);
    };
  }, [finish, mode, playing, poseRef, etchGoal]);

  function move(e: React.PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary) return;
    const start = press.current;
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 7)
      dragged.current = true;
    if (reduced.matches) return;
    // Measure the stationary button, never the projected corners.
    const rect = e.currentTarget.getBoundingClientRect();
    target.current = {
      // Press the near edge down. The opposite edge rises toward the eye.
      yaw: maxYaw * clamp((2 * (e.clientX - rect.left)) / rect.width - 1),
      pitch: -maxPitch * clamp((2 * (e.clientY - rect.top)) / rect.height - 1),
    };
    wake.current();
  }

  function rest() {
    target.current = level;
    wake.current();
  }

  return (
    <button
      className="tilt-card"
      aria-label={label}
      aria-disabled={playing}
      aria-busy={playing}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        press.current = { x: e.clientX, y: e.clientY };
        dragged.current = false;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerLeave={rest}
      onPointerCancel={() => {
        press.current = null;
        dragged.current = true;
        rest();
      }}
      onPointerUp={(e) => {
        press.current = null;
        if (e.pointerType !== "mouse") rest();
      }}
      onClick={(e) => {
        if (!playing && (!e.detail || !dragged.current)) reveal();
      }}
    >
      <span className="tilt-surface" ref={surface}>
        {children}
      </span>
    </button>
  );
}
