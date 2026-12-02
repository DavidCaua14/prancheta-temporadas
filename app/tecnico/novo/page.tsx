import type { Metadata } from "next";
import { Mascot, Shell } from "@/components/game/Shell";
import { NovoTecnico } from "@/components/tecnico/NovoTecnico";

export const metadata: Metadata = { title: "Novo técnico — Prancheta Temporadas", robots: { index: false } };

export default function NovoTecnicoPage() {
  return (
    <Shell voltar={{ href: "/", titulo: "Seu técnico", rotulo: "Início" }}>
      <NovoTecnico mascot={<Mascot className="h-full w-full" />} />
    </Shell>
  );
}
