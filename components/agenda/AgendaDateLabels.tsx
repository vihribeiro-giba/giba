"use client"

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react"
import { Pencil, Tag, Trash2, X } from "lucide-react"
import { supabase } from "../../lib/supabase"

export const agendaLabelKinds = {
  holiday: { label: "Feriado", defaultColor: "orange" },
  important: { label: "Importante", defaultColor: "purple" },
} as const

const agendaLabelColors = {
  purple: { label: "Roxo", background: "#6D28D9" },
  blue: { label: "Azul", background: "#1D4ED8" },
  green: { label: "Verde", background: "#047857" },
  orange: { label: "Laranja", background: "#9A3412" },
  red: { label: "Vermelho", background: "#B91C1C" },
  gray: { label: "Cinza", background: "#475569" },
} as const

type Kind = keyof typeof agendaLabelKinds
type LabelColor = keyof typeof agendaLabelColors

export function agendaLabelBackground(kind: Kind, color: LabelColor | null) {
  return agendaLabelColors[color ?? agendaLabelKinds[kind].defaultColor].background
}

export type AgendaDateLabel = {
  id: string
  label_date: string
  title: string
  kind: Kind
  color: LabelColor | null
}

type Props = { date: string; onChange: () => void } & ({
  onClose: () => void
  labels?: never
  loading?: never
  loadError?: never
} | {
  onClose?: never
  labels: AgendaDateLabel[]
  loading: boolean
  loadError: boolean
})

export default function AgendaDateLabels({ date, labels = [], loading = false, loadError = false, onChange, onClose }: Props) {
  const creating = !!onClose
  const [draft, setDraft] = useState<{ id?: string; title: string; kind: Kind; color: LabelColor | null } | null>(
    creating ? { title: "", kind: "holiday", color: null } : null,
  )
  const [removing, setRemoving] = useState<AgendaDateLabel | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const pending = useRef(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const editorOpen = draft !== null
  const editorTitle = creating ? "Adicionar Etiqueta" : "Editar Etiqueta"

  useEffect(() => {
    if (!editorOpen) return
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    dialog.querySelector<HTMLInputElement>("input")?.focus()
    return () => dialog.close()
  }, [editorOpen])

  function closeEditor() {
    dialogRef.current?.close()
    setDraft(null)
    setError("")
    onClose?.()
  }

  async function mutate(action: () => PromiseLike<{ error: unknown }>, failure: string) {
    if (pending.current || loading) return
    pending.current = true
    setBusy(true)
    setError("")
    try {
      const result = await action()
      if (result.error) throw result.error
      setRemoving(null)
      if (editorOpen) closeEditor()
      onChange()
    } catch (cause) {
      const code = cause && typeof cause === "object" && "code" in cause ? cause.code : null
      if (code === "42703" || code === "PGRST204") {
        setError("O banco ainda não está preparado para salvar a cor. Aplique a migração de cores no Supabase.")
      } else if (code === "42501" || code === "PGRST116") {
        setError("Não foi possível alterar a etiqueta. Verifique se ela ainda existe e se a sua conta tem permissão.")
      } else {
        setError(failure)
      }
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft) return
    const title = draft.title.trim()
    if (!title || title.length > 60) {
      setError("Informe um título de até 60 caracteres.")
      return
    }
    const values = { title, kind: draft.kind, color: draft.color }
    const id = draft.id
    void mutate(
      () => id
        ? supabase.from("agenda_date_labels").update(values).eq("id", id).eq("label_date", date).select("id").single()
        : supabase.from("agenda_date_labels").insert({ ...values, label_date: date }).select("id").single(),
      "Não foi possível salvar a etiqueta. Tente novamente.",
    )
  }

  function remove(label: AgendaDateLabel) {
    void mutate(
      () => supabase.from("agenda_date_labels").delete().eq("id", label.id).eq("label_date", date).select("id").single(),
      "Não foi possível excluir a etiqueta. Tente novamente.",
    )
  }

  const errorMessage = error && <p role="alert" style={{ ...hint, color: "#FDA4AF" }}>{error}</p>
  const editor = draft && (
    <form onSubmit={save} style={{ display: "grid", gap: 8 }}>
      <label style={fieldLabel}>
        Título
        <input required maxLength={60} style={field} value={draft.title} disabled={busy}
          placeholder="Ex.: Natal ou Data Reservada"
          onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
      </label>
      <label style={fieldLabel}>
        Tipo
        <select style={field} value={draft.kind} disabled={busy}
          onChange={(event) => setDraft({ ...draft, kind: event.target.value as Kind })}>
          <option value="holiday">Feriado</option>
          <option value="important">Importante</option>
        </select>
      </label>
      <label style={fieldLabel}>
        Cor da Etiqueta
        <select style={field} value={draft.color ?? ""} disabled={busy}
          onChange={(event) => setDraft({ ...draft, color: (event.target.value || null) as LabelColor | null })}>
          <option value="">Padrão do Tipo</option>
          {Object.entries(agendaLabelColors).map(([value, option]) => (
            <option key={value} value={value}>{option.label}</option>
          ))}
        </select>
      </label>
      <div>
        <span style={{ ...previewChip, background: agendaLabelBackground(draft.kind, draft.color) }}>
          {draft.title.trim() || "Prévia da Etiqueta"}
        </span>
      </div>
      <div style={actions}>
        <button type="button" style={button} disabled={busy} onClick={closeEditor}>Cancelar</button>
        <button type="submit" style={primary} disabled={busy || loading}>{busy ? "Salvando…" : "Salvar"}</button>
      </div>
    </form>
  )

  const editorDialog = editorOpen && (
      <dialog ref={dialogRef} className="giba-agenda-label-dialog" style={dialogStyle} aria-labelledby="agenda-label-title"
        onCancel={(event) => {
          event.preventDefault()
          if (!pending.current) closeEditor()
        }}>
        <style>{".giba-agenda-label-dialog::backdrop { background: rgba(3, 7, 18, 0.72); }"}</style>
        <div style={dialogHeader}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={dialogIcon}><Tag size={17} aria-hidden="true" /></span>
            <div>
              <h2 id="agenda-label-title" style={{ margin: "0 0 4px", fontSize: 19 }}>{editorTitle}</h2>
              <p style={hint}>Data: {date.split("-").reverse().join("/")}</p>
            </div>
          </div>
          <button type="button" aria-label="Fechar" style={button} disabled={busy} onClick={closeEditor}><X size={16} /></button>
        </div>
        {editor}
        {errorMessage}
      </dialog>
  )

  if (creating) return editorDialog

  return (
    <section aria-label="Etiquetas do Dia" style={sectionStyle}>
      <div style={row}>
        <h3 style={{ display: "flex", alignItems: "center", gap: 7, margin: 0, color: "#E2E8F0", fontSize: 14 }}>
          <Tag size={15} aria-hidden="true" /> Etiquetas do Dia
        </h3>
      </div>
      {loading && <p role="status" style={hint}>Carregando etiquetas…</p>}
      {loadError && (
        <div style={row}>
          <p role="alert" style={hint}>Não foi possível carregar as etiquetas.</p>
          <button type="button" style={button} onClick={onChange}>Tentar novamente</button>
        </div>
      )}
      {!loading && !loadError && labels.length === 0 && !draft && <p style={hint}>Nenhuma etiqueta nesta data.</p>}
      {labels.map((label) => (
        <div key={label.id} style={row}>
          <div style={{ minWidth: 0, flex: 1, overflowWrap: "anywhere", fontSize: 13 }}>
            <span style={{ ...previewChip, background: agendaLabelBackground(label.kind, label.color) }}>{label.title}</span>
            <span style={{ ...hint, marginInlineStart: 6 }}>{agendaLabelKinds[label.kind].label}</span>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button type="button" style={button} aria-label={`Editar etiqueta: ${label.title}`} aria-haspopup="dialog" disabled={!!removing} onClick={() => {
              setError("")
              setDraft(label)
            }}><Pencil size={14} /></button>
            <button type="button" style={button} aria-label={`Excluir etiqueta: ${label.title}`} disabled={busy || !!draft || !!removing} onClick={() => {
              setError("")
              setRemoving(label)
            }}><Trash2 size={14} /></button>
          </div>
        </div>
      ))}
      {editorDialog}
      {removing && (
        <>
          <p style={{ ...hint, overflowWrap: "anywhere" }}>Excluir a etiqueta “{removing.title}”?</p>
          <div style={actions}>
            <button type="button" style={button} disabled={busy} onClick={() => { setRemoving(null); setError("") }}>Cancelar</button>
            <button type="button" style={{ ...button, color: "#FDA4AF" }} disabled={busy || loading} onClick={() => remove(removing)}>
              {busy ? "Excluindo…" : "Excluir"}
            </button>
          </div>
        </>
      )}
      {!editorOpen && errorMessage}
    </section>
  )
}

const dialogStyle: CSSProperties = { boxSizing: "border-box", width: "min(420px, calc(100% - 24px))", maxHeight: "calc(100dvh - 24px)", margin: "auto", padding: 20, overflowY: "auto", borderRadius: 20, border: "1px solid rgba(255,255,255,0.12)", background: "#0D1423", color: "#fff", boxShadow: "0 24px 70px rgba(0,0,0,0.5)" }
const dialogHeader: CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 14, paddingBottom: 12, borderBottom: "1px solid rgba(255,255,255,0.08)" }
const dialogIcon: CSSProperties = { display: "grid", placeItems: "center", width: 36, height: 36, flexShrink: 0, borderRadius: 10, background: "rgba(139,53,255,0.14)", color: "#C4B5FD" }
const sectionStyle: CSSProperties = { display: "grid", gap: 9, padding: "12px 0", marginBottom: 10, borderBottom: "1px solid rgba(255,255,255,0.08)" }
const row: CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }
const actions: CSSProperties = { display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 8 }
const button: CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5, minHeight: 36, padding: "6px 10px", borderRadius: 9, border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.04)", color: "#E2E8F0", fontSize: 12, fontWeight: 700, cursor: "pointer" }
const primary: CSSProperties = { ...button, background: "linear-gradient(90deg,#7533E7,#056DAF)", color: "#fff" }
const fieldLabel: CSSProperties = { display: "grid", gap: 5, color: "#CBD5E1", fontSize: 12, fontWeight: 700 }
const field: CSSProperties = { width: "100%", boxSizing: "border-box", minHeight: 40, borderRadius: 9, border: "1px solid rgba(255,255,255,0.12)", background: "#111827", color: "#fff", padding: "8px 10px", fontSize: 16, colorScheme: "dark" }
const hint: CSSProperties = { margin: 0, fontSize: 12, color: "#94A3B8" }
const previewChip: CSSProperties = { display: "inline-block", maxWidth: "100%", boxSizing: "border-box", overflowWrap: "anywhere", borderRadius: 5, padding: "2px 6px", color: "#fff", fontSize: 12, fontWeight: 700 }
