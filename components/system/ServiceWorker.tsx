"use client";

import { useEffect } from "react";

/** Registra o service worker (só em produção): o jogo passa a abrir sem internet. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const v = process.env.NEXT_PUBLIC_APP_VERSION ?? "dev";
    navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(v)}`, { scope: "/", updateViaCache: "none" }).catch(() => {
      /* sem service worker: o jogo funciona, só não abre offline */
    });
  }, []);
  return null;
}
