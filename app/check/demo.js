// An invented class for a teacher (leerkracht) who tries the app, and for the app without Schoolwijs. No DOM, so the tests load it in Node.
(() => {
  const NAMES = ['Amir', 'Bo', 'Cato', 'Daan', 'Elif', 'Fons', 'Hanne', 'Jef'];
  // The last scores of a sum. Each learner (leerling) has other sums that go wrong.
  const SCORES = [[1, 1], [0, 1], [1], [0, 0], [0, 1, 1, 1]];

  /** The part of `sw` that the teacher side (leerkrachtkant) needs, for the usual choices of the app. `add` stores nothing. */
  function classOf(exercise) {
    const pool = globalThis.CheckPersonal.poolOf(exercise, exercise.defaults);
    const classmates = NAMES.map((alias, i) => ({ id: `demo-${i + 1}`, alias, number: i + 1 }));
    const scores = Object.fromEntries(classmates.map(({ id }, i) => [id, Object.fromEntries(pool.map((sum, n) => [sum.id, SCORES[(n * (i + 2) + i) % SCORES.length]]))]));
    return { classmates, className: 'Klas 3A', ofClass: async () => scores, add: async () => ({ added: true }) };
  }

  globalThis.CheckDemo = { classOf };
})();
