import { createClient } from "./supabase/client";

type CachedSession = {
  accessToken: string;
  expiresAt: number; // unix seconds
};

let cache: CachedSession | null = null;
let inflight: Promise<string> | null = null;

/** Token em memória — evita getSession() em todo clique de botão. */
export async function getAccessToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cache && cache.expiresAt - 30 > now) {
    return cache.accessToken;
  }
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        cache = null;
        throw new Error("Sessao expirada. Faca login novamente.");
      }
      cache = {
        accessToken: session.access_token,
        expiresAt: session.expires_at || now + 3500,
      };
      return cache.accessToken;
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

export function clearAccessTokenCache(): void {
  cache = null;
  inflight = null;
}

/** Aquece o token no idle do browser (chamar no layout do dashboard/admin). */
export function warmAccessToken(): void {
  if (typeof window === "undefined") return;
  const run = () => {
    void getAccessToken().catch(() => undefined);
  };
  if ("requestIdleCallback" in window) {
    (window as any).requestIdleCallback(run, { timeout: 1500 });
  } else {
    setTimeout(run, 200);
  }
}
