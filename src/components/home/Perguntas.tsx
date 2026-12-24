import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { formatMoney } from "@/lib/cart";
import { SECOND_SEND_CODE } from "@/lib/coupon-rules";
import { MESSENGERS } from "@/lib/messengers";

/** Perguntas frequentes. Cada resposta descreve o que o produto faz hoje (ver /termos). */
export function Perguntas() {
  const precos = MESSENGERS.map((m) => m.basePriceBrl);
  const itens: Array<[string, ReactNode]> = [
    ["A carta chega de verdade pelos Correios?", "Não. A carta é digital e os bichos são personagens animados. O que chega é um link: nele, quem você ama acompanha a viagem no mapa e abre a carta."],
    ["Quanto tempo demora?", "Depende da distância e do mensageiro. Cada um viaja no ritmo real do bicho, em linha reta entre os dois endereços. A previsão de chegada aparece antes de você pagar."],
    ["Quem recebe precisa de conta?", "Para ver o mapa, basta o link. Para abrir a carta ou responder, pode ser preciso entrar com e-mail ou Google."],
    ["Preciso saber o endereço da pessoa?", "Sim: o CEP ou a rua já bastam. É com os dois endereços que calculamos a distância, a hora da chegada e o caminho no mapa."],
    [
      "Quanto custa?",
      <>
        De {formatMoney(Math.min(...precos))} a {formatMoney(Math.max(...precos))}, conforme o mensageiro. Alguns papéis e a chegada com hora marcada são cobrados à parte. O segundo envio sai de graça com o cupom <b>{SECOND_SEND_CODE}</b>, uma vez por conta.
      </>,
    ],
    ["Como eu pago?", "Com Pix ou cartão, pelo Mercado Pago. A carta parte assim que o pagamento é aprovado."],
    [
      "E se eu me arrepender?",
      <>
        Você pode pedir o arrependimento em até 7 dias da compra. O passo a passo está nos <Link to="/termos">Termos de Uso</Link>.
      </>,
    ],
  ];
  return (
    <section className="perguntas" aria-labelledby="perguntas-titulo">
      <h2 id="perguntas-titulo">Antes de escrever</h2>
      <div className="perguntas-lista">
        {itens.map(([q, a]) => (
          <details key={q} name="perguntas">
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
