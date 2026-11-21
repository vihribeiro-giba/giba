export function isMissingArchivedAtColumn(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; message?: unknown; details?: unknown; hint?: unknown };
  const text = `${candidate.message || ""} ${candidate.details || ""} ${candidate.hint || ""}`.toLowerCase();
  return (
    candidate.code === "PGRST204" ||
    candidate.code === "42703" ||
    text.includes("archived_at")
  );
}
