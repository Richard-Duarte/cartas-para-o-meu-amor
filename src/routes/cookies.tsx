import { shareMeta } from "@/lib/share-meta";
import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal/LegalPage";
import { openConsent } from "@/lib/consent";

const TITLE = "Política de Cookies · Carta para o meu amor";
const DESCRIPTION = "Quais cookies o Carta para o meu amor usa, para quê e como aceitar, recusar ou mudar de ideia.";

export const Route = createFileRoute("/cookies")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      ...shareMeta({ title: TITLE, description: DESCRIPTION, path: "/cookies" }),
    ],
  }),
  component: CookiesPage,
});

type Row = [nome: string, uso: string, prazo: string];

/** Conferido no código. Mudou aqui? Mude também src/lib/consent.ts e docs/juridico.md. */
const NECESSARIOS: Row[] = [
  ["grok-auth.session_token e grok-auth.*", "Manter você conectado e proteger o login.", "Enquanto a sessão durar"],
  ["cartas-consentimento", "Lembrar a sua escolha de cookies.", "12 meses"],
  ["Rascunho, endereços favoritos e lista de cartas", "Não perder a carta que você está escrevendo.", "Até você apagar"],
  ["Fotos e áudios do rascunho (cartas-midia)", "Guardar neste navegador as fotos, as vozes e a música até a carta sair.", "O que não está mais em uso sai depois de 30 dias"],
  ["Música silenciada (cartas-musica-muda)", "Lembrar que você silenciou a música da carta.", "Até fechar a aba"],
  ["Som, visual do mapa, tutorial e papel já vistos", "Lembrar suas preferências de tela.", "Até você apagar"],
  ["Mercado Pago", "Processar o pagamento e evitar fraude, só na página de pagamento.", "Definido pelo Mercado Pago"],
];
const ANUNCIOS: Row[] = [
  ["_fbp e _fbc (Meta)", "Medir visitas e compras vindas de anúncios no Facebook e no Instagram.", "Até 90 dias"],
  ["_ttp (TikTok)", "Medir visitas e compras vindas de anúncios no TikTok.", "Até 13 meses"],
  ["trk:attr, trk:first e trk:* (nossos)", "Guardar a campanha e o site que trouxeram você e não contar a mesma compra duas vezes.", "Até você recusar ou apagar"],
];

function Tabela({ rows, label }: { rows: Row[]; label: string }) {
  return (
    <div className="legal-tabela" role="region" aria-label={label} tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">Nome</th>
            <th scope="col">Para quê</th>
            <th scope="col">Duração</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([nome, uso, prazo]) => (
            <tr key={nome}>
              <td>{nome}</td>
              <td>{uso}</td>
              <td>{prazo}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CookiesPage() {
  return (
    <LegalPage title="Política de Cookies" updated="27 de dezembro de 2026">
      <p>
        Cookies são pequenos arquivos que o site guarda no seu navegador. Também usamos o armazenamento local do
        navegador, que funciona de um jeito parecido. Aqui tratamos os dois igual.
      </p>
      <p>
        <button type="button" className="legal-botao" onClick={openConsent}>
          Mudar minhas preferências
        </button>
      </p>

      <h2>Necessários</h2>
      <p>Fazem o site funcionar e por isso não dependem de consentimento.</p>
      <Tabela rows={NECESSARIOS} label="Cookies necessários" />

      <h2>Player do YouTube</h2>
      <p>
        Só aparece quando alguém escolhe uma música do YouTube ou abre uma carta que tem uma. Ele vem do YouTube no modo de
        privacidade (youtube-nocookie.com) e pode guardar dados próprios no navegador. O uso segue a{" "}
        <a href="http://www.google.com/policies/privacy" target="_blank" rel="noreferrer">Política de Privacidade do Google</a>.
      </p>

      <h2>Anúncios e medição</h2>
      <p>
        Só entram depois que você toca em <strong>Aceitar</strong>. Se você recusar, os pixels da Meta e do TikTok nem são
        carregados, e a compra também não é informada a eles pelo nosso servidor. O site funciona igual.
      </p>
      <Tabela rows={ANUNCIOS} label="Cookies de anúncios e medição" />
      <p>
        Com o seu aceite, enviamos à Meta e ao TikTok a página visitada, o mensageiro escolhido, o valor da compra, o
        identificador do pedido, o IP, o navegador e o e-mail embaralhado (hash SHA-256). <strong>Nunca enviamos o texto
        das cartas, os nomes nem os endereços.</strong> O uso que essas empresas fazem segue as políticas da{" "}
        <a href="https://www.facebook.com/privacy/policy" target="_blank" rel="noreferrer">Meta</a> e do{" "}
        <a href="https://www.tiktok.com/legal/privacy-policy" target="_blank" rel="noreferrer">TikTok</a>.
      </p>

      <h2>Como mudar de ideia</h2>
      <p>
        Toque em "Preferências de cookies" no rodapé de qualquer página. Ao desligar os anúncios, apagamos deste
        navegador os cookies de medição que conseguimos alcançar. Você também pode apagar tudo nas configurações do
        navegador. Nesse caso o login e o rascunho da carta se perdem.
      </p>
      <p>
        Dúvidas sobre seus dados? Leia a <Link to="/privacidade">Política de Privacidade</Link>.
      </p>
    </LegalPage>
  );
}
