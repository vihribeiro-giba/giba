import Link from "next/link";
import type { ReactNode } from "react";

export default function LegalPageShell({
  title,
  version,
  effectiveDate,
  configured,
  children,
}: {
  title: string;
  version: string;
  effectiveDate: string;
  configured: boolean;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[linear-gradient(135deg,#050816,#071426,#0B1020)] px-4 py-10 text-white sm:px-6">
      <article className="mx-auto max-w-4xl rounded-[28px] border border-white/10 bg-white/[0.05] p-6 shadow-[0_28px_80px_rgba(0,0,0,0.4)] backdrop-blur-xl sm:p-10">
        <header className="border-b border-white/10 pb-7">
          <Link href="/cadastro" className="text-sm font-black text-sky-300 transition hover:text-sky-200">
            ← Voltar ao cadastro
          </Link>
          <img src="/logo-giba-horizontal.png" alt="Plataforma GIBA" className="mt-6 h-auto w-[210px]" />
          <h1 className="mt-6 text-3xl font-black tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-slate-400">Versão {version} · Vigente desde {effectiveDate}</p>
        </header>

        {!configured && (
          <div className="mt-6 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm font-bold leading-6 text-amber-100">
            Identificação legal pendente. Preencha as variáveis LEGAL_PROVIDER_* antes de publicar estes documentos.
          </div>
        )}

        <div className="legal-document mt-8 space-y-8 text-sm leading-7 text-slate-300">{children}</div>

        <footer className="mt-10 flex flex-wrap gap-3 border-t border-white/10 pt-6 text-sm">
          <Link href="/termos-de-uso" className="font-bold text-sky-300 hover:text-sky-200">Termos de Uso</Link>
          <Link href="/politica-de-privacidade" className="font-bold text-sky-300 hover:text-sky-200">Política de Privacidade</Link>
          <Link href="/cadastro" className="font-bold text-sky-300 hover:text-sky-200">Criar Conta</Link>
        </footer>
      </article>
    </main>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-xl font-black text-white">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
