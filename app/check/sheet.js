// The sheet (verbeterblad) that a phone can check: where everything is, the code on it, and its PDF. No DOM, so the tests load it in Node.
(() => {
  const MM = 72 / 25.4;
  const PAGE = { w: 210, h: 297 };
  // The centers of the four corner marks, clockwise from the top left. All positions are in mm from the top left of the page.
  const MARK = 7;
  const MARKS = [[14, 14], [196, 14], [196, 283], [14, 283]];
  const COLS = 2, ROWS = 15, COUNT = COLS * ROWS;
  const COL_X = [14, 110], FIRST_ROW = 39, ROW_STEP = 15.2;
  const BOX = { w: 8.5, h: 11, step: 9.5, x: 38 };
  const NAME = { x: 27, y: 20.5, w: 95, h: 11 };
  const CODE = { x: 47.4, y: 273.5, cell: 3.2, cols: 36, rows: 2 };

  // The order is part of the code on the paper: only add at the end. `boxes` is the longest answer of the variant,
  // so the number of boxes does not give the answer away.
  const VARIANTS = [
    { id: 'tafeltrainer', boxes: 3 },
    { id: 'deeltafels', boxes: 2 },
    { id: 'plus-en-min-tot-20', boxes: 2 },
    { id: 'plus-en-min-tot-100', boxes: 3 },
  ];
  const OPERATIONS = ['beide', 'plus', 'min'];
  const VERSION = 1;
  const FIELDS = [['version', 3], ['variant', 3], ['skills', 10], ['operation', 2], ['seed', 24], ['check', 14]];
  const CRC_BITS = 16;

  const answerRect = (index, boxes) => {
    const col = Math.floor(index / ROWS), row = index % ROWS;
    return { x: COL_X[col] + BOX.x, y: FIRST_ROW + row * ROW_STEP, w: (boxes - 1) * BOX.step + BOX.w, h: BOX.h };
  };
  const boxRect = (index, box, boxes) => ({ ...answerRect(index, boxes), x: answerRect(index, boxes).x + box * BOX.step, w: BOX.w });
  const cellCenter = (bit) => [CODE.x + ((bit % CODE.cols) + 0.5) * CODE.cell, CODE.y + (Math.floor(bit / CODE.cols) + 0.5) * CODE.cell];

  function makeRnd(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash14(text) {
    let h = 0x811c9dc5;
    for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0;
    return (h ^ (h >>> 14) ^ (h >>> 28)) & 0x3fff;
  }

  function crc16(bits) {
    let crc = 0xffff;
    for (const bit of bits) {
      const top = (crc >>> 15) ^ bit;
      crc = (crc << 1) & 0xffff;
      if (top) crc ^= 0x1021;
    }
    return crc;
  }

  const toBits = (value, size) => Array.from({ length: size }, (_, i) => (value >>> (size - 1 - i)) & 1);
  const fromBits = (bits) => bits.reduce((n, bit) => n * 2 + bit, 0);

  function encode(fields) {
    const bits = FIELDS.flatMap(([name, size]) => toBits(fields[name], size));
    return [...bits, ...toBits(crc16(bits), CRC_BITS)];
  }

  /** The fields of the code, or null when a bit is wrong. */
  function decode(bits) {
    const data = bits.slice(0, -CRC_BITS);
    if (crc16(data) !== fromBits(bits.slice(-CRC_BITS))) return null;
    const fields = {};
    let at = 0;
    for (const [name, size] of FIELDS) { fields[name] = fromBits(data.slice(at, at + size)); at += size; }
    return fields;
  }

  const makeItems = (exercise, settings, seed) => exercise.print.makeItems(settings, { count: COUNT, kind: 'worksheet', rnd: makeRnd(seed) });
  const checkOf = (items) => hash14(items.map((it) => it.front).join('|'));

  /** A new sheet: its exercises, and the bits that bring them back later. */
  function createSheet(variantId, exercise, settings, seed) {
    const variant = VARIANTS.findIndex((v) => v.id === variantId);
    const chosen = exercise.skills.filter((s) => settings.skills?.includes(s));
    const skills = chosen.length ? chosen : exercise.defaults.skills;
    const operation = Math.max(0, OPERATIONS.indexOf(settings.bewerking));
    const items = makeItems(exercise, { skills, bewerking: OPERATIONS[operation] }, seed);
    const mask = exercise.skills.reduce((n, s, i) => (skills.includes(s) ? n | (1 << i) : n), 0);
    return { items, boxes: VARIANTS[variant].boxes, bits: encode({ version: VERSION, variant, skills: mask, operation, seed, check: checkOf(items) }) };
  }

  /**
   * The sheet that belongs to the bits: { sheet }, or { error }. A sheet of an older app can give other exercises for the same
   * seed. Then the check in the code differs, and the app must not check it with the wrong answers.
   */
  function openSheet(bits, exercises) {
    const code = decode(bits);
    if (!code) return { error: 'unreadable' };
    const variant = VARIANTS[code.variant], exercise = variant && exercises[variant.id];
    if (code.version !== VERSION || !exercise) return { error: 'version' };
    const skills = exercise.skills.filter((_, i) => code.skills & (1 << i));
    const items = makeItems(exercise, { skills, bewerking: OPERATIONS[code.operation] }, code.seed);
    if (checkOf(items) !== code.check) return { error: 'version' };
    return { sheet: { variant: variant.id, title: exercise.title, boxes: variant.boxes, items, code: bits.join('') } };
  }

  /** One page per sheet. `drawBrand` and `pdfText` come from the engine. */
  async function buildPdf(PDFLib, { title, subtitle, sheets, drawBrand, pdfText }) {
    const { PDFDocument, StandardFonts, rgb } = PDFLib;
    const doc = await PDFDocument.create();
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const regular = await doc.embedFont(StandardFonts.Helvetica);
    const ink = rgb(0.11, 0.13, 0.12), muted = rgb(0.42, 0.45, 0.43), line = rgb(0.55, 0.58, 0.56), black = rgb(0, 0, 0);
    // Light, so a digit in pencil that touches the box stays darker than the box.
    const boxLine = rgb(0.62, 0.66, 0.64);
    const fit = (font, text, width, size) => Math.min(size, (size * width) / font.widthOfTextAtSize(text, size));

    for (const { items, boxes, bits } of sheets) {
      const page = doc.addPage([PAGE.w * MM, PAGE.h * MM]);
      const rect = (x, y, w, h, style) => page.drawRectangle({ x: x * MM, y: (PAGE.h - y - h) * MM, width: w * MM, height: h * MM, ...style });
      const text = (s, x, y, size, font = regular, color = ink) => page.drawText(pdfText(s), { x: x * MM, y: (PAGE.h - y) * MM, size, font, color });
      const rule = (x1, x2, y) => page.drawLine({ start: { x: x1 * MM, y: (PAGE.h - y) * MM }, end: { x: x2 * MM, y: (PAGE.h - y) * MM }, color: line, thickness: 0.7 });

      for (const [x, y] of MARKS) rect(x - MARK / 2, y - MARK / 2, MARK, MARK, { color: black });
      text(title, 23, 16, fit(bold, pdfText(title), 80 * MM, 15), bold);
      const sub = pdfText(subtitle), subSize = fit(regular, sub, 78 * MM, 10);
      text(sub, 187 - regular.widthOfTextAtSize(sub, subSize) / MM, 16, subSize, regular, muted);
      text('Naam:', 14, 29, 10.5, bold);
      rule(NAME.x, NAME.x + NAME.w, 30);
      text('Datum:', 130, 29, 10.5, bold);
      rule(144, 196, 30);
      text('Schrijf één cijfer in elk vakje. Vergis je je? Zet er een kruis door en schrijf het juiste antwoord ernaast.', 14, 35.5, 9, regular, muted);

      items.forEach((item, i) => {
        const answer = answerRect(i, boxes);
        const prompt = pdfText(item.worksheet);
        const size = fit(regular, prompt, (BOX.x - 3) * MM, 15);
        page.drawText(prompt, { x: (answer.x - 3) * MM - regular.widthOfTextAtSize(prompt, size), y: (PAGE.h - answer.y - answer.h / 2) * MM - size * 0.35, size, font: regular, color: ink });
        for (let b = 0; b < boxes; b++) {
          const r = boxRect(i, b, boxes);
          rect(r.x, r.y, r.w, r.h, { borderColor: boxLine, borderWidth: 0.9 });
        }
      });

      bits.forEach((bit, i) => {
        const [x, y] = cellCenter(i);
        if (bit) rect(x - CODE.cell / 2, y - CODE.cell / 2, CODE.cell, CODE.cell, { color: black });
      });
      drawBrand(page, PDFLib, { x: 23 * MM, y: 8 * MM, height: 5.4 * MM });
      const foot = pdfText('Leg het blad vlak voor de foto. De vier zwarte blokjes moeten erop staan.');
      text(foot, 187 - regular.widthOfTextAtSize(foot, 7.5) / MM, 286.6, 7.5, regular, muted);
    }
    return doc.save();
  }

  globalThis.CheckSheet = { PAGE, MARK, MARKS, CODE, NAME, COUNT, VARIANTS, answerRect, boxRect, cellCenter, encode, decode, createSheet, openSheet, buildPdf };
})();
