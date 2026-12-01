import type { Metadata } from "next";
import { Mascot, Shell } from "@/components/game/Shell";
import { Carreira } from "@/components/tp/Carreira";

export const metadata: Metadata = { title: "Carreira — Prancheta Temporadas", robots: { index: false } };

export default function CarreiraPage() {
  return (
    <Shell bare>
      <Carreira mascot={<Mascot className="h-full w-full" />} />
    </Shell>
  );
}
