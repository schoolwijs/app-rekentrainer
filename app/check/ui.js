// The screen where a teacher (leerkracht) prints sheets (verbeterbladen) with boxes and checks them with a phone. It opens from the print screen.
// The photos and the answers stay in this page: nothing goes to Schoolwijs, and everything is gone when the page closes.
(() => {
  const PHOTO = 2400; // the long side of a photo: enough for a digit of 1 cm, and it fits in the memory of an old phone
  const CLASS_SIZE = 25;
  const ERRORS = {
    'no-page': 'Er is geen blad gevonden. Zorg dat de vier zwarte blokjes op de foto staan, en neem de foto opnieuw.',
    version: 'Dit blad komt van een andere versie van de app. Verbeter het zelf.',
    photo: 'Deze foto gaat niet open. Neem een nieuwe foto.',
  };

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const button = (label, onclick, className = 'sw-button') => el('button', { type: 'button', className, textContent: label, onclick });
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  let dialog = null, app = null, sheets = [], busy = '', messages = [];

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
    const pen = canvas.getContext('2d'), out = pen.createImageData(w, h);
    let light = 1;
    for (const v of data) if (v > light) light = v;
    data.forEach((v, i) => { out.data.set([v, v, v].map((c) => (c / light) * 255), i * 4); out.data[i * 4 + 3] = 255; });
    pen.putImageData(out, 0, 0);
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', label);
    return canvas;
  }

  async function check(files) {
    messages = [];
    for (const [i, file] of [...files].entries()) {
      busy = files.length > 1 ? `Foto ${i + 1} van ${files.length} verbeteren…` : 'Foto verbeteren…';
      draw();
      await new Promise((ok) => setTimeout(ok, 30)); // lets the browser show the text first
      let result;
      try {
        result = globalThis.CheckScan.checkPhoto(await openPhoto(file), app.exercises, globalThis.SwDigitModel);
      } catch (e) {
        console.warn('check', e);
        result = { error: 'photo' };
      }
      if (result.error) messages.push(files.length > 1 ? `Foto ${i + 1}: ${ERRORS[result.error]}` : ERRORS[result.error]);
      else sheets.push(result);
    }
    busy = '';
    draw();
  }

  async function print(count) {
    busy = 'PDF wordt gemaakt…';
    draw();
    try {
      const { variant, exercises, settings, pdf } = app;
      const exercise = exercises[variant];
      const made = Array.from({ length: count }, () => globalThis.CheckSheet.createSheet(variant, exercise, settings, crypto.getRandomValues(new Uint32Array(1))[0] >>> 8));
      const bytes = await globalThis.CheckSheet.buildPdf(globalThis.PDFLib, { title: exercise.print.pdfTitle, subtitle: exercise.print.describe(settings), sheets: made, drawBrand: app.drawBrand, pdfText: app.pdfText });
      await pdf({ bytes, filename: `${variant}-verbeterblad.pdf` });
      messages = ['De PDF is klaar.'];
    } catch (e) {
      console.warn('print', e);
      messages = ['De PDF kon niet worden gemaakt. Probeer opnieuw.'];
    }
    busy = '';
    draw();
  }

  const isRight = (a) => a.verdict === 'right';
  const isOpen = (a) => a.verdict === 'unsure';
  const judge = (answer, verdict) => () => { answer.verdict = verdict; draw(); };

  const photoButton = (label, props, className) => {
    const input = el('input', { type: 'file', accept: 'image/*', className: 'tt-check-file', onchange: () => { if (input.files.length) check([...input.files]); }, ...props });
    if (props.capture) input.setAttribute('capture', 'environment');
    return el('label', { className }, label, input);
  };

  function answerRow(answer, ...buttons) {
    const text = el('div', { className: 'tt-check-sum' }, el('strong', { textContent: `${answer.prompt} ${answer.expected}` }));
    if (answer.verdict === 'wrong') text.append(el('span', { textContent: `Gelezen: ${answer.text}` }));
    if (answer.verdict === 'empty') text.append(el('span', { textContent: 'Niet ingevuld' }));
    return el('li', {}, picture(answer.crop, `Wat er staat bij ${answer.prompt}`), text, el('div', { className: 'tt-check-verdict' }, ...buttons));
  }

  function openAnswers() {
    const open = sheets.flatMap((s) => s.answers).filter(isOpen);
    if (!open.length) return [];
    const rows = open.map((a) => answerRow(a, button('Juist', judge(a, 'right'), 'sw-tile'), button('Fout', judge(a, 'marked'), 'sw-tile')));
    return [el('section', { className: 'sw-card' }, el('h2', { textContent: `Kijk jij even? (${open.length})` }), el('p', { textContent: 'Deze antwoorden zijn niet duidelijk genoeg. Het juiste antwoord staat ernaast.' }), el('ul', { className: 'tt-check-list' }, ...rows))];
  }

  function sheetCard(sheet, i) {
    const right = sheet.answers.filter(isRight).length, open = sheet.answers.filter(isOpen).length;
    const wrong = sheet.answers.filter((a) => !isRight(a) && !isOpen(a));
    const card = el('li', {},
      picture(sheet.name, `De naam op blad ${i + 1}`),
      el('p', { className: 'tt-check-score' }, el('strong', { textContent: `${right} van ${sheet.answers.length} juist` }), open ? ` · nog ${open} te bekijken` : ''));
    if (wrong.length) {
      const details = el('details', { open: sheet.unfolded ?? false }, el('summary', { textContent: plural(wrong.length, 'fout', 'fouten') }),
        el('ul', { className: 'tt-check-list' }, ...wrong.map((a) => answerRow(a, button('Toch juist', judge(a, 'right'), 'sw-tile')))));
      details.ontoggle = () => { sheet.unfolded = details.open; };
      card.append(details);
    }
    card.append(button('Verwijder dit blad', () => { sheets = sheets.filter((s) => s !== sheet); draw(); }, 'tt-check-remove'));
    return card;
  }

  function hardSums() {
    const sums = new Map();
    for (const a of sheets.flatMap((s) => s.answers)) {
      if (isOpen(a)) continue;
      const sum = sums.get(a.key) ?? { prompt: a.prompt, expected: a.expected, wrong: 0, all: 0 };
      sum.all++;
      if (!isRight(a)) sum.wrong++;
      sums.set(a.key, sum);
    }
    const hard = [...sums.values()].filter((s) => s.wrong > 1).sort((a, b) => b.wrong - a.wrong).slice(0, 5);
    if (!hard.length) return [];
    return [el('section', { className: 'sw-card' }, el('h2', { textContent: 'Deze sommen gingen vaakst fout' }),
      el('ul', { className: 'tt-check-hard' }, ...hard.map((s) => el('li', {}, el('strong', { textContent: `${s.prompt} ${s.expected}` }), ` ${s.wrong} van ${s.all} fout`))))];
  }

  function draw() {
    const { exercises, variant, settings } = app;
    const photos = el('div', { className: 'tt-check-actions' },
      photoButton('Neem een foto', { capture: true }, 'sw-button'),
      photoButton('Kies foto’s', { multiple: true }, 'sw-button sw-button--secondary'));
    const status = el('div', { className: 'tt-check-status', role: 'status' }, ...[busy, ...messages].filter(Boolean).map((m) => el('p', { textContent: m })));
    const scan = el('section', { className: 'sw-card' },
      el('h2', { textContent: sheets.length ? 'Volgend blad' : 'Bladen verbeteren' }),
      el('p', { textContent: 'Neem van elk blad één foto. De foto’s blijven op dit toestel. Sluit je de app, dan zijn ze weg.' }), photos, status);
    const made = el('section', { className: 'sw-card' },
      el('h2', { textContent: 'Bladen afdrukken' }),
      el('p', { textContent: `${exercises[variant].print.describe(settings)}. 30 oefeningen per blad.` }),
      el('div', { className: 'tt-check-actions' },
        button('Eén blad voor iedereen', () => print(1)),
        button(`${CLASS_SIZE} verschillende bladen`, () => print(CLASS_SIZE), 'sw-button sw-button--secondary')));
    const results = sheets.length
      ? [...openAnswers(), el('section', { className: 'sw-card' }, el('h2', { textContent: plural(sheets.length, 'blad verbeterd', 'bladen verbeterd') }), el('ul', { className: 'tt-check-sheets' }, ...sheets.map(sheetCard))), ...hardSums()]
      : [];
    const close = button('Sluiten', () => dialog.close(), 'sw-button sw-button--secondary');
    const place = dialog.scrollTop;
    dialog.replaceChildren(el('header', {}, el('h1', { id: 'checkTitle', className: 'sw-title', textContent: 'Verbeteren met je gsm' }), close), ...(sheets.length ? [scan, ...results] : [made, scan]));
    dialog.toggleAttribute('data-busy', Boolean(busy));
    for (const control of dialog.querySelectorAll('button, input')) if (busy && control !== close) control.disabled = true;
    dialog.scrollTop = place;
  }

  function open() {
    if (!dialog) {
      dialog = el('dialog', { className: 'tt-check' });
      dialog.setAttribute('aria-labelledby', 'checkTitle');
      document.body.append(dialog);
    }
    messages = [];
    draw();
    dialog.showModal();
  }

  /**
   * Puts the button on the print screen. The app calls it each time the engine draws that screen, with the settings of that moment.
   * @param {{ variant: string, exercises: object, settings: object, pdf: Function, drawBrand: Function, pdfText: Function }} options
   */
  function offer(options) {
    app = options;
    const actions = document.querySelector('.sw-print-actions');
    if (!actions || document.getElementById('checkButton')) return;
    actions.append(el('button', { type: 'button', id: 'checkButton', className: 'sw-button sw-button--secondary', textContent: 'Verbeter met je gsm', onclick: open }));
  }

  globalThis.CheckUi = { offer };
})();
