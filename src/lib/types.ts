export type GarmentType =
  | "maglietta"
  | "camicia"
  | "maglione"
  | "giacca"
  | "pantaloni"
  | "gonna"
  | "vestito"
  | "scarpe"
  | "borsa"
  | "accessorio";

export type Slot = "top" | "bottom" | "full" | "shoes" | "accessory";

export const GARMENT_TYPES: { id: GarmentType; label: string; slot: Slot }[] = [
  { id: "maglietta", label: "Maglietta", slot: "top" },
  { id: "camicia", label: "Camicia", slot: "top" },
  { id: "maglione", label: "Maglione", slot: "top" },
  { id: "giacca", label: "Giacca", slot: "top" },
  { id: "pantaloni", label: "Pantaloni", slot: "bottom" },
  { id: "gonna", label: "Gonna", slot: "bottom" },
  { id: "vestito", label: "Vestito", slot: "full" },
  { id: "scarpe", label: "Scarpe", slot: "shoes" },
  { id: "borsa", label: "Borsa", slot: "accessory" },
  { id: "accessorio", label: "Accessorio", slot: "accessory" },
];

export function typeLabel(t: GarmentType): string {
  return GARMENT_TYPES.find((x) => x.id === t)?.label ?? "Capo";
}

export function slotOf(t: GarmentType): Slot {
  return GARMENT_TYPES.find((x) => x.id === t)?.slot ?? "top";
}

export type Swatch = { hex: string; name: string; share?: number };

export type Style = "casual" | "elegante" | "sportivo";
export type Pattern = "tinta unita" | "righe" | "quadri" | "stampa";

export type Garment = {
  id: string;
  userId: string;
  name: string;
  type: GarmentType;
  image: string; // data URL
  mainColors: Swatch[];
  accentColors: Swatch[];
  note: string;
  createdAt: number;
  status: "available" | "laundry";
  laundryUntil?: number;
  laundryWeeks?: number;
  typeChecked: boolean;
  /** Mancano nei capi salvati prima del voto in stelle. */
  styles?: Style[];
  pattern?: Pattern;
};

export type Outfit = {
  id: string;
  userId: string;
  garmentIds: string[];
  explanation: string;
  colors: Swatch[];
  savedAt: number;
};

export type Comment = { id: string; author: string; text: string; createdAt: number };

export type Post = {
  id: string;
  userId: string;
  author: string;
  kind: "outfit" | "idea";
  garmentIds: string[];
  text: string;
  colors: Swatch[];
  createdAt: number;
  visibility: "friends" | "onlyme";
  likes: string[];
  comments: Comment[];
  sourceKey: string;
};

export type User = {
  id: string;
  email: string;
  name: string;
  /** Solo hash lento e salato. Mai la password in chiaro. */
  passwordHash: string;
  createdAt: number;
  failedLogins?: number;
  lockedUntil?: number;
  lastLoginAt?: number;
};

/** Sessione con scadenza e token casuale. */
export type Session = {
  userId: string;
  token: string;
  createdAt: number;
  expiresAt: number;
};

export type AppState = {
  users: User[];
  session: Session | null;
  garments: Garment[];
  outfits: Outfit[];
  posts: Post[];
};

export const emptyState: AppState = {
  users: [],
  session: null,
  garments: [],
  outfits: [],
  posts: [],
};
