// The teacher side (leerkrachtkant) "Oefen op papier": prints sheets (verbeterbladen) and cards (drilkaartjes) for a class, and checks the sheets with a phone.
// The photos stay in this page. Schoolwijs gets only the answers, when the teacher (leerkracht) asks for it.
(() => {
  const PHOTO = 2400; // the long side of a photo: enough for a digit of 1 cm, and it fits in the memory of an old phone
  const PHONE = '(max-width: 640px)';
  const CARDS = 45; // one sheet of the preset 5x9
  const ERRORS = {
    'no-page': 'Er is geen blad gevonden. Zorg dat de vier zwarte blokjes op de foto staan, en neem de foto opnieuw.',
    version: 'Dit blad komt van een andere versie van de app. Verbeter het zelf.',
    photo: 'Deze foto gaat niet open. Neem een nieuwe foto.',
    variant: 'Dit blad hoort bij een andere rekenapp. Open Oefen op papier daar.',
    twice: 'Dit blad had je al. De nieuwe foto telt.',
    who: 'Van deze leerling is er al zo’n blad. Kies wie dit is.',
    saved: 'Dit blad staat al in Resultaten.',
  };
  const KINDS = [['worksheet', 'Invulblad'], ['cards', 'Drilkaartjes']];

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const button = (label, onclick, className = 'sw-button') => el('button', { type: 'button', className, textContent: label, onclick });
  /** The screen draws all its controls again. `key` says which new one takes over the focus. */
  const keyed = (key, control) => {
    control.dataset.key = key;
    return control;
  };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 8;

  let dialog = null, focused = '', nextId = 1, app = null, scores = {}, tab = 'print', kind = 'worksheet', isPersonal = true, choices = {}, sheets = [], isCameraOpen = false, hasRefused = false, busy = '', messages = [];

  // ---------- Print ----------
  const people = () => app.classmates ?? [];
  const withNames = () => isPersonal && people().length > 0;

  /** A picture of a name with letters that the font of the PDF does not have, or null. */
  async function pictureOf(name) {
    if (app.pdfText(name) === name) return null;
    const canvas = el('canvas'), pen = canvas.getContext('2d'), font = '700 80px Helvetica, Arial, sans-serif';
    pen.font = font;
    canvas.width = Math.ceil(pen.measureText(name).width) + 8;
    canvas.height = 112;
    pen.font = font;
    pen.fillText(name, 4, 88);
    const blob = await new Promise((done) => canvas.toBlob(done));
    return new Uint8Array(await blob.arrayBuffer());
  }

  async function learners() {
    if (!withNames()) return [null];
    return Promise.all(people().map(async ({ id, alias, number }) => ({ id, name: alias, number, scores: scores[id], picture: await pictureOf(alias) })));
  }

  const titleOf = () => [app.exercise.print.pdfTitle, withNames() ? app.className : null].filter(Boolean).join(' · ');

  function worksheets(all) {
    const { exercise, variant } = app;
    const made = all.map((learner) => globalThis.CheckSheet.createSheet(variant, exercise, choices, newSeed(), learner));
    return globalThis.CheckSheet.buildPdf(globalThis.PDFLib, { title: titleOf(), subtitle: exercise.print.describe(choices), sheets: made, drawBrand: app.drawBrand, pdfText: app.pdfText });
  }

  async function cards(all) {
    const { PDFDocument, StandardFonts, rgb } = globalThis.PDFLib, { exercise } = app;
    const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.HelveticaBold);
    const pool = globalThis.CheckPersonal.poolOf(exercise, choices);
    for (const learner of all) {
      const hard = learner ? globalThis.CheckPersonal.hardSums(pool, learner.scores).map((place) => pool[place]) : [];
      const items = hard.length
        ? globalThis.CheckPersonal.mixItems(exercise, choices, { hard, count: CARDS, repeat: 1, rnd: Math.random })
        : exercise.print.makeItems(choices, { count: CARDS, kind: 'cards', rnd: Math.random });
      const own = await PDFDocument.load(await app.buildCards(globalThis.PDFLib, { title: titleOf(), subtitle: exercise.print.describe(choices), items, accent: app.accent }));
      for (const page of await doc.copyPages(own, own.getPageIndices())) {
        doc.addPage(page);
        if (!learner) continue;
        const label = { ...learner, name: learner.number != null && !learner.picture ? `${learner.name} (${learner.number})` : learner.name };
        await globalThis.CheckSheet.drawName(doc, page, label, { x: 35, y: 818, width: 380, size: 12, font, color: rgb(0.11, 0.13, 0.12), pdfText: app.pdfText });
      }
    }
    return doc.save();
  }

  async function print() {
    busy = 'PDF wordt gemaakt…';
    draw();
    try {
      const all = await learners();
      const bytes = await (kind === 'cards' ? cards(all) : worksheets(all));
      await app.pdf({ bytes, filename: `${app.variant}-${kind === 'cards' ? 'drilkaartjes' : 'invulbladen'}.pdf` });
      messages = ['De PDF is klaar.'];
    } catch (e) {
      console.warn('print', e);
      messages = ['De PDF kon niet worden gemaakt. Probeer opnieuw.'];
    }
    busy = '';
    draw();
  }

  function group(label, options, isChosen, choose) {
    const tiles = options.map(([value, text]) => {
      const tile = keyed(`${label}/${value}`, button(text, () => { choose(value); messages = []; draw(); }, 'sw-tile'));
      tile.setAttribute('aria-pressed', String(isChosen(value)));
      return tile;
    });
    const node = el('div', { className: 'tt-check-group' }, el('p', { textContent: label }), el('div', { className: 'tt-check-tiles' }, ...tiles));
    node.setAttribute('role', 'group');
    node.setAttribute('aria-label', label);
    return node;
  }

  function choiceGroup({ setting, multiple, label, options }) {
    const toggle = (value) => {
      const now = choices[setting] ?? [];
      choices[setting] = now.includes(value) ? now.filter((v) => v !== value) : [...now, value];
    };
    return group(label ?? 'Wat oefenen jullie?', options.map((o) => [o.value, o.label]),
      (value) => (multiple ? (choices[setting] ?? []).includes(value) : choices[setting] === value),
      multiple ? toggle : (value) => { choices[setting] = value; });
  }

  function printPanel() {
    const card = el('section', { className: 'sw-card' }, ...app.exercise.choices.map(choiceGroup), group('Wat druk je af?', KINDS, (v) => v === kind, (v) => { kind = v; }));
    if (people().length) {
      card.append(group('Voor wie?', [[true, 'Elke leerling apart'], [false, 'Zonder naam']], (v) => v === isPersonal, (v) => { isPersonal = v; }));
      if (isPersonal) card.append(el('p', { textContent: 'Elke leerling krijgt vooral de sommen die nog niet vlot gaan. Dat staat niet op het blad.' }));
    }
    const go = keyed('print', button(withNames() ? `Maak voor ${plural(people().length, 'leerling', 'leerlingen')}` : 'Maak één blad', print));
    go.disabled = app.exercise.choices.some((c) => c.multiple && !choices[c.setting]?.length);
    card.append(go, status());
    return [card];
  }

  // ---------- Check ----------
  async function openPhoto(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const scale = Math.min(1, PHOTO / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = el('canvas', { width: Math.round(img.naturalWidth * scale), height: Math.round(img.naturalHeight * scale) });
      const pen = canvas.getContext('2d');
      pen.drawImage(img, 0, 0, canvas.width, canvas.height);
      return pen.getImageData(0, 0, canvas.width, canvas.height);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function picture({ data, w, h }, label) {
    const canvas = el('canvas', { width: w, height: h });
    const pen = canvas.getContext('2d'), out = pen.createImageData(w, h), light = data.reduce((most, v) => Math.max(most, v), 1);
    for (let i = 0; i < data.length; i++) {
      out.data.fill((data[i] / light) * 255, i * 4, i * 4 + 3);
      out.data[i * 4 + 3] = 255;
    }
    pen.putImageData(out, 0, 0);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', label);
    return canvas;
  }

  /** Who can be the learner (leerling) of a sheet: from its code, or from the class number (klasnummer) that is written on it. */
  const ownersOf = ({ sheet, number }) => people().filter((p) => (sheet.learnerRef ? globalThis.CheckSheet.learnerRef(p.id) === sheet.learnerRef : number != null && p.number === number));

  /** Adds a checked sheet, and says what is wrong. The whole class can have the same sheet without a name, so a number that comes twice is misread. */
  function add(result) {
    if (result.error) return result.error;
    const owners = ownersOf(result), found = owners.length === 1 ? owners[0].id : '', isNamed = result.sheet.learnerRef !== 0;
    // The code of a sheet with a name is of one sheet only, also when its learner is not in this class.
    const same = sheets.findIndex((s) => s.sheet.id === result.sheet.id && (isNamed || (found && s.learner === found)));
    if (same >= 0 && isNamed && sheets[same].isSaved) return 'saved';
    const [old] = same >= 0 && isNamed ? sheets.splice(same, 1) : [];
    for (const answer of result.answers) answer.read = answer.verdict; // what the app thought, so an answer keeps its place when the teacher decides
    const learner = same >= 0 && !isNamed ? '' : found || old?.learner || '';
    sheets.push({ ...result, id: nextId++, learner, isKnown: isNamed && found !== '', isStranger: isNamed && people().length > 0 && !owners.length });
    if (same < 0) return null;
    return isNamed ? 'twice' : 'who';
  }

  const read = (image) => globalThis.CheckScan.checkPhoto(image, app.variant, app.exercise, globalThis.SwDigitModel);
  function notReadable(e) {
    console.warn('check', e);
    return { error: 'photo' };
  }

  /** What the camera shows after it took a sheet. */
  function takeSheet(image) {
    const problem = add(read(image));
    if (problem && problem !== 'who' && problem !== 'twice') return ERRORS[problem];
    const sheet = sheets[sheets.length - 1], right = sheet.answers.filter(isRight).length, open = sheet.answers.filter(isOpen).length;
    const score = `${right} van ${sheet.answers.length} juist${open ? `, ${open} te bekijken` : ''}`;
    // The number makes each text a new one. Sheets without a name can have the same code, so the camera has to lose one before it takes the next.
    const which = problem === 'twice' ? 'Opnieuw gelezen' : `Blad ${sheets.length}`;
    return `${which}${sheet.learner ? `, ${nameOf(sheet.learner)}` : ''}: ${score}. ${sheet.sheet.learnerRef ? 'Neem het volgende blad.' : 'Haal dit blad weg en neem het volgende.'}`;
  }

  async function useCamera() {
    if (isCameraOpen) return;
    isCameraOpen = true;
    hasRefused = false;
    messages = [];
    try {
      await globalThis.CheckCamera.run({ camera: app.camera, onSheet: takeSheet });
    } catch (e) {
      console.warn('camera', e);
      hasRefused = true;
      messages = ['De camera ging niet open. Probeer opnieuw, of neem een foto van elk blad.'];
    }
    isCameraOpen = false;
    draw();
  }

  async function check(files) {
    messages = [];
    for (const [i, file] of files.entries()) {
      busy = files.length > 1 ? `Foto ${i + 1} van ${files.length} verbeteren…` : 'Foto verbeteren…';
      draw();
      await new Promise((ok) => setTimeout(ok, 30)); // lets the browser show the text first
      const problem = add(await openPhoto(file).then(read).catch(notReadable));
      if (problem) messages.push(files.length > 1 ? `Foto ${i + 1}: ${ERRORS[problem]}` : ERRORS[problem]);
    }
    busy = '';
    draw();
  }

  const isRight = (a) => a.verdict === 'right';
  const isOpen = (a) => a.verdict === 'unsure';
  const isReady = (s) => !s.isSaved && s.learner && !s.answers.some(isOpen) && s.answers.some((a) => a.verdict !== 'empty');
  async function save() {
    busy = 'Antwoorden worden toegevoegd…';
    messages = [];
    draw();
    let isFailed = false;
    for (const s of sheets.filter(isReady)) {
      try {
        const { added } = await app.add({ learner: s.learner, id: s.sheet.id, medium: 'paper', answers: globalThis.CheckPersonal.answersOf(app.exercise, s.sheet, s.answers) });
        s.isSaved = true;
        s.wasThere = !added;
      } catch (e) {
        console.warn('evidence.add', e);
        isFailed = true;
      }
    }
    const done = app.isDemo ? 'In een echte klas staan de antwoorden nu in Resultaten.' : 'De antwoorden staan in Resultaten.';
    messages = [isFailed ? 'Niet alles staat in Resultaten. Probeer opnieuw.' : done];
    busy = '';
    draw();
  }

  const photoButton = (label, props, className) => {
    const input = el('input', { type: 'file', accept: 'image/*', className: 'tt-check-file', onchange: () => { if (input.files.length) check([...input.files]); }, ...props });
    if (props.capture) input.setAttribute('capture', 'environment');
    return el('label', { className }, label, keyed(label, input));
  };

  /** What a tap changes: a doubt is wrong or still open, and an answer that the app or the teacher decided is right or wrong. */
  function turn(answer) {
    const isWrong = answer.verdict === 'wrong' || answer.verdict === 'marked';
    if (answer.read === 'unsure' && !answer.isDecided) answer.verdict = isWrong ? 'unsure' : 'marked';
    // What the app read comes back, so Resultaten keeps the number that the learner wrote.
    else answer.verdict = isRight(answer) ? (answer.read === 'unsure' ? 'marked' : answer.read) : 'right';
    draw();
  }

  /**
   * What the learner wrote, beside the right answer in digits of about the same size. A tap on it changes the verdict. An answer can be
   * on the screen twice: `place` is 'open' or 'folded'. It keeps its pictures, because a class has hundreds of them.
   */
  function answerTile(answer, { id, isSaved, answers }, place) {
    const verdict = isRight(answer) ? 'juist' : isOpen(answer) ? 'nog te bekijken' : answer.verdict === 'empty' ? 'niet ingevuld' : 'fout';
    const tile = el('button', { type: 'button', className: `tt-check-answer ${{ juist: 'is-good', fout: 'is-wrong' }[verdict] ?? ''}`, disabled: isSaved, onclick: () => turn(answer) },
      ((answer.pictures ??= {})[place] ??= picture(answer.crop, 'Wat er staat')), el('strong', {}, ...(place === 'folded' ? [el('small', { textContent: answer.prompt })] : []), answer.expected), el('span', { textContent: { juist: '✓', fout: '✗' }[verdict] ?? '' }));
    tile.setAttribute('aria-label', `Wat de leerling schreef bij ${answer.prompt} ${answer.expected}: ${verdict}`);
    return el('li', {}, keyed(`${id}/${place}/${answers.indexOf(answer)}`, tile));
  }

  function openAnswers() {
    const waiting = sheets.filter((s) => !s.isSaved).reverse(); // the newest photo first
    const doubts = waiting.flatMap((s) => s.answers.filter((a) => a.read === 'unsure').map((a) => ({ a, s })));
    if (!doubts.length) return [];
    const undecided = doubts.filter(({ a }) => !a.isDecided).map(({ a }) => a);
    const decide = () => {
      for (const a of undecided) { a.isDecided = true; if (isOpen(a)) a.verdict = 'right'; }
      draw();
    };
    const open = undecided.filter(isOpen).length, label = !open ? 'Klaar' : open === undecided.length ? 'Alles is juist' : 'De rest is juist';
    return [el('section', { className: 'sw-card' }, el('h2', { textContent: undecided.length ? 'Tik op wat fout is' : 'Alles is bekeken' }),
      el('p', { textContent: undecided.length ? 'Links wat de leerling schreef, rechts het juiste antwoord.' : 'Vergist? Tik op een antwoord om het te veranderen.' }),
      el('ul', { className: 'tt-check-list' }, ...doubts.map(({ a, s }) => answerTile(a, s, 'open'))),
      ...(undecided.length ? [keyed('decide', button(label, decide))] : []))];
  }

  const nameOf = (id) => {
    const person = people().find((p) => p.id === id);
    return person ? [person.number, person.alias].filter((part) => part != null).join('. ') : '';
  };

  /** Who a sheet is of. The teacher (leerkracht) can change it, unless the code on the sheet says it. */
  function owner(sheet, i) {
    const written = sheet.picture ??= picture(sheet.name, 'De naam op het blad');
    if (!people().length) return [written];
    if (sheet.isSaved || sheet.isKnown) return [el('h3', { textContent: nameOf(sheet.learner) })];
    const select = el('select', { className: 'tt-check-who', onchange: () => { sheet.learner = select.value; draw(); } },
      el('option', { value: '', textContent: 'Kies een leerling' }), ...people().map((p) => el('option', { value: p.id, textContent: nameOf(p.id) })));
    select.value = sheet.learner;
    select.setAttribute('aria-label', `Van wie is blad ${i + 1}?`);
    const stranger = sheet.isStranger ? [el('p', { className: 'tt-check-stranger', textContent: 'Dit blad is van iemand die niet in deze klas zit. Kies enkel een leerling als je zeker bent.' })] : [];
    return [written, ...stranger, keyed(`${sheet.id}/who`, select)];
  }

  function sheetCard(sheet, i) {
    const right = sheet.answers.filter(isRight).length, open = sheet.answers.filter(isOpen).length;
    const wrong = sheet.answers.filter((a) => !isRight(a) && !isOpen(a)).length;
    const shown = sheet.answers.filter((a) => a.read === 'wrong' || a.read === 'empty' || a.verdict === 'marked');
    const card = el('li', {}, ...owner(sheet, i),
      el('p', { className: 'tt-check-score' }, el('strong', { textContent: `${right} van ${sheet.answers.length} juist` }), open ? ` · nog ${open} te bekijken` : '', sheet.isSaved && !app.isDemo ? ` · ${sheet.wasThere ? 'stond al' : 'staat'} in Resultaten` : ''));
    if (shown.length) {
      const isUnfolded = Boolean(sheet.isUnfolded), list = isUnfolded ? [el('ul', { className: 'tt-check-list' }, ...shown.map((a) => answerTile(a, sheet, 'folded')))] : [];
      const details = el('details', { open: isUnfolded }, keyed(`${sheet.id}/fold`, el('summary', { textContent: `${wrong} fout of niet ingevuld` })), ...list);
      details.ontoggle = () => {
        if (details.open === isUnfolded) return;
        sheet.isUnfolded = details.open;
        draw();
      };
      card.append(details);
    }
    if (!sheet.isSaved) card.append(keyed(`${sheet.id}/remove`, button('Verwijder dit blad', () => { sheets = sheets.filter((s) => s !== sheet); draw(); }, 'tt-check-remove')));
    return card;
  }

  function savePanel() {
    const left = sheets.filter((s) => !s.isSaved), ready = left.filter(isReady).length;
    if (!people().length || !left.length) return [];
    const why = left.some((s) => s.answers.some(isOpen)) ? 'Bekijk eerst de antwoorden die niet duidelijk zijn.' : left.some((s) => !s.learner) ? 'Kies bij elk blad de leerling.' : '';
    const go = keyed('save', button(ready ? `Zet ${plural(ready, 'blad', 'bladen')} in Resultaten` : 'Zet in Resultaten', save));
    go.disabled = !ready;
    return [el('section', { className: 'sw-card' }, go, el('p', { textContent: [why, 'Een som die niet is ingevuld, telt niet mee.'].filter(Boolean).join(' ') }))];
  }

  function checkPanel() {
    const hasCamera = Boolean(app.camera);
    const photos = el('div', { className: 'tt-check-actions' },
      ...(hasCamera ? [keyed('scan', button('Scan de bladen', useCamera))] : []),
      ...(!hasCamera || hasRefused ? [photoButton('Neem een foto', { capture: true }, hasCamera ? 'sw-button sw-button--secondary' : 'sw-button')] : []),
      photoButton('Kies foto’s', { multiple: true }, 'sw-button sw-button--secondary'));
    const scan = el('section', { className: 'sw-card' }, photos, el('p', { textContent: hasCamera ? 'Hou elk invulblad even stil voor je camera. De beelden blijven op dit toestel.' : 'Neem van elk invulblad één foto. De foto’s blijven op dit toestel.' }), status());
    if (!sheets.length) return [scan];
    return [scan, ...openAnswers(), el('section', { className: 'sw-card' }, el('h2', { textContent: plural(sheets.length, 'blad verbeterd', 'bladen verbeterd') }), el('ul', { className: 'tt-check-sheets' }, ...sheets.map(sheetCard))), ...savePanel()];
  }

  // ---------- The screen ----------
  const status = () => el('div', { className: 'tt-check-status', role: 'status' }, ...[busy, ...messages].filter(Boolean).map((m) => el('p', { textContent: m })));

  function draw() {
    const tabs = el('div', { className: 'tt-check-tabs' }, ...[['print', 'Afdrukken'], ['check', 'Verbeteren']].map(([value, label]) => {
      const node = keyed(value, button(label, () => { tab = value; messages = []; draw(); }, 'sw-tile'));
      node.setAttribute('aria-pressed', String(tab === value));
      return node;
    }));
    const place = dialog.scrollTop;
    // While the app is busy no control can have the focus, so it comes back after that.
    if (dialog.contains(document.activeElement)) focused = document.activeElement.dataset.key ?? focused;
    const title = el('h1', { id: 'checkTitle', className: 'sw-title', textContent: 'Oefen op papier' });
    const top = app.isDemo
      ? [el('div', { className: 'tt-check-top' }, title, button('Terug', close, 'sw-button sw-button--secondary')), el('p', { className: 'tt-check-demo', textContent: 'Dit is een verzonnen klas, om te proberen. Er gaat niets naar Resultaten.' })]
      : [title];
    dialog.replaceChildren(...top, tabs, ...(tab === 'print' ? printPanel() : checkPanel()));
    dialog.toggleAttribute('data-busy', Boolean(busy));
    if (busy) for (const control of dialog.querySelectorAll('button, input, select')) control.disabled = true;
    dialog.scrollTop = place;
    if (busy || !focused) return;
    // Never another control: a second press on the same key would then change something else.
    ([...dialog.querySelectorAll('[data-key]')].find((control) => control.dataset.key === focused) ?? dialog).focus({ preventScroll: true });
    focused = '';
  }

  /** What the task (taak) of the class asks, or the sums that the class already practises, or the usual choice of the app. */
  function firstChoices({ exercise, settings, hasTask }) {
    if (hasTask) return { ...exercise.defaults, ...settings };
    const seen = new Set(Object.values(scores).flatMap((items) => Object.keys(items)));
    const skills = exercise.skills.filter((skill) => globalThis.CheckPersonal.poolOf(exercise, { skills: [skill] }).some((sum) => seen.has(sum.id)));
    return { ...exercise.defaults, ...settings, ...(skills.length ? { skills } : {}) };
  }

  /** Only with the invented class: there is nothing to lose, and the teacher goes on with the app. */
  function close() {
    dialog.onclose = null;
    dialog.remove();
    dialog = null;
  }

  /**
   * Shows the teacher side over the start screen of the app. `isDemo`: the class is invented, and nothing goes to Resultaten.
   * @param {{ isDemo: boolean, variant: string, exercise: object, settings: object, hasTask: boolean, classmates: { id: string, alias: string, number?: number | null }[] | null, className?: string,
   *   ofClass: Function, add: Function, camera: object | null, pdf: Function, buildCards: Function, accent: string, drawBrand: Function, pdfText: Function }} options
   */
  async function open(options) {
    if (dialog) return;
    app = options;
    [scores, sheets, messages, hasRefused] = [{}, [], [], false];
    tab = matchMedia(PHONE).matches ? 'check' : 'print';
    choices = firstChoices(app);
    // A browser lets a page stop Escape only once, so the dialog also opens again: the sheets that are not saved are only here.
    dialog = el('dialog', { className: 'tt-check', oncancel: (e) => e.preventDefault(), onclose: () => dialog.showModal() });
    dialog.tabIndex = -1;
    dialog.setAttribute('aria-labelledby', 'checkTitle');
    document.body.append(dialog);
    // The results decide the first choices and the sheets, so the teacher waits for them.
    busy = people().length ? 'De resultaten van de klas komen eraan…' : '';
    draw();
    dialog.showModal();
    if (!busy) return;
    try {
      scores = await app.ofClass();
      choices = firstChoices(app);
    } catch (e) {
      console.warn('ofClass', e);
      messages = ['De resultaten van de klas zijn er nu niet. Elke leerling krijgt een gewone mix.'];
    }
    busy = '';
    draw();
  }

  globalThis.CheckUi = { open };
})();
