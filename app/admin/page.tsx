import type { Metadata } from "next";
import { Painel } from "@/components/admin/Painel";
import { Shell } from "@/components/game/Shell";

export const metadata: Metadata = { title: "Admin — Prancheta Temporadas", robots: { index: false, follow: false } };

export default function AdminPage() {
  return (
    <Shell voltar={{ href: "/carreira", titulo: "Painel do admin" }}>
      <Painel />
    </Shell>
  );
}
