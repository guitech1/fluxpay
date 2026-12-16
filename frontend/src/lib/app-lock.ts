/**
 * Bloqueio do app (estilo banco) para PWA / site instalado no celular.
 * É uma trava de tela no dispositivo; a sessão Supabase continua até logout.
 */

const UNLOCK_KEY = "fluxpay_app_unlocked";
const ENABLED_KEY = "fluxpay_app_lock_enabled";
const CRED_KEY = "fluxpay_webauthn_cred";
const USER_KEY = "fluxpay_webauthn_user";

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const mq = window.matchMedia("(display-mode: standalone)").matches;
  const ios = Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return mq || ios;
}

export function isAppLockEnabled(): boolean {
  if (typeof window === "undefined") return false;
  const stored = localStorage.getItem(ENABLED_KEY);
  if (stored === "0") return false;
  if (stored === "1") return true;
  // padrão: ligado quando instalado como app
  return isStandalonePwa();
}

export function setAppLockEnabled(on: boolean): void {
  localStorage.setItem(ENABLED_KEY, on ? "1" : "0");
  if (!on) sessionStorage.removeItem(UNLOCK_KEY);
}

export function isAppUnlocked(): boolean {
  if (typeof window === "undefined") return true;
  return sessionStorage.getItem(UNLOCK_KEY) === "1";
}

export function markAppUnlocked(): void {
  sessionStorage.setItem(UNLOCK_KEY, "1");
}

export function markAppLocked(): void {
  sessionStorage.removeItem(UNLOCK_KEY);
}

export function hasBiometricCredential(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(localStorage.getItem(CRED_KEY));
}

function b64url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]!);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): ArrayBuffer {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const b64 = (s + pad).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out.buffer;
}

export function biometricsSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential !== "undefined" &&
    typeof navigator.credentials?.create === "function"
  );
}

/** Registra digital/Face ID neste dispositivo (uma vez). */
export async function registerBiometric(userId: string, email: string): Promise<void> {
  if (!biometricsSupported()) throw new Error("Biometria não disponível neste aparelho.");

  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const userIdBytes = new TextEncoder().encode(userId.slice(0, 64));

  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: "FluxPay", id: window.location.hostname },
      user: {
        id: userIdBytes,
        name: email,
        displayName: email,
      },
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        userVerification: "required",
        residentKey: "preferred",
      },
      timeout: 60000,
      attestation: "none",
    },
  })) as PublicKeyCredential | null;

  if (!cred) throw new Error("Não foi possível registrar a digital.");

  localStorage.setItem(CRED_KEY, b64url(cred.rawId));
  localStorage.setItem(USER_KEY, userId);
  setAppLockEnabled(true);
}

/** Pede digital/Face ID para desbloquear. */
export async function verifyBiometric(): Promise<boolean> {
  if (!biometricsSupported()) return false;
  const id = localStorage.getItem(CRED_KEY);
  if (!id) return false;

  const challenge = crypto.getRandomValues(new Uint8Array(32));
  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: window.location.hostname,
        allowCredentials: [
          {
            type: "public-key",
            id: fromB64url(id),
            transports: ["internal"],
          },
        ],
        userVerification: "required",
        timeout: 60000,
      },
    });
    return Boolean(assertion);
  } catch {
    return false;
  }
}
