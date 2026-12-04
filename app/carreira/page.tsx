import type { Metadata } from "next";
import { Mascot, Shell } from "@/components/game/Shell";
import { Recarregar } from "@/components/system/Recarregar";
import { Carreira } from "@/components/tp/Carreira";

export const metadata: Metadata = { title: "Carreira — Prancheta Temporadas", robots: { index: false } };

export default function CarreiraPage() {
  return (
    <Shell bare>
      <Recarregar>
        <Carreira mascot={<Mascot className="h-full w-full" />} />
      </Recarregar>
    </Shell>
  );
}
