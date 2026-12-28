export const STORAGE_VERSAO_VISTA_KEY = 'versaoNovidadesVista';

export const APP_VERSION = '2.0.0';

export const NOVIDADES_VERSAO = {
  versao: APP_VERSION,
  titulo: 'Novidades da versão 2.0',
  subtitulo: 'Confira o que melhoramos para facilitar sua rotina de turno:',
  itens: [
    {
      icone: 'calendario',
      titulo: 'Visão de Calendário Mensal',
      descricao:
        'Alterne entre Lista e Mês no topo para enxergar todos os seus turnos e folgas do mês de uma só vez.',
    },
    {
      icone: 'anotacao',
      titulo: 'Anotações, trocas e férias',
      descricao:
        'Toque em qualquer dia para registrar Troca, Férias, Abono, Extra ou um lembrete pessoal salvo no seu aparelho.',
    },
    {
      icone: 'feriado',
      titulo: 'Feriados nacionais offline',
      descricao:
        'Feriados fixos e móveis do Brasil destacados automaticamente na escala, mesmo sem internet.',
    },
    {
      icone: 'status',
      titulo: 'Resumo do plantão ao vivo',
      descricao:
        'Veja quem está no turno agora, quem entra na próxima troca e quantos dias faltam para sua folga ou retorno.',
    },
    {
      icone: 'data',
      titulo: 'Ir para qualquer data + botão Hoje',
      descricao:
        'Consulte rapidamente datas passadas ou futuras pelo seletor no topo e volte para hoje com um toque.',
    },
    {
      icone: 'tema',
      titulo: 'Tema Claro/Escuro e mais agilidade',
      descricao:
        'Alterne entre tema claro e escuro e destaque os grupos A–E instantaneamente, sem recarregar a página.',
    },
  ],
};

export function lerVersaoVista(storage = globalThis.localStorage) {
  try {
    return storage?.getItem(STORAGE_VERSAO_VISTA_KEY) || null;
  } catch {
    return null;
  }
}

export function deveExibirNovidades(
  versaoVista,
  versaoAtual = APP_VERSION
) {
  return versaoVista !== versaoAtual;
}

export function marcarNovidadesComoVistas(
  versaoAtual = APP_VERSION,
  storage = globalThis.localStorage
) {
  try {
    storage?.setItem(STORAGE_VERSAO_VISTA_KEY, versaoAtual);
  } catch {
    // Fallback silencioso caso storage esteja bloqueado
  }
}
