// Kit: shared chrome for the logic games — header stats, board, toolbar, segmented
// difficulty picker, timer, hint/undo-for-ad helper and the win/lose result sheet.
// Every game builds on this so the whole catalogue looks and behaves the same.
(function () {
  const esc = s => UI.escapeHtml(s);

  // Local strings shared by all games.
  const S = {
    de: {
      win: 'Gewonnen!', lose: 'Verloren', draw: 'Remis', again: 'Neues Spiel', home: 'Zur Übersicht', next: 'Weiter',
      double: 'Sterne verdoppeln', time: 'Zeit', moves: 'Züge',
      score: 'Punkte', best: 'Rekord', level: 'Stufe', hint: 'Tipp', undo: 'Zurück', newGame: 'Neu', noHints: 'Keine Tipps mehr – Tipp gegen Anzeige?',
      hintAd: 'Tipp gegen Anzeige', undoAd: 'Zug zurück gegen Anzeige', rules: 'Regeln', close: 'Schließen', earned: 'verdient',
      easy: 'Leicht', medium: 'Mittel', hard: 'Schwer', expert: 'Experte', confirmNew: 'Laufendes Spiel abbrechen?', replay: 'Nochmal', yes: 'Ja', no: 'Nein'
    },
    ru: {
      win: 'Победа!', lose: 'Поражение', draw: 'Ничья', again: 'Новая игра', home: 'К списку игр', next: 'Дальше',
      double: 'Удвоить звёзды', time: 'Время', moves: 'Ходы',
      score: 'Очки', best: 'Рекорд', level: 'Уровень', hint: 'Подсказка', undo: 'Отмена', newGame: 'Заново', noHints: 'Подсказки закончились — подсказка за рекламу?',
      hintAd: 'Подсказка за рекламу', undoAd: 'Отмена хода за рекламу', rules: 'Правила', close: 'Закрыть', earned: 'получено',
      easy: 'Лёгкий', medium: 'Средний', hard: 'Сложный', expert: 'Эксперт', confirmNew: 'Прервать текущую игру?', replay: 'Ещё раз', yes: 'Да', no: 'Нет'
    },
    en: {
      win: 'You won!', lose: 'You lost', draw: 'Draw', again: 'New game', home: 'Back to games', next: 'Next',
      double: 'Double the stars', time: 'Time', moves: 'Moves',
      score: 'Score', best: 'Best', level: 'Level', hint: 'Hint', undo: 'Undo', newGame: 'New', noHints: 'No hints left – hint for an ad?',
      hintAd: 'Hint for an ad', undoAd: 'Undo for an ad', rules: 'Rules', close: 'Close', earned: 'earned',
      easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert', confirmNew: 'Abandon the current game?', replay: 'Play again', yes: 'Yes', no: 'No'
    },
    uk: {
      win: 'Перемога!', lose: 'Поразка', draw: 'Нічия', again: 'Нова гра', home: 'До списку ігор', next: 'Далі',
      double: 'Подвоїти зірки', time: 'Час', moves: 'Ходи',
      score: 'Очки', best: 'Рекорд', level: 'Рівень', hint: 'Підказка', undo: 'Скасувати', newGame: 'Заново', noHints: 'Підказки закінчилися — підказка за рекламу?',
      hintAd: 'Підказка за рекламу', undoAd: 'Скасування ходу за рекламу', rules: 'Правила', close: 'Закрити', earned: 'отримано',
      easy: 'Легкий', medium: 'Середній', hard: 'Складний', expert: 'Експерт', confirmNew: 'Перервати поточну гру?', replay: 'Ще раз', yes: 'Так', no: 'Ні'
    }
  };
  const chain = () => (window.LANG_FALLBACK && LANG_FALLBACK[LANG]) || [LANG, 'de'];
  const k = key => { for (const l of chain()) if (S[l] && S[l][key] != null) return S[l][key]; return key; };

  // Per-game string table helper: Kit.strings({de:{...}, ru:{...}}) → s(key, vars)
  function strings(dict) {
    return (key, vars) => {
      let v = null;
      for (const l of chain()) if (dict[l] && dict[l][key] != null) { v = dict[l][key]; break; }
      if (v == null) v = (dict.de || {})[key];
      if (v == null) v = k(key);
      if (vars) for (const n in vars) v = v.replace(new RegExp('\\{' + n + '\\}', 'g'), vars[n]);
      return v;
    };
  }

  // Build the standard layout inside the game root.
  // opts.stats: [{id, icon, value}] ; opts.cls: extra class on the board.
  function shell(root, opts = {}) {
    root.innerHTML = '';
    const el = document.createElement('div'); el.className = 'gk' + (opts.theme ? ' gk-' + opts.theme : '');
    el.innerHTML = `
      ${opts.top ? `<div class="gk-top"></div>` : ''}
      <div class="gk-head">${(opts.stats || []).map(s => `<span class="gk-stat" data-stat="${s.id}"><i>${s.icon || ''}</i><b>${s.value != null ? esc(String(s.value)) : ''}</b>${s.label ? `<small>${esc(s.label)}</small>` : ''}</span>`).join('')}</div>
      <div class="gk-board ${opts.cls || ''}"></div>
      <div class="gk-msg" aria-live="polite"></div>
      <div class="gk-tools"></div>`;
    root.appendChild(el);
    const api = {
      el,
      top: el.querySelector('.gk-top'),
      head: el.querySelector('.gk-head'),
      board: el.querySelector('.gk-board'),
      msgEl: el.querySelector('.gk-msg'),
      tools: el.querySelector('.gk-tools'),
      stat(id, v) { const b = el.querySelector(`[data-stat="${id}"] b`); if (b && b.textContent !== String(v)) { b.textContent = v; bump(b.parentElement); } },
      msg(text, cls) { api.msgEl.className = 'gk-msg' + (cls ? ' ' + cls : ''); api.msgEl.textContent = text || ''; },
      tool(label, onClick, cls, title) {
        const b = document.createElement('button'); b.className = 'gk-btn ' + (cls || ''); b.innerHTML = label; if (title) b.title = title;
        b.addEventListener('click', e => { UI.sound('click'); onClick(e, b); });
        api.tools.appendChild(b); return b;
      }
    };
    return api;
  }

  function bump(node) { if (!node) return; node.classList.remove('gk-bump'); void node.offsetWidth; node.classList.add('gk-bump'); }

  // Segmented control. items: [{id, label}] ; returns {el, set(id)}
  function segmented(items, value, onChange) {
    const el = document.createElement('div'); el.className = 'gk-seg';
    el.innerHTML = items.map(it => `<button data-id="${it.id}" class="${it.id === value ? 'on' : ''}">${esc(it.label)}</button>`).join('');
    el.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      if (b.classList.contains('on')) return;
      UI.sound('toggle');
      el.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      onChange(b.dataset.id);
    }));
    return { el, set(id) { el.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.id === id)); } };
  }

  // Stopwatch: calls onTick(secondsText) once per second while running.
  function timer(onTick) {
    let t0 = 0, acc = 0, iv = null;
    const secs = () => Math.floor((acc + (iv ? Date.now() - t0 : 0)) / 1000);
    const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    return {
      start() { if (iv) return; t0 = Date.now(); iv = setInterval(() => onTick && onTick(fmt(secs())), 1000); onTick && onTick(fmt(secs())); },
      stop() { if (!iv) return; acc += Date.now() - t0; clearInterval(iv); iv = null; },
      reset(ms = 0) { this.stop(); acc = ms; onTick && onTick(fmt(secs())); },
      get seconds() { return secs(); }, get ms() { return acc + (iv ? Date.now() - t0 : 0); }, fmt, text() { return fmt(secs()); }, get running() { return !!iv; }
    };
  }

  // Spend a stored hint, otherwise offer a rewarded ad. Resolves true if the player may use the help.
  async function useHelp(ctx, kind = 'hint') {
    if (kind === 'hint' && State.data.hints > 0) { State.data.hints--; State.save(); UI.sound('hint'); return true; }
    const ok = await ctx.ad();
    if (ok) UI.sound('hint');
    return ok;
  }

  // Result sheet. o: {result:'win'|'lose'|'draw', title, lines:[str], stars, onAgain, againLabel, onNext, nextLabel}
  // Plurals: Kit.plural(n, forms). forms = {one, few, many, other} or {de:{…}, en:{…}, ru:{…}, uk:{…}}.
  // A form may contain {n}; otherwise "n word" is returned. Uses Intl.PluralRules for the current language.
  function plural(n, forms) {
    let f = forms || {};
    if (f.de || f.en || f.ru || f.uk) { for (const l of chain()) if (f[l]) { f = f[l]; break; } if (f.de && typeof f.de === 'object') f = f.de; }
    let cat = 'other'; try { cat = new Intl.PluralRules(window.LOCALE ? LOCALE() : 'de-DE').select(n); } catch (e) { }
    const w = f[cat] != null ? f[cat] : (f.other != null ? f.other : (f.many != null ? f.many : f.one || ''));
    const num = typeof n === 'number' ? n.toLocaleString(window.LOCALE ? LOCALE() : 'de-DE') : n;
    return w.indexOf('{n}') >= 0 ? w.replace('{n}', num) : `${num} ${w}`;
  }
  const PL = {
    stars: { de: { one: 'Stern', other: 'Sterne' }, en: { one: 'star', other: 'stars' }, ru: { one: 'звезда', few: 'звезды', many: 'звёзд', other: 'звезды' }, uk: { one: 'зірка', few: 'зірки', many: 'зірок', other: 'зірки' } },
    games: { de: { one: 'Spiel', other: 'Spiele' }, en: { one: 'game', other: 'games' }, ru: { one: 'игра', few: 'игры', many: 'игр', other: 'игры' }, uk: { one: 'гра', few: 'гри', many: 'ігор', other: 'гри' } },
    moves: { de: { one: 'Zug', other: 'Züge' }, en: { one: 'move', other: 'moves' }, ru: { one: 'ход', few: 'хода', many: 'ходов', other: 'хода' }, uk: { one: 'хід', few: 'ходи', many: 'ходів', other: 'ходу' } },
    points: { de: { one: 'Punkt', other: 'Punkte' }, en: { one: 'point', other: 'points' }, ru: { one: 'очко', few: 'очка', many: 'очков', other: 'очка' }, uk: { one: 'очко', few: 'очки', many: 'очок', other: 'очка' } }
  };

  const RS = strings({
    de: { thanks: 'Danke fürs Spielen! GoodPlay gibt 50 % seiner Netto-Einnahmen an Projekte wie {partner}.', thanksAny: 'Danke fürs Spielen! GoodPlay gibt 50 % seiner Netto-Einnahmen an gemeinnützige Projekte.', reward: 'Belohnung', ofGoal: '{p} % des Ziels' },
    en: { thanks: 'Thanks for playing! GoodPlay gives 50 % of its net revenue to projects like {partner}.', thanksAny: 'Thanks for playing! GoodPlay gives 50 % of its net revenue to nonprofit projects.', reward: 'Reward', ofGoal: '{p} % of the goal' },
    ru: { thanks: 'Спасибо за игру! GoodPlay передаёт 50 % чистого дохода таким проектам, как {partner}.', thanksAny: 'Спасибо за игру! GoodPlay передаёт 50 % чистого дохода некоммерческим проектам.', reward: 'Награда', ofGoal: '{p} % цели' },
    uk: { thanks: 'Дякуємо за гру! GoodPlay передає 50 % чистого доходу таким проєктам, як {partner}.', thanksAny: 'Дякуємо за гру! GoodPlay передає 50 % чистого доходу неприбутковим проєктам.', reward: 'Нагорода', ofGoal: '{p} % мети' }
  });
  function partnerLabel(p) {
    if (!p || !p.name) return '';
    const fict = /\(Beispiel\)/.test(p.name);
    return p.name.replace(' (Beispiel)', '') + (fict ? ` (${window.t ? t('demo_ex') : 'Beispiel'})` : '');
  }
  const STAR_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="gkwS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".45" stop-color="#fbbf24"/><stop offset="1" stop-color="#d97706"/></linearGradient></defs><path d="M24 3.5l6.2 12.6 13.9 2-10 9.8 2.4 13.8L24 35.2l-12.5 6.5 2.4-13.8-10-9.8 13.9-2z" fill="url(#gkwS)" stroke="#b45309" stroke-width="2" stroke-linejoin="round"/><path d="M17 14.5c3-1.6 6.5-2 9.4-1.4" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7" fill="none"/></svg>';
  const BADGE = {
    win: '<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="gkwT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fde68a"/><stop offset=".6" stop-color="#f59e0b"/><stop offset="1" stop-color="#b45309"/></linearGradient></defs><path d="M18 8h28v14a14 14 0 0 1-28 0z" fill="url(#gkwT)"/><path d="M18 12H9a9 9 0 0 0 9 11M46 12h9a9 9 0 0 1-9 11" fill="none" stroke="#f59e0b" stroke-width="4"/><rect x="28" y="35" width="8" height="10" fill="#d97706"/><rect x="18" y="45" width="28" height="9" rx="3" fill="url(#gkwT)"/><path d="M24 13c0 6 2 10 5 12" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6" fill="none"/></svg>',
    draw: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="24" fill="#818cf8"/><path d="M20 34h24M20 26h24" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>',
    lose: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="24" fill="#64748b"/><path d="M22 34a12 12 0 1 0 4-9" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M19 20l7 5-8 4z" fill="#fff"/></svg>'
  };

  // Result scene (themed, animated). o: {result:'win'|'lose'|'draw', title, lines:[str], stars, rating (0..3, optional),
  //   onAgain, againLabel, onNext, nextLabel, delay (ms, optional), quiet, doubled}. Same API as v0.8.
  function result(ctx, o) {
    if (o.delay && !o._delayed) { setTimeout(() => result(ctx, Object.assign({}, o, { _delayed: true })), o.delay); return { close() { } }; }
    const res = o.result || 'win';
    const stars = o.stars || 0;
    const rating = Math.max(0, Math.min(3, o.rating != null ? o.rating : (res === 'win' ? 3 : res === 'draw' ? 1 : 0)));
    const shown = o.doubled ? stars * 2 : stars;
    if (!o.quiet) {
      if (res === 'win') { UI.sound(rating >= 3 ? 'win_big' : 'win'); setTimeout(() => FX.confetti(), 250); }
      else if (res === 'lose') UI.sound('lose'); else UI.sound('ok');
      if (stars) ctx.stars(stars, true);
    }
    // One win screen: big primary "Weiter", the optional ad reward below it (visually secondary), a small "Nochmal".
    const actions = [];
    const adBtn = (stars > 0 && !o.doubled) ? { label: `▶ ${k('double')} (+${stars} ⭐)`, cls: 'gkw-btn gkw-ad', async onClick(api) {
      api.close(); const ok = await ctx.ad(); if (ok) ctx.stars(stars);
      result(ctx, Object.assign({}, o, { quiet: true, doubled: ok, delay: 0 }));
    } } : null;
    if (res === 'win') {
      actions.push({ label: o.nextLabel || k('next'), cls: 'gkw-btn gkw-primary', onClick: () => (o.onNext ? o.onNext() : o.onAgain && o.onAgain()) });
      if (adBtn) actions.push(adBtn);
      if (o.onNext && o.onAgain) actions.push({ label: k('replay'), cls: 'gkw-btn gkw-ghost', onClick: () => o.onAgain() });
    } else {
      actions.push({ label: o.againLabel || k('again'), cls: 'gkw-btn gkw-primary', onClick: () => o.onAgain && o.onAgain() });
      if (o.onNext) actions.push({ label: o.nextLabel || k('next'), cls: 'gkw-btn gkw-secondary', onClick: () => o.onNext() });
      if (adBtn) actions.push(adBtn);
    }
    actions.push({ label: k('home'), cls: 'gkw-btn gkw-ghost', onClick: () => Hub.show('home') });
    const pl = partnerLabel(ctx.partner);
    const m = UI.modal({
      dismissible: false, cls: 'gkw-modal',
      html: `<div class="gkw gkw-${res}${o.quiet ? ' gkw-quiet' : ''}">
        <div class="gkw-rays" aria-hidden="true"></div>
        <div class="gkw-badge">${BADGE[res] || BADGE.win}</div>
        <h3 class="gkw-title">${esc(o.title || k(res))}</h3>
        <div class="gkw-stars">${[1, 2, 3].map(i => `<span class="gkw-star${i <= rating ? ' on' : ''}" data-i="${i}">${STAR_SVG}</span>`).join('')}</div>
        ${(o.lines || []).length ? `<div class="gkw-lines">${o.lines.map(l => `<span>${esc(l)}</span>`).join('')}</div>` : ''}
        ${stars ? `<div class="gkw-reward"><small>${esc(RS('reward'))}</small><b>+<span class="gkw-count">${o.quiet ? shown : 0}</span></b><i>★</i></div>` : ''}
        <p class="gkw-partner">💚 ${esc(pl ? RS('thanks', { partner: pl }) : RS('thanksAny'))}</p>
        ${ctx.partner && ctx.partner.goal ? (() => { const pct = Math.min(100, Math.round(ctx.partner.raised / ctx.partner.goal * 100)); return `<div class="gkw-meter"><div class="gkw-meter-top"><span>${ctx.partner.icon || '💚'} ${esc(pl)}</span><b>${esc(RS('ofGoal', { p: pct }))}</b></div><span class="gkw-bar"><i style="width:${pct}%"></i></span></div>`; })() : ''}
      </div>`,
      actions
    });
    m.actions.classList.add('gkw-actions');
    // Choreography: stars pop one by one (with rising chimes), then the reward counts up.
    const box = m.box, starEls = box.querySelectorAll('.gkw-star.on');
    const t0 = o.quiet ? 0 : 420, step = o.quiet ? 0 : 340;
    starEls.forEach((el, n) => setTimeout(() => {
      el.classList.add('pop');
      if (!o.quiet) { UI.sound('star', { i: n + 1 }); try { const r = el.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, { type: 'sparks', count: 10, spread: 70, gravity: 10, lift: 10 }); } catch (e) { } }
    }, t0 + n * step));
    const cnt = box.querySelector('.gkw-count');
    if (cnt && !o.quiet) setTimeout(() => {
      FX.countUp(cnt, 0, shown, v => String(Math.round(v)), 700);
      UI.sound(shown >= 20 ? 'coins' : 'coin');
    }, t0 + starEls.length * step + 120);
    if (cnt && o.quiet && o.doubled) { UI.sound('coins'); FX.countUp(cnt, stars, shown, v => String(Math.round(v)), 700); }
    return m;
  }

  // Rules dialog.
  function rules(title, html) { UI.modal({ title, html: `<div class="gk-rules">${html}</div>`, actions: [{ label: k('close'), cls: 'btn-primary' }] }); }

  function confirm(text, onYes) {
    UI.modal({ html: `<p style="font-size:16px;margin:6px 0 2px">${esc(text)}</p>`, actions: [{ label: k('no'), cls: 'btn-ghost' }, { label: k('yes'), cls: 'btn-primary', onClick: onYes }] });
  }

  // Seeded RNG (mulberry32) and day seed for "puzzle of the day".
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function daySeed(extra = 0) { const d = new Date(); return (d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()) * 7 + extra; }
  function shuffle(a, r = Math.random) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // Load a script once (e.g. vendor/phaser.min.js for the action games). Resolves when ready.
  const loaded = {};
  function loadScript(src) {
    if (!loaded[src]) loaded[src] = new Promise((res, rej) => { const el = document.createElement('script'); el.src = src; el.onload = () => res(); el.onerror = () => { delete loaded[src]; rej(new Error('load ' + src)); }; document.head.appendChild(el); });
    return loaded[src];
  }

  // Load several scripts one after another (order matters: PIXI before pixi-filters, GSAP before PixiPlugin).
  // Cached: the same list resolves from the same promise; a failed list can be retried.
  const loadedLists = {};
  function loadScripts(urls) {
    urls = [].concat(urls || []);
    const key = urls.join('|');
    if (!loadedLists[key]) loadedLists[key] = urls.reduce((p, u) => p.then(() => loadScript(u)), Promise.resolve())
      .catch(e => { delete loadedLists[key]; throw e; });
    return loadedLists[key];
  }

  // The v0.9 professional stack (PRO_BRIEF.md). Resolves to {PIXI, gsap, filters}.
  const PRO_LIBS = [
    'https://cdn.jsdelivr.net/npm/pixi.js@8.6.6/dist/pixi.min.js',
    'https://cdn.jsdelivr.net/npm/pixi-filters@6.0.5/dist/pixi-filters.js',
    'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js',
    'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/PixiPlugin.min.js'
  ];
  let proPromise = null;
  function pro() {
    if (!proPromise) proPromise = loadScripts(PRO_LIBS).then(() => {
      const PIXI = window.PIXI, gsap = window.gsap;
      if (!PIXI || !gsap) throw new Error('pro stack missing');
      const PP = window.PixiPlugin;
      if (PP) { try { if (PP.registerPIXI) PP.registerPIXI(PIXI); gsap.registerPlugin(PP); } catch (e) { } }
      const filters = PIXI.filters || window.PIXI_FILTERS || window.pixiFilters || {};
      return { PIXI, gsap, filters };
    }).catch(e => { proPromise = null; throw e; });
    return proPromise;
  }

  const LS = {
    de: { loading: 'Wird geladen …', failT: 'Verbindung hakt', failP: 'Das Spiel konnte nicht geladen werden. Prüfe deine Internetverbindung und versuche es noch einmal.', retry: 'Nochmal versuchen' },
    en: { loading: 'Loading …', failT: 'Connection hiccup', failP: 'The game could not be loaded. Check your internet connection and try again.', retry: 'Try again' },
    ru: { loading: 'Загрузка …', failT: 'Проблема со связью', failP: 'Не удалось загрузить игру. Проверь подключение к интернету и попробуй ещё раз.', retry: 'Попробовать снова' },
    uk: { loading: 'Завантаження …', failT: 'Проблема зі з’єднанням', failP: 'Не вдалося завантажити гру. Перевір підключення до інтернету та спробуй ще раз.', retry: 'Спробувати ще раз' }
  };
  const ls = strings(LS);
  const LOGO = '<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="kl-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34d399"/><stop offset=".55" stop-color="#2e7d5b"/><stop offset="1" stop-color="#4f46e5"/></linearGradient></defs><rect x="2" y="2" width="44" height="44" rx="14" fill="url(#kl-g)"/><path d="M24 35s-10-6.2-10-13a5.6 5.6 0 0 1 10-3.4A5.6 5.6 0 0 1 34 22c0 6.8-10 13-10 13z" fill="#fff"/></svg>';

  // Branded loading shimmer over root. Returns {done()} — fades out and removes itself.
  function loader(root, label) {
    const el = document.createElement('div'); el.className = 'kit-loader';
    el.innerHTML = `<div class="kit-loader-card"><span class="kit-loader-logo">${LOGO}</span><b>GoodPlay</b><span class="kit-loader-bar"><i></i></span><small>${esc(label || ls('loading'))}</small></div>`;
    if (root && getComputedStyle(root).position === 'static') root.style.position = 'relative';
    (root || document.body).appendChild(el);
    let gone = false;
    return { el, done() { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => el.remove(), 380); } };
  }

  // Friendly retry card (CDN down, offline …). retry() is called after the card is removed.
  function fail(root, retry, msg) {
    const el = document.createElement('div'); el.className = 'kit-fail';
    el.innerHTML = `<div class="kit-fail-card"><span class="kit-fail-ico">${LOGO}</span><h3>${esc(ls('failT'))}</h3><p>${esc(msg || ls('failP'))}</p><button class="btn btn-primary kit-fail-btn">↻ ${esc(ls('retry'))}</button></div>`;
    if (root && getComputedStyle(root).position === 'static') root.style.position = 'relative';
    (root || document.body).appendChild(el);
    if (window.Snd) Snd.sfx('ui_error');
    el.querySelector('button').addEventListener('click', () => { UI.sound('ui_tap'); el.remove(); if (retry) retry(); });
    return el;
  }

  window.Kit = { loadScript, loadScripts, pro, loader, fail, plural, PL, partnerLabel, strings, shell, segmented, timer, useHelp, result, rules, confirm, bump, rng, daySeed, shuffle, t: k, PRO_LIBS };
})();
