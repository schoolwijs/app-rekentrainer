// Called by measure.py: reads the boxes with the JavaScript model and measures the time per digit.
const fs = require('node:fs');
const [, , file, dir] = process.argv;
const source = fs.readFileSync(file, 'utf8');
new Function(source)();
const model = globalThis.SwDigitModel;
const raw = fs.readFileSync(`${dir}/ink.bin`);
const all = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
const sizes = JSON.parse(fs.readFileSync(`${dir}/sizes.json`, 'utf8'));
let at = 0;
const boxes = sizes.map(([w, h]) => {
  const ink = all.slice(at, at + w * h);
  at += w * h;
  return { ink, w, h };
});
const reads = boxes.map(({ ink, w, h }) => {
  const x = model.normalize(ink, w, h);
  return x && { x: Array.from(x), probs: model.read(x).probs };
});

function time(count) {
  const ink = new Float32Array(3600);
  for (let y = 10; y < 50; y++) for (let x = 0; x < 3; x++) ink[y * 60 + 30 + x] = 1;
  const m = globalThis.SwDigitModel;
  const run = () => {
    const start = performance.now();
    for (let i = 0; i < count; i++) m.read(m.normalize(ink, 60, 60));
    return (performance.now() - start) / count;
  };
  return { first: run(), warm: run() };
}

function multiplyAdds() {
  let side = 28;
  let sum = 0;
  for (const [kind, out, stride, per] of JSON.parse(/LAYERS = (.*);/.exec(source)[1])) {
    if (kind === 'pool') side = Math.ceil(side / 2);
    else if (kind === 'dense') sum += out * per;
    else {
      side = Math.ceil(side / stride);
      sum += side * side * out * per;
    }
  }
  return sum;
}

(async () => {
  const speed = { node: time(60) };
  let chromium = null;
  try {
    ({ chromium } = require('playwright'));
  } catch {
    speed.chromium = 'not measured: no playwright';
  }
  if (chromium) {
    const browser = await chromium.launch();
    speed.browser = browser.version();
    for (const slower of [1, 4, 6]) {
      const page = await browser.newPage();
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: slower });
      await page.addScriptTag({ content: source });
      speed[`chromium_${slower}x_slower`] = await page.evaluate(`(${time})(60)`);
      await page.close();
    }
    await browser.close();
  }
  fs.writeFileSync(`${dir}/out.json`, JSON.stringify({ reads, speed, macs: multiplyAdds() }));
})();
