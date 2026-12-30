// The sheet (blad) of one learner (leerling): where the answers are, the data that brings its sums back, and its page in the PDF. No DOM, so the tests load it in Node.
(() => {
  const Personal = globalThis.CheckPersonal;
  const MM = 72 / 25.4;
  const PAGE_H = 297;
  // All positions are in mm from the top left of the page. Schoolwijs puts its code in the corners and at the bottom, and needs white
  // paper around it: 10 mm around each corner mark, and all of the page from 262 to 281 mm.
  const ANSWERS = { columns: [14, 110], rows: 15, top: 39, step: 15.1, left: 38 };
  const BOX = { w: 8.5, h: 11, step: 9.5 };
  const COUNT = ANSWERS.columns.length * ANSWERS.rows;
  const SIDES = [24.5, 185.5]; // the header and the footer stay between the corner marks

  // The data, in this order. It has at most 170 bits, and the places of the hard sums take what is left. Schoolwijs fills it up with zeros.
  const FIELDS = [['learner', 20], ['seed', 24], ['check', 14], ['hardCount', 4]];
  const HARD_BITS = 108;

  const answerRect = (index, boxes) => ({
    x: ANSWERS.columns[Math.floor(index / ANSWERS.rows)] + ANSWERS.left, y: ANSWERS.top + (index % ANSWERS.rows) * ANSWERS.step,
    w: (boxes - 1) * BOX.step + BOX.w, h: BOX.h,
  });
  const boxRect = (index, box, boxes) => ({ ...answerRect(index, boxes), x: answerRect(index, boxes).x + box * BOX.step, w: BOX.w });

  function makeRnd(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash(text, bits) {
    let h = 0x811c9dc5;
    for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0;
    return (h ^ (h >>> bits) ^ (h >>> 28)) & ((1 << bits) - 1);
  }
  /** What a sheet says about its learner (leerling): only the app, with the class (klas) of the task (taak), can find the learner with it. */
  const learnerRef = (id) => hash(id, 20);

  const toBits = (value, size) => value.toString(2).padStart(size, '0');
  /** A hard sum is a place in the pool. A longer pool needs more bits for each place, so fewer sums fit. */
  const placeBits = (poolSize) => Math.max(1, Math.ceil(Math.log2(poolSize)));
  const hardLimit = (poolSize) => Math.min(15, Math.floor(HARD_BITS / placeBits(poolSize)));

  /** The same sum can be in two skills (vaardigheden). The pool has it once, so its scores stay together. */
  function makeItems(print, settings, hard, seed) {
    const sums = new Map(Personal.poolOf(print, settings).map((sum) => [sum.key, sum]));
    return Personal.mixItems(print, settings, { hard, count: COUNT, repeat: 2, rnd: makeRnd(seed) }).map(({ key }) => sums.get(key));
  }
  const checkOf = ({ boxes }, items) => hash(JSON.stringify([ANSWERS, BOX, boxes, items.map(({ front }) => front)]), 14);

  /** A new sheet: its sums, and the data that brings them back. The scores can change later, so the hard sums are in the data. */
  function createSheet(print, settings, { id, scores }, seed) {
    const pool = Personal.poolOf(print, settings), hard = Personal.hardSums(pool, scores).slice(0, hardLimit(pool.length));
    const items = makeItems(print, settings, hard, seed);
    const fields = { learner: learnerRef(id), seed, check: checkOf(print, items), hardCount: hard.length };
    return { items, data: [...FIELDS.map(([name, size]) => toBits(fields[name], size)), ...hard.map((place) => toBits(place, placeBits(pool.length)))].join('') };
  }

  /**
   * The sheet that belongs to the data. Null when the app now makes other sums, or puts the boxes somewhere else, such as after a new
   * version: the check then differs, and the app must not mark the sheet with the wrong answers.
   */
  function openSheet(print, settings, data) {
    let at = 0;
    const read = (size) => Number.parseInt(data.slice(at, at += size), 2);
    const { learner, seed, check, hardCount } = Object.fromEntries(FIELDS.map(([name, size]) => [name, read(size)]));
    const poolSize = Personal.poolOf(print, settings).length, hard = Array.from({ length: hardCount }, () => read(placeBits(poolSize)));
    if (!hard.every((place) => place < poolSize)) return null;
    const items = makeItems(print, settings, hard, seed);
    return checkOf(print, items) === check ? { learnerRef: learner, items } : null;
  }

  /** Draws a new sheet on an empty A4 page, and gives its data for the code of Schoolwijs. The arguments come from the engine. */
  async function drawSheet(print, { page, PDFLib, fonts: { regular, bold }, learner, className, settings, rnd, pdfText, drawName, drawBrand }) {
    const { items, data } = createSheet(print, settings, learner, Math.floor(rnd() * 2 ** 24));
    const { rgb } = PDFLib, ink = rgb(0.11, 0.13, 0.12), muted = rgb(0.42, 0.45, 0.43), line = rgb(0.55, 0.58, 0.56);
    const boxLine = rgb(0.62, 0.66, 0.64); // light, so a digit in pencil that touches the box stays darker than the box
    const [left, right] = SIDES;
    const fit = (font, text, width, size) => Math.min(size, (size * width * MM) / font.widthOfTextAtSize(text, size));
    const write = (text, x, y, size, font = regular, color = ink) => page.drawText(text, { x: x * MM, y: (PAGE_H - y) * MM, size, font, color });
    const writeBefore = (text, end, y, size, color) => write(text, end - regular.widthOfTextAtSize(text, size) / MM, y, size, regular, color);

    const title = pdfText([print.pdfTitle, className].filter(Boolean).join(' · ')), subtitle = pdfText(print.describe(settings));
    write(title, left, 16, fit(bold, title, 80, 15), bold);
    writeBefore(subtitle, right, 16, fit(regular, subtitle, 76, 10), muted);
    write('Naam:', 14, 29, 10.5, bold);
    await drawName({ x: 27 * MM, y: (PAGE_H - 29) * MM, width: 71 * MM, size: 14, color: ink });
    if (learner.number != null) {
      write('Nummer:', 103, 29, 10.5, bold);
      write(String(learner.number), 121, 29, 14, bold);
    }
    write('Datum:', 146, 29, 10.5, bold);
    page.drawLine({ start: { x: 159 * MM, y: (PAGE_H - 30) * MM }, end: { x: 196 * MM, y: (PAGE_H - 30) * MM }, color: line, thickness: 0.7 });
    write('Schrijf één cijfer in elk vakje. Vergis je je? Zet er een kruis door en schrijf het juiste antwoord ernaast.', 14, 35.5, 9, regular, muted);

    items.forEach(({ worksheet }, i) => {
      const { x, y, h } = answerRect(i, print.boxes), sum = pdfText(worksheet), size = fit(regular, sum, ANSWERS.left - 3, 15);
      writeBefore(sum, x - 3, y + h / 2 + (size * 0.35) / MM, size);
      for (let box = 0; box < print.boxes; box++) {
        const r = boxRect(i, box, print.boxes);
        page.drawRectangle({ x: r.x * MM, y: (PAGE_H - r.y - r.h) * MM, width: r.w * MM, height: r.h * MM, borderColor: boxLine, borderWidth: 0.9 });
      }
    });
    drawBrand({ x: left * MM, y: 8 * MM, height: 5.4 * MM });
    writeBefore('Leg het blad plat als je het scant. De vier zwarte hoeken moeten in beeld zijn.', right, 286.6, 7.5, muted);
    return data;
  }

  globalThis.CheckSheet = { answerRect, boxRect, learnerRef, createSheet, openSheet, drawSheet };
})();
