import { Check, Download, Ellipsis } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Folha } from "@/components/app/Folha";
import { letterOverlay } from "@/components/delivery/journey";
import { LetterDocument } from "@/components/letters/LetterDocument";
import { abrirInstagram, baixarArquivo, compartilhar, dentroDeApp, ehCelular, podeCompartilhar, publicarNoFacebook } from "@/lib/compartilhar";
import { imagemDaCarta, imagemDoEnvelope, type Versao } from "@/lib/imagem-stories";
import { shownFromName, type Letter } from "@/lib/letters";
import { getMessenger } from "@/lib/messengers";
import { SITE_URL } from "@/lib/site-url";
import { toque } from "@/lib/toque";

type Destino = "instagram" | "facebook" | "whatsapp";
type Imagem = { arquivo?: File; url?: string; erro?: boolean };

const NOME: Record<Destino, string> = { instagram: "Instagram Stories", facebook: "Facebook", whatsapp: "WhatsApp" };

/** Imagens já feitas nesta visita: reabrir a folha não desenha tudo de novo. */
const prontas = new Map<string, File>();

/** Faz a imagem quando `vez` chega e guarda. `de` recebe o número da tentativa. */
function useImagem(chave: string, vez: boolean, faz: (tentativa: number) => Promise<File>): [Imagem, () => void] {
  const [imagem, setImagem] = useState<Imagem>({});
  const [tentativa, setTentativa] = useState(0);
  const fazer = useRef(faz);
  fazer.current = faz;
  useEffect(() => {
    if (!vez) return;
    let vivo = true;
    let url = "";
    const mostra = (arquivo: File) => {
      url = URL.createObjectURL(arquivo);
      setImagem({ arquivo, url });
    };
    const feita = prontas.get(chave);
    if (feita) mostra(feita);
    else {
      setImagem({});
      fazer
        .current(tentativa)
        .then((arquivo) => {
          prontas.set(chave, arquivo);
          if (vivo) mostra(arquivo);
        })
        .catch((err) => {
          console.warn("[compartilhar] imagem", err);
          if (vivo) setImagem({ erro: true });
        });
    }
    return () => {
      vivo = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [chave, vez, tentativa]);
  return [imagem, useCallback(() => setTentativa((n) => n + 1), [])];
}

export default function ShareLetterFolha({ carta, chegou, onFechar }: { carta: Letter; chegou: boolean; onFechar: () => void }) {
  // Antes da chegada a versão com o texto nem existe, mesmo no aparelho de quem escreveu.
  const podeCarta = chegou && !carta.sealed;
  const [escolha, setEscolha] = useState<Versao>("carta");
  const versao: Versao = podeCarta ? escolha : "envelope";
  const molde = useRef<HTMLDivElement>(null);
  const look = [carta.id, carta.designId, carta.envelopeId, carta.sealId, chegou].join("|");

  const [daCarta, refazCarta] = useImagem(`carta|${look}`, podeCarta, (n) =>
    imagemDaCarta(molde.current?.querySelector('[data-letter-page="1"]') as HTMLElement, { para: carta.toName, paginas: carta.pages?.length || 1, insiste: n > 0 }),
  );
  const cartaPronta = Boolean(daCarta.arquivo || daCarta.erro);
  const [doEnvelope, refazEnvelope] = useImagem(`envelope|${look}`, !podeCarta || cartaPronta || versao === "envelope", () =>
    imagemDoEnvelope({ para: carta.toName, envelopeId: carta.envelopeId ?? "classico", sealId: carta.sealId ?? "coracao", chegou, animal: getMessenger(carta.messengerId).name }),
  );
  const imagem = versao === "carta" ? daCarta : doEnvelope;
  const { arquivo } = imagem;

  const celular = ehCelular();
  const nativo = Boolean(arquivo && podeCompartilhar(arquivo));
  const [passos, setPassos] = useState<Destino | null>(null);
  const [aviso, setAviso] = useState("");

  const manda = async (destino?: Destino) => {
    if (!arquivo) return;
    toque();
    setAviso("");
    // No computador a folha do sistema não tem Instagram nem Facebook: vai direto para os passos.
    if (nativo && (celular || !destino)) {
      const r = await compartilhar(arquivo);
      if (r === "enviou") setAviso("Pronto. Agora é só terminar no app que você escolheu.");
      if (r !== "nao-deu") return;
    }
    if (destino) {
      if (!(destino === "facebook" && !celular) && !dentroDeApp()) baixarArquivo(arquivo, arquivo.name);
      setPassos(destino);
    } else setAviso("Não abriu neste aparelho. Baixe a imagem e publique por lá.");
  };
  const baixa = () => {
    if (!arquivo) return;
    toque();
    baixarArquivo(arquivo, arquivo.name);
    setAviso(dentroDeApp() ? "Se não baixou, segure o dedo na imagem e toque em Salvar." : "Imagem baixada.");
  };
  const troca = (v: Versao) => {
    toque();
    setEscolha(v);
    setAviso("");
    setPassos(null);
  };

  const dica = imagem.erro
    ? ""
    : !arquivo
      ? "Quase pronta…"
      : aviso || (nativo && celular ? "Para o Stories: escolha Instagram e depois Stories." : celular ? "Toque em um app: a imagem é baixada e mostramos o caminho." : "A imagem vai para o seu computador e mostramos o caminho.");

  return (
    <>
      <Folha aberta onFechar={onFechar} titulo="Compartilhar" className="compartilhar">
        <div className={passos ? "compartilhar-corpo is-passos" : "compartilhar-corpo"}>
          <div className="compartilhar-previa" aria-busy={!arquivo && !imagem.erro}>
            {imagem.url ? (
              <img key={imagem.url} src={imagem.url} alt={versao === "carta" ? "Prévia da imagem com a primeira página da carta" : "Prévia da imagem com o envelope fechado"} />
            ) : imagem.erro ? (
              <div className="compartilhar-erro" role="alert">
                <p>Não deu para montar a imagem.</p>
                <button type="button" onClick={versao === "carta" ? refazCarta : refazEnvelope}>
                  Tentar de novo
                </button>
              </div>
            ) : null}
          </div>
          <div className="compartilhar-lado">
            {podeCarta ? (
              <div className="compartilhar-versao" role="group" aria-label="O que mostrar">
                <button type="button" aria-pressed={versao === "carta"} onClick={() => troca("carta")}>
                  A carta
                </button>
                <button type="button" aria-pressed={versao === "envelope"} onClick={() => troca("envelope")}>
                  Só o envelope
                </button>
              </div>
            ) : null}
            <p className="compartilhar-nota">
              {versao === "carta"
                ? "As palavras aparecem: quem vir consegue ler."
                : podeCarta
                  ? "Nenhuma palavra da carta aparece."
                  : "Nenhuma palavra da carta aparece. Ela só pode ser mostrada depois de chegar."}
            </p>
            {passos && arquivo ? (
              <Passos destino={passos} celular={celular} onBaixar={baixa} aviso={aviso} onVoltar={() => { setAviso(""); setPassos(null); }} />
            ) : (
              <>
                <div className="compartilhar-redes">
                  <Rede destino="instagram" espera={!arquivo} onClick={() => void manda("instagram")} />
                  {celular ? (
                    <Rede destino="facebook" espera={!arquivo} onClick={() => void manda("facebook")} />
                  ) : (
                    <a className="compartilhar-rede is-facebook" href={publicarNoFacebook(SITE_URL)} target="_blank" rel="noreferrer" onClick={() => void manda("facebook")}>
                      <Marca destino="facebook" />
                      <span>
                        Facebook<small>Abre com o endereço do site</small>
                      </span>
                    </a>
                  )}
                </div>
                <div className="compartilhar-outros">
                  <button type="button" disabled={!arquivo} onClick={() => void manda("whatsapp")}>
                    <Marca destino="whatsapp" />
                    WhatsApp
                  </button>
                  {!arquivo || nativo ? (
                    <button type="button" disabled={!arquivo} onClick={() => void manda()}>
                      <Ellipsis size={22} aria-hidden="true" />
                      Mais opções
                    </button>
                  ) : null}
                  <button type="button" disabled={!arquivo} onClick={baixa}>
                    <Download size={22} aria-hidden="true" />
                    Baixar imagem
                  </button>
                </div>
                <p className="compartilhar-dica" role="status">
                  {dica}
                </p>
              </>
            )}
          </div>
        </div>
      </Folha>
      {podeCarta && !cartaPronta
        ? createPortal(
            // A mesma carta da tela, montada fora dela só para ser medida: não depende do 3D nem do efeito de abertura.
            <div ref={molde} className="compartilhar-molde is-foto" aria-hidden="true" inert>
              <LetterDocument
                designId={carta.designId ?? "classico"}
                fromName={shownFromName(carta, "public")}
                toName={carta.toName}
                body={carta.body}
                pages={carta.pages?.slice(0, 1)}
                kind={carta.kind}
                drawingDataUrl={carta.drawingDataUrl}
                date={letterOverlay(carta).date}
              />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function Rede({ destino, espera, onClick }: { destino: Destino; espera: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`compartilhar-rede is-${destino}`} disabled={espera} onClick={onClick}>
      <Marca destino={destino} />
      <span>{NOME[destino]}</span>
    </button>
  );
}

/** Sem a folha do aparelho: o que fazer com a imagem baixada, em dois passos. */
function Passos({ destino, celular, aviso, onBaixar, onVoltar }: { destino: Destino; celular: boolean; aviso: string; onBaixar: () => void; onVoltar: () => void }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => titulo.current?.focus(), []);
  const app = dentroDeApp();
  const salva = <p className="compartilhar-salva">{app ? "Segure o dedo na imagem e toque em Salvar. Não deu? Abra esta página no navegador do celular." : <><Check size={16} aria-hidden="true" /> Imagem baixada.</>}</p>;
  let corpo: ReactNode;
  if (destino === "facebook" && !celular)
    corpo = (
      <>
        <p>O Facebook abriu em outra aba com o endereço do site. O link da sua carta não vai junto.</p>
        <p>Quer mostrar a imagem? Baixe e escolha a foto em uma publicação ou story por lá.</p>
        <button type="button" className="compartilhar-abrir" onClick={onBaixar}>
          Baixar imagem
        </button>
      </>
    );
  else {
    const passos = {
      instagram: celular ? ["Abra o Instagram e escolha Story.", "Toque na galeria e selecione a imagem."] : ["Passe a imagem para o celular.", "No Instagram, toque em +, depois em Story, e escolha a imagem."],
      facebook: ["Abra o Facebook e comece um story ou uma publicação.", "Toque em foto e escolha a imagem."],
      whatsapp: ["Abra a conversa no WhatsApp.", celular ? "Toque no clipe, depois em Galeria, e escolha a imagem." : "Clique em + e escolha a imagem baixada."],
    }[destino];
    corpo = (
      <>
        {salva}
        <ol>
          {passos.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ol>
        {destino === "instagram" ? (
          celular ? (
            <button type="button" className="compartilhar-abrir" onClick={() => { setFalhou(false); void abrirInstagram().then((abriu) => setFalhou(!abriu)); }}>
              Abrir o Instagram
            </button>
          ) : null
        ) : (
          <a className="compartilhar-abrir" href={destino === "facebook" ? "https://www.facebook.com/" : celular ? "https://wa.me/" : "https://web.whatsapp.com/"} target="_blank" rel="noreferrer">
            {destino === "facebook" ? "Abrir o Facebook" : "Abrir o WhatsApp"}
          </a>
        )}
      </>
    );
  }
  return (
    <div className="compartilhar-passos">
      <h3 ref={titulo} tabIndex={-1}>
        {NOME[destino]}
      </h3>
      {corpo}
      <p className="compartilhar-dica" role="status">
        {falhou ? "Não abriu por aqui. Abra o Instagram pela tela inicial do celular." : aviso}
      </p>
      <button type="button" className="compartilhar-voltar" onClick={onVoltar}>
        Ver outras opções
      </button>
    </div>
  );
}

function Marca({ destino }: { destino: Destino }) {
  if (destino === "instagram")
    return (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5.4" />
        <circle cx="12" cy="12" r="4.2" />
        <circle cx="17.2" cy="6.8" r="1.2" fill="currentColor" stroke="none" />
      </svg>
    );
  if (destino === "facebook")
    return (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
        <path d="M13.6 22v-8.2h2.8l.5-3.4h-3.3V8.3c0-1 .4-1.8 1.9-1.8H17V3.6c-.3 0-1.3-.2-2.4-.2-2.6 0-4.3 1.5-4.3 4.4v2.6H7.4v3.4h2.9V22z" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.5 20.5 4.8 16a8.7 8.7 0 1 1 3.3 3.2z" />
      <path d="M8.6 8c-.5 1.300 2.900 7.300 6.500 7.300.9 0 1.500-.9 1.400-1.500l-1.900-1-1 .9c-1.200-.5-2.200-1.500-2.700-2.700l.9-.9-.9-2C10 7.700 9 7.200 8.600 8z" fill="currentColor" stroke="none" />
    </svg>
  );
}
