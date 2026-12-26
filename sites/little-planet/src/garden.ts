// Only plant in the grass, keeping the footpath, rocks and water clear.
const beds = [
  [254, 677],
  [306, 630],
  [350, 612],
  [390, 594],
  [454, 588],
  [529, 580],
  [580, 588],
  [645, 611],
  [427, 677],
  [461, 702],
  [503, 684],
  [550, 718],
  [628, 711],
  [674, 680],
  [911, 636],
  [972, 631],
  [1056, 643],
];

const petals = new Path2D();
for (let i = 0; i < 8; i++) {
  const angle = (i * Math.PI) / 4;
  const x = 5 * Math.cos(angle);
  const y = 5 * Math.sin(angle);
  petals.moveTo(2 * x, 2 * y);
  petals.ellipse(x, y, 5, 2.2, angle, 0, Math.PI * 2);
}

export function garden(c: CanvasRenderingContext2D) {
  let planted: number | undefined;
  function water(time: number, still: boolean) {
    planted ??= still ? time - 4 : time;
  }
  function draw(time: number, wind: number, still: boolean) {
    if (planted === undefined) return;
    for (const [i, [x, y]] of beds.entries()) {
      const start = planted + 0.2 + (i % 5) * 0.23;
      for (let j = -1; j <= 1; j++) {
        const age = time - start - 0.26 * (j + 1);
        if (age <= 0) continue;
        const growth = 1 - Math.exp(-age * 2.6);
        const bloom = Math.min(1, Math.max(0, (age - 0.35) * 1.6));
        const phase = i * 4 + j * 13;
        const h = (26 + 6 * Math.sin(phase)) * growth;
        const sway = still ? 0 : wind * 6 + Math.sin(time * 2 + phase) * 2;
        c.save();
        c.translate(x + j * 15 + Math.sin(phase) * 4, y + Math.cos(phase) * 10);
        c.lineWidth = 2.3;
        c.strokeStyle = "#46721a";
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(0, -h * 0.6, sway, -h);
        c.stroke();
        c.fillStyle = "#92bf27";
        c.beginPath();
        c.ellipse(
          -4,
          -h * 0.42,
          6 * growth,
          2.4 * growth,
          0.65,
          0,
          Math.PI * 2,
        );
        c.fill();
        c.translate(sway, -h);
        c.scale(
          (0.24 + 0.76 * bloom) * (1 + 0.24 * Math.sin(phase)),
          0.26 + 0.57 * bloom,
        );
        c.rotate(phase + sway * 0.03);
        c.fillStyle = ["#fffbe9", "#ffc04e", "#ff9f98"][i % 3];
        c.fill(petals);
        c.fillStyle = "#dc7917";
        c.beginPath();
        c.arc(0, 0, 3.1, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }
  }
  return { water, draw };
}
