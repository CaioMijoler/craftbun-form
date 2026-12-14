/**
 * Craft Bun — Lead form backend.
 *
 * Como publicar:
 * 1. Abra (ou crie) a planilha do Google Sheets que vai receber os leads.
 * 2. Menu Extensões > Apps Script.
 * 3. Apague o conteúdo padrão e cole este arquivo inteiro.
 * 4. Implantar > Nova implantação > tipo "App da Web".
 *    - Executar como: Eu (sua conta)
 *    - Quem pode acessar: Qualquer pessoa
 * 5. Autorize as permissões solicitadas.
 * 6. Copie a URL do app da Web (termina em /exec) e cole em
 *    NEXT_PUBLIC_SHEETS_WEBHOOK_URL no .env.local do projeto Next.js.
 *
 * Para reformatar linhas que já existem na planilha (de antes desta versão):
 * no editor do Apps Script, selecione a função "formatarComoTabela" no menu
 * de funções ao lado do botão Executar, e clique em Executar uma vez.
 *
 * Importante: depois de colar uma atualização deste arquivo, o link /exec só
 * passa a rodar o código novo depois que você for em Implantar > Gerenciar
 * implantações > ícone de lápis > Versão: Nova versão > Implantar.
 */

const SCRIPT_VERSION = "v9-cnpj-texto";

const SHEET_NAME = "Leads";

const COLUMNS = [
  "Data/Hora",
  "CNPJ",
  "Nome do estabelecimento",
  "WhatsApp",
  "Cidade",
  "Estado",
  "Tipo de estabelecimento",
  "Outro tipo (detalhe)",
  "Volume mensal de consumo",
  "Linhas de pão de interesse",
  "Já compra da Craft Bun",
  "Vendedor",
];

const VENDEDORES = ["Carlos Kardec", "Jaime", "Fabrício"];

// Colunas gravadas como TEXTO PURO (formato "@"). Sem isso, a planilha/Excel
// converte para número: CNPJ perde zeros à esquerda ou vira notação científica
// (1,06E+13), CNPJ alfanumérico quebra, e "3.000" no volume vira 3000 ou 3.
const TEXT_COLUMNS = ["CNPJ", "WhatsApp", "Volume mensal de consumo"];

const HEADER_BACKGROUND = "#3A2213";
const HEADER_FONT_COLOR = "#F4E8CF";
const ROW_COLOR_EVEN = "#E0E0E0";
const ROW_COLOR_ODD = "#FFFFFF";
const BORDER_COLOR = "#999999";

function getOrCreateSheet_() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(COLUMNS);
    sheet.setFrozenRows(1);
    configurarPlanilha_(sheet);
  } else {
    migrarColunaCnpj_(sheet);
  }

  return sheet;
}

/**
 * Deixa a aba com cara de tabela (cabeçalho destacado, linhas alternando
 * branco/cinza, bordas), garante o dropdown de vendedor e o filtro no
 * cabeçalho. Só formata até a última linha com dado — nunca além disso,
 * pra não deixar uma "cauda" de linhas vazias formatadas.
 */
function configurarPlanilha_(sheet) {
  const numCols = COLUMNS.length;
  const lastRow = sheet.getLastRow();

  // Garante que o cabeçalho sempre reflita o array COLUMNS (importante para
  // planilhas criadas antes da coluna "Vendedor" existir).
  sheet.getRange(1, 1, 1, numCols).setValues([COLUMNS]);

  sheet
    .getRange(1, 1, 1, numCols)
    .setFontWeight("bold")
    .setBackground(HEADER_BACKGROUND)
    .setFontColor(HEADER_FONT_COLOR);

  if (lastRow > 1) {
    for (let row = 2; row <= lastRow; row++) {
      sheet
        .getRange(row, 1, 1, numCols)
        .setBackground(row % 2 === 0 ? ROW_COLOR_EVEN : ROW_COLOR_ODD);
    }
  }

  sheet
    .getRange(1, 1, lastRow, numCols)
    .setBorder(true, true, true, true, true, true, BORDER_COLOR, SpreadsheetApp.BorderStyle.SOLID);

  sheet.autoResizeColumns(1, numCols);

  aplicarFormatoTexto_(sheet, lastRow);
  aplicarValidacaoVendedor_(sheet, lastRow);
  aplicarLinksWhatsApp_(sheet, lastRow);
  aplicarFiltro_(sheet, lastRow);
}

/**
 * Planilhas criadas antes do CNPJ: insere a coluna fisicamente na posição 2
 * (logo após "Data/Hora"), deslocando as demais. Assim as linhas antigas não
 * ficam desalinhadas quando o cabeçalho for reescrito. Idempotente.
 */
function migrarColunaCnpj_(sheet) {
  const cabecalho = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  if (cabecalho.indexOf("CNPJ") !== -1) return;
  sheet.insertColumnBefore(2);
  sheet.getRange(1, 2).setValue("CNPJ");
}

/** Formata as colunas de TEXT_COLUMNS como texto puro até a linha informada. */
function aplicarFormatoTexto_(sheet, ateLinha) {
  if (ateLinha < 2) return;
  TEXT_COLUMNS.forEach((nome) => {
    const col = COLUMNS.indexOf(nome) + 1;
    sheet.getRange(2, col, ateLinha - 1, 1).setNumberFormat("@");
  });
}

/**
 * Impede que texto digitado pelo usuário vire fórmula (ex.: "=HYPERLINK(...)",
 * "+5511...", "-"), o que quebraria a célula ou executaria fórmula na planilha.
 * O apóstrofo inicial força texto e não aparece na célula.
 */
function textoSeguro_(valor) {
  const texto = String(valor == null ? "" : valor).trim();
  return /^[=+@-]/.test(texto) ? "'" + texto : texto;
}

/**
 * Para colunas já formatadas como texto puro (TEXT_COLUMNS): não precisa do
 * apóstrofo (ele poderia ficar visível); só remove um "=" inicial por segurança.
 */
function textoPuro_(valor) {
  return String(valor == null ? "" : valor).trim().replace(/^=+/, "");
}

/** Normaliza o CNPJ (numérico ou alfanumérico) para 00.000.000/0000-00. */
function formatarCnpj_(valor) {
  const c = String(valor || "").toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 14);
  if (c.length !== 14) return c;
  return c.slice(0, 2) + "." + c.slice(2, 5) + "." + c.slice(5, 8) + "/" + c.slice(8, 12) + "-" + c.slice(12);
}

/** Coloca um dropdown com os vendedores na coluna "Vendedor", só nas linhas com dado. */
function aplicarValidacaoVendedor_(sheet, lastRow) {
  if (lastRow < 2) return;

  const col = COLUMNS.indexOf("Vendedor") + 1;
  const rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(VENDEDORES, true)
    .setAllowInvalid(false)
    .build();

  sheet.getRange(2, col, lastRow - 1, 1).setDataValidation(rule);
}

/**
 * Transforma a coluna "WhatsApp" em links clicáveis para o wa.me, mantendo o
 * número como texto visível na célula. Usa link de texto rico (em vez de uma
 * fórmula HYPERLINK) para não depender do separador de argumentos do locale
 * da planilha (vírgula vs. ponto e vírgula).
 */
function aplicarLinksWhatsApp_(sheet, lastRow) {
  if (lastRow < 2) return;

  const col = COLUMNS.indexOf("WhatsApp") + 1;
  const range = sheet.getRange(2, col, lastRow - 1, 1);
  const valores = range.getValues();

  const richValues = valores.map((linha) => {
    const numero = linha[0];
    const texto = numero ? String(numero) : "";
    const builder = SpreadsheetApp.newRichTextValue().setText(texto);

    const link = montarLinkWhatsApp_(numero);
    if (link && texto) {
      builder.setLinkUrl(link);
    }

    return [builder.build()];
  });

  range.setRichTextValues(richValues);
}

/** Monta a URL do wa.me a partir do número de WhatsApp. */
function montarLinkWhatsApp_(numero) {
  if (!numero) return "";

  const digitos = String(numero).replace(/\D/g, "");
  if (!digitos) return "";

  const comDDI = digitos.length >= 12 && digitos.startsWith("55") ? digitos : "55" + digitos;
  return "https://wa.me/" + comDDI;
}

/** Cria (ou recria) o filtro no cabeçalho para permitir filtrar por qualquer coluna. */
function aplicarFiltro_(sheet, lastRow) {
  const existingFilter = sheet.getFilter();
  if (existingFilter) {
    existingFilter.remove();
  }
  sheet.getRange(1, 1, Math.max(lastRow, 2), COLUMNS.length).createFilter();
}

/**
 * Rode manualmente (uma vez) no editor do Apps Script para limpar linhas
 * em branco no meio dos dados e aplicar o estilo de tabela, o dropdown de
 * vendedor e o filtro em uma planilha que já existia antes desta versão
 * do script (ou que ficou com sobras de testes anteriores).
 */
function formatarComoTabela() {
  const sheet = getOrCreateSheet_();
  removerColunaOrigem_(sheet);
  removerLinhasVaziasNoMeio_(sheet);
  configurarPlanilha_(sheet);
}

/**
 * Remove a coluna "Origem (URL)" caso ela ainda exista fisicamente na
 * planilha (de uma versão anterior do script), realinhando as colunas
 * seguintes (como "Vendedor") para a posição correta.
 */
function removerColunaOrigem_(sheet) {
  const cabecalhoAtual = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const idx = cabecalhoAtual.indexOf("Origem (URL)");
  if (idx !== -1) {
    sheet.deleteColumn(idx + 1);
  }
}

/** Remove linhas completamente em branco entre o cabeçalho e os dados. */
function removerLinhasVaziasNoMeio_(sheet) {
  const numCols = COLUMNS.length;
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;

  const valores = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  for (let i = valores.length - 1; i >= 0; i--) {
    const linhaVazia = valores[i].every((celula) => celula === "" || celula === null);
    if (linhaVazia) {
      sheet.deleteRow(i + 2);
    }
  }
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ result: "error", message: "Corpo da requisição vazio." });
    }

    const data = JSON.parse(e.postData.contents);

    // Evita que dois envios simultâneos escrevam na mesma linha.
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const sheet = getOrCreateSheet_();
      const linha = sheet.getLastRow() + 1;

      // O formato texto precisa estar na célula ANTES de gravar o valor;
      // depois de convertido para número, os zeros à esquerda já se perderam.
      aplicarFormatoTexto_(sheet, linha);

      sheet.getRange(linha, 1, 1, COLUMNS.length).setValues([[
        new Date(),
        formatarCnpj_(data.cnpj),
        textoSeguro_(data.estabelecimento),
        textoPuro_(data.whatsapp),
        textoSeguro_(data.cidade),
        textoSeguro_(data.estado),
        textoSeguro_(data.tiposEstabelecimento),
        textoSeguro_(data.tipoOutro),
        textoPuro_(data.volumeMensal),
        textoSeguro_(data.linhasInteresse),
        textoSeguro_(data.jaCompraCraftBun),
        "",
      ]]);

      configurarPlanilha_(sheet);
    } finally {
      lock.releaseLock();
    }

    return jsonResponse_({ result: "success" });
  } catch (error) {
    return jsonResponse_({ result: "error", message: String(error) });
  }
}

function doGet() {
  return jsonResponse_({
    result: "ok",
    message: "Craft Bun lead webhook está no ar.",
    version: SCRIPT_VERSION,
  });
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
