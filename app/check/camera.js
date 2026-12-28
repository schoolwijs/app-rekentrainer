// Checks a pile of sheets (verbeterbladen) with the live camera: hold a sheet still, and the app takes it by itself.
(() => {
  const PAUSE = 150; // ms between two looks at the camera, so the screen stays quick
  const STILL = 0.012; // how far the page may move between two looks, as a part of the width of the image
  const AWAY = 3; // looks without a page before the next sheet: the whole class can have the same code
  const LONG = 1920; // the long side of an image, the same as in Schoolwijs
  const START = 'Hou een blad stil in beeld.';

  /** `camera` is `sw.camera`: null when Schoolwijs gives none, and undefined on a page without Schoolwijs, such as a demo. */
  const isPossible = (camera) => Boolean(camera) || (camera === undefined && Boolean(navigator.mediaDevices?.getUserMedia));

  /** Where the page is on an image, or null: its center and two corners. */
  function placeOf(image) {
    const page = globalThis.CheckScan.findPage(globalThis.CheckScan.toGray(image));
    if (!page) return null;
    const { w, h } = globalThis.CheckSheet.PAGE;
    return [page.map(w / 2, h / 2), page.map(0, 0), page.map(w, h)];
  }

  const isStill = (now, before, width) => Boolean(before) && now.every(([x, y], i) => Math.hypot(x - before[i][0], y - before[i][1]) < STILL * width);

  /** Looks at one image after the other. Gives the text to show when it takes a sheet, and nothing in between. */
  function createLook(onSheet) {
    let before = null, isTaken = false, away = 0;
    return (image) => {
      const place = placeOf(image);
      if (!place) {
        before = null;
        away++;
        if (away >= AWAY) isTaken = false;
        return undefined;
      }
      away = 0;
      const isNew = !isTaken && isStill(place, before, image.width);
      before = place;
      if (!isNew) return undefined;
      isTaken = true;
      return onSheet(image);
    };
  }

  /** The camera of the browser itself, over `host`, for the app outside Schoolwijs. A browser gives none to an app in a sandbox. */
  async function runOwn(host, look) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: stream });
    const text = Object.assign(document.createElement('p'), { textContent: START });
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
    const see = () => {
      const scale = Math.min(1, LONG / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      pen.drawImage(video, 0, 0, canvas.width, canvas.height);
      return pen.getImageData(0, 0, canvas.width, canvas.height);
    };
    const wait = (ms) => new Promise((done) => setTimeout(done, ms));

    try {
      await video.play();
      while (isRunning) {
        await wait(PAUSE);
        if (!isRunning || !video.videoWidth) continue;
        const said = look(see());
        if (!said) continue;
        text.textContent = said;
        view.classList.add('is-taken');
        await wait(400);
        view.classList.remove('is-taken');
      }
    } finally {
      document.removeEventListener('visibilitychange', onHide);
      for (const track of stream.getTracks()) track.stop();
      view.remove();
    }
  }

  /** Schoolwijs shows its own camera. The first image already gives a text, so that the teacher knows what to do. */
  function runInSchoolwijs(camera, look) {
    let isFirst = true;
    return camera.open((image) => {
      const said = look(image) ?? (isFirst ? START : undefined);
      isFirst = false;
      return said;
    });
  }

  /**
   * Shows the camera until the teacher (leerkracht) stops. `onSheet` gets the image of each sheet, and gives the text to show.
   * Throws when there is no camera.
   */
  const run = ({ host, camera, onSheet }) => (camera ? runInSchoolwijs(camera, createLook(onSheet)) : runOwn(host, createLook(onSheet)));

  globalThis.CheckCamera = { isPossible, createLook, run };
})();
