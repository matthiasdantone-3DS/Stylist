import { colorName } from "./color";
import type { Garment, Pattern, Style } from "./types";

/** Punti e soglie del voto: si correggono qui. */
export const PUNTI = {
  colori: { pieni: 45, meta: 23 },
  stile: { pieni: 35, meta: 18 },
  fantasie: { pieni: 20, meta: 10 },
};

const FASCE = [
  { stelle: 5, da: 85, messaggio: "Questa combinazione funziona particolarmente bene" },
  { stelle: 4, da: 70, messaggio: "Funziona bene" },
  { stelle: 3, da: 55, messaggio: "Funziona, con un accostamento più audace" },
];

/** Ordine circolare: due famiglie accanto sono vicine, le altre in contrasto. */
const RUOTA = ["rosso", "arancione", "giallo", "verde", "azzurro", "viola", "rosa"];

/** Nomi di color.ts che appartengono a una famiglia di colore. Tutti gli altri sono neutri. */
const FAMIGLIE: Record<string, string> = {
  rosso: "rosso",
  "rosso chiaro": "rosso",
  bordeaux: "rosso",
  arancione: "arancione",
  giallo: "giallo",
  senape: "giallo",
  verde: "verde",
  "verde militare": "verde",
  "verde salvia": "verde",
  "verde menta": "verde",
  "verde bosco": "verde",
  turchese: "azzurro",
  blu: "azzurro",
  azzurro: "azzurro",
  "azzurro chiaro": "azzurro",
  viola: "viola",
  lilla: "viola",
  rosa: "rosa",
  fucsia: "rosa",
};

const ARTICOLO: Record<string, string> = {
  rosso: "il rosso",
  arancione: "l'arancione",
  giallo: "il giallo",
  verde: "il verde",
  azzurro: "l'azzurro",
  viola: "il viola",
  rosa: "il rosa",
};

export type Voto = {
  colori: number;
  stile: number;
  fantasie: number;
  totale: number;
  /** 0 se il totale è sotto le 3 stelle. */
  stelle: number;
  messaggio: string;
  spiegazione: string;
  insolito: boolean;
  /** Vero se manca lo stile o la fantasia di qualche capo. */
  provvisorio: boolean;
};

const unici = <T>(list: T[]): T[] => [...new Set(list)];
const maiuscola = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Colore principale e secondario del capo: "neutro" o una famiglia. */
function famiglie(g: Garment): string[] {
  return unici([...g.mainColors, ...g.accentColors].slice(0, 2).map((c) => FAMIGLIE[colorName(c.hex)] ?? "neutro"));
}

function vicini(a: string, b: string): boolean {
  const d = Math.abs(RUOTA.indexOf(a) - RUOTA.indexOf(b));
  return Math.min(d, RUOTA.length - d) <= 1;
}

function conFantasia(g: Garment): boolean {
  return !!g.pattern && g.pattern !== "tinta unita";
}

function stiliDi(g: Garment): Style[] {
  return g.styles ?? [];
}

function coloriInComune(a: Garment, b: Garment): boolean {
  const nomi = (g: Garment) => [...g.mainColors, ...g.accentColors].slice(0, 2).map((c) => {
    const nome = colorName(c.hex);
    return FAMIGLIE[nome] ?? nome;
  });
  return nomi(a).some((n) => nomi(b).includes(n));
}

/** Restituisce null se una regola esclude l'outfit. */
export function valuta(capi: Garment[]): Voto | null {
  const tutte = capi.flatMap(famiglie);
  const vivi = unici(tutte.filter((f) => f !== "neutro"));
  const contrasti = vivi.flatMap((a, i) => vivi.slice(i + 1).filter((b) => !vicini(a, b)).map((b) => [a, b]));
  if (contrasti.length > 1) return null;
  const colori = contrasti.length ? PUNTI.colori.meta : PUNTI.colori.pieni;

  const conStile = capi.filter((g) => stiliDi(g).length > 0);
  const stileCompleto = conStile.length === capi.length;
  const comuni = conStile.length
    ? stiliDi(conStile[0]).filter((s) => conStile.every((g) => stiliDi(g).includes(s)))
    : [];
  const solo = (s: Style) => conStile.some((g) => stiliDi(g).length === 1 && stiliDi(g)[0] === s);
  if (!comuni.length && solo("elegante") && solo("sportivo")) return null;
  // Se manca lo stile di un capo non si danno i punti pieni.
  const stile = stileCompleto && comuni.length ? PUNTI.stile.pieni : PUNTI.stile.meta;

  const fantasiosi = capi.filter(conFantasia);
  if (fantasiosi.length > 2) return null;
  if (fantasiosi.length === 2 && !coloriInComune(fantasiosi[0], fantasiosi[1])) return null;
  const fantasie = fantasiosi.length === 2 ? PUNTI.fantasie.meta : PUNTI.fantasie.pieni;

  const totale = colori + stile + fantasie;
  const fascia = FASCE.find((f) => totale >= f.da);
  const stiliMisti = conStile.length > 1 && !comuni.length;

  return {
    colori,
    stile,
    fantasie,
    totale,
    stelle: fascia?.stelle ?? 0,
    messaggio: fascia?.messaggio ?? "Con le regole attuali non arriva a 3 stelle",
    spiegazione: [
      spiegaColori(vivi, contrasti, tutte.includes("neutro")),
      stiliMisti
        ? `Lo stile mescola ${unici(conStile.flatMap(stiliDi)).join(" e ")}.`
        : stileCompleto && comuni.length
          ? `Tutti i capi hanno lo stesso stile: ${comuni[0]}.`
          : "",
      fantasiosi.length === 1 ? "Una sola fantasia, il resto in tinta unita." : "",
      fantasiosi.length === 2 ? "Le due fantasie hanno un colore in comune." : "",
    ]
      .filter(Boolean)
      .join(" "),
    insolito: contrasti.length > 0 || stiliMisti,
    provvisorio: !stileCompleto || capi.some((g) => !g.pattern),
  };
}

function spiegaColori(vivi: string[], contrasti: string[][], neutri: boolean): string {
  if (!vivi.length) return "I colori sono tutti neutri e stanno bene insieme.";
  if (contrasti.length) {
    const [a, b] = contrasti[0];
    return `${maiuscola(ARTICOLO[a])} e ${ARTICOLO[b]} creano un solo contrasto deciso.`;
  }
  if (vivi.length > 1) return `${maiuscola(vivi.slice(0, -1).join(", "))} e ${vivi[vivi.length - 1]} sono toni vicini.`;
  return neutri
    ? `${maiuscola(ARTICOLO[vivi[0]])} è l'unico colore e risalta sui neutri.`
    : `Tutto gioca su un solo colore: ${ARTICOLO[vivi[0]]}.`;
}

export const STYLES: Style[] = ["casual", "elegante", "sportivo"];
export const PATTERNS: Pattern[] = ["tinta unita", "righe", "quadri", "stampa"];
