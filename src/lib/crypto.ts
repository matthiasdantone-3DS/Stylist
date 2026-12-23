/**
 * Password e sessioni.
 *
 * Le password non si salvano mai in chiaro: si salvano solo come hash lento e salato.
 * Nel browser l'algoritmo lento disponibile senza librerie esterne è PBKDF2-HMAC-SHA-256.
 * bcrypt e Argon2id non sono disponibili nel browser senza una libreria aggiuntiva; PBKDF2
 * con 210.000 giri e salt casuale da 16 byte è la scelta più sicura che possiamo fare qui.
 */

const PBKDF2_ITERATIONS = 210_000;
const SALT_BYTES = 16;
const KEY_BITS = 256;
const PREFIX = "pbkdf2-sha256";

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.length % 2 ? `0${hex}` : hex;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  return out;
}

export function randomBytes(n: number): Uint8Array {
  const bytes = new Uint8Array(n);
  crypto.getRandomValues(bytes);
  return bytes;
}

/** Token di sessione casuale (256 bit). */
export function randomToken(): string {
  return toHex(randomBytes(32));
}

/** Confronto a tempo costante: non rivela quanti caratteri sono giusti. */
export function safeEqual(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password.normalize("NFKC")),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    KEY_BITS
  );
  return new Uint8Array(bits);
}

/** Hash lento e salato: ogni utente ha un salt diverso. */
export async function hashPassword(password: string, iterations = PBKDF2_ITERATIONS): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const bits = await derive(password, salt, iterations);
  return `${PREFIX}$${iterations}$${toHex(salt)}$${toHex(bits)}`;
}

/** Vecchio formato (SHA-256 con salt fisso). Serve solo per aggiornare gli account esistenti. */
export function isLegacyHash(stored: string): boolean {
  return !stored.startsWith(`${PREFIX}$`);
}

async function legacyHash(password: string): Promise<string> {
  const data = new TextEncoder().encode(`stilista::${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return toHex(new Uint8Array(digest));
}

export type VerifyResult = { ok: boolean; needsUpgrade: boolean };

/** Controlla la password confrontando l'hash, mai il testo. */
export async function verifyPassword(password: string, stored: string): Promise<VerifyResult> {
  if (!stored) return { ok: false, needsUpgrade: false };
  if (isLegacyHash(stored)) {
    const ok = safeEqual(await legacyHash(password), stored);
    return { ok, needsUpgrade: ok };
  }
  const [prefix, iterText, saltHex, hashHex] = stored.split("$");
  if (prefix !== PREFIX || !saltHex || !hashHex) return { ok: false, needsUpgrade: false };
  const iterations = Math.min(1_000_000, Math.max(10_000, Number(iterText) || PBKDF2_ITERATIONS));
  const bits = await derive(password, fromHex(saltHex), iterations);
  return { ok: safeEqual(toHex(bits), hashHex), needsUpgrade: false };
}

/** Hash finto, per non rivelare se un'email esiste dai tempi di risposta. */
export const DUMMY_HASH = `${PREFIX}$210000$00000000000000000000000000000000$${"0".repeat(64)}`;
