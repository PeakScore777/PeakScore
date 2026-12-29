import type { Rarity } from "@/lib/streak/catalog";

export interface CardData {
  name: string;
  evolution: string;
  form: string | null;
  outfit: string | null;
  collection: string | null;
  rarity: { id: Rarity; label: string };
  /** Fecha legible en que consiguió esa etapa. */
  date: string | null;
}

const EDGE: Record<Rarity, readonly [string, string]> = {
  comun: ["#c9ced8", "#8f97a6"], poco: ["#8fe06a", "#2f9e1c"], rara: ["#7cc8ff", "#1c6fd0"],
  epica: ["#d3a0ff", "#8020e0"], legendaria: ["#ffd75a", "#f08a00"], mitica: ["#ffc21a", "#ff3d7a"],
};
export const CARD_SIZE = { width: 1080, height: 1440 } as const;

const canvas = (width: number, height: number) => {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return element;
};

/** Fondo del estudio en el mismo tamaño que la foto. */
export function drawPhoto(photo: HTMLCanvasElement, backdrop: readonly [string, string]): HTMLCanvasElement {
  const out = canvas(photo.width, photo.height), ctx = out.getContext("2d");
  if (!ctx) return photo;
  const g = ctx.createRadialGradient(out.width / 2, out.height * 0.42, 0, out.width / 2, out.height * 0.42, out.height * 0.75);
  g.addColorStop(0, backdrop[0]);
  g.addColorStop(1, backdrop[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(photo, 0, 0);
  return out;
}

/** Tarjeta coleccionable. Solo datos de la criatura: ni el usuario, ni su correo, ni sus días. */
export function drawCard(photo: HTMLCanvasElement, backdrop: readonly [string, string], data: CardData, font: string): HTMLCanvasElement {
  const { width: W, height: H } = CARD_SIZE, out = canvas(W, H), ctx = out.getContext("2d");
  if (!ctx) return photo;
  const [light, deep] = EDGE[data.rarity.id];
  const edge = ctx.createLinearGradient(0, 0, W, H);
  edge.addColorStop(0, light);
  edge.addColorStop(0.5, deep);
  edge.addColorStop(1, light);
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };
  box(0, 0, W, H, 72, edge);
  box(26, 26, W - 52, H - 52, 52, "#ffffff");
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(54, 54, W - 108, 960, 36);
  ctx.clip();
  ctx.drawImage(drawPhoto(photo, backdrop), 54, 54, W - 108, 960);
  ctx.restore();

  const text = (value: string, x: number, y: number, size: number, weight: number, color: string, align: CanvasTextAlign = "left", fit = W - 160) => {
    ctx.textAlign = align;
    ctx.fillStyle = color;
    let px = size;
    do ctx.font = `${weight} ${px}px ${font}`;
    while (ctx.measureText(value).width > fit && (px -= 2) > 18);
    ctx.fillText(value, x, y);
  };
  ctx.font = `900 34px ${font}`;
  const tag = ctx.measureText(data.rarity.label).width + 56;
  box(W - 84 - tag, 84, tag, 62, 31, edge);
  text(data.rarity.label, W - 84 - tag / 2, 127, 34, 900, data.rarity.id === "legendaria" ? "#2a1500" : "#ffffff", "center");

  text(data.name, 80, 1122, 88, 1000, "#17172a", "left", W - 160);
  text(data.form ? `${data.evolution} · ${data.form}` : data.evolution, 80, 1184, 42, 800, "#b35c00");
  const facts = [["Conjunto", data.outfit], ["Colección", data.collection], ["Desde", data.date]].filter((fact): fact is [string, string] => Boolean(fact[1]));
  const column = (W - 160) / Math.max(1, facts.length);
  facts.forEach(([label, value], i) => {
    text(label, 80 + i * column, 1276, 28, 700, "#62677c", "left", column - 20);
    text(value, 80 + i * column, 1322, 36, 900, "#17172a", "left", column - 24);
  });
  return out;
}

export function download(image: HTMLCanvasElement, name: string) {
  image.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, "image/png");
}
