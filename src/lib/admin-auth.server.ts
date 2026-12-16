import { getD1, getRuntimeEnvVar } from "@/lib/cloudflare.server";

const SESSION_TTL_SECONDS = 12 * 60 * 60;
const PBKDF2_ITERATIONS = 100_000;

let fallbackSessionSecret: Uint8Array | undefined;

function getSessionSecretBytes(): Uint8Array {
  const configured = getRuntimeEnvVar("ADMIN_SESSION_SECRET");
  if (configured && configured.length >= 16) {
    return new TextEncoder().encode(configured);
  }
  if (!fallbackSessionSecret) {
    fallbackSessionSecret = crypto.getRandomValues(new Uint8Array(32));
  }
  return fallbackSessionSecret;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

async function derivePbkdf2(password: string, salt: Uint8Array): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashAdminPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const derived = await derivePbkdf2(password, salt);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toBase64Url(salt)}$${toBase64Url(derived)}`;
}

export async function verifyAdminPasswordHash(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations !== PBKDF2_ITERATIONS) return false;
  const salt = fromBase64Url(parts[2]!);
  const expected = fromBase64Url(parts[3]!);
  const actual = await derivePbkdf2(password, salt);
  return timingSafeEqual(actual, expected);
}

async function signHmac(message: string): Promise<string> {
  const secret = getSessionSecretBytes();
  const key = await crypto.subtle.importKey(
    "raw",
    secret as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return toBase64Url(new Uint8Array(signature));
}

export interface AdminSessionPayload {
  email: string;
  role: "admin";
  exp: number;
}

export async function createAdminToken(email: string): Promise<string> {
  const payload: AdminSessionPayload = {
    email: email.trim().toLowerCase(),
    role: "admin",
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encodedPayload = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await signHmac(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

export async function verifyAdminToken(
  token: string | null | undefined,
): Promise<AdminSessionPayload | null> {
  if (!token) return null;
  const [encodedPayload, signature] = token.split(".");
  if (!encodedPayload || !signature) return null;
  const expectedSig = await signHmac(encodedPayload);
  const a = new TextEncoder().encode(signature);
  const b = new TextEncoder().encode(expectedSig);
  if (!timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(
      new TextDecoder().decode(fromBase64Url(encodedPayload)),
    ) as Partial<AdminSessionPayload>;
    if (
      typeof parsed.email !== "string" ||
      parsed.role !== "admin" ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    if (!isEmailAllowed(parsed.email)) return null;
    return parsed as AdminSessionPayload;
  } catch {
    return null;
  }
}

export function getAllowedAdminEmails(): string[] {
  return (getRuntimeEnvVar("ADMIN_EMAILS") ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailAllowed(email: string): boolean {
  const allowed = getAllowedAdminEmails();
  if (allowed.length === 0) return true;
  return allowed.includes(email.trim().toLowerCase());
}

export interface AdminSetupStatus {
  mode: "env" | "claimed" | "unclaimed";
  allowedEmailHint: string | null;
}

export async function getAdminSetupStatus(): Promise<AdminSetupStatus> {
  const envPassword = getRuntimeEnvVar("ADMIN_PASSWORD")?.trim();
  const allowed = getAllowedAdminEmails();
  const hint = allowed[0] ?? null;

  if (envPassword) {
    return { mode: "env", allowedEmailHint: hint };
  }

  const db = await getD1();
  const existing = await db
    .prepare("SELECT email FROM admin_credentials WHERE id = 1")
    .first<{ email: string }>();

  if (existing) {
    return { mode: "claimed", allowedEmailHint: hint ?? existing.email };
  }

  return { mode: "unclaimed", allowedEmailHint: hint };
}

export async function claimInitialAdminCredentials(
  emailInput: string,
  passwordInput: string,
): Promise<string> {
  const email = emailInput.trim().toLowerCase();
  const password = passwordInput;
  if (!email || !email.includes("@")) {
    throw new Error("Enter a valid administrator email address.");
  }
  if (password.length < 8) {
    throw new Error("Administrator password must be at least 8 characters.");
  }
  if (!isEmailAllowed(email)) {
    throw new Error("This email is not authorized for administrator setup.");
  }

  const envPassword = getRuntimeEnvVar("ADMIN_PASSWORD")?.trim();
  if (envPassword) {
    throw new Error("Administrator login is configured by environment variables.");
  }

  const db = await getD1();
  const passwordHash = await hashAdminPassword(password);
  const result = await db
    .prepare("INSERT OR IGNORE INTO admin_credentials (id, email, password_hash) VALUES (1, ?, ?)")
    .bind(email, passwordHash)
    .run();

  if (!result.meta.changes || result.meta.changes === 0) {
    throw new Error("Administrator access has already been claimed. Please sign in.");
  }

  return createAdminToken(email);
}

export async function verifyAdminLogin(emailInput: string, passwordInput: string): Promise<string> {
  const email = emailInput.trim().toLowerCase();
  const password = passwordInput;
  if (!email || !password) {
    throw new Error("Email and password are required.");
  }
  if (!isEmailAllowed(email)) {
    throw new Error("This account is not authorized for admin access.");
  }

  const envPassword = getRuntimeEnvVar("ADMIN_PASSWORD")?.trim();
  if (envPassword) {
    const encoder = new TextEncoder();
    const [aDigest, bDigest] = await Promise.all([
      crypto.subtle.digest("SHA-256", encoder.encode(password)),
      crypto.subtle.digest("SHA-256", encoder.encode(envPassword)),
    ]);
    if (!timingSafeEqual(new Uint8Array(aDigest), new Uint8Array(bDigest))) {
      throw new Error("Invalid administrator email or password.");
    }
    return createAdminToken(email);
  }

  const db = await getD1();
  const stored = await db
    .prepare("SELECT email, password_hash FROM admin_credentials WHERE id = 1")
    .first<{ email: string; password_hash: string }>();

  if (!stored) {
    throw new Error("No administrator credentials configured yet. Complete setup below.");
  }

  if (stored.email.toLowerCase() !== email) {
    throw new Error("Invalid administrator email or password.");
  }

  const valid = await verifyAdminPasswordHash(password, stored.password_hash);
  if (!valid) {
    throw new Error("Invalid administrator email or password.");
  }

  return createAdminToken(email);
}

export async function updateClaimedAdminPassword(
  emailInput: string,
  currentPassword: string,
  newPassword: string,
): Promise<string> {
  const envPassword = getRuntimeEnvVar("ADMIN_PASSWORD")?.trim();
  if (envPassword) {
    throw new Error(
      "Password is managed by the server ADMIN_PASSWORD environment variable and cannot be changed here.",
    );
  }
  if (newPassword.length < 8) {
    throw new Error("New administrator password must be at least 8 characters.");
  }

  const email = emailInput.trim().toLowerCase();
  const db = await getD1();
  const stored = await db
    .prepare("SELECT email, password_hash FROM admin_credentials WHERE id = 1")
    .first<{ email: string; password_hash: string }>();
  if (!stored || stored.email.toLowerCase() !== email) {
    throw new Error("Administrator credentials were not found.");
  }

  const valid = await verifyAdminPasswordHash(currentPassword, stored.password_hash);
  if (!valid) {
    throw new Error("Current administrator password is incorrect.");
  }

  const nextHash = await hashAdminPassword(newPassword);
  await db
    .prepare(
      "UPDATE admin_credentials SET password_hash = ?, updated_at = datetime('now') WHERE id = 1",
    )
    .bind(nextHash)
    .run();

  return createAdminToken(email);
}

export function extractBearerToken(authorizationHeader: string | null | undefined): string | null {
  if (!authorizationHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authorizationHeader.trim());
  return match?.[1]?.trim() ?? null;
}
