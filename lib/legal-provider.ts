export type LegalProvider = {
  name: string;
  document: string;
  city: string;
  state: string;
  address: string;
  supportEmail: string;
  privacyEmail: string;
};

function env(name: string, fallback: string) {
  return process.env[name]?.trim() || fallback;
}

export function getLegalProvider(): LegalProvider {
  return {
    name: env("LEGAL_PROVIDER_NAME", "Responsável pela Plataforma GIBA"),
    document: env("LEGAL_PROVIDER_DOCUMENT", "CPF a ser informado"),
    city: env("LEGAL_PROVIDER_CITY", "Belo Horizonte"),
    state: env("LEGAL_PROVIDER_STATE", "MG"),
    address: env("LEGAL_PROVIDER_ADDRESS", ""),
    supportEmail: env("LEGAL_SUPPORT_EMAIL", "contato@plataformagiba.com.br"),
    privacyEmail: env("LEGAL_PRIVACY_EMAIL", "privacidade@plataformagiba.com.br"),
  };
}
