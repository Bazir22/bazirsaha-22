import { createFileRoute } from "@tanstack/react-router";
import { UserCheck } from "lucide-react";
import { AdminGate } from "@/components/halisaha/AdminGate";
import { AccountsPanel } from "@/components/halisaha/admin/AccountsPanel";

export const Route = createFileRoute("/admin/kullanicilar")({
  head: () => ({ meta: [{ title: "Oyuncu Hesapları — BAZIRSAHA" }, { name: "robots", content: "noindex" }] }),
  component: () => <AdminGate><UsersPage /></AdminGate>,
});

function UsersPage() {
  return <main className="mx-auto max-w-3xl space-y-6 px-4 pb-20 pt-8">
    <div>
      <p className="text-xs font-bold uppercase tracking-widest text-primary">Yönetici</p>
      <h1 className="flex items-center gap-2 font-display text-4xl font-extrabold uppercase leading-none"><UserCheck className="size-8 text-primary" /> Oyuncu Hesapları</h1>
    </div>
    <AccountsPanel />
  </main>;
}
