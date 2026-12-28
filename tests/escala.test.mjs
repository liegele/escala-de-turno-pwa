import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GRUPOS,
  ESCALA_12,
  indiceNoCiclo,
  calcularTurnosDoDia,
  formatarDataBR,
  formatarDataISO,
  parseDataISO,
  mesmoDia,
  ehFimDeSemana,
  ehAnoBissexto,
  diasNoAno,
  adicionarDias,
  obterPlantaoAgora,
  obterStatusGrupo,
  gerarGradeMensal,
  resumirMesGrupo,
} from '../escala.js';

test('mantém paridade exata com a transição de 19/05/2023', () => {
  const data = new Date(2023, 4, 19);
  assert.deepEqual(
    Object.fromEntries(GRUPOS.map((g) => [g, indiceNoCiclo(data, g)])),
    { A: 8, B: 2, C: 0, D: 6, E: 4 }
  );
});

test('mantém paridade exata com 01/01/2024 (início de ano bissexto)', () => {
  const data = new Date(2024, 0, 1);
  assert.deepEqual(
    Object.fromEntries(GRUPOS.map((g) => [g, indiceNoCiclo(data, g)])),
    { A: 5, B: 9, C: 7, D: 3, E: 1 }
  );
  assert.deepEqual(calcularTurnosDoDia(data), {
    A: 'F',
    B: 'F',
    C: 'F',
    D: '19',
    E: '7',
  });
});

test('mantém paridade exata com 01/01/2025 (após ano bissexto 2024)', () => {
  const data = new Date(2025, 0, 1);
  assert.deepEqual(
    Object.fromEntries(GRUPOS.map((g) => [g, indiceNoCiclo(data, g)])),
    { A: 1, B: 5, C: 3, D: 9, E: 7 }
  );
  assert.deepEqual(calcularTurnosDoDia(data), {
    A: '7',
    B: 'F',
    C: '19',
    D: 'F',
    E: 'F',
  });
});

test('mantém paridade exata com 01/01/2026', () => {
  const data = new Date(2026, 0, 1);
  assert.deepEqual(
    Object.fromEntries(GRUPOS.map((g) => [g, indiceNoCiclo(data, g)])),
    { A: 6, B: 0, C: 8, D: 4, E: 2 }
  );
  assert.deepEqual(calcularTurnosDoDia(data), {
    A: 'F',
    B: '7',
    C: 'F',
    D: 'F',
    E: '19',
  });
});

test('calcula corretamente 01/01/2027, 01/01/2028 e 01/01/2029 (pós-bissexto)', () => {
  assert.deepEqual(
    Object.fromEntries(
      GRUPOS.map((g) => [g, indiceNoCiclo(new Date(2027, 0, 1), g)])
    ),
    { A: 1, B: 5, C: 3, D: 9, E: 7 }
  );
  assert.deepEqual(
    Object.fromEntries(
      GRUPOS.map((g) => [g, indiceNoCiclo(new Date(2028, 0, 1), g)])
    ),
    { A: 6, B: 0, C: 8, D: 4, E: 2 }
  );
  assert.deepEqual(
    Object.fromEntries(
      GRUPOS.map((g) => [g, indiceNoCiclo(new Date(2029, 0, 1), g)])
    ),
    { A: 2, B: 6, C: 4, D: 0, E: 8 }
  );
});

test('em todo dia há exatamente 1 grupo às 7h, 1 às 19h e 3 de folga', () => {
  const inicio = new Date(2026, 0, 1);
  for (let i = 0; i < 400; i++) {
    const turnos = Object.values(calcularTurnosDoDia(adicionarDias(inicio, i)));
    assert.equal(turnos.filter((t) => t === '7').length, 1);
    assert.equal(turnos.filter((t) => t === '19').length, 1);
    assert.equal(turnos.filter((t) => t === 'F').length, 3);
  }
});

test('ciclo completo de 10 dias segue exatamente 7,7,19,19 e 6 folgas', () => {
  const inicio = new Date(2026, 0, 1);
  const sequenciaB = [];
  for (let i = 0; i < 10; i++) {
    sequenciaB.push(calcularTurnosDoDia(adicionarDias(inicio, i)).B);
  }
  assert.deepEqual(sequenciaB, ESCALA_12);
});

test('horário dentro do dia não altera o turno calculado', () => {
  const manha = new Date(2026, 6, 15, 0, 1, 0);
  const noite = new Date(2026, 6, 15, 23, 59, 59);
  assert.deepEqual(calcularTurnosDoDia(manha), calcularTurnosDoDia(noite));
});

test('obterPlantaoAgora trata corretamente madrugada (00h–07h), dia (07h–19h) e noite (19h–00h)', () => {
  // Em 01/01/2026: B=7, E=19. Em 02/01/2026: B=7, E=19. Em 31/12/2025: B=F(9), E=7(1), D=19(3)
  const madrugada = obterPlantaoAgora(new Date(2026, 0, 1, 2, 30));
  assert.deepEqual(madrugada, {
    grupoAtual: 'D', // turno das 19h iniciado em 31/12/2025
    faixaAtual: '19h–07h',
    proximoGrupo: 'B', // entra às 07h de 01/01/2026
    proximoHorario: '07h',
  });

  const dia = obterPlantaoAgora(new Date(2026, 0, 1, 10, 0));
  assert.deepEqual(dia, {
    grupoAtual: 'B',
    faixaAtual: '07h–19h',
    proximoGrupo: 'E',
    proximoHorario: '19h',
  });

  const noite = obterPlantaoAgora(new Date(2026, 0, 1, 21, 0));
  assert.deepEqual(noite, {
    grupoAtual: 'E',
    faixaAtual: '19h–07h',
    proximoGrupo: 'B', // entra às 07h de 02/01/2026
    proximoHorario: '07h',
  });
});

test('obterStatusGrupo resume corretamente dias de trabalho e dias de folga', () => {
  const jan1 = new Date(2026, 0, 1);

  // Grupo B em 01/01/2026: idx 0 -> 1º dia de trabalho (07h), folga em 05/01
  const statusB = obterStatusGrupo(jan1, 'B');
  assert.equal(statusB.tipo, 'trabalho');
  assert.equal(statusB.diaNoBloco, 1);
  assert.equal(statusB.diasRestantes, 4);
  assert.equal(formatarDataBR(statusB.proximaMudancaData), '05/01/2026');

  // Grupo E em 01/01/2026: idx 2 -> 3º dia de trabalho (19h), folga em 03/01
  const statusE = obterStatusGrupo(jan1, 'E');
  assert.equal(statusE.tipo, 'trabalho');
  assert.equal(statusE.turno, '19');
  assert.equal(statusE.diaNoBloco, 3);
  assert.equal(formatarDataBR(statusE.proximaMudancaData), '03/01/2026');

  // Grupo A em 01/01/2026: idx 6 -> 3º dia de folga de 6, volta em 05/01
  const statusA = obterStatusGrupo(jan1, 'A');
  assert.equal(statusA.tipo, 'folga');
  assert.equal(statusA.diaNoBloco, 3);
  assert.equal(statusA.diasRestantes, 4);
  assert.equal(formatarDataBR(statusA.proximaMudancaData), '05/01/2026');
});

test('utilitários de data funcionam corretamente', () => {
  assert.equal(formatarDataBR(new Date(2026, 0, 5)), '05/01/2026');
  assert.equal(formatarDataBR(new Date(2026, 11, 28)), '28/12/2026');
  assert.equal(formatarDataISO(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(formatarDataBR(parseDataISO('2027-07-15')), '15/07/2027');
  assert.equal(parseDataISO('2026-02-30'), null);
  assert.equal(parseDataISO('invalida'), null);
  assert.equal(
    mesmoDia(new Date(2026, 5, 10, 8), new Date(2026, 5, 10, 22)),
    true
  );
  assert.equal(mesmoDia(new Date(2026, 5, 10), new Date(2026, 5, 11)), false);
  assert.equal(ehFimDeSemana(new Date(2026, 0, 3)), true);
  assert.equal(ehFimDeSemana(new Date(2026, 0, 4)), true);
  assert.equal(ehFimDeSemana(new Date(2026, 0, 5)), false);
  assert.equal(ehAnoBissexto(2024), true);
  assert.equal(ehAnoBissexto(2026), false);
  assert.equal(ehAnoBissexto(2028), true);
  assert.equal(diasNoAno(2026), 365);
  assert.equal(diasNoAno(2028), 366);
});

test('gerarGradeMensal monta semanas completas domingo–sábado e resumirMesGrupo soma corretamente', () => {
  // Fevereiro 2026: começa no domingo (01/02) e tem 28 dias -> exatamente 28 células
  const fev2026 = gerarGradeMensal(2026, 1);
  assert.equal(fev2026.length, 28);
  assert.equal(fev2026[0].data.getDay(), 0);
  assert.equal(fev2026.filter((c) => c.mesAtual).length, 28);

  // Dezembro 2026: começa na terça (01/12), 31 dias -> 35 células
  const dez2026 = gerarGradeMensal(2026, 11);
  assert.equal(dez2026.length, 35);
  assert.equal(dez2026[0].data.getDay(), 0);
  assert.equal(dez2026[0].mesAtual, false);
  assert.equal(dez2026.filter((c) => c.mesAtual).length, 31);

  const resumo = resumirMesGrupo(2026, 11, 'B');
  assert.equal(resumo['7'] + resumo['19'] + resumo.F, 31);
});
