import { type Card, height, sheet, width } from "./print";

type Ink = CanvasRenderingContext2D;

function line(ctx: Ink, path: string, weight = 2.5) {
  ctx.lineWidth = weight;
  ctx.stroke(new Path2D(path));
}

function cut(ctx: Ink, path: string) {
  ctx.fill(new Path2D(path));
}

function glint(ctx: Ink, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  cut(
    ctx,
    "M0 -1.6 Q.09 -.12 1 0 Q.09 .12 0 1.6 Q-.09 .12 -1 0 Q-.09 -.12 0 -1.6",
  );
  ctx.restore();
}

function bead(ctx: Ink, x: number, y: number, r = 3) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}

// The UR heart sits in the pocket of rain between the chin and playing card.
// Both halves curl back into the same knot. Only the loose threads extend out.
function heart(ctx: Ink) {
  ctx.save();
  ctx.translate(203, 745);
  ctx.rotate(-0.21);
  for (const side of [1, -1]) {
    ctx.save();
    ctx.scale(side, 1);
    cut(
      ctx,
      "M0 88 C20 49 94 15 94 -36 C94 -100 16 -103 0 -47 C26 -93 84 -87 84 -37 C84 9 15 46 0 88",
    );
    line(
      ctx,
      "M0 65 C17 36 72 6 72 -35 C72 -75 16 -80 14 -40 C13 -15 46 -19 41 -39",
    );
    bead(ctx, 41, -39, 4);
    line(ctx, "M0 40 Q15 13 32 1 Q6 -1 0 -34");
    cut(ctx, "M0 -14 L9 5 L0 24 Z");
    line(ctx, "M0 -48 Q28 -117 84 -84 Q117 -65 104 -10", 1.8);
    line(ctx, "M9 85 Q25 61 62 43 T121 -9", 2);
    ctx.restore();
  }
  glint(ctx, 0, -77, 13);
  glint(ctx, 0, 85, 14);
  ctx.restore();

  cut(ctx, "M46 568 C49 755 109 846 221 828 C103 856 43 757 46 568");
  line(ctx, "M47 681 Q76 864 221 828 C313 804 367 736 443 790");
  cut(ctx, "M82 864 C207 842 360 847 433 714 C372 853 208 848 82 864");
  line(
    ctx,
    "M178 901 C203 837 323 858 375 793 C403 757 367 722 344 746 C325 767 350 786 362 765",
  );
  bead(ctx, 362, 765, 4);
  glint(ctx, 81, 773, 16);
  glint(ctx, 304, 824, 11);

  // A smaller return flourish between the hair and collar.
  cut(ctx, "M875 657 C992 618 1014 450 1011 302 C1027 459 995 622 875 657");
  line(
    ctx,
    "M939 647 Q1020 578 1010 451 M989 518 C984 584 929 617 926 577 C924 552 953 548 953 570",
  );
  glint(ctx, 978, 569, 15);
  bead(ctx, 953, 570);
}

const radians = Math.PI / 180;

function arc(
  ctx: Ink,
  radius: number,
  start: number,
  end: number,
  weight: number,
) {
  ctx.beginPath();
  ctx.arc(0, 0, radius, start * radians, end * radians);
  ctx.lineWidth = weight;
  ctx.stroke();
}

// The broken scales share the energy sphere's centre. The open sector below
// it leaves a clean gap above the fingertip, even under the strongest light.
function vortex(ctx: Ink) {
  ctx.save();
  ctx.translate(691, 381);
  arc(ctx, 164, -153, -43, 3);
  arc(ctx, 164, -23, 70, 4);
  arc(ctx, 179, 110, 155, 2.5);
  arc(ctx, 204, -144, -62, 2);
  arc(ctx, 204, -52, 72, 2.5);
  arc(ctx, 215, -42, 39, 5);
  arc(ctx, 227, -124, -74, 4);
  arc(ctx, 240, 22, 78, 2);
  for (let i = -45; i <= 23; i++) {
    if (i === -19 || i === -20 || i === -18) continue;
    ctx.save();
    ctx.rotate(i * 3 * radians);
    ctx.fillRect(183, -1.3, i % 5 ? 8 : 17, 2.6);
    ctx.restore();
  }
  for (const angle of [-147, -57, 13, 80]) {
    ctx.save();
    ctx.rotate(angle * radians);
    line(ctx, "M179 0 L204 -12 L229 0 L204 12 Z", 3);
    glint(ctx, 204, 0, 11);
    ctx.restore();
  }
  ctx.restore();

  cut(ctx, "M984 244 C1000 472 829 601 696 608 C841 610 1022 465 984 244");
  line(ctx, "M972 395 Q917 602 688 654 M506 490 Q518 597 409 714");
  glint(ctx, 914, 541, 12);
  // Trace the lit edges of the amethyst fragments in the source artwork.
  // Keep the darker lanes through the galaxy clear.
  line(
    ctx,
    "M756 734 L760 716 L783 701 M839 766 L846 755 L858 747 M810 848 L816 834 L835 823 M754 903 L762 891 L774 883 M852 963 L860 950 L878 941 M903 1017 L910 1001 L934 985 M830 1055 L836 1043 L852 1032 M731 1141 L737 1130 L752 1123",
    2.2,
  );
  glint(ctx, 818, 793, 8);
  glint(ctx, 714, 936, 9);
  glint(ctx, 903, 916, 10);
}

// The spade and the ruined planet use the gold of their SSR frames.
function spade(ctx: Ink) {
  cut(
    ctx,
    "M49 187 C49 302 157 347 114 466 C172 345 52 295 49 187 M49 888 Q130 759 73 583 Q146 759 49 888",
  );
  line(
    ctx,
    "M81 227 C98 309 190 368 128 456 M53 290 Q100 365 77 435 M49 818 Q94 731 52 561",
  );
  ctx.save();
  ctx.translate(91, 495);
  line(
    ctx,
    "M0 -71 C-6 -47 -42 -23 -42 5 C-42 33 -16 36 -5 21 L-18 48 H18 L5 21 C16 36 42 33 42 5 C42 -23 6 -47 0 -71Z",
    4,
  );
  cut(
    ctx,
    "M0 -44 C-4 -25 -31 -9 -31 6 Q-27 30 0 5 Q27 30 31 6 C31 -9 4 -25 0 -44",
  );
  line(ctx, "M0 57 V90 M-27 36 L0 66 L27 36");
  glint(ctx, 0, 95, 11);
  ctx.restore();
  glint(ctx, 105, 342, 14);
  glint(ctx, 80, 786, 12);
}

function planet(ctx: Ink) {
  // Nested arcs continue the illuminated horizon up to the shoulders.
  ctx.save();
  ctx.translate(530, 1280);
  arc(ctx, 758, -129, -98, 3.5);
  arc(ctx, 772, -126, -100, 2);
  arc(ctx, 788, -123, -105, 2);
  ctx.restore();
  cut(ctx, "M53 676 Q240 549 379 238 Q268 525 53 676");
  line(ctx, "M56 644 Q216 526 299 367 M84 668 Q217 594 311 423");
  ctx.save();
  ctx.translate(239, 485);
  ctx.rotate(0.27);
  glint(ctx, 0, 0, 40);
  ctx.rotate(Math.PI / 4);
  glint(ctx, 0, 0, 19);
  arc(ctx, 41, -70, 47, 2.5);
  arc(ctx, 41, 110, 227, 2.5);
  ctx.restore();
  glint(ctx, 104, 628, 16);
  glint(ctx, 317, 352, 11);
  bead(ctx, 299, 395, 4);
  bead(ctx, 335, 310);
}

// Unknown Studio compositions get an open centre and corner filigree.
function corner(ctx: Ink) {
  cut(
    ctx,
    "M46 517 Q39 46 387 48 Q48 59 46 517 M58 280 Q69 94 256 58 Q82 107 58 280",
  );
  line(ctx, "M52 212 V111 L111 52 H212 M66 144 V119 L119 66 H144");
  line(
    ctx,
    "M58 397 Q66 195 172 137 Q195 125 227 123 Q205 115 178 122 Q87 148 58 397",
  );
  line(ctx, "M86 252 L104 218 L122 252 L104 286 Z M104 286 V346");
  glint(ctx, 104, 252, 12);
  glint(ctx, 104, 346, 9);
  glint(ctx, 252, 83, 13);
  bead(ctx, 104, 317);
}

export function engraving(card?: Card) {
  const mask = sheet();
  mask.lineJoin = "round";
  const symbol = card && !("art" in card) ? card.symbol : undefined;
  if (symbol === "heart") heart(mask);
  else if (symbol === "vortex") vortex(mask);
  else {
    const motif =
      symbol === "spade" ? spade : symbol === "star" ? planet : corner;
    for (const right of [false, true]) {
      mask.save();
      if (right) {
        mask.translate(width, 0);
        mask.scale(-1, 1);
      }
      motif(mask);
      if (!symbol) {
        mask.translate(0, height);
        mask.scale(1, -1);
        corner(mask);
      }
      mask.restore();
    }
  }

  // Polish the whole die at once, so crossings share a single recessed edge.
  const colors =
    symbol === "heart"
      ? ["#ff79aa", "#ffdfaf", "#fff9fa", "#ff91bc", "#ffe7c1"]
      : symbol === "spade" || symbol === "star"
        ? ["#e09534", "#ffdd80", "#fffbe2", "#f5b450", "#ffeda4"]
        : ["#aba3ff", "#cdedff", "#fffef1", "#dfabff", "#fff1d2"];
  const metal = mask.createLinearGradient(0, 0, 430, height);
  for (let i = 0; i <= 40; i++)
    metal.addColorStop(i / 40, colors[i % colors.length]);
  mask.globalCompositeOperation = "source-in";
  mask.fillStyle = metal;
  mask.fillRect(0, 0, width, height);
  const ctx = sheet();
  ctx.save();
  ctx.shadowColor = "#100624";
  ctx.shadowOffsetY = 2;
  ctx.shadowBlur = 2;
  ctx.drawImage(mask.canvas, 0, 0);
  ctx.restore();
  return ctx.canvas;
}

export function canvasEngraving(card?: Card) {
  const die = engraving(card);
  const layer = sheet();
  return (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    const band = layer.createLinearGradient(x - 365, y - 254, x + 365, y + 254);
    band.addColorStop(0, "transparent");
    band.addColorStop(0.25, "#fff7");
    band.addColorStop(0.5, "#fffe");
    band.addColorStop(0.75, "#fff7");
    band.addColorStop(1, "transparent");
    layer.globalCompositeOperation = "copy";
    layer.drawImage(die, 0, 0);
    layer.globalCompositeOperation = "destination-in";
    layer.fillStyle = band;
    layer.fillRect(0, 0, width, height);
    ctx.drawImage(layer.canvas, 0, 0);
  };
}
