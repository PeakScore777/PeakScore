/** Collision-free labels: each tries eight spots around its point and keeps the first that is free. One that fits nowhere is returned as `null` (the caller lists it in a legend), never stacked on another. */
export type LabelRequest = { x: number; y: number; w: number; h: number; r?: number };
export type PlacedLabel = { x: number; y: number; anchor: "start" | "middle" | "end" };
type Box = [number, number, number, number];
const hits = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

export function placeLabels(items: readonly LabelRequest[], frame: { w: number; h: number }, blocked: readonly Box[] = []): Array<PlacedLabel | null> {
  const taken: Box[] = [...blocked, ...items.map((i): Box => [i.x - (i.r ?? 3), i.y - (i.r ?? 3), i.x + (i.r ?? 3), i.y + (i.r ?? 3)])];
  return items.map((item) => {
    const g = (item.r ?? 3) + 2;
    const { x, y, w, h } = item;
    const spots: Array<[number, number, PlacedLabel["anchor"]]> = [[x + g, y - h / 2, "start"], [x - g - w, y - h / 2, "end"], [x - w / 2, y - g - h, "middle"], [x - w / 2, y + g, "middle"], [x + g, y - g - h, "start"], [x + g, y + g, "start"], [x - g - w, y - g - h, "end"], [x - g - w, y + g, "end"]];
    for (const [left, top, anchor] of spots) {
      const box: Box = [left, top, left + w, top + h];
      if (left < 2 || top < 2 || box[2] > frame.w - 2 || box[3] > frame.h - 2 || taken.some((t) => hits(t, box))) continue;
      taken.push(box);
      return { x: anchor === "start" ? left : anchor === "end" ? left + w : left + w / 2, y: top + h * 0.78, anchor };
    }
    return null;
  });
}
