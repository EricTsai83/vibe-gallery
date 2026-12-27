import { smoothstep } from "./easing.ts";
import { pasture } from "./gait";
const { sin, cos, exp, abs } = Math;

// The four legs are drawn behind the fleece, with the far pair in shade.
const body = new Path2D(
  "M0 40H101L126 71C165 76 174 131 151 161Q99 175 43 159H0Z",
);
const neck = new Path2D(
  "M110 116C110 74 161 62 189 96Q177 115 188 136C167 161 110 165 110 116Z",
);
const head = new Path2D(
  "M193 53H243L238 111Q205 119 186 111C151 97 157 64 193 53Z",
);
const haunch = new Path2D("M56 147H77L82 204H60L57 179Z");
const shin = new Path2D("M131 147H152L156 204H131Z");

export function sheep(
  c: CanvasRenderingContext2D,
  loaded: () => void,
  targets: NodeListOf<HTMLElement>,
) {
  const wool = new Image();
  wool.onload = loaded;
  // The island artwork comes first. The sprite holds the neck and head
  // textures side by side and appears once it loads.
  wool.fetchPriority = "low";
  wool.src = "./sheep-heads.webp";
  const pair = [0.76, 0].map((lift, i) => ({
    lift,
    tilt: lift,
    velocity: 0,
    start: 0,
    end: 0,
    clock: i ? 4.2 : 0,
    speed: 1,
    turning: false,
  }));

  function listen(time: number) {
    for (const [i, pose] of pair.entries()) {
      if (time >= pose.end) pose.start = time + i * 0.32;
      pose.end = time + 2.7 + i * 0.72;
    }
  }

  function part(clip: Path2D, column = 0) {
    c.save();
    c.clip(clip);
    c.drawImage(wool, column * 256, 0, 256, 256, 0, 0, 256, 256);
    c.restore();
  }

  function legs(walk: ReturnType<typeof pasture>, speed: number) {
    for (let j = 0; j < 4; j++) {
      const foot = walk.hoof(j);
      const front = j % 2;
      const x = (foot.x - walk.x) / walk.scale;
      const y = (foot.y - walk.y) / walk.scale - foot.lift * speed;
      const reach = (foot.hip - foot.x) / walk.scale;
      // Pivot at the sole so rotating a supporting leg cannot drag the hoof.
      c.save();
      c.translate(x, y);
      c.rotate(Math.atan2(reach, 40 + y));
      c.translate(front ? -142 : -70, -200);
      if (j < 2) c.globalAlpha = 0.86;
      part(front ? shin : haunch);
      c.restore();
    }
  }

  function draw(time: number, dt: number, still: boolean) {
    if (!wool.naturalWidth) return;
    for (const [i, pose] of pair.entries()) {
      const alert = time >= pose.start && time < pose.end;
      const previous = pose.speed;
      // Brake to exactly zero in 0.2 s, then hold the walking clock still.
      pose.speed =
        alert && !pose.turning
          ? Math.max(0, previous - dt * 5)
          : Math.min(1, previous + dt * 4);
      pose.clock += (dt * (previous + pose.speed)) / 2;
      const walk = pasture(i, pose.clock);
      const { x, y, facing, scale, turn: turning, looking } = walk;
      pose.turning = walk.turning;
      const target = alert ? 1 : looking ? 0.7 : 0;
      if (still) {
        pose.lift = pose.tilt = target;
        pose.velocity = 0;
      } else {
        // Critically damped motion keeps momentum even on a second tap.
        const rate = target > pose.lift ? 9 : 6;
        const decay = exp(-rate * dt);
        const delta = pose.lift - target;
        const v = pose.velocity + rate * delta;
        pose.lift = target + (delta + v * dt) * decay;
        pose.velocity = (pose.velocity - rate * v * dt) * decay;
        pose.tilt += (pose.lift - pose.tilt) * (1 - exp(-dt * 13));
      }
      const spot = targets[i];
      spot.style.left = (x + 12 * facing) / 12.54 + "%";
      spot.style.top = (y - 36) / 12.54 + "%";

      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      c.save();
      c.translate(-9, -6);
      c.scale(1 - 0.22 * turning, 0.26);
      const shade = c.createRadialGradient(0, 0, 0, 0, 0, 105);
      shade.addColorStop(0, "#1b2404cc");
      shade.addColorStop(0.55, "#1b240476");
      shade.addColorStop(1, "#1b240400");
      c.fillStyle = shade;
      c.fillRect(-105, -105, 210, 210);
      c.restore();

      legs(walk, pose.speed);
      c.translate(0, -200 + walk.bob * pose.speed);
      const nibble = still ? 0 : sin(5 * time + 2 * i) * (1 - pose.lift);
      const angle = 1.06 - 1.77 * pose.lift + 0.028 * nibble;

      // The head passes behind the shoulders as the sheep faces uphill.
      c.save();
      c.translate(41 * facing, 116 + 2 * turning);
      c.scale(facing < 0 ? -1 : 1, 1);
      c.save();
      c.scale(1 - 0.45 * turning, 1);
      c.rotate(angle);
      c.translate(-137, -116);
      part(neck);
      c.restore();
      c.translate(52 * cos(angle) * abs(facing), 52 * sin(angle));
      c.rotate(0.76 - 1.16 * pose.tilt + 0.054 * nibble);
      c.translate(-186, -90);
      part(head, 1);
      c.restore();

      c.scale(1 - 0.22 * turning, 1);
      c.save();
      c.scale(facing < 0 ? -1 : 1, 1);
      c.translate(-96, 0);
      part(body);
      c.restore();
      // Keep the rump facing the viewer as the shoulders pass behind it.
      if (turning > 0) {
        c.globalAlpha = smoothstep((turning - 0.45) / 0.45);
        c.translate(-96, 0);
        part(body);
      }
      c.restore();
    }
  }

  return {
    draw,
    listen,
    destroy() {
      wool.onload = null;
    },
  };
}
