import type { Metadata } from "next";
import { Mascot, Shell } from "@/components/game/Shell";
import { EscolherClube } from "@/components/tp/EscolherClube";

export const metadata: Metadata = { title: "Primeiro clube — Prancheta Temporadas", robots: { index: false } };

export default function NovaCarreiraPage() {
  return (
    <Shell>
      <EscolherClube mascot={<Mascot className="h-full w-full" />} />
    </Shell>
  );
}
