// Checks a pile of sheets (verbeterbladen) with the live camera: hold a sheet still, and the app takes it by itself.
(() => {
  const STILL = 0.012; // how far the page may move between two looks, as a part of the width of the image
  const AWAY = 3; // looks without a page before the next sheet: the whole class can have the same code
  const START = 'Hou een blad stil in beeld.';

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
