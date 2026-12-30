// Chooses the sums (oefeningen) for one learner (leerling), and turns a checked sheet (verbeterblad) into answers for Resultaten. No DOM, so the tests load it in Node.
(() => {
  const KNOWN_FROM = 0.8;

  /** Each sum of the choices of the teacher (leerkracht) once, always in the same order: the code on a sheet counts in this list. */
  function poolOf(print, settings) {
    const seen = new Set();
    return print.pool(settings).filter((sum) => !seen.has(sum.key) && seen.add(sum.key));
  }

  /** A later answer weighs more, so a sum that now goes well is no longer hard. */
  function strengthOf(scores) {
    let sum = 0, weight = 0;
    scores.forEach((score, i) => { sum += score * (i + 1); weight += i + 1; });
    return sum / weight;
  }

  /** The places in the pool of the sums that go wrong most, the hardest first. `scores` has the last scores for each item id. */
  function hardSums(pool, scores = {}) {
    return pool
      .map((sum, index) => ({ index, strength: scores[sum.id]?.length ? strengthOf(scores[sum.id]) : 1 }))
      .filter(({ strength }) => strength < KNOWN_FROM)
      .sort((a, b) => a.strength - b.strength || a.index - b.index)
      .map(({ index }) => index);
  }

  function shuffle(list, rnd) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  /** Moves a sum that comes right after itself to another place. */
  function separate(sums) {
    const isTwice = (i) => i > 0 && i < sums.length && sums[i].key === sums[i - 1].key;
    const swap = (i, j) => { [sums[i], sums[j]] = [sums[j], sums[i]]; };
    for (let i = 1; i < sums.length; i++) {
      for (let j = 0; isTwice(i) && j < sums.length; j++) {
        if (sums[j].key === sums[i].key) continue;
        swap(i, j);
        if ([i, i + 1, j, j + 1].some(isTwice)) swap(i, j);
      }
    }
    return sums;
  }

  /**
   * The sums for one learner. `hard` are places in the pool: at most two thirds are hard sums, and the others come from the same choices.
   * A sum comes at most `repeat` times, and a hard sum comes the second time in the other half. When the choices have too few sums for
   * that, they all come again.
   */
  function mixItems(print, settings, { hard, count, repeat, rnd }) {
    if (!hard.length) return print.makeItems(settings, { count, rnd });
    const pool = poolOf(print, settings), sums = hard.map((place) => pool[place]), isHard = new Set(sums.map(({ key }) => key)), used = new Map();
    const chosen = Array.from({ length: repeat }, () => sums).flat().slice(0, Math.floor((count * 2) / 3));
    const all = shuffle(pool, rnd);
    const rounds = print.makeItems(settings, { count: Math.max(count, all.length) * repeat, rnd });
    const others = rounds.filter(({ key }) => {
      used.set(key, (used.get(key) ?? 0) + 1);
      return !isHard.has(key) && used.get(key) <= repeat;
    });
    for (let i = 0; chosen.length + others.length < count; i++) others.push(all[i % all.length]);
    const middle = Math.ceil(count / 2), first = Math.ceil(chosen.length / 2);
    const half = (sums, from, size) => shuffle([...sums, ...others.slice(from, from + size - sums.length)], rnd);
    const top = half(chosen.slice(0, first), 0, middle);
    return separate([...top, ...half(chosen.slice(first), middle - first, count - middle)]);
  }

  /** The answers for `sw.evidence.add`. An empty answer says nothing about the sum, so it does not count. */
  function answersOf(exercise, sheet, answers) {
    const pool = new Map(poolOf(exercise.print, sheet.settings).map((sum) => [sum.key, sum]));
    return answers.filter((a) => a.verdict !== 'empty').map((a) => {
      const item = exercise.itemFromId(pool.get(a.key).id);
      const answer = { item: item.id, skills: [item.skill], expected: a.expected, correct: a.verdict === 'right' };
      if (answer.correct) return { ...answer, response: a.expected };
      if (a.verdict !== 'wrong') return answer; // the app could not read it, so it does not say what is there
      const { errorType } = exercise.assess(item, a.text);
      return { ...answer, response: a.text, ...(errorType ? { errorType } : {}) };
    });
  }

  globalThis.CheckPersonal = { poolOf, hardSums, mixItems, answersOf };
})();
