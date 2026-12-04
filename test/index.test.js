'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const b = require('..');

const BB_LINHA = '00190.50095 40144.816069 06809.350314 3 37370000000100';
const BB_BARRAS = '00193373700000001000500940144816060680935031';
const LUZ = '836200000005 667800481000 180975657313 001589636081';
const TELEFONE = '846700000017 435900240209 024050002435 842210108119';

test('boleto bancário: lê a linha digitável', () => {
  const r = b.lerBoleto(BB_LINHA, { referencia: '2008-01-01' });
  assert.equal(r.valido, true);
  assert.equal(r.tipo, 'bancario');
  assert.equal(r.banco, '001');
  assert.equal(r.moeda, 'BRL');
  assert.equal(r.valor, 1);
  assert.equal(r.vencimento, '2007-12-31');
  assert.equal(r.codigoBarras, BB_BARRAS);
  assert.equal(r.linhaFormatada, BB_LINHA);
});

test('boleto bancário: código de barras e linha vão e voltam', () => {
  assert.equal(b.codigoBarrasParaLinha(BB_BARRAS), BB_LINHA.replace(/\D/g, ''));
  assert.equal(b.linhaParaCodigoBarras(BB_LINHA), BB_BARRAS);
});

test('boleto bancário: aponta o campo com dígito errado', () => {
  const ruim = BB_LINHA.replace('00190.50095', '00190.50096');
  assert.deepEqual(b.lerBoleto(ruim), { valido: false, erro: 'Dígito do campo 1 não confere' });
  const ruim2 = BB_BARRAS.slice(0, 4) + '4' + BB_BARRAS.slice(5);
  assert.equal(b.lerBoleto(ruim2).erro, 'Dígito verificador geral não confere');
});

test('boleto bancário: valor alterado na linha não passa no DV geral', () => {
  const l = BB_LINHA.replace(/\D/g, '');
  const trocado = l.slice(0, 33) + '37370000000200';
  assert.equal(b.lerBoleto(trocado).erro, 'Dígito verificador geral não confere');
});

test('arrecadação: conta de luz (módulo 10)', () => {
  const r = b.lerBoleto(LUZ);
  assert.equal(r.valido, true);
  assert.equal(r.tipo, 'arrecadacao');
  assert.equal(r.segmento, '3');
  assert.equal(r.segmentoNome, 'Energia elétrica e gás');
  assert.equal(r.valor, 66.78);
  assert.equal(r.empresa, '0048');
  assert.equal(b.codigoBarrasParaLinha(r.codigoBarras), LUZ.replace(/\D/g, ''));
});

test('arrecadação: telefone', () => {
  const r = b.lerBoleto(TELEFONE);
  assert.equal(r.valido, true);
  assert.equal(r.segmentoNome, 'Telecomunicações');
  assert.equal(r.valor, 143.59);
});

test('arrecadação: identificador 8 usa módulo 11', () => {
  // monta um código com identificador 8 e confere que o DV sai pelo módulo 11
  const semDv = '858' + '00000012345' + '0001' + '0001234567890123456789012';
  assert.equal(semDv.length, 43);
  const dv = b.modulo11Arrecadacao(semDv);
  const barras = semDv.slice(0, 3) + dv + semDv.slice(3);
  const r = b.lerBoleto(barras);
  assert.equal(r.valido, true);
  assert.equal(r.valor, 123.45);
  assert.equal(r.segmentoNome, 'Órgãos governamentais');
  const volta = b.lerBoleto(r.linhaDigitavel);
  assert.equal(volta.valido, true);
  assert.equal(volta.codigoBarras, barras);
});

test('arrecadação: valor de referência (identificador 7)', () => {
  const semDv = '867' + '00000000500' + '0001' + '1234567890123456789012345';
  const barras = semDv.slice(0, 3) + b.modulo10(semDv) + semDv.slice(3);
  const r = b.lerBoleto(barras);
  assert.equal(r.valido, true);
  assert.equal(r.valorEfetivo, false);
  assert.equal(r.valor, null);
  assert.equal(r.valorReferencia, '00000000500');
});

test('entradas inválidas não lançam erro', () => {
  assert.equal(b.lerBoleto('123').valido, false);
  assert.equal(b.lerBoleto(null).valido, false);
  assert.match(b.lerBoleto('1'.repeat(48)).erro, /começar com 8/);
  assert.equal(b.validarBoleto(BB_LINHA), true);
  assert.equal(b.validarBoleto('00190.50095 40144.816069 06809.350314 3 37370000000101'), false);
  assert.throws(() => b.linhaParaCodigoBarras('123'));
});

test('fator de vencimento: ciclo antigo e ciclo novo (22/02/2025)', () => {
  assert.equal(b.fatorParaData('1000', '2001-01-01'), '2000-07-03');
  assert.equal(b.fatorParaData('9999', '2025-01-01'), '2025-02-21');
  assert.equal(b.fatorParaData('1000', '2025-03-01'), '2025-02-22');
  assert.equal(b.fatorParaData('1002', '2025-03-01'), '2025-02-24');
  assert.equal(b.fatorParaData('0000'), null);
  assert.equal(b.dataParaFator('2025-02-21'), '9999');
  assert.equal(b.dataParaFator('2025-02-22'), '1000');
  assert.equal(b.dataParaFator(new Date(2000, 6, 3)), '1000');
  assert.throws(() => b.dataParaFator('1999-01-01'), RangeError);
});

test('fator ↔ data vão e voltam em vários anos', () => {
  for (const d of ['2001-05-10', '2010-12-31', '2024-02-29', '2026-12-04', '2040-06-15']) {
    assert.equal(b.fatorParaData(b.dataParaFator(d), d), d);
  }
});

test('módulo 10 e módulo 11', () => {
  assert.equal(b.modulo10('001905009'), 5);
  assert.equal(b.modulo11Bancario('0019373700000001000500940144816060680935031'), 3);
});
