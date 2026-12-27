import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "FluxPay — Receba por PIX",
  description:
    "Cobranças PIX, checkout hospedado, webhooks assinados e painel em tempo real.",
};

/**
 * Landing EXATA do designer — o arquivo em /landing-static.html é o HTML original.
 * CTAs são reescritos no load para /signup e /login.
 */
export default function HomePage() {
  return (
    <iframe
      src="/landing-static.html"
      title="FluxPay"
      className="fixed inset-0 z-50 h-[100dvh] w-full border-0 bg-[#070708]"
      onLoad={(e) => {
        try {
          const doc = (e.target as HTMLIFrameElement).contentDocument;
          if (!doc) return;
          doc.querySelectorAll('a[href="#conta"]').forEach((a) => {
            const el = a as HTMLAnchorElement;
            if (el.textContent?.includes("Criar")) el.href = "/signup";
            else if (el.textContent?.includes("Entrar")) el.href = "/login";
          });
        } catch {
          /* cross-origin ignore */
        }
      }}
    />
  );
}
