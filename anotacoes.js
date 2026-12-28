export const STORAGE_ANOTACOES_KEY = 'anotacoesEscalaV1';
export const TAMANHO_MAX_TEXTO = 200;

export const TIPOS_ANOTACAO = {
  troca: { id: 'troca', label: 'Troca' },
  ferias: { id: 'ferias', label: 'Férias' },
  abono: { id: 'abono', label: 'Abono' },
  extra: { id: 'extra', label: 'Extra' },
  nota: { id: 'nota', label: 'Nota' },
};

const IDS_VALIDOS = new Set(Object.keys(TIPOS_ANOTACAO));
const ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function normalizarAnotacao(tipo, texto = '') {
  const tipoValido = IDS_VALIDOS.has(tipo) ? tipo : 'nota';
  const textoLimpo = String(texto ?? '')
    .trim()
    .slice(0, TAMANHO_MAX_TEXTO);

  // Para "nota" pura sem texto, não há conteúdo útil para salvar
  if (tipoValido === 'nota' && !textoLimpo) {
    return null;
  }

  return {
    tipo: tipoValido,
    texto: textoLimpo,
  };
}

export function desserializarAnotacoes(jsonBruto) {
  if (!jsonBruto) return {};
  try {
    const parsed = JSON.parse(jsonBruto);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }

    const limpo = {};
    for (const [iso, valor] of Object.entries(parsed)) {
      if (!ISO_REGEX.test(iso) || !valor || typeof valor !== 'object') {
        continue;
      }
      const norm = normalizarAnotacao(valor.tipo, valor.texto);
      if (norm) {
        limpo[iso] = norm;
      }
    }
    return limpo;
  } catch {
    return {};
  }
}

export function carregarAnotacoes(storage = globalThis.localStorage) {
  try {
    return desserializarAnotacoes(storage?.getItem(STORAGE_ANOTACOES_KEY));
  } catch {
    return {};
  }
}

export function persistirAnotacoes(mapa, storage = globalThis.localStorage) {
  try {
    if (!mapa || Object.keys(mapa).length === 0) {
      storage?.removeItem(STORAGE_ANOTACOES_KEY);
    } else {
      storage?.setItem(STORAGE_ANOTACOES_KEY, JSON.stringify(mapa));
    }
  } catch {
    // Fallback silencioso caso storage esteja indisponível
  }
}

export function definirAnotacao(mapa, dataIso, tipo, texto) {
  if (!ISO_REGEX.test(dataIso)) return mapa;
  const copia = { ...mapa };
  const norm = normalizarAnotacao(tipo, texto);

  if (!norm) {
    delete copia[dataIso];
  } else {
    copia[dataIso] = norm;
  }
  return copia;
}

export function removerAnotacao(mapa, dataIso) {
  if (!(dataIso in mapa)) return mapa;
  const copia = { ...mapa };
  delete copia[dataIso];
  return copia;
}

export function rotuloAnotacao(anotacao) {
  if (!anotacao) return '';
  return TIPOS_ANOTACAO[anotacao.tipo]?.label || 'Nota';
}

/**
 * Lista anotações ordenadas cronologicamente. Se `dataMinIso` for informado,
 * prioriza anotações a partir dessa data (e se não houver futuras, retorna as mais recentes).
 */
export function listarAnotacoesOrdenadas(mapa, dataMinIso = null, limite = 6) {
  const todas = Object.entries(mapa || {})
    .filter(([iso, val]) => ISO_REGEX.test(iso) && val)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([iso, val]) => ({
      iso,
      tipo: val.tipo,
      texto: val.texto || '',
    }));

  if (!dataMinIso) {
    return todas.slice(0, limite);
  }

  const futuras = todas.filter((item) => item.iso >= dataMinIso);
  if (futuras.length > 0) {
    return futuras.slice(0, limite);
  }

  return todas.slice(-limite).reverse();
}

export function escaparHtml(texto) {
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
