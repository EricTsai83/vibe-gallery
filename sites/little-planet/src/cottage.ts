// Glass boundaries measured on the 1254px background. Keep the timber dividers,
// stone reveals and overhanging ivy in front of the interior light.
const rooms = [
  {
    x: 871,
    y: 538,
    delay: 0,
    panes:
      "M862 523L870 523.5L869 537L861.5 536.5Z M873 523.5H882L881 537H872.5Z M861.5 540H869L868.5 553H861.5Z M872 540H881L880.5 553.5H872Z",
  },
  {
    x: 780,
    y: 528,
    delay: 0.19,
    panes:
      "M777 518H785L784 521L785 525L784 528H776.5Z M776.5 530H783V534L786 535L785 539H776Z",
  },
  {
    x: 927,
    y: 537,
    delay: 0.42,
    panes: "M924 536V530Q926 525 929 527L929 536Z M924 540H929V549H923.5Z",
  },
  {
    x: 738,
    y: 445,
    delay: 0.76,
    panes:
      "M731.5 433H737L736.5 443H731Z M740 433.5H745.5L745 443.5H739.5Z M731 447H736.5L736 456H730.5Z M739 447H745L744.5 457H739Z",
  },
].map((room) => ({ ...room, glass: new Path2D(room.panes), level: 0 }));

export function cottageLights(c: CanvasRenderingContext2D) {
  const windows = rooms.map((room) => ({ ...room }));
  let lit = false;
  let switched = -10;
  return {
    toggle(time: number) {
      lit = !lit;
      switched = time;
    },
    draw(time: number, dt: number, dark: number, still: boolean) {
      const age = time - switched;
      for (const room of windows) {
        const { x, y, delay, glass } = room;
        if (still || age >= (lit ? delay : 0.76 - delay)) {
          room.level +=
            (+lit - room.level) *
            (still ? 1 : 1 - Math.exp(-dt * (lit ? 7 : 4.5)));
        }
        const level = room.level;
        c.save();
        // Reflected daylight gives way to amber light, strongest near the sill.
        c.clip(glass);
        const reflection = c.createLinearGradient(x - 6, y - 13, x + 4, y + 13);
        reflection.addColorStop(0, dark > 0.5 ? "#182134" : "#354351");
        reflection.addColorStop(0.54, dark > 0.5 ? "#334259" : "#708794");
        reflection.addColorStop(1, "#30312b");
        c.globalAlpha = 0.96;
        c.fillStyle = reflection;
        c.fillRect(x - 15, y - 18, 30, 36);
        if (level < 0.001) {
          c.restore();
          continue;
        }
        const lamps = c.createLinearGradient(x, y - 15, x, y + 13);
        lamps.addColorStop(0, "#ce651c");
        lamps.addColorStop(0.48, "#ffbb50");
        lamps.addColorStop(1, "#fff1ab");
        c.globalAlpha = level;
        c.fillStyle = lamps;
        c.fillRect(x - 15, y - 18, 30, 36);
        // A soft shadow crosses the kitchen briefly as the baker walks upstairs.
        if (!still && lit && delay === 0 && age > 0.4 && age < 2.1) {
          const u = x - 28 + 34 * (age - 0.4);
          const shadow = c.createLinearGradient(u - 10, 0, u + 10, 0);
          shadow.addColorStop(0, "#69321700");
          shadow.addColorStop(0.5, "#7433159c");
          shadow.addColorStop(1, "#69321700");
          c.fillStyle = shadow;
          c.fillRect(u - 10, y - 6, 20, 24);
        }
        c.restore();
        // Only the masonry immediately around the panes picks up bounced light.
        c.save();
        c.globalAlpha = level * (0.18 + 0.34 * dark);
        c.shadowBlur = (12 * c.canvas.width) / 1254;
        c.shadowColor = "#ff9a30";
        c.fillStyle = "#ffe499";
        c.fill(glass);
        c.restore();
      }
    },
  };
}
