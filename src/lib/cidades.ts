/** Cidades conhecidas, para o mapa ao vivo dizer por onde o mensageiro passa sem perguntar a nenhum serviço. */
const LISTA = `São Paulo,-23.55,-46.63;Rio de Janeiro,-22.91,-43.2;Belo Horizonte,-19.92,-43.94;Brasília,-15.79,-47.88;Salvador,-12.97,-38.5;Fortaleza,-3.73,-38.53;Recife,-8.05,-34.9;Curitiba,-25.43,-49.27;Porto Alegre,-30.03,-51.23;Manaus,-3.12,-60.02;Belém,-1.46,-48.5;Goiânia,-16.68,-49.25;São Luís,-2.53,-44.3;Maceió,-9.67,-35.74;Natal,-5.79,-35.21;Teresina,-5.09,-42.8;João Pessoa,-7.12,-34.86;Aracaju,-10.91,-37.07;Cuiabá,-15.6,-56.1;Campo Grande,-20.44,-54.65;Florianópolis,-27.6,-48.55;Vitória,-20.32,-40.34;Porto Velho,-8.76,-63.9;Rio Branco,-9.97,-67.81;Macapá,0.03,-51.07;Boa Vista,2.82,-60.67;Palmas,-10.18,-48.33;Campinas,-22.91,-47.06;Santos,-23.96,-46.33;São José dos Campos,-23.19,-45.88;Taubaté,-23.03,-45.56;Guaratinguetá,-22.82,-45.19;Resende,-22.47,-44.45;Volta Redonda,-22.52,-44.1;Angra dos Reis,-23.01,-44.32;Petrópolis,-22.51,-43.18;Juiz de Fora,-21.76,-43.35;Ribeirão Preto,-21.18,-47.81;Sorocaba,-23.5,-47.46;Bauru,-22.31,-49.06;São José do Rio Preto,-20.82,-49.38;Uberlândia,-18.92,-48.28;Uberaba,-19.75,-47.93;Montes Claros,-16.73,-43.86;Governador Valadares,-18.85,-41.95;Varginha,-21.55,-45.43;Londrina,-23.31,-51.16;Maringá,-23.42,-51.94;Ponta Grossa,-25.09,-50.16;Cascavel,-24.96,-53.46;Foz do Iguaçu,-25.54,-54.59;Joinville,-26.3,-48.85;Blumenau,-26.92,-49.07;Chapecó,-27.1,-52.62;Lages,-27.82,-50.33;Criciúma,-28.68,-49.37;Caxias do Sul,-29.17,-51.18;Pelotas,-31.77,-52.34;Santa Maria,-29.69,-53.81;Passo Fundo,-28.26,-52.41;Campos dos Goytacazes,-21.75,-41.32;Cabo Frio,-22.88,-42.02;Cachoeiro de Itapemirim,-20.85,-41.11;Porto Seguro,-16.45,-39.06;Ilhéus,-14.79,-39.05;Vitória da Conquista,-14.86,-40.84;Feira de Santana,-12.27,-38.97;Barreiras,-12.15,-44.99;Petrolina,-9.39,-40.5;Caruaru,-8.28,-35.98;Campina Grande,-7.23,-35.88;Mossoró,-5.19,-37.34;Juazeiro do Norte,-7.21,-39.32;Sobral,-3.69,-40.35;Imperatriz,-5.53,-47.49;Marabá,-5.37,-49.12;Santarém,-2.44,-54.71;Parauapebas,-6.07,-49.9;Rondonópolis,-16.47,-54.64;Sinop,-11.86,-55.51;Dourados,-22.22,-54.81;Três Lagoas,-20.79,-51.7;Anápolis,-16.33,-48.95;Rio Verde,-17.79,-50.92;Presidente Prudente,-22.13,-51.39;Franca,-20.54,-47.4;Poços de Caldas,-21.79,-46.56;Lisboa,38.72,-9.14;Porto,41.15,-8.61;Coimbra,40.21,-8.43;Madri,40.42,-3.7;Buenos Aires,-34.6,-58.38;Montevidéu,-34.9,-56.16;Santiago,-33.45,-70.67;Assunção,-25.28,-57.63;Paris,48.86,2.35;Londres,51.51,-0.13;Miami,25.76,-80.19;Nova York,40.71,-74.01`
  .split(";")
  .map((c) => c.split(","))
  .map(([nome, lat, lng]) => ({ nome, lat: Number(lat), lng: Number(lng) }));

/** Cidade conhecida mais próxima, até `limite` km. */
export function cidadePerto(lat: number, lng: number, limite = 70): string | null {
  let melhor: string | null = null;
  let menor = limite;
  for (const c of LISTA) {
    const d = Math.hypot((c.lat - lat) * 111.2, (c.lng - lng) * 111.2 * Math.cos((lat * Math.PI) / 180));
    if (d < menor) [melhor, menor] = [c.nome, d];
  }
  return melhor;
}
