export interface LabelAnchor {
  id: number;
  x: number;
  y: number;
  text: string;
}

export interface PlacedLabel {
  x: number;
  y: number;
  anchor: "start" | "middle" | "end";
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const CHAR_WIDTH = 6.2;
const HEIGHT = 12;
const GAP = 8;

function boxOf(label: PlacedLabel, width: number): Box {
  const left =
    label.anchor === "start" ? label.x : label.anchor === "end" ? label.x - width : label.x - width / 2;
  return { left, right: left + width, top: label.y - HEIGHT + 2, bottom: label.y + 2 };
}

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function inside(box: Box, bounds: Box): boolean {
  return box.left >= bounds.left && box.right <= bounds.right && box.top >= bounds.top && box.bottom <= bounds.bottom;
}

export function placeLabels(anchors: LabelAnchor[], bounds: Box): Map<number, PlacedLabel> {
  const placed = new Map<number, PlacedLabel>();
  const taken: Box[] = [];
  for (const { id, x, y, text } of anchors) {
    const width = text.length * CHAR_WIDTH;
    const candidates: PlacedLabel[] = [
      { x: x + GAP, y: y + 4, anchor: "start" },
      { x: x - GAP, y: y + 4, anchor: "end" },
      { x, y: y - GAP - 1, anchor: "middle" },
      { x, y: y + GAP + HEIGHT - 1, anchor: "middle" },
    ];
    const fits = (c: PlacedLabel) => {
      const box = boxOf(c, width);
      return inside(box, bounds) && !taken.some((t) => overlaps(t, box));
    };
    const choice =
      candidates.find(fits) ?? candidates.find((c) => inside(boxOf(c, width), bounds)) ?? candidates[0];
    placed.set(id, choice);
    taken.push(boxOf(choice, width));
  }
  return placed;
}
