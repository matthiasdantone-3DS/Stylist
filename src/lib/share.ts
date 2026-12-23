import { loadImage } from "./analyze";
import type { Garment, Swatch } from "./types";
import { typeLabel } from "./types";

export type ShareCard = {
  title: string;
  description: string;
  colors: Swatch[];
  garments: Garment[];
};

const W = 1080;
const H = 1350;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function renderShareImage(card: ShareCard): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f7f4ef";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#2f3542";
  ctx.font = "600 44px system-ui, sans-serif";
  ctx.fillText("Stilista", 64, 96);

  ctx.font = "700 64px system-ui, sans-serif";
  const titleLines = wrapText(ctx, card.title, W - 128).slice(0, 2);
  titleLines.forEach((l, i) => ctx.fillText(l, 64, 190 + i * 74));

  const top = 240 + titleLines.length * 74;
  const items = card.garments.slice(0, 4);
  const cols = items.length <= 1 ? 1 : 2;
  const gap = 28;
  const areaW = W - 128;
  const cellW = (areaW - gap * (cols - 1)) / cols;
  const rows = Math.ceil(items.length / cols);
  const cellH = Math.min(420, (760 - gap * (rows - 1)) / Math.max(1, rows));

  for (let i = 0; i < items.length; i++) {
    const g = items[i];
    const cx = 64 + (i % cols) * (cellW + gap);
    const cy = top + Math.floor(i / cols) * (cellH + gap);
    ctx.save();
    roundRect(ctx, cx, cy, cellW, cellH, 24);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.clip();
    try {
      const img = await loadImage(g.image);
      const scale = Math.max(cellW / img.naturalWidth, cellH / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, cx + (cellW - dw) / 2, cy + (cellH - dh) / 2, dw, dh);
    } catch {
      /* image missing */
    }
    ctx.restore();
    ctx.save();
    roundRect(ctx, cx, cy + cellH - 56, cellW, 56, 0);
    ctx.fillStyle = "rgba(20,20,20,0.55)";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "500 24px system-ui, sans-serif";
    ctx.fillText(typeLabel(g.type), cx + 18, cy + cellH - 20);
    ctx.restore();
  }

  let y = top + rows * (cellH + gap) + 20;
  if (y > 980) y = 980;

  // color swatches
  ctx.font = "600 28px system-ui, sans-serif";
  ctx.fillStyle = "#2f3542";
  ctx.fillText("Colori", 64, y);
  y += 26;
  let x = 64;
  for (const c of card.colors.slice(0, 5)) {
    ctx.save();
    roundRect(ctx, x, y, 84, 84, 18);
    ctx.fillStyle = c.hex;
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    y = y; // keep row
    x += 100;
  }
  y += 112;

  ctx.font = "400 32px system-ui, sans-serif";
  ctx.fillStyle = "#3d4350";
  const lines = wrapText(ctx, card.description, W - 128).slice(0, 4);
  lines.forEach((l, i) => ctx.fillText(l, 64, y + i * 44));

  ctx.fillStyle = "#8a8f99";
  ctx.font = "400 26px system-ui, sans-serif";
  ctx.fillText("Creato con Stilista", 64, H - 56);

  return canvas.toDataURL("image/png");
}

export async function shareImage(dataUrl: string, fileName: string, title: string): Promise<"shared" | "downloaded"> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const file = new File([blob], fileName, { type: "image/png" });
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData & { files?: File[] }) => boolean;
    share?: (data: ShareData & { files?: File[] }) => Promise<void>;
  };
  if (nav.share && nav.canShare && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], title, text: title });
      return "shared";
    } catch (err) {
      if ((err as DOMException)?.name === "AbortError") return "shared";
    }
  }
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = fileName;
  a.click();
  return "downloaded";
}
