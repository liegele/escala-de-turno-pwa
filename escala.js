export const GRUPOS = ['A', 'B', 'C', 'D', 'E'];

export const ESCALA_12 = ['7', '7', '19', '19', 'F', 'F', 'F', 'F', 'F', 'F'];

export const DIAS_SEMANA = [
  'domingo',
  'segunda',
  'terça',
  'quarta',
  'quinta',
  'sexta',
  'sábado',
];

export const DIAS_SEMANA_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export const MESES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const DIA_EM_MS = 86_400_000;

// Data-âncora imutável: 01/01/2026 (ciclo contínuo de 10 dias da escala 4x6 12h)
const ANCORA_UTC = Date.UTC(2026, 0, 1);
const INDICE_ANCORA = {
  A: 6,
  B: 0,
  C: 8,
  D: 4,
  E: 2,
};

export function diferencaEmDias(data) {
  const dataUtc = Date.UTC(
    data.getFullYear(),
    data.getMonth(),
    data.getDate()
  );
  return Math.round((dataUtc - ANCORA_UTC) / DIA_EM_MS);
}

export function indiceNoCiclo(data, grupo) {
  const inicio = INDICE_ANCORA[grupo];
  if (inicio === undefined) {
    throw new Error(`Grupo inválido: ${grupo}`);
  }
  const ciclo = ESCALA_12.length;
  const deslocamento = inicio + diferencaEmDias(data);
  return ((deslocamento % ciclo) + ciclo) % ciclo;
}

export function turnoDoDia(data, grupo) {
  return ESCALA_12[indiceNoCiclo(data, grupo)];
}

export function calcularTurnosDoDia(data) {
  const turnos = {};
  for (const grupo of GRUPOS) {
    turnos[grupo] = turnoDoDia(data, grupo);
  }
  return turnos;
}

export function formatarDataBR(data) {
  const dia = String(data.getDate()).padStart(2, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const ano = data.getFullYear();
  return `${dia}/${mes}/${ano}`;
}

export function formatarDataCurtaBR(data) {
  const dia = String(data.getDate()).padStart(2, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  return `${dia}/${mes}`;
}

export function formatarDataISO(data) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function parseDataISO(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const ano = Number(match[1]);
  const mes = Number(match[2]) - 1;
  const dia = Number(match[3]);
  const data = new Date(ano, mes, dia);
  if (
    data.getFullYear() !== ano ||
    data.getMonth() !== mes ||
    data.getDate() !== dia
  ) {
    return null;
  }
  return data;
}

export function mesmoDia(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function ehFimDeSemana(data) {
  const diaSemana = data.getDay();
  return diaSemana === 0 || diaSemana === 6;
}

export function ehAnoBissexto(ano) {
  return (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
}

export function diasNoAno(ano) {
  return ehAnoBissexto(ano) ? 366 : 365;
}

export function adicionarDias(data, dias) {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate() + dias);
}

function encontrarGrupoNoTurno(data, turnoAlvo) {
  const turnos = calcularTurnosDoDia(data);
  return GRUPOS.find((grupo) => turnos[grupo] === turnoAlvo) || null;
}

/**
 * Retorna quem está no plantão no instante `agora` e quem entra na próxima troca.
 * - 00:00–06:59: plantão noturno (19h–07h) iniciado no dia anterior; próximo às 07h de hoje.
 * - 07:00–18:59: plantão diurno (07h–19h) de hoje; próximo às 19h de hoje.
 * - 19:00–23:59: plantão noturno (19h–07h) de hoje; próximo às 07h de amanhã.
 */
export function obterPlantaoAgora(agora) {
  const hora = agora.getHours();

  if (hora < 7) {
    const ontem = adicionarDias(agora, -1);
    return {
      grupoAtual: encontrarGrupoNoTurno(ontem, '19'),
      faixaAtual: '19h–07h',
      proximoGrupo: encontrarGrupoNoTurno(agora, '7'),
      proximoHorario: '07h',
    };
  }

  if (hora < 19) {
    return {
      grupoAtual: encontrarGrupoNoTurno(agora, '7'),
      faixaAtual: '07h–19h',
      proximoGrupo: encontrarGrupoNoTurno(agora, '19'),
      proximoHorario: '19h',
    };
  }

  const amanha = adicionarDias(agora, 1);
  return {
    grupoAtual: encontrarGrupoNoTurno(agora, '19'),
    faixaAtual: '19h–07h',
    proximoGrupo: encontrarGrupoNoTurno(amanha, '7'),
    proximoHorario: '07h',
  };
}

/**
 * Retorna um resumo estruturado do ponto do ciclo 4x6 em que `grupo` está na data `data`.
 */
export function obterStatusGrupo(data, grupo) {
  const idx = indiceNoCiclo(data, grupo);
  const turno = ESCALA_12[idx];

  if (turno === 'F') {
    const diaFolga = idx - 3; // 1..6
    const diasParaVoltar = 10 - idx; // 1..6
    const dataProximoTurno = adicionarDias(data, diasParaVoltar);
    return {
      grupo,
      tipo: 'folga',
      turno: 'F',
      diaNoBloco: diaFolga,
      totalBloco: 6,
      diasRestantes: diasParaVoltar,
      proximaMudancaData: dataProximoTurno,
      resumo: `${diaFolga}º de 6 dias de folga • Volta em ${formatarDataCurtaBR(
        dataProximoTurno
      )} às 07h`,
    };
  }

  const diaTrabalho = idx + 1; // 1..4
  const diasParaFolga = 4 - idx; // 1..4
  const dataProximaFolga = adicionarDias(data, diasParaFolga);
  const horarioTexto = turno === '7' ? '07h' : '19h';

  return {
    grupo,
    tipo: 'trabalho',
    turno,
    diaNoBloco: diaTrabalho,
    totalBloco: 4,
    diasRestantes: diasParaFolga,
    proximaMudancaData: dataProximaFolga,
    resumo: `Turno das ${horarioTexto} (${diaTrabalho}º de 4 dias) • Folga em ${formatarDataCurtaBR(
      dataProximaFolga
    )}`,
  };
}

/**
 * Gera a matriz de dias para exibição em calendário mensal (semanas de domingo a sábado),
 * incluindo dias de preenchimento do mês anterior/seguinte com `mesAtual: false`.
 */
export function gerarGradeMensal(ano, mes) {
  const primeiroDia = new Date(ano, mes, 1);
  const ultimoDia = new Date(ano, mes + 1, 0);
  const deslocamentoInicio = primeiroDia.getDay(); // 0 = domingo
  const totalDiasMes = ultimoDia.getDate();
  const totalCelulas = Math.ceil((deslocamentoInicio + totalDiasMes) / 7) * 7;

  const inicioGrade = adicionarDias(primeiroDia, -deslocamentoInicio);
  const celulas = [];

  for (let i = 0; i < totalCelulas; i++) {
    const data = adicionarDias(inicioGrade, i);
    celulas.push({
      data,
      mesAtual: data.getMonth() === mes && data.getFullYear() === ano,
    });
  }

  return celulas;
}

/**
 * Resume quantos turnos de 7h, 19h e folgas um grupo tem em um mês específico.
 */
export function resumirMesGrupo(ano, mes, grupo) {
  const totalDias = new Date(ano, mes + 1, 0).getDate();
  const contagem = { '7': 0, '19': 0, F: 0 };

  for (let dia = 1; dia <= totalDias; dia++) {
    const turno = turnoDoDia(new Date(ano, mes, dia), grupo);
    contagem[turno] += 1;
  }

  return contagem;
}
