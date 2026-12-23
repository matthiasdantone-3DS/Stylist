import { isNeutral, pairScore, scoreColorSets } from "./color";
import type { Garment, Outfit, Swatch } from "./types";
import { slotOf, typeLabel } from "./types";

export type Proposal = {
  key: string;
  garmentIds: string[];
  explanation: string;
  colors: Swatch[];
  outfit?: Outfit;
};

export type OutfitResult =
  | { kind: "ok"; proposals: Proposal[]; note?: string }
  | { kind: "missing"; message: string; hints: string[] };

const SLOT_HINTS: Record<string, string> = {
  top: "Aggiungi almeno un capo per la parte alta (maglietta, camicia, maglione).",
  bottom: "Aggiungi almeno un capo per la parte bassa (pantaloni o gonna).",
  shoes: "Aggiungi un paio di scarpe per completare l'outfit.",
};

function colorsOf(g: Garment): string[] {
  const all = [...g.mainColors, ...g.accentColors].map((c) => c.hex);
  return all.length ? all : ["#cccccc"];
}

function primaryColor(g: Garment): string {
  return (g.mainColors[0] ?? { hex: "#cccccc" }).hex;
}

function accentOf(g: Garment): Swatch | undefined {
  return g.accentColors[0];
}

const VOWELS = "aeiouàèéìòù";

function article(name: string): string {
  return VOWELS.includes(name[0]) ? "l'" : "il ";
}

function cap(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function describePair(a: Garment, b: Garment): string {
  const ca = primaryColor(a);
  const cb = primaryColor(b);
  const na = isNeutral(ca);
  const nb = isNeutral(cb);
  const nameA = (a.mainColors[0] ?? { name: "colore" }).name;
  const nameB = (b.mainColors[0] ?? { name: "colore" }).name;
  const score = pairScore(ca, cb);
  if (na && nb) return `${cap(article(nameA))}${nameA} e ${article(nameB)}${nameB} sono neutri e stanno bene insieme.`;
  if (na || nb) {
    const neutral = na ? nameA : nameB;
    const other = na ? nameB : nameA;
    return `${cap(article(neutral))}${neutral} è neutro e mette in risalto ${article(other)}${other}: un abbinamento sicuro.`;
  }
  if (score >= 0.85) return `${cap(article(nameA))}${nameA} e ${article(nameB)}${nameB} sono tonalità simili e si armonizzano.`;
  return `${cap(article(nameA))}${nameA} e ${article(nameB)}${nameB} danno un contrasto deciso ma equilibrato.`;
}

function accentSentence(garments: Garment[]): string {
  for (const g of garments) {
    const acc = accentOf(g);
    if (acc && !isNeutral(acc.hex)) return `${cap(article(acc.name))}${acc.name} dà un tocco di colore.`;
  }
  return "";
}

function scoreOutfit(items: Garment[]): number {
  let score = 0.6;
  const pairs: number[] = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      pairs.push(scoreColorSets(colorsOf(items[i]), colorsOf(items[j])));
    }
  }
  if (pairs.length) score = pairs.reduce((a, b) => a + b, 0) / pairs.length;

  // Prefer complete outfits and reward a neutral base.
  score += items.length * 0.02;
  const neutrals = items.filter((g) => isNeutral(primaryColor(g))).length;
  if (neutrals >= 1) score += 0.06;
  const strong = items.filter((g) => !isNeutral(primaryColor(g))).length;
  if (strong >= 3) score -= 0.12;
  return score;
}

function shuffle<T>(list: T[], seed: number): T[] {
  const arr = [...list];
  let s = seed || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function availableGarments(garments: Garment[], now = Date.now()): Garment[] {
  return garments.filter((g) => g.status === "available" && (!g.laundryUntil || g.laundryUntil <= now));
}

export function buildOutfits(
  garments: Garment[],
  savedOutfits: Outfit[],
  seed = Date.now()
): OutfitResult {
  const avail = availableGarments(garments);
  const byId = new Map(garments.map((g) => [g.id, g]));
  const usableSaved = savedOutfits.filter((o) =>
    o.garmentIds.every((id) => {
      const g = byId.get(id);
      return g && g.status === "available";
    })
  );

  const tops = avail.filter((g) => slotOf(g.type) === "top");
  const bottoms = avail.filter((g) => slotOf(g.type) === "bottom");
  const fulls = avail.filter((g) => slotOf(g.type) === "full");
  const shoes = avail.filter((g) => slotOf(g.type) === "shoes");
  const accessories = avail.filter((g) => slotOf(g.type) === "accessory");

  const hints: string[] = [];
  if (!fulls.length) {
    if (!tops.length) hints.push(SLOT_HINTS.top);
    if (!bottoms.length) hints.push(SLOT_HINTS.bottom);
  }
  if (!tops.length && !fulls.length) hints.push(SLOT_HINTS.top);
  if (!bottoms.length && !fulls.length) hints.push(SLOT_HINTS.bottom);

  const laundryOnly = (slot: "top" | "bottom" | "shoes") =>
    garments.filter((g) => slotOf(g.type) === slot && g.status === "laundry");
  const laundryTop = laundryOnly("top");
  const laundryBottom = laundryOnly("bottom");

  if (!tops.length && !bottoms.length && !fulls.length) {
    let message = "Non ci sono abbastanza capi per creare un outfit.";
    if (laundryTop.length && laundryBottom.length) {
      message = "Tutti i capi per la parte alta e per la parte bassa sono in lavaggio.";
    } else if (!garments.length) {
      message = "Il guardaroba è vuoto. Aggiungi i tuoi primi capi.";
    } else if (!tops.length || !bottoms.length) {
      message = "Manca un pezzo per completare l'outfit.";
    }
    return {
      kind: "missing",
      message,
      hints: hints.length ? Array.from(new Set(hints)) : ["Aggiungi qualche capo al guardaroba."],
    };
  }

  if (!tops.length && !fulls.length) {
    return {
      kind: "missing",
      message: "Tutti i capi per la parte alta sono in lavaggio.",
      hints: [SLOT_HINTS.top, ...laundryTop.map((g) => `In lavaggio: ${g.name}.`)],
    };
  }

  const combos: Garment[][] = [];
  for (const top of tops) {
    for (const bottom of bottoms) {
      const base = [top, bottom];
      const shoeOptions = [null, ...shoes];
      for (const shoe of shoeOptions) {
        const withShoes = shoe ? [...base, shoe] : base;
        const accOptions = [null, ...accessories];
        for (const acc of accOptions) {
          combos.push(acc ? [...withShoes, acc] : withShoes);
        }
      }
    }
  }
  for (const dress of fulls) {
    for (const shoe of [null, ...shoes]) {
      const base = shoe ? [dress, shoe] : [dress];
      for (const acc of [null, ...accessories]) {
        combos.push(acc ? [...base, acc] : base);
      }
    }
  }

  const scored = combos
    .map((items) => ({ items, score: scoreOutfit(items) }))
    .sort((a, b) => b.score - a.score)
    .filter((c) => c.score >= 0.45);

  const seedNum = Math.floor(seed / 1000);
  const pool = shuffle(scored, seedNum);

  const chosen: Garment[][] = [];
  const seen = new Set<string>();
  for (const cand of pool) {
    const key = cand.items.map((g) => g.id).sort().join("|");
    if (seen.has(key)) continue;
    // Keep the list varied: do not reuse the same top too often.
    if (chosen.length >= 3 && new Set(chosen.flatMap((c) => c.map((g) => g.id))).size < 3) break;
    seen.add(key);
    chosen.push(cand.items);
    if (chosen.length >= 6) break;
  }

  const proposals: Proposal[] = chosen.map((items, index) => {
    const top = items.find((g) => slotOf(g.type) === "top") ?? items[0];
    const bottom = items.find((g) => slotOf(g.type) === "bottom");
    const base = bottom ? describePair(top, bottom) : `${typeLabel(top.type)}: la base dell'outfit.`;
    const acc = accentSentence(items);
    const colors: Swatch[] = [];
    for (const g of items) colors.push(...g.mainColors.slice(0, 2));
    return {
      key: `${items.map((g) => g.id).sort().join("|")}#${index}`,
      garmentIds: items.map((g) => g.id),
      explanation: [base, acc].filter(Boolean).join(" "),
      colors: colors.slice(0, 4),
    };
  });

  // Saved outfits that are fully available come first.
  const savedProposals: Proposal[] = usableSaved
    .filter((o) => !proposals.some((p) => p.garmentIds.slice().sort().join("|") === o.garmentIds.slice().sort().join("|")))
    .map((o) => ({
      key: `saved-${o.id}`,
      garmentIds: o.garmentIds,
      explanation: o.explanation,
      colors: o.colors,
      outfit: o,
    }));

  const all = [...savedProposals, ...proposals];
  if (!all.length) {
    return {
      kind: "missing",
      message: "Non riesco a creare un abbinamento con questi capi.",
      hints: hints.length ? hints : ["Aggiungi un capo per la parte alta e uno per la parte bassa."],
    };
  }
  const note =
    all.length < 3
      ? `Con i capi disponibili ci sono ${all.length} ${all.length === 1 ? "abbinamento" : "abbinamenti"}. Aggiungi altri capi per avere almeno 3 proposte.`
      : undefined;
  return { kind: "ok", proposals: all, note };
}

export function missingItems(garments: Garment[]): string[] {
  const avail = availableGarments(garments);
  const out: string[] = [];
  const hasTop = avail.some((g) => slotOf(g.type) === "top");
  const hasBottom = avail.some((g) => slotOf(g.type) === "bottom");
  const hasFull = avail.some((g) => slotOf(g.type) === "full");
  if (!hasTop && !hasFull) out.push(SLOT_HINTS.top);
  if (!hasBottom && !hasFull) out.push(SLOT_HINTS.bottom);
  return out;
}
