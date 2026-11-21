const QUOTA_MESSAGES: Record<string, string> = {
  events: "O plano Essencial permite 10 eventos por mês.",
  collaborators: "O plano Essencial permite cadastrar 1 colaborador.",
  show_formats: "O plano Essencial permite cadastrar 2 formatos de show.",
  finance_revenue: "O plano Essencial permite registrar até R$ 30.000,00 em entradas por mês.",
  contracts: "O plano Essencial permite criar 10 contratos por mês.",
  crm: "O plano Essencial permite 10 cadastros no CRM.",
  reports: "O plano Essencial permite exportar 1 relatório por ano.",
};

export function planQuotaErrorMessage(error: unknown, fallback: string) {
  if (!error || typeof error !== "object") return fallback;

  const candidate = error as { message?: unknown; hint?: unknown };
  const message = String(candidate.message || "");
  const quota = message.match(/GIBA_QUOTA:([^:]+)/)?.[1];

  if (quota && QUOTA_MESSAGES[quota]) {
    return `${QUOTA_MESSAGES[quota]} Faça upgrade para o Profissional ou Expertise para uso ilimitado.`;
  }

  const hint = String(candidate.hint || "").trim();
  if (hint) return hint;
  return fallback;
}
