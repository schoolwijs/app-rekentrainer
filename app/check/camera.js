// Checks a pile of sheets (verbeterbladen) with the live camera: hold a sheet still, and the app takes it by itself.
(() => {
  const PAUSE = 150; // ms between two looks at the camera, so the screen stays quick
  const STILL = 0.012; // how far the page may move between two looks, as a part of the width of the image
  const AWAY = 3; // looks without a page before the next sheet: the whole class can have the same code
  const LONG = 2400; // the long side of an image, the same as for a photo

  const isPossible = () => Boolean(navigator.mediaDevices?.getUserMedia);

  /** Where the page is on an image, or null: its center and two corners. */
  function placeOf(image) {
    const page = globalThis.CheckScan.findPage(globalThis.CheckScan.toGray(image));
    if (!page) return null;
    const { w, h } = globalThis.CheckSheet.PAGE;
    return [page.map(w / 2, h / 2), page.map(0, 0), page.map(w, h)];
  }

  const isStill = (now, before, width) => Boolean(before) && now.every(([x, y], i) => Math.hypot(x - before[i][0], y - before[i][1]) < STILL * width);

  /**
   * Shows the camera over `host` until the teacher (leerkracht) stops. `onSheet` gets the image of each sheet, and gives the text to show.
   * Throws when the browser gives no camera.
   */
  async function run(host, onSheet) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } });
    const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: stream });
    const text = Object.assign(document.createElement('p'), { textContent: 'Hou een blad stil in beeld.' });
    text.setAttribute('role', 'status');
    const stop = Object.assign(document.createElement('button'), { type: 'button', className: 'sw-button', textContent: 'Klaar' });
    const view = Object.assign(document.createElement('div'), { className: 'tt-check-camera' });
    view.append(video, text, stop);
    host.append(view);

    let isRunning = true;
    const end = () => { isRunning = false; };
    stop.onclick = end;
    // Another app or tab on the phone takes the camera away.
    const onHide = () => { if (document.hidden) end(); };
    document.addEventListener('visibilitychange', onHide);
    for (const track of stream.getTracks()) track.onended = end;

    const canvas = document.createElement('canvas'), pen = canvas.getContext('2d', { willReadFrequently: true });
    const look = () => {
      const scale = Math.min(1, LONG / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      pen.drawImage(video, 0, 0, canvas.width, canvas.height);
      return pen.getImageData(0, 0, canvas.width, canvas.height);
    };
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));

    try {
      await video.play();
      let before = null, isTaken = false, away = 0;
      while (isRunning) {
        await wait(PAUSE);
        if (!isRunning || !video.videoWidth) continue;
        const image = look(), place = placeOf(image);
        if (!place) {
          before = null;
          away++;
          if (away >= AWAY) isTaken = false;
          continue;
        }
        away = 0;
        if (!isTaken && isStill(place, before, image.width)) {
          text.textContent = 'Even lezen…';
          await wait(30); // lets the browser show the text first
          view.classList.add('is-taken');
          text.textContent = onSheet(image);
          isTaken = true;
          await wait(400);
          view.classList.remove('is-taken');
        }
        before = place;
      }
    } finally {
      document.removeEventListener('visibilitychange', onHide);
      for (const track of stream.getTracks()) track.stop();
      view.remove();
    }
  }

  globalThis.CheckCamera = { isPossible, run };
})();
