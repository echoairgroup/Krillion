import { DEMO, UNLIMITED_BANK } from './game-data.mjs';
import { TIERS, PREVIEW_MS, ROUND_MS, etDate, resetAt, matchAnswer } from './rules.mjs';

const clone = value => JSON.parse(JSON.stringify(value));
const shuffle = values => {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};
const dayNumber = date => Math.max(1, Math.floor((Date.parse(date) - Date.parse('2026-07-16')) / 86400000) + 1);

export function createStaticApi({ read, write, now = () => Date.now(), makeId = () => globalThis.crypto?.randomUUID?.() || `local-${now()}-${Math.random().toString(36).slice(2)}` }) {
  const player = () => {
    let id = read('ok:static:player', null);
    if (!id) { id = makeId(); write('ok:static:player', id); }
    return id;
  };
  const loadRun = id => id ? read('ok:static:run:' + id, null) : null;
  const saveRun = run => { write('ok:static:run:' + run.id, run); return run; };
  const toState = run => ({
    date: run.date,
    dayNumber: run.dayNumber,
    sample: run.mode === 'daily',
    source: run.puzzle.source,
    resetsAt: resetAt(run.date),
    prompts: run.puzzle.prompts.map(({ id, text }) => ({ id, text })),
    runId: run.id,
    mode: run.mode,
    round: run.round,
    roundStart: run.roundStart,
    pausedAt: run.pausedAt || null,
    serverNow: now(),
    completed: run.completed,
    results: clone(run.results),
    score: run.results.reduce((sum, result) => sum + result.score, 0)
  });
  const createRun = (mode, date) => {
    let puzzle;
    if (mode === 'practice') {
      let seen = read('ok:unlimited:seen', []);
      if (!Array.isArray(seen)) seen = [];
      let available = UNLIMITED_BANK.filter(prompt => !seen.includes(prompt.id));
      if (available.length < 7) {
        seen = [];
        available = [...UNLIMITED_BANK];
      }
      const prompts = shuffle(available).slice(0, 7);
      seen = [...new Set([...seen, ...prompts.map(prompt => prompt.id)])];
      write('ok:unlimited:seen', seen);
      puzzle = {
        date,
        dayNumber: dayNumber(date),
        source: 'Original OpenKrillion Unlimited bank; rarity tiers are editorial estimates',
        prompts: clone(prompts)
      };
    } else {
      puzzle = {
        ...clone(DEMO),
        date,
        dayNumber: dayNumber(date),
        source: 'Independently assembled OpenKrillion sample bank',
        sample: true
      };
    }
    const run = {
      id: makeId(),
      player: player(),
      date,
      dayNumber: puzzle.dayNumber,
      mode,
      puzzle,
      round: 0,
      roundStart: now() + PREVIEW_MS,
      pausedAt: null,
      completed: false,
      results: []
    };
    saveRun(run);
    if (mode === 'daily') write('ok:static:daily:' + date, run.id);
    return run;
  };
  const getReview = run => ({
    prompts: run.puzzle.prompts.map(prompt => ({
      ...clone(prompt),
      answers: prompt.answers.map(answer => ({
        ...answer,
        score: TIERS[answer.tier]?.score || 0
      })).sort((a, b) => b.score - a.score || a.answer.localeCompare(b.answer))
    })),
    population: 0,
    betterThan: null,
    dist: []
  });

  async function request(path, data) {
    const [endpoint, query = ''] = path.split('?');
    const params = new URLSearchParams(query);
    const date = etDate(now());

    if (endpoint === 'today' && data === undefined) {
      return {
        date,
        dayNumber: dayNumber(date),
        sample: true,
        source: 'Independently assembled OpenKrillion sample bank',
        resetsAt: resetAt(date),
        prompts: DEMO.prompts.map(({ id, text }) => ({ id, text }))
      };
    }
    if (endpoint === 'state' && data === undefined) {
      const run = loadRun(params.get('run'));
      if (!run || run.player !== player()) throw new Error('Dive not found on this browser.');
      return toState(run);
    }
    if (endpoint === 'review' && data === undefined) {
      const run = loadRun(params.get('run'));
      if (!run || run.player !== player()) throw new Error('Dive not found on this browser.');
      if (!run.completed) throw new Error('Finish your dive before opening the answer sheet.');
      return getReview(run);
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid request.');

    if (endpoint === 'start') {
      const mode = data.unlimited === true || data.practice === true ? 'practice' : 'daily';
      if (mode === 'daily') {
        const existing = loadRun(read('ok:static:daily:' + date, null));
        if (existing && existing.player === player()) return toState(existing);
      }
      return toState(createRun(mode, date));
    }
    if (endpoint === 'next') {
      const run = loadRun(data.runId);
      if (!run || run.player !== player()) throw new Error('Dive not found.');
      if (run.pausedAt) throw new Error('Close the menu to resume your dive.');
      if (!run.completed && run.roundStart === null) {
        run.roundStart = now() + PREVIEW_MS;
        saveRun(run);
      }
      return toState(run);
    }
    if (endpoint === 'pause') {
      const run = loadRun(data.runId);
      if (!run || run.player !== player()) throw new Error('Dive not found.');
      if (data.paused === true && !run.completed && run.roundStart !== null && !run.pausedAt && now() <= run.roundStart + ROUND_MS) {
        run.pausedAt = now();
      } else if (data.paused === false && run.pausedAt) {
        run.roundStart += now() - run.pausedAt;
        run.pausedAt = null;
      }
      saveRun(run);
      return toState(run);
    }
    if (endpoint === 'answer') {
      const run = loadRun(data.runId);
      if (!run || run.player !== player()) throw new Error('Dive not found.');
      if (run.pausedAt) throw new Error('Close the menu to resume your dive.');
      if (run.completed || run.roundStart === null || data.round !== run.round) {
        return { state: toState(run), alreadyScored: true };
      }
      const prompt = run.puzzle.prompts[run.round];
      const raw = typeof data.answer === 'string' ? data.answer.trim().slice(0, 256) : '';
      const late = now() > run.roundStart + ROUND_MS;
      const timely = !late || (data.timeout === true && now() <= run.roundStart + ROUND_MS + 1500);
      const match = raw && timely ? matchAnswer(raw, prompt.answers) : null;
      if (!match && raw && !late && !data.timeout) return { rejected: true, message: `“${raw}”: no echo. try again` };
      if (match?.correction && data.confirm !== true && !late && !data.timeout && data.previewCorrection !== false) {
        return { correction: match.answer, original: raw };
      }
      const result = {
        round: run.round,
        rawAnswer: raw || null,
        answer: match?.answer || null,
        tier: match?.tier || null,
        score: match ? TIERS[match.tier].score : 0,
        quip: match?.quip || null,
        promptText: prompt.text
      };
      run.results.push(result);
      run.round += 1;
      run.roundStart = null;
      run.completed = run.round === 7;
      saveRun(run);
      const state = toState(run);
      const accepted = state.results.find(item => item.round === result.round);
      return { result: { ...result, ...accepted }, state };
    }
    if (endpoint === 'feedback') {
      const items = read('ok:static:feedback', []);
      if (items.length >= 100) return { ok: true };
      write('ok:static:feedback', [...items, { date, kind: data.kind === 'suggestion' ? 'suggestion' : 'rating', text: String(data.text || '').slice(0, 1000), createdAt: now() }]);
      return { ok: true };
    }
    throw new Error('Unknown local game endpoint.');
  }
  return request;
}
