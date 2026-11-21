import LegalPageShell, { LegalSection } from "../../components/legal/LegalPageShell";
import { getLegalProvider } from "../../lib/legal-provider";
import { LEGAL_EFFECTIVE_DATE, LEGAL_TERMS_VERSION } from "../../lib/legal-versions";

export const metadata = {
  title: "Termos de Uso | Plataforma GIBA",
  description: "Termos de Uso da Plataforma GIBA.",
};

export default function TermosDeUsoPage() {
  const provider = getLegalProvider();
  const configured = provider.name !== "Responsável pela Plataforma GIBA" && !provider.document.includes("a ser informado");

  return (
    <LegalPageShell title="Termos de Uso" version={LEGAL_TERMS_VERSION} effectiveDate={LEGAL_EFFECTIVE_DATE} configured={configured}>
      <LegalSection title="1. Identificação e Aceitação">
        <p>
          Estes Termos regulam o uso da Plataforma GIBA, serviço digital mantido por <strong className="text-white">{provider.name}</strong>,
          pessoa física inscrita no <strong className="text-white">{provider.document}</strong>, estabelecida em {provider.city}/{provider.state}
          {provider.address ? `, no endereço ${provider.address}` : ""},
          doravante denominada “GIBA”.
        </p>
        <p>
          Ao criar uma conta e marcar a caixa de aceite, o usuário declara que leu, compreendeu e concordou com esta versão dos Termos e que tomou ciência da Política de Privacidade.
        </p>
      </LegalSection>

      <LegalSection title="2. Finalidade da Plataforma">
        <p>
          A GIBA oferece recursos de apoio à gestão profissional de bandas, artistas, produtores e equipes, incluindo agenda, clientes, colaboradores, contratos, propostas, produção, CRM, formatos de show, cálculos, finanças e relatórios.
        </p>
        <p>A plataforma não presta serviços jurídicos, contábeis, financeiros ou de representação artística. Modelos, cálculos e informações devem ser revisados pelo usuário antes de sua utilização.</p>
      </LegalSection>

      <LegalSection title="3. Cadastro e Segurança da Conta">
        <p>O usuário deve fornecer informações verdadeiras, manter seus dados atualizados e proteger sua senha. A conta é pessoal e não deve ser compartilhada, exceto pelos acessos de colaboradores e gestores disponibilizados oficialmente pela plataforma.</p>
        <p>Atividades realizadas com credenciais válidas serão atribuídas à respectiva conta, sem prejuízo da análise de incidentes comunicados imediatamente ao suporte.</p>
      </LegalSection>

      <LegalSection title="4. Planos, Limites e Retenção">
        <p>O plano Essencial é gratuito e permite acesso aos módulos com limites informados na página de planos e na área de assinatura. Os planos Profissional e Expertise oferecem uso ilimitado conforme a oferta vigente.</p>
        <p>No Essencial, determinados módulos podem utilizar rotação: ao ultrapassar o limite, o registro ativo mais antigo é enviado à lixeira por 30 dias. Após esse prazo, poderá ser excluído de forma definitiva, ressalvadas retenções legais e históricos que precisem ser preservados.</p>
        <p>A GIBA apresentará os limites antes da contratação e poderá atualizar ofertas futuras mediante comunicação prévia, sem reduzir períodos pagos já contratados.</p>
      </LegalSection>

      <LegalSection title="5. Pagamentos, Renovação e Cancelamento">
        <p>Planos pagos podem possuir cobrança recorrente pelo meio de pagamento indicado no checkout. Preço, periodicidade e condições serão apresentados antes da confirmação.</p>
        <p>O usuário poderá solicitar cancelamento pelos canais de suporte. O encerramento da renovação não elimina direitos previstos na legislação nem valores já vencidos. Quando aplicável, o direito de arrependimento e demais garantias do consumidor serão respeitados.</p>
      </LegalSection>

      <LegalSection title="6. Conteúdo e Responsabilidades do Usuário">
        <p>O usuário é responsável pela legitimidade, exatidão e autorização para cadastrar dados de clientes, colaboradores, contratantes e terceiros. Também é responsável por revisar contratos, propostas, relatórios, cálculos e mensagens antes de enviá-los.</p>
        <p>É proibido utilizar a plataforma para fraude, assédio, violação de direitos, acesso não autorizado, distribuição de malware, conteúdo ilícito ou tratamento de dados sem base legal.</p>
      </LegalSection>

      <LegalSection title="7. Propriedade Intelectual">
        <p>A marca, identidade visual, software, interfaces e materiais próprios da Plataforma GIBA são protegidos pela legislação aplicável. O usuário mantém os direitos sobre os conteúdos que cadastrar e concede à GIBA apenas a autorização necessária para armazená-los e processá-los na prestação do serviço.</p>
      </LegalSection>

      <LegalSection title="8. Disponibilidade e Atualizações">
        <p>A GIBA busca manter o serviço disponível e seguro, mas poderá realizar manutenções, atualizações e correções. Eventuais indisponibilidades serão tratadas com diligência, sem afastar direitos obrigatórios previstos em lei.</p>
      </LegalSection>

      <LegalSection title="9. Suspensão e Encerramento">
        <p>A conta poderá ser suspensa diante de indícios de fraude, risco de segurança, inadimplência em plano pago ou violação destes Termos, preferencialmente com comunicação e oportunidade de regularização quando a situação permitir.</p>
        <p>O usuário poderá solicitar encerramento e exportação de seus dados pelos canais indicados na Política de Privacidade, observados prazos técnicos e obrigações legais de retenção.</p>
      </LegalSection>

      <LegalSection title="10. Alterações dos Termos">
        <p>Alterações relevantes gerarão uma nova versão e poderão exigir novo aceite no próximo acesso. A versão aceita, a data, o navegador e uma evidência protegida do acesso serão registrados para fins de transparência e comprovação.</p>
      </LegalSection>

      <LegalSection title="11. Contato e Legislação Aplicável">
        <p>Dúvidas sobre estes Termos podem ser encaminhadas para <a className="font-bold text-sky-300" href={`mailto:${provider.supportEmail}`}>{provider.supportEmail}</a>.</p>
        <p>Aplica-se a legislação brasileira. Fica indicado o foro de {provider.city}/{provider.state}, sem prejuízo do foro legalmente assegurado ao consumidor.</p>
      </LegalSection>
    </LegalPageShell>
  );
}
