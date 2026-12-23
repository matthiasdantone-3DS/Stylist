/**
 * Profumo per occasione.
 * Regole semplici e trasparenti: ogni occasione ha una famiglia olfattiva consigliata,
 * con note e intensità. Se ci sono capi, aggiungiamo un legame con i loro colori.
 */
import { hexToRgb, rgbToHsl } from "./color";
import type { Swatch } from "./types";

export type OccasionId = "scuola" | "lavoro" | "sera" | "sport" | "appuntamento" | "mare";

export type Occasion = {
  id: OccasionId;
  label: string;
  emoji: string;
};

export const OCCASIONS: Occasion[] = [
  { id: "scuola", label: "Scuola", emoji: "🎒" },
  { id: "lavoro", label: "Lavoro", emoji: "💼" },
  { id: "sera", label: "Sera", emoji: "🌙" },
  { id: "sport", label: "Sport", emoji: "🏃" },
  { id: "appuntamento", label: "Appuntamento", emoji: "💌" },
  { id: "mare", label: "Mare", emoji: "🌊" },
];

export type PerfumeIdea = {
  occasion: Occasion;
  family: string;
  headline: string;
  notes: string[];
  intensity: "leggero" | "medio" | "intenso";
  reason: string;
  tip: string;
  colorLink?: string;
};

type Rule = {
  family: string;
  headline: string;
  notes: string[];
  intensity: PerfumeIdea["intensity"];
  reason: string;
  tip: string;
};

const RULES: Record<OccasionId, Rule> = {
  scuola: {
    family: "Agrumato leggero",
    headline: "Fresco e discreto: non disturba in classe",
    notes: ["limone", "bergamotto", "tè verde", "muschio bianco"],
    intensity: "leggero",
    reason: "In aula lo spazio è piccolo e si sta vicini: meglio poche spruzzi e note fresche.",
    tip: "Due spruzzi sul collo, non sui vestiti. Il profumo deve sentirlo chi ti sta vicino, non tutto il corridoio.",
  },
  lavoro: {
    family: "Floreale pulito o legnoso chiaro",
    headline: "Ordinato e riconoscibile, senza essere invadente",
    notes: ["iris", "neroli", "legno di cedro", "ambra bianca"],
    intensity: "medio",
    reason: "Al lavoro serve una scia media: si sente quando ti avvicini e resta discreta in riunione.",
    tip: "Metti il profumo dopo la crema idratante: la pelle idratata lo tiene più a lungo.",
  },
  sera: {
    family: "Ambrato o gourmand",
    headline: "Caldo e persistente per la sera",
    notes: ["ambra", "vaniglia", "incenso", "cuoio"],
    intensity: "intenso",
    reason: "La sera le note calde durano di più e si sentono meglio con l'aria fresca.",
    tip: "Un solo spruzzo in più rispetto al giorno. Meglio su polsi e dietro le orecchie.",
  },
  sport: {
    family: "Aromatico fresco",
    headline: "Pulito e leggero: regge il sudore senza coprirlo",
    notes: ["menta", "lavanda", "sale marino", "muschio"],
    intensity: "leggero",
    reason: "Durante lo sport il profumo si scalda e diventa più forte: serve una formula leggera.",
    tip: "Meglio una body mist o un doposport. Applica su pelle asciutta, dopo la doccia.",
  },
  appuntamento: {
    family: "Floreale caldo o vaniglia",
    headline: "Una scia che si sente da vicino",
    notes: ["rosa", "peonia", "vaniglia", "muschio"],
    intensity: "medio",
    reason: "Per un incontro ravvicinato conta la scia sulla pelle, non la quantità.",
    tip: "Provalo prima al polso e aspetta venti minuti: il profumo cambia sulla pelle.",
  },
  mare: {
    family: "Acquatico salino",
    headline: "Fresco, salino, da giornata al sole",
    notes: ["sale", "agrumi", "fico", "legni chiari"],
    intensity: "leggero",
    reason: "Con il caldo le note pesanti diventano stucchevoli: meglio note fresche e salate.",
    tip: "Con il sole evita le note agrumate sulle zone esposte: possono macchiare la pelle.",
  },
};

const EMAIL_TIP = "Se hai la pelle sensibile, prova sempre su un polso per un giorno prima.";

function dominantHue(colors: Swatch[]): number | null {
  for (const c of colors) {
    const hsl = rgbToHsl(hexToRgb(c.hex));
    if (hsl.s > 0.18 && hsl.l > 0.12 && hsl.l < 0.9) return hsl.h;
  }
  return null;
}

function colorSentence(hue: number): string {
  if (hue >= 15 && hue < 70) return "I tuoi colori caldi (beige, senape, mattone) si sposano con note calde e speziate.";
  if (hue >= 70 && hue < 170) return "I tuoi colori verdi si sposano con note aromatiche ed erbacee.";
  if (hue >= 170 && hue < 260) return "I tuoi colori blu si sposano con note fresche e acquatiche.";
  if (hue >= 260 && hue < 330) return "I tuoi colori viola e rosa si sposano con note floreali.";
  return "I tuoi colori decisi si sposano con note morbide, così non si sovrappongono.";
}

export function suggestPerfume(occasionId: OccasionId, colors: Swatch[] = []): PerfumeIdea {
  const occasion = OCCASIONS.find((o) => o.id === occasionId) ?? OCCASIONS[0];
  const rule = RULES[occasion.id];
  const hue = dominantHue(colors);
  return {
    occasion,
    family: rule.family,
    headline: rule.headline,
    notes: rule.notes,
    intensity: rule.intensity,
    reason: rule.reason,
    tip: `${rule.tip} ${EMAIL_TIP}`,
    colorLink: hue === null ? undefined : colorSentence(hue),
  };
}
