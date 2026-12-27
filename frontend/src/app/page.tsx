"use client";

import { useEffect, useState } from "react";

/**
 * Landing EXATA do designer: junta os pedaços e escreve o HTML original.
 * Não recria layout — só entrega o arquivo do design.
 */
export default function HomePage() {
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const parts = await Promise.all(
          [0, 1, 2, 3, 4].map(async (i) => {
            const res = await fetch(`/landing-part-${i}.html`, { cache: "force-cache" });
            if (!res.ok) throw new Error(`Falha ao carregar parte ${i}`);
            return res.text();
          })
        );
        if (cancelled) return;
        const html = parts.join("");
        document.open();
        document.write(html);
        document.close();
      } catch (e) {
        if (!cancelled) setErr(e instanceof Error ? e.message : "Erro ao carregar a landing");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (err) {
    return (
      <div className="fixed inset-0 grid place-items-center bg-[#070708] text-white p-6 text-center">
        <p>{err}</p>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 grid place-items-center bg-[#070708] text-white/60 text-sm">
      Carregando…
    </div>
  );
}
