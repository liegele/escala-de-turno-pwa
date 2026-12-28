import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_VERSION,
  NOVIDADES_VERSAO,
  STORAGE_VERSAO_VISTA_KEY,
  deveExibirNovidades,
  lerVersaoVista,
  marcarNovidadesComoVistas,
} from '../novidades.js';

function criarStorageMemoria() {
  const dados = new Map();
  return {
    getItem: (k) => (dados.has(k) ? dados.get(k) : null),
    setItem: (k, v) => dados.set(k, String(v)),
    removeItem: (k) => dados.delete(k),
  };
}

test('exibe novidades quando usuário ainda não viu a versão atual ou veio de versão antiga', () => {
  assert.equal(deveExibirNovidades(null, APP_VERSION), true);
  assert.equal(deveExibirNovidades('1.0.0', APP_VERSION), true);
  assert.equal(deveExibirNovidades(APP_VERSION, APP_VERSION), false);
});

test('persiste versão vista corretamente no storage', () => {
  const storage = criarStorageMemoria();
  assert.equal(lerVersaoVista(storage), null);
  assert.equal(deveExibirNovidades(lerVersaoVista(storage)), true);

  marcarNovidadesComoVistas(APP_VERSION, storage);
  assert.equal(storage.getItem(STORAGE_VERSAO_VISTA_KEY), APP_VERSION);
  assert.equal(deveExibirNovidades(lerVersaoVista(storage)), false);
});

test('lista de novidades está estruturada com título e descrição em todos os itens', () => {
  assert.equal(NOVIDADES_VERSAO.versao, APP_VERSION);
  assert.ok(NOVIDADES_VERSAO.itens.length >= 4);
  for (const item of NOVIDADES_VERSAO.itens) {
    assert.ok(item.titulo.trim().length > 0);
    assert.ok(item.descricao.trim().length > 0);
  }
});
