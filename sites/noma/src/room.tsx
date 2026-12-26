import { useRef, type PointerEvent } from "react";

// Coordinates are in source pixels. Each outline includes only the visible
// part of a piece. The space below the tabletop belongs to the floor.
const wide = {
  width: 1672,
  height: 941,
  chair: `M526 614 C525 553 535 500 563 482 C591 463 644 458 682 462
    C755 466 777 507 804 604 C870 595 932 599 962 620
    C1004 649 1007 717 980 765 Q968 789 948 792
    Q874 804 849 814 Q827 824 798 818 C721 800 645 790 598 787
    C540 783 529 695 526 614 Z`,
  table: `M1055 671 C1056 637 1559 638 1559 674 L1558 686
    Q1557 699 1502 705 L1502 783 Q1493 802 1396 780 L1395 711
    L1227 710 L1226 778 Q1170 802 1120 783 L1120 705
    Q1057 698 1056 686 Z`,
  paper: `M1528 313 Q1552 310 1579 313 C1615 342 1620 377 1598 405
    Q1587 419 1600 428 C1623 446 1625 477 1604 498
    Q1593 511 1604 523 C1638 560 1608 586 1596 619 L1596 626
    L1597 648 Q1567 657 1520 648 L1521 624 C1517 597 1478 566 1509 525
    Q1521 512 1508 498 C1486 470 1488 447 1508 428
    Q1520 416 1507 402 C1485 368 1496 342 1528 313 Z`,
  sofa: `M879 599 C877 520 881 494 904 482 Q939 462 960 465
    Q960 420 984 420 L1177 420 Q1193 420 1195 428 Q1199 420 1217 420
    L1385 420 C1416 420 1419 424 1421 465 Q1441 459 1478 484
    C1495 496 1499 633 1484 653 C1371 643 1146 643 1083 658
    L993 658 C980 615 943 601 879 599 Z`,
};
const tall = {
  width: 941,
  height: 1672,
  chair: `M31 1061 C31 961 55 925 143 925 C220 925 243 980 261 1056
    C340 1047 405 1053 431 1081 C469 1124 445 1218 405 1225
    Q370 1231 330 1248 Q310 1255 283 1249 C222 1232 142 1226 99 1221
    C51 1216 32 1143 31 1061 Z`,
  table: `M491 1118 C493 1086 913 1087 915 1118 L914 1130
    Q913 1141 866 1148 L865 1219 Q837 1234 768 1214 L768 1154
    L644 1154 L643 1214 Q597 1236 546 1218 L546 1147 Q492 1141 491 1129 Z`,
  paper: `M808 788 Q831 785 854 788 C886 815 890 842 870 866
    Q862 876 873 885 C893 904 894 926 875 945 Q866 955 876 964
    C909 997 871 1021 870 1049 L871 1071 Q838 1079 801 1070 L802 1049
    C798 1024 763 997 792 965 Q804 956 790 944
    C772 923 773 901 792 883 Q802 874 789 860 C770 834 785 807 808 788 Z`,
  sofa: `M258 1037 C256 961 263 939 277 929 Q304 911 324 913
    C326 879 330 875 354 875 H502 Q518 875 520 882 Q522 875 541 875
    H678 C703 875 708 879 709 914 Q726 908 759 929
    C778 942 781 1049 770 1071 Q765 1076 748 1075 L429 1075
    C401 1054 353 1046 261 1056 Z`,
};

type Props = {
  portrait: boolean;
  names: string[];
  selected: number | null;
  highlight: (index: number | null) => void;
  inspect: (index: number) => void;
};

export default function Room({
  portrait,
  names,
  selected,
  highlight,
  inspect,
}: Props) {
  const { width, height, chair, table, paper, sofa } = portrait ? tall : wide;
  const outlines = [chair, table, paper, sofa];
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
  function cancel() {
    press.current = null;
    highlight(null);
  }
  function down(event: PointerEvent<SVGPathElement>, index: number) {
    if (!event.isPrimary || event.button !== 0) return;
    press.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    highlight(index);
  }
  function move(event: PointerEvent<SVGPathElement>) {
    const p = press.current;
    if (
      p &&
      p.id === event.pointerId &&
      Math.hypot(event.clientX - p.x, event.clientY - p.y) > 12
    )
      cancel();
  }
  return (
    <svg
      className="tracing"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-label="Explore the furniture"
      role="group"
      onContextMenu={(e) => e.preventDefault()}
    >
      {outlines.map((d, index) => (
        <g key={index} className="piece" data-selected={selected === index}>
          <path
            d={d}
            className="silhouette"
            role="button"
            aria-label={"View " + names[index]}
            aria-haspopup="dialog"
            tabIndex={0}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") highlight(index);
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") cancel();
            }}
            onPointerDown={(e) => down(e, index)}
            onPointerMove={move}
            onPointerCancel={cancel}
            onPointerUp={(e) => {
              if (press.current?.id !== e.pointerId) return;
              press.current = null;
              inspect(index);
            }}
            onClick={(e) => {
              if (e.detail === 0) inspect(index);
            }}
            onFocus={(e) => {
              if (e.target.matches(":focus-visible")) highlight(index);
            }}
            onBlur={() => {
              if (!press.current) highlight(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (!e.repeat) inspect(index);
              }
              if (e.key === "Escape") cancel();
            }}
          />
          <path d={d} className="rim" vectorEffect="non-scaling-stroke" />
        </g>
      ))}
    </svg>
  );
}
