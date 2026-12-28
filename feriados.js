import { adicionarDias, formatarDataISO } from './escala.js';

const cacheFeriadosPorAno = new Map();

/**
 * Calcula a data do Domingo de Páscoa para um ano gregoriano
 * usando o algoritmo de Meeus/Jones/Butcher.
 */
export function calcularPascoa(ano) {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31); // 3 = março, 4 = abril
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}

/**
 * Retorna um Map<YYYY-MM-DD, string> com os principais feriados e datas nacionais do Brasil
 * para o ano informado (100% offline).
 */
export function obterFeriadosDoAno(ano) {
  if (cacheFeriadosPorAno.has(ano)) {
    return cacheFeriadosPorAno.get(ano);
  }

  const mapa = new Map();
  const registrar = (data, nome) => {
    mapa.set(formatarDataISO(data), nome);
  };

  // Feriados nacionais fixos
  registrar(new Date(ano, 0, 1), 'Confraternização Universal');
  registrar(new Date(ano, 3, 21), 'Tiradentes');
  registrar(new Date(ano, 4, 1), 'Dia do Trabalho');
  registrar(new Date(ano, 8, 7), 'Independência do Brasil');
  registrar(new Date(ano, 9, 12), 'Nossa Sra. Aparecida');
  registrar(new Date(ano, 10, 2), 'Finados');
  registrar(new Date(ano, 10, 15), 'Proclamação da República');
  if (ano >= 2024) {
    registrar(new Date(ano, 10, 20), 'Consciência Negra');
  }
  registrar(new Date(ano, 11, 25), 'Natal');

  // Feriados e pontos facultativos móveis baseados na Páscoa
  const pascoa = calcularPascoa(ano);
  registrar(adicionarDias(pascoa, -47), 'Carnaval');
  registrar(adicionarDias(pascoa, -2), 'Sexta-Feira Santa');
  registrar(pascoa, 'Páscoa');
  registrar(adicionarDias(pascoa, 60), 'Corpus Christi');

  cacheFeriadosPorAno.set(ano, mapa);
  return mapa;
}

export function obterFeriado(data) {
  const mapa = obterFeriadosDoAno(data.getFullYear());
  return mapa.get(formatarDataISO(data)) || null;
}

/**
 * Retorna os próximos `quantidade` feriados nacionais a partir de `dataReferencia` (inclusive),
 * cruzando automaticamente a virada de ano quando necessário.
 */
export function obterProximosFeriados(dataReferencia, quantidade = 5) {
  const isoRef = formatarDataISO(dataReferencia);
  const anoInicial = dataReferencia.getFullYear();
  const resultado = [];

  for (let ano = anoInicial; ano <= anoInicial + 2 && resultado.length < quantidade; ano++) {
    const mapa = obterFeriadosDoAno(ano);
    const ordenados = [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b));
    for (const [iso, nome] of ordenados) {
      if (iso >= isoRef) {
        const [y, m, d] = iso.split('-').map(Number);
        resultado.push({
          iso,
          nome,
          data: new Date(y, m - 1, d),
        });
        if (resultado.length >= quantidade) break;
      }
    }
  }

  return resultado;
}
