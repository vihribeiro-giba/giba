"use client";

import { useEffect, useState } from "react";
import { ArchiveRestore, Trash2 } from "lucide-react";

import { supabase } from "../../lib/supabase";

type ArchivedRecord = {
  recurso: "clients" | "proposals" | "productions" | "show_calculations";
  record_id: string;
  titulo: string;
  archived_at: string;
  archive_expires_at: string;
};

const RESOURCE_LABELS: Record<ArchivedRecord["recurso"], string> = {
  clients: "Cliente",
  proposals: "Proposta",
  productions: "Produção",
  show_calculations: "Cálculo de Show",
};

export default function RetentionTrash() {
  const [items, setItems] = useState<ArchivedRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    void loadItems();
  }, []);

  async function loadItems() {
    setLoading(true);
    const { error: purgeError } = await supabase.rpc("giba_purge_expired_archives");
    if (purgeError && purgeError.code !== "PGRST202") {
      console.info("A limpeza da lixeira ainda não está disponível:", purgeError.message);
    }
    const { data, error } = await supabase.rpc("giba_list_archived_records");
    if (error) {
      if (error.code !== "PGRST202") {
        console.info("A lixeira de retenção ainda não está disponível:", error.message);
        setFeedback("Não foi possível carregar a lixeira agora.");
      }
      setItems([]);
    } else {
      setItems((data || []) as ArchivedRecord[]);
    }
    setLoading(false);
  }

  async function restore(item: ArchivedRecord) {
    setRestoringId(item.record_id);
    setFeedback("");
    const { data, error } = await supabase.rpc("giba_restore_archived_record", {
      resource_name: item.recurso,
      resource_id: item.record_id,
    });

    if (error || !data) {
      console.info("Erro ao restaurar item:", error?.message);
      setFeedback("Não foi possível restaurar este item.");
    } else {
      setFeedback("Item restaurado. Se o limite já estava completo, o registro ativo mais antigo foi movido para a lixeira.");
      await loadItems();
    }
    setRestoringId(null);
  }

  return (
    <section className="giba-card mx-auto mb-8 w-full max-w-6xl rounded-[24px] border border-white/10 p-5 md:p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.05] text-slate-300">
          <Trash2 size={18} />
        </span>
        <div>
          <h2 className="text-lg font-black text-white">Lixeira do Essencial</h2>
          <p className="mt-1 text-sm leading-6 text-slate-400">
            Registros substituídos pela rotação ficam disponíveis por 30 dias. Seus históricos e documentos vinculados continuam preservados.
          </p>
        </div>
      </div>

      {feedback && <p className="mt-4 text-sm font-bold text-sky-200">{feedback}</p>}

      <div className="mt-5 grid gap-2">
        {loading ? (
          <p className="text-sm text-slate-400">Carregando lixeira...</p>
        ) : items.length === 0 ? (
          <p className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-4 text-sm text-slate-400">
            Nenhum registro aguardando exclusão.
          </p>
        ) : (
          items.map((item) => (
            <div key={`${item.recurso}-${item.record_id}`} className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-black uppercase tracking-wide text-sky-300">{RESOURCE_LABELS[item.recurso]}</p>
                <p className="mt-1 truncate text-sm font-black text-white">{item.titulo}</p>
                <p className="mt-1 text-xs text-slate-400">
                  Disponível até {new Date(item.archive_expires_at).toLocaleDateString("pt-BR")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => restore(item)}
                disabled={restoringId === item.record_id}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-sky-400/25 bg-sky-500/10 px-4 text-sm font-black text-sky-100 transition hover:bg-sky-500/15 disabled:opacity-60"
              >
                <ArchiveRestore size={16} />
                {restoringId === item.record_id ? "Restaurando..." : "Restaurar"}
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
