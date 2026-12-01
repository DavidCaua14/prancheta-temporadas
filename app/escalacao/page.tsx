import type { Metadata } from "next";
import { Mascot, Shell } from "@/components/game/Shell";
import { Escalacao } from "@/components/tp/Escalacao";

export const metadata: Metadata = { title: "Escalação — Prancheta Temporadas", robots: { index: false } };

export default function EscalacaoPage() {
  return (
    <Shell voltar={{ href: "/carreira", titulo: "Escalação" }}>
      <Escalacao mascot={<Mascot className="h-full w-full" />} />
    </Shell>
  );
}
