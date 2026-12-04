import type { Metadata } from "next";
import { Recarregar } from "@/components/system/Recarregar";
import { Partida } from "@/components/tp/partida/Partida";

export const metadata: Metadata = { title: "Partida — Prancheta Temporadas", robots: { index: false } };

export default function PartidaPage() {
  return (
    <Recarregar>
      <Partida />
    </Recarregar>
  );
}
