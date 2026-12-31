// Loads the PDF functions of the engine (part 4 of app/index.html) and the vendor pdf-lib, without a browser.
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../app/${path}`, import.meta.url), 'utf8');

export function pdfHelpers() {
  const [, code] = read('index.html').match(/\/\* >>> PRINT-PDF \*\/([\s\S]*?)\/\* <<< PRINT-PDF \*\//);
  return new Function(`${code}\nreturn { SW_CARD_PRESETS, SW_WORKSHEET_PRESETS, swCardCellRect, swBuildCardsPdf, swBuildWorksheetPdf, swPdfText, swDrawSchoolwijsBrand };`)();
}

export function loadPdfLib() {
  const host = {};
  new Function('window', 'self', 'globalThis', read('vendor/pdf-lib.min.js')).call(host, host, host, host);
  return host.PDFLib;
}
