import { getAccessToken } from "./session-cache";

function getCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  return document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`))
    ?.split("=")[1];
}

function resolveApiBase(): string {
  const configured = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
  if (typeof window !== "undefined") {
    if (!configured || configured === window.location.origin) return "";
  }
  return configured;
}

export async function adminFetch<T = unknown>(
  path: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const accessToken = await getAccessToken();
  const environment = getCookie("fluxpay_env") || "test";
  const apiUrl = resolveApiBase();
  const url = `${apiUrl}/admin-api${path.startsWith("/") ? path : `/${path}`}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method || "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        "X-Environment": environment,
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new Error(
      `Falha de rede ao chamar ${url}. ` +
        (apiUrl
          ? `NEXT_PUBLIC_API_URL=${apiUrl} pode estar errada ou bloqueada por CORS. Prefira deixar vazio em producao.`
          : "Confirme que /admin-api responde no mesmo dominio do painel.")
    );
  }

  const json = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(json?.error?.message || `Erro ${response.status} ao chamar ${path}`);
  }

  return json as T;
}
