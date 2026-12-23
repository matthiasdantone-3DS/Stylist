/**
 * Controllo e pulizia di tutto quello che arriva dall'utente.
 * I testi sono già mostrati da React (che li sfugge), ma li limitiamo lo stesso
 * per evitare caratteri di controllo, testi enormi e link strani.
 */

export const LIMITS = {
  name: 60,
  note: 280,
  comment: 300,
  idea: 400,
  email: 120,
  url: 500,
  passwordMin: 8,
  passwordMax: 200,
};

export const MAX_IMAGE_BYTES = 12 * 1024 * 1024; // 12 MB
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif", "image/heic"];

/** Toglie caratteri di controllo e bidirezionali, comprime gli spazi, taglia la lunghezza. */
export function cleanText(input: unknown, max: number): string {
  if (typeof input !== "string") return "";
  const stripped = input
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return stripped.slice(0, max);
}

export function normalizeEmail(input: unknown): string {
  return cleanText(input, LIMITS.email).toLowerCase();
}

export function isEmail(input: unknown): boolean {
  const email = normalizeEmail(input);
  if (!email || email.length > LIMITS.email) return false;
  return /^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/i.test(email);
}

/** Solo colori esadecimali tipo #a1b2c3. */
export function isHexColor(input: unknown): boolean {
  return typeof input === "string" && /^#[0-9a-f]{6}$/i.test(input.trim());
}

export function sanitizeHex(input: unknown, fallback = "#cccccc"): string {
  return isHexColor(input) ? String(input).trim().toLowerCase() : fallback;
}

/** Solo link http/https pubblici: niente javascript:, niente file:, niente utente:password. */
export function isSafeUrl(input: unknown): boolean {
  if (typeof input !== "string") return false;
  const raw = input.trim();
  if (!raw || raw.length > LIMITS.url) return false;
  if (/\s/.test(raw)) return false;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  if (url.username || url.password) return false;
  if (!url.hostname.includes(".")) return false;
  return true;
}

/** Accetta solo immagini, con un limite di dimensione. */
export function checkImageFile(file: { type?: string; size?: number } | null | undefined): {
  ok: boolean;
  reason?: "type" | "size" | "missing";
} {
  if (!file) return { ok: false, reason: "missing" };
  const type = (file.type ?? "").toLowerCase();
  if (!type.startsWith("image/") || !ALLOWED_IMAGE_TYPES.includes(type)) return { ok: false, reason: "type" };
  if (typeof file.size !== "number" || file.size <= 0) return { ok: false, reason: "type" };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, reason: "size" };
  return { ok: true };
}

/** Le immagini salvate devono essere data URL di immagini. */
export function isImageDataUrl(input: unknown): boolean {
  return typeof input === "string" && /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[a-z0-9+/=]+$/i.test(input);
}

/** Ritorna un messaggio generico se la password non va bene, altrimenti null. */
export function passwordProblem(password: unknown): string | null {
  if (typeof password !== "string") return "Scrivi una password.";
  if (password.length < LIMITS.passwordMin) return `La password deve avere almeno ${LIMITS.passwordMin} caratteri.`;
  if (password.length > LIMITS.passwordMax) return "La password è troppo lunga.";
  if (/^(.)\1+$/.test(password)) return "Scegli una password meno semplice.";
  if (/^(12345678|password|qwertyui|stilista)$/i.test(password)) return "Scegli una password meno semplice.";
  return null;
}

/** Messaggi di errore generici: niente dettagli interni. */
export function genericError(): string {
  return "Qualcosa non ha funzionato. Riprova.";
}
