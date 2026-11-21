import LegalPageShell, { LegalSection } from "../../components/legal/LegalPageShell";
import { getLegalProvider } from "../../lib/legal-provider";
import { LEGAL_EFFECTIVE_DATE, LEGAL_PRIVACY_VERSION } from "../../lib/legal-versions";

export const metadata = {
  title: "Política de Privacidade | Plataforma GIBA",
  description: "Política de Privacidade da Plataforma GIBA.",
};

export default function PoliticaDePrivacidadePage() {
  const provider = getLegalProvider();
  const configured = provider.name !== "Responsável pela Plataforma GIBA" && !provider.document.includes("a ser informado");

  return (
    <LegalPageShell title="Política de Privacidade" version={LEGAL_PRIVACY_VERSION} effectiveDate={LEGAL_EFFECTIVE_DATE} configured={configured}>
      <LegalSection title="1. Responsável pelo Tratamento">
        <p>
          Para os dados da conta, cobrança, suporte e funcionamento da plataforma, o controlador é <strong className="text-white">{provider.name}</strong>,
          responsável pela Plataforma GIBA, inscrito no <strong className="text-white">{provider.document}</strong>, localizado em {provider.city}/{provider.state}
          {provider.address ? `, no endereço ${provider.address}` : ""}.
        </p>
        <p>Contato de privacidade: <a className="font-bold text-sky-300" href={`mailto:${provider.privacyEmail}`}>{provider.privacyEmail}</a>.</p>
      </LegalSection>

      <LegalSection title="2. Dados Tratados">
        <p>Podemos tratar dados de cadastro e autenticação, informações profissionais e empresariais, dados de assinatura e pagamento, registros de suporte, preferências, logs técnicos, IP protegido por hash, navegador e evidências de aceite.</p>
        <p>Também hospedamos dados que o usuário decide inserir sobre clientes, colaboradores, contratantes, eventos, contratos, propostas, finanças e produção.</p>
      </LegalSection>

      <LegalSection title="3. Papéis e Responsabilidades">
        <p>A GIBA atua como controladora dos dados necessários para administrar contas, segurança, cobrança, comunicação e cumprimento legal.</p>
        <p>Em relação aos dados de terceiros cadastrados pelo usuário para sua própria operação, o usuário normalmente define as finalidades e deve garantir uma base legal adequada. A GIBA realiza o processamento necessário para fornecer as funcionalidades contratadas.</p>
      </LegalSection>

      <LegalSection title="4. Finalidades e Bases Legais">
        <p>Os dados são utilizados para criar e proteger contas, executar os serviços e planos, processar pagamentos, prestar suporte, prevenir fraude, manter registros técnicos, cumprir obrigações legais e exercer direitos.</p>
        <p>Conforme o caso, utilizamos execução de contrato, procedimentos preliminares, cumprimento de obrigação legal, exercício regular de direitos, legítimo interesse com avaliação de necessidade ou consentimento específico. O aceite desta Política não representa consentimento genérico para todas as operações.</p>
      </LegalSection>

      <LegalSection title="5. Compartilhamento e Infraestrutura">
        <p>Dados podem ser processados por fornecedores essenciais de hospedagem, banco de dados, autenticação, monitoramento, comunicação e pagamentos, limitados ao necessário para a prestação do serviço e sujeitos a medidas contratuais e técnicas de proteção.</p>
        <p>Quando o usuário aciona integrações ou links externos, como serviços de pagamento ou mensageria, aplicam-se também as políticas desses fornecedores.</p>
      </LegalSection>

      <LegalSection title="6. Transferência Internacional">
        <p>Alguns fornecedores de infraestrutura podem armazenar ou processar dados fora do Brasil. Nesses casos, a GIBA adotará mecanismos compatíveis com a LGPD e medidas adequadas de segurança e transparência.</p>
      </LegalSection>

      <LegalSection title="7. Segurança">
        <p>Aplicamos controles de autenticação, separação entre contas, permissões, conexões protegidas, políticas de acesso ao banco, registros de operações e práticas de minimização. Nenhum sistema é absolutamente imune a incidentes; situações relevantes serão tratadas conforme a legislação e os procedimentos aplicáveis.</p>
      </LegalSection>

      <LegalSection title="8. Retenção e Exclusão">
        <p>Dados são mantidos enquanto necessários para prestar o serviço, cumprir obrigações, prevenir fraude e exercer direitos. Registros enviados à lixeira do plano Essencial poderão ser eliminados após 30 dias, ressalvadas dependências históricas e retenções legalmente justificadas.</p>
        <p>Após o encerramento da conta, os dados serão eliminados ou anonimizados dentro dos limites técnicos e legais, exceto quando sua conservação for permitida ou exigida.</p>
      </LegalSection>

      <LegalSection title="9. Direitos do Titular">
        <p>O titular pode solicitar confirmação e acesso, correção, informações sobre compartilhamento, portabilidade quando aplicável, revisão, oposição, anonimização, bloqueio ou eliminação de dados tratados em desconformidade e revogação de consentimento.</p>
        <p>As solicitações devem ser enviadas para <a className="font-bold text-sky-300" href={`mailto:${provider.privacyEmail}`}>{provider.privacyEmail}</a>. Poderemos solicitar informações adicionais para confirmar a identidade do requerente.</p>
      </LegalSection>

      <LegalSection title="10. Crianças e Adolescentes">
        <p>A plataforma é destinada a profissionais e responsáveis por operações artísticas. Menores de idade somente devem utilizar o serviço com participação e autorização de responsável legal, observadas as regras aplicáveis.</p>
      </LegalSection>

      <LegalSection title="11. Alterações desta Política">
        <p>Alterações relevantes serão comunicadas e identificadas por nova versão. Quando necessário, o usuário deverá manifestar novo aceite ou ciência antes de continuar utilizando a plataforma.</p>
      </LegalSection>
    </LegalPageShell>
  );
}
