"use client";

import { useEffect, useState } from "react";

/**
 * Splash vermelho ao abrir o PWA (display-mode: standalone / iOS standalone).
 * Uma vez por sessão.
 */
export function PwaSplash() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!standalone) return;
    try {
      if (sessionStorage.getItem("fluxpay_splash_done") === "1") return;
    } catch {
      /* ignore */
    }
    setShow(true);
    const t = window.setTimeout(() => {
      try {
        sessionStorage.setItem("fluxpay_splash_done", "1");
      } catch {
        /* ignore */
      }
      setShow(false);
    }, 2300);
    return () => window.clearTimeout(t);
  }, []);

  if (!show) return null;

  return (
    <>
      <div
        className="fp-splash-root fixed inset-0 z-[9999] grid place-items-center bg-[#e1001f] text-white pointer-events-none"
        aria-hidden
      >
        <div className="fp-splash-inner flex items-center gap-3 text-[40px] font-semibold">
          <svg width="54" height="58" viewBox="0 0 120 128" aria-hidden>
            <path
              d="M60 10.1 L107 37.1 L107 90.9 L60 117.9 L13 90.9 L13 37.1 Z"
              fill="#fff"
              stroke="#fff"
              strokeWidth="14"
              strokeLinejoin="round"
            />
            <g fill="#e1001f">
              <rect x="56" y="38" width="25" height="14.3" />
              <rect x="40" y="52.3" width="15" height="14.3" />
              <rect x="56" y="66.6" width="25" height="14.3" />
              <rect x="40" y="80.9" width="15" height="14.3" />
            </g>
          </svg>
          <span>FluxPay</span>
        </div>
      </div>
      <style>{`
        .fp-splash-root {
          animation: fp-up 0.9s 1.4s cubic-bezier(0.8, 0, 0.2, 1) forwards;
        }
        .fp-splash-inner {
          animation: fp-pop 0.7s both;
        }
        @keyframes fp-up {
          to { transform: translateY(-101%); visibility: hidden; }
        }
        @keyframes fp-pop {
          from { opacity: 0; transform: translateY(30px); }
        }
      `}</style>
    </>
  );
}
