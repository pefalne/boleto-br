# boleto-br

Valida e lê **boleto brasileiro**: linha digitável e código de barras, do boleto bancário (47 dígitos) e do boleto de arrecadação, como conta de luz, água, telefone e tributo (48 dígitos). Sem dependências.

[![CI](https://img.shields.io/github/actions/workflow/status/pefalne/boleto-br/ci.yml?branch=main&label=CI)](https://github.com/pefalne/boleto-br/actions/workflows/ci.yml) [![CodeQL](https://img.shields.io/github/actions/workflow/status/pefalne/boleto-br/codeql.yml?branch=main&label=CodeQL)](https://github.com/pefalne/boleto-br/actions/workflows/codeql.yml) [![Versão](https://img.shields.io/github/v/release/pefalne/boleto-br?label=vers%C3%A3o&color=FFD60A)](https://github.com/pefalne/boleto-br/releases) ![Dependências](https://img.shields.io/badge/depend%C3%AAncias-0-brightgreen) [![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)](LICENSE)

```js
const { lerBoleto } = require('@pefalne/boleto-br');

lerBoleto('00190.50095 40144.816069 06809.350314 3 37370000000100');
// {
//   valido: true, tipo: 'bancario', banco: '001', moeda: 'BRL',
//   valor: 1, vencimento: '2032-08-21', fatorVencimento: '3737',
//   codigoBarras: '00193373700000001000500940144816060680935031', ...
// }

lerBoleto('836200000005 667800481000 180975657313 001589636081');
// { valido: true, tipo: 'arrecadacao', segmentoNome: 'Energia elétrica e gás', valor: 66.78, ... }

lerBoleto('00190.50096 40144.816069 06809.350314 3 37370000000100');
// { valido: false, erro: 'Dígito do campo 1 não confere' }
```

## Instalação

O pacote está no GitHub Packages. Crie um `.npmrc` no projeto:

```
@pefalne:registry=https://npm.pkg.github.com
```

E instale:

```
npm install @pefalne/boleto-br
```

## Funções

| Função | O que faz |
|---|---|
| `lerBoleto(entrada, { referencia })` | Lê linha digitável (47 ou 48 dígitos) ou código de barras (44). Aceita pontos, espaços e traços. Nunca lança erro: devolve `{ valido: false, erro }` |
| `validarBoleto(entrada)` | `true` ou `false` |
| `linhaParaCodigoBarras(linha)` | Linha digitável → código de barras de 44 dígitos |
| `codigoBarrasParaLinha(codigo)` | Código de barras → linha digitável |
| `formatarLinha(linha)` | Põe os pontos e espaços no lugar certo |
| `fatorParaData(fator, referencia?)` | Fator de vencimento → `"AAAA-MM-DD"` |
| `dataParaFator(data)` | Data → fator de vencimento |
| `modulo10`, `modulo11Bancario`, `modulo11Arrecadacao` | Os dígitos verificadores, se você precisar só deles |

O erro diz **onde** está o problema (campo 1, 2 ou 3, bloco 1 a 4, ou o dígito geral). Isso ajuda a mostrar para a pessoa qual parte ela digitou errado.

## O que ele confere

**Boleto bancário (47 dígitos):** os três dígitos dos campos pelo módulo 10 e o dígito geral do código de barras pelo módulo 11. Se alguém mudar o valor ou o vencimento na linha, o dígito geral não fecha.

**Arrecadação (48 dígitos, começa com 8):** o terceiro dígito diz qual conta usar. Com 6 ou 7, os blocos usam o módulo 10; com 8 ou 9, o módulo 11. Com 6 ou 8 o valor é em reais; com 7 ou 9 é um valor de referência (por exemplo, quantidade de moeda), devolvido em `valorReferencia`.

## O fator de vencimento de 2025

O vencimento do boleto bancário é guardado como "dias desde 07/10/1997" em 4 dígitos. Em **22/02/2025** o contador chegou a 9999 e voltou para 1000. Por isso o mesmo fator aponta para duas datas com 9000 dias de diferença (cerca de 24 anos e meio).

O pacote escolhe a data **mais perto de hoje**. Para boleto antigo, passe a data de referência:

```js
lerBoleto(linhaDe2007, { referencia: '2008-01-01' }).vencimento; // '2007-12-31'
fatorParaData('1000', '2025-03-01'); // '2025-02-22'
dataParaFator('2025-02-21');         // '9999'
```

Fator `0000` quer dizer boleto sem vencimento (`vencimento: null`).

## Limites

- Lê o que está no código. Não diz se o boleto foi pago, não consulta o banco nem confere o beneficiário. Boleto falso pode ter os dígitos certos.
- O `campoLivre` (25 dígitos) muda de banco para banco e é devolvido sem interpretação.

## Licença

MIT
