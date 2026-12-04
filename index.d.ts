export interface BoletoInvalido {
  valido: false;
  erro: string;
}

interface BoletoBase {
  valido: true;
  codigoBarras: string;
  linhaDigitavel: string;
  linhaFormatada: string;
}

export interface BoletoBancario extends BoletoBase {
  tipo: 'bancario';
  banco: string;
  moeda: string;
  fatorVencimento: string;
  /** "AAAA-MM-DD" ou null quando o fator é 0000 */
  vencimento: string | null;
  valor: number;
  campoLivre: string;
}

export interface BoletoArrecadacao extends BoletoBase {
  tipo: 'arrecadacao';
  segmento: string;
  segmentoNome: string;
  valorEfetivo: boolean;
  valor: number | null;
  valorReferencia: string | null;
  empresa: string;
}

export type Boleto = BoletoBancario | BoletoArrecadacao | BoletoInvalido;

export interface OpcoesLeitura {
  /** Data usada para escolher o ciclo do fator de vencimento. Padrão: hoje. */
  referencia?: Date | string;
}

export function lerBoleto(entrada: string, opcoes?: OpcoesLeitura): Boleto;
export function validarBoleto(entrada: string): boolean;
export function linhaParaCodigoBarras(linha: string): string;
export function codigoBarrasParaLinha(codigoBarras: string): string;
export function formatarLinha(linha: string): string;
export function fatorParaData(fator: string | number, referencia?: Date | string): string | null;
export function dataParaFator(data: Date | string): string;
export function modulo10(numero: string): number;
export function modulo11Bancario(numero: string): number;
export function modulo11Arrecadacao(numero: string): number;
