import type { Metadata } from "next";
import { Shell } from "@/components/game/Shell";
import { NovoTecnico } from "@/components/tecnico/NovoTecnico";

export const metadata: Metadata = { title: "Novo técnico — Prancheta Temporadas" };

export default function NovoTecnicoPage() {
  return (
    <Shell>
      <NovoTecnico />
    </Shell>
  );
}
