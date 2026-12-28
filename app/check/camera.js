// Checks a pile of sheets (verbeterbladen) with the live camera: hold a sheet still, and the app takes it by itself.
(() => {
  const STILL = 0.012; // how far the page may move between two looks, as a part of the width of the image
  const AWAY = 3; // looks without a page before the app takes the same code again: the whole class can have the same sheet without a name
  const START = 'Hou een blad stil in beeld.';

  /** The page on an image, or null: its code, and where its center and two corners are. */
  function pageOn(image) {
    const page = globalThis.CheckScan.findPage(globalThis.CheckScan.toGray(image));
    if (!page) return null;
    const { w, h } = globalThis.CheckSheet.PAGE;
    return { code: page.bits.join(''), place: [page.map(w / 2, h / 2), page.map(0, 0), page.map(w, h)] };
  }

  const isStill = (now, before, width) => before?.code === now.code && now.place.every(([x, y], i) => Math.hypot(x - before.place[i][0], y - before.place[i][1]) < STILL * width);

  /** Looks at one image after the other. Gives the text to show when it takes a sheet, and nothing in between. */
  function createLook(onSheet) {
    let before = null, taken = null, away = 0;
    return (image) => {
      const page = pageOn(image);
      if (!page) {
        before = null;
        away++;
        if (away >= AWAY) taken = null;
        return undefined;
      }
      away = 0;
      const isNew = page.code !== taken && isStill(page, before, image.width);
      before = page;
      if (!isNew) return undefined;
      taken = page.code;
      return onSheet(image);
    };
  }

  /**
   * Shows the camera of Schoolwijs until the teacher (leerkracht) stops. `onSheet` gets the image of each sheet, and gives the text to
   * show. The first image already gives a text, so that the teacher knows what to do.
   */
  function run({ camera, onSheet }) {
    const look = createLook(onSheet);
    let isFirst = true;
    return camera.open((image) => {
      const said = look(image) ?? (isFirst ? START : undefined);
      isFirst = false;
      return said;
    });
  }

  globalThis.CheckCamera = { createLook, run };
})();
