import type { Metadata } from "next";
import { Mascot, Shell } from "@/components/game/Shell";
import { Recarregar } from "@/components/system/Recarregar";
import { Escalacao } from "@/components/tp/Escalacao";

export const metadata: Metadata = { title: "Escalação — Prancheta Temporadas", robots: { index: false } };

export default function EscalacaoPage() {
  return (
    <Shell voltar={{ href: "/carreira", titulo: "Escalação" }}>
      <Recarregar>
        <Escalacao mascot={<Mascot className="h-full w-full" />} />
      </Recarregar>
    </Shell>
  );
}
