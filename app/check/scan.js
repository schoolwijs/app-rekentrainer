// Marks a sheet (blad) on an image: reads the digit in each box, and says what is right. Schoolwijs finds the sheet on the image. No DOM, no network.
(() => {
  const Sheet = globalThis.CheckSheet;
  const CROP = 6; // pixels per mm in a crop
  const PAD = 3; // mm: what a crop has around the boxes
  const SEARCH = 2.4; // mm: paper that is not flat moves a box about this much
  const EDGE = 0.65; // mm: what is left out along the line of a box
  const FAINT = 0.13; // contrast below this is an empty box
  const BESIDE = 20; // mm: what the app looks at to the right of the boxes, up to the next column or the margin
  const INK_BESIDE = 0.3; // the contrast of ink there
  const SIDE = [3, 7]; // pixels from the line of a box, where the model leaves out what is there
  const DARK_SIDE = 0.25; // a line of the sheet stays below this contrast there, and a digit does not
  const UNEVEN_SIDE = 0.1; // a line is as dark along the whole side of a box, and a digit is shorter
  const CORRECT_FROM = 0.6; // the chance that the digits are the right answer
  const WRONG_FROM = 0.95; // the chance that the digits are the number that the app read

  /** @returns {{ data: Float32Array, w: number, h: number }} the brightness, 0 to 255 */
  function toGray({ data, width: w, height: h }) {
    const out = new Float32Array(w * h);
    for (let i = 0, p = 0; i < out.length; i++, p += 4) out[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    return { data: out, w, h };
  }

  function sample({ data, w, h }, x, y) {
    const cx = Math.min(w - 1.001, Math.max(0, x)), cy = Math.min(h - 1.001, Math.max(0, y));
    const x0 = Math.floor(cx), y0 = Math.floor(cy), fx = cx - x0, fy = cy - y0, i = y0 * w + x0;
    return (data[i] * (1 - fx) + data[i + 1] * fx) * (1 - fy) + (data[i + w] * (1 - fx) + data[i + w + 1] * fx) * fy;
  }

  /** The brightness of a part of the page. */
  function crop(img, pixelAt, r) {
    const w = Math.round(r.w * CROP), h = Math.round(r.h * CROP), data = new Uint8ClampedArray(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [u, v] = pixelAt(r.x + (x + 0.5) / CROP, r.y + (y + 0.5) / CROP);
      data[y * w + x] = sample(img, u, v);
    }
    return { data, w, h };
  }

  const part = (list, share) => Float32Array.from(list).sort()[Math.min(list.length - 1, Math.floor(list.length * share))];

  const BOX_W = Sheet.boxRect(0, 0, 1).w * CROP, BOX_H = Sheet.boxRect(0, 0, 1).h * CROP;
  const MARGIN = PAD * CROP, STEP = (Sheet.boxRect(0, 1, 2).x - Sheet.boxRect(0, 0, 2).x) * CROP;

  /** How far the boxes of an answer are from their place, in pixels of the crop. */
  function shiftOf(area, boxes) {
    const points = [];
    for (let b = 0; b < boxes; b++) {
      const x0 = MARGIN + b * STEP, x1 = x0 + BOX_W, y0 = MARGIN, y1 = y0 + BOX_H;
      for (let x = x0; x <= x1; x += 3) points.push([x, y0], [x, y1]);
      for (let y = y0; y <= y1; y += 3) points.push([x0, y], [x1, y]);
    }
    const reach = Math.floor(SEARCH * CROP);
    let best = Infinity, shift = [0, 0];
    const attempt = (dx, dy) => {
      let sum = 0;
      for (const [x, y] of points) {
        const px = Math.round(x + dx), py = Math.round(y + dy);
        sum += area.data[Math.min(area.h - 1, Math.max(0, py)) * area.w + Math.min(area.w - 1, Math.max(0, px))];
      }
      sum = sum / points.length + 0.06 * Math.hypot(dx, dy);
      if (sum < best) { best = sum; shift = [dx, dy]; }
    };
    for (let dy = -reach; dy <= reach; dy += 2) for (let dx = -reach; dx <= reach; dx += 2) attempt(dx, dy);
    const [cx, cy] = shift;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) attempt(cx + dx, cy + dy);
    return shift;
  }

  /** The ink in one box: 0 is paper, 1 is the darkest line. Null for an empty box. */
  function inkOf(area, x0, y0) {
    const inset = Math.round(EDGE * CROP), w = Math.round(BOX_W) - 2 * inset, h = Math.round(BOX_H) - 2 * inset;
    const ink = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = Math.min(area.w - 1, Math.max(0, Math.round(x0) + inset + x)), py = Math.min(area.h - 1, Math.max(0, Math.round(y0) + inset + y));
      ink[y * w + x] = area.data[py * area.w + px];
    }
    const paper = Math.max(1, part(ink, 0.8));
    for (let i = 0; i < ink.length; i++) ink[i] = Math.max(0, (paper - ink[i]) / paper);
    const darkest = part(ink, 0.985);
    if (darkest < FAINT) return null;
    for (let i = 0; i < ink.length; i++) ink[i] = Math.min(1, Math.max(0, (ink[i] - 0.05) / (darkest - 0.05)));
    return { ink, w, h };
  }

  /**
   * True when a box that seems empty has a digit close to its line: the model leaves out what is that close, because a line can be there
   * too. A line is as dark along the whole side, and paler than a pencil.
   */
  function hasInkAtSide(area, x0, y0) {
    const at = (x, y) => area.data[Math.min(area.h - 1, Math.max(0, Math.round(y0) + y)) * area.w + Math.min(area.w - 1, Math.max(0, Math.round(x0) + x))];
    const width = Math.round(BOX_W), rows = Array.from({ length: Math.round(BOX_H) - 2 * CROP }, (_, i) => i + CROP);
    const paper = Math.max(1, part(rows.flatMap((y) => Array.from({ length: width - 2 * SIDE[1] }, (_, x) => at(x + SIDE[1], y))), 0.8));
    const depths = Array.from({ length: SIDE[1] - SIDE[0] + 1 }, (_, i) => SIDE[0] + i);
    return [(d) => d, (d) => width - d].some((place) => {
      const contrast = rows.map((y) => Math.max(...depths.map((d) => (paper - at(place(d), y)) / paper)));
      const most = part(contrast, 0.65);
      return most > DARK_SIDE || most - part(contrast, 0.35) > UNEVEN_SIDE;
    });
  }

  const textOf = (digits) => digits.map((probs) => probs.indexOf(Math.max(...probs.slice(0, 10)))).join('');

  /**
   * The chances for each box with something in it. `isWhole` is false when a digit can be missing: an empty box comes between two of
   * them, or there is ink against the line of an empty box.
   */
  function readDigits(area, boxes, model) {
    const [dx, dy] = shiftOf(area, boxes);
    let hasLost = false;
    const all = Array.from({ length: boxes }, (_, b) => {
      const x = MARGIN + b * STEP + dx, y = MARGIN + dy, found = inkOf(area, x, y);
      const input = found && model.normalize(found.ink, found.w, found.h);
      if (input) return model.read(input).probs;
      hasLost ||= hasInkAtSide(area, x, y);
      return null;
    });
    const used = all.flatMap((d, i) => (d ? [i] : []));
    return { digits: used.map((i) => all[i]), isWhole: !hasLost && (!used.length || used[used.length - 1] - used[0] === used.length - 1) };
  }

  /**
   * Compares what the learner (leerling) wrote with the answer. The two limits differ on purpose: a misread digit almost never gives
   * exactly the right answer, but it easily turns a right answer into another number.
   */
  function judge(area, boxes, expected, model) {
    const { digits: read, isWhole } = readDigits(area, boxes, model);
    if (!read.length) return { text: '', verdict: isWhole ? 'empty' : 'unsure' };
    const text = textOf(read);
    const chance = read.reduce((all, probs, i) => all * probs[text[i]], 1);
    const isSame = Number(text) === Number(expected); // 04 is 4
    // A digit that the app missed gives a part of the answer, and a stray line gives a digit too many.
    const isPart = !isSame && (expected.includes(text) || text.includes(expected));
    if (!isWhole || isPart || chance < (isSame ? CORRECT_FROM : WRONG_FROM)) return { text, verdict: 'unsure' };
    return { text, verdict: isSame ? 'correct' : 'wrong' };
  }

  /** The last column with ink beside the boxes, from column `from`, or -1. */
  function lastInk({ data, w, h }, from) {
    for (let x = w - 1; x >= from; x--) {
      const column = Array.from({ length: h - 2 * MARGIN }, (_, y) => data[(y + MARGIN) * w + x]), paper = part(column, 0.5);
      if (column.filter((v) => v < paper * (1 - INK_BESIDE)).length >= CROP / 2) return x;
    }
    return -1;
  }

  /** One answer. `area` is what the teacher (leerkracht) sees of it: with a correction beside the boxes, as the text on the sheet asks. */
  function readAnswer(img, pixelAt, index, { back, boxes, model }) {
    const { x, y, w, h } = Sheet.answerRect(index, boxes);
    const around = { x: x - PAD, y: y - PAD, w: w + PAD + BESIDE, h: h + 2 * PAD }, seen = crop(img, pixelAt, around);
    const end = Math.round((w + 2 * PAD) * CROP), last = lastInk(seen, end - CROP), { text, verdict } = judge(seen, boxes, back, model);
    const area = { ...around, w: Math.min(seen.w, Math.max(end, last + 2 * CROP)) / CROP };
    return { text, verdict: last >= 0 && verdict !== 'correct' ? 'unsure' : verdict, area };
  }

  /** An answer as Schoolwijs wants it. The item (opgave) and the skill (vaardigheid) are those of the same sum on the screen. */
  function markedAnswer(exercise, { id, worksheet, back }, { text, verdict, area }) {
    const item = exercise.itemFromId(id);
    const answer = { item: id, skills: [item.skill], prompt: worksheet.replace(/ =$/, ''), expected: back, verdict, area };
    return verdict === 'wrong' ? { ...answer, response: text, errorType: exercise.assess(item, text).errorType } : answer;
  }

  /**
   * Marks (nakijken) one sheet for Schoolwijs, with the arguments of the engine. `model` reads one digit. Null when the app cannot mark
   * it, such as a sheet of an older version. `learner` is null when no one, or more than one, in the class can have this sheet.
   */
  function markSheet(exercise, { image, pixelAt, data, settings, classmates }, model = globalThis.SwDigitModel) {
    const sheet = Sheet.openSheet(exercise.print, settings, data);
    if (!sheet) return null;
    const img = toGray(image), { boxes } = exercise.print, owners = classmates.filter(({ id }) => Sheet.learnerRef(id) === sheet.learnerRef);
    const answers = sheet.items.map((sum, i) => markedAnswer(exercise, sum, readAnswer(img, pixelAt, i, { back: sum.back, boxes, model })));
    return { learner: owners.length === 1 ? owners[0].id : null, answers };
  }

  globalThis.CheckScan = { markSheet };
})();
