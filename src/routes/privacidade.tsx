import { shareMeta } from "@/lib/share-meta";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CONTACT_EMAIL, LegalPage } from "@/components/legal/LegalPage";
import { EMPRESA } from "@/lib/empresa";

const TITLE = "Política de Privacidade · Carta para o meu amor";
const DESCRIPTION = "Quais dados o Carta para o meu amor usa, para quê, com quem compartilha e como você exerce seus direitos.";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      ...shareMeta({ title: TITLE, description: DESCRIPTION, path: "/privacidade" }),
    ],
  }),
  component: PrivacyPage,
});

const mailto = (assunto: string) => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(assunto)}`;

function PrivacyPage() {
  return (
    <LegalPage title="Política de Privacidade" updated="27 de dezembro de 2026">
      <p>
        O Carta para o meu amor ("nós") leva cartas digitais de uma pessoa para outra. Esta política explica quais dados
        usamos, por que podemos usá-los, com quem os compartilhamos e como você exerce os direitos da Lei Geral de
        Proteção de Dados (LGPD, Lei 13.709/2018).
      </p>
      <div className="legal-resumo">
        <strong>Em poucas linhas</strong>
        <ul>
          <li>Não vendemos seus dados.</li>
          <li>O texto, as fotos e as vozes das cartas nunca vão para redes de anúncio.</li>
          <li>Pixels de anúncio só funcionam se você aceitar, e dá para voltar atrás no rodapé.</li>
          <li>Você pode pedir cópia, correção ou exclusão dos seus dados por e-mail.</li>
        </ul>
      </div>

      <h2>1. Quem cuida dos seus dados</h2>
      <p>
        O controlador é {EMPRESA.nome || "o responsável pelo site Carta para o meu amor"}
        {EMPRESA.documento ? `, ${EMPRESA.documento}` : ""}
        {EMPRESA.endereco ? `, ${EMPRESA.endereco}` : ""}. O canal para assuntos de privacidade
        {EMPRESA.encarregado ? ` (encarregado: ${EMPRESA.encarregado})` : ""} é{" "}
        <a href={mailto("Privacidade")}>{CONTACT_EMAIL}</a>.
      </p>

      <h2>2. O que usamos, para quê e com qual base legal</h2>
      <div className="legal-tabela" role="region" aria-label="Dados, finalidades e bases legais" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">Dados</th>
              <th scope="col">Para quê</th>
              <th scope="col">Base legal (LGPD, art. 7º)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Conta: nome, e-mail e senha protegida. Pelo Google, só nome, e-mail e foto do perfil.</td>
              <td>Criar a conta e manter você conectado.</td>
              <td>Execução de contrato (V)</td>
            </tr>
            <tr>
              <td>Carta: texto, fotos, carrossel, vídeo de fotos, recados de voz, música, papel, envelope, selo, efeito, mensageiro e os nomes de quem envia e de quem recebe. O microfone só liga quando você toca em gravar.</td>
              <td>Montar, entregar e mostrar a carta.</td>
              <td>Execução de contrato (V)</td>
            </tr>
            <tr>
              <td>Endereços ou pontos no mapa de saída e de chegada. Ao marcar no mapa, a localização do aparelho só é lida se você permitir; guardamos apenas o ponto que você confirmar.</td>
              <td>Calcular o trajeto e a hora da chegada e desenhar o mapa.</td>
              <td>Execução de contrato (V)</td>
            </tr>
            <tr>
              <td>E-mail e celular de quem envia e, depois que entra na própria conta, de quem recebe.</td>
              <td>Avisar que a carta está perto ou chegou.</td>
              <td>Execução de contrato (V); para quem recebe, legítimo interesse (IX)</td>
            </tr>
            <tr>
              <td>Pagamento: valor, método, status, identificador, endereço IP e navegador usados na compra.</td>
              <td>Cobrar, evitar fraude, reembolsar e cumprir obrigações fiscais.</td>
              <td>Contrato (V), obrigação legal (II) e legítimo interesse (IX)</td>
            </tr>
            <tr>
              <td>Moderação: denúncias, motivo e data de bloqueio, e registro de cada leitura feita pela equipe.</td>
              <td>Segurança, prevenção de abusos e defesa de direitos.</td>
              <td>Legítimo interesse (IX) e exercício regular de direitos (VI)</td>
            </tr>
            <tr>
              <td>Páginas visitadas, sem identificar quem visitou.</td>
              <td>Contar visitas e achar problemas.</td>
              <td>Dado sem identificação</td>
            </tr>
            <tr>
              <td>
                Anúncios: cookies da Meta e do TikTok, campanha e site de origem, tipo de aparelho, visitas, valor da
                compra e e-mail embaralhado (hash SHA-256).
              </td>
              <td>Medir quais anúncios trazem visitas e compras.</td>
              <td>Consentimento (I). Sem ele, nada disso é coletado nem enviado.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Os dados do cartão são digitados no ambiente do Mercado Pago e não passam pelos nossos servidores. Veja os
        cookies um a um na <Link to="/cookies">Política de Cookies</Link>.
      </p>

      <h3>Fotos, vozes e músicas</h3>
      <ul>
        <li>
          <strong>Fotos</strong> (na carta, no carrossel e no vídeo): são reduzidas e gravadas de novo no seu aparelho antes
          de subir. O local e os dados da câmera que vêm na foto original não vão junto.
        </li>
        <li>
          <strong>Recado de voz:</strong> o navegador só pede o microfone depois que você toca em gravar. A gravação sai do
          aparelho já convertida.
        </li>
        <li>
          <strong>Áudio seu como música:</strong> só o trecho escolhido vai, já convertido. O arquivo original fica com você.
        </li>
        <li>
          <strong>Enquanto é rascunho,</strong> esses arquivos ficam neste navegador. Eles sobem para os nossos servidores
          quando você está na sua conta e chega aos últimos passos da carta ou à tela de pagar.
        </li>
      </ul>

      <h3>Música do YouTube</h3>
      <p>
        A carta com música do YouTube usa os <strong>serviços de API do YouTube</strong> (YouTube API Services), do Google. O
        player só é carregado quando você escolhe uma música de lá e quando alguém abre a carta que a leva. Nessa hora, o
        Google recebe o IP, dados do navegador, o endereço do nosso site e qual vídeo toca, e o player pode guardar dados no navegador.
        Usamos o modo de privacidade do player (youtube-nocookie.com). Quando você cola um link ou procura uma música, nosso
        servidor manda ao YouTube só o link ou as palavras da busca, sem o seu nome nem o texto da carta. Da música, guardamos
        o código do vídeo, o título, o canal, a duração e o trecho. O que o Google faz com os dados segue a{" "}
        <a href="http://www.google.com/policies/privacy" target="_blank" rel="noreferrer">Política de Privacidade do Google</a> e os{" "}
        <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">Termos de Serviço do YouTube</a>.
      </p>

      <h2>3. Se você recebeu uma carta</h2>
      <p>
        Quem escreveu nos informou seu nome e, às vezes, seu endereço. Seu e-mail e celular vêm da sua própria conta, se
        você entrar nela para abrir a carta. Usamos isso só para entregar a carta e avisar da chegada. Não mandamos propaganda para esses contatos. Se não quiser mais avisos ou quiser que a
        gente apague seus dados, escreva para <a href={mailto("Recebi uma carta e quero sair dos avisos")}>{CONTACT_EMAIL}</a>.
      </p>
      <p>
        <strong>Quem tem o link consegue abrir a página de acompanhamento sem entrar em uma conta.</strong> Compartilhe o
        link só com quem deve ver a carta.
      </p>

      <h2>4. Quem pode ler as cartas</h2>
      <p>
        Você, quem recebe e quem tiver o link. Nossa equipe só abre uma carta quando há pedido de ajuda, denúncia, suspeita
        de uso indevido ou ordem legal, e cada leitura fica registrada. As regras estão nos{" "}
        <Link to="/termos">Termos de Uso</Link>.
      </p>
      <p>
        Fotos, vozes e áudios seguem a carta: antes de ela chegar, só quem enviou consegue abrir. Depois da chegada, quem tem o
        link também. A nossa equipe pode ver esses arquivos nos mesmos casos.
      </p>

      <h2>5. Com quem compartilhamos</h2>
      <ul>
        <li><strong>Hospedagem e banco de dados:</strong> Vercel e Supabase.</li>
        <li><strong>Pagamento:</strong> Mercado Pago.</li>
        <li><strong>Login:</strong> Google, se você escolher entrar por ele.</li>
        <li><strong>Avisos:</strong> Resend (e-mail) e WhatsApp.</li>
        <li>
          <strong>Endereço e mapa:</strong> ViaCEP e OpenStreetMap recebem o CEP ou o endereço que você busca. OpenFreeMap,
          Esri e Amazon Web Services fornecem as ruas, as imagens e o relevo do mapa e recebem seu IP e a região exibida.
        </li>
        <li>
          <strong>Música do YouTube:</strong> se a carta leva uma música do YouTube, quem escolhe e quem abre a carta se
          conectam ao YouTube (Google), que recebe o IP. Usamos o modo de privacidade reforçada do player.
        </li>
        <li>
          <strong>Música do YouTube:</strong> Google, só quando a carta tem uma música de lá, como explicado no item 2.
        </li>
        <li><strong>Letras do site:</strong> Google Fonts recebe seu IP para enviar as fontes.</li>
        <li><strong>Selo da plataforma:</strong> o selo "Created with Grok" é carregado do site da Grok, que recebe seu IP.</li>
        <li><strong>Anúncios, só com seu consentimento:</strong> Meta e TikTok.</li>
        <li><strong>Autoridades:</strong> quando houver ordem judicial ou obrigação legal.</li>
      </ul>

      <h2>6. Dados fora do Brasil</h2>
      <p>
        Alguns desses fornecedores guardam ou processam dados em outros países, como os Estados Unidos. A transferência
        acontece para prestar o serviço que você contratou ou, no caso dos anúncios, com o seu consentimento, conforme os
        artigos 33 a 36 da LGPD.
      </p>

      <h2>7. Por quanto tempo guardamos</h2>
      <ul>
        <li><strong>Conta e cartas:</strong> enquanto a conta existir ou até você pedir a exclusão.</li>
        <li><strong>Fotos, vozes e áudios da carta:</strong> junto com a carta.</li>
        <li>
          <strong>Arquivos que subiram e não viraram carta:</strong> são apagados dos nossos servidores depois de 3 dias.
        </li>
        <li>
          <strong>Arquivos do rascunho neste navegador:</strong> os que não estão mais em uso são apagados depois de 30 dias,
          quando você volta ao site.
        </li>
        <li><strong>Pagamentos:</strong> pelo prazo que a lei fiscal e a do consumidor exigem, mesmo depois da exclusão da conta.</li>
        <li><strong>Moderação:</strong> enquanto for necessário para segurança e defesa em processos.</li>
        <li><strong>Escolha de cookies:</strong> 12 meses no seu navegador. Depois perguntamos de novo.</li>
      </ul>

      <h2>8. Seus direitos</h2>
      <p>
        Você pode confirmar se tratamos seus dados, acessar, corrigir, pedir cópia ou portabilidade, anonimizar, excluir,
        saber com quem compartilhamos, se opor a um uso e retirar o consentimento. É grátis. Escolha o pedido:
      </p>
      <ul>
        <li><a href={mailto("LGPD: quero uma cópia dos meus dados")}>Receber uma cópia dos meus dados</a></li>
        <li><a href={mailto("LGPD: quero corrigir meus dados")}>Corrigir meus dados</a></li>
        <li><a href={mailto("LGPD: quero excluir minha conta e meus dados")}>Excluir minha conta e meus dados</a></li>
      </ul>
      <p>
        Escreva do e-mail da conta, para sabermos que é você. Respondemos em até 15 dias. Se não resolver, você pode
        reclamar à Autoridade Nacional de Proteção de Dados em{" "}
        <a href="https://www.gov.br/anpd" target="_blank" rel="noreferrer">gov.br/anpd</a>.
      </p>

      <h2>9. Crianças e adolescentes</h2>
      <p>
        O serviço é para maiores de 18 anos. Adolescentes só podem usar com autorização e acompanhamento do responsável.
        Não fazemos anúncio dirigido a crianças e adolescentes. Se você é responsável e encontrou uma conta de menor sem
        autorização, avise e nós a excluímos.
      </p>

      <h2>10. Segurança</h2>
      <p>
        O site usa conexão criptografada, as senhas são guardadas embaralhadas e o acesso da equipe é restrito. Nenhum
        sistema é infalível: se houver um incidente com risco relevante para você, avisaremos você e a ANPD.
      </p>

      <h2>11. Mudanças</h2>
      <p>
        A data no topo mostra a versão em vigor. Se mudarmos a finalidade de um dado ou incluirmos um novo parceiro de
        anúncio, pediremos seu consentimento de novo.
      </p>
      <p>
        Veja também os <Link to="/termos">Termos de Uso</Link> e a <Link to="/cookies">Política de Cookies</Link>.
      </p>
    </LegalPage>
  );
}
