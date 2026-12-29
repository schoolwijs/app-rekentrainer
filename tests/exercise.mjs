// Loads part 3 of app/index.html (the app-specific code, without the engine), so that the tests run on the real code.
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const start = html.indexOf('3. APP-SPECIFIC');
const end = html.indexOf('4. ENGINE');
const code = html.slice(html.indexOf('*/', start) + 2, html.lastIndexOf('/*', end));

globalThis.sw = { context: { mode: 'learner' } }; // part 3 asks the engine for it
export const {
  EXERCISE,
  classifyError,
  explainMistake,
  classifyDivisionError,
  explainDivisionMistake,
  classifyPlusMinError,
  explainPlusMinMistake,
  bigMulStrategy,
  classifyBigMulError,
  explainBigMulMistake,
  tablesLabel,
  progressHtml,
} = new Function(
  `${code}\nreturn { EXERCISE, classifyError, explainMistake, classifyDivisionError, explainDivisionMistake, classifyPlusMinError, explainPlusMinMistake, bigMulStrategy, classifyBigMulError, explainBigMulMistake, tablesLabel, progressHtml };`,
)();

export const variant = (id) => ({ ...EXERCISE, ...EXERCISE.variants[id] });
export const manifest = JSON.parse(readFileSync(new URL('../app/schoolwijs.json', import.meta.url), 'utf8'));
export const manifestVariant = (id) => manifest.variants.find((v) => v.id === id);
export const keys = JSON.parse(/<script type="application\/json" id="sw-keys">([\s\S]*?)<\/script>/.exec(html)[1]);
