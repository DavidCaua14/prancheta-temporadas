import type { Metadata } from "next";
import { Mascot, Shell } from "@/components/game/Shell";
import { Recarregar } from "@/components/system/Recarregar";
import { EscolherClube } from "@/components/tp/EscolherClube";

export const metadata: Metadata = { title: "Primeiro clube — Prancheta Temporadas", robots: { index: false } };

export default function NovaCarreiraPage() {
  return (
    <Shell voltar={{ href: "/tecnico/novo", titulo: "Escolha seu clube", rotulo: "Técnico" }}>
      <Recarregar>
        <EscolherClube mascot={<Mascot className="h-full w-full" />} />
      </Recarregar>
    </Shell>
  );
}
