import {
  GRUPOS,
  DIAS_SEMANA,
  MESES_PT,
  turnoDoDia,
  calcularTurnosDoDia,
  formatarDataBR,
  formatarDataCurtaBR,
  formatarDataISO,
  parseDataISO,
  mesmoDia,
  ehFimDeSemana,
  diasNoAno,
  adicionarDias,
  obterPlantaoAgora,
  obterStatusGrupo,
  gerarGradeMensal,
  resumirMesGrupo,
} from './escala.js';
import { obterFeriado, obterProximosFeriados } from './feriados.js';
import {
  carregarAnotacoes,
  persistirAnotacoes,
  definirAnotacao,
  removerAnotacao,
  rotuloAnotacao,
  listarAnotacoesOrdenadas,
  escaparHtml,
} from './anotacoes.js';
import {
  APP_VERSION,
  NOVIDADES_VERSAO,
  lerVersaoVista,
  deveExibirNovidades,
  marcarNovidadesComoVistas,
} from './novidades.js';

const STORAGE_GRUPO_KEY = 'grupoStorageSelecionado';
const STORAGE_TEMA_KEY = 'temaPreferido';
const STORAGE_STATUS_KEY = 'statusCardVisivel';
const STORAGE_VIEW_KEY = 'modoVisualizacao';

const DIAS_POR_CARREGAMENTO = 180;
const MARGEM_FIM_DE_ANO = 60;

const mainEl = document.querySelector('main');
const topChromeEl = document.getElementById('topChrome');
const contentEl = document.getElementById('escalaContent');
const headerEl = document.getElementById('gruposHeader');
const inputDataEl = document.getElementById('inputData');
const dateDisplayEl = document.getElementById('dateDisplay');
const btnHoje = document.getElementById('btnHoje');
const btnTema = document.getElementById('btnTema');
const btnToggleStatus = document.getElementById('btnToggleStatus');
const btnViewLista = document.getElementById('btnViewLista');
const btnViewCalendario = document.getElementById('btnViewCalendario');
const statusCardEl = document.getElementById('statusCard');
const statusPlantaoAgoraEl = document.getElementById('statusPlantaoAgora');
const statusGrupoSelecionadoEl = document.getElementById(
  'statusGrupoSelecionado'
);
const metaThemeColorEl = document.getElementById('metaThemeColor');

// Elementos do calendário mensal
const calendarioSectionEl = document.getElementById('calendarioSection');
const btnMesAnterior = document.getElementById('btnMesAnterior');
const btnMesProximo = document.getElementById('btnMesProximo');
const calTituloEl = document.getElementById('calTitulo');
const calResumoEl = document.getElementById('calResumo');
const calGridEl = document.getElementById('calGrid');

// Elementos do modal de anotação
const modalDiaEl = document.getElementById('modalDia');
const modalTituloEl = document.getElementById('modalTitulo');
const modalFeriadoEl = document.getElementById('modalFeriado');
const modalTurnosEl = document.getElementById('modalTurnos');
const formAnotacaoEl = document.getElementById('formAnotacao');
const inputTextoAnotacaoEl = document.getElementById('inputTextoAnotacao');
const contadorCharsEl = document.getElementById('contadorChars');
const btnRemoverAnotacao = document.getElementById('btnRemoverAnotacao');
const btnFecharModal = document.getElementById('btnFecharModal');
const btnCancelarModal = document.getElementById('btnCancelarModal');

// Elementos do modal de novidades
const btnNovidades = document.getElementById('btnNovidades');
const modalNovidadesEl = document.getElementById('modalNovidades');
const novidadesVersaoBadgeEl = document.getElementById('novidadesVersaoBadge');
const novidadesTituloEl = document.getElementById('novidadesTitulo');
const novidadesSubtituloEl = document.getElementById('novidadesSubtitulo');
const novidadesListaEl = document.getElementById('novidadesLista');
const btnFecharNovidades = document.getElementById('btnFecharNovidades');
const btnEntendiNovidades = document.getElementById('btnEntendiNovidades');

// Elementos do painel lateral (desktop >= 1080px)
const desktopSidebarEl = document.querySelector('.desktop-sidebar');
const sidePlantaoAgoraEl = document.getElementById('sidePlantaoAgora');
const sideGrupoStatusEl = document.getElementById('sideGrupoStatus');
const sideFeriadosListaEl = document.getElementById('sideFeriadosLista');
const sideAnotacoesListaEl = document.getElementById('sideAnotacoesLista');

let hoje = new Date();
let proximaData = null;
let carregandoMais = false;
let observerHoje = null;
let dataAlvoIso = null;
let modoVisualizacao = 'lista';
let anoCalendario = hoje.getFullYear();
let mesCalendario = hoje.getMonth();
let anotacoes = carregarAnotacoes();
let dataModalIso = null;

function lerStorage(chave) {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}

function salvarStorage(chave, valor) {
  try {
    if (valor === null || valor === undefined) {
      localStorage.removeItem(chave);
    } else {
      localStorage.setItem(chave, valor);
    }
  } catch {
    // Fallback silencioso caso storage esteja bloqueado
  }
}

function lerGrupoSelecionado() {
  const salvo = lerStorage(STORAGE_GRUPO_KEY);
  if (GRUPOS.includes(salvo)) {
    return salvo;
  }
  if (salvo !== null) {
    salvarStorage(STORAGE_GRUPO_KEY, null);
  }
  return null;
}

function aplicarGrupoSelecionado(grupo) {
  if (grupo) {
    mainEl.dataset.selectedGroup = grupo;
  } else {
    delete mainEl.dataset.selectedGroup;
  }

  const botoes = headerEl.querySelectorAll('[data-select-group]');
  for (const botao of botoes) {
    const ativo = botao.dataset.selectGroup === grupo;
    botao.setAttribute('aria-pressed', String(ativo));
  }

  atualizarStatusCard();

  if (modoVisualizacao === 'calendario') {
    renderizarCalendario();
  }
}

function aplicarTema(tema, persistir = false) {
  const temaValido = tema === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = temaValido;

  if (metaThemeColorEl) {
    metaThemeColorEl.setAttribute(
      'content',
      temaValido === 'light' ? '#f2f5f8' : '#282828'
    );
  }

  btnTema.setAttribute(
    'aria-label',
    temaValido === 'light' ? 'Ativar tema escuro' : 'Ativar tema claro'
  );
  btnTema.setAttribute(
    'title',
    temaValido === 'light' ? 'Ativar tema escuro' : 'Ativar tema claro'
  );

  if (persistir) {
    salvarStorage(STORAGE_TEMA_KEY, temaValido);
  }
}

function inicializarTema() {
  const salvo = lerStorage(STORAGE_TEMA_KEY);
  const mediaLight = window.matchMedia('(prefers-color-scheme: light)');

  if (salvo === 'light' || salvo === 'dark') {
    aplicarTema(salvo, false);
  } else {
    aplicarTema(mediaLight.matches ? 'light' : 'dark', false);
  }

  mediaLight.addEventListener('change', (event) => {
    const preferenciaSalva = lerStorage(STORAGE_TEMA_KEY);
    if (!preferenciaSalva) {
      aplicarTema(event.matches ? 'light' : 'dark', false);
    }
  });
}

function aplicarVisibilidadeStatus(visivel, persistir = false) {
  statusCardEl.hidden = !visivel;
  btnToggleStatus.setAttribute('aria-expanded', String(visivel));
  if (persistir) {
    salvarStorage(STORAGE_STATUS_KEY, visivel ? '1' : '0');
  }
}

function atualizarPainelFeriados(agora, grupoSelecionado) {
  if (!sideFeriadosListaEl) return;

  const proximos = obterProximosFeriados(agora, 4);
  sideFeriadosListaEl.innerHTML = proximos
    .map(({ iso, nome, data }) => {
      const dataCurta = `${formatarDataCurtaBR(data)} · ${
        DIAS_SEMANA[data.getDay()]
      }`;
      let badgeHtml = '';
      if (grupoSelecionado) {
        const turno = turnoDoDia(data, grupoSelecionado);
        const classeShift =
          turno === '7'
            ? 'cal-shift-7'
            : turno === '19'
              ? 'cal-shift-19'
              : 'cal-shift-f';
        const textoShift = turno === 'F' ? 'Folga' : `${turno}h`;
        badgeHtml = `<span class="side-shift-badge ${classeShift}">${textoShift}</span>`;
      }
      return `<li>
        <button type="button" class="side-list-btn" data-jump-iso="${iso}" title="Ir para ${formatarDataBR(
        data
      )}">
          <span class="side-item-main">
            <span class="side-item-title">${escaparHtml(nome)}</span>
            <span class="side-item-sub">${dataCurta}</span>
          </span>
          ${badgeHtml}
        </button>
      </li>`;
    })
    .join('');
}

function atualizarPainelAnotacoes() {
  if (!sideAnotacoesListaEl) return;

  const lista = listarAnotacoesOrdenadas(anotacoes, formatarDataISO(hoje), 6);
  if (lista.length === 0) {
    sideAnotacoesListaEl.innerHTML =
      '<li class="side-empty">Nenhuma marcação salva. Clique em qualquer dia para registrar trocas, férias ou lembretes.</li>';
    return;
  }

  sideAnotacoesListaEl.innerHTML = lista
    .map((item) => {
      const data = parseDataISO(item.iso);
      const dataTexto = data ? formatarDataBR(data) : item.iso;
      const rotulo = rotuloAnotacao(item);
      const sub = item.texto
        ? escaparHtml(item.texto)
        : data
          ? DIAS_SEMANA[data.getDay()]
          : '';
      return `<li>
        <button type="button" class="side-list-btn" data-jump-iso="${item.iso}" title="Ir para ${dataTexto}">
          <span class="side-item-main">
            <span class="side-item-title">${dataTexto}</span>
            <span class="side-item-sub">${sub}</span>
          </span>
          <span class="side-note-tag note-tipo-${item.tipo}">${rotulo}</span>
        </button>
      </li>`;
    })
    .join('');
}

function atualizarStatusCard() {
  const agora = new Date();
  const plantao = obterPlantaoAgora(agora);
  const grupoSelecionado = lerGrupoSelecionado();

  statusPlantaoAgoraEl.innerHTML = `<span class="live-dot" aria-hidden="true"></span><span>Agora (${plantao.faixaAtual}): <strong>Grupo ${plantao.grupoAtual}</strong> · Próximo (${plantao.proximoHorario}): <strong>Grupo ${plantao.proximoGrupo}</strong></span>`;

  if (grupoSelecionado) {
    const status = obterStatusGrupo(agora, grupoSelecionado);
    statusGrupoSelecionadoEl.innerHTML = `<strong>Grupo ${grupoSelecionado}:</strong> ${status.resumo}`;
  } else {
    statusGrupoSelecionadoEl.textContent =
      'Toque em um grupo (A–E) abaixo para acompanhar seu ciclo.';
  }

  if (sidePlantaoAgoraEl && sideGrupoStatusEl) {
    sidePlantaoAgoraEl.innerHTML = `
      <div class="side-plantao-row">
        <span>Turno atual (${plantao.faixaAtual})</span>
        <strong>Grupo ${plantao.grupoAtual}</strong>
      </div>
      <div class="side-plantao-row">
        <span>Próximo (${plantao.proximoHorario})</span>
        <strong>Grupo ${plantao.proximoGrupo}</strong>
      </div>
    `;

    if (grupoSelecionado) {
      const status = obterStatusGrupo(agora, grupoSelecionado);
      sideGrupoStatusEl.innerHTML = `<strong>Grupo ${grupoSelecionado}</strong><br>${status.resumo}`;
    } else {
      sideGrupoStatusEl.textContent =
        'Selecione um grupo (A–E) no topo para ver seu ciclo e seus feriados.';
    }
  }

  atualizarPainelFeriados(agora, grupoSelecionado);
}

function criarBadgeAnotacaoHtml(anotacao, classeBase) {
  if (!anotacao) return '';
  const rotulo = rotuloAnotacao(anotacao);
  const titulo = anotacao.texto
    ? `${rotulo}: ${escaparHtml(anotacao.texto)}`
    : rotulo;
  return `<div class="${classeBase} note-tipo-${anotacao.tipo}" title="${titulo}">${rotulo}</div>`;
}

function criarHtmlLinha(data) {
  const dataFormatada = formatarDataBR(data);
  const dataIso = formatarDataISO(data);
  const diaSemana = DIAS_SEMANA[data.getDay()];
  const classeCelula = ehFimDeSemana(data) ? 'grid-item-weekend' : 'grid-item';
  const ehHoje = mesmoDia(data, hoje);
  const ehAlvo = dataAlvoIso === dataIso;
  const feriado = obterFeriado(data);
  const anotacao = anotacoes[dataIso];
  const turnos = calcularTurnosDoDia(data);

  const celulasGrupos = GRUPOS.map((grupo) => {
    const turno = turnos[grupo];
    const classeFolga = turno === 'F' ? ' folga' : '';
    return `<div data-dia="${dataFormatada}" data-grupo="${grupo}" class="${classeCelula} grid-cell${classeFolga}">${turno}</div>`;
  }).join('');

  const classesLinha = ['grid-container'];
  if (ehHoje) classesLinha.push('is-today');
  if (feriado) classesLinha.push('is-holiday');
  if (ehAlvo) classesLinha.push('is-target');

  const indicadores = [];
  const partesTitle = [dataFormatada, diaSemana];

  if (feriado) {
    indicadores.push(
      '<span class="indicator-dot dot-holiday" aria-hidden="true"></span>'
    );
    partesTitle.push(feriado);
  }

  if (anotacao) {
    const rotulo = rotuloAnotacao(anotacao);
    indicadores.push(
      `<span class="indicator-dot dot-tipo-${anotacao.tipo}" aria-hidden="true"></span>`
    );
    partesTitle.push(anotacao.texto ? `${rotulo}: ${anotacao.texto}` : rotulo);
  }

  const htmlIndicadores =
    indicadores.length > 0
      ? `<div class="cell-indicators">${indicadores.join('')}</div>`
      : '';

  return `<div class="${classesLinha.join(' ')}" data-date-iso="${dataIso}"${
    ehHoje ? ' id="hoje"' : ''
  }>
    <div class="${classeCelula} date-cell" title="${escaparHtml(
    partesTitle.join(' · ')
  )}">
      ${htmlIndicadores}
      <div class="date-value">${dataFormatada}</div>
      <div class="dayweek">${diaSemana}</div>
    </div>
    ${celulasGrupos}
  </div>`;
}

function atualizarLinhaLista(dataIso) {
  const linhaAtual = contentEl.querySelector(`[data-date-iso="${dataIso}"]`);
  if (!linhaAtual) return;
  const data = parseDataISO(dataIso);
  if (!data) return;

  const wrapper = document.createElement('div');
  wrapper.innerHTML = criarHtmlLinha(data);
  const novaLinha = wrapper.firstElementChild;
  if (novaLinha) {
    linhaAtual.replaceWith(novaLinha);
    if (novaLinha.id === 'hoje') {
      observarElementoHoje();
    }
  }
}

function renderizarPeriodo(dataInicio, quantidadeDias) {
  const linhas = [];
  for (let i = 0; i < quantidadeDias; i++) {
    linhas.push(criarHtmlLinha(adicionarDias(dataInicio, i)));
  }

  contentEl.insertAdjacentHTML('beforeend', linhas.join(''));
  proximaData = adicionarDias(dataInicio, quantidadeDias);
}

function usaScrollInterno() {
  const overflowY = window.getComputedStyle(contentEl).overflowY;
  return overflowY === 'auto' || overflowY === 'scroll';
}

function observarElementoHoje() {
  if (observerHoje) {
    observerHoje.disconnect();
  }

  if (modoVisualizacao === 'calendario') {
    const mesmoMesAtual =
      anoCalendario === hoje.getFullYear() &&
      mesCalendario === hoje.getMonth();
    btnHoje.hidden = mesmoMesAtual;
    return;
  }

  const elHoje = document.getElementById('hoje');
  if (!elHoje) {
    btnHoje.hidden = false;
    return;
  }

  if (!('IntersectionObserver' in window)) {
    btnHoje.hidden = false;
    return;
  }

  const interno = usaScrollInterno();
  const alturaTopo =
    !interno && topChromeEl
      ? Math.ceil(topChromeEl.getBoundingClientRect().height)
      : 0;

  observerHoje = new IntersectionObserver(
    (entries) => {
      if (modoVisualizacao === 'lista') {
        btnHoje.hidden = entries[0].isIntersecting;
      }
    },
    {
      root: interno ? contentEl : null,
      threshold: 0.1,
      rootMargin: interno ? '0px' : `-${alturaTopo}px 0px 0px 0px`,
    }
  );

  observerHoje.observe(elHoje);
}

function rolarParaElemento(elemento, behavior = 'smooth') {
  if (!elemento) return;

  if (usaScrollInterno()) {
    const containerRect = contentEl.getBoundingClientRect();
    const elRect = elemento.getBoundingClientRect();
    const topoRelativo = elRect.top - containerRect.top + contentEl.scrollTop;
    const destino = Math.max(
      0,
      Math.round(topoRelativo - (contentEl.clientHeight / 2 - elRect.height / 2))
    );
    contentEl.scrollTo({ top: destino, left: 0, behavior });
    return;
  }

  const alturaTopo = topChromeEl
    ? topChromeEl.getBoundingClientRect().height
    : 0;
  const alturaViewport = window.visualViewport
    ? window.visualViewport.height
    : window.innerHeight;
  const alturaVisivel = Math.max(0, alturaViewport - alturaTopo);
  const rect = elemento.getBoundingClientRect();
  const topoAbsoluto = rect.top + window.scrollY;
  const centroAlvo = topoAbsoluto + rect.height / 2;
  const centroVisivel = alturaTopo + alturaVisivel / 2;
  const destino = Math.max(0, Math.round(centroAlvo - centroVisivel));

  window.scrollTo({ top: destino, left: 0, behavior });
}

function atualizarExibicaoDataInput(data) {
  const iso = formatarDataISO(data);
  inputDataEl.value = iso;
  if (!dateDisplayEl) return;

  const dia = String(data.getDate()).padStart(2, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const ano = String(data.getFullYear());
  dateDisplayEl.innerHTML = `${dia}/${mes}/<span class="date-year-century">${ano.slice(
    0,
    2
  )}</span>${ano.slice(2)}`;
}

function scrollingDiaAtual(behavior = 'smooth') {
  if (modoVisualizacao === 'calendario') {
    anoCalendario = hoje.getFullYear();
    mesCalendario = hoje.getMonth();
    renderizarCalendario();
    window.scrollTo({ top: 0, left: 0, behavior });
    return;
  }

  const elHoje = document.getElementById('hoje');
  if (!elHoje) {
    dataAlvoIso = null;
    inicializarAno(hoje.getFullYear(), hoje);
    atualizarExibicaoDataInput(hoje);
    requestAnimationFrame(() =>
      rolarParaElemento(document.getElementById('hoje'), behavior)
    );
    return;
  }

  rolarParaElemento(elHoje, behavior);
}

function inicializarAno(ano, dataReferencia = new Date(ano, 0, 1)) {
  contentEl.innerHTML = '';

  const inicioAno = new Date(ano, 0, 1);
  const totalDiasAno = diasNoAno(ano);
  const fimAno = new Date(ano, 11, 31);
  const diasRestantes = Math.round(
    (Date.UTC(fimAno.getFullYear(), fimAno.getMonth(), fimAno.getDate()) -
      Date.UTC(
        dataReferencia.getFullYear(),
        dataReferencia.getMonth(),
        dataReferencia.getDate()
      )) /
      86_400_000
  );

  const diasIniciais =
    diasRestantes < MARGEM_FIM_DE_ANO
      ? totalDiasAno + DIAS_POR_CARREGAMENTO
      : totalDiasAno;

  renderizarPeriodo(inicioAno, diasIniciais);
  observarElementoHoje();
}

function destacarDataAlvo(iso) {
  const anterior = contentEl.querySelector('.is-target');
  if (anterior) {
    anterior.classList.remove('is-target');
  }

  dataAlvoIso = iso;
  if (!iso) return null;

  const alvo = contentEl.querySelector(`[data-date-iso="${iso}"]`);
  if (alvo) {
    alvo.classList.add('is-target');
  }
  return alvo;
}

function irParaData(iso) {
  const data = parseDataISO(iso);
  if (!data) return;

  atualizarExibicaoDataInput(data);
  dataAlvoIso = iso;

  if (modoVisualizacao === 'calendario') {
    anoCalendario = data.getFullYear();
    mesCalendario = data.getMonth();
    renderizarCalendario();
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    return;
  }

  let alvo = contentEl.querySelector(`[data-date-iso="${iso}"]`);
  if (!alvo) {
    inicializarAno(data.getFullYear(), data);
    alvo = contentEl.querySelector(`[data-date-iso="${iso}"]`);
  } else {
    destacarDataAlvo(iso);
  }

  if (alvo) {
    requestAnimationFrame(() => rolarParaElemento(alvo, 'smooth'));
  }
}

// ===== VISÃO CALENDÁRIO MENSAL =====

function renderizarCalendario() {
  const grupo = lerGrupoSelecionado();
  calTituloEl.textContent = `${MESES_PT[mesCalendario]} ${anoCalendario}`;

  if (grupo) {
    const resumo = resumirMesGrupo(anoCalendario, mesCalendario, grupo);
    calResumoEl.innerHTML = `<strong>Grupo ${grupo}:</strong> ${resumo['7']}× 07h · ${resumo['19']}× 19h · ${resumo.F} folgas`;
  } else {
    calResumoEl.textContent =
      'Selecione um grupo (A–E) acima para focar no seu mês.';
  }

  const celulas = gerarGradeMensal(anoCalendario, mesCalendario);
  const htmlDias = celulas
    .map(({ data, mesAtual }) => {
      const iso = formatarDataISO(data);
      const feriado = obterFeriado(data);
      const anotacao = anotacoes[iso];
      const ehHoje = mesmoDia(data, hoje);
      const ehAlvo = dataAlvoIso === iso;
      const turnos = calcularTurnosDoDia(data);

      const classes = ['cal-day'];
      if (!mesAtual) classes.push('is-outside');
      if (ehFimDeSemana(data)) classes.push('is-weekend');
      if (feriado) classes.push('is-holiday');
      if (ehHoje) classes.push('is-today');
      if (ehAlvo) classes.push('is-target');

      let htmlTurno = '';
      if (grupo) {
        const turno = turnos[grupo];
        const classeTurno =
          turno === '7'
            ? 'cal-shift-7'
            : turno === '19'
              ? 'cal-shift-19'
              : 'cal-shift-f';
        htmlTurno = `<span class="cal-shift-pill ${classeTurno}">${turno}</span>`;
      } else {
        const g7 = GRUPOS.find((g) => turnos[g] === '7') || '-';
        const g19 = GRUPOS.find((g) => turnos[g] === '19') || '-';
        htmlTurno = `<div class="cal-all-groups"><span class="cal-all-7">7:${g7}</span><span class="cal-all-19">19:${g19}</span></div>`;
      }

      const htmlDotFeriado = feriado
        ? `<span class="cal-holiday-dot" title="${escaparHtml(feriado)}"></span>`
        : '';

      const htmlNomeFeriado = feriado
        ? `<span class="cal-holiday-name" title="${escaparHtml(
            feriado
          )}">${escaparHtml(feriado)}</span>`
        : '';

      const htmlNota = criarBadgeAnotacaoHtml(anotacao, 'cal-note-chip');

      const partesTitle = [formatarDataBR(data), DIAS_SEMANA[data.getDay()]];
      if (feriado) partesTitle.push(feriado);
      if (anotacao) {
        partesTitle.push(
          anotacao.texto
            ? `${rotuloAnotacao(anotacao)}: ${anotacao.texto}`
            : rotuloAnotacao(anotacao)
        );
      }

      return `<button type="button" class="${classes.join(
        ' '
      )}" data-date-iso="${iso}" title="${escaparHtml(
        partesTitle.join(' · ')
      )}">
        <span class="cal-day-top">
          <span>${data.getDate()}</span>
          ${htmlDotFeriado}
        </span>
        ${htmlTurno}
        ${htmlNomeFeriado}
        ${htmlNota}
      </button>`;
    })
    .join('');

  calGridEl.innerHTML = htmlDias;
  observarElementoHoje();
}

function aplicarModoVisualizacao(modo, persistir = false) {
  modoVisualizacao = modo === 'calendario' ? 'calendario' : 'lista';

  const ehCal = modoVisualizacao === 'calendario';
  contentEl.hidden = ehCal;
  calendarioSectionEl.hidden = !ehCal;

  btnViewLista.setAttribute('aria-pressed', String(!ehCal));
  btnViewCalendario.setAttribute('aria-pressed', String(ehCal));

  if (persistir) {
    salvarStorage(STORAGE_VIEW_KEY, modoVisualizacao);
  }

  if (ehCal) {
    const dataRef = dataAlvoIso ? parseDataISO(dataAlvoIso) || hoje : hoje;
    anoCalendario = dataRef.getFullYear();
    mesCalendario = dataRef.getMonth();
    renderizarCalendario();
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  } else {
    observarElementoHoje();
    const alvo = dataAlvoIso
      ? contentEl.querySelector(`[data-date-iso="${dataAlvoIso}"]`)
      : document.getElementById('hoje');
    if (alvo) {
      requestAnimationFrame(() => rolarParaElemento(alvo, 'instant'));
    }
  }
}

// ===== MODAL DE ANOTAÇÕES DO DIA =====

function atualizarContadorChars() {
  contadorCharsEl.textContent = String(inputTextoAnotacaoEl.value.length);
}

function abrirModalDia(dataIso) {
  const data = parseDataISO(dataIso);
  if (!data) return;

  dataModalIso = dataIso;
  modalTituloEl.textContent = `${formatarDataBR(data)} · ${
    DIAS_SEMANA[data.getDay()]
  }`;

  const feriado = obterFeriado(data);
  if (feriado) {
    modalFeriadoEl.textContent = feriado;
    modalFeriadoEl.hidden = false;
  } else {
    modalFeriadoEl.textContent = '';
    modalFeriadoEl.hidden = true;
  }

  const turnos = calcularTurnosDoDia(data);
  const grupoSelecionado = lerGrupoSelecionado();
  modalTurnosEl.innerHTML = GRUPOS.map((g) => {
    const turno = turnos[g];
    const textoTurno = turno === 'F' ? 'Folga' : `${turno}h`;
    const classeSel = g === grupoSelecionado ? ' is-selected' : '';
    const classeFolga = turno === 'F' ? ' folga' : '';
    return `<div class="modal-turno-item${classeSel}"><strong>Grupo ${g}</strong><span class="${classeFolga}">${textoTurno}</span></div>`;
  }).join('');

  const existente = anotacoes[dataIso];
  const tipoInicial = existente ? existente.tipo : 'nota';
  const radioAlvo = formAnotacaoEl.querySelector(
    `input[name="tipoAnotacao"][value="${tipoInicial}"]`
  );
  if (radioAlvo) {
    radioAlvo.checked = true;
  }

  inputTextoAnotacaoEl.value = existente ? existente.texto : '';
  atualizarContadorChars();
  btnRemoverAnotacao.hidden = !existente;

  if (typeof modalDiaEl.showModal === 'function') {
    modalDiaEl.showModal();
  } else {
    modalDiaEl.setAttribute('open', '');
  }
}

function fecharModalDia() {
  if (typeof modalDiaEl.close === 'function') {
    modalDiaEl.close();
  } else {
    modalDiaEl.removeAttribute('open');
  }
  dataModalIso = null;
}

function aplicarMudancaAnotacao(dataIso) {
  persistirAnotacoes(anotacoes);
  atualizarLinhaLista(dataIso);
  atualizarPainelAnotacoes();
  if (modoVisualizacao === 'calendario') {
    renderizarCalendario();
  }
}

// ===== MODAL DE NOVIDADES DA VERSÃO =====

const ICONES_NOVIDADES = {
  calendario:
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>',
  anotacao:
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>',
  feriado:
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>',
  status:
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>',
  data:
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>',
  tema:
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line></svg>',
};

function renderizarConteudoNovidades() {
  novidadesVersaoBadgeEl.textContent = `Nova versão · v${NOVIDADES_VERSAO.versao}`;
  novidadesTituloEl.textContent = NOVIDADES_VERSAO.titulo;
  novidadesSubtituloEl.textContent = NOVIDADES_VERSAO.subtitulo;

  novidadesListaEl.innerHTML = NOVIDADES_VERSAO.itens
    .map((item) => {
      const svg = ICONES_NOVIDADES[item.icone] || ICONES_NOVIDADES.feriado;
      return `<li class="whats-new-item">
        <span class="whats-new-icon">${svg}</span>
        <div class="whats-new-content">
          <h4>${escaparHtml(item.titulo)}</h4>
          <p>${escaparHtml(item.descricao)}</p>
        </div>
      </li>`;
    })
    .join('');
}

function abrirModalNovidades() {
  renderizarConteudoNovidades();
  if (typeof modalNovidadesEl.showModal === 'function') {
    if (!modalNovidadesEl.open) {
      modalNovidadesEl.showModal();
    }
  } else {
    modalNovidadesEl.setAttribute('open', '');
  }
}

function fecharModalNovidades() {
  marcarNovidadesComoVistas(APP_VERSION);
  if (typeof modalNovidadesEl.close === 'function') {
    if (modalNovidadesEl.open) {
      modalNovidadesEl.close();
    }
  } else {
    modalNovidadesEl.removeAttribute('open');
  }
}

// ===== EVENT LISTENERS =====

// Delegação de clique no cabeçalho para destacar/remover destaque do grupo
headerEl.addEventListener('click', (event) => {
  const botao = event.target.closest('[data-select-group]');
  if (!botao) return;

  const grupoClicado = botao.dataset.selectGroup;
  const atual = lerGrupoSelecionado();
  const proximo = atual === grupoClicado ? null : grupoClicado;

  salvarStorage(STORAGE_GRUPO_KEY, proximo);
  aplicarGrupoSelecionado(proximo);
});

btnViewLista.addEventListener('click', () =>
  aplicarModoVisualizacao('lista', true)
);
btnViewCalendario.addEventListener('click', () =>
  aplicarModoVisualizacao('calendario', true)
);

let ultimoSwipeEm = 0;

function mudarMesCalendario(delta, direcaoAnimacao) {
  mesCalendario += delta;
  if (mesCalendario < 0) {
    mesCalendario = 11;
    anoCalendario -= 1;
  } else if (mesCalendario > 11) {
    mesCalendario = 0;
    anoCalendario += 1;
  }
  renderizarCalendario();

  if (direcaoAnimacao) {
    calGridEl.classList.remove('cal-slide-next', 'cal-slide-prev');
    // Força reflow para reiniciar a animação em swipes/cliques rápidos seguidos
    void calGridEl.offsetWidth;
    calGridEl.classList.add(
      direcaoAnimacao === 'next' ? 'cal-slide-next' : 'cal-slide-prev'
    );
  }
}

btnMesAnterior.addEventListener('click', () => {
  mudarMesCalendario(-1, 'prev');
});

btnMesProximo.addEventListener('click', () => {
  mudarMesCalendario(1, 'next');
});

// Gesto de swipe horizontal para alternar meses com o dedo no modo Mês
let touchInicioX = null;
let touchInicioY = null;
let touchInicioTempo = 0;

calendarioSectionEl.addEventListener(
  'touchstart',
  (event) => {
    if (event.touches.length !== 1) {
      touchInicioX = null;
      return;
    }
    const toque = event.touches[0];
    touchInicioX = toque.clientX;
    touchInicioY = toque.clientY;
    touchInicioTempo = Date.now();
  },
  { passive: true }
);

calendarioSectionEl.addEventListener(
  'touchend',
  (event) => {
    if (touchInicioX === null || event.changedTouches.length === 0) return;

    const toque = event.changedTouches[0];
    const dx = toque.clientX - touchInicioX;
    const dy = toque.clientY - touchInicioY;
    const dt = Date.now() - touchInicioTempo;

    touchInicioX = null;
    touchInicioY = null;

    if (dt <= 600 && Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      ultimoSwipeEm = Date.now();
      if (dx < 0) {
        mudarMesCalendario(1, 'next');
      } else {
        mudarMesCalendario(-1, 'prev');
      }
    }
  },
  { passive: true }
);

calendarioSectionEl.addEventListener(
  'touchcancel',
  () => {
    touchInicioX = null;
    touchInicioY = null;
  },
  { passive: true }
);

// Clique em qualquer dia (Lista ou Calendário) abre o modal de anotação
contentEl.addEventListener('click', (event) => {
  const linha = event.target.closest('.grid-container[data-date-iso]');
  if (!linha) return;
  abrirModalDia(linha.dataset.dateIso);
});

calGridEl.addEventListener('click', (event) => {
  if (Date.now() - ultimoSwipeEm < 250) return;
  const botaoDia = event.target.closest('.cal-day[data-date-iso]');
  if (!botaoDia) return;
  abrirModalDia(botaoDia.dataset.dateIso);
});

inputTextoAnotacaoEl.addEventListener('input', atualizarContadorChars);

formAnotacaoEl.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!dataModalIso) return;

  const tipoMarcado =
    formAnotacaoEl.querySelector('input[name="tipoAnotacao"]:checked')?.value ||
    'nota';
  const texto = inputTextoAnotacaoEl.value;
  const isoSalvo = dataModalIso;

  anotacoes = definirAnotacao(anotacoes, isoSalvo, tipoMarcado, texto);
  aplicarMudancaAnotacao(isoSalvo);
  fecharModalDia();
});

btnRemoverAnotacao.addEventListener('click', () => {
  if (!dataModalIso) return;
  const isoRemovido = dataModalIso;
  anotacoes = removerAnotacao(anotacoes, isoRemovido);
  aplicarMudancaAnotacao(isoRemovido);
  fecharModalDia();
});

btnFecharModal.addEventListener('click', fecharModalDia);
btnCancelarModal.addEventListener('click', fecharModalDia);

// Fecha o modal ao clicar fora (no backdrop)
modalDiaEl.addEventListener('click', (event) => {
  if (event.target === modalDiaEl) {
    fecharModalDia();
  }
});

inputDataEl.addEventListener('click', () => {
  if (typeof inputDataEl.showPicker === 'function') {
    try {
      inputDataEl.showPicker();
    } catch {
      // Alguns navegadores móveis já abrem o seletor nativamente no clique
    }
  }
});

inputDataEl.addEventListener('change', (event) => {
  if (event.target.value) {
    irParaData(event.target.value);
  }
});

btnHoje.addEventListener('click', () => {
  destacarDataAlvo(null);
  atualizarExibicaoDataInput(hoje);
  scrollingDiaAtual('smooth');
});

btnTema.addEventListener('click', () => {
  const atual = document.documentElement.dataset.theme;
  aplicarTema(atual === 'light' ? 'dark' : 'light', true);
});

btnToggleStatus.addEventListener('click', () => {
  const hojeVisivelAntes = modoVisualizacao === 'lista' && btnHoje.hidden;
  const visivel = statusCardEl.hidden;
  aplicarVisibilidadeStatus(visivel, true);
  observarElementoHoje();

  if (hojeVisivelAntes && !dataAlvoIso) {
    requestAnimationFrame(() => scrollingDiaAtual('smooth'));
  }
});

btnNovidades.addEventListener('click', abrirModalNovidades);
btnFecharNovidades.addEventListener('click', fecharModalNovidades);
btnEntendiNovidades.addEventListener('click', fecharModalNovidades);

modalNovidadesEl.addEventListener('cancel', () => {
  marcarNovidadesComoVistas(APP_VERSION);
});

modalNovidadesEl.addEventListener('click', (event) => {
  if (event.target === modalNovidadesEl) {
    fecharModalNovidades();
  }
});

// Cliques nos itens do painel lateral (próximos feriados / anotações)
if (desktopSidebarEl) {
  desktopSidebarEl.addEventListener('click', (event) => {
    const botao = event.target.closest('[data-jump-iso]');
    if (!botao) return;
    irParaData(botao.dataset.jumpIso);
  });
}

// Atalhos de teclado no desktop (←/→ para mudar mês, H para ir para hoje)
document.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (modalDiaEl.open || modalNovidadesEl.open) return;

  const tag = event.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (modoVisualizacao === 'calendario') {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      mudarMesCalendario(-1, 'prev');
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      mudarMesCalendario(1, 'next');
      return;
    }
  }

  if (event.key === 'h' || event.key === 'H') {
    destacarDataAlvo(null);
    atualizarExibicaoDataInput(hoje);
    scrollingDiaAtual('smooth');
  }
});

// Carregamento incremental ao chegar próximo do fim da página ou do container interno (apenas na visão Lista)
function verificarCarregamentoIncremental() {
  if (modoVisualizacao !== 'lista' || carregandoMais || !proximaData) return;

  const distanciaDoFim = usaScrollInterno()
    ? contentEl.scrollHeight - (contentEl.scrollTop + contentEl.clientHeight)
    : document.documentElement.scrollHeight -
      (window.scrollY + window.innerHeight);

  if (distanciaDoFim <= 150) {
    carregandoMais = true;
    renderizarPeriodo(proximaData, DIAS_POR_CARREGAMENTO);
    requestAnimationFrame(() => {
      carregandoMais = false;
    });
  }
}

window.addEventListener('scroll', verificarCarregamentoIncremental, {
  passive: true,
});
contentEl.addEventListener('scroll', verificarCarregamentoIncremental, {
  passive: true,
});

// Atualiza observador caso a janela cruze o breakpoint mobile/desktop
let resizeFrame = null;
window.addEventListener(
  'resize',
  () => {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = null;
      observarElementoHoje();
    });
  },
  { passive: true }
);

// Atualiza o destaque do dia e o status quando o app volta ao primeiro plano,
// mantendo a posição atual de rolagem do usuário.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;

  const agora = new Date();
  if (!mesmoDia(hoje, agora)) {
    const isoAnterior = formatarDataISO(hoje);
    const isoNovo = formatarDataISO(agora);
    hoje = agora;
    if (!dataAlvoIso) {
      atualizarExibicaoDataInput(hoje);
    }
    atualizarLinhaLista(isoAnterior);
    atualizarLinhaLista(isoNovo);
    observarElementoHoje();
    atualizarPainelAnotacoes();
    if (modoVisualizacao === 'calendario') {
      renderizarCalendario();
    }
  }
  atualizarStatusCard();
});

// Inicialização da aplicação
function iniciar() {
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }

  hoje = new Date();
  anoCalendario = hoje.getFullYear();
  mesCalendario = hoje.getMonth();
  atualizarExibicaoDataInput(hoje);

  inicializarTema();

  const statusSalvo = lerStorage(STORAGE_STATUS_KEY);
  aplicarVisibilidadeStatus(statusSalvo !== '0', false);

  aplicarGrupoSelecionado(lerGrupoSelecionado());
  atualizarPainelAnotacoes();
  inicializarAno(hoje.getFullYear(), hoje);

  const viewSalva = lerStorage(STORAGE_VIEW_KEY);
  if (viewSalva === 'calendario') {
    aplicarModoVisualizacao('calendario', false);
  } else {
    let usuarioRolou = false;
    const marcarScrollManual = () => {
      usuarioRolou = true;
    };
    window.addEventListener('touchstart', marcarScrollManual, {
      once: true,
      passive: true,
    });
    window.addEventListener('wheel', marcarScrollManual, {
      once: true,
      passive: true,
    });

    requestAnimationFrame(() => {
      scrollingDiaAtual('instant');
      // Recalcula após o carregamento da fonte externa para manter o dia exatamente centralizado
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          if (!usuarioRolou && modoVisualizacao === 'lista' && !dataAlvoIso) {
            scrollingDiaAtual('instant');
          }
        });
      }
    });
  }

  // Mantém o card de plantão atual sincronizado na troca das 07h / 19h
  setInterval(atualizarStatusCard, 60_000);

  // Exibe a tela de novidades uma única vez após atualização para nova versão
  if (deveExibirNovidades(lerVersaoVista(), APP_VERSION)) {
    requestAnimationFrame(() => abrirModalNovidades());
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', iniciar);
} else {
  iniciar();
}

// Registro do Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./serviceWorker.js')
      .catch((err) => console.error('Falha ao registrar Service Worker:', err));
  });

  let atualizando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (atualizando) return;
    atualizando = true;
    window.location.reload();
  });
}
