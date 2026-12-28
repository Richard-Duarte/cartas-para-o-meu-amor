import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { ANONYMOUS_MODE } from "@/lib/anonymous-mode";
import { ChevronLeft, Loader2 } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { carregarCatalogo, catalogoNaMao } from "@/components/app/catalogo";
import { EsqueletoPasso } from "@/components/app/Esqueleto";
import { voltarPara, voltarTela } from "@/components/app/navegacao";
import { FolhaPassos, PASSOS } from "@/components/app/Passos";
import { Valor } from "@/components/app/Valor";
import { AddressFields } from "@/components/letters/AddressFields";
import { ArrivalEstimate, type ArrivalStatus } from "@/components/letters/ArrivalEstimate";
import { CanvaEditor } from "@/components/letters/CanvaEditor";
import { AnonymityChoice, deliveryCanContinue, DeliveryChoices } from "@/components/letters/DeliveryChoices";
import { CartSummary } from "@/components/cart/CartSummary";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { EnvelopeStudio } from "@/components/letters/EnvelopeStudio";
import { PassoSurpresas } from "@/components/midia/PassoSurpresas";
import { LetterTour } from "@/components/letters/LetterTour";
import { tourRestart } from "@/lib/tour";
import { hasSentHere } from "@/lib/letters";
import { MessengerPicker } from "@/components/messengers/MessengerPicker";
import { MeasuredBar } from "@/components/ui/MeasuredBar";
import { addressLine, emptyAddress, type Address } from "@/lib/address";
import {
  buildCart,
  draftAddressless,
  emptyDraft,
  formatBrl,
  readDraft,
  writeDraft,
  type LetterDraft,
  type ReplyContext,
} from "@/lib/cart";
import { getExtra } from "@/lib/envelopes";
import { DESIGNS, type DesignId } from "@/lib/designs";
import { geocodeAddress, replyContext } from "@/lib/server/shop";
import { cn } from "@/lib/utils";
import {
  MESSENGERS,
  addressWording,
  getMessenger,
  type Geo,
  type MessengerId,
} from "@/lib/messengers";
import { limparMontagem, limparSom, midiasDaCarta, type Montagem, type Som } from "@/lib/midia";
import { limparLocal } from "@/lib/midia-local";
import { useEnvioDeMidias } from "@/lib/enviar-midia";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { temConteudo } from "@/lib/pages";
import { trackViewMessenger } from "@/lib/tracking";
import { scrollToSection } from "@/lib/scroll-to-section";

type WriteSearch = { papel?: string; bicho?: string; ref?: string; anonimo?: string; passo?: number; ajustar?: string; voltar?: string; responder?: string; tutorial?: string };

export const Route = createFileRoute("/escrever")({
  component: WritePage,
  validateSearch: (s: Record<string, unknown>): WriteSearch => ({
    papel: typeof s.papel === "string" ? s.papel : undefined,
    bicho: typeof s.bicho === "string" ? s.bicho : undefined,
    ref: typeof s.ref === "string" ? s.ref : undefined,
    anonimo: s.anonimo === "1" ? "1" : undefined,
    // "Ajustar" no carrinho: volta direto ao passo, com tudo preservado, e o
    // "Continuar" leva de novo ao pagamento.
    passo: [2, 3, 4, 5, 6].includes(Number(s.passo)) ? Number(s.passo) : undefined,
    tutorial: String(s.tutorial ?? "") === "1" ? "1" : undefined,
    ajustar: s.ajustar === "papel" ? "papel" : undefined,
    voltar: s.voltar === "pagar" ? "pagar" : undefined,
    // "Enviar resposta": id da carta recebida. O destino vem do servidor.
    responder: typeof s.responder === "string" ? s.responder.slice(0, 16) : undefined,
  }),
});

const FALLBACK_FROM: Geo = { lat: -23.55, lng: -46.63 };
const FALLBACK_TO: Geo = { lat: -22.9, lng: -43.17 };

/** O geocoder devolve o centro de São Paulo quando não acha nada. */
function isGeocodeMiss(geo: Geo) {
  return geo.lat === FALLBACK_FROM.lat && geo.lng === FALLBACK_FROM.lng;
}

function geoQuery(a: Address) {
  return {
    data: {
      street: a.street,
      number: a.number,
      city: a.city,
      state: a.state,
      neighborhood: a.neighborhood,
      cep: a.cep,
    },
  };
}

/** A rota não pode travar o botão de pagar: depois de alguns segundos segue com o que tem. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        window.clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function WritePage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const router = useRouter();
  // O passo mora no endereço: cada um é uma tela no histórico, e o gesto de voltar do aparelho funciona.
  const step = search.passo ?? 1;
  const [listaPassos, setListaPassos] = useState(false);
  const [ready, setReady] = useState(false);
  const [fromName, setFromName] = useState("");
  const [toName, setToName] = useState("");
  const [designId, setDesignId] = useState<DesignId>("classico");
  const [envelopeId, setEnvelopeId] = useState("classico");
  const [sealId, setSealId] = useState("coracao");
  const [effectId, setEffectId] = useState("nenhum");
  const [music, setMusic] = useState<Som | null>(null);
  const [montage, setMontage] = useState<Montagem | null>(null);
  const [messengerId, setMessengerId] = useState<MessengerId>("pigeon");
  const [pages, setPages] = useState(emptyDraft().pages);
  const [fromAddress, setFromAddress] = useState(emptyAddress());
  const [toAddress, setToAddress] = useState(emptyAddress());
  const [fromGeo, setFromGeo] = useState<Geo | undefined>();
  const [toGeo, setToGeo] = useState<Geo | undefined>();
  const [affiliateCode, setAffiliateCode] = useState<string | undefined>();
  const [anonymous, setAnonymous] = useState(false);
  const [scheduled, setScheduled] = useState(false);
  const [arriveOn, setArriveOn] = useState("");
  /** Endereço (chave) que já tem rota calculada, e se ela saiu aproximada ou falhou. */
  const [geoKey, setGeoKey] = useState("");
  const [geoApproxKey, setGeoApproxKey] = useState("");
  // ViewContent: mensageiro visto/escolhido no passo do entregador (1x por mensageiro por sessão).
  useEffect(() => {
    if (step !== 5) return;
    const m = getMessenger(messengerId);
    trackViewMessenger({ id: m.id, name: m.name, value: m.basePriceBrl });
  }, [step, messengerId]);
  const [geoErrorKey, setGeoErrorKey] = useState("");
  const [paying, setPaying] = useState(false);
  const [replyTo, setReplyTo] = useState<ReplyContext | undefined>();
  const [replyError, setReplyError] = useState("");

  // "Escolher o papel" (botão do passo 1 ou "Ajustar" do papel no carrinho) sempre abre o
  // seletor de papel, mesmo que o seletor já tenha sido visto (cartas-papel-visto).
  const [forcePapers, setForcePapers] = useState(() => search.ajustar === "papel");
  useEffect(() => {
    if (search.ajustar === "papel") setForcePapers(true);
  }, [search.ajustar]);

  // Tutorial: sozinho na primeira carta; pelo menu (?tutorial=1) quando a pessoa pedir.
  const [newHere] = useState(() => !hasSentHere());
  useEffect(() => {
    if (search.tutorial !== "1") return;
    tourRestart();
    const url = new URL(window.location.href);
    url.searchParams.delete("tutorial");
    window.history.replaceState(window.history.state, "", url.href);
  }, [search.tutorial]);

  function loadExtras(d: LetterDraft) {
    setEnvelopeId(getExtra("envelope", d.envelopeId).id);
    setSealId(getExtra("selo", d.sealId).id);
    setEffectId(getExtra("efeito", d.effectId).id);
    setMusic(limparSom(d.music));
    setMontage(limparMontagem(d.montage));
    void limparLocal(midiasDaCarta(d).map((m) => m.id));
  }

  function go(next: number) {
    if (next === step) return;
    const serve = (u: URL) =>
      u.pathname === "/escrever" &&
      Number(u.searchParams.get("passo") ?? 1) === next &&
      (u.searchParams.get("responder") ?? undefined) === search.responder;
    if (next < step && voltarPara(router, serve)) return;
    void navigate({
      to: "/escrever",
      search: (s) => ({ ...s, passo: next > 1 ? next : undefined, ajustar: undefined, tutorial: undefined }),
      replace: next < step,
    });
  }

  useLayoutEffect(() => {
    const abrir = async () => {
      if (search.responder) {
        // Resposta: começa uma carta nova, com o destino protegido pelo servidor.
        try {
          const ctx = await replyContext({ data: search.responder });
          if (!ctx.ok) {
            setReplyError("Só quem recebeu a carta pode responder.");
            setReady(true);
            return;
          }
          const base = readDraft();
          const keep = base?.replyTo?.letterId === ctx.letterId ? base : null;
          const reply: ReplyContext = {
            letterId: ctx.letterId,
            toLabel: ctx.toLabel,
            toCity: ctx.toCity,
            hasAddress: ctx.hasAddress,
            approxGeo: ctx.approxGeo,
            anonymous: Boolean(ctx.anonymous),
            fromAddress: ctx.fromAddress,
            fromGeo: ctx.fromGeo,
          };
          setReplyTo(reply);
          setToName(ctx.toLabel);
          setToAddress({ ...emptyAddress(), city: ctx.toCity });
          setToGeo(ctx.approxGeo);
          // Endereços invertidos: sai de onde a carta original chegou (o seu endereço).
          setFromAddress(ctx.fromAddress ?? emptyAddress());
          setFromGeo(ctx.fromGeo);
          if (keep) {
            setFromName(keep.fromName);
            setPages(keep.pages?.length ? keep.pages : emptyDraft().pages);
            setDesignId(keep.designId);
            loadExtras(keep);
            setMessengerId(keep.messengerId);
            setAnonymous(Boolean(keep.anonymous || ctx.anonymous));
          }
        } catch {
          setReplyError("Não deu para abrir a resposta agora. Tente de novo.");
        }
        setReady(true);
        return;
      }
      const draft = readDraft();
      const fromUrl = DESIGNS.find((d) => d.id === search.papel);
      if (draft) {
        // Quem já começou a digitar antes de o rascunho chegar não perde o que escreveu.
        setFromName((v) => v || draft.fromName);
        setToName((v) => v || draft.toName);
        setPages(draft.pages?.length ? draft.pages : emptyDraft().pages);
        setDesignId(fromUrl?.id ?? draft.designId);
        loadExtras(draft);
        setMessengerId(draft.messengerId);
        setFromAddress(draft.fromAddress ?? emptyAddress());
        setToAddress(draft.toAddress ?? emptyAddress());
        setFromGeo(draft.fromGeo);
        setToGeo(draft.toGeo);
        setAffiliateCode(search.ref ?? draft.affiliateCode);
        const resuming = Boolean(search.passo);
        // Anônima "em breve" (ANONYMOUS_MODE desligado): link ?anonimo=1 e rascunho antigo não ligam.
        setAnonymous(ANONYMOUS_MODE && (search.anonimo === "1" || (resuming && Boolean(draft.anonymous))));
        setScheduled(resuming ? Boolean(draft.scheduled) : false);
        setArriveOn(draft.arriveOn ?? "");
        // Rascunho de resposta só continua pelo link da resposta.
        if (draft.replyTo && !resuming) {
          setToName("");
          setToAddress(emptyAddress());
          setToGeo(undefined);
        } else if (draft.replyTo) {
          setReplyTo(draft.replyTo);
        }
      } else if (fromUrl) {
        setDesignId(fromUrl.id);
        if (search.ref) setAffiliateCode(search.ref);
      } else if (search.ref) {
        setAffiliateCode(search.ref);
      }
      if (!draft && search.anonimo === "1" && ANONYMOUS_MODE) setAnonymous(true);
      const bicho = MESSENGERS.find((m) => m.id === search.bicho);
      if (bicho) setMessengerId(bicho.id);
      setReady(true);
    };
    // Com o catálogo na mão a tela já nasce pronta; só o primeiro carregamento espera a rede.
    if (catalogoNaMao()) void abrir();
    else void carregarCatalogo().then(abrir);
    // O passo fica de fora: trocar de passo não relê o rascunho.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.papel, search.ref, search.anonimo, search.responder]);
  const backToPay = search.voltar === "pagar";

  const draft: LetterDraft = {
    fromName: fromName.trim() || "Você",
    toName: toName.trim() || "Meu amor",
    pages,
    designId,
    envelopeId,
    sealId,
    effectId,
    music,
    montage,
    messengerId,
    fromAddress,
    toAddress,
    fromGeo,
    toGeo,
    affiliateCode,
    anonymous,
    scheduled,
    arriveOn,
    replyTo,
  };
  // Nos últimos passos as fotos já sobem: na hora de pagar está tudo guardado.
  const { user } = useCurrentUserState();
  useEnvioDeMidias(step >= 5 ? draft : null, user?.id);
  const addressless = draftAddressless({ anonymous, replyTo });
  // Resposta a carta anônima: sempre anônima (sem escolha, sem endereço, 2h).
  const anonForced = Boolean(replyTo?.anonymous);
  useEffect(() => {
    if (anonForced && !anonymous) setAnonymous(true);
  }, [anonForced, anonymous]);

  useEffect(() => {
    if (!ready) return;
    writeDraft(draft);
  }, [
    ready,
    fromName,
    toName,
    pages,
    designId,
    envelopeId,
    sealId,
    effectId,
    music,
    montage,
    messengerId,
    fromAddress,
    toAddress,
    fromGeo,
    toGeo,
    affiliateCode,
    anonymous,
    scheduled,
    arriveOn,
    replyTo,
  ]);

  const routeFrom = fromGeo ?? FALLBACK_FROM;
  const routeTo = toGeo ?? FALLBACK_TO;


  const cart = buildCart(designId, messengerId, { anonymous, scheduled: scheduled && !addressless, extras: { envelopeId, sealId, effectId, pages, music, montage } });
  const wording = addressWording(messengerId);
  const fromRef = useRef<HTMLDivElement>(null);
  const envioRef = useRef<HTMLDivElement>(null);
  // Um recado de voz ou um carrossel já é carta, mesmo sem texto.
  const canWrite = temConteudo(pages);
  const canNames = fromName.trim().length > 1 && toName.trim().length > 1;
  // Resposta com endereço: só "De onde sai" é digitado; o destino fica no servidor.
  const canAddress = addressless
    ? true
    : replyTo
      ? true
      : Boolean(
          (fromAddress.pin || (fromAddress.cep && fromAddress.city && fromAddress.number.trim())) &&
            (toAddress.pin || (toAddress.cep && toAddress.city && toAddress.number.trim())),
        );
  const faltaNumero = !canAddress && [fromAddress, toAddress].every((a) => a.pin || (a.cep && a.city));
  const addressKey = canAddress
    ? [
        fromAddress.street,
        fromAddress.number,
        fromAddress.city,
        fromAddress.state,
        toAddress.street,
        toAddress.number,
        toAddress.city,
        toAddress.state,
        fromAddress.pin ? `${fromAddress.pin.lat},${fromAddress.pin.lng}` : "",
        toAddress.pin ? `${toAddress.pin.lat},${toAddress.pin.lng}` : "",
      ].join("|")
    : "";
  const arrivalStatus: ArrivalStatus = !canAddress
    ? "empty"
    : geoKey !== addressKey
      ? "loading"
      : geoErrorKey === addressKey
        ? fromGeo && toGeo
          ? "approx"
          : "error"
        : !fromGeo || !toGeo
          ? "error"
          : geoApproxKey === addressKey
            ? "approx"
            : "ready";
  const deliveryProps = {
    messengerId,
    onMessenger: setMessengerId,
    from: routeFrom,
    to: routeTo,
    knownRoute: Boolean(fromGeo && toGeo),
    anonymous,
    onAnonymous: (v: boolean) => {
      setAnonymous(v);
      if (v) setScheduled(false);
    },
    scheduled: scheduled && !addressless,
    onScheduled: setScheduled,
    addressless,
    arriveOn,
    onArriveOn: setArriveOn,
  };
  const canDeliver = canAddress && deliveryCanContinue(deliveryProps);

  useEffect(() => {
    if (!canAddress || addressless) return;
    if (replyTo) {
      // Resposta com nome: rota invertida da carta original, sem digitar nem geocodificar.
      setFromGeo(replyTo.fromGeo ?? FALLBACK_FROM);
      setToGeo(replyTo.approxGeo ?? FALLBACK_TO);
      setGeoErrorKey("");
      setGeoKey(addressKey);
      return;
    }
    let cancel = false;
    const key = addressKey;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const [fromHit, toHit] = await Promise.all([
            fromAddress.pin ? Promise.resolve(fromAddress.pin) : geocodeAddress(geoQuery(fromAddress)),
            toAddress.pin ? Promise.resolve(toAddress.pin) : geocodeAddress(geoQuery(toAddress)),
          ]);
          if (cancel) return;
          setFromGeo(fromHit);
          setToGeo(toHit);
          setGeoApproxKey(isGeocodeMiss(fromHit) || isGeocodeMiss(toHit) ? key : "");
          setGeoErrorKey("");
          setGeoKey(key);
        } catch {
          /* a estimativa de São Paulo–Rio segue até o mapa responder */
          if (cancel) return;
          setGeoErrorKey(key);
          setGeoKey(key);
        }
      })();
    }, 700);
    return () => {
      cancel = true;
      window.clearTimeout(timer);
    };
  }, [
    canAddress,
    addressless,
    addressKey,
    fromAddress.street,
    fromAddress.number,
    fromAddress.city,
    fromAddress.state,
    toAddress.street,
    toAddress.number,
    toAddress.city,
    toAddress.state,
    fromAddress.pin,
    toAddress.pin,
  ]);

  async function goPay() {
    if (paying) return;
    setPaying(true);
    writeDraft(draft);
    const next: LetterDraft = { ...draft };
    // A rota já calculada para estes endereços vale: não precisa esperar o mapa de novo.
    const fresh = geoKey === addressKey && geoErrorKey !== addressKey && Boolean(fromGeo && toGeo);
    if (addressless) {
      next.fromAddress = emptyAddress();
      next.toAddress = emptyAddress();
      next.fromGeo = undefined;
      next.toGeo = undefined;
      next.scheduled = false;
    }
    try {
      if (replyTo && !addressless) {
        next.fromGeo = replyTo.fromGeo ?? FALLBACK_FROM;
        next.toGeo = replyTo.approxGeo ?? FALLBACK_TO;
      } else if (!addressless && !fresh && (fromAddress.city || fromAddress.pin) && (toAddress.city || toAddress.pin)) {
        const [fromHit, toHit] = await withTimeout(
          Promise.all([
            fromAddress.pin ? Promise.resolve(fromAddress.pin) : geocodeAddress(geoQuery(fromAddress)),
            replyTo
              ? Promise.resolve(replyTo.approxGeo ?? FALLBACK_TO)
              : toAddress.pin
                ? Promise.resolve(toAddress.pin)
                : geocodeAddress(geoQuery(toAddress)),
          ]),
          8000,
        );
        setFromGeo(fromHit);
        setToGeo(toHit);
        next.fromGeo = fromHit;
        next.toGeo = toHit;
      }
    } catch {
      /* segue com a rota que já existe (ou a da cidade) */
    }
    writeDraft(next);
    try {
      // "Ajustar" abriu por cima do resumo: volta para ele em vez de empilhar outro.
      if (!(backToPay && voltarPara(router, (u) => u.pathname === "/pagar"))) await navigate({ to: "/pagar" });
    } finally {
      setPaying(false);
    }
  }

  const stepsNav = (
    <ol className="write-steps write-chips" aria-label="Passos">
      {PASSOS.map((s) => (
        <li key={s.n}>
          <button
            type="button"
            className={cn("write-step", step === s.n && "is-on", step > s.n && "is-done")}
            disabled={s.n >= step}
            onClick={() => {
              if (s.n >= step) return;
              go(s.n);
            }}
          >
            <span className="write-step-n">{s.n}</span>
            <span className="write-step-label">{s.label}</span>
          </button>
        </li>
      ))}
    </ol>
  );

  const chosen = MESSENGERS.find((m) => m.id === messengerId) ?? MESSENGERS[0];

  const tour = ready ? <LetterTour step={step} isNew={newHere} /> : null;

  // "Ajustar" veio do resumo: voltar devolve para lá, já com a mudança.
  const sair = () => (step === 1 ? voltarTela(router) : backToPay && (step === 2 ? canWrite : canDeliver) ? void goPay() : go(step - 1));
  const topo = (
    <>
      <SiteHeader titulo={PASSOS[step - 1].label} passo={{ n: step, de: PASSOS.length, aoTocar: () => setListaPassos(true) }} aoVoltar={sair} />
      <FolhaPassos atual={step} aberta={listaPassos} onFechar={() => setListaPassos(false)} onIr={go} />
    </>
  );

  if (!ready && step > 1) {
    return (
      <div className="write-shell write-shell-flow min-h-dvh">
        {topo}
        <EsqueletoPasso passo={step} />
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className="write-shell min-h-dvh">
        {topo}
        {tour}
        <main className="write-main mx-auto max-w-lg px-5">
          <p className="text-xs uppercase tracking-widest text-rose">
            {replyTo ? "Resposta" : anonymous ? "Nova carta anônima" : "Nova carta"}
          </p>
          <h1 className="mt-2 font-logo text-4xl italic leading-tight sm:text-5xl">De quem. Para quem.</h1>
          <p className="mt-3 text-muted">
            Os nomes vão escritos no envelope.
          </p>
          {stepsNav}
          <form
            className="pay-card-form mt-8"
            onSubmit={(e) => {
              e.preventDefault();
              if (!canNames) return;
              setForcePapers(true);
              go(2);
            }}
          >
            <label>
              De
              <input
                value={fromName}
                onChange={(e) => setFromName(e.target.value)}
                placeholder="Seu nome"
                autoComplete="name"
                autoCapitalize="words"
                enterKeyHint="next"
                required
              />
            </label>
            <label>
              Para
              <input
                value={replyTo ? replyTo.toLabel : toName}
                onChange={(e) => setToName(e.target.value)}
                placeholder="Nome de quem recebe"
                autoComplete="off"
                autoCapitalize="words"
                enterKeyHint="go"
                readOnly={Boolean(replyTo)}
                aria-readonly={Boolean(replyTo)}
                required
              />
            </label>
            {replyTo ? (
              <p className="reply-note">Você está respondendo. A carta vai direto para quem escreveu.</p>
            ) : null}
            {replyError ? <p className="text-sm text-rose">{replyError}</p> : null}
            <button type="submit" className="pay-submit" disabled={!canNames}>
              Escolher o papel
            </button>
          </form>
        </main>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className="write-shell write-shell-editor min-h-dvh">
        {/* No celular o editor ocupa a tela toda; cabeçalho e passos ficam só no computador. */}
        <div className="write-chrome">
          <SiteHeader />
          {tour}
          <div className="canva-steps-wrap">{stepsNav}</div>
        </div>
        <div className="paper-arrive">
          <CanvaEditor
            designId={designId}
            onDesignId={setDesignId}
            pages={pages}
            onChange={setPages}
            fromName={fromName}
            toName={toName}
            onFromName={setFromName}
            onToName={setToName}
            canContinue={canWrite}
            onContinue={() => (backToPay ? void goPay() : go(3))}
            openPapers={forcePapers}
            onPapersOpened={() => {
              // Consome o pedido: voltar ao passo 2 depois (ex.: pelos passos) não reabre sozinho.
              setForcePapers(false);
            }}
            onBack={sair}
            stepLabel="Passo 2 de 7"
          />
        </div>
      </div>
    );
  }

  const payLabel = paying ? "Calculando rota…" : "Ir para o pagamento";

  return (
    <div className="write-shell write-shell-flow min-h-dvh">
      {topo}
      {tour}
      <main className="write-main mx-auto max-w-5xl px-5">
        {stepsNav}

        <div className={step === 3 || step === 5 ? "mt-6 grid gap-10" : "mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]"}>
          <div key={step} className="passo-palco grid min-w-0 content-start gap-6 sm:gap-8">
            {step === 3 ? (
              <>
                <EnvelopeStudio
                  envelopeId={envelopeId}
                  sealId={sealId}
                  effectId={effectId}
                  onEnvelope={setEnvelopeId}
                  onSeal={setSealId}
                  onEffect={setEffectId}
                  designId={designId}
                  pages={pages}
                  fromName={anonymous ? "Alguém especial" : draft.fromName}
                  toName={replyTo?.toLabel ?? draft.toName}
                />
                <div className="write-actions-inline">
                  <button
                    type="button"
                    onClick={() => go(2)}
                    className="min-h-11 rounded-full border border-line bg-paper px-6"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    onClick={() => (backToPay && canDeliver ? void goPay() : go(4))}
                    className="min-h-11 rounded-full bg-rosa-botao px-8 text-paper"
                  >
                    {backToPay && canDeliver ? "Voltar ao resumo" : "Continuar"}
                  </button>
                </div>
              </>
            ) : null}

            {step === 4 ? (
              <>
                <PassoSurpresas
                  music={music}
                  onMusic={setMusic}
                  montage={montage}
                  onMontage={setMontage}
                  nomes={{ de: anonymous ? "" : draft.fromName, para: replyTo?.toLabel ?? draft.toName }}
                />
                <div className="write-actions-inline">
                  <button
                    type="button"
                    onClick={() => go(3)}
                    className="min-h-11 rounded-full border border-line bg-paper px-6"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    onClick={() => (backToPay && canDeliver ? void goPay() : go(5))}
                    className="min-h-11 rounded-full bg-rosa-botao px-8 text-paper"
                  >
                    {backToPay && canDeliver ? "Voltar ao resumo" : music || montage ? "Escolher o entregador" : "Seguir sem surpresas"}
                  </button>
                </div>
              </>
            ) : null}

            {step === 5 ? (
              <>
                <div>
                  <p className="text-sm uppercase tracking-widest text-muted">Mensageiro</p>
                  <h2 className="mt-1 font-display text-3xl">Quem leva a sua carta.</h2>
                </div>
                {/* Aqui aparece só mensageiro, preço e ritmo: o tempo de chegada aparece
                    apenas no passo do endereço (depende da rota, do pino e do horário marcado). */}
                <MessengerPicker value={messengerId} onChange={setMessengerId} />
                <div className="write-actions-inline">
                  <button
                    type="button"
                    onClick={() => go(4)}
                    className="min-h-11 rounded-full border border-line bg-paper px-6"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    onClick={() => (backToPay && canDeliver ? void goPay() : go(6))}
                    className="min-h-11 rounded-full bg-rosa-botao px-8 text-paper"
                  >
                    {backToPay && canDeliver ? "Voltar ao resumo" : "Endereço de entrega"}
                  </button>
                </div>
              </>
            ) : null}

            {step === 6 ? (
              <>
                <div>
                  <p className="text-sm uppercase tracking-widest text-muted">Entrega</p>
                  <h2 className="mt-1 font-display text-3xl">
                    {addressless ? (anonForced ? "Resposta anônima. Chega em 2h." : "Anônima. Chega em 2h.") : wording.heading}
                  </h2>
                  <p className="mt-2 max-w-xl text-muted">
                    {addressless
                      ? anonForced
                        ? "Quem escreveu para você ficou anônimo, então a sua resposta também vai anônima. Qualquer mensageiro chega em 2h, pela conta e pelo link."
                        : "Carta anônima: qualquer mensageiro chega em 2h. Ela entra pela conta e pelo link de quem recebe."
                      : replyTo
                        ? "A rota é a da carta que você recebeu, ao contrário. Não precisa digitar nenhum endereço."
                        : "Digite o CEP ou a rua. O correio completa o resto."}
                  </p>
                </div>
                {/* Anônima não leva endereço: a escolha vem antes dos endereços. */}
                {anonForced ? null : <AnonymityChoice anonymous={anonymous} onAnonymous={deliveryProps.onAnonymous} />}
                {addressless ? (
                  <div className="addr-none" role="note">
                    <span className="addr-none-icon" aria-hidden="true">✉</span>
                    <div>
                      <p className="addr-none-title">
                        {replyTo ? `Para ${replyTo.toLabel}` : "Carta anônima"}
                      </p>
                      <p>
                        Ninguém vê de onde saiu · entrega pela conta de quem recebe.
                      </p>
                      <p className="addr-none-eta">Chega em 2h</p>
                    </div>
                  </div>
                ) : (
                  replyTo ? (
                    // Resposta com nome: rota invertida, nada para digitar.
                    <dl className="checkout-addr reply-route" aria-label="Rota da resposta">
                      <div>
                        <dt>De onde sai:</dt>
                        <dd>{addressLine(fromAddress) || "o endereço onde a carta chegou para você"}</dd>
                      </div>
                      <div>
                        <dt>Onde entrega:</dt>
                        <dd>
                          {replyTo.toLabel}
                          {replyTo.toCity ? `, ${replyTo.toCity}` : ""} · endereço protegido
                        </dd>
                      </div>
                    </dl>
                  ) : (
                  <div className="grid gap-4 lg:grid-cols-2 lg:gap-5" data-tour="endereco">
                    <AddressFields
                      label={wording.to.label}
                      hint={wording.to.hint}
                      value={toAddress}
                      onChange={setToAddress}
                      geo={toGeo}
                      onConfirm={() => scrollToSection(fromRef.current, true)}
                    />
                    <div ref={fromRef} className="scroll-target">
                      <AddressFields
                        label={wording.from.label}
                        hint={wording.from.hint}
                        value={fromAddress}
                        onChange={setFromAddress}
                        geo={fromGeo}
                        pinHere
                        onConfirm={() => scrollToSection(envioRef.current, false)}
                      />
                    </div>
                  </div>
                  )
                )}
                <div ref={envioRef} className="scroll-target" data-tour="envio">
                  <DeliveryChoices {...deliveryProps} />
                </div>
                {addressless || scheduled ? null : (
                <ArrivalEstimate
                  status={arrivalStatus}
                  from={fromGeo}
                  to={toGeo}
                  messengerId={messengerId}
                  onMessenger={setMessengerId}
                  scheduled={scheduled}
                  arriveOn={arriveOn}
                />
                )}
                <div className="write-actions-inline">
                  <button
                    type="button"
                    onClick={() => go(5)}
                    className="min-h-11 rounded-full border border-line bg-paper px-6"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    disabled={!canDeliver || paying}
                    aria-busy={paying}
                    onClick={() => void goPay()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-rosa-botao px-8 text-paper disabled:opacity-40"
                  >
                    {paying ? <Loader2 size={16} className="animate-spin" /> : null}
                    {payLabel}
                  </button>
                </div>
              </>
            ) : null}
          </div>

          <div className="hidden lg:block">
            <div className="sticky top-24">
              <CartSummary lines={cart.lines} total={cart.total} />
            </div>
          </div>
        </div>
      </main>

      {/* Barra de ação fixa no polegar (celular e tablet). */}
      <MeasuredBar spaceVar="--app-bar-space" className="app-actionbar" role="region" aria-label="Continuar">
        <button
          type="button"
          className="app-actionbar-back"
          onClick={sair}
          aria-label="Voltar"
        >
          <ChevronLeft size={22} />
        </button>
        <div className="app-actionbar-sum">
          <span>{step <= 5 ? `Com ${chosen.name}` : canDeliver ? "Total" : faltaNumero ? "Falta o número" : canAddress ? "Falta a data" : "Falta o endereço"}</span>
          <strong>
            <Valor texto={formatBrl(cart.total)} />
          </strong>
        </div>
        {step < 6 ? (
          <button
            type="button"
            className="app-actionbar-go"
            onClick={() => (backToPay && canDeliver ? void goPay() : go(step + 1))}
          >
            {backToPay && canDeliver ? "Voltar ao resumo" : step === 3 ? "Continuar" : step === 5 ? "Endereço de entrega" : music || montage ? "Escolher o entregador" : "Seguir sem surpresas"}
          </button>
        ) : (
          <button
            type="button"
            className="app-actionbar-go"
            disabled={!canDeliver || paying}
            aria-busy={paying}
            onClick={() => void goPay()}
          >
            {paying ? <Loader2 size={18} className="animate-spin" /> : null}
            {payLabel}
          </button>
        )}
      </MeasuredBar>
    </div>
  );
}
