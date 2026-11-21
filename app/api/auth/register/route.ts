import { createHmac } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

import {
  LEGAL_EFFECTIVE_DATE,
  LEGAL_PRIVACY_FINGERPRINT,
  LEGAL_PRIVACY_VERSION,
  LEGAL_TERMS_FINGERPRINT,
  LEGAL_TERMS_VERSION,
} from "../../../../lib/legal-versions";

function createSupabaseClients() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !anonKey || !serviceKey) return null;

  return {
    publicClient: createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    }),
    adminClient: createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    }),
  };
}

function clientIp(request: NextRequest) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

export async function POST(request: NextRequest) {
  const clients = createSupabaseClients();
  if (!clients) {
    return NextResponse.json(
      { error: "Configuração do servidor incompleta para criar a conta." },
      { status: 500 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Dados de cadastro inválidos." }, { status: 400 });
  }

  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  const accepted = body.accepted === true;

  if (!name || !email.includes("@") || password.length < 6) {
    return NextResponse.json({ error: "Preencha corretamente os dados do cadastro." }, { status: 400 });
  }

  if (!accepted) {
    return NextResponse.json(
      { error: "É necessário aceitar os Termos de Uso e a Política de Privacidade." },
      { status: 400 },
    );
  }

  const redirectTo = new URL("/login?confirmed=true", request.nextUrl.origin).toString();
  const { data, error } = await clients.publicClient.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        nome_artistico: name,
        nome: name,
        legal_terms_version: LEGAL_TERMS_VERSION,
        legal_privacy_version: LEGAL_PRIVACY_VERSION,
        legal_accepted_at: new Date().toISOString(),
      },
    },
  });

  if (error || !data.user) {
    return NextResponse.json(
      { error: error?.message || "Não foi possível criar sua conta agora." },
      { status: 400 },
    );
  }

  const ip = clientIp(request);
  const salt = process.env.LEGAL_EVIDENCE_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || "giba";
  const ipHash = createHmac("sha256", salt).update(ip).digest("hex");
  const userAgent = request.headers.get("user-agent")?.slice(0, 1000) || null;
  const acceptedAt = new Date().toISOString();

  const { error: acceptanceError } = await clients.adminClient.from("legal_acceptances").upsert(
    {
      user_id: data.user.id,
      terms_version: LEGAL_TERMS_VERSION,
      privacy_version: LEGAL_PRIVACY_VERSION,
      accepted_at: acceptedAt,
      ip_hash: ipHash,
      user_agent: userAgent,
      source: "cadastro",
      evidence: {
        effective_date: LEGAL_EFFECTIVE_DATE,
        terms_path: "/termos-de-uso",
        privacy_path: "/politica-de-privacidade",
        terms_fingerprint_sha256: LEGAL_TERMS_FINGERPRINT,
        privacy_fingerprint_sha256: LEGAL_PRIVACY_FINGERPRINT,
        checkbox_text: "Li e aceito os Termos de Uso e declaro ciência da Política de Privacidade.",
      },
    },
    { onConflict: "user_id,terms_version,privacy_version" },
  );

  if (acceptanceError) {
    console.error("Erro ao registrar aceite legal:", acceptanceError);
    return NextResponse.json(
      { error: "A conta foi criada, mas não foi possível registrar o aceite legal. Entre em contato com o suporte." },
      { status: 500 },
    );
  }

  const [{ error: companyError }, { error: subscriptionError }] = await Promise.all([
    clients.adminClient.from("company_settings").insert(
      {
        user_id: data.user.id,
        nome_artistico: name,
        razao_social: "",
        cnpj: "",
        responsavel: "",
        cpf: "",
        email,
        telefone: "",
        endereco_completo: "",
        cidade: "",
        estado: "",
        pix: "",
        banco: "",
        observacoes: "",
        logo_url: "",
      },
    ),
    clients.adminClient.from("subscriptions").insert({
      user_id: data.user.id,
      plano: "essencial",
      status: "ativo",
      data_inicio: acceptedAt,
      data_fim: null,
      trial_dias: 0,
      trial_finalizado: true,
      mercadopago_subscription_id: null,
    }),
  ]);

  if (companyError) console.info("Configuração inicial será concluída no primeiro login:", companyError.message);
  if (subscriptionError) console.info("Assinatura inicial será concluída no primeiro login:", subscriptionError.message);

  return NextResponse.json({
    user_id: data.user.id,
    email_confirmation_required: !data.session,
    session: data.session
      ? {
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        }
      : null,
  });
}
