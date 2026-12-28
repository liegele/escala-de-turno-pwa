import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularPascoa,
  obterFeriado,
  obterProximosFeriados,
} from '../feriados.js';
import { formatarDataISO } from '../escala.js';

test('calcula corretamente o Domingo de Páscoa de 2024 a 2028', () => {
  assert.equal(formatarDataISO(calcularPascoa(2024)), '2024-03-31');
  assert.equal(formatarDataISO(calcularPascoa(2025)), '2025-04-20');
  assert.equal(formatarDataISO(calcularPascoa(2026)), '2026-04-05');
  assert.equal(formatarDataISO(calcularPascoa(2027)), '2027-03-28');
  assert.equal(formatarDataISO(calcularPascoa(2028)), '2028-04-16');
});

test('identifica feriados nacionais fixos e móveis em 2026', () => {
  assert.equal(obterFeriado(new Date(2026, 0, 1)), 'Confraternização Universal');
  assert.equal(obterFeriado(new Date(2026, 1, 17)), 'Carnaval');
  assert.equal(obterFeriado(new Date(2026, 3, 3)), 'Sexta-Feira Santa');
  assert.equal(obterFeriado(new Date(2026, 3, 5)), 'Páscoa');
  assert.equal(obterFeriado(new Date(2026, 3, 21)), 'Tiradentes');
  assert.equal(obterFeriado(new Date(2026, 4, 1)), 'Dia do Trabalho');
  assert.equal(obterFeriado(new Date(2026, 5, 4)), 'Corpus Christi');
  assert.equal(obterFeriado(new Date(2026, 8, 7)), 'Independência do Brasil');
  assert.equal(obterFeriado(new Date(2026, 9, 12)), 'Nossa Sra. Aparecida');
  assert.equal(obterFeriado(new Date(2026, 10, 2)), 'Finados');
  assert.equal(obterFeriado(new Date(2026, 10, 15)), 'Proclamação da República');
  assert.equal(obterFeriado(new Date(2026, 10, 20)), 'Consciência Negra');
  assert.equal(obterFeriado(new Date(2026, 11, 25)), 'Natal');
  assert.equal(obterFeriado(new Date(2026, 6, 10)), null);
});

test('Consciência Negra passa a ser feriado nacional a partir de 2024', () => {
  assert.equal(obterFeriado(new Date(2023, 10, 20)), null);
  assert.equal(obterFeriado(new Date(2024, 10, 20)), 'Consciência Negra');
});

test('Carnaval cai corretamente em 29/02 no ano bissexto de 2028', () => {
  assert.equal(obterFeriado(new Date(2028, 1, 29)), 'Carnaval');
});

test('obterProximosFeriados cruza corretamente a virada de ano', () => {
  const proximos = obterProximosFeriados(new Date(2026, 11, 28), 3);
  assert.equal(proximos.length, 3);
  assert.equal(proximos[0].iso, '2027-01-01');
  assert.equal(proximos[0].nome, 'Confraternização Universal');
  assert.equal(proximos[1].iso, '2027-02-09');
  assert.equal(proximos[1].nome, 'Carnaval');
  assert.equal(proximos[2].iso, '2027-03-26');
  assert.equal(proximos[2].nome, 'Sexta-Feira Santa');
});
