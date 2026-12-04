'use strict';

// Boleto bancário (cobrança, 47 dígitos) e boleto de arrecadação/convênio (contas de consumo e tributos, 48 dígitos).
// Regras: layout padrão FEBRABAN do código de barras e da linha digitável.

const so = (v) => String(v == null ? '' : v).replace(/\D/g, '');

/** Módulo 10: pesos 2,1,2,1... da direita para a esquerda; soma os algarismos de cada produto. */
function modulo10(num) {
  let soma = 0;
  let peso = 2;
  for (let i = num.length - 1; i >= 0; i--) {
    let p = Number(num[i]) * peso;
    if (p > 9) p = Math.floor(p / 10) + (p % 10);
    soma += p;
    peso = peso === 2 ? 1 : 2;
  }
  return (10 - (soma % 10)) % 10;
}

/** Soma do módulo 11 com pesos 2 a 9 da direita para a esquerda. */
function soma11(num) {
  let soma = 0;
  let peso = 2;
  for (let i = num.length - 1; i >= 0; i--) {
    soma += Number(num[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  return soma;
}

/** DV geral do código de barras do boleto bancário: 0, 10 e 11 viram 1. */
function dvBancario(num) {
  const dv = 11 - (soma11(num) % 11);
  return dv === 0 || dv === 10 || dv === 11 ? 1 : dv;
}

/** DV módulo 11 da arrecadação: resto 0 ou 1 vira 0. */
function dvArrecadacao11(num) {
  const resto = soma11(num) % 11;
  return resto === 0 || resto === 1 ? 0 : 11 - resto;
}

// ---- fator de vencimento ----
const DIA = 86400000;
const BASE = Date.UTC(1997, 9, 7); // 07/10/1997 = fator 0
// Em 22/02/2025 o fator chegou a 9999 e recomeçou em 1000 (FEBRABAN). Cada ciclo tem 9000 dias.

function paraISO(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

function hojeUTC() {
  const d = new Date();
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}

function dataUTC(ref) {
  if (ref == null) return hojeUTC();
  if (ref instanceof Date) return Date.UTC(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ref));
  if (!m) throw new TypeError('Data deve ser Date ou "AAAA-MM-DD"');
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/**
 * Converte o fator de vencimento (4 dígitos) em data "AAAA-MM-DD".
 * Como o fator se repete a cada 9000 dias, escolhe a data mais perto da referência (padrão: hoje).
 * Fator 0000 = boleto sem vencimento (retorna null).
 */
function fatorParaData(fator, referencia) {
  const f = Number(fator);
  if (!Number.isInteger(f) || f < 0 || f > 9999) throw new RangeError('Fator deve ter até 4 dígitos');
  if (f === 0) return null;
  const ref = dataUTC(referencia);
  let melhor = null;
  for (let ciclo = 0; ciclo < 6; ciclo++) {
    if (ciclo > 0 && f < 1000) break;
    const ms = BASE + (f + ciclo * 9000) * DIA;
    if (melhor === null || Math.abs(ms - ref) < Math.abs(melhor - ref)) melhor = ms;
  }
  return paraISO(melhor);
}

/** Converte uma data em fator de vencimento (4 dígitos, já no ciclo certo). */
function dataParaFator(data) {
  const dias = Math.round((dataUTC(data) - BASE) / DIA);
  if (dias < 1000) throw new RangeError('Data anterior a 03/07/2000 (fator 1000)');
  const f = ((dias - 1000) % 9000) + 1000;
  return String(f).padStart(4, '0');
}

// ---- conversões ----

function bancarioLinhaParaBarras(l) {
  return l.slice(0, 4) + l[32] + l.slice(33, 47) + l.slice(4, 9) + l.slice(10, 20) + l.slice(21, 31);
}

function bancarioBarrasParaLinha(c) {
  const c1 = c.slice(0, 4) + c.slice(19, 24);
  const c2 = c.slice(24, 34);
  const c3 = c.slice(34, 44);
  return c1 + modulo10(c1) + c2 + modulo10(c2) + c3 + modulo10(c3) + c[4] + c.slice(5, 19);
}

function arrecadacaoLinhaParaBarras(l) {
  return l.slice(0, 11) + l.slice(12, 23) + l.slice(24, 35) + l.slice(36, 47);
}

function dvArrecadacaoPorTipo(tipo) {
  return tipo === '6' || tipo === '7' ? modulo10 : dvArrecadacao11;
}

function arrecadacaoBarrasParaLinha(c) {
  const dv = dvArrecadacaoPorTipo(c[2]);
  let linha = '';
  for (let i = 0; i < 44; i += 11) {
    const bloco = c.slice(i, i + 11);
    linha += bloco + dv(bloco);
  }
  return linha;
}

const SEGMENTOS = {
  1: 'Prefeituras',
  2: 'Saneamento',
  3: 'Energia elétrica e gás',
  4: 'Telecomunicações',
  5: 'Órgãos governamentais',
  6: 'Carnês e assemelhados (ou demais empresas identificadas por CNPJ)',
  7: 'Multas de trânsito',
  9: 'Uso exclusivo do banco',
};

function formatarLinha(l) {
  if (l.length === 47) {
    return `${l.slice(0, 5)}.${l.slice(5, 10)} ${l.slice(10, 15)}.${l.slice(15, 21)} ${l.slice(21, 26)}.${l.slice(26, 32)} ${l[32]} ${l.slice(33)}`;
  }
  if (l.length === 48) {
    return [0, 12, 24, 36].map((i) => `${l.slice(i, i + 11)}-${l[i + 11]}`).join(' ');
  }
  return l;
}

function erro(motivo) {
  return { valido: false, erro: motivo };
}

/**
 * Lê uma linha digitável (47 ou 48 dígitos) ou um código de barras (44 dígitos).
 * Aceita pontos, espaços e traços. Retorna { valido, tipo, ... } sem lançar exceção.
 */
function lerBoleto(entrada, opcoes = {}) {
  const n = so(entrada);
  let barras;
  let linha;
  let tipo;

  if (n.length === 47) {
    tipo = 'bancario';
    const campos = [[0, 9], [10, 20], [21, 31]];
    for (let i = 0; i < 3; i++) {
      const [a, b] = campos[i];
      if (modulo10(n.slice(a, b)) !== Number(n[b])) return erro(`Dígito do campo ${i + 1} não confere`);
    }
    linha = n;
    barras = bancarioLinhaParaBarras(n);
  } else if (n.length === 48) {
    if (n[0] !== '8') return erro('Linha de 48 dígitos deve começar com 8 (arrecadação)');
    tipo = 'arrecadacao';
    const dv = dvArrecadacaoPorTipo(n[2]);
    for (let i = 0; i < 4; i++) {
      const bloco = n.slice(i * 12, i * 12 + 11);
      if (dv(bloco) !== Number(n[i * 12 + 11])) return erro(`Dígito do bloco ${i + 1} não confere`);
    }
    linha = n;
    barras = arrecadacaoLinhaParaBarras(n);
  } else if (n.length === 44) {
    tipo = n[0] === '8' ? 'arrecadacao' : 'bancario';
    barras = n;
  } else {
    return erro(`Tamanho inválido: ${n.length} dígitos (esperado 44, 47 ou 48)`);
  }

  if (tipo === 'bancario') {
    const dvGeral = dvBancario(barras.slice(0, 4) + barras.slice(5));
    if (dvGeral !== Number(barras[4])) return erro('Dígito verificador geral não confere');
    if (!linha) linha = bancarioBarrasParaLinha(barras);
    const fator = barras.slice(5, 9);
    const centavos = Number(barras.slice(9, 19));
    return {
      valido: true,
      tipo,
      codigoBarras: barras,
      linhaDigitavel: linha,
      linhaFormatada: formatarLinha(linha),
      banco: barras.slice(0, 3),
      moeda: barras[3] === '9' ? 'BRL' : barras[3],
      fatorVencimento: fator,
      vencimento: fatorParaData(fator, opcoes.referencia),
      valor: centavos / 100,
      campoLivre: barras.slice(19),
    };
  }

  if (!['6', '7', '8', '9'].includes(barras[2])) return erro('Identificador de valor inválido (3º dígito deve ser 6, 7, 8 ou 9)');
  const dvf = barras[2] === '6' || barras[2] === '7' ? modulo10 : dvArrecadacao11;
  if (dvf(barras.slice(0, 3) + barras.slice(4)) !== Number(barras[3])) return erro('Dígito verificador geral não confere');
  if (!linha) linha = arrecadacaoBarrasParaLinha(barras);
  const efetivo = barras[2] === '6' || barras[2] === '8';
  const segmento = barras[1];
  return {
    valido: true,
    tipo,
    codigoBarras: barras,
    linhaDigitavel: linha,
    linhaFormatada: formatarLinha(linha),
    segmento,
    segmentoNome: SEGMENTOS[segmento] || 'Desconhecido',
    valorEfetivo: efetivo,
    valor: efetivo ? Number(barras.slice(4, 15)) / 100 : null,
    valorReferencia: efetivo ? null : barras.slice(4, 15),
    empresa: segmento === '6' ? barras.slice(15, 23) : barras.slice(15, 19),
  };
}

/** true se a linha digitável ou o código de barras forem válidos. */
function validarBoleto(entrada) {
  return lerBoleto(entrada).valido;
}

/** Linha digitável → código de barras (44 dígitos). Lança erro se for inválida. */
function linhaParaCodigoBarras(linha) {
  const r = lerBoleto(linha);
  if (!r.valido) throw new Error(r.erro);
  return r.codigoBarras;
}

/** Código de barras → linha digitável (só dígitos). Lança erro se for inválido. */
function codigoBarrasParaLinha(barras) {
  const r = lerBoleto(barras);
  if (!r.valido) throw new Error(r.erro);
  return r.linhaDigitavel;
}

module.exports = {
  lerBoleto,
  validarBoleto,
  linhaParaCodigoBarras,
  codigoBarrasParaLinha,
  formatarLinha: (v) => formatarLinha(so(v)),
  fatorParaData,
  dataParaFator,
  modulo10: (v) => modulo10(so(v)),
  modulo11Bancario: (v) => dvBancario(so(v)),
  modulo11Arrecadacao: (v) => dvArrecadacao11(so(v)),
};
