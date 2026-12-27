import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "FluxPay — Receba por PIX",
  description:
    "Cobranças PIX, checkout hospedado, webhooks assinados e painel em tempo real.",
};

/**
 * Landing EXATA do designer — o arquivo em /landing-static.html é o HTML original.
 * Os CTAs apontam diretamente para /signup e /login no próprio HTML.
 */
export default function HomePage() {
  return (
    <iframe
      src="/landing-static.html"
      title="FluxPay"
      className="fixed inset-0 z-50 h-[100dvh] w-full border-0 bg-[#070708]"
    />
  );
}
