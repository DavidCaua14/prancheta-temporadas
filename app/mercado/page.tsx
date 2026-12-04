import type { Metadata } from "next";
import { Mascot, Shell } from "@/components/game/Shell";
import { Recarregar } from "@/components/system/Recarregar";
import { Mercado } from "@/components/tp/Mercado";

export const metadata: Metadata = { title: "Mercado — Prancheta Temporadas", robots: { index: false } };

export default function MercadoPage() {
  return (
    <Shell voltar={{ href: "/carreira", titulo: "Mercado" }}>
      <Recarregar>
        <Mercado mascot={<Mascot className="h-full w-full" />} />
      </Recarregar>
    </Shell>
  );
}
