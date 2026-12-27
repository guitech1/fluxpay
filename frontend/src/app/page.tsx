import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "FluxPay — Receba por PIX",
  description:
    "Cobranças PIX, checkout hospedado, webhooks assinados e painel em tempo real.",
};

/** Landing estática (design completo) — iframe full-bleed. */
export default function HomePage() {
  return (
    <iframe
      src="/landing-static.html"
      title="FluxPay"
      className="fixed inset-0 z-50 h-[100dvh] w-full border-0 bg-[#070708]"
    />
  );
}
