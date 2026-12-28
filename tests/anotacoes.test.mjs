import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarAnotacao,
  desserializarAnotacoes,
  definirAnotacao,
  removerAnotacao,
  rotuloAnotacao,
  listarAnotacoesOrdenadas,
  escaparHtml,
  TAMANHO_MAX_TEXTO,
} from '../anotacoes.js';

test('normalizarAnotacao valida tipo, remove espaços extras e limita tamanho', () => {
  assert.deepEqual(normalizarAnotacao('troca', '  Troquei com João  '), {
    tipo: 'troca',
    texto: 'Troquei com João',
  });
  assert.deepEqual(normalizarAnotacao('ferias', ''), {
    tipo: 'ferias',
    texto: '',
  });
  // Nota sem texto retorna null (nada para salvar)
  assert.equal(normalizarAnotacao('nota', '   '), null);
  // Tipo desconhecido cai em 'nota'
  assert.deepEqual(normalizarAnotacao('desconhecido', 'Lembrete'), {
    tipo: 'nota',
    texto: 'Lembrete',
  });
  // Limita texto ao máximo configurado
  const textoLongo = 'a'.repeat(TAMANHO_MAX_TEXTO + 50);
  assert.equal(normalizarAnotacao('nota', textoLongo).texto.length, TAMANHO_MAX_TEXTO);
});

test('desserializarAnotacoes ignora entradas corrompidas ou inválidas', () => {
  assert.deepEqual(desserializarAnotacoes('json-invalido'), {});
  assert.deepEqual(desserializarAnotacoes('[]'), {});
  const bruto = JSON.stringify({
    '2026-12-28': { tipo: 'troca', texto: 'Com Maria' },
    'data-ruim': { tipo: 'ferias', texto: '' },
    '2026-12-29': { tipo: 'nota', texto: '   ' },
  });
  assert.deepEqual(desserializarAnotacoes(bruto), {
    '2026-12-28': { tipo: 'troca', texto: 'Com Maria' },
  });
});

test('definirAnotacao e removerAnotacao operam de forma imutável', () => {
  const inicial = {};
  const comTroca = definirAnotacao(inicial, '2026-12-28', 'troca', 'Plantão 19h');
  assert.deepEqual(inicial, {});
  assert.equal(rotuloAnotacao(comTroca['2026-12-28']), 'Troca');

  const semTroca = removerAnotacao(comTroca, '2026-12-28');
  assert.deepEqual(semTroca, {});
  assert.ok('2026-12-28' in comTroca);
});

test('escaparHtml previne injeção de HTML em notas livres', () => {
  assert.equal(
    escaparHtml('<script>"alert(\'x\') &"</script>'),
    '&lt;script&gt;&quot;alert(&#39;x&#39;) &amp;&quot;&lt;/script&gt;'
  );
});

test('listarAnotacoesOrdenadas ordena por data e prioriza futuras', () => {
  const mapa = {
    '2026-12-30': { tipo: 'troca', texto: 'Com João' },
    '2026-12-20': { tipo: 'nota', texto: 'Passada' },
    '2027-01-05': { tipo: 'ferias', texto: '' },
  };
  const futuras = listarAnotacoesOrdenadas(mapa, '2026-12-28', 5);
  assert.deepEqual(
    futuras.map((x) => x.iso),
    ['2026-12-30', '2027-01-05']
  );

  // Sem futuras, retorna as mais recentes
  const recentes = listarAnotacoesOrdenadas(mapa, '2028-01-01', 2);
  assert.deepEqual(
    recentes.map((x) => x.iso),
    ['2027-01-05', '2026-12-30']
  );
});
