import type { Garment, Outfit, Swatch } from "./types";
import { slotOf } from "./types";
import { valuta, type Voto } from "./voto";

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

type Candidate = { items: Garment[]; voto: Voto };

/** Le migliori combinazioni, senza ripetere la stessa base. L'ultimo posto va a un abbinamento insolito, se c'è. */
function choose(pool: Candidate[], max = 6): Candidate[] {
  const base = (c: Candidate) =>
    c.items
      .filter((g) => slotOf(g.type) !== "shoes" && slotOf(g.type) !== "accessory")
      .map((g) => g.id)
      .join("|");
  const seen = new Set<string>();
  const different = pool.filter((c) => !seen.has(base(c)) && seen.add(base(c)));
  const chosen = different.slice(0, max);
  const unusual = pool.find((c) => c.voto.insolito);
  if (unusual && !chosen.some((c) => c.voto.insolito)) {
    const same = chosen.findIndex((c) => base(c) === base(unusual));
    if (same >= 0) chosen.splice(same, 1);
    else if (chosen.length === max) chosen.pop();
    chosen.push(unusual);
  }
  return chosen;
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

  // Un outfit è completo con le scarpe: si lasciano fuori solo se non ce ne sono di disponibili.
  const shoeOptions: (Garment | null)[] = shoes.length ? shoes : [null];
  const combos: Garment[][] = [];
  for (const top of tops) {
    for (const bottom of bottoms) {
      const base = [top, bottom];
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
    for (const shoe of shoeOptions) {
      const base = shoe ? [dress, shoe] : [dress];
      for (const acc of [null, ...accessories]) {
        combos.push(acc ? [...base, acc] : base);
      }
    }
  }

  const seedNum = Math.floor(seed / 1000);
  // Prima si mescola, poi si ordina: a parità di stelle "Mostra altri" cambia le proposte.
  const pool = shuffle(combos, seedNum)
    .map((items) => ({ items, voto: valuta(items) }))
    .filter((c): c is Candidate => !!c.voto && c.voto.stelle > 0)
    .sort((a, b) => b.voto.stelle - a.voto.stelle);

  const chosen = choose(pool);

  const proposals: Proposal[] = chosen.map(({ items, voto }, index) => {
    const colors: Swatch[] = [];
    for (const g of items) colors.push(...g.mainColors.slice(0, 2));
    return {
      key: `${items.map((g) => g.id).sort().join("|")}#${index}`,
      garmentIds: items.map((g) => g.id),
      explanation: voto.spiegazione,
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
      message: "Nessuna combinazione arriva a 3 stelle con questi capi.",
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
