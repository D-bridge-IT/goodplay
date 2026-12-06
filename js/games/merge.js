// Hofgarten — merge game. Restore a neglected neighbourhood courtyard into a playground and garden.
// 7×9 merge board with six item chains, three generators, energy, resident tasks, 12 renovation stages.
// Original GoodPlay IP for the Spielplatz-Initiative partner; genre mechanics only.
(function () {
  'use strict';

  const COLS = 7, ROWS = 9, N = COLS * ROWS;
  const esc = s => (window.UI ? UI.escapeHtml(s) : String(s));

  /* =====================================================================
     Pure logic (no DOM) — testable in Node via Games.merge.logic
     ===================================================================== */
  const Logic = (function () {
    const ENERGY_MAX = 100, ENERGY_REGEN_MS = 120000, ENERGY_AD = 50;
    const SELL = [1, 3, 8, 20, 50];
    const STAGES = 12;
    const STAGE_NEED = [1, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4]; // tasks per stage
    const INV_MIN = 8, INV_MAX = 12, INV_SLOT_COST = 120, SPEEDUP_COST = 30;

    // Six chains, five levels each. Names in four languages.
    const CHAINS = [
      { id: 'plant', hue: '#5cb85c', names: [
        { de: 'Samen', en: 'Seeds', ru: 'Семена', uk: 'Насіння' }, { de: 'Keimling', en: 'Sprout', ru: 'Росток', uk: 'Паросток' },
        { de: 'Blume', en: 'Flower', ru: 'Цветок', uk: 'Квітка' }, { de: 'Busch', en: 'Bush', ru: 'Куст', uk: 'Кущ' }, { de: 'Baum', en: 'Tree', ru: 'Дерево', uk: 'Дерево' }] },
      { id: 'stone', hue: '#8d99ae', names: [
        { de: 'Kiesel', en: 'Pebble', ru: 'Галька', uk: 'Галька' }, { de: 'Stein', en: 'Stone', ru: 'Камень', uk: 'Камінь' },
        { de: 'Ziegel', en: 'Brick', ru: 'Кирпич', uk: 'Цегла' }, { de: 'Mauer', en: 'Wall', ru: 'Стена', uk: 'Стіна' }, { de: 'Bank', en: 'Bench', ru: 'Скамейка', uk: 'Лавка' }] },
      { id: 'wood', hue: '#c98b4a', names: [
        { de: 'Brett', en: 'Plank', ru: 'Доска', uk: 'Дошка' }, { de: 'Bretterstapel', en: 'Boards', ru: 'Доски', uk: 'Дошки' },
        { de: 'Zaun', en: 'Fence', ru: 'Забор', uk: 'Паркан' }, { de: 'Tor', en: 'Gate', ru: 'Калитка', uk: 'Хвіртка' }, { de: 'Schaukel', en: 'Swing', ru: 'Качели', uk: 'Гойдалка' }] },
      { id: 'water', hue: '#4ea8de', names: [
        { de: 'Eimer', en: 'Bucket', ru: 'Ведро', uk: 'Відро' }, { de: 'Gießkanne', en: 'Watering can', ru: 'Лейка', uk: 'Поливалка' },
        { de: 'Schlauch', en: 'Hose', ru: 'Шланг', uk: 'Шланг' }, { de: 'Brunnen', en: 'Fountain', ru: 'Фонтан', uk: 'Фонтан' }, { de: 'Teich', en: 'Pond', ru: 'Пруд', uk: 'Ставок' }] },
      { id: 'tools', hue: '#e76f51', names: [
        { de: 'Nagel', en: 'Nail', ru: 'Гвоздь', uk: 'Гвіздок' }, { de: 'Hammer', en: 'Hammer', ru: 'Молоток', uk: 'Молоток' },
        { de: 'Säge', en: 'Saw', ru: 'Пила', uk: 'Пилка' }, { de: 'Bohrer', en: 'Drill', ru: 'Дрель', uk: 'Дриль' }, { de: 'Schubkarre', en: 'Wheelbarrow', ru: 'Тачка', uk: 'Тачка' }] },
      { id: 'light', hue: '#f4b942', names: [
        { de: 'Kerze', en: 'Candle', ru: 'Свеча', uk: 'Свічка' }, { de: 'Lampe', en: 'Lamp', ru: 'Лампа', uk: 'Лампа' },
        { de: 'Laterne', en: 'Lantern', ru: 'Фонарик', uk: 'Ліхтарик' }, { de: 'Laternenpfahl', en: 'Lamp post', ru: 'Фонарь', uk: 'Ліхтар' }, { de: 'Lichterkette', en: 'String lights', ru: 'Гирлянда', uk: 'Гірлянда' }] }
    ];
    const LEVELS = 5;

    // Generators: capacity, regen per charge (ms), spawn table [chain, level, weight].
    const GENS = {
      seedbag: { cap: 8, regen: 25000, spawns: [[0, 0, 6], [0, 1, 2], [3, 0, 2], [5, 0, 1]] },
      compost: { cap: 6, regen: 35000, spawns: [[0, 1, 3], [0, 0, 2], [3, 0, 3], [3, 1, 1], [1, 0, 2]] },
      toolbox: { cap: 7, regen: 30000, spawns: [[4, 0, 4], [1, 0, 3], [2, 0, 4], [5, 0, 2], [2, 1, 1], [4, 1, 1]] }
    };
    const GEN_ORDER = ['seedbag', 'compost', 'toolbox'];

    const RESIDENTS = [
      { id: 'oezdemir', skin: '#e8b48a', hair: '#3b2a20', hairStyle: 'bun', glasses: false, name: { de: 'Frau Özdemir', en: 'Mrs Özdemir', ru: 'Фрау Оздемир', uk: 'Пані Оздемір' } },
      { id: 'kowalski', skin: '#f1c9a5', hair: '#b7b7b7', hairStyle: 'short', glasses: true, name: { de: 'Herr Kowalski', en: 'Mr Kowalski', ru: 'Пан Ковальский', uk: 'Пан Ковальський' } },
      { id: 'lina', skin: '#f6d2b5', hair: '#d9893b', hairStyle: 'pigtails', glasses: false, name: { de: 'Lina (7)', en: 'Lina (7)', ru: 'Лина (7 лет)', uk: 'Ліна (7 років)' } },
      { id: 'omar', skin: '#c68b59', hair: '#1f1a17', hairStyle: 'curly', glasses: false, name: { de: 'Omar', en: 'Omar', ru: 'Омар', uk: 'Омар' } },
      { id: 'schmidt', skin: '#f3cfae', hair: '#e6e6e6', hairStyle: 'bob', glasses: true, name: { de: 'Frau Schmidt', en: 'Mrs Schmidt', ru: 'Фрау Шмидт', uk: 'Пані Шмідт' } },
      { id: 'pavlo', skin: '#ecbf9a', hair: '#6b4a2b', hairStyle: 'short', glasses: false, name: { de: 'Pavlo', en: 'Pavlo', ru: 'Павло', uk: 'Павло' } }
    ];

    const key = (c, l) => c * 10 + l;
    const isItem = cell => !!cell && cell.c != null && !cell.k;
    const isGen = cell => !!cell && !!cell.g;
    const isLocked = cell => !!cell && !!cell.k;
    const idx = (r, c) => r * COLS + c;
    const rc = i => [Math.floor(i / COLS), i % COLS];
    const neighbours = i => { const [r, c] = rc(i); const out = []; if (r > 0) out.push(i - COLS); if (r < ROWS - 1) out.push(i + COLS); if (c > 0) out.push(i - 1); if (c < COLS - 1) out.push(i + 1); return out; };

    function sellValue(item) { return SELL[item.l] || 1; }
    function stageStars(stage) { return 6 + Math.round(stage * 9 / (STAGES - 1)); } // 6 … 15

    // Energy: {e, t} → value at `now` and the carried timestamp.
    function energyAt(en, now) {
      if (!en) return { e: ENERGY_MAX, t: now };
      if (en.e >= ENERGY_MAX) return { e: ENERGY_MAX, t: now };
      const n = Math.floor((now - en.t) / ENERGY_REGEN_MS);
      const e = Math.min(ENERGY_MAX, en.e + Math.max(0, n));
      return { e, t: e >= ENERGY_MAX ? now : en.t + Math.max(0, n) * ENERGY_REGEN_MS };
    }
    function energyNextIn(en, now) { if (!en || en.e >= ENERGY_MAX) return 0; return Math.max(0, ENERGY_REGEN_MS - ((now - en.t) % ENERGY_REGEN_MS)); }

    // Generator charges: {ch, t} with cfg {cap, regen}.
    function genAt(g, cfg, now) {
      if (!g) return { ch: cfg.cap, t: now, nextIn: 0 };
      if (g.ch >= cfg.cap) return { ch: cfg.cap, t: now, nextIn: 0 };
      const dt = Math.max(0, now - g.t), n = Math.floor(dt / cfg.regen);
      const ch = Math.min(cfg.cap, g.ch + n);
      if (ch >= cfg.cap) return { ch, t: now, nextIn: 0 };
      return { ch, t: g.t + n * cfg.regen, nextIn: cfg.regen - (dt % cfg.regen) };
    }

    function pickSpawn(cfg, rnd) {
      const total = cfg.spawns.reduce((a, s) => a + s[2], 0);
      let x = rnd() * total;
      for (const s of cfg.spawns) { x -= s[2]; if (x <= 0) return { c: s[0], l: s[1] }; }
      const s = cfg.spawns[cfg.spawns.length - 1]; return { c: s[0], l: s[1] };
    }

    // Nearest empty cell to i (BFS), or -1.
    function nearestEmpty(board, i) {
      const seen = new Set([i]); let q = [i];
      while (q.length) {
        const nq = [];
        for (const j of q) for (const n of neighbours(j)) { if (seen.has(n)) continue; seen.add(n); if (!board[n]) return n; nq.push(n); }
        q = nq;
      }
      return -1;
    }

    // Can `from` be dropped on `to` as a merge?
    function canMerge(board, from, to) {
      if (from === to) return false;
      const a = board[from], b = board[to];
      if (!isItem(a) || !isItem(b)) return false;
      if (a.b || b.b) return false;
      return a.c === b.c && a.l === b.l && a.l < LEVELS - 1;
    }

    // Connected cluster of identical, free items containing `to`, ignoring `from`.
    function cluster(board, to, from) {
      const t = board[to], k = key(t.c, t.l), out = [to], seen = new Set([to, from]);
      let q = [to];
      while (q.length) {
        const nq = [];
        for (const j of q) for (const n of neighbours(j)) {
          if (seen.has(n)) continue; seen.add(n);
          const x = board[n]; if (isItem(x) && !x.b && key(x.c, x.l) === k) { out.push(n); nq.push(n); }
        }
        q = nq;
      }
      return out;
    }

    // Perform a merge. Mutates board. Returns {big, made:[idx], removed:[idx], unlocked:[idx]} or null.
    function merge(board, from, to) {
      if (!canMerge(board, from, to)) return null;
      const a = board[from];
      const cl = cluster(board, to, from); // includes `to`
      const made = [], removed = [from];
      let big = false;
      if (cl.length >= 4) { // 4 on board + dragged = 5 → two upgraded items
        big = true;
        const use = cl.slice(0, 4);
        use.forEach(j => { if (j !== to) { board[j] = null; removed.push(j); } });
        board[to] = { c: a.c, l: a.l + 1 }; made.push(to);
        board[from] = { c: a.c, l: a.l + 1 }; made.push(from);
        removed.splice(removed.indexOf(from), 1);
      } else {
        board[to] = { c: a.c, l: a.l + 1 }; made.push(to);
        board[from] = null;
      }
      // Unlock locked cells next to the merge result(s).
      const unlocked = [];
      made.forEach(m => neighbours(m).forEach(n => { if (isLocked(board[n])) { board[n] = board[n].h || null; unlocked.push(n); } }));
      return { big, made, removed, unlocked };
    }

    // Task generation. rnd: () => [0,1). stage: current stage index.
    const PHRASES = 6;
    function makeTask(rnd, stage, seq) {
      const who = Math.floor(rnd() * RESIDENTS.length);
      const lines = stage >= 4 && rnd() < 0.5 ? 2 : 1;
      const lo = stage < 2 ? 1 : stage < 5 ? 2 : stage < 8 ? 2 : 3;
      const hi = stage < 2 ? 2 : stage < 5 ? 3 : stage < 8 ? 4 : 4;
      const needs = [];
      const usedChains = new Set();
      for (let i = 0; i < lines; i++) {
        let c = Math.floor(rnd() * CHAINS.length); if (usedChains.has(c)) c = (c + 1) % CHAINS.length; usedChains.add(c);
        const l = lo + Math.floor(rnd() * (hi - lo + 1));
        const n = l >= 3 ? 1 : (rnd() < 0.45 ? 2 : 1);
        needs.push({ c, l, n });
      }
      const reward = needs.reduce((a, x) => a + SELL[x.l] * x.n, 0) * 2 + 5 * (stage + 1);
      return { id: seq, who, needs, reward, phrase: Math.floor(rnd() * PHRASES) };
    }

    // Count available items (board free items + inventory) by key.
    function stock(board, inv) {
      const m = {};
      board.forEach(x => { if (isItem(x) && !x.b) m[key(x.c, x.l)] = (m[key(x.c, x.l)] || 0) + 1; });
      (inv || []).forEach(x => { if (x) m[key(x.c, x.l)] = (m[key(x.c, x.l)] || 0) + 1; });
      return m;
    }
    function canDeliver(task, board, inv) { const st = stock(board, inv); return task.needs.every(nd => (st[key(nd.c, nd.l)] || 0) >= nd.n); }
    // Remove needed items (inventory first). Returns {board:[idx], inv:[idx]} removed positions.
    function deliver(task, board, inv) {
      if (!canDeliver(task, board, inv)) return null;
      const outB = [], outI = [];
      task.needs.forEach(nd => {
        let left = nd.n;
        for (let i = 0; i < inv.length && left > 0; i++) if (inv[i] && inv[i].c === nd.c && inv[i].l === nd.l) { inv[i] = null; outI.push(i); left--; }
        for (let i = N - 1; i >= 0 && left > 0; i--) { const x = board[i]; if (isItem(x) && !x.b && x.c === nd.c && x.l === nd.l) { board[i] = null; outB.push(i); left--; } }
      });
      return { board: outB, inv: outI };
    }

    // Fresh board: generators at the bottom, overgrown top rows, a few starter items.
    function newBoard(rnd) {
      const b = new Array(N).fill(null);
      b[idx(8, 1)] = { g: 'seedbag' }; b[idx(8, 3)] = { g: 'compost' }; b[idx(8, 5)] = { g: 'toolbox' };
      for (let r = 0; r < 4; r++) for (let c = 0; c < COLS; c++) {
        if (r === 3 && (c === 0 || c === 6)) continue;
        const ch = Math.floor(rnd() * CHAINS.length), l = r === 0 ? 2 : (rnd() < .5 ? 1 : 0) + (r === 1 ? 1 : 0);
        b[idx(r, c)] = { k: 1, h: { c: ch, l: Math.min(3, l) } };
      }
      const starters = [[0, 0], [0, 0], [0, 0], [1, 0], [1, 0], [2, 0], [2, 0], [4, 0], [3, 0]];
      const spots = [[6, 1], [6, 3], [6, 5], [7, 0], [7, 2], [7, 4], [7, 6], [5, 2], [5, 4]];
      starters.forEach((s, i) => { b[idx(spots[i][0], spots[i][1])] = { c: s[0], l: s[1] }; });
      return b;
    }

    // Save/restore: plain JSON-able copies.
    function serialize(st) { return JSON.parse(JSON.stringify(st)); }

    return {
      COLS, ROWS, N, LEVELS, CHAINS, GENS, GEN_ORDER, RESIDENTS, STAGES, STAGE_NEED, SELL, PHRASES,
      ENERGY_MAX, ENERGY_REGEN_MS, ENERGY_AD, INV_MIN, INV_MAX, INV_SLOT_COST, SPEEDUP_COST,
      key, isItem, isGen, isLocked, idx, rc, neighbours, sellValue, stageStars,
      energyAt, energyNextIn, genAt, pickSpawn, nearestEmpty, canMerge, cluster, merge,
      makeTask, stock, canDeliver, deliver, newBoard, serialize
    };
  })();

  /* =====================================================================
     Art: item icons (viewBox 0 0 40 40), generators, residents, courtyard scene
     ===================================================================== */
  const Icon = (function () {
    const leaf = (x, y, r, rot, col) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .55}" fill="${col}" transform="rotate(${rot} ${x} ${y})"/>`;
    const plant = [
      // seeds
      () => `<circle cx="20" cy="22" r="13" fill="#f7e7c6"/><ellipse cx="15" cy="20" rx="3.2" ry="4.4" fill="#8b5a2b" transform="rotate(-20 15 20)"/><ellipse cx="24" cy="18" rx="3.2" ry="4.4" fill="#a0672f" transform="rotate(25 24 18)"/><ellipse cx="21" cy="27" rx="3.2" ry="4.4" fill="#7a4a1f" transform="rotate(5 21 27)"/>`,
      // sprout
      () => `<ellipse cx="20" cy="31" rx="10" ry="3.5" fill="#8a5a33"/><path d="M20 31V18" stroke="#4f9d3a" stroke-width="3" stroke-linecap="round"/>${leaf(14, 20, 6.5, -30, '#6cc04a')}${leaf(26, 17, 6.5, 30, '#5cb13a')}`,
      // flower
      () => `<path d="M20 34V22" stroke="#4f9d3a" stroke-width="2.6" stroke-linecap="round"/>${leaf(15, 29, 5, -35, '#6cc04a')}${[0, 72, 144, 216, 288].map(a => `<ellipse cx="20" cy="11" rx="4.6" ry="6.5" fill="#f472b6" transform="rotate(${a} 20 17)"/>`).join('')}<circle cx="20" cy="17" r="4.2" fill="#fde047"/>`,
      // bush
      () => `<ellipse cx="20" cy="33" rx="13" ry="3" fill="#000" opacity=".12"/><circle cx="13" cy="24" r="8" fill="#3f9d4a"/><circle cx="27" cy="24" r="8" fill="#3f9d4a"/><circle cx="20" cy="18" r="9.5" fill="#56b25f"/><circle cx="16" cy="22" r="1.8" fill="#e11d48"/><circle cx="24" cy="19" r="1.8" fill="#e11d48"/><circle cx="21" cy="26" r="1.8" fill="#e11d48"/>`,
      // tree
      () => `<ellipse cx="20" cy="35" rx="12" ry="2.6" fill="#000" opacity=".12"/><rect x="17.5" y="22" width="5" height="12" rx="2" fill="#8a5a33"/><circle cx="20" cy="14" r="11" fill="#3f9d4a"/><circle cx="13" cy="19" r="7" fill="#56b25f"/><circle cx="27" cy="18" r="7" fill="#56b25f"/><circle cx="20" cy="10" r="6" fill="#7cc96f"/>`
    ];
    const stone = [
      () => `<ellipse cx="20" cy="30" rx="9" ry="2.4" fill="#000" opacity=".1"/><ellipse cx="20" cy="23" rx="8" ry="6" fill="#9aa5b1"/><ellipse cx="18" cy="21" rx="3" ry="1.6" fill="#c9d1da"/>`,
      () => `<ellipse cx="20" cy="32" rx="12" ry="2.6" fill="#000" opacity=".1"/><path d="M8 29 L13 15 L24 11 L32 19 L30 29Z" fill="#8d99ae"/><path d="M13 15 L24 11 L26 18 L15 21Z" fill="#b6c0cc"/>`,
      () => `<rect x="7" y="14" width="26" height="14" rx="2.5" fill="#c0523f"/><rect x="7" y="14" width="26" height="5" rx="2.5" fill="#d9705c"/><rect x="10" y="21" width="20" height="2" fill="#a33f2f" opacity=".6"/>`,
      () => `<g fill="#c0523f"><rect x="5" y="12" width="14" height="6" rx="1"/><rect x="21" y="12" width="14" height="6" rx="1"/><rect x="5" y="26" width="14" height="6" rx="1"/><rect x="21" y="26" width="14" height="6" rx="1"/></g><g fill="#d9705c"><rect x="12" y="19" width="16" height="6" rx="1"/><rect x="5" y="19" width="5" height="6" rx="1"/><rect x="30" y="19" width="5" height="6" rx="1"/></g>`,
      () => `<rect x="6" y="18" width="28" height="5" rx="2" fill="#c98b4a"/><rect x="6" y="12" width="28" height="4.5" rx="2" fill="#dba061"/><rect x="9" y="23" width="3" height="10" rx="1" fill="#6b7280"/><rect x="28" y="23" width="3" height="10" rx="1" fill="#6b7280"/><rect x="6" y="30" width="28" height="2" rx="1" fill="#6b7280"/>`
    ];
    const wood = [
      () => `<rect x="5" y="17" width="30" height="7" rx="2" fill="#c98b4a" transform="rotate(-12 20 20)"/><path d="M9 20h22" stroke="#a86f36" stroke-width="1" transform="rotate(-12 20 20)" opacity=".7"/>`,
      () => `<g fill="#c98b4a"><rect x="6" y="24" width="28" height="6" rx="1.5"/><rect x="8" y="17" width="28" height="6" rx="1.5" fill="#dba061"/><rect x="5" y="10" width="28" height="6" rx="1.5" fill="#b87a3e"/></g>`,
      () => `<g fill="#e7cfa8" stroke="#b58a56" stroke-width="1"><path d="M7 14l3-4 3 4v18H7z"/><path d="M17 14l3-4 3 4v18h-6z"/><path d="M27 14l3-4 3 4v18h-6z"/></g><rect x="5" y="18" width="30" height="3" fill="#c98b4a"/><rect x="5" y="26" width="30" height="3" fill="#c98b4a"/>`,
      () => `<rect x="7" y="10" width="4" height="24" rx="1.5" fill="#6b7280"/><rect x="29" y="10" width="4" height="24" rx="1.5" fill="#6b7280"/><path d="M9 12 Q20 2 31 12" stroke="#c98b4a" stroke-width="3" fill="none"/><g fill="#dba061"><rect x="12" y="15" width="4" height="18" rx="1"/><rect x="18" y="13" width="4" height="20" rx="1"/><rect x="24" y="15" width="4" height="18" rx="1"/></g><rect x="12" y="22" width="16" height="2.5" fill="#b87a3e"/>`,
      () => `<path d="M8 34 L13 8 L27 8 L32 34" stroke="#6b7280" stroke-width="3" fill="none" stroke-linejoin="round"/><rect x="11" y="6" width="18" height="4" rx="2" fill="#c98b4a"/><path d="M16 10v14M24 10v14" stroke="#9ca3af" stroke-width="1.6"/><rect x="13.5" y="24" width="13" height="4" rx="1.5" fill="#e76f51"/>`
    ];
    const water = [
      () => `<path d="M10 14 L13 33 H27 L30 14Z" fill="#4ea8de"/><path d="M10 14 L13 33 H20 V14Z" fill="#3b8fc4"/><ellipse cx="20" cy="14" rx="10" ry="3" fill="#7cc4ec"/><path d="M12 13 Q20 2 28 13" stroke="#374151" stroke-width="2" fill="none"/>`,
      () => `<rect x="9" y="16" width="18" height="15" rx="4" fill="#4ea8de"/><rect x="9" y="16" width="18" height="5" rx="3" fill="#7cc4ec"/><path d="M27 22 L35 15" stroke="#3b8fc4" stroke-width="4" stroke-linecap="round"/><circle cx="35" cy="14" r="3" fill="#7cc4ec"/><path d="M12 15 Q18 8 24 15" stroke="#3b8fc4" stroke-width="2.5" fill="none"/>`,
      () => `<circle cx="20" cy="22" r="11" fill="none" stroke="#2f9e44" stroke-width="4"/><circle cx="20" cy="22" r="5.5" fill="none" stroke="#2f9e44" stroke-width="4"/><path d="M29 15 L35 9" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/><circle cx="35" cy="9" r="2.4" fill="#fbbf24"/>`,
      () => `<ellipse cx="20" cy="31" rx="14" ry="4" fill="#7cc4ec"/><ellipse cx="20" cy="30" rx="14" ry="3" fill="#4ea8de"/><rect x="18" y="14" width="4" height="16" fill="#9aa5b1"/><ellipse cx="20" cy="15" rx="8" ry="2.5" fill="#c9d1da"/><path d="M20 14 Q14 6 10 13 M20 14 Q26 6 30 13 M20 14 V6" stroke="#7cc4ec" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
      () => `<ellipse cx="20" cy="24" rx="15" ry="9" fill="#4ea8de"/><ellipse cx="20" cy="23" rx="12" ry="6.5" fill="#7cc4ec"/><ellipse cx="14" cy="23" rx="4" ry="2.4" fill="#3f9d4a"/><circle cx="14" cy="21" r="2" fill="#f472b6"/><path d="M27 17 Q29 10 31 17" stroke="#3f9d4a" stroke-width="2" fill="none"/>`
    ];
    const tools = [
      () => `<rect x="18.5" y="9" width="3" height="22" rx="1" fill="#9aa5b1" transform="rotate(20 20 20)"/><rect x="15" y="7" width="10" height="3.5" rx="1.5" fill="#c9d1da" transform="rotate(20 20 20)"/>`,
      () => `<rect x="18" y="16" width="4" height="18" rx="1.5" fill="#c98b4a" transform="rotate(-25 20 25)"/><rect x="10" y="7" width="20" height="9" rx="3" fill="#6b7280" transform="rotate(-25 20 11)"/><rect x="10" y="7" width="8" height="9" rx="3" fill="#4b5563" transform="rotate(-25 20 11)"/>`,
      () => `<path d="M8 28 L30 10 L34 14 L14 32Z" fill="#c9d1da"/><path d="M8 28 L30 10 L31 11 L10 30Z" fill="#9aa5b1"/><path d="M12 31 l1.5-1.5 M15 28.5 l1.5-1.5 M18 26 l1.5-1.5 M21 23.5 l1.5-1.5 M24 21 l1.5-1.5 M27 18.5 l1.5-1.5" stroke="#6b7280" stroke-width="1.2"/><rect x="4" y="26" width="9" height="6" rx="2.5" fill="#e76f51" transform="rotate(-40 8.5 29)"/>`,
      () => `<rect x="12" y="13" width="16" height="10" rx="3" fill="#e76f51"/><rect x="14" y="21" width="7" height="12" rx="2" fill="#c84f32"/><rect x="28" y="16" width="8" height="4" rx="1" fill="#9aa5b1"/><rect x="8" y="15" width="5" height="6" rx="1" fill="#c84f32"/><circle cx="22" cy="28" r="1.5" fill="#fbbf24"/>`,
      () => `<path d="M8 14 H30 L27 25 H12Z" fill="#4ea8de"/><path d="M8 14 H30 L29 18 H9Z" fill="#7cc4ec"/><path d="M30 14 L36 9" stroke="#374151" stroke-width="2.5" stroke-linecap="round"/><circle cx="14" cy="30" r="4" fill="#374151"/><circle cx="14" cy="30" r="1.5" fill="#9ca3af"/><path d="M20 25 L24 31" stroke="#374151" stroke-width="2.5"/>`
    ];
    const light = [
      () => `<rect x="15" y="16" width="10" height="16" rx="2" fill="#fde68a"/><rect x="13" y="30" width="14" height="4" rx="2" fill="#9aa5b1"/><path d="M20 15 V10" stroke="#6b7280" stroke-width="1.4"/><ellipse cx="20" cy="9" rx="3" ry="4.5" fill="#fbbf24"/><ellipse cx="20" cy="10" rx="1.4" ry="2.4" fill="#fff7cc"/>`,
      () => `<path d="M12 18 L28 18 L24 8 L16 8Z" fill="#f4b942"/><path d="M12 18 L28 18 L26 13 L14 13Z" fill="#fbd068"/><rect x="18.5" y="18" width="3" height="11" fill="#6b7280"/><ellipse cx="20" cy="31" rx="8" ry="2.6" fill="#4b5563"/><circle cx="20" cy="20" r="2" fill="#fff7cc"/>`,
      () => `<path d="M14 30 L12 14 H28 L26 30Z" fill="#2b3440"/><rect x="15" y="16" width="10" height="12" rx="1" fill="#fde68a"/><path d="M12 14 L20 8 L28 14Z" fill="#2b3440"/><path d="M20 8 V5" stroke="#2b3440" stroke-width="2"/><circle cx="20" cy="22" r="3" fill="#fbbf24"/><rect x="13" y="30" width="14" height="3" rx="1" fill="#2b3440"/>`,
      () => `<rect x="18.5" y="14" width="3" height="20" fill="#2b3440"/><rect x="14" y="33" width="12" height="3" rx="1.5" fill="#2b3440"/><path d="M15 14 L13 6 H27 L25 14Z" fill="#2b3440"/><rect x="15.5" y="8" width="9" height="5" fill="#fde68a"/><path d="M20 6 V3" stroke="#2b3440" stroke-width="2"/><circle cx="20" cy="10.5" r="7" fill="#fbbf24" opacity=".25"/>`,
      () => `<path d="M4 14 Q20 26 36 14" stroke="#2b3440" stroke-width="1.6" fill="none"/>${[[8, 17, '#f472b6'], [14, 20.5, '#fbbf24'], [20, 22, '#4ea8de'], [26, 20.5, '#56b25f'], [32, 17, '#f59e0b']].map(([x, y, c]) => `<rect x="${x - 1.2}" y="${y}" width="2.4" height="3" fill="#2b3440"/><ellipse cx="${x}" cy="${y + 6}" rx="3" ry="3.8" fill="${c}"/><ellipse cx="${x - 1}" cy="${y + 5}" rx="1" ry="1.4" fill="#fff" opacity=".7"/>`).join('')}`
    ];
    const SETS = [plant, stone, wood, water, tools, light];
    function item(c, l) { return `<svg viewBox="0 0 40 40" class="mg-ico">${SETS[c][Math.min(l, 4)]()}</svg>`; }

    function gen(id) {
      if (id === 'seedbag') return `<svg viewBox="0 0 40 40" class="mg-ico"><path d="M11 14 Q20 8 29 14 L31 32 Q20 36 9 32Z" fill="#d9a066"/><path d="M11 14 Q20 8 29 14 L29.5 19 Q20 23 10.5 19Z" fill="#b98046"/><path d="M14 11 Q20 6 26 11" stroke="#8a5a33" stroke-width="2" fill="none"/><ellipse cx="17" cy="26" rx="2.2" ry="3" fill="#6b4a2b" transform="rotate(-15 17 26)"/><ellipse cx="23" cy="25" rx="2.2" ry="3" fill="#6b4a2b" transform="rotate(20 23 25)"/><circle cx="20" cy="30" r="2" fill="#56b25f"/></svg>`;
      if (id === 'compost') return `<svg viewBox="0 0 40 40" class="mg-ico"><path d="M9 14 H31 L29 33 H11Z" fill="#3f6b3a"/><path d="M9 14 H31 L30.5 19 H9.5Z" fill="#56b25f"/><rect x="7" y="11" width="26" height="4" rx="2" fill="#2f5a2b"/><path d="M14 22 Q20 18 26 24" stroke="#8a5a33" stroke-width="2" fill="none"/><circle cx="17" cy="27" r="1.6" fill="#c98b4a"/><circle cx="23" cy="28" r="1.6" fill="#c98b4a"/><path d="M20 10 Q22 6 26 7 Q24 10 20 10Z" fill="#7cc96f"/></svg>`;
      return `<svg viewBox="0 0 40 40" class="mg-ico"><rect x="6" y="15" width="28" height="17" rx="3" fill="#e76f51"/><rect x="6" y="15" width="28" height="5" rx="2" fill="#c84f32"/><rect x="15" y="10" width="10" height="6" rx="2" fill="none" stroke="#374151" stroke-width="2.4"/><rect x="17" y="19" width="6" height="4" rx="1" fill="#fbbf24"/><rect x="10" y="24" width="8" height="2.6" rx="1" fill="#fff" opacity=".5"/></svg>`;
    }
    const lockCover = () => `<svg viewBox="0 0 40 40" class="mg-ico mg-weeds"><g stroke="#5a7a3a" stroke-width="2.2" fill="none" stroke-linecap="round"><path d="M8 34 Q10 22 7 14"/><path d="M14 34 Q16 20 20 12"/><path d="M20 34 Q19 24 24 16"/><path d="M26 34 Q27 22 32 15"/><path d="M32 34 Q31 26 35 20"/></g><g stroke="#7fa352" stroke-width="1.6" fill="none" stroke-linecap="round"><path d="M11 32 Q12 24 9 19"/><path d="M23 33 Q24 26 28 21"/></g><ellipse cx="20" cy="35" rx="16" ry="3" fill="#000" opacity=".1"/></svg>`;
    const bubble = () => `<svg viewBox="0 0 40 40" class="mg-bub"><circle cx="20" cy="20" r="18" fill="#9fd3ff" opacity=".35" stroke="#dff2ff" stroke-width="1.5"/><path d="M9 14 Q12 8 18 7" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".9"/></svg>`;

    function face(res, size = 40) {
      const hair = {
        bun: `<circle cx="20" cy="8" r="5" fill="${res.hair}"/><path d="M8 20 Q8 7 20 7 Q32 7 32 20 L30 16 Q20 10 10 16Z" fill="${res.hair}"/>`,
        short: `<path d="M8 19 Q9 6 20 6 Q31 6 32 19 L29 17 Q20 11 11 17Z" fill="${res.hair}"/>`,
        pigtails: `<circle cx="6" cy="22" r="5" fill="${res.hair}"/><circle cx="34" cy="22" r="5" fill="${res.hair}"/><path d="M8 20 Q8 6 20 6 Q32 6 32 20 L30 16 Q20 10 10 16Z" fill="${res.hair}"/>`,
        curly: `<circle cx="11" cy="12" r="5" fill="${res.hair}"/><circle cx="20" cy="8" r="6" fill="${res.hair}"/><circle cx="29" cy="12" r="5" fill="${res.hair}"/><path d="M8 20 Q8 10 20 9 Q32 10 32 20 L30 16 Q20 11 10 16Z" fill="${res.hair}"/>`,
        bob: `<path d="M7 26 Q6 6 20 6 Q34 6 33 26 L29 24 L29 16 Q20 11 11 16 L11 24Z" fill="${res.hair}"/>`
      }[res.hairStyle];
      return `<svg viewBox="0 0 40 40" width="${size}" height="${size}" class="mg-face"><circle cx="20" cy="20" r="19" fill="#fff"/><path d="M6 40 Q8 28 20 28 Q32 28 34 40Z" fill="#4f46e5" opacity=".85"/><circle cx="20" cy="19" r="10" fill="${res.skin}"/>${hair}<circle cx="16.5" cy="20" r="1.3" fill="#2b2b2b"/><circle cx="23.5" cy="20" r="1.3" fill="#2b2b2b"/><path d="M17 24 Q20 26.5 23 24" stroke="#a0522d" stroke-width="1.2" fill="none" stroke-linecap="round"/>${res.glasses ? `<g fill="none" stroke="#374151" stroke-width="1.2"><circle cx="16.5" cy="20" r="3.2"/><circle cx="23.5" cy="20" r="3.2"/><path d="M19.7 20h0.6"/></g>` : ''}</svg>`;
    }

    // Courtyard scene with 12 renovation stage layers. viewBox 0 0 320 110.
    function scene() {
      const g = (i, inner) => `<g class="mg-st" data-st="${i}">${inner}</g>`;
      const house = (x, w, col, win) => `<rect x="${x}" y="8" width="${w}" height="70" fill="${col}"/><rect x="${x}" y="8" width="${w}" height="6" fill="#000" opacity=".12"/>${win}`;
      const windows = (x, cols, rows, col) => { let s = ''; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) s += `<rect x="${x + 8 + c * 18}" y="${20 + r * 18}" width="10" height="12" rx="1.5" fill="${col}"/>`; return s; };
      const weeds = Array.from({ length: 14 }, (_, i) => { const x = 60 + (i * 37) % 200, y = 82 + (i * 13) % 20; return `<path d="M${x} ${y + 8} Q${x + 2} ${y} ${x - 2} ${y - 6} M${x + 4} ${y + 8} Q${x + 5} ${y + 1} ${x + 9} ${y - 4}" stroke="#6f8f3f" stroke-width="2" fill="none" stroke-linecap="round"/>`; }).join('');
      const lantern = x => `<rect x="${x - 1.2}" y="60" width="2.4" height="30" fill="#2b3440"/><rect x="${x - 4}" y="54" width="8" height="8" rx="1.5" fill="#fde68a" stroke="#2b3440" stroke-width="1.2"/><circle cx="${x}" cy="58" r="9" fill="#fbbf24" opacity=".18"/>`;
      const person = (x, y, col) => `<circle cx="${x}" cy="${y - 10}" r="3.2" fill="#e8b48a"/><rect x="${x - 3}" y="${y - 7}" width="6" height="9" rx="2" fill="${col}"/>`;
      return `<svg viewBox="0 0 320 110" class="mg-scene" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="mgSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe3ff"/><stop offset="1" stop-color="#eaf6ff"/></linearGradient>
        <linearGradient id="mgGround" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9c7a52"/><stop offset="1" stop-color="#7a5c3a"/></linearGradient>
        <linearGradient id="mgGrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd16f"/><stop offset="1" stop-color="#5fb04e"/></linearGradient></defs>
        <rect width="320" height="110" fill="url(#mgSky)"/>
        <circle cx="270" cy="22" r="10" fill="#fff4b8"/>
        ${house(0, 58, '#e9d5c0', windows(0, 2, 3, '#9ec5e8'))}${house(262, 58, '#d9c6e6', windows(262, 2, 3, '#9ec5e8'))}
        <rect x="58" y="40" width="204" height="40" fill="#cdbfae"/><rect x="58" y="40" width="204" height="3" fill="#000" opacity=".1"/>
        ${Array.from({ length: 11 }, (_, i) => `<rect x="${62 + i * 19}" y="48" width="10" height="12" rx="1.5" fill="#b8d9f0"/>`).join('')}
        <rect x="0" y="78" width="320" height="32" fill="url(#mgGround)"/>
        <g class="mg-weeds-l">${weeds}<ellipse cx="120" cy="96" rx="22" ry="5" fill="#6a5238"/><ellipse cx="215" cy="100" rx="18" ry="4" fill="#6a5238"/></g>
        ${g(0, `<rect x="0" y="78" width="320" height="32" fill="url(#mgGrass)"/>`)}
        ${g(1, `<path d="M0 104 Q160 86 320 104 L320 110 L0 110Z" fill="#e2d3bd"/><path d="M150 78 L170 78 L178 110 L142 110Z" fill="#e2d3bd"/>`)}
        ${g(2, `<ellipse cx="60" cy="92" rx="26" ry="7" fill="#8a5a33"/><ellipse cx="260" cy="92" rx="26" ry="7" fill="#8a5a33"/>${[42, 54, 66, 78, 242, 254, 266, 278].map((x, i) => `<circle cx="${x}" cy="${88 - (i % 2) * 3}" r="3" fill="${['#f472b6', '#fbbf24', '#ef4444', '#a78bfa'][i % 4]}"/><path d="M${x} ${91 - (i % 2) * 3} v4" stroke="#3f9d4a" stroke-width="1.2"/>`).join('')}`)}
        ${g(3, `<rect x="92" y="86" width="30" height="4" rx="1.5" fill="#c98b4a"/><rect x="92" y="80" width="30" height="4" rx="1.5" fill="#dba061"/><rect x="95" y="90" width="2.5" height="8" fill="#4b5563"/><rect x="116" y="90" width="2.5" height="8" fill="#4b5563"/>`)}
        ${g(4, `<path d="M196 100 L206 62 L222 62 L232 100" stroke="#6b7280" stroke-width="2.6" fill="none"/><path d="M210 63 v24 M218 63 v24" stroke="#9ca3af" stroke-width="1.2"/><rect x="208" y="87" width="12" height="3" rx="1" fill="#e76f51"/>`)}
        ${g(5, `<rect x="126" y="92" width="36" height="14" rx="3" fill="#dba061"/><rect x="129" y="94" width="30" height="10" rx="2" fill="#f3e3b5"/><circle cx="138" cy="98" r="2.5" fill="#f87171"/><rect x="146" y="95" width="6" height="6" fill="#60a5fa"/>`)}
        ${g(6, `<ellipse cx="160" cy="84" rx="18" ry="5" fill="#7cc4ec"/><ellipse cx="160" cy="83" rx="18" ry="3.6" fill="#4ea8de"/><rect x="158" y="66" width="4" height="17" fill="#9aa5b1"/><ellipse cx="160" cy="67" rx="8" ry="2.4" fill="#c9d1da"/><path d="M160 66 Q152 56 148 64 M160 66 Q168 56 172 64 M160 66 V56" stroke="#7cc4ec" stroke-width="2" fill="none" stroke-linecap="round"/>`)}
        ${g(7, `${lantern(84)}${lantern(236)}`)}
        ${g(8, `<rect x="6" y="20" width="46" height="50" rx="3" fill="#fde68a"/><circle cx="20" cy="36" r="8" fill="#f472b6"/><circle cx="36" cy="46" r="9" fill="#4ea8de"/><path d="M8 62 Q29 46 50 62" stroke="#56b25f" stroke-width="4" fill="none"/><circle cx="40" cy="28" r="4" fill="#fbbf24"/>`)}
        ${g(9, `<rect x="283" y="62" width="6" height="30" rx="2" fill="#8a5a33"/><circle cx="286" cy="50" r="18" fill="#3f9d4a"/><circle cx="274" cy="58" r="11" fill="#56b25f"/><circle cx="298" cy="56" r="11" fill="#56b25f"/><circle cx="286" cy="44" r="9" fill="#7cc96f"/>`)}
        ${g(10, `<rect x="186" y="96" width="60" height="12" rx="2" fill="#c98b4a"/><rect x="186" y="96" width="60" height="3" fill="#dba061"/><rect x="190" y="70" width="3" height="26" fill="#6b7280"/><rect x="239" y="70" width="3" height="26" fill="#6b7280"/><rect x="188" y="66" width="56" height="5" rx="2" fill="#e76f51"/>`)}
        ${g(11, `<path d="M58 44 Q160 70 262 44" stroke="#374151" stroke-width="1" fill="none"/>${Array.from({ length: 9 }, (_, i) => { const t = i / 8, x = 58 + t * 204, y = 44 + Math.sin(t * Math.PI) * 24; return `<path d="M${x - 5} ${y} L${x} ${y + 9} L${x + 5} ${y}Z" fill="${['#f472b6', '#fbbf24', '#4ea8de', '#56b25f'][i % 4]}"/>`; }).join('')}<circle cx="70" cy="60" r="6" fill="#ef4444"/><circle cx="78" cy="56" r="6" fill="#fbbf24"/><circle cx="246" cy="58" r="6" fill="#a78bfa"/><path d="M70 66 v14 M78 62 v14 M246 64 v14" stroke="#374151" stroke-width=".8"/>${person(110, 104, '#4f46e5')}${person(124, 106, '#e76f51')}${person(180, 104, '#0ea5e9')}${person(200, 106, '#16a34a')}`)}
      </svg>`;
    }

    return { item, gen, lockCover, bubble, face, scene };
  })();

  /* =====================================================================
     Strings
     ===================================================================== */
  const STR = {
    de: {
      energy: 'Energie', coins: 'Münzen', stage: 'Etappe', tasks: 'Wünsche', deliver: 'Abgeben', sell: 'Verkaufen', store: 'Ablegen', back: 'Zurück aufs Brett',
      boardFull: 'Kein Platz auf dem Brett – verschmelze oder verkaufe etwas.', noEnergy: 'Keine Energie', noEnergyText: 'Die Energie ist aufgebraucht. Sie füllt sich alle 2 Minuten um 1 auf.',
      adEnergy: 'Anzeige ansehen · +{n} Energie', wait: 'Warten', nextIn: 'Nächste in {t}', locked: 'Überwuchert – verschmelze direkt daneben, um es freizulegen.',
      merged: '{a} → {b}', bigMerge: 'Großer Merge! Zwei {b}!', maxLevel: 'Höchste Stufe – wird für Wünsche gebraucht.', sold: '+{n} Münzen', invFull: 'Lager voll',
      newSlot: 'Lagerplatz +1 · {n} Münzen', speedup: 'Sofort aufladen · {n} Münzen', notEnoughCoins: 'Nicht genug Münzen', charged: 'Aufgeladen!',
      stageDone: 'Etappe {n} fertig!', stageNames: ['Unkraut entfernt', 'Wege angelegt', 'Blumenbeete', 'Bank aufgestellt', 'Schaukel gebaut', 'Sandkasten', 'Brunnen', 'Laternen', 'Wandbild', 'Baum gepflanzt', 'Kleine Bühne', 'Hoffest!'],
      allDone: 'Der Hof ist fertig – Zeit fürs Hoffest!', progress: '{a}/{b} Wünsche bis zur nächsten Etappe', thanks: ['Danke!', 'Wunderbar!', 'Genau das!', 'Du bist ein Schatz!', 'Super, danke!', 'Toll gemacht!'],
      phrases: ['Ich brauche für den Hof:', 'Kannst du mir helfen? Ich suche:', 'Für die Nachbarschaft bräuchte ich:', 'Mein Wunsch für unseren Hof:', 'Hast du vielleicht:', 'Für die Kinder bräuchten wir:'],
      reward: 'Belohnung', have: 'vorhanden', resetTitle: 'Hof neu beginnen?', resetText: 'Brett, Wünsche und Etappen werden zurückgesetzt. Münzen bleiben.', reset: 'Neu beginnen',
      resumed: 'Willkommen zurück im Hof!', hintDrag: 'Ziehe zwei gleiche Dinge aufeinander.', tapGen: 'Tippe auf eine Kiste, um Dinge zu bekommen.',
      bubble: 'Blase geplatzt!', bubbleHint: 'Tippe auf die Blase, bevor sie wegfliegt.',
      rulesHtml: `<p><b>Hofgarten</b> – aus einem verwahrlosten Hinterhof wird ein Spielplatz mit Garten.</p><ul>
        <li><b>Verschmelzen:</b> Ziehe zwei gleiche Dinge aufeinander – daraus wird die nächste Stufe (Samen → Keimling → Blume → Busch → Baum). Fünf gleiche nebeneinander ergeben <b>zwei</b> neue.</li>
        <li><b>Kisten:</b> Samenbeutel, Kompost und Werkzeugkiste liefern neue Dinge. Jeder Tipp kostet 1 Energie und eine Ladung; Ladungen füllen sich mit der Zeit.</li>
        <li><b>Energie:</b> 100 maximal, +1 alle 2 Minuten. Mit einer Anzeige (Spende an die Spielplatz-Initiative) sofort +50.</li>
        <li><b>Wünsche:</b> Die Nachbarn links wünschen sich Dinge. Abgeben bringt Münzen und baut den Hof Etappe für Etappe aus – 12 Etappen bis zum Hoffest.</li>
        <li><b>Überwuchert:</b> Verschmelze direkt neben einer überwucherten Zelle, um sie freizulegen.</li>
        <li><b>Münzen</b> kaufen nur Komfort: Lagerplätze und Sofort-Aufladen. Kein Zufall, kein Glücksspiel.</li></ul>`
    },
    en: {
      energy: 'Energy', coins: 'Coins', stage: 'Stage', tasks: 'Wishes', deliver: 'Deliver', sell: 'Sell', store: 'Store', back: 'Back to board',
      boardFull: 'No space on the board – merge or sell something.', noEnergy: 'Out of energy', noEnergyText: 'Your energy is used up. It refills by 1 every 2 minutes.',
      adEnergy: 'Watch an ad · +{n} energy', wait: 'Wait', nextIn: 'Next in {t}', locked: 'Overgrown – merge right next to it to clear it.',
      merged: '{a} → {b}', bigMerge: 'Big merge! Two {b}!', maxLevel: 'Top level – needed for wishes.', sold: '+{n} coins', invFull: 'Storage full',
      newSlot: 'Storage slot +1 · {n} coins', speedup: 'Recharge now · {n} coins', notEnoughCoins: 'Not enough coins', charged: 'Recharged!',
      stageDone: 'Stage {n} complete!', stageNames: ['Weeds cleared', 'Paths laid', 'Flower beds', 'Bench placed', 'Swing built', 'Sandbox', 'Fountain', 'Lanterns', 'Mural', 'Tree planted', 'Little stage', 'Courtyard party!'],
      allDone: 'The courtyard is finished – time for the party!', progress: '{a}/{b} wishes to the next stage', thanks: ['Thank you!', 'Wonderful!', 'Exactly that!', 'You are a gem!', 'Great, thanks!', 'Well done!'],
      phrases: ['For the courtyard I need:', 'Can you help me? I am looking for:', 'For the neighbourhood I could use:', 'My wish for our courtyard:', 'Do you happen to have:', 'For the kids we would need:'],
      reward: 'Reward', have: 'in stock', resetTitle: 'Start the courtyard over?', resetText: 'Board, wishes and stages are reset. Coins are kept.', reset: 'Start over',
      resumed: 'Welcome back to the courtyard!', hintDrag: 'Drag two identical items onto each other.', tapGen: 'Tap a box to get new items.',
      bubble: 'Bubble popped!', bubbleHint: 'Tap the bubble before it floats away.',
      rulesHtml: `<p><b>Courtyard Garden</b> – turn a neglected backyard into a playground and garden.</p><ul>
        <li><b>Merge:</b> drag two identical items onto each other to get the next level (Seeds → Sprout → Flower → Bush → Tree). Five identical items next to each other give <b>two</b> new ones.</li>
        <li><b>Boxes:</b> seed bag, compost and toolbox produce items. Each tap costs 1 energy and one charge; charges refill over time.</li>
        <li><b>Energy:</b> 100 max, +1 every 2 minutes. An ad (a donation to the playground initiative) gives +50 at once.</li>
        <li><b>Wishes:</b> the neighbours on the left ask for items. Delivering earns coins and renovates the courtyard stage by stage – 12 stages up to the party.</li>
        <li><b>Overgrown:</b> merge right next to an overgrown cell to clear it.</li>
        <li><b>Coins</b> only buy convenience: storage slots and instant recharge. No randomness, no gambling.</li></ul>`
    },
    ru: {
      energy: 'Энергия', coins: 'Монеты', stage: 'Этап', tasks: 'Просьбы', deliver: 'Отдать', sell: 'Продать', store: 'В склад', back: 'Вернуть на поле',
      boardFull: 'На поле нет места — слейте или продайте что-нибудь.', noEnergy: 'Энергия закончилась', noEnergyText: 'Энергия израсходована. Она восполняется на 1 каждые 2 минуты.',
      adEnergy: 'Посмотреть рекламу · +{n} энергии', wait: 'Подождать', nextIn: 'Следующая через {t}', locked: 'Заросло — слейте предметы рядом, чтобы расчистить.',
      merged: '{a} → {b}', bigMerge: 'Большое слияние! Два предмета: {b}!', maxLevel: 'Высший уровень — нужен для просьб.', sold: '+{n} монет', invFull: 'Склад полон',
      newSlot: 'Место на складе +1 · {n} монет', speedup: 'Зарядить сразу · {n} монет', notEnoughCoins: 'Не хватает монет', charged: 'Заряжено!',
      stageDone: 'Этап {n} завершён!', stageNames: ['Сорняки убраны', 'Дорожки', 'Клумбы', 'Скамейка', 'Качели', 'Песочница', 'Фонтан', 'Фонари', 'Мурал', 'Дерево посажено', 'Маленькая сцена', 'Праздник двора!'],
      allDone: 'Двор готов — пора праздновать!', progress: '{a}/{b} просьб до следующего этапа', thanks: ['Спасибо!', 'Чудесно!', 'То, что нужно!', 'Ты золото!', 'Супер, спасибо!', 'Отлично!'],
      phrases: ['Для двора мне нужно:', 'Поможешь? Я ищу:', 'Для соседей пригодилось бы:', 'Моё желание для двора:', 'Нет ли у тебя:', 'Детям нужно:'],
      reward: 'Награда', have: 'в наличии', resetTitle: 'Начать двор заново?', resetText: 'Поле, просьбы и этапы сбросятся. Монеты останутся.', reset: 'Начать заново',
      resumed: 'С возвращением во двор!', hintDrag: 'Перетащите два одинаковых предмета друг на друга.', tapGen: 'Нажмите на ящик, чтобы получить предметы.',
      bubble: 'Пузырь лопнул!', bubbleHint: 'Нажмите на пузырь, пока он не улетел.',
      rulesHtml: `<p><b>Дворовый сад</b> — заброшенный двор превращается в площадку с садом.</p><ul>
        <li><b>Слияние:</b> перетащите два одинаковых предмета друг на друга — получится следующий уровень (Семена → Росток → Цветок → Куст → Дерево). Пять одинаковых рядом дают <b>два</b> новых.</li>
        <li><b>Ящики:</b> мешок семян, компост и ящик с инструментами дают предметы. Нажатие стоит 1 энергию и один заряд; заряды восполняются со временем.</li>
        <li><b>Энергия:</b> максимум 100, +1 каждые 2 минуты. Реклама (пожертвование инициативе за детскую площадку) даёт сразу +50.</li>
        <li><b>Просьбы:</b> соседи слева просят предметы. Отдавая их, вы получаете монеты и шаг за шагом обустраиваете двор — 12 этапов до праздника.</li>
        <li><b>Заросли:</b> слейте предметы рядом с заросшей клеткой, чтобы расчистить её.</li>
        <li><b>Монеты</b> покупают только удобства: места на складе и мгновенную зарядку. Никакой случайности и азарта.</li></ul>`
    },
    uk: {
      energy: 'Енергія', coins: 'Монети', stage: 'Етап', tasks: 'Прохання', deliver: 'Віддати', sell: 'Продати', store: 'На склад', back: 'Повернути на поле',
      boardFull: 'На полі немає місця — злийте або продайте щось.', noEnergy: 'Енергія закінчилася', noEnergyText: 'Енергію витрачено. Вона відновлюється на 1 кожні 2 хвилини.',
      adEnergy: 'Переглянути рекламу · +{n} енергії', wait: 'Почекати', nextIn: 'Наступна через {t}', locked: 'Заросло — злийте предмети поруч, щоб розчистити.',
      merged: '{a} → {b}', bigMerge: 'Велике злиття! Два предмети: {b}!', maxLevel: 'Найвищий рівень — потрібен для прохань.', sold: '+{n} монет', invFull: 'Склад повний',
      newSlot: 'Місце на складі +1 · {n} монет', speedup: 'Зарядити одразу · {n} монет', notEnoughCoins: 'Не вистачає монет', charged: 'Заряджено!',
      stageDone: 'Етап {n} завершено!', stageNames: ['Бурʼяни прибрано', 'Доріжки', 'Клумби', 'Лавка', 'Гойдалка', 'Пісочниця', 'Фонтан', 'Ліхтарі', 'Мурал', 'Дерево посаджено', 'Маленька сцена', 'Свято двору!'],
      allDone: 'Двір готовий — час святкувати!', progress: '{a}/{b} прохань до наступного етапу', thanks: ['Дякую!', 'Чудово!', 'Саме це!', 'Ти золото!', 'Супер, дякую!', 'Молодець!'],
      phrases: ['Для двору мені потрібно:', 'Допоможеш? Я шукаю:', 'Для сусідів знадобилося б:', 'Моє бажання для двору:', 'Чи немає в тебе:', 'Дітям потрібно:'],
      reward: 'Нагорода', have: 'є', resetTitle: 'Почати двір заново?', resetText: 'Поле, прохання та етапи скинуться. Монети залишаться.', reset: 'Почати заново',
      resumed: 'З поверненням у двір!', hintDrag: 'Перетягніть два однакові предмети один на інший.', tapGen: 'Натисніть на скриньку, щоб отримати предмети.',
      bubble: 'Бульбашка луснула!', bubbleHint: 'Натисніть на бульбашку, поки вона не полетіла.',
      rulesHtml: `<p><b>Подвірʼя-сад</b> — занедбаний двір перетворюється на майданчик із садом.</p><ul>
        <li><b>Злиття:</b> перетягніть два однакові предмети один на інший — вийде наступний рівень (Насіння → Паросток → Квітка → Кущ → Дерево). Пʼять однакових поруч дають <b>два</b> нові.</li>
        <li><b>Скриньки:</b> мішок насіння, компост і скринька з інструментами дають предмети. Натискання коштує 1 енергію та один заряд; заряди відновлюються з часом.</li>
        <li><b>Енергія:</b> максимум 100, +1 кожні 2 хвилини. Реклама (пожертва ініціативі за дитячий майданчик) дає одразу +50.</li>
        <li><b>Прохання:</b> сусіди ліворуч просять предмети. Віддаючи їх, ви отримуєте монети й крок за кроком облаштовуєте двір — 12 етапів до свята.</li>
        <li><b>Зарослі:</b> злийте предмети поруч із зарослою клітинкою, щоб розчистити її.</li>
        <li><b>Монети</b> купують лише зручності: місця на складі та миттєву зарядку. Жодної випадковості й азарту.</li></ul>`
    }
  };

  /* =====================================================================
     Mount
     ===================================================================== */
  function mount(root, ctx) {
    const s = Kit.strings(STR);
    const d = ctx.data;
    const Lg = Logic;
    const now = () => Date.now();
    let destroyed = false;
    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!destroyed) fn(); }, ms); timers.add(id); return id; };
    const rnd = Math.random;
    const nameOf = it => L(Lg.CHAINS[it.c].names[it.l]);
    const fmtT = ms => { const sec = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };

    /* ---------- state ---------- */
    let board, inv, tasks, stage, stageDone, coins, seq, energy, gens, tutorialSeen;
    function fresh() {
      board = Lg.newBoard(rnd); inv = new Array(Lg.INV_MIN).fill(null); tasks = []; stage = 0; stageDone = 0; seq = 0;
      coins = d.coins || 0; energy = { e: Lg.ENERGY_MAX, t: now() };
      gens = {}; Lg.GEN_ORDER.forEach(g => { gens[g] = { ch: Lg.GENS[g].cap, t: now() }; });
      while (tasks.length < 3) tasks.push(Lg.makeTask(rnd, stage, seq++));
      tutorialSeen = !!d.tut;
    }
    function load() {
      const sv = d.save; if (!sv || !Array.isArray(sv.board) || sv.board.length !== Lg.N) return false;
      board = sv.board; inv = sv.inv || new Array(Lg.INV_MIN).fill(null); tasks = sv.tasks || []; stage = sv.stage || 0; stageDone = sv.stageDone || 0;
      coins = sv.coins || 0; seq = sv.seq || tasks.length; energy = sv.energy || { e: Lg.ENERGY_MAX, t: now() }; gens = sv.gens || {};
      Lg.GEN_ORDER.forEach(g => { if (!gens[g]) gens[g] = { ch: Lg.GENS[g].cap, t: now() }; });
      while (tasks.length < 3) tasks.push(Lg.makeTask(rnd, stage, seq++));
      tutorialSeen = !!d.tut;
      return true;
    }
    function save() {
      d.save = Lg.serialize({ board, inv, tasks, stage, stageDone, coins, seq, energy, gens });
      d.coins = coins; d.stage = stage; d.best = Math.max(d.best || 0, stage);
      ctx.save();
    }

    /* ---------- layout ---------- */
    const K = Kit.shell(root, {
      top: true, cls: 'clear mg-area',
      stats: [
        { id: 'energy', icon: '⚡', value: '', label: s('energy') },
        { id: 'coins', icon: '🪙', value: '', label: s('coins') },
        { id: 'stage', icon: '🌼', value: '', label: s('stage') }
      ]
    });
    K.el.classList.add('mg');
    K.top.className = 'gk-top mg-top';
    K.top.innerHTML = `<div class="mg-scenewrap">${Icon.scene()}<div class="mg-scene-cap"><b class="mg-scene-title"></b><span class="mg-scene-prog"></span></div><div class="mg-scene-bar"><i></i></div></div>`;
    K.board.innerHTML = `
      <div class="mg-main">
        <div class="mg-tasks"></div>
        <div class="mg-boardwrap"><div class="mg-board" style="--cols:${Lg.COLS};--rows:${Lg.ROWS}"></div></div>
      </div>
      <div class="mg-info" hidden></div>
      <div class="mg-inv"></div>`;
    const sceneEl = K.top.querySelector('.mg-scene'), sceneTitle = K.top.querySelector('.mg-scene-title'), sceneProg = K.top.querySelector('.mg-scene-prog'), sceneBar = K.top.querySelector('.mg-scene-bar i');
    const tasksEl = K.board.querySelector('.mg-tasks'), boardEl = K.board.querySelector('.mg-board'), wrapEl = K.board.querySelector('.mg-boardwrap');
    const infoEl = K.board.querySelector('.mg-info'), invEl = K.board.querySelector('.mg-inv');
    const energyStat = K.head.querySelector('[data-stat="energy"]');
    energyStat.insertAdjacentHTML('beforeend', '<span class="mg-ebar"><i></i></span>');
    const ebar = energyStat.querySelector('.mg-ebar i');

    K.tool(`<span class="ico">📖</span>${esc(Kit.t('rules'))}`, () => Kit.rules(Kit.t('rules'), s('rulesHtml')));
    K.tool(`<span class="ico">↻</span>${esc(s('reset'))}`, () => Kit.confirm(s('resetText'), () => { fresh(); save(); renderAll(); K.msg(s('tapGen')); }));

    /* ---------- cells ---------- */
    const cells = [];
    for (let i = 0; i < Lg.N; i++) { const c = document.createElement('div'); c.className = 'mg-cell'; c.dataset.i = i; boardEl.appendChild(c); cells.push(c); }
    const rendered = new Array(Lg.N).fill(undefined);
    function cellHtml(x) {
      if (!x) return '';
      if (x.g) return `<div class="mg-gen" data-g="${x.g}"><svg class="mg-ring" viewBox="0 0 44 44"><circle cx="22" cy="22" r="20" class="mg-ring-bg"/><circle cx="22" cy="22" r="20" class="mg-ring-fg"/></svg>${Icon.gen(x.g)}<span class="mg-gen-n"></span></div>`;
      if (x.k) return `<div class="mg-lock">${Icon.lockCover()}</div>`;
      return `<div class="mg-item${x.b ? ' mg-inbubble' : ''}${x.l === Lg.LEVELS - 1 ? ' mg-max' : ''}" data-c="${x.c}" data-l="${x.l}">${Icon.item(x.c, x.l)}${x.b ? Icon.bubble() : ''}<i class="mg-lvl">${'•'.repeat(x.l + 1)}</i></div>`;
    }
    function renderCell(i, force) {
      const x = board[i], k = x ? JSON.stringify(x) : '';
      if (!force && rendered[i] === k) return;
      rendered[i] = k; cells[i].innerHTML = cellHtml(x);
      cells[i].classList.toggle('mg-has', !!x);
    }
    function renderBoard() { for (let i = 0; i < Lg.N; i++) renderCell(i); renderGens(); }
    function renderGens() {
      const t = now();
      Lg.GEN_ORDER.forEach(g => {
        const i = board.findIndex(x => x && x.g === g); if (i < 0) return;
        const el = cells[i].querySelector('.mg-gen'); if (!el) return;
        const st = Lg.genAt(gens[g], Lg.GENS[g], t);
        if (st.ch !== gens[g].ch || st.t !== gens[g].t) gens[g] = { ch: st.ch, t: st.t };
        const frac = st.ch / Lg.GENS[g].cap;
        const fg = el.querySelector('.mg-ring-fg'); const C = 2 * Math.PI * 20;
        fg.style.strokeDasharray = `${C * frac} ${C}`;
        el.querySelector('.mg-gen-n').textContent = st.ch;
        el.classList.toggle('mg-empty', st.ch === 0);
        el.dataset.next = st.nextIn ? fmtT(st.nextIn) : '';
      });
    }
    function renderStats() {
      const t = now(); const en = Lg.energyAt(energy, t); energy = en;
      K.stat('energy', en.e); ebar.style.width = (en.e / Lg.ENERGY_MAX * 100) + '%';
      K.stat('coins', coins); K.stat('stage', `${Math.min(stage, Lg.STAGES)}/${Lg.STAGES}`);
    }
    function renderScene() {
      sceneEl.querySelectorAll('.mg-st').forEach(g => g.classList.toggle('on', +g.dataset.st < stage));
      sceneEl.querySelector('.mg-weeds-l').classList.toggle('off', stage > 0);
      const names = s('stageNames');
      if (stage >= Lg.STAGES) { sceneTitle.textContent = names[Lg.STAGES - 1]; sceneProg.textContent = s('allDone'); sceneBar.style.width = '100%'; }
      else { sceneTitle.textContent = `${stage + 1}. ${names[stage]}`; sceneProg.textContent = s('progress', { a: stageDone, b: Lg.STAGE_NEED[stage] }); sceneBar.style.width = (stageDone / Lg.STAGE_NEED[stage] * 100) + '%'; }
    }
    function miniIcons(task) {
      const st = Lg.stock(board, inv);
      return task.needs.map(nd => { const have = Math.min(nd.n, st[Lg.key(nd.c, nd.l)] || 0); return `<span class="mg-need${have >= nd.n ? ' ok' : ''}">${Icon.item(nd.c, nd.l)}<b>${have}/${nd.n}</b></span>`; }).join('');
    }
    function renderTasks() {
      tasksEl.innerHTML = tasks.slice(0, 3).map((tk, i) => {
        const res = Lg.RESIDENTS[tk.who], ok = Lg.canDeliver(tk, board, inv);
        return `<button class="mg-task${ok ? ' mg-ready' : ''}" data-t="${i}" title="${esc(L(res.name))}">${Icon.face(res, 36)}<span class="mg-needs">${miniIcons(tk)}</span>${ok ? `<span class="mg-go">✓</span>` : ''}</button>`;
      }).join('');
    }
    function renderInv() {
      invEl.innerHTML = inv.map((x, i) => `<button class="mg-slot${x ? ' mg-has' : ''}" data-s="${i}">${x ? Icon.item(x.c, x.l) : ''}</button>`).join('')
        + (inv.length < Lg.INV_MAX ? `<button class="mg-slot mg-buy" data-buy="1" title="${esc(s('newSlot', { n: Lg.INV_SLOT_COST }))}">+<small>${Lg.INV_SLOT_COST}</small></button>` : '');
    }
    function renderAll() { for (let i = 0; i < Lg.N; i++) renderCell(i, true); renderGens(); renderStats(); renderScene(); renderTasks(); renderInv(); hideInfo(); }

    /* ---------- info strip (selected item) ---------- */
    let selected = -1, selectedInv = -1;
    function hideInfo() { infoEl.hidden = true; infoEl.innerHTML = ''; if (selected >= 0) cells[selected].classList.remove('mg-sel'); selected = -1; invEl.querySelectorAll('.mg-sel').forEach(x => x.classList.remove('mg-sel')); selectedInv = -1; }
    function showInfo(it, fromInv) {
      const wanted = tasks.some(tk => tk.needs.some(nd => nd.c === it.c && nd.l === it.l));
      infoEl.hidden = false;
      infoEl.innerHTML = `<span class="mg-info-ico">${Icon.item(it.c, it.l)}</span><span class="mg-info-txt"><b>${esc(nameOf(it))}</b><small>${esc(L(Lg.CHAINS[it.c].names[0]))} · ${it.l + 1}/${Lg.LEVELS}${it.l === Lg.LEVELS - 1 ? ' · ' + esc(s('maxLevel')) : ''}${wanted ? ' · ⭐' : ''}</small></span>
        ${fromInv ? `<button class="mg-ib" data-a="back">↩ ${esc(s('back'))}</button>` : `<button class="mg-ib" data-a="store">📦 ${esc(s('store'))}</button>`}
        <button class="mg-ib mg-sell" data-a="sell">🪙 ${Lg.sellValue(it)}</button>`;
    }
    infoEl.addEventListener('click', e => {
      const b = e.target.closest('.mg-ib'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'sell') {
        const it = selectedInv >= 0 ? inv[selectedInv] : board[selected]; if (!it) return;
        if (selectedInv >= 0) inv[selectedInv] = null; else board[selected] = null;
        coins += Lg.sellValue(it); ctx.sound('coin'); FX.floatAt(b, s('sold', { n: Lg.sellValue(it) }), 'gold');
        hideInfo(); save(); renderBoard(); renderInv(); renderStats(); renderTasks();
      } else if (a === 'store') {
        const free = inv.indexOf(null); if (free < 0) { K.msg(s('invFull'), 'bad'); FX.shake(invEl); return; }
        const it = board[selected]; if (!it) return;
        inv[free] = { c: it.c, l: it.l }; board[selected] = null; ctx.sound('place');
        hideInfo(); save(); renderBoard(); renderInv(); renderTasks();
      } else if (a === 'back') {
        const it = inv[selectedInv]; if (!it) return;
        const to = Lg.nearestEmpty(board, Lg.idx(5, 3)); if (to < 0) { K.msg(s('boardFull'), 'bad'); FX.shake(boardEl); return; }
        board[to] = { c: it.c, l: it.l }; inv[selectedInv] = null; ctx.sound('place');
        hideInfo(); save(); renderBoard(); renderInv(); renderTasks(); cells[to].querySelector('.mg-item').classList.add('mg-born');
      }
    });
    invEl.addEventListener('click', e => {
      const b = e.target.closest('.mg-slot'); if (!b) return;
      if (b.dataset.buy) {
        if (coins < Lg.INV_SLOT_COST) { K.msg(s('notEnoughCoins'), 'bad'); FX.shake(b); ctx.sound('bad'); return; }
        coins -= Lg.INV_SLOT_COST; inv.push(null); ctx.sound('buy'); save(); renderInv(); renderStats(); return;
      }
      const i = +b.dataset.s; const it = inv[i];
      if (!it) { hideInfo(); return; }
      hideInfo(); selectedInv = i; b.classList.add('mg-sel'); showInfo(it, true); ctx.sound('tap');
    });

    /* ---------- energy ---------- */
    function spendEnergy() {
      const en = Lg.energyAt(energy, now());
      if (en.e <= 0) { energy = en; offerEnergy(); return false; }
      energy = { e: en.e - 1, t: en.e >= Lg.ENERGY_MAX ? now() : en.t };
      return true;
    }
    function offerEnergy() {
      ctx.sound('bad');
      const m = UI.modal({
        title: s('noEnergy'),
        html: `<p>${esc(s('noEnergyText'))}</p><p class="small muted mg-next">${esc(s('nextIn', { t: fmtT(Lg.energyNextIn(energy, now())) }))}</p>`,
        actions: [
          { label: s('wait'), cls: 'btn-ghost' },
          { label: `▶ ${s('adEnergy', { n: Lg.ENERGY_AD })}`, cls: 'btn-ad', async onClick() { const ok = await ctx.ad(); if (ok && !destroyed) { energy = { e: Math.min(Lg.ENERGY_MAX, Lg.energyAt(energy, now()).e + Lg.ENERGY_AD), t: now() }; save(); renderStats(); FX.burstAt(energyStat, { type: 'sparks', count: 14 }); ctx.sound('zap'); } } }
        ]
      });
      m.actions.classList.add('stack');
    }

    /* ---------- generators ---------- */
    function spawn(i) {
      const g = board[i].g, cfg = Lg.GENS[g];
      const st = Lg.genAt(gens[g], cfg, now());
      if (st.ch <= 0) {
        ctx.sound('bad'); FX.shake(cells[i]);
        offerSpeedup(g, i); return false;
      }
      const to = Lg.nearestEmpty(board, i);
      if (to < 0) { K.msg(s('boardFull'), 'bad'); FX.shake(boardEl); ctx.sound('bad'); return false; }
      if (!spendEnergy()) return false;
      gens[g] = { ch: st.ch - 1, t: st.ch >= cfg.cap ? now() : st.t };
      const it = Lg.pickSpawn(cfg, rnd);
      if (rnd() < 0.08) it.b = now() + 30000; // a bubble: tap to pop within 30 s
      board[to] = it;
      ctx.sound('pop');
      flyItem(i, to, it, () => { renderCell(to); const el = cells[to].querySelector('.mg-item'); if (el) el.classList.add('mg-born'); renderTasks(); });
      cells[i].querySelector('.mg-gen').classList.remove('mg-tapped'); void cells[i].offsetWidth; cells[i].querySelector('.mg-gen').classList.add('mg-tapped');
      renderGens(); renderStats(); save();
      if (!tutorialSeen) { K.msg(s('hintDrag'), 'accent'); }
      return true;
    }
    function offerSpeedup(g, i) {
      const st = Lg.genAt(gens[g], Lg.GENS[g], now());
      UI.modal({
        html: `<div class="mg-spd">${Icon.gen(g)}<p>${esc(s('nextIn', { t: fmtT(st.nextIn) }))}</p></div>`,
        actions: [{ label: Kit.t('close'), cls: 'btn-ghost' }, { label: `⚡ ${s('speedup', { n: Lg.SPEEDUP_COST })}`, cls: coins >= Lg.SPEEDUP_COST ? 'btn-primary' : 'btn-outline', onClick() {
          if (coins < Lg.SPEEDUP_COST) { K.msg(s('notEnoughCoins'), 'bad'); ctx.sound('bad'); return; }
          coins -= Lg.SPEEDUP_COST; gens[g] = { ch: Lg.GENS[g].cap, t: now() }; ctx.sound('zap'); K.msg(s('charged'), 'good'); FX.burstAt(cells[i], { type: 'sparks', count: 12 }); save(); renderGens(); renderStats();
        } }]
      });
    }

    // Fly a small copy of an item from cell a to cell b, then call done.
    function flyItem(a, b, it, done) {
      const ra = cells[a].getBoundingClientRect(), rb = cells[b].getBoundingClientRect(), rw = wrapEl.getBoundingClientRect();
      const ghost = document.createElement('div'); ghost.className = 'mg-ghost mg-fly'; ghost.innerHTML = Icon.item(it.c, it.l);
      ghost.style.width = ra.width + 'px'; ghost.style.height = ra.height + 'px';
      ghost.style.left = (ra.left - rw.left) + 'px'; ghost.style.top = (ra.top - rw.top) + 'px';
      wrapEl.appendChild(ghost);
      const anim = ghost.animate([
        { transform: 'translate(0,0) scale(.6)', opacity: .7 },
        { transform: `translate(${(rb.left - ra.left) * .5}px, ${(rb.top - ra.top) * .5 - 26}px) scale(1.15)`, opacity: 1, offset: .55 },
        { transform: `translate(${rb.left - ra.left}px, ${rb.top - ra.top}px) scale(1)`, opacity: 1 }
      ], { duration: 320, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'forwards' });
      anim.onfinish = () => { ghost.remove(); if (!destroyed) done(); };
    }

    /* ---------- merging ---------- */
    function doMerge(from, to) {
      const a = board[from];
      const r = Lg.merge(board, from, to); if (!r) return false;
      const made = board[to];
      tutorialSeen = true; d.tut = 1;
      // Pop + sparkle
      r.removed.forEach(i => renderCell(i));
      r.made.forEach(i => { renderCell(i); const el = cells[i].querySelector('.mg-item'); if (el) el.classList.add('mg-pop'); FX.burstAt(cells[i], { type: 'sparks', count: r.big ? 16 : 9, spread: 60, lift: 30, gravity: 40 }); });
      ctx.sound(r.big ? 'cascade' : 'match');
      if (made.l === Lg.LEVELS - 1) { later(() => ctx.sound('bell'), 120); FX.floatAt(cells[to], '★', 'gold big'); }
      if (r.big) { K.msg(s('bigMerge', { b: nameOf(made) }), 'good'); FX.floatAt(cells[to], '×2!', 'gold big'); }
      else K.msg(s('merged', { a: nameOf(a), b: nameOf(made) }), 'good');
      if (r.unlocked.length) {
        r.unlocked.forEach(i => { renderCell(i); const el = cells[i].querySelector('.mg-item'); if (el) el.classList.add('mg-reveal'); FX.burstAt(cells[i], { type: 'leaves', count: 8, spread: 50 }); });
        later(() => ctx.sound('leaf'), 160);
      }
      // Level-up burst when a brand-new top-level item appears
      if (made.l >= 3) { const lvl = document.createElement('div'); lvl.className = 'mg-levelup'; lvl.textContent = `${nameOf(made)}!`; wrapEl.appendChild(lvl); later(() => lvl.remove(), 1100); }
      save(); renderTasks();
      return true;
    }

    /* ---------- pointer: tap, drag, magnet snap ---------- */
    let drag = null; // {from, ghost, dx, dy, over, moved, startX, startY}
    const cellAt = (x, y) => {
      const r = boardEl.getBoundingClientRect(); if (x < r.left || y < r.top || x >= r.right || y >= r.bottom) return -1;
      const c = Math.floor((x - r.left) / (r.width / Lg.COLS)), rr = Math.floor((y - r.top) / (r.height / Lg.ROWS));
      return Lg.idx(rr, c);
    };
    function onDown(e) {
      if (e.button != null && e.button !== 0) return;
      const cell = e.target.closest('.mg-cell'); if (!cell) return;
      const i = +cell.dataset.i, x = board[i];
      if (!x) { hideInfo(); return; }
      if (x.g || x.k || x.b) { drag = { from: i, tapOnly: true, startX: e.clientX, startY: e.clientY }; return; }
      drag = { from: i, startX: e.clientX, startY: e.clientY, moved: false, over: -1, pid: e.pointerId };
      try { boardEl.setPointerCapture(e.pointerId); } catch (err) { }
    }
    function startGhost(e) {
      const i = drag.from, x = board[i], r = cells[i].getBoundingClientRect(), rw = wrapEl.getBoundingClientRect();
      const ghost = document.createElement('div'); ghost.className = 'mg-ghost'; ghost.innerHTML = Icon.item(x.c, x.l);
      ghost.style.width = r.width + 'px'; ghost.style.height = r.height + 'px';
      wrapEl.appendChild(ghost);
      drag.ghost = ghost; drag.w = r.width; drag.h = r.height; drag.rw = rw;
      drag.dx = e.clientX - (r.left + r.width / 2); drag.dy = e.clientY - (r.top + r.height / 2);
      cells[i].classList.add('mg-lifted'); hideInfo();
      ctx.sound('tap');
    }
    function onMove(e) {
      if (!drag || drag.tapOnly) return;
      if (!drag.moved) { if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 6) return; drag.moved = true; startGhost(e); }
      const over = cellAt(e.clientX, e.clientY);
      let cx = e.clientX - drag.dx, cy = e.clientY - drag.dy;
      const valid = over >= 0 && over !== drag.from && (Lg.canMerge(board, drag.from, over) || !board[over]);
      const hot = over >= 0 && Lg.canMerge(board, drag.from, over);
      if (hot) { const r = cells[over].getBoundingClientRect(); cx += (r.left + r.width / 2 - cx) * .4; cy += (r.top + r.height / 2 - cy) * .4; } // magnet
      drag.ghost.style.transform = `translate(${cx - drag.rw.left - drag.w / 2}px, ${cy - drag.rw.top - drag.h / 2}px) scale(1.14) rotate(${hot ? 0 : -4}deg)`;
      if (over !== drag.over) {
        if (drag.over >= 0) cells[drag.over].classList.remove('mg-hot', 'mg-ok');
        drag.over = over;
        if (over >= 0 && valid) { cells[over].classList.add(hot ? 'mg-hot' : 'mg-ok'); if (hot) ctx.sound('tick'); }
      }
    }
    function onUp(e) {
      if (!drag) return;
      const dg = drag; drag = null;
      if (dg.tapOnly) { if (Math.hypot(e.clientX - dg.startX, e.clientY - dg.startY) < 12) tapCell(dg.from); return; }
      try { boardEl.releasePointerCapture(dg.pid); } catch (err) { }
      if (!dg.moved) { tapCell(dg.from); return; }
      cells[dg.from].classList.remove('mg-lifted');
      if (dg.over >= 0) cells[dg.over].classList.remove('mg-hot', 'mg-ok');
      const to = cellAt(e.clientX, e.clientY);
      const settle = (targetIdx, cb) => {
        const r = cells[targetIdx].getBoundingClientRect();
        dg.ghost.style.transition = 'transform .13s cubic-bezier(.2,.9,.3,1.2)';
        dg.ghost.style.transform = `translate(${r.left - dg.rw.left}px, ${r.top - dg.rw.top}px) scale(1)`;
        later(() => { dg.ghost.remove(); cb && cb(); }, 130);
      };
      if (to >= 0 && to !== dg.from && Lg.canMerge(board, dg.from, to)) { settle(to, () => doMerge(dg.from, to)); return; }
      if (to >= 0 && to !== dg.from && !board[to]) {
        board[to] = board[dg.from]; board[dg.from] = null; ctx.sound('place');
        settle(to, () => { renderCell(dg.from); renderCell(to); save(); });
        return;
      }
      // invalid: snap back
      ctx.sound('drop'); settle(dg.from, () => renderCell(dg.from, true));
    }
    function tapCell(i) {
      const x = board[i]; if (!x) { hideInfo(); return; }
      if (x.g) { hideInfo(); spawn(i); return; }
      if (x.k) { K.msg(s('locked'), 'accent'); FX.shake(cells[i]); ctx.sound('tap'); return; }
      if (x.b) { delete x.b; renderCell(i); ctx.sound('pop'); FX.burstAt(cells[i], { type: 'sparks', count: 10, spread: 50 }); K.msg(s('bubble'), 'good'); save(); renderTasks(); return; }
      if (selected === i) { hideInfo(); return; }
      hideInfo(); selected = i; cells[i].classList.add('mg-sel'); showInfo(x, false); ctx.sound('tap');
    }
    boardEl.addEventListener('pointerdown', onDown);
    boardEl.addEventListener('pointermove', onMove);
    boardEl.addEventListener('pointerup', onUp);
    boardEl.addEventListener('pointercancel', () => { if (drag && drag.ghost) { drag.ghost.remove(); cells[drag.from].classList.remove('mg-lifted'); if (drag.over >= 0) cells[drag.over].classList.remove('mg-hot', 'mg-ok'); } drag = null; });
    boardEl.addEventListener('contextmenu', e => e.preventDefault());

    /* ---------- tasks ---------- */
    tasksEl.addEventListener('click', e => {
      const b = e.target.closest('.mg-task'); if (!b) return;
      openTask(+b.dataset.t);
    });
    function openTask(ti) {
      const tk = tasks[ti]; if (!tk) return;
      const res = Lg.RESIDENTS[tk.who], ok = Lg.canDeliver(tk, board, inv), st = Lg.stock(board, inv);
      ctx.sound('tap');
      const m = UI.modal({
        html: `<div class="mg-tdlg"><div class="mg-tdlg-head">${Icon.face(res, 56)}<div><b>${esc(L(res.name))}</b><p>${esc(s('phrases')[tk.phrase])}</p></div></div>
          <div class="mg-tdlg-needs">${tk.needs.map(nd => { const have = st[Lg.key(nd.c, nd.l)] || 0; return `<div class="mg-tdlg-need${have >= nd.n ? ' ok' : ''}">${Icon.item(nd.c, nd.l)}<span><b>${nd.n}× ${esc(L(Lg.CHAINS[nd.c].names[nd.l]))}</b><small>${esc(s('have'))}: ${Math.min(have, nd.n)}/${nd.n}</small></span>${have >= nd.n ? '<i>✓</i>' : ''}</div>`; }).join('')}</div>
          <div class="mg-tdlg-reward">${esc(s('reward'))}: <b>🪙 ${tk.reward}</b></div></div>`,
        actions: [{ label: Kit.t('close'), cls: 'btn-ghost' }, { label: `✓ ${s('deliver')}`, cls: ok ? 'btn-primary' : 'btn-outline', onClick() { if (!ok) { ctx.sound('bad'); return false; } deliverTask(ti); } }]
      });
      if (!ok) m.actions.lastElementChild.disabled = true;
    }
    function deliverTask(ti) {
      const tk = tasks[ti]; if (!tk) return false;
      const r = Lg.deliver(tk, board, inv); if (!r) return false;
      const res = Lg.RESIDENTS[tk.who];
      coins += tk.reward; stageDone++;
      r.board.forEach(i => { FX.burstAt(cells[i], { type: 'sparks', count: 6, spread: 40 }); renderCell(i); });
      ctx.sound('coin');
      const card = tasksEl.children[ti];
      if (card) { FX.floatAt(card, `+${tk.reward} 🪙`, 'gold'); speech(card, s('thanks')[tk.phrase % s('thanks').length]); }
      tasks.splice(ti, 1);
      // Stage completion
      let completed = false;
      if (stage < Lg.STAGES && stageDone >= Lg.STAGE_NEED[stage]) { stage++; stageDone = 0; completed = true; }
      while (tasks.length < 3) tasks.push(Lg.makeTask(rnd, Math.min(stage, Lg.STAGES - 1), seq++));
      save(); renderInv(); renderStats();
      later(() => { renderTasks(); renderScene(); }, completed ? 300 : 500);
      if (completed) later(() => stageComplete(stage - 1), 700);
      return true;
    }
    function speech(anchor, text) {
      const b = document.createElement('div'); b.className = 'mg-speech'; b.textContent = text;
      const r = anchor.getBoundingClientRect(), rw = K.board.getBoundingClientRect();
      b.style.left = (r.right - rw.left + 4) + 'px'; b.style.top = (r.top - rw.top + 6) + 'px';
      K.board.appendChild(b); later(() => b.remove(), 1600);
    }
    function stageComplete(i) {
      const names = s('stageNames');
      const layer = sceneEl.querySelector(`.mg-st[data-st="${i}"]`);
      if (layer) { layer.classList.add('on', 'mg-build'); FX.burstAt(K.top, { type: 'confetti', count: 26, spread: 160, gravity: 120, lift: 90 }); }
      renderScene(); ctx.sound('fanfare');
      const stars = Lg.stageStars(i);
      if (i + 1 >= 6) ctx.badge('merge_stage6');
      if (i + 1 >= Lg.STAGES) ctx.badge('merge_stage12');
      const finished = i + 1 >= Lg.STAGES;
      later(() => {
        if (destroyed) return;
        Kit.result(ctx, {
          result: 'win', title: finished ? names[Lg.STAGES - 1] : s('stageDone', { n: i + 1 }),
          lines: [names[i], finished ? s('allDone') : s('progress', { a: 0, b: Lg.STAGE_NEED[Math.min(stage, Lg.STAGES - 1)] })],
          stars, againLabel: finished ? s('reset') : Kit.t('next'),
          onAgain() { if (finished) { fresh(); save(); renderAll(); } }
        });
      }, 900);
    }

    /* ---------- ticking ---------- */
    let iv = null;
    function tick() {
      if (destroyed) return;
      renderGens(); renderStats();
      // bubbles float away
      const t = now(); let changed = false;
      board.forEach((x, i) => { if (x && x.b && x.b < t) { board[i] = null; changed = true; renderCell(i); FX.burstAt(cells[i], { type: 'sparks', count: 6 }); } });
      if (changed) { save(); renderTasks(); }
      const nx = document.querySelector('.mg-next'); if (nx) nx.textContent = s('nextIn', { t: fmtT(Lg.energyNextIn(energy, t)) });
    }
    function startTick() { if (!iv) iv = setInterval(tick, 1000); }
    function stopTick() { if (iv) { clearInterval(iv); iv = null; } }
    const onVis = () => { if (document.hidden) stopTick(); else { tick(); startTick(); } };
    document.addEventListener('visibilitychange', onVis);

    /* ---------- start ---------- */
    if (load()) { renderAll(); K.msg(s('resumed')); } else { fresh(); save(); renderAll(); K.msg(s('tapGen'), 'accent'); }
    startTick();

    root.__game = {
      logic: Lg,
      state: () => ({ board: Lg.serialize(board), inv: Lg.serialize(inv), tasks: Lg.serialize(tasks), stage, stageDone, coins, energy: Lg.energyAt(energy, now()).e, gens: Lg.serialize(gens) }),
      merge: (from, to) => doMerge(from, to),
      spawn: g => { const i = board.findIndex(x => x && x.g === g); return i >= 0 ? spawn(i) : false; },
      deliver: ti => deliverTask(ti),
      set: (i, it) => { board[i] = it; renderCell(i, true); save(); renderTasks(); },
      win() { if (stage >= Lg.STAGES) return; stage++; stageDone = 0; save(); renderStats(); stageComplete(stage - 1); },
      complete() { while (stage < Lg.STAGES) { stage++; } stageDone = 0; save(); renderStats(); stageComplete(Lg.STAGES - 1); },
      give(kind, n = 100) { if (kind === 'coins') coins += n; else if (kind === 'energy') energy = { e: Math.min(Lg.ENERGY_MAX, Lg.energyAt(energy, now()).e + n), t: now() }; save(); renderStats(); renderInv(); },
      reset() { fresh(); save(); renderAll(); }
    };

    return {
      destroy() {
        destroyed = true; stopTick();
        document.removeEventListener('visibilitychange', onVis);
        timers.forEach(id => clearTimeout(id)); timers.clear();
        delete root.__game;
      }
    };
  }

  /* =====================================================================
     Card art
     ===================================================================== */
  function thumb() {
    return `<defs><linearGradient id="mgT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a7e3a1"/><stop offset="1" stop-color="#4fa36b"/></linearGradient></defs>
      <rect width="160" height="80" fill="url(#mgT)"/>
      <ellipse cx="80" cy="76" rx="90" ry="14" fill="#3f8f57"/>
      <g transform="translate(22 18) scale(1.1)">${Icon.item(0, 2).replace(/<\/?svg[^>]*>/g, '')}</g>
      <g transform="translate(62 12) scale(1.3)">${Icon.item(0, 4).replace(/<\/?svg[^>]*>/g, '')}</g>
      <g transform="translate(112 20) scale(1.1)">${Icon.item(2, 4).replace(/<\/?svg[^>]*>/g, '')}</g>
      <circle cx="140" cy="16" r="9" fill="#fff4b8"/>`;
  }
  function art() {
    const it = (c, l, x, y, sc) => `<g transform="translate(${x} ${y}) scale(${sc})">${Icon.item(c, l).replace(/<\/?svg[^>]*>/g, '')}</g>`;
    return `<svg viewBox="0 0 320 170" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="mgA1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe3ff"/><stop offset="1" stop-color="#f3fbff"/></linearGradient>
      <linearGradient id="mgA2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9ad97d"/><stop offset="1" stop-color="#4fa36b"/></linearGradient>
      <filter id="mgSh" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="4" stdDeviation="3" flood-color="#1b3a2a" flood-opacity=".25"/></filter></defs>
      <rect width="320" height="170" fill="url(#mgA1)"/>
      <circle cx="268" cy="34" r="16" fill="#fff4b8"/>
      <rect x="0" y="20" width="70" height="90" fill="#e9d5c0"/><rect x="250" y="20" width="70" height="90" fill="#d9c6e6"/>
      ${[0, 1].map(r => [0, 1].map(c => `<rect x="${12 + c * 28}" y="${34 + r * 30}" width="14" height="18" rx="2" fill="#9ec5e8"/><rect x="${262 + c * 28}" y="${34 + r * 30}" width="14" height="18" rx="2" fill="#9ec5e8"/>`).join('')).join('')}
      <rect x="70" y="50" width="180" height="60" fill="#cdbfae"/>
      ${Array.from({ length: 8 }, (_, i) => `<rect x="${80 + i * 22}" y="62" width="12" height="16" rx="2" fill="#b8d9f0"/>`).join('')}
      <rect x="0" y="108" width="320" height="62" fill="url(#mgA2)"/>
      <path d="M0 150 Q160 126 320 150 L320 170 L0 170Z" fill="#e2d3bd"/>
      <ellipse cx="60" cy="130" rx="34" ry="9" fill="#8a5a33"/>
      ${[34, 48, 62, 76, 88].map((x, i) => `<circle cx="${x}" cy="${124 - (i % 2) * 4}" r="4" fill="${['#f472b6', '#fbbf24', '#ef4444', '#a78bfa', '#f472b6'][i]}"/>`).join('')}
      <g filter="url(#mgSh)">${it(2, 4, 190, 92, 1.5)}${it(1, 4, 108, 102, 1.3)}${it(0, 4, 240, 86, 1.6)}${it(3, 3, 150, 112, 1.2)}</g>
      <g class="mg-art-tiles" filter="url(#mgSh)">
        <rect x="18" y="24" width="40" height="40" rx="10" fill="#fff"/>${it(0, 1, 18, 24, 1)}
        <rect x="64" y="14" width="40" height="40" rx="10" fill="#fff"/>${it(0, 1, 64, 14, 1)}
        <path d="M60 44 L66 36" stroke="#4f46e5" stroke-width="3" stroke-linecap="round"/>
        <rect x="116" y="8" width="44" height="44" rx="11" fill="#fff" stroke="#fbbf24" stroke-width="3"/>${it(0, 2, 118, 10, 1.1)}
        <text x="150" y="20" font-size="14" fill="#f59e0b" font-weight="700">✦</text>
      </g>
      <text x="16" y="160" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#1b3a2a" opacity=".85">Hofgarten</text>
    </svg>`;
  }

  Games.register({
    id: 'merge', icon: '🌼', partner: 'p5', tier: 'top', cat: 'casual', isNew: true,
    name: { de: 'Hofgarten', en: 'Courtyard Garden', ru: 'Дворовый сад', uk: 'Подвірʼя-сад' },
    tagline: { de: 'Verschmelze Dinge und baue den Hinterhof zum Spielplatz aus.', en: 'Merge items and turn the backyard into a playground.', ru: 'Сливай предметы и превращай двор в площадку.', uk: 'Зливай предмети й перетворюй двір на майданчик.' },
    kicker: { de: 'Merge & Bauen', en: 'Merge & build', ru: 'Слияние и стройка', uk: 'Злиття та будова' },
    badges: [
      { id: 'merge_stage6', icon: '🪑', name: { de: 'Halber Hof', en: 'Half the courtyard', ru: 'Половина двора', uk: 'Половина двору' } },
      { id: 'merge_stage12', icon: '🎉', name: { de: 'Hoffest gefeiert', en: 'Courtyard party', ru: 'Праздник двора', uk: 'Свято двору' } }
    ],
    thumb, art, mount,
    logic: Logic
  });
})();
