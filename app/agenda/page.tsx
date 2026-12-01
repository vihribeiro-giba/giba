"use client"

import ProtectedRoute from "../../components/ProtectedRoute"
import PlanProtectedRoute from "../../components/PlanProtectedRoute"
import { useEffect, useMemo, useRef, useState } from "react"
import AppLayout from "../../components/AppLayout"
import WhatsAppMessageModal from "../../components/whatsapp/WhatsAppMessageModal"
import AgendaDateLabels, { agendaLabelBackground, agendaLabelKinds, type AgendaDateLabel } from "../../components/agenda/AgendaDateLabels"
import { supabase } from "../../lib/supabase"
import { getAccountAuthUser } from "../../lib/access-session"
import { getEventStatus, getStageConfig, EVENT_STAGE_ORDER } from "../../lib/eventStatus"
import { planQuotaErrorMessage } from "../../lib/plan-quota"
import { isMissingArchivedAtColumn } from "../../lib/database-compat"
import {
  Search,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  CalendarCheck,
  Mic2,
  Users,
  DollarSign,
  CalendarRange,
  TrendingUp,
  ChevronDown,
  MoreVertical,
  FileText,
  Wallet,
  Eye,
  MapPin,
  Clock,
  X,
  Lightbulb,
  ArrowRight,
  MessageCircle,
  ClipboardCheck,
  Tag,
} from "lucide-react"

type Cliente = { id: string; nome: string; celular?: string | null; telefone?: string | null }
type Colaborador = { id: string; nome: string; funcao: string; status: string }
type FormatoShow = { id: string; nome: string }
type EventCollaborator = { event_id: string; collaborator_id: string }
type ProductionLink = { id: string; event_id: string; status: string }
type ReceitaEvento = {
  id: string
  event_id: string | null
  type: string | null
  amount: number | null
  description: string | null
  category: string | null
  status: string | null
  payment_date: string | null
  created_at: string
}

type Evento = {
  id: string
  user_id?: string
  title: string
  event_type: string
  show_format: string
  client_name: string
  location: string
  event_date: string
  event_time: string
  show_duration: string
  fee: number
  payment_format: string
  status: string
  notes: string
}

type TipoMovimentacaoEvento = "Entrada" | "Saída"

const categoriasReceita = ["Cachê", "Sinal", "Pagamento Integral", "Outros"]
const categoriasDespesa = [
  "Combustível",
  "Colaboradores",
  "Hospedagem",
  "Transporte",
  "Equipamento",
  "Alimentação",
  "Impostos",
  "Outros",
]
const formasPagamento = ["PIX", "Cartão de Crédito", "Cartão de Débito", "Dinheiro", "Transferência", "Boleto"]

const meses = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
]
const diasSemana = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]

const statusEventoOptions = [
  { value: "pendente", label: "Pendente" },
  { value: "proximo", label: "Próximo" },
  { value: "realizado", label: "Realizado" },
]

const tipoEventoOptions = [
  { value: "Show", label: "Show" },
  { value: "Evento Privado", label: "Evento Privado" },
  { value: "Ensaio", label: "Ensaio" },
  { value: "Reunião", label: "Reunião" },
  { value: "Viagem", label: "Viagem" },
  { value: "Bloqueio de Data", label: "Bloqueio de Data" },
]

const pagamentoOptions = [
  { value: "Sinal de 50% e o restante na data do evento", label: "Sinal de 50% e o restante na data do evento" },
  { value: "Pagamento Integral", label: "Pagamento Integral" },
  { value: "Pagamento após o evento", label: "Pagamento após o evento" },
]

function limparCep(valor: string) {
  return valor.replace(/\D/g, "").slice(0, 8)
}

function normalizarTexto(valor: string) {
  return (valor || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
}

function separarEnderecoNumero(endereco: string) {
  const texto = (endereco || "").trim()

  if (!texto) {
    return { enderecoBase: "", numero: "" }
  }

  const partes = texto
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)

  let numero = ""
  const partesSemNumero: string[] = []

  partes.forEach((parte) => {
    const matchNumero = parte.match(/^(?:n[ºo°]?|numero|número)\s*\.?\s*:?\s*(.+)$/i)

    if (matchNumero && !numero) {
      numero = matchNumero[1].trim()
      return
    }

    partesSemNumero.push(parte)
  })

  return {
    enderecoBase: partesSemNumero.join(", "),
    numero,
  }
}

function montarEnderecoCompleto(endereco: string, numero: string) {
  const enderecoSeparado = separarEnderecoNumero(endereco)
  const enderecoBase = enderecoSeparado.enderecoBase || endereco.trim()
  const numeroLimpo = (numero.trim() || enderecoSeparado.numero).trim()

  if (!numeroLimpo) return enderecoBase

  const partes = enderecoBase
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)

  if (partes.length === 0) {
    return `Nº ${numeroLimpo}`
  }

  if (partes.length === 1) {
    return `${partes[0]}, Nº ${numeroLimpo}`
  }

  const rua = partes[0]
  const restante = partes.slice(1).join(", ")

  return `${rua}, Nº ${numeroLimpo}, ${restante}`
}


function ymd(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const dia = String(d.getDate()).padStart(2, "0")
  return `${d.getFullYear()}-${m}-${dia}`
}

function formatarMoeda(valor: number) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

function parseValorBR(valor: string) {
  const limpo = valor.trim().replace(/[^\d,.-]/g, "")

  if (!limpo) return 0
  if (limpo.includes(",")) return Number(limpo.replace(/\./g, "").replace(",", "."))
  if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) return Number(limpo.replace(/\./g, ""))
  return Number(limpo)
}

function formatarValorDigitado(valor: string) {
  const limpo = valor.replace(/[^\d,.]/g, "")
  if (!limpo) return ""

  const ultimaVirgula = limpo.lastIndexOf(",")
  const ultimoPonto = limpo.lastIndexOf(".")
  const indiceSeparador = Math.max(ultimaVirgula, ultimoPonto)
  const separador = indiceSeparador >= 0 ? limpo[indiceSeparador] : ""
  const casasDepois = indiceSeparador >= 0
    ? limpo.slice(indiceSeparador + 1).replace(/\D/g, "")
    : ""
  const separadorDecimal = separador === "," || (separador === "." && casasDepois.length <= 2)
  const parteInteira = (separadorDecimal ? limpo.slice(0, indiceSeparador) : limpo)
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "") || "0"
  const inteiroFormatado = parteInteira.replace(/\B(?=(\d{3})+(?!\d))/g, ".")

  if (!separadorDecimal) return inteiroFormatado
  return `${inteiroFormatado},${casasDepois.slice(0, 2)}`
}

function formatarValorParaCampo(valor: string | number) {
  const numero = typeof valor === "number" ? valor : parseValorBR(String(valor))
  if (!Number.isFinite(numero) || numero <= 0) return ""
  return numero.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function iniciais(nome: string) {
  const partes = nome.trim().split(" ").filter(Boolean)
  if (partes.length === 0) return "?"
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase()
}

function statusParaExibicaoEvento(evento: { status?: string; event_date: string }) {
  const statusManual = (evento.status || "").toLowerCase()


  const hoje = new Date()
  const dataEvento = new Date(`${evento.event_date}T00:00:00`)
  hoje.setHours(0, 0, 0, 0)
  dataEvento.setHours(0, 0, 0, 0)

  // Um dia após a data do evento, ele passa a ser exibido como realizado automaticamente.
  if (dataEvento.getTime() < hoje.getTime()) return "realizado"

  return statusManual || "pendente"
}

export default function AgendaPage() {
  const hoje = useMemo(() => new Date(), [])
  const hojeStr = ymd(hoje)

  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const verificarTela = () => setIsMobile(window.innerWidth <= 1100)
    verificarTela()
    window.addEventListener("resize", verificarTela)
    return () => window.removeEventListener("resize", verificarTela)
  }, [])

  const [clientes, setClientes] = useState<Cliente[]>([])
  const [colaboradores, setColaboradores] = useState<Colaborador[]>([])
  const [formatos, setFormatos] = useState<FormatoShow[]>([])
  const [eventCollaborators, setEventCollaborators] = useState<EventCollaborator[]>([])
  const [productionLinks, setProductionLinks] = useState<ProductionLink[]>([])
  const [colaboradoresSelecionados, setColaboradoresSelecionados] = useState<string[]>([])

  const [eventos, setEventos] = useState<Evento[]>([])
  const [receitasEventos, setReceitasEventos] = useState<ReceitaEvento[]>([])
  const [eventoSelecionado, setEventoSelecionado] = useState<Evento | null>(null)
  const [editandoId, setEditandoId] = useState<string | null>(null)

  const [mesAtual, setMesAtual] = useState(hoje.getMonth())
  const [anoAtual, setAnoAtual] = useState(hoje.getFullYear())
  const [diaSelecionado, setDiaSelecionado] = useState(hojeStr)
  const [dataNovaEtiqueta, setDataNovaEtiqueta] = useState<string | null>(null)
  const [versaoEtiquetas, setVersaoEtiquetas] = useState(0)
  const [consultaEtiquetas, setConsultaEtiquetas] = useState<{
    chave: string
    dados: AgendaDateLabel[]
    erro: boolean
  } | null>(null)
  const [formModalAberto, setFormModalAberto] = useState(false)

  // Campos do formulário
  const [clientName, setClientName] = useState("")
  const [eventType, setEventType] = useState("Show")
  const [showFormat, setShowFormat] = useState("")
  const [location, setLocation] = useState("")
  const [eventTime, setEventTime] = useState("")
  const [showDuration, setShowDuration] = useState("")
  const [fee, setFee] = useState("")
  const [paymentFormat, setPaymentFormat] = useState("Sinal de 50% e o restante na data do evento")
  const [notes, setNotes] = useState("")
  const [eventStatusManual, setEventStatusManual] = useState("pendente")
  const [cep, setCep] = useState("")
  const [numeroEndereco, setNumeroEndereco] = useState("")
  const [cepLoading, setCepLoading] = useState(false)
  const [whatsappEvento, setWhatsappEvento] = useState<Evento | null>(null)
  const [eventoMovimentacao, setEventoMovimentacao] = useState<Evento | null>(null)
  const [tipoMovimentacao, setTipoMovimentacao] = useState<TipoMovimentacaoEvento>("Entrada")
  const [categoriaMovimentacao, setCategoriaMovimentacao] = useState("Cachê")
  const [descricaoMovimentacao, setDescricaoMovimentacao] = useState("")
  const [colaboradorMovimentacaoId, setColaboradorMovimentacaoId] = useState("")
  const [favorecidoMovimentacao, setFavorecidoMovimentacao] = useState("")
  const [valorMovimentacao, setValorMovimentacao] = useState("")
  const [formaPagamentoMovimentacao, setFormaPagamentoMovimentacao] = useState("PIX")
  const [dataMovimentacao, setDataMovimentacao] = useState(hojeStr)
  const [notasMovimentacao, setNotasMovimentacao] = useState("")
  const [salvandoMovimentacao, setSalvandoMovimentacao] = useState(false)
  const [erroMovimentacao, setErroMovimentacao] = useState("")

  const diasCalendario = useMemo(() => {
    const primeiroDia = new Date(anoAtual, mesAtual, 1).getDay()
    const totalDias = new Date(anoAtual, mesAtual + 1, 0).getDate()
    const dias: Array<number | null> = []
    for (let i = 0; i < primeiroDia; i++) dias.push(null)
    for (let dia = 1; dia <= totalDias; dia++) dias.push(dia)
    return dias
  }, [mesAtual, anoAtual])

  const inicioMesEtiquetas = ymd(new Date(anoAtual, mesAtual, 1))
  const fimMesEtiquetas = ymd(new Date(anoAtual, mesAtual + 1, 1))
  const diaForaDoMes = diaSelecionado && !diaSelecionado.startsWith(inicioMesEtiquetas.slice(0, 7))
    ? diaSelecionado
    : ""
  const chaveEtiquetas = `${inicioMesEtiquetas}:${diaForaDoMes}:${versaoEtiquetas}`
  const etiquetasCarregadas = consultaEtiquetas?.chave === chaveEtiquetas

  useEffect(() => {
    const controller = new AbortController()
    const intervalo = `and(label_date.gte.${inicioMesEtiquetas},label_date.lt.${fimMesEtiquetas})`
    const filtro = diaForaDoMes ? `${intervalo},label_date.eq.${diaForaDoMes}` : intervalo

    async function carregarEtiquetas() {
      try {
        const { data, error } = await supabase.from("agenda_date_labels")
          .select("id, label_date, title, kind, color")
          .or(filtro)
          .order("created_at")
          .order("id")
          .abortSignal(controller.signal)

        if (!controller.signal.aborted) {
          setConsultaEtiquetas({ chave: chaveEtiquetas, dados: (data ?? []) as AgendaDateLabel[], erro: !!error })
        }
      } catch {
        if (!controller.signal.aborted) setConsultaEtiquetas({ chave: chaveEtiquetas, dados: [], erro: true })
      }
    }

    void carregarEtiquetas()
    return () => controller.abort()
  }, [chaveEtiquetas, inicioMesEtiquetas, fimMesEtiquetas, diaForaDoMes])

  const etiquetasPorDia = useMemo(() => {
    const mapa = new Map<string, AgendaDateLabel[]>()
    if (etiquetasCarregadas) {
      for (const etiqueta of consultaEtiquetas.dados) {
        const etiquetas = mapa.get(etiqueta.label_date) ?? []
        etiquetas.push(etiqueta)
        mapa.set(etiqueta.label_date, etiquetas)
      }
    }
    return mapa
  }, [consultaEtiquetas, etiquetasCarregadas])

  useEffect(() => {
    carregarClientes()
    carregarFormatos()
    carregarColaboradores()
    carregarEventos()
    carregarVinculos()
    carregarReceitasEventos()
    carregarProducoesVinculadas()
  }, [])

  // Se o dia selecionado não tiver eventos, foca automaticamente no próximo
  // dia com eventos (a partir de hoje), para o painel não iniciar vazio.
  const jaAutoSelecionou = useRef(false)
  useEffect(() => {
    if (jaAutoSelecionou.current) return
    if (eventos.length === 0) return
    const temHoje = eventos.some((e) => e.event_date === diaSelecionado)
    if (temHoje) {
      jaAutoSelecionou.current = true
      return
    }
    const proximos = eventos
      .map((e) => e.event_date)
      .filter((d) => d >= diaSelecionado)
      .sort()
    const alvo = proximos[0] || [...eventos.map((e) => e.event_date)].sort().reverse()[0]
    if (alvo) {
      const [a, m] = alvo.split("-").map(Number)
      setAnoAtual(a)
      setMesAtual(m - 1)
      setDiaSelecionado(alvo)
    }
    jaAutoSelecionou.current = true
  }, [eventos, diaSelecionado])

  async function obterUsuarioLogado() {
    const { data: { user }, error } = await getAccountAuthUser()
    if (error) {
      console.error("Erro ao buscar usuário logado:", error)
      return null
    }
    return user
  }

  function formatarData(dia: number) {
    const mes = String(mesAtual + 1).padStart(2, "0")
    const diaFormatado = String(dia).padStart(2, "0")
    return `${anoAtual}-${mes}-${diaFormatado}`
  }

  async function carregarClientes() {
    const user = await obterUsuarioLogado()
    if (!user) return setClientes([])
    let result = await supabase
      .from("clients").select("id, nome, celular").eq("user_id", user.id).is("archived_at", null).order("nome", { ascending: true })
    if (isMissingArchivedAtColumn(result.error)) {
      result = await supabase.from("clients").select("id, nome, celular").eq("user_id", user.id).order("nome", { ascending: true })
    }
    const { data, error } = result
    if (error) return setClientes([])
    setClientes(data || [])
  }

  async function carregarFormatos() {
    const user = await obterUsuarioLogado()
    if (!user) return setFormatos([])
    const { data, error } = await supabase
      .from("show_formats").select("id, nome").eq("user_id", user.id).order("nome", { ascending: true })
    if (error) return setFormatos([])
    setFormatos(data || [])
  }

  async function carregarColaboradores() {
    const user = await obterUsuarioLogado()
    if (!user) return setColaboradores([])
    const { data, error } = await supabase
      .from("collaborators").select("id, nome, funcao, status").eq("user_id", user.id).eq("status", "Ativo").order("nome", { ascending: true })
    if (error) return setColaboradores([])
    setColaboradores(data || [])
  }

  async function carregarEventos() {
    const user = await obterUsuarioLogado()
    if (!user) return setEventos([])
    const { data, error } = await supabase
      .from("events").select("*").eq("user_id", user.id).order("event_date", { ascending: true })
    if (error) return setEventos([])
    setEventos(data || [])
  }

  async function carregarVinculos() {
    const user = await obterUsuarioLogado()
    if (!user) return setEventCollaborators([])
    const { data: eventosDoUsuario } = await supabase.from("events").select("id").eq("user_id", user.id)
    const eventIds = (eventosDoUsuario || []).map((e: any) => e.id)
    if (eventIds.length === 0) return setEventCollaborators([])
    const { data, error } = await supabase
      .from("event_collaborators").select("event_id, collaborator_id").in("event_id", eventIds)
    if (error) return setEventCollaborators([])
    setEventCollaborators(data || [])
  }

  async function carregarProducoesVinculadas() {
    const user = await obterUsuarioLogado()
    if (!user) return setProductionLinks([])
    let result = await supabase
      .from("productions")
      .select("id,event_id,status")
      .eq("user_id", user.id)
      .is("archived_at", null)
      .not("event_id", "is", null)
    if (isMissingArchivedAtColumn(result.error)) {
      result = await supabase
        .from("productions")
        .select("id,event_id,status")
        .eq("user_id", user.id)
        .not("event_id", "is", null)
    }
    const { data, error } = result
    if (error) {
      console.info("Produções vinculadas ainda não estão disponíveis para esta conta.")
      return setProductionLinks([])
    }
    setProductionLinks((data || []) as ProductionLink[])
  }

  async function carregarReceitasEventos() {
    const user = await obterUsuarioLogado()
    if (!user) return setReceitasEventos([])

    const { data, error } = await supabase
      .from("finance")
      .select("id,event_id,type,amount,description,category,status,payment_date,created_at")
      .eq("user_id", user.id)
      .order("payment_date", { ascending: true })

    if (error) {
      console.error("Erro ao carregar receitas dos eventos:", error)
      setReceitasEventos([])
      return
    }

    setReceitasEventos((data || []) as ReceitaEvento[])
  }

  function limparFormulario() {
    setEditandoId(null)
    setClientName("")
    setEventType("Show")
    setShowFormat("")
    setLocation("")
    setEventTime("")
    setShowDuration("")
    setFee("")
    setPaymentFormat("Sinal de 50% e o restante na data do evento")
    setNotes("")
    setEventStatusManual("pendente")
    setCep("")
    setNumeroEndereco("")
    setColaboradoresSelecionados([])
  }

  function abrirNovoEvento() {
    limparFormulario()
    setFormModalAberto(true)
  }

  function fecharModalEvento() {
    setFormModalAberto(false)
    limparFormulario()
  }

  function alternarColaborador(id: string) {
    setColaboradoresSelecionados((atual) =>
      atual.includes(id) ? atual.filter((i) => i !== id) : [...atual, id],
    )
  }

  function colaboradoresDoEvento(eventId: string) {
    const ids = eventCollaborators.filter((i) => i.event_id === eventId).map((i) => i.collaborator_id)
    return colaboradores.filter((c) => ids.includes(c.id))
  }

  function receitasDoEvento(eventId: string) {
    return receitasEventos.filter((receita) => receita.event_id === eventId)
  }

  function totalReceitasDoEvento(eventId: string) {
    return receitasDoEvento(eventId)
      .filter((receita) => {
        const tipo = normalizarTexto(receita.type || "")
        return tipo === "entrada" || tipo === "receita"
      })
      .reduce((total, receita) => total + Number(receita.amount || 0), 0)
  }

  function totalDespesasDoEvento(eventId: string) {
    return receitasDoEvento(eventId)
      .filter((receita) => {
        const tipo = normalizarTexto(receita.type || "")
        return tipo === "saida" || tipo === "despesa"
      })
      .reduce((total, receita) => total + Number(receita.amount || 0), 0)
  }

  function abrirLocalizacao(endereco: string) {
    if (!endereco || !endereco.trim()) {
      alert("Endereço não informado para este evento.")
      return
    }

    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}`
    window.open(url, "_blank", "noopener,noreferrer")
  }

  async function salvarVinculosEvento(eventId: string) {
    await supabase.from("event_collaborators").delete().eq("event_id", eventId)
    if (colaboradoresSelecionados.length > 0) {
      const vinculos = colaboradoresSelecionados.map((collaboratorId) => ({
        event_id: eventId,
        collaborator_id: collaboratorId,
      }))
      await supabase.from("event_collaborators").insert(vinculos)
    }
  }

  async function salvarEvento(e: React.FormEvent) {
    e.preventDefault()
    const user = await obterUsuarioLogado()
    if (!user) return alert("Usuário não encontrado. Faça login novamente.")
    if (!diaSelecionado) return alert("Selecione uma data no calendário.")
    if (!clientName) return alert("Selecione um cliente.")

    const valorCache = fee ? parseValorBR(fee) : 0
    if (!Number.isFinite(valorCache) || valorCache < 0) {
      return alert("Informe um valor de cachê válido.")
    }

    const dados = {
      user_id: user.id,
      title: `${eventType} - ${clientName}`,
      event_type: eventType,
      show_format: showFormat,
      client_name: clientName,
      location: montarEnderecoCompleto(location, numeroEndereco),
      event_date: diaSelecionado,
      event_time: eventTime,
      show_duration: showDuration,
      fee: valorCache,
      payment_format: paymentFormat,
      status: eventStatusManual || "pendente",
      notes,
    }

    if (editandoId) {
      const { error } = await supabase.from("events").update(dados).eq("id", editandoId).eq("user_id", user.id)
      if (error) return alert(planQuotaErrorMessage(error, "Erro ao atualizar evento."))
      await salvarVinculosEvento(editandoId)
    } else {
      const { data, error } = await supabase.from("events").insert(dados).select().single()
      if (error || !data) return alert(planQuotaErrorMessage(error, "Erro ao cadastrar evento."))
      await salvarVinculosEvento(data.id)
    }

    limparFormulario()
    setFormModalAberto(false)
    await carregarEventos()
    await carregarVinculos()
  }

  function eventosDoDia(data: string) {
    return eventos
      .filter((e) => e.event_date === data)
      .sort((a, b) => a.event_time.localeCompare(b.event_time))
  }

  function abrirDetalhes(evento: Evento) {
    setEventoSelecionado(evento)
  }

  function editarEvento(evento: Evento) {
    setEditandoId(evento.id)
    setClientName(evento.client_name)
    setEventType(evento.event_type)
    setShowFormat(evento.show_format)
    const enderecoSeparado = separarEnderecoNumero(evento.location)
    setLocation(enderecoSeparado.enderecoBase)
    setNumeroEndereco(enderecoSeparado.numero)
    setEventTime(evento.event_time)
    setShowDuration(evento.show_duration)
    setFee(evento.fee ? formatarValorParaCampo(evento.fee) : "")
    setPaymentFormat(evento.payment_format)
    setNotes(evento.notes)
    setEventStatusManual(evento.status || "pendente")
    setCep("")
    setDiaSelecionado(evento.event_date)
    setColaboradoresSelecionados(colaboradoresDoEvento(evento.id).map((c) => c.id))
    setEventoSelecionado(null)
    setFormModalAberto(true)
  }

  async function excluirEvento(id: string) {
    const user = await obterUsuarioLogado()
    if (!user) return
    if (!confirm("Tem certeza que deseja excluir este evento?")) return
    await supabase.from("event_collaborators").delete().eq("event_id", id)
    await supabase.from("events").delete().eq("id", id).eq("user_id", user.id)
    setEventoSelecionado(null)
    await carregarEventos()
    await carregarVinculos()
  }


  function buscarClienteDoEvento(evento: Evento) {
    return clientes.find((cliente) => normalizarTexto(cliente.nome) === normalizarTexto(evento.client_name))
  }

  function enviarWhatsAppConfirmacao(evento: Evento) {
    setWhatsappEvento(evento)
  }

  function fecharModalWhatsapp() {
    setWhatsappEvento(null)
  }

  function gerarContrato(evento: Evento) {
    window.location.href = `/contratos?eventId=${evento.id}`
  }

  function producaoDoEvento(eventId: string) {
    return productionLinks.find((item) => item.event_id === eventId)
  }

  async function atualizarStatusEvento(evento: Evento, novoStatus: "pendente" | "proximo" | "realizado") {
    const user = await obterUsuarioLogado()
    if (!user) return

    const { error } = await supabase
      .from("events")
      .update({ status: novoStatus })
      .eq("id", evento.id)
      .eq("user_id", user.id)

    if (error) {
      console.error("Erro ao atualizar status do evento:", error)
      alert("Erro ao atualizar status do evento.")
      return
    }

    setEventoSelecionado({ ...evento, status: novoStatus })
    await carregarEventos()
  }

  function descricaoPadraoMovimentacao(evento: Evento, tipo: TipoMovimentacaoEvento) {
    const data = new Date(`${evento.event_date}T00:00:00`).toLocaleDateString("pt-BR")
    const prefixo = tipo === "Entrada" ? "Receita" : "Despesa"
    return `${prefixo} referente ao evento: ${evento.client_name} - ${data}`
  }

  function abrirMovimentacao(evento: Evento) {
    setEventoMovimentacao(evento)
    setTipoMovimentacao("Entrada")
    setCategoriaMovimentacao("Cachê")
    setDescricaoMovimentacao(descricaoPadraoMovimentacao(evento, "Entrada"))
    setColaboradorMovimentacaoId("")
    setFavorecidoMovimentacao(evento.client_name)
    setValorMovimentacao(evento.fee ? formatarValorParaCampo(evento.fee) : "")
    setFormaPagamentoMovimentacao("PIX")
    setDataMovimentacao(hojeStr)
    setNotasMovimentacao("")
    setErroMovimentacao("")
  }

  function alterarTipoMovimentacao(tipo: TipoMovimentacaoEvento) {
    if (!eventoMovimentacao) return

    setTipoMovimentacao(tipo)
    setCategoriaMovimentacao(tipo === "Entrada" ? "Cachê" : "")
    setDescricaoMovimentacao(descricaoPadraoMovimentacao(eventoMovimentacao, tipo))
    setColaboradorMovimentacaoId("")
    setFavorecidoMovimentacao(tipo === "Entrada" ? eventoMovimentacao.client_name : "")
    setValorMovimentacao(tipo === "Entrada" && eventoMovimentacao.fee ? formatarValorParaCampo(eventoMovimentacao.fee) : "")
    setErroMovimentacao("")
  }

  function fecharMovimentacao() {
    if (salvandoMovimentacao) return
    setEventoMovimentacao(null)
    setErroMovimentacao("")
  }

  async function salvarMovimentacaoEvento(e: React.FormEvent) {
    e.preventDefault()
    if (!eventoMovimentacao) return

    if (!categoriaMovimentacao) {
      setErroMovimentacao("Selecione uma categoria.")
      return
    }

    if (tipoMovimentacao === "Saída" && categoriaMovimentacao === "Colaboradores" && !colaboradorMovimentacaoId) {
      setErroMovimentacao("Selecione o colaborador da despesa.")
      return
    }

    const valor = parseValorBR(valorMovimentacao)
    if (!descricaoMovimentacao.trim() || !Number.isFinite(valor) || valor <= 0) {
      setErroMovimentacao("Informe uma descrição e um valor válido.")
      return
    }

    setSalvandoMovimentacao(true)
    setErroMovimentacao("")

    const user = await obterUsuarioLogado()
    if (!user) {
      setErroMovimentacao("Usuário não encontrado. Faça login novamente.")
      setSalvandoMovimentacao(false)
      return
    }

    const despesaDeColaborador = tipoMovimentacao === "Saída" && categoriaMovimentacao === "Colaboradores"
    const colaboradorSelecionado = despesaDeColaborador
      ? colaboradores.find((colaborador) => colaborador.id === colaboradorMovimentacaoId)
      : undefined
    const nomeFavorecido = despesaDeColaborador && colaboradorSelecionado
      ? colaboradorSelecionado.nome
      : favorecidoMovimentacao.trim()
    const descricaoFinal = despesaDeColaborador && colaboradorSelecionado
      ? `${descricaoMovimentacao.trim()} - ${colaboradorSelecionado.nome}`
      : descricaoMovimentacao.trim()

    const payload = {
      user_id: user.id,
      event_id: eventoMovimentacao.id,
      type: tipoMovimentacao,
      amount: valor,
      description: descricaoFinal,
      category: categoriaMovimentacao,
      payment_method: formaPagamentoMovimentacao,
      client_name: nomeFavorecido || null,
      status: tipoMovimentacao === "Entrada" ? "Recebido" : "Pago",
      payment_date: dataMovimentacao || null,
      notes: notasMovimentacao.trim() || null,
    }

    const { error } = await supabase.from("finance").insert(payload)

    if (error) {
      console.group("Erro ao lançar movimentação pela Agenda")
      console.error("Mensagem:", error.message)
      console.error("Detalhes:", error.details)
      console.error("Hint:", error.hint)
      console.error("Código:", error.code)
      console.error("Objeto enviado:", payload)
      console.groupEnd()
      setErroMovimentacao(error.message || "Não foi possível salvar a movimentação.")
      setSalvandoMovimentacao(false)
      return
    }

    if (tipoMovimentacao === "Entrada") {
      await atualizarStatusEvento(eventoMovimentacao, "proximo")
    }

    await carregarReceitasEventos()
    setEventoMovimentacao(null)
    setSalvandoMovimentacao(false)
  }

  async function buscarCep() {
    const cepLimpo = limparCep(cep)

    if (cepLimpo.length !== 8) {
      alert("Digite um CEP válido com 8 números.")
      return
    }

    try {
      setCepLoading(true)

      const resposta = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`)
      const dadosCep = await resposta.json()

      if (dadosCep.erro) {
        alert("CEP não encontrado.")
        return
      }

      const endereco = [
        dadosCep.logradouro,
        dadosCep.bairro,
        dadosCep.localidade,
        dadosCep.uf,
      ]
        .filter(Boolean)
        .join(", ")

      setLocation(endereco)
    } catch (error) {
      console.error("Erro ao buscar CEP:", error)
      alert("Não foi possível buscar o CEP agora.")
    } finally {
      setCepLoading(false)
    }
  }

  // ---- Navegação ----
  function selecionarMes(mes: number, ano: number) {
    setMesAtual(mes)
    setAnoAtual(ano)

    const ehMesAtual = mes === hoje.getMonth() && ano === hoje.getFullYear()
    const primeiroEvento = eventos
      .filter((evento) => {
        const data = new Date(`${evento.event_date}T00:00:00`)
        return data.getMonth() === mes && data.getFullYear() === ano
      })
      .sort((a, b) => (a.event_date + a.event_time).localeCompare(b.event_date + b.event_time))[0]

    setDiaSelecionado(ehMesAtual ? hojeStr : primeiroEvento?.event_date || ymd(new Date(ano, mes, 1)))
  }

  function navegarMes(deslocamento: number) {
    const destino = new Date(anoAtual, mesAtual + deslocamento, 1)
    selecionarMes(destino.getMonth(), destino.getFullYear())
  }

  function mesAnterior() {
    navegarMes(-1)
  }

  function mesProximo() {
    navegarMes(1)
  }

  function irParaHoje() {
    selecionarMes(hoje.getMonth(), hoje.getFullYear())
  }

  // ---- Métricas ----
  const eventosDoMes = useMemo(
    () =>
      eventos.filter((e) => {
        const d = new Date(e.event_date + "T00:00:00")
        return d.getMonth() === mesAtual && d.getFullYear() === anoAtual
      }),
    [eventos, mesAtual, anoAtual],
  )

  const eventosFuturos = useMemo(
    () =>
      eventos
        .filter((e) => e.event_date >= hojeStr)
        .sort((a, b) => (a.event_date + a.event_time).localeCompare(b.event_date + b.event_time)),
    [eventos, hojeStr],
  )

  const metricas = useMemo(() => {
    const realizadosMes = eventosDoMes.filter((e) => statusParaExibicaoEvento(e) === "realizado").length
    const pendentesMes = eventosDoMes.filter((e) => statusParaExibicaoEvento(e) === "pendente").length
    const escalados = new Set(
      eventosDoMes.flatMap((e) => colaboradoresDoEvento(e.id).map((c) => c.id)),
    ).size
    const faturamento = eventosDoMes.reduce((total, evento) => total + Number(evento.fee || 0), 0)

    return {
      totalMes: eventosDoMes.length,
      realizadosMes,
      pendentesMes,
      escalados,
      faturamento,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventosDoMes, eventCollaborators, colaboradores, eventos])

  const eventosDoDiaSelecionado = eventosDoDia(diaSelecionado)

  return (
    <ProtectedRoute modulo="agenda">
      <PlanProtectedRoute modulo="agenda">
        <AppLayout>
          {/* ===== HEADER ===== */}
          <div style={isMobile ? mobileHeaderRow : headerRow}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div style={headerIconBox}>
                <CalendarDays size={24} />
              </div>
              <div>
                <h1 style={pageTitle}>Agenda</h1>
                <p style={pageSubtitle}>Organize seus shows, compromissos e equipe.</p>
              </div>
            </div>

            <div style={isMobile ? mobileHeaderActions : { display: "flex", alignItems: "center", gap: 10 }}>
              <div style={datePill}>
                <CalendarDays size={16} />
                {hoje.getDate()} de {meses[hoje.getMonth()]}, {hoje.getFullYear()}
              </div>
            </div>
          </div>

          {/* ===== TOOLBAR ===== */}
          <div style={isMobile ? mobileToolbarRow : toolbarRow}>
            <div style={monthToolbarGroup}>
              <div style={monthNavigator}>
                <button onClick={mesAnterior} style={navArrow} aria-label="Mês anterior">
                  <ChevronLeft size={18} />
                </button>
                <div style={monthCurrentLabel} aria-live="polite">
                  <CalendarDays size={16} color="#A78BFA" />
                  <span>{meses[mesAtual]} de {anoAtual}</span>
                </div>
                <button onClick={mesProximo} style={navArrow} aria-label="Próximo mês">
                  <ChevronRight size={18} />
                </button>
              </div>
              <button onClick={irParaHoje} style={todayButton}>
                Hoje
              </button>
            </div>

            <div style={toolbarActions}>
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setDataNovaEtiqueta(diaSelecionado || hojeStr)}
                style={newLabelButton}
              >
                <Tag size={16} aria-hidden="true" />
                Adicionar Etiqueta
              </button>
              <button
                type="button"
                onClick={abrirNovoEvento}
                style={{ ...primaryButton, justifyContent: "center" }}
              >
                <Plus size={17} aria-hidden="true" />
                Novo Evento
              </button>
            </div>
          </div>

          {dataNovaEtiqueta && (
            <AgendaDateLabels
              date={dataNovaEtiqueta}
              onClose={() => setDataNovaEtiqueta(null)}
              onChange={() => setVersaoEtiquetas((versao) => versao + 1)}
            />
          )}

          {/* ===== MÉTRICAS ===== */}
          <div style={isMobile ? mobileMetricsGrid : metricsGrid}>
            <MetricCard
              icon={<CalendarCheck size={20} />}
              tint="#8B35FF"
              value={String(metricas.totalMes)}
              label="Eventos Este Mês"
              trend="+20% vs Maio"
            />
            <MetricCard
              icon={<Mic2 size={20} />}
              tint="#22C55E"
              value={String(metricas.realizadosMes)}
              label="Shows Realizados"
              trend="Automático após a data"
              trendPlain
            />
            <MetricCard
              icon={<CalendarRange size={20} />}
              tint="#F59E0B"
              value={String(metricas.pendentesMes)}
              label="Pendentes"
              trend="Aguardando sinal"
              trendPlain
            />
            <MetricCard
              icon={<Users size={20} />}
              tint="#EC4899"
              value={String(metricas.escalados)}
              label="Colaboradores Escalados"
              trend="Equipe do mês"
              trendPlain
            />
            <MetricCard
              icon={<DollarSign size={20} />}
              tint="#22C55E"
              value={formatarMoeda(metricas.faturamento)}
              label="Faturamento Previsto"
              trend="Valor bruto do mês"
              trendPlain
            />
          </div>

          {/* ===== CONTEÚDO PRINCIPAL ===== */}
          <div style={isMobile ? mobileMainGrid : mainGrid}>
            {/* Coluna esquerda */}
            <div style={{ display: "flex", flexDirection: "column", gap: 18, minWidth: 0 }}>
              <div style={isMobile ? mobileCalendarCard : calendarCard}>
                <div style={isMobile ? mobileWeekHeader : weekHeader}>
                  {diasSemana.map((d) => (
                    <div key={d} style={weekHeaderCell}>
                      {d}
                    </div>
                  ))}
                </div>
                <div style={isMobile ? mobileMonthGrid : monthGrid}>
                  {diasCalendario.map((dia, idx) => {
                    if (dia === null) return <div key={`v-${idx}`} style={emptyCell} />
                    const dataStr = formatarData(dia)
                    const doDia = eventosDoDia(dataStr)
                    const ehHoje = dataStr === hojeStr
                    const selecionado = dataStr === diaSelecionado
                    const primeiro = doDia[0]
                    const etiquetas = etiquetasPorDia.get(dataStr) ?? []
                    const etiquetasVisiveis = etiquetas.slice(0, 2)
                    return (
                      <button
                        key={dataStr}
                        onClick={() => {
                          jaAutoSelecionou.current = true
                          setDiaSelecionado(dataStr)
                        }}
                        style={{
                          ...(isMobile ? mobileDayCell : dayCell),
                          ...(selecionado ? dayCellSelected : {}),
                        }}
                      >
                        <span style={dayHeading}>
                          <span style={{ ...dayNumber, flexShrink: 0, ...(ehHoje ? dayNumberToday : {}) }}>{dia}</span>
                          {etiquetasVisiveis.length > 0 && (
                            <span style={calendarLabelSlot}>
                              <span
                                title={etiquetas.map((item) => `${agendaLabelKinds[item.kind].label}: ${item.title}`).join("\n")}
                                style={calendarLabelStack}
                              >
                                {etiquetasVisiveis.map((etiqueta) => (
                                  <span
                                    key={etiqueta.id}
                                    style={{
                                      ...calendarLabel,
                                      background: agendaLabelBackground(etiqueta.kind, etiqueta.color),
                                      fontSize: `clamp(8px, ${145 / Math.max(1, etiqueta.title.length)}cqi, 10px)`,
                                      lineHeight: etiquetasVisiveis.length === 2 ? "11px" : "15px",
                                    }}
                                  >
                                    {etiqueta.title}
                                  </span>
                                ))}
                              </span>
                            </span>
                          )}
                        </span>
                        {primeiro && (
                          <div
                            onClick={(ev) => {
                              ev.stopPropagation()
                              abrirDetalhes(primeiro)
                            }}
                            style={{ ...eventChip, borderLeft: `3px solid ${getStageConfig(statusParaExibicaoEvento(primeiro)).color}` }}
                          >
                            <div style={chipTime}>{primeiro.event_time}</div>
                            <div style={chipTitle}>{primeiro.show_format || primeiro.event_type || primeiro.title.replace(/^Show - /, "")}</div>
                            <span
                              style={{
                                ...statusBadge,
                                background: getStageConfig(statusParaExibicaoEvento(primeiro)).soft,
                                color: getStageConfig(statusParaExibicaoEvento(primeiro)).color,
                              }}
                            >
                              {getStageConfig(statusParaExibicaoEvento(primeiro)).label}
                            </span>
                          </div>
                        )}
                        {doDia.length > 1 && (
                          <span style={maisEventos}>+{doDia.length - 1} evento{doDia.length - 1 > 1 ? "s" : ""}</span>
                        )}
                      </button>
                    )
                  })}
                </div>

                {/* Legenda */}
                <div style={legendaRow}>
                  {EVENT_STAGE_ORDER.map((s) => {
                    const cfg = getStageConfig(s)
                    return (
                      <div key={s} style={legendaItem}>
                        <span style={{ ...legendaDot, background: cfg.color }} />
                        {cfg.label}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Próximos eventos */}
              <div style={panelCard}>
                <div style={panelHeader}>
                  <div style={isMobile ? mobileHeaderActions : { display: "flex", alignItems: "center", gap: 10 }}>
                    <CalendarRange size={18} color="#00AAFF" />
                    <h2 style={panelTitle}>Próximos Eventos</h2>
                  </div>
                  <button style={verTodosBtn}>
                    Ver todos <ArrowRight size={14} />
                  </button>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {eventosFuturos.slice(0, 4).map((ev) => (
                    <EventoLinha
                      key={ev.id}
                      evento={ev}
                      colaboradores={colaboradoresDoEvento(ev.id)}
                      onDetalhes={() => abrirDetalhes(ev)}
                    />
                  ))}
                  {eventosFuturos.length === 0 && (
                    <p style={{ color: "#94A3B8", padding: 12 }}>Nenhum evento futuro agendado.</p>
                  )}
                </div>
              </div>
            </div>

            {/* Coluna direita */}
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {/* Eventos do dia */}
              <div style={panelCard}>
                <div style={panelHeader}>
                  <div style={isMobile ? mobileHeaderActions : { display: "flex", alignItems: "center", gap: 10 }}>
                    <CalendarCheck size={18} color="#8B35FF" />
                    <div>
                      <h2 style={panelTitle}>Eventos do Dia</h2>
                      <p style={panelSub}>
                        {new Date(diaSelecionado + "T00:00:00").getDate()} de{" "}
                        {meses[new Date(diaSelecionado + "T00:00:00").getMonth()]}
                      </p>
                    </div>
                  </div>
                  <span style={countBadge}>{eventosDoDiaSelecionado.length}</span>
                </div>

                {diaSelecionado && (
                  <AgendaDateLabels
                    key={diaSelecionado}
                    date={diaSelecionado}
                    labels={etiquetasPorDia.get(diaSelecionado) ?? []}
                    loading={!etiquetasCarregadas}
                    loadError={etiquetasCarregadas && consultaEtiquetas.erro}
                    onChange={() => setVersaoEtiquetas((versao) => versao + 1)}
                  />
                )}

                <div style={eventosDoDiaList}>
                  {eventosDoDiaSelecionado.length === 0 && (
                    <p style={emptyDayText}>
                      Nenhum evento nesta data. Selecione outro dia no calendário.
                    </p>
                  )}

                  {eventosDoDiaSelecionado.map((ev) => {
                    const cfg = getStageConfig(statusParaExibicaoEvento(ev))
                    return (
                      <div key={ev.id} style={isMobile ? mobileEventoDoDiaCardPremium : eventoDoDiaCardPremium}>
                        <div style={eventoDoDiaTopRow}>
                          <div style={eventoDoDiaTitleGroup}>
                            <span style={{ ...horaDot, background: cfg.color }} />

                            <div style={{ minWidth: 0 }}>
                              <p style={eventoDoDiaTitulo}>
                                {ev.event_time} · {ev.show_format || ev.event_type || ev.title.replace(/^Show - /, "")}
                              </p>
                              <p style={eventoDoDiaCliente}>{ev.client_name}</p>
                              <p style={eventoDoDiaLocal}>{ev.location}</p>
                              {producaoDoEvento(ev.id) && (
                                <span style={productionLinkedBadge}>
                                  <ClipboardCheck size={12} /> Produção vinculada
                                </span>
                              )}
                            </div>
                          </div>

                          <button style={miniIconBtn} aria-label="Mais opções" onClick={() => abrirDetalhes(ev)}>
                            <MoreVertical size={16} />
                          </button>
                        </div>

                        <div style={eventoDoDiaMetaRow}>
                          <span style={{ ...statusBadge, background: cfg.soft, color: cfg.color }}>
                            {cfg.label}
                          </span>

                          <AvatarStack pessoas={colaboradoresDoEvento(ev.id)} />
                        </div>

                        <div style={eventoDoDiaActionsGrid}>
                          <button style={acaoButton} onClick={() => abrirDetalhes(ev)}>
                            <Eye size={14} /> Detalhes
                          </button>

                          <button style={acaoButton} onClick={() => gerarContrato(ev)}>
                            <FileText size={14} /> Contrato
                          </button>

                          <button style={acaoButton} onClick={() => abrirMovimentacao(ev)}>
                            <Wallet size={14} /> Receita
                          </button>

                          <button
                            style={{ ...acaoButton, ...acaoWhatsappButton }}
                            onClick={() => enviarWhatsAppConfirmacao(ev)}
                          >
                            <MessageCircle size={14} /> WhatsApp
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Cadastro de evento em modal */}
              {formModalAberto && (
                <div style={modalOverlay} onClick={fecharModalEvento}>
                  <div
                    className="giba-agenda-modal-card"
                    style={isMobile ? mobileModalCard : modalFormCard}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <div style={modalFormHeader}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <Plus size={19} color="#00AAFF" />
                        <div>
                          <h2 style={panelTitle}>{editandoId ? "Editar Evento" : "Novo Evento"}</h2>
                          <p style={panelSub}>Preencha as informações do compromisso.</p>
                        </div>
                      </div>
                      <button type="button" onClick={fecharModalEvento} style={miniIconBtn} aria-label="Fechar">
                        <X size={18} />
                      </button>
                    </div>

                    <form onSubmit={salvarEvento} style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 18 }}>
                    <Campo label="Cliente">
                      <SearchSelect
                        value={clientName}
                        placeholder="Busque ou selecione o cliente"
                        options={clientes.map((c) => ({ value: c.nome, label: c.nome }))}
                        onChange={setClientName}
                      />
                    </Campo>

                    <Campo label="Tipo de Evento">
                      <DropdownSelect
                        value={eventType}
                        options={tipoEventoOptions}
                        onChange={setEventType}
                      />
                    </Campo>

                    <Campo label="Formato do Show">
                      <SearchSelect
                        value={showFormat}
                        placeholder="Busque ou selecione o formato"
                        options={formatos.map((f) => ({ value: f.nome, label: f.nome }))}
                        onChange={setShowFormat}
                      />
                    </Campo>

                    <Campo label="Status do Evento">
                      <DropdownSelect
                        value={eventStatusManual}
                        options={statusEventoOptions}
                        onChange={setEventStatusManual}
                      />
                    </Campo>

                    <Campo label="CEP do Evento">
                      <div style={isMobile ? mobileCepGrid : { display: "grid", gridTemplateColumns: "1fr auto", gap: 10 }}>
                        <input
                          value={cep}
                          onChange={(e) => setCep(limparCep(e.target.value))}
                          placeholder="Digite o CEP"
                          inputMode="numeric"
                          style={inputStyle}
                        />
                        <button
                          type="button"
                          onClick={buscarCep}
                          style={cepButtonStyle}
                          disabled={cepLoading}
                        >
                          {cepLoading ? "Buscando..." : "Buscar CEP"}
                        </button>
                      </div>
                    </Campo>

                    <Campo label="Endereço do Evento">
                      <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Endereço preenchido pelo CEP ou manualmente" style={inputStyle} />
                    </Campo>

                    <Campo label="Número">
                      <input value={numeroEndereco} onChange={(e) => setNumeroEndereco(e.target.value)} placeholder="Número do local" style={inputStyle} />
                    </Campo>

                    <div style={isMobile ? mobileFormTwoGrid : { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                      <Campo label="Data">
                        <input type="date" value={diaSelecionado} onChange={(e) => setDiaSelecionado(e.target.value)} style={inputStyle} />
                      </Campo>
                      <Campo label="Hora">
                        <input type="time" value={eventTime} onChange={(e) => setEventTime(e.target.value)} style={inputStyle} />
                      </Campo>
                    </div>

                    <div style={isMobile ? mobileFormTwoGrid : { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                      <Campo label="Duração">
                        <input value={showDuration} onChange={(e) => setShowDuration(e.target.value)} placeholder="Ex: 2 horas" style={inputStyle} />
                      </Campo>
                      <Campo label="Cachê (R$)">
                        <input
                          value={fee}
                          onChange={(e) => setFee(formatarValorDigitado(e.target.value))}
                          onBlur={() => {
                            if (fee) setFee(formatarValorParaCampo(fee))
                          }}
                          placeholder="0,00"
                          inputMode="decimal"
                          style={inputStyle}
                        />
                      </Campo>
                    </div>

                    <Campo label="Forma de Pagamento">
                      <DropdownSelect
                        value={paymentFormat}
                        options={pagamentoOptions}
                        onChange={setPaymentFormat}
                      />
                    </Campo>

                    {colaboradores.length > 0 && (
                      <Campo label="Colaboradores">
                        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
                          {colaboradores.map((c) => (
                            <label key={c.id} style={checkboxRow}>
                              <input
                                type="checkbox"
                                checked={colaboradoresSelecionados.includes(c.id)}
                                onChange={() => alternarColaborador(c.id)}
                                style={{ accentColor: "#8B35FF", width: 16, height: 16 }}
                              />
                              {c.nome} <span style={{ color: "#64748B" }}>— {c.funcao}</span>
                            </label>
                          ))}
                        </div>
                      </Campo>
                    )}

                    <Campo label="Observações">
                      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Detalhes do evento..." style={{ ...inputStyle, resize: "vertical" }} />
                    </Campo>

                    <div style={isMobile ? mobileFormActions : { display: "flex", gap: 10 }}>
                      <button type="button" onClick={fecharModalEvento} style={{ ...ghostButton, flex: 1, justifyContent: "center" }}>
                        Cancelar
                      </button>
                      <button type="submit" style={{ ...primaryButton, flex: 1, justifyContent: "center" }}>
                        {editandoId ? "Salvar alterações" : "Continuar cadastro"}
                      </button>
                    </div>
                    </form>
                  </div>
                </div>
              )}

              {/* Dica GIBA */}
              <div style={dicaCard}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                  <Lightbulb size={18} color="#F59E0B" />
                  <h2 style={panelTitle}>Dica GIBA</h2>
                </div>
                <p style={{ margin: 0, color: "#CBD5E1", fontSize: 13, lineHeight: 1.5 }}>
                  Você possui <strong style={{ color: "#fff" }}>{metricas.pendentesMes} eventos pendentes</strong> aguardando confirmação de sinal.
                </p>
                <button style={{ ...ghostButton, marginTop: 12, display: "flex", alignItems: "center", gap: 8 }}>
                  Ver eventos pendentes <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* ===== MODAL DETALHES ===== */}
          {eventoSelecionado && (
            <div style={modalOverlay} onClick={() => setEventoSelecionado(null)}>
              <div className="giba-agenda-modal-card" style={isMobile ? mobileModalCard : modalCard} onClick={(e) => e.stopPropagation()}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
                  <div>
                    <span
                      style={{
                        ...statusBadge,
                        background: getStageConfig(statusParaExibicaoEvento(eventoSelecionado)).soft,
                        color: getStageConfig(statusParaExibicaoEvento(eventoSelecionado)).color,
                      }}
                    >
                      {getStageConfig(statusParaExibicaoEvento(eventoSelecionado)).label}
                    </span>
                    <h2 style={{ margin: "10px 0 0", fontSize: 20, fontWeight: 900 }}>
                      {eventoSelecionado.title.replace(/^Show - /, "")}
                    </h2>
                    <p style={{ margin: "4px 0 0", color: "#94A3B8", fontSize: 13 }}>{eventoSelecionado.client_name}</p>
                  </div>
                  <button onClick={() => setEventoSelecionado(null)} style={miniIconBtn} aria-label="Fechar">
                    <X size={18} />
                  </button>
                </div>

                <div style={isMobile ? mobileModalInfoGrid : { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
                  <InfoLinha icon={<CalendarDays size={16} />} label="Data" valor={new Date(eventoSelecionado.event_date + "T00:00:00").toLocaleDateString("pt-BR")} />
                  <InfoLinha icon={<Clock size={16} />} label="Horário" valor={`${eventoSelecionado.event_time} · ${eventoSelecionado.show_duration}`} />
                  <InfoLinha icon={<MapPin size={16} />} label="Local" valor={eventoSelecionado.location || "—"} />
                  <InfoLinha icon={<Mic2 size={16} />} label="Formato" valor={eventoSelecionado.show_format || "—"} />
                  <InfoLinha icon={<DollarSign size={16} />} label="Cachê" valor={formatarMoeda(eventoSelecionado.fee || 0)} />
                  <InfoLinha icon={<Wallet size={16} />} label="Pagamento" valor={eventoSelecionado.payment_format} />
                </div>

                <div style={statusControlBox}>
                  <p style={statusControlTitle}>ALTERAR STATUS</p>
                  <div style={statusActionsGrid}>
                    {statusEventoOptions.map((status) => {
                      const ativo = statusParaExibicaoEvento(eventoSelecionado) === status.value
                      const cfg = getStageConfig(status.value)

                      return (
                        <button
                          key={status.value}
                          type="button"
                          onClick={() => atualizarStatusEvento(eventoSelecionado, status.value as "pendente" | "proximo" | "realizado")}
                          style={{
                            ...statusActionButton,
                            ...(ativo
                              ? {
                                  background: cfg.soft,
                                  color: cfg.color,
                                  border: `1px solid ${cfg.color}`,
                                }
                              : {}),
                          }}
                        >
                          <span style={{ ...legendaDot, background: cfg.color }} />
                          {status.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {(() => {
                  const receitas = receitasDoEvento(eventoSelecionado.id)
                  const totalRecebido = totalReceitasDoEvento(eventoSelecionado.id)
                  const totalDespesas = totalDespesasDoEvento(eventoSelecionado.id)
                  const totalEvento = Number(eventoSelecionado.fee || 0)
                  const faltaReceber = Math.max(totalEvento - totalRecebido, 0)

                  return (
                    <div style={receitasEventoBox}>
                      <div style={receitasEventoHeader}>
                        <div>
                          <p style={receitasEventoTitle}>HISTÓRICO FINANCEIRO</p>
                          <p style={receitasEventoSubtitle}>Entradas e despesas lançadas para este evento.</p>
                        </div>
                        <div style={receitasResumoGrid}>
                          <div style={receitasResumoItem}>
                            <span style={receitasResumoLabel}>Recebido</span>
                            <strong style={{ ...receitasResumoValor, color: "#37E884" }}>{formatarMoeda(totalRecebido)}</strong>
                          </div>
                          <div style={receitasResumoItem}>
                            <span style={receitasResumoLabel}>Despesas</span>
                            <strong style={{ ...receitasResumoValor, color: totalDespesas > 0 ? "#FF5B8A" : "#94A3B8" }}>{formatarMoeda(totalDespesas)}</strong>
                          </div>
                          <div style={receitasResumoItem}>
                            <span style={receitasResumoLabel}>Falta</span>
                            <strong style={{ ...receitasResumoValor, color: faltaReceber > 0 ? "#FFB454" : "#37E884" }}>{formatarMoeda(faltaReceber)}</strong>
                          </div>
                        </div>
                      </div>

                      {receitas.length === 0 ? (
                        <p style={receitasVazioText}>Nenhuma movimentação financeira lançada para este evento.</p>
                      ) : (
                        <div style={receitasLista}>
                          {receitas.map((receita) => (
                            <div key={receita.id} style={receitaItem}>
                              <div style={{ minWidth: 0 }}>
                                <p style={receitaDescricao}>{receita.description || receita.category || "Receita do evento"}</p>
                                <p style={receitaMeta}>
                                  {(receita.type || "Movimentação")} · {(receita.category || "Outros")} · {receita.status || "Sem status"} · {receita.payment_date ? new Date(`${receita.payment_date}T00:00:00`).toLocaleDateString("pt-BR") : new Date(receita.created_at).toLocaleDateString("pt-BR")}
                                </p>
                              </div>
                              {(() => {
                                const tipoNormalizado = normalizarTexto(receita.type || "")
                                const saida = tipoNormalizado === "saida" || tipoNormalizado === "despesa"

                                return (
                              <strong
                                style={{
                                  ...receitaValor,
                                      color: saida ? "#FF5B8A" : "#37E884",
                                }}
                              >
                                    {saida ? "-" : ""}
                                {formatarMoeda(Number(receita.amount || 0))}
                              </strong>
                                )
                              })()}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })()}

                <div style={{ marginBottom: 16 }}>
                  <p style={{ margin: "0 0 8px", color: "#94A3B8", fontSize: 12, fontWeight: 700 }}>EQUIPE ESCALADA</p>
                  <AvatarStack pessoas={colaboradoresDoEvento(eventoSelecionado.id)} mostrarNomes />
                </div>

                {eventoSelecionado.notes && (
                  <div style={notasBox}>
                    <p style={{ margin: 0, color: "#CBD5E1", fontSize: 13 }}>{eventoSelecionado.notes}</p>
                  </div>
                )}

                <div style={isMobile ? mobileModalActionsGrid : { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 18 }}>
                  {producaoDoEvento(eventoSelecionado.id) && (
                    <button onClick={() => { window.location.href = `/producao/${producaoDoEvento(eventoSelecionado.id)?.id}` }} style={{ ...primaryButton, justifyContent: "center" }}>
                      <ClipboardCheck size={16} /> Abrir produção
                    </button>
                  )}
                  <button onClick={() => gerarContrato(eventoSelecionado)} style={{ ...primaryButton, justifyContent: "center" }}>
                    <FileText size={16} /> Gerar contrato
                  </button>
                  <button onClick={() => abrirMovimentacao(eventoSelecionado)} style={{ ...ghostButton, justifyContent: "center", display: "flex", alignItems: "center", gap: 8 }}>
                    <Wallet size={16} /> Lançar receita
                  </button>
                  <button onClick={() => enviarWhatsAppConfirmacao(eventoSelecionado)} style={{ ...ghostButton, justifyContent: "center", display: "flex", alignItems: "center", gap: 8 }}>
                    <MessageCircle size={16} /> Confirmar WhatsApp
                  </button>
                  <button onClick={() => editarEvento(eventoSelecionado)} style={{ ...ghostButton, justifyContent: "center", display: "flex", alignItems: "center", gap: 8 }}>
                    Editar evento
                  </button>
                  <button onClick={() => excluirEvento(eventoSelecionado.id)} style={dangerButton}>
                    Excluir
                  </button>
                  <button onClick={() => abrirLocalizacao(eventoSelecionado.location)} style={locationButton}>
                    <MapPin size={16} /> Localização
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ===== MODAL MOVIMENTAÇÃO FINANCEIRA ===== */}
          {eventoMovimentacao && (
            <div style={financeModalOverlay} onClick={fecharMovimentacao}>
              <div
                className="giba-agenda-modal-card"
                style={isMobile ? mobileFinanceModalCard : financeModalCard}
                onClick={(e) => e.stopPropagation()}
              >
                <div style={modalFormHeader}>
                  <div>
                    <p style={financeModalEyebrow}>FINANCEIRO DO EVENTO</p>
                    <h2 style={financeModalTitle}>Adicionar Receita ou Despesa</h2>
                    <p style={financeModalSubtitle}>
                      {eventoMovimentacao.client_name} · {new Date(`${eventoMovimentacao.event_date}T00:00:00`).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  <button type="button" onClick={fecharMovimentacao} style={miniIconBtn} aria-label="Fechar">
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={salvarMovimentacaoEvento}>
                  <div style={financeTypeToggle}>
                    <button
                      type="button"
                      onClick={() => alterarTipoMovimentacao("Entrada")}
                      style={{
                        ...financeTypeButton,
                        ...(tipoMovimentacao === "Entrada" ? financeTypeButtonIncome : {}),
                      }}
                    >
                      <DollarSign size={17} /> Receita
                    </button>
                    <button
                      type="button"
                      onClick={() => alterarTipoMovimentacao("Saída")}
                      style={{
                        ...financeTypeButton,
                        ...(tipoMovimentacao === "Saída" ? financeTypeButtonExpense : {}),
                      }}
                    >
                      <Wallet size={17} /> Despesa
                    </button>
                  </div>

                  <div style={isMobile ? mobileFinanceFormGrid : financeFormGrid}>
                    <Campo label="Categoria">
                      <DropdownSelect
                        value={categoriaMovimentacao}
                        placeholder="Selecione a categoria"
                        options={(tipoMovimentacao === "Entrada" ? categoriasReceita : categoriasDespesa).map((categoria) => ({
                          value: categoria,
                          label: categoria,
                        }))}
                        onChange={(categoria) => {
                          setCategoriaMovimentacao(categoria)
                          if (categoria !== "Colaboradores") {
                            setColaboradorMovimentacaoId("")
                            if (tipoMovimentacao === "Saída") setFavorecidoMovimentacao("")
                          }
                        }}
                      />
                    </Campo>

                    <Campo label="Valor (R$)">
                      <input
                        value={valorMovimentacao}
                        onChange={(e) => setValorMovimentacao(formatarValorDigitado(e.target.value))}
                        onBlur={() => {
                          if (valorMovimentacao) setValorMovimentacao(formatarValorParaCampo(valorMovimentacao))
                        }}
                        placeholder="0,00"
                        inputMode="decimal"
                        style={inputStyle}
                      />
                    </Campo>

                    {tipoMovimentacao === "Saída" && categoriaMovimentacao === "Colaboradores" && (
                      <div style={financeWideField}>
                        <Campo label="Colaborador">
                          <SearchSelect
                            value={colaboradorMovimentacaoId}
                            placeholder="Busque ou selecione o colaborador"
                            options={colaboradores.map((colaborador) => ({
                              value: colaborador.id,
                              label: `${colaborador.nome}${colaborador.funcao ? ` — ${colaborador.funcao}` : ""}`,
                            }))}
                            onChange={(id) => {
                              setColaboradorMovimentacaoId(id)
                              const colaborador = colaboradores.find((item) => item.id === id)
                              if (colaborador) setFavorecidoMovimentacao(colaborador.nome)
                            }}
                          />
                        </Campo>
                      </div>
                    )}

                    <div style={financeWideField}>
                      <Campo label="Descrição">
                        <input
                          value={descricaoMovimentacao}
                          onChange={(e) => setDescricaoMovimentacao(e.target.value)}
                          placeholder={tipoMovimentacao === "Entrada" ? "Descrição da receita" : "Descrição da despesa"}
                          style={inputStyle}
                        />
                      </Campo>
                    </div>

                    <Campo label={tipoMovimentacao === "Entrada" ? "Cliente" : "Favorecido"}>
                      <input
                        value={favorecidoMovimentacao}
                        onChange={(e) => setFavorecidoMovimentacao(e.target.value)}
                        placeholder={tipoMovimentacao === "Entrada" ? "Nome do cliente" : "Nome do favorecido"}
                        style={inputStyle}
                      />
                    </Campo>

                    <Campo label="Forma de Pagamento">
                      <DropdownSelect
                        value={formaPagamentoMovimentacao}
                        options={formasPagamento.map((forma) => ({ value: forma, label: forma }))}
                        onChange={setFormaPagamentoMovimentacao}
                      />
                    </Campo>

                    <Campo label="Data do Pagamento">
                      <input
                        type="date"
                        value={dataMovimentacao}
                        onChange={(e) => setDataMovimentacao(e.target.value)}
                        style={inputStyle}
                      />
                    </Campo>

                    <div style={financeWideField}>
                      <Campo label="Notas (Opcional)">
                        <textarea
                          value={notasMovimentacao}
                          onChange={(e) => setNotasMovimentacao(e.target.value)}
                          placeholder="Observações adicionais..."
                          rows={3}
                          style={{ ...inputStyle, resize: "vertical" }}
                        />
                      </Campo>
                    </div>
                  </div>

                  {erroMovimentacao && <p style={financeErrorMessage}>{erroMovimentacao}</p>}

                  <div style={isMobile ? mobileFormActions : financeModalActions}>
                    <button type="button" onClick={fecharMovimentacao} disabled={salvandoMovimentacao} style={{ ...ghostButton, flex: 1, justifyContent: "center" }}>
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={salvandoMovimentacao}
                      style={{ ...primaryButton, flex: 1, justifyContent: "center", opacity: salvandoMovimentacao ? 0.65 : 1 }}
                    >
                      {salvandoMovimentacao ? "Salvando..." : tipoMovimentacao === "Entrada" ? "Salvar receita" : "Salvar despesa"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <style jsx global>{`
            .giba-agenda-modal-card {
              scrollbar-width: none;
              -ms-overflow-style: none;
            }

            .giba-agenda-modal-card::-webkit-scrollbar {
              width: 0;
              height: 0;
              display: none;
            }
          `}</style>

          <WhatsAppMessageModal
            open={Boolean(whatsappEvento)}
            onOpenChange={(open) => !open && fecharModalWhatsapp()}
            contextType="evento"
            messageType="confirmacao_evento"
            recipient={whatsappEvento ? {
              id: buscarClienteDoEvento(whatsappEvento)?.id,
              name: whatsappEvento.client_name,
              phone: buscarClienteDoEvento(whatsappEvento)?.celular || buscarClienteDoEvento(whatsappEvento)?.telefone || "",
            } : undefined}
            event={whatsappEvento ? {
              id: whatsappEvento.id,
              name: whatsappEvento.title || whatsappEvento.event_type,
              date: whatsappEvento.event_date,
              time: whatsappEvento.event_time,
              format: whatsappEvento.show_format || whatsappEvento.event_type,
              location: whatsappEvento.location,
              fee: whatsappEvento.fee,
              paymentType: whatsappEvento.payment_format,
              status: whatsappEvento.status,
            } : undefined}
          />

        </AppLayout>
      </PlanProtectedRoute>
    </ProtectedRoute>
  )
}

/* ===================== SUBCOMPONENTES ===================== */

function MetricCard({
  icon,
  tint,
  value,
  label,
  trend,
  trendPlain,
}: {
  icon: React.ReactNode
  tint: string
  value: string
  label: string
  trend: string
  trendPlain?: boolean
}) {
  return (
    <div style={metricCard}>
      <div style={{ ...metricIcon, background: `${tint}22`, color: tint }}>{icon}</div>
      <div style={{ minWidth: 0 }}>
        <p style={{ ...metricValue, ...(String(value).startsWith("R$") ? metricMoneyValue : {}) }}>{value}</p>
        <p style={metricLabel}>{label}</p>
        <p style={{ ...metricTrend, color: trendPlain ? "#94A3B8" : "#22C55E" }}>
          {!trendPlain && <TrendingUp size={13} />}
          {trend}
        </p>
      </div>
    </div>
  )
}

function EventoLinha({
  evento,
  colaboradores,
  onDetalhes,
}: {
  evento: Evento
  colaboradores: Colaborador[]
  onDetalhes: () => void
}) {
  const cfg = getStageConfig(statusParaExibicaoEvento(evento))
  const d = new Date(evento.event_date + "T00:00:00")
  return (
    <div style={eventoLinha}>
      <div style={dataChip}>
        <span style={{ fontSize: 18, fontWeight: 900, lineHeight: 1 }}>{d.getDate()}</span>
        <span style={{ fontSize: 10, textTransform: "uppercase", color: "#94A3B8", fontWeight: 800 }}>
          {meses[d.getMonth()].slice(0, 3)}
        </span>
      </div>
      <span style={{ color: "#94A3B8", fontSize: 13, fontWeight: 700, minWidth: 44 }}>{evento.event_time}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontWeight: 800, fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {evento.title.replace(/^Show - /, "")}
        </p>
        <p style={{ margin: "3px 0 0", color: "#94A3B8", fontSize: 12 }}>{evento.location}</p>
      </div>
      <span style={{ ...statusBadge, background: cfg.soft, color: cfg.color }}>{cfg.label}</span>
      <AvatarStack pessoas={colaboradores} />
      <span style={{ fontWeight: 900, fontSize: 14, minWidth: 96, textAlign: "right" }}>{formatarMoeda(evento.fee || 0)}</span>
      <button onClick={onDetalhes} style={detalhesBtn}>
        Ver detalhes
      </button>
    </div>
  )
}

function AvatarStack({ pessoas, mostrarNomes }: { pessoas: Colaborador[]; mostrarNomes?: boolean }) {
  const visiveis = pessoas.slice(0, 3)
  const resto = pessoas.length - visiveis.length
  if (pessoas.length === 0) return <span style={{ color: "#64748B", fontSize: 12 }}>Sem equipe</span>
  return (
    <div style={{ display: "flex", alignItems: "center", gap: mostrarNomes ? 10 : 0 }}>
      <div style={{ display: "flex" }}>
        {visiveis.map((p, i) => (
          <div key={p.id} style={{ ...avatarCircle, marginLeft: i === 0 ? 0 : -8 }} title={p.nome}>
            {iniciais(p.nome)}
          </div>
        ))}
        {resto > 0 && <div style={{ ...avatarCircle, marginLeft: -8, background: "#1E293B" }}>+{resto}</div>}
      </div>
      {mostrarNomes && (
        <span style={{ color: "#CBD5E1", fontSize: 12 }}>
          {pessoas.map((p) => p.nome.split(" ")[0]).join(", ")}
        </span>
      )}
    </div>
  )
}

function SearchSelect({
  value,
  options,
  onChange,
  placeholder,
}: {
  value: string
  options: Array<{ value: string; label: string }>
  onChange: (value: string) => void
  placeholder: string
}) {
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState("")
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    function fecharAoClicarFora(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setTerm("")
      }
    }

    function fecharComEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false)
        setTerm("")
      }
    }

    document.addEventListener("pointerdown", fecharAoClicarFora)
    document.addEventListener("keydown", fecharComEscape)
    return () => {
      document.removeEventListener("pointerdown", fecharAoClicarFora)
      document.removeEventListener("keydown", fecharComEscape)
    }
  }, [open])

  const filtradas = options.filter((option) =>
    option.label.toLowerCase().includes(term.toLowerCase()),
  )

  const labelSelecionado = options.find((option) => option.value === value)?.label || value

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((atual) => !atual)}
        style={selectTriggerStyle}
      >
        <span style={{ color: value ? "#FFFFFF" : "#94A3B8" }}>
          {value ? labelSelecionado : placeholder}
        </span>
        <ChevronDown size={16} color="#94A3B8" />
      </button>

      {open && (
        <div style={selectDropdownStyle} role="listbox">
          <input
            autoFocus
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Digite para buscar..."
            style={selectSearchInputStyle}
          />

          <div style={selectOptionsListStyle}>
            {filtradas.length === 0 && (
              <p style={{ margin: 0, padding: "10px 12px", color: "#94A3B8", fontSize: 13 }}>
                Nenhum resultado encontrado.
              </p>
            )}

            {filtradas.map((option) => (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={option.value === value}
                onClick={(event) => {
                  event.stopPropagation()
                  onChange(option.value)
                  setTerm("")
                  setOpen(false)
                }}
                style={{
                  ...selectOptionStyle,
                  ...(option.value === value ? selectOptionActiveStyle : {}),
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function DropdownSelect({
  value,
  options,
  onChange,
  placeholder = "Selecione",
}: {
  value: string
  options: Array<{ value: string; label: string }>
  onChange: (value: string) => void
  placeholder?: string
}) {
  const [open, setOpen] = useState(false)
  const selecionado = options.find((option) => option.value === value)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    function fecharAoClicarFora(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }

    function fecharComEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false)
    }

    document.addEventListener("pointerdown", fecharAoClicarFora)
    document.addEventListener("keydown", fecharComEscape)
    return () => {
      document.removeEventListener("pointerdown", fecharAoClicarFora)
      document.removeEventListener("keydown", fecharComEscape)
    }
  }, [open])

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((atual) => !atual)}
        style={selectTriggerStyle}
      >
        <span style={{ color: selecionado ? "#FFFFFF" : "#94A3B8" }}>{selecionado?.label || placeholder}</span>
        <ChevronDown size={16} color="#94A3B8" />
      </button>

      {open && (
        <div style={selectDropdownStyle} role="listbox">
          <div style={selectOptionsListStyle}>
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={option.value === value}
                onClick={(event) => {
                  event.stopPropagation()
                  onChange(option.value)
                  setOpen(false)
                }}
                style={{
                  ...selectOptionStyle,
                  ...(option.value === value ? selectOptionActiveStyle : {}),
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 12, color: "#94A3B8", fontWeight: 700 }}>{label}</span>
      {children}
    </div>
  )
}

function InfoLinha({ icon, label, valor }: { icon: React.ReactNode; label: string; valor: string }) {
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
      <span style={{ color: "#8B35FF", marginTop: 2 }}>{icon}</span>
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 11, color: "#94A3B8", fontWeight: 700 }}>{label}</p>
        <p style={{ margin: "2px 0 0", fontSize: 13, fontWeight: 700 }}>{valor}</p>
      </div>
    </div>
  )
}

/* ===================== ESTILOS ===================== */

const headerRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 16,
  flexWrap: "wrap",
  marginBottom: 22,
}
const headerIconBox: React.CSSProperties = {
  width: 48,
  height: 48,
  borderRadius: 16,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "linear-gradient(135deg, #8B35FF, #00AAFF)",
  color: "#fff",
  boxShadow: "0 14px 30px rgba(139,53,255,0.30)",
}
const pageTitle: React.CSSProperties = { margin: 0, fontSize: 28, fontWeight: 900, letterSpacing: -0.5 }
const pageSubtitle: React.CSSProperties = { margin: "4px 0 0", color: "#94A3B8", fontSize: 14 }

const datePill: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  padding: "10px 16px",
  borderRadius: 14,
  border: "1px solid rgba(255,255,255,0.10)",
  background: "rgba(255,255,255,0.05)",
  color: "#fff",
  fontSize: 14,
  fontWeight: 700,
}

const toolbarRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 14,
  flexWrap: "wrap",
  marginBottom: 18,
}
const monthToolbarGroup: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  flexWrap: "wrap",
}
const monthNavigator: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "42px minmax(170px, auto) 42px",
  alignItems: "center",
  padding: 4,
  borderRadius: 15,
  border: "1px solid rgba(139,92,246,0.25)",
  background: "linear-gradient(135deg, rgba(139,53,255,0.10), rgba(255,255,255,0.035))",
  boxShadow: "0 10px 28px rgba(2,6,23,0.20)",
}
const navArrow: React.CSSProperties = {
  width: 42,
  height: 40,
  borderRadius: 10,
  border: "none",
  background: "rgba(255,255,255,0.045)",
  color: "#E2E8F0",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
}
const monthCurrentLabel: React.CSSProperties = {
  minHeight: 40,
  padding: "0 14px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 9,
  color: "#FFFFFF",
  fontSize: 14,
  fontWeight: 900,
  textTransform: "capitalize",
  whiteSpace: "nowrap",
}
const ghostButton: React.CSSProperties = {
  padding: "10px 16px",
  borderRadius: 14,
  border: "1px solid rgba(255,255,255,0.10)",
  background: "rgba(255,255,255,0.05)",
  color: "#fff",
  fontSize: 13,
  fontWeight: 700,
  cursor: "pointer",
}
const todayButton: React.CSSProperties = {
  ...ghostButton,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: 48,
  paddingInline: 18,
}
const primaryButton: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  padding: "11px 18px",
  borderRadius: 14,
  border: "none",
  background: "linear-gradient(90deg, #8B35FF, #00AAFF)",
  color: "#fff",
  fontSize: 14,
  fontWeight: 800,
  cursor: "pointer",
  boxShadow: "0 14px 30px rgba(139,53,255,0.30)",
}
const toolbarActions: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8,
}
const newLabelButton: React.CSSProperties = {
  ...primaryButton,
  justifyContent: "center",
  border: "1px solid rgba(255,255,255,0.12)",
  background: "rgba(255,255,255,0.05)",
  boxShadow: "none",
  paddingInline: 12,
}
const dangerButton: React.CSSProperties = {
  padding: "11px 18px",
  borderRadius: 14,
  border: "1px solid rgba(239,68,68,0.35)",
  background: "rgba(239,68,68,0.12)",
  color: "#FCA5A5",
  fontSize: 14,
  fontWeight: 800,
  cursor: "pointer",
}

const locationButton: React.CSSProperties = {
  ...ghostButton,
  justifyContent: "center",
  display: "flex",
  alignItems: "center",
  gap: 8,
  color: "#7DD3FC",
  border: "1px solid rgba(0,170,255,0.35)",
  background: "rgba(0,170,255,0.10)",
}

const metricsGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
  gap: 12,
  marginBottom: 18,
}
const metricCard: React.CSSProperties = {
  display: "flex",
  gap: 10,
  alignItems: "center",
  padding: "14px 14px",
  borderRadius: 20,
  border: "1px solid rgba(255,255,255,0.10)",
  background: "var(--giba-surface, #0c1423)",
  boxShadow: "var(--giba-shadow, 0 18px 45px rgba(0,0,0,0.2))",
}
const metricIcon: React.CSSProperties = {
  width: 40,
  height: 40,
  minWidth: 40,
  borderRadius: 14,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
}
const metricValue: React.CSSProperties = {
  margin: 0,
  fontSize: "clamp(18px, 1.15vw, 21px)",
  lineHeight: 1.1,
  fontWeight: 900,
  letterSpacing: -0.5,
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
}
const metricMoneyValue: React.CSSProperties = {
  fontSize: "clamp(16px, 1vw, 19px)",
  letterSpacing: -0.7,
}
const metricLabel: React.CSSProperties = { margin: "2px 0 0", color: "#94A3B8", fontSize: 12 }
const metricTrend: React.CSSProperties = { margin: "6px 0 0", fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", gap: 4 }

const mainGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 360px",
  gap: 18,
  alignItems: "start",
}

const calendarCard: React.CSSProperties = {
  padding: 18,
  borderRadius: 22,
  border: "1px solid rgba(255,255,255,0.10)",
  background: "rgba(255,255,255,0.04)",
  boxShadow: "0 22px 50px rgba(0,0,0,0.22)",
}
const weekHeader: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
  gap: "8px",
  marginBottom: 8,
};

const monthGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
  gap: "8px",
};
const weekHeaderCell: React.CSSProperties = { textAlign: "center", color: "#94A3B8", fontSize: 12, fontWeight: 800, padding: "4px 0" }
const emptyCell: React.CSSProperties = {
  minHeight: 96,
  borderRadius: 14,
  background: "rgba(255,255,255,0.015)",
  border: "1px solid transparent",
};
const dayCell: React.CSSProperties = {
  minHeight: 96,
  minWidth: 0,
  borderRadius: 14,
  border: "1px solid rgba(255,255,255,0.07)",
  background: "rgba(255,255,255,0.02)",
  padding: 8,
  display: "flex",
  flexDirection: "column",
  gap: 6,
  cursor: "pointer",
  textAlign: "left",
  color: "#fff",
}
const dayHeading: React.CSSProperties = {
  display: "flex",
  gap: 4,
  minWidth: 0,
}
const calendarLabelSlot: React.CSSProperties = {
  position: "relative",
  flex: 1,
  minWidth: 0,
  containerType: "inline-size",
}
// The stack doesn't contribute to the height or width of the calendar cell.
const calendarLabelStack: React.CSSProperties = {
  position: "absolute",
  top: "50%",
  left: 0,
  right: 0,
  transform: "translateY(-50%)",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  justifyItems: "start",
  gap: 1,
}
const calendarLabel: React.CSSProperties = {
  maxWidth: "100%",
  minWidth: 0,
  boxSizing: "border-box",
  overflow: "hidden",
  textOverflow: "ellipsis",
  paddingInline: 3,
  borderRadius: 5,
  color: "#fff",
  fontSize: 10,
  fontWeight: 700,
  whiteSpace: "nowrap",
}
const dayCellSelected: React.CSSProperties = {
  border: "1.5px solid #00AAFF",
  background: "rgba(0,170,255,0.06)",
  boxShadow: "0 0 0 3px rgba(0,170,255,0.12)",
}
const dayNumber: React.CSSProperties = { fontSize: 13, fontWeight: 800, color: "#CBD5E1" }
const dayNumberToday: React.CSSProperties = {
  width: 26,
  height: 26,
  borderRadius: "50%",
  background: "linear-gradient(135deg, #8B35FF, #00AAFF)",
  color: "#fff",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
}
const eventChip: React.CSSProperties = {
  background: "rgba(255,255,255,0.05)",
  borderRadius: 8,
  padding: "5px 7px",
  cursor: "pointer",
}
const chipTime: React.CSSProperties = { fontSize: 11, fontWeight: 800, color: "#fff" }
const chipTitle: React.CSSProperties = {
  fontSize: 11,
  color: "#CBD5E1",
  margin: "1px 0 4px",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
}
const statusBadge: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  padding: "3px 9px",
  borderRadius: 999,
  fontSize: 10,
  fontWeight: 800,
}
const maisEventos: React.CSSProperties = { fontSize: 10, color: "#00AAFF", fontWeight: 800, marginTop: "auto" }

const legendaRow: React.CSSProperties = {
  display: "flex",
  gap: 10,
  flexWrap: "nowrap",
  justifyContent: "flex-start",
  overflowX: "auto",
  marginTop: 16,
  paddingTop: 14,
  paddingBottom: 4,
  borderTop: "1px solid rgba(255,255,255,0.08)",
  scrollbarWidth: "none",
  msOverflowStyle: "none",
}
const legendaItem: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 7,
  color: "#94A3B8",
  fontSize: 12,
  fontWeight: 700,
  whiteSpace: "nowrap",
  padding: "7px 10px",
  borderRadius: 999,
  background: "rgba(255,255,255,0.035)",
  border: "1px solid rgba(255,255,255,0.07)",
}
const legendaDot: React.CSSProperties = { width: 9, height: 9, borderRadius: "50%" }

const panelCard: React.CSSProperties = {
  padding: 18,
  borderRadius: 22,
  border: "1px solid rgba(255,255,255,0.10)",
  background: "rgba(255,255,255,0.04)",
  boxShadow: "0 22px 50px rgba(0,0,0,0.22)",
}
const panelHeader: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  marginBottom: 14,
}
const panelTitle: React.CSSProperties = { margin: 0, fontSize: 16, fontWeight: 900 }
const panelSub: React.CSSProperties = { margin: "2px 0 0", color: "#94A3B8", fontSize: 12 }
const verTodosBtn: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 6,
  padding: "8px 14px",
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,0.10)",
  background: "rgba(255,255,255,0.05)",
  color: "#CBD5E1",
  fontSize: 12,
  fontWeight: 700,
  cursor: "pointer",
}
const countBadge: React.CSSProperties = {
  minWidth: 26,
  height: 26,
  padding: "0 8px",
  borderRadius: 13,
  background: "rgba(139,53,255,0.18)",
  color: "#C4B5FD",
  fontSize: 13,
  fontWeight: 900,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
}

const eventoLinha: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "12px 14px",
  borderRadius: 16,
  border: "1px solid rgba(255,255,255,0.07)",
  background: "rgba(255,255,255,0.025)",
  flexWrap: "wrap",
  overflow: "hidden",
}
const dataChip: React.CSSProperties = {
  width: 46,
  minWidth: 46,
  height: 46,
  borderRadius: 12,
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.08)",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
}
const detalhesBtn: React.CSSProperties = {
  padding: "8px 14px",
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,0.12)",
  background: "rgba(255,255,255,0.05)",
  color: "#fff",
  fontSize: 12,
  fontWeight: 700,
  cursor: "pointer",
  whiteSpace: "nowrap",
}

const eventoDoDiaCard: React.CSSProperties = {
  padding: 14,
  borderRadius: 16,
  border: "1px solid rgba(255,255,255,0.07)",
  background: "rgba(255,255,255,0.025)",
}
const horaDot: React.CSSProperties = { width: 10, height: 10, minWidth: 10, borderRadius: "50%", marginTop: 5 }
const miniIconBtn: React.CSSProperties = {
  width: 30,
  height: 30,
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.10)",
  background: "rgba(255,255,255,0.04)",
  color: "#94A3B8",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
}
const acaoLink: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 5,
  border: "none",
  background: "transparent",
  color: "#94A3B8",
  fontSize: 12,
  fontWeight: 700,
  cursor: "pointer",
  padding: 0,
}

const avatarCircle: React.CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: "50%",
  background: "linear-gradient(135deg, #8B35FF, #00AAFF)",
  border: "2px solid #0B1020",
  color: "#fff",
  fontSize: 10,
  fontWeight: 900,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "11px 13px",
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,0.12)",
  background: "rgba(255,255,255,0.04)",
  color: "#fff",
  fontSize: 13,
  outline: "none",
  boxSizing: "border-box",
}

const selectTriggerStyle: React.CSSProperties = {
  ...inputStyle,
  minHeight: 42,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 10,
  cursor: "pointer",
  textAlign: "left",
}

const selectDropdownStyle: React.CSSProperties = {
  position: "absolute",
  left: 0,
  right: 0,
  top: "calc(100% + 8px)",
  zIndex: 50,
  padding: 8,
  borderRadius: 14,
  border: "1px solid rgba(255,255,255,0.14)",
  background: "#0B1424",
  boxShadow: "0 24px 60px rgba(0,0,0,0.45)",
}

const selectSearchInputStyle: React.CSSProperties = {
  ...inputStyle,
  marginBottom: 8,
  background: "rgba(255,255,255,0.06)",
}

const selectOptionsListStyle: React.CSSProperties = {
  maxHeight: 220,
  overflowY: "auto",
  display: "flex",
  flexDirection: "column",
  gap: 4,
}

const selectOptionStyle: React.CSSProperties = {
  width: "100%",
  border: "none",
  borderRadius: 10,
  padding: "10px 12px",
  background: "transparent",
  color: "#CBD5E1",
  textAlign: "left",
  fontSize: 13,
  fontWeight: 700,
  cursor: "pointer",
}

const selectOptionActiveStyle: React.CSSProperties = {
  background: "linear-gradient(90deg, rgba(139,53,255,0.28), rgba(0,170,255,0.20))",
  color: "#FFFFFF",
}

const cepButtonStyle: React.CSSProperties = {
  padding: "0 14px",
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,0.12)",
  background: "rgba(0,170,255,0.14)",
  color: "#38BDF8",
  fontSize: 12,
  fontWeight: 900,
  cursor: "pointer",
  whiteSpace: "nowrap",
}
const checkboxRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 10,
  color: "#CBD5E1",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
}

const dicaCard: React.CSSProperties = {
  padding: 18,
  borderRadius: 22,
  border: "1px solid rgba(245,158,11,0.25)",
  background: "rgba(245,158,11,0.06)",
}

const statusControlBox: React.CSSProperties = {
  marginBottom: 16,
  padding: 14,
  borderRadius: 16,
  border: "1px solid rgba(255,255,255,0.08)",
  background: "rgba(255,255,255,0.03)",
}

const statusControlTitle: React.CSSProperties = {
  margin: "0 0 10px",
  color: "#94A3B8",
  fontSize: 12,
  fontWeight: 800,
  letterSpacing: 0.4,
}

const statusActionsGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
  gap: 8,
}

const statusActionButton: React.CSSProperties = {
  minHeight: 38,
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,0.10)",
  background: "rgba(255,255,255,0.04)",
  color: "#CBD5E1",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  cursor: "pointer",
  fontSize: 12,
  fontWeight: 800,
}

const modalOverlay: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(2,4,12,0.70)",
  backdropFilter: "blur(6px)",
  zIndex: 2000,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 20,
}
const modalCard: React.CSSProperties = {
  width: "100%",
  maxWidth: 540,
  maxHeight: "90vh",
  overflowY: "auto",
  overflowX: "hidden",
  padding: 24,
  borderRadius: 24,
  border: "1px solid rgba(255,255,255,0.12)",
  background: "linear-gradient(145deg, #0B0F1C, #0A1426)",
  boxShadow: "0 40px 90px rgba(0,0,0,0.55)",
  color: "#fff",
}
const modalFormCard: React.CSSProperties = {
  ...modalCard,
  maxWidth: 760,
}
const modalFormHeader: React.CSSProperties = {
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "space-between",
  gap: 16,
  paddingBottom: 16,
  borderBottom: "1px solid rgba(255,255,255,0.08)",
}

const financeModalOverlay: React.CSSProperties = {
  ...modalOverlay,
  zIndex: 2100,
}

const financeModalCard: React.CSSProperties = {
  ...modalCard,
  maxWidth: 680,
  padding: 26,
}

const financeModalEyebrow: React.CSSProperties = {
  margin: "0 0 7px",
  color: "#22D3EE",
  fontSize: 11,
  fontWeight: 900,
  letterSpacing: 1.5,
}

const financeModalTitle: React.CSSProperties = {
  margin: 0,
  color: "#FFFFFF",
  fontSize: 22,
  fontWeight: 900,
}

const financeModalSubtitle: React.CSSProperties = {
  margin: "7px 0 0",
  color: "#94A3B8",
  fontSize: 13,
}

const financeTypeToggle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 8,
  margin: "20px 0",
  padding: 5,
  borderRadius: 15,
  border: "1px solid rgba(255,255,255,0.09)",
  background: "rgba(255,255,255,0.035)",
}

const financeTypeButton: React.CSSProperties = {
  minHeight: 42,
  borderRadius: 11,
  border: "1px solid transparent",
  background: "transparent",
  color: "#94A3B8",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  fontSize: 13,
  fontWeight: 900,
  cursor: "pointer",
}

const financeTypeButtonIncome: React.CSSProperties = {
  border: "1px solid rgba(55,232,132,0.45)",
  background: "rgba(55,232,132,0.12)",
  color: "#37E884",
}

const financeTypeButtonExpense: React.CSSProperties = {
  border: "1px solid rgba(255,91,138,0.45)",
  background: "rgba(255,91,138,0.12)",
  color: "#FF7AA0",
}

const financeFormGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: 14,
}

const financeWideField: React.CSSProperties = {
  gridColumn: "1 / -1",
}

const financeErrorMessage: React.CSSProperties = {
  margin: "14px 0 0",
  padding: "11px 13px",
  borderRadius: 12,
  border: "1px solid rgba(255,91,138,0.32)",
  background: "rgba(255,91,138,0.09)",
  color: "#FDA4AF",
  fontSize: 12,
  fontWeight: 700,
}

const financeModalActions: React.CSSProperties = {
  display: "flex",
  gap: 10,
  marginTop: 20,
}
const notasBox: React.CSSProperties = {
  padding: 14,
  borderRadius: 14,
  border: "1px solid rgba(255,255,255,0.08)",
  background: "rgba(255,255,255,0.03)",
}

const receitasEventoBox: React.CSSProperties = {
  marginBottom: 16,
  padding: 14,
  borderRadius: 16,
  border: "1px solid rgba(55,232,132,0.18)",
  background: "rgba(55,232,132,0.05)",
  overflow: "hidden",
}

const receitasEventoHeader: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 12,
  flexWrap: "wrap",
  marginBottom: 12,
}

const receitasEventoTitle: React.CSSProperties = {
  margin: 0,
  color: "#94A3B8",
  fontSize: 12,
  fontWeight: 800,
  letterSpacing: "0.04em",
}

const receitasEventoSubtitle: React.CSSProperties = {
  margin: "4px 0 0",
  color: "#64748B",
  fontSize: 12,
}

const receitasResumoGrid: React.CSSProperties = {
  display: "flex",
  gap: 8,
  flexWrap: "wrap",
}

const receitasResumoItem: React.CSSProperties = {
  minWidth: 112,
  padding: "8px 10px",
  borderRadius: 12,
  background: "rgba(2,6,23,0.35)",
  border: "1px solid rgba(255,255,255,0.07)",
}

const receitasResumoLabel: React.CSSProperties = {
  display: "block",
  color: "#94A3B8",
  fontSize: 11,
  fontWeight: 700,
  marginBottom: 3,
}

const receitasResumoValor: React.CSSProperties = {
  display: "block",
  fontSize: 14,
  fontWeight: 900,
}

const receitasVazioText: React.CSSProperties = {
  margin: 0,
  color: "#94A3B8",
  fontSize: 13,
}

const receitasLista: React.CSSProperties = {
  display: "grid",
  gap: 8,
}

const receitaItem: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 12,
  padding: "10px 12px",
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,0.08)",
  background: "rgba(2,6,23,0.28)",
}

const receitaDescricao: React.CSSProperties = {
  margin: 0,
  color: "#E2E8F0",
  fontSize: 13,
  fontWeight: 800,
  overflowWrap: "anywhere",
  wordBreak: "break-word",
  lineHeight: 1.4,
}

const receitaMeta: React.CSSProperties = {
  margin: "3px 0 0",
  color: "#64748B",
  fontSize: 11,
  overflowWrap: "anywhere",
  lineHeight: 1.4,
}

const receitaValor: React.CSSProperties = {
  color: "#37E884",
  fontSize: 13,
  fontWeight: 900,
  whiteSpace: "nowrap",
}

const eventosDoDiaList: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 14,
}

const emptyDayText: React.CSSProperties = {
  color: "#94A3B8",
  fontSize: 13,
  padding: "10px 2px",
  margin: 0,
  lineHeight: 1.5,
}

const eventoDoDiaCardPremium: React.CSSProperties = {
  padding: 16,
  borderRadius: 18,
  border: "1px solid rgba(255,255,255,0.08)",
  background: "rgba(255,255,255,0.035)",
  display: "flex",
  flexDirection: "column",
  gap: 12,
}

const eventoDoDiaTopRow: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 10,
}

const eventoDoDiaTitleGroup: React.CSSProperties = {
  display: "flex",
  gap: 10,
  minWidth: 0,
  flex: 1,
}

const eventoDoDiaTitulo: React.CSSProperties = {
  margin: 0,
  color: "#FFFFFF",
  fontWeight: 900,
  fontSize: 14,
  lineHeight: 1.35,
  wordBreak: "break-word",
}

const eventoDoDiaCliente: React.CSSProperties = {
  margin: "4px 0 0",
  color: "#CBD5E1",
  fontSize: 12,
  fontWeight: 700,
  lineHeight: 1.35,
}

const eventoDoDiaLocal: React.CSSProperties = {
  margin: "4px 0 0",
  color: "#94A3B8",
  fontSize: 12,
  lineHeight: 1.45,
  wordBreak: "break-word",
}

const eventoDoDiaMetaRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 10,
  flexWrap: "wrap",
}

const eventoDoDiaActionsGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: 8,
  paddingTop: 2,
}

const acaoButton: React.CSSProperties = {
  minHeight: 38,
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,0.10)",
  background: "rgba(255,255,255,0.045)",
  color: "#CBD5E1",
  fontSize: 12,
  fontWeight: 800,
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  padding: "8px 10px",
  whiteSpace: "nowrap",
}

const acaoWhatsappButton: React.CSSProperties = {
  border: "1px solid rgba(34,197,94,0.35)",
  background: "rgba(34,197,94,0.10)",
  color: "#86EFAC",
}

/* ===================== MOBILE / TABLET GIBA ===================== */

const mobileHeaderRow: React.CSSProperties = {
  ...headerRow,
  flexDirection: "column",
  alignItems: "stretch",
  gap: 14,
}

const mobileHeaderActions: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  flexWrap: "wrap",
}

const mobileToolbarRow: React.CSSProperties = {
  ...toolbarRow,
  flexDirection: "column",
  alignItems: "stretch",
  gap: 12,
}

const mobileMetricsGrid: React.CSSProperties = {
  ...metricsGrid,
  gridTemplateColumns: "1fr",
}

const mobileMainGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr",
  gap: 18,
  alignItems: "start",
  width: "100%",
  overflow: "hidden",
}

const mobileCalendarCard: React.CSSProperties = {
  ...calendarCard,
  padding: 14,
  overflowX: "auto",
  scrollbarWidth: "none",
  msOverflowStyle: "none",
}

const mobileWeekHeader: React.CSSProperties = {
  ...weekHeader,
  minWidth: 620,
}

const mobileMonthGrid: React.CSSProperties = {
  ...monthGrid,
  minWidth: 620,
}

const mobileDayCell: React.CSSProperties = {
  ...dayCell,
  minHeight: 92,
  padding: 7,
}

const mobileEventoDoDiaCardPremium: React.CSSProperties = {
  ...eventoDoDiaCardPremium,
  padding: 14,
  overflow: "hidden",
}

const mobileCepGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr",
  gap: 10,
}

const mobileFormTwoGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr",
  gap: 10,
}

const mobileFormActions: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 10,
}

const mobileModalCard: React.CSSProperties = {
  ...modalCard,
  maxWidth: "100%",
  maxHeight: "86vh",
  padding: 18,
  borderRadius: 20,
}

const mobileFinanceModalCard: React.CSSProperties = {
  ...financeModalCard,
  maxWidth: "100%",
  maxHeight: "90vh",
  padding: 18,
  borderRadius: 20,
}

const mobileFinanceFormGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr",
  gap: 12,
}

const mobileModalInfoGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr",
  gap: 12,
  marginBottom: 16,
}

const mobileModalActionsGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr",
  gap: 10,
  marginTop: 18,
}

const productionLinkedBadge: React.CSSProperties = {
  marginTop: 8,
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
  padding: "4px 8px",
  borderRadius: 999,
  border: "1px solid rgba(34,211,238,.24)",
  background: "rgba(34,211,238,.09)",
  color: "#A5F3FC",
  fontSize: 10,
  fontWeight: 800,
}
