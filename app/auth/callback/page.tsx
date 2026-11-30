import type { Metadata } from "next";
import { AuthCallback } from "@/components/auth/AuthCallback";
import { Shell } from "@/components/game/Shell";

export const metadata: Metadata = { title: "Entrando — Prancheta Temporadas", robots: { index: false } };

export default function CallbackPage() {
  return (
    <Shell>
      <AuthCallback />
    </Shell>
  );
}
