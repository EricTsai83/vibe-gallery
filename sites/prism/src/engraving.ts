import { type Card, height, sheet, width } from "./print";

// Coordinates are in the original 1060 × 1484 print. Each ribbon tapers to
// a point inside the background, clear of the figure and printed type.
export function engraving(card?: Card) {
  const ctx = sheet();
  // Keep the centre of an unknown composition clear. Light picks up a pair
  // of tapered lines and small four-point glints along each edge.
  if (!card || "art" in card) {
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(i % 2 ? width : 0, i > 1 ? height : 0);
      ctx.scale(i % 2 ? -1 : 1, i > 1 ? -1 : 1);
      const ink = ctx.createLinearGradient(0, 0, 140, 590);
      ink.addColorStop(0, "#fff6ba");
      ink.addColorStop(0.5, "#c7fbff");
      ink.addColorStop(1, "#d3abff");
      ctx.fillStyle = ink;
      ctx.fill(
        new Path2D(
          "M47 660 Q54 59 356 49 Q45 48 47 660 M55 473 Q79 139 256 71 Q72 134 55 473 M82 267 Q86 307 106 310 Q86 312 82 353 Q78 312 58 310 Q78 307 82 267",
        ),
      );
      ctx.restore();
    }
    return ctx.canvas;
  }
  const thread = card.symbol === "heart";
  const ink = thread
    ? ["#ef6daf", "#ffe2ef", "#fff5c7", "#ff91bc", "#fee4c0", "#adf6ff"]
    : ["#c18cff", "#fff4cf", "#daa0ff", "#fff4c0", "#ffc167", "#fffdee"];
  const metal = ctx.createLinearGradient(0, 410, 120, 940);
  ink.forEach((color, i) => metal.addColorStop(i / (ink.length - 1), color));
  ctx.fillStyle = metal;
  ctx.shadowColor = "#14041fe6";
  ctx.shadowOffsetY = 2.5;
  ctx.shadowBlur = 2;
  const ribbon = (path: string) => ctx.fill(new Path2D(path));
  function glint(x: number, y: number, size: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ribbon("M0 -1.5 Q.08 -.1 1 0 Q.08 .1 0 1.5 Q-.08 .1 -1 0 Q-.08 -.1 0 -1.5");
    ctx.restore();
  }
  if (card.rarity === "SSR") {
    // Gold foil scrollwork follows the two long edges of the print.
    ctx.strokeStyle = metal;
    ctx.lineWidth = 2.4;
    const spade = card.symbol === "spade";
    for (const right of [false, true]) {
      ctx.save();
      if (right) {
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
      }
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.moveTo(42, 198 + 12 * i);
        ctx.bezierCurveTo(60 + 13 * i, 388, 232 - i * 21, 430, 86, 632);
        ctx.bezierCurveTo(12, 751, 63 + 15 * i, 902, 180, 970 + i * 15);
        ctx.stroke();
      }
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.translate(100 + i * 32, 368 + 119 * i);
        ctx.scale(0.44, 0.44);
        if (spade) {
          ribbon(
            "M0 -65 C-18 -32 -57 -21 -57 8 C-57 46 -15 44 -6 24 Q-8 44 -25 58 H25 Q8 44 6 24 C15 44 57 46 57 8 C57 -21 18 -32 0 -65Z",
          );
        } else {
          ribbon(
            "M0 -70 L14 -18 L62 -32 L25 4 L60 40 L10 21 L0 70 L-10 21 L-60 40 L-25 4 L-62 -32 L-14 -18Z",
          );
        }
        ctx.restore();
      }
      glint(86, 632, 22);
      glint(136, 855, 14);
      ctx.restore();
    }
  } else if (thread) {
    // A pair of fine strands knot into a heart above the playing card.
    ribbon("M47 610 C122 900 381 685 455 798 C366 701 120 922 47 610");
    ribbon("M45 668 C164 889 301 703 428 776 C298 720 163 896 45 668");
    ribbon(
      "M74 842 C231 870 305 673 227 672 C188 671 183 721 237 787 C91 743 170 638 206 708 C156 654 116 746 246 795 C120 627 370 648 231 785 Q165 861 74 842",
    );
    ribbon("M188 926 C227 814 409 864 445 745 C422 865 232 824 188 926");
    ribbon("M859 665 C1022 593 931 507 1015 406 C953 502 1032 598 859 665");
    ribbon("M877 622 Q976 592 1017 473 Q992 590 877 622");
    glint(124, 740, 17);
    glint(298, 829, 14);
    glint(958, 580, 15);
  } else {
    // Swept crescents follow the rotation of the sphere. Leave the gap
    // between its edge and the raised fingertip completely empty.
    ribbon("M473 314 C525 96 832 56 978 319 C817 85 553 102 473 314");
    ribbon("M493 268 Q622 19 902 175 Q634 38 493 268");
    ribbon("M937 187 C1092 451 818 588 694 569 C840 553 1065 450 937 187");
    ribbon("M1012 349 Q998 604 721 637 Q982 586 1012 349");
    ribbon("M508 419 Q525 569 612 580 Q538 556 508 419");
    ribbon("M779 842 C966 760 988 542 940 490 C965 583 933 729 779 842");
    ribbon("M750 918 Q957 767 983 588 Q967 783 750 918");
    ribbon("M420 728 Q512 645 505 527 Q529 641 420 728");
    glint(576, 178, 16);
    glint(928, 495, 24);
    glint(824, 610, 12);
    glint(872, 763, 16);
  }
  return ctx.canvas;
}

export function canvasEngraving(card?: Card) {
  const die = engraving(card);
  const layer = sheet();
  return (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    const band = layer.createLinearGradient(x - 274, y - 190, x + 274, y + 190);
    band.addColorStop(0, "transparent");
    band.addColorStop(0.5, "#fffb");
    band.addColorStop(1, "transparent");
    layer.globalCompositeOperation = "copy";
    layer.drawImage(die, 0, 0);
    layer.globalCompositeOperation = "destination-in";
    layer.fillStyle = band;
    layer.fillRect(0, 0, width, height);
    ctx.drawImage(layer.canvas, 0, 0);
  };
}
