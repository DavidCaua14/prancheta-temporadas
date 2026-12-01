import type { Metadata } from "next";
import { Mascot, Shell } from "@/components/game/Shell";
import { Mercado } from "@/components/tp/Mercado";

export const metadata: Metadata = { title: "Mercado — Prancheta Temporadas", robots: { index: false } };

export default function MercadoPage() {
  return (
    <Shell voltar={{ href: "/carreira", titulo: "Mercado" }}>
      <Mercado mascot={<Mascot className="h-full w-full" />} />
    </Shell>
  );
}
