"use client";

import { useEffect, useState } from "react";

/**
 * Entrega o HTML EXATO do designer (arquivo original).
 * Os pedaços em /landing-exact-*.b64 são gzip+base64 do arquivo completo.
 * Não há recriação de layout — só montagem e escrita do HTML original.
 */
export default function HomePage() {
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const PARTS = 9;
        const chunks = await Promise.all(
          Array.from({ length: PARTS }, (_, i) =>
            fetch(`/landing-exact-${i}.b64`, { cache: "force-cache" }).then((r) => {
              if (!r.ok) throw new Error(`Falha ao carregar parte ${i}`);
              return r.text();
            })
          )
        );
        if (cancelled) return;

        const b64 = chunks.join("").replace(/\s/g, "");
        const binary = atob(b64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

        // Decompress gzip in the browser
        const ds = new DecompressionStream("gzip");
        const stream = new Blob([bytes]).stream().pipeThrough(ds);
        const html = await new Response(stream).text();
        if (cancelled) return;

        document.open();
        document.write(html);
        document.close();
      } catch (e) {
        if (!cancelled) {
          setErr(e instanceof Error ? e.message : "Erro ao carregar a landing");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (err) {
    return (
      <div className="fixed inset-0 grid place-items-center bg-[#070708] text-white p-6 text-center text-sm">
        <p>{err}</p>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 grid place-items-center bg-[#e1001f] text-white text-sm font-medium">
      FluxPay
    </div>
  );
}
