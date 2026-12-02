import type { MetadataRoute } from "next";

/** Instalável como app (PWA). Depois do 1º acesso, o jogo abre sem internet (service worker em public/sw.js). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Prancheta Temporadas",
    short_name: "Temporadas",
    description: "Modo carreira de técnico com clubes reais. Funciona sem internet depois do primeiro acesso.",
    start_url: "/carreira",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#1d1650",
    theme_color: "#1d1650",
    lang: "pt-BR",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
