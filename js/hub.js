// Hub v0.9: full-screen app shell — desktop sidebar + wide main area, phone top bar + bottom tabs,
// home with hero and card grids, impact wall, shop, profile and the full-viewport game view.
(function () {
  const $ = sel => document.querySelector(sel);
  const esc = s => UI.escapeHtml(s);
  let screen = 'home';
  let current = null; // mounted game {game, handle}
  let ticker = null, countUpDone = false;
  const DESKTOP = () => window.matchMedia('(min-width: 900px)').matches;

  const SHOP = [
    { id: 'stars', icon: '⭐', bg: 'linear-gradient(135deg,#fde68a,#f59e0b)', price: 199, name: 'item_stars', desc: 'item_stars_d', repeat: true },
    { id: 'adfree', icon: '🚫', bg: 'linear-gradient(135deg,#bae6fd,#0284c7)', price: 499, name: 'item_adfree', desc: 'item_adfree_d', repeat: false },
    { id: 'badge', icon: '🎖️', bg: 'linear-gradient(135deg,#fbcfe8,#e11d48)', price: 299, name: 'item_badge', desc: 'item_badge_d', repeat: false },
    { id: 'hints', icon: '💡', bg: 'linear-gradient(135deg,#ddd6fe,#4f46e5)', price: 99, name: 'item_hints', desc: 'item_hints_d', repeat: true }
  ];

  /* ---------- icons (inline SVG, currentColor) ---------- */
  const I = {
    home: '<svg viewBox="0 0 24 24"><path d="M7 8h10a5 5 0 0 1 4.9 6l-.7 3.4a2.4 2.4 0 0 1-4.1 1.1L15 16H9l-2.1 2.5a2.4 2.4 0 0 1-4.1-1.1L2.1 14A5 5 0 0 1 7 8z" fill="currentColor" opacity=".18"/><path d="M7 8h10a5 5 0 0 1 4.9 6l-.7 3.4a2.4 2.4 0 0 1-4.1 1.1L15 16H9l-2.1 2.5a2.4 2.4 0 0 1-4.1-1.1L2.1 14A5 5 0 0 1 7 8zM7.5 10.5v3M6 12h3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="11.2" r="1.1" fill="currentColor"/><circle cx="18" cy="13.2" r="1.1" fill="currentColor"/></svg>',
    impact: '<svg viewBox="0 0 24 24"><path d="M12 20.5S3.5 15.4 3.5 9.3A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.5 2.7c0 6.1-8.5 11.2-8.5 11.2z" fill="currentColor" opacity=".18"/><path d="M12 20.5S3.5 15.4 3.5 9.3A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.5 2.7c0 6.1-8.5 11.2-8.5 11.2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    shop: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6L5 8z" fill="currentColor" opacity=".18"/><path d="M5 8h14l-1 12H6L5 8zM9 10V7a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>',
    profile: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="4" fill="currentColor" opacity=".18"/><circle cx="12" cy="8.5" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    music: '<svg viewBox="0 0 24 24"><path d="M9 17V6l10-2v11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="6.5" cy="17.5" r="2.5" fill="currentColor"/><circle cx="16.5" cy="15.5" r="2.5" fill="currentColor"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M9 17V6l10-2v11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" opacity=".45"/><circle cx="6.5" cy="17.5" r="2.5" fill="currentColor" opacity=".45"/><path d="M4 4l16 16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    full: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z" fill="currentColor"/></svg>'
  };
  const ROTATE = {
    t: { de: 'Bitte dreh dein Handy', en: 'Please rotate your phone', ru: 'Пожалуйста, поверни телефон', uk: 'Будь ласка, поверни телефон' },
    s: { de: 'Dieses Spiel wird im Hochformat gespielt.', en: 'This game is played in portrait mode.', ru: 'В эту игру играют в вертикальном положении.', uk: 'У цю гру грають у вертикальному положенні.' }
  };
  const DEMO_NOTE = { de: 'Demo – Beträge und Partner sind fiktiv', en: 'Demo – amounts and partners are fictional', ru: 'Демо — суммы и партнёры вымышлены', uk: 'Демо — суми та партнери вигадані' };
  const NAV = [['home', 'tab_home'], ['impact', 'tab_impact'], ['shop', 'tab_shop'], ['profile', 'tab_profile']];
  const ACCENTS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6', '#f97316', '#14b8a6'];

  // Card art: a game may bring its own thumbnail (inner SVG for a 160×80 viewBox).
  function thumbOf(g) {
    if (g.thumb) { try { return `<svg viewBox="0 0 160 80" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style="display:block">${g.thumb()}</svg>`; } catch (e) { } }
    return Art.thumb(g.id);
  }
  function artOf(g) { if (g.art) { try { return g.art(); } catch (e) { } } return thumbOf(g); }
  const partnerName = id => State.PARTNERS[id].name; // fictional partners keep their "(Beispiel)" marker
  // Achievements: the supporter badge plus whatever every game declares.
  function allBadges() {
    const list = [{ id: 'supporter', icon: '🎖️', name: { de: t('badge_supporter'), ru: t('badge_supporter') } }];
    Games.list.forEach(g => (g.badges || []).forEach(b => list.push(b)));
    return list;
  }
  function badgeName(id) { const b = allBadges().find(x => x.id === id); return b ? L(b.name) : t('badge_' + id); }
  const PROJECT_GAME = 'blocks';

  /* ---------- game cards ---------- */
  function card(g, i, variant) {
    const p = State.PARTNERS[g.partner] || { icon: '💚' };
    const big = variant !== 'compact';
    const pills = (g.kicker && big ? `<span class="pill amber">${esc(L(g.kicker))}</span>` : '') + (g.isNew ? `<span class="pill new">${t('feature_new')}</span>` : '');
    return `<button class="gcard gcard--${variant}" data-game="${g.id}" style="--accent:${ACCENTS[i % ACCENTS.length]}">
      <span class="gcard-scene">${big ? artOf(g) : thumbOf(g)}${pills ? `<span class="gcard-pills">${pills}</span>` : ''}<span class="gcard-play" aria-hidden="true">${I.play}</span></span>
      <span class="gcard-shine" aria-hidden="true"></span>
      <span class="gcard-body">
        <b class="gcard-title">${esc(L(g.name))}</b>
        <small class="gcard-tag">${esc(L(g.tagline))}</small>
        <span class="gcard-foot"><span class="gcard-partner">${p.icon} ${esc(partnerName(g.partner))}</span>${big ? `<span class="gcard-cta">${t('play')}</span>` : ''}</span>
      </span>
    </button>`;
  }

  function starsPill(id) { return `<span class="pill stars-pill" ${id === false ? '' : 'id="stars-pill"'}><span class="star-ico">★</span><b>${State.data.stars}</b></span>`; }
  function langToggle() {
    return `<span class="lang-toggle">${LANGS.map(l => `<button data-lang="${l}" class="${LANG === l ? 'active' : ''}">${l === 'uk' ? 'UA' : l.toUpperCase()}</button>`).join('')}</span>`;
  }
  function bindLang(root) {
    root.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
      if (b.classList.contains('active')) return;
      UI.sound('ui_toggle'); setLang(b.dataset.lang);
      if (screen === 'game') { renderSidebar(); if (current) renderGameBar(current.game); } else show(screen);
    }));
  }
  function musicBtn(cls) { const on = State.data.music; return `<button class="icon-btn ${cls || ''} js-music" title="${t(on ? 'music_on' : 'music_off')}" aria-label="${t('music')}">${on ? I.music : I.mute}</button>`; }
  function bindMusic(root) {
    root.querySelectorAll('.js-music').forEach(b => b.addEventListener('click', () => {
      const d = State.data; Snd.setMusic(!d.music); UI.sound('ui_toggle');
      document.querySelectorAll('.js-music').forEach(x => { x.innerHTML = d.music ? I.music : I.mute; x.title = t(d.music ? 'music_on' : 'music_off'); });
      FX.bump(b); UI.toast(t(d.music ? 'music_on' : 'music_off'));
      if (screen === 'profile') renderProfile();
    }));
  }

  /* ---------- shell ---------- */
  function setAppHeight() {
    document.documentElement.style.setProperty('--app-h', window.innerHeight + 'px');
    fitGame();
  }
  // Explicit pixel height for the game root (window minus the top bar), so games never rely on page scroll.
  function fitGame() {
    const root = document.getElementById('game-root'); if (!root || screen !== 'game') return;
    const bar = $('#topbar'); const h = Math.max(240, window.innerHeight - (bar ? bar.offsetHeight : 48));
    root.style.height = h + 'px';
  }
  function buildShell() {
    const phone = $('#phone'); phone.classList.add('app');
    if (!$('#sidebar')) { const a = document.createElement('aside'); a.id = 'sidebar'; a.className = 'sidebar'; phone.insertBefore(a, phone.firstChild); }
    // "Please rotate" overlay for full-screen games on phones held in landscape (shown by CSS media query).
    if (!$('#rotate-overlay')) { const r = document.createElement('div'); r.id = 'rotate-overlay'; r.className = 'rotate-overlay'; r.setAttribute('role', 'alert'); document.body.appendChild(r); }
    applyA11y();
    setAppHeight();
    window.addEventListener('resize', setAppHeight);
    window.addEventListener('orientationchange', () => setTimeout(setAppHeight, 200));
    // Subtle 3D tilt on game cards (fine pointers only).
    const scr = $('#screen');
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      scr.addEventListener('pointermove', e => {
        const c = e.target.closest && e.target.closest('.gcard'); if (!c) return;
        const r = c.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        c.style.setProperty('--rx', (-y * 5).toFixed(2) + 'deg'); c.style.setProperty('--ry', (x * 6).toFixed(2) + 'deg');
        c.style.setProperty('--mx', ((x + .5) * 100).toFixed(1) + '%'); c.style.setProperty('--my', ((y + .5) * 100).toFixed(1) + '%');
      });
      scr.addEventListener('pointerout', e => { const c = e.target.closest && e.target.closest('.gcard'); if (c && !c.contains(e.relatedTarget)) { c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); } });
    }
    ticker = setInterval(() => {
      const v = State.fmtEuro(State.communityCents());
      const a = $('#sb-community'); if (a) a.textContent = v;
      const b = $('#community'); if (b && countUpDone) b.textContent = v;
    }, 1000);
  }

  function renderSidebar() {
    const d = State.data, lp = State.levelProgress(), pom = State.PARTNERS.p6;
    const pomPct = Math.min(100, Math.round(pom.raised / pom.goal * 100));
    const active = screen === 'game' ? 'home' : screen;
    $('#sidebar').innerHTML = `
      <div class="sb-logo"><span class="dot">${Art.logo().replace(/(id="|url\(#)lg/g, '$1lgSide')}</span><span class="sb-word"><b>GoodPlay</b><small>${esc(L({ de: 'Spielen für den guten Zweck', en: 'Play for good', ru: 'Играй во благо', uk: 'Грай на добро' }))}</small></span></div>
      <nav class="sb-nav">${NAV.map(([id, key]) => `<button class="sb-link ${active === id ? 'active' : ''}" data-screen="${id}" title="${esc(t(key))}"><span class="ico">${I[id]}</span><span class="lbl">${t(key)}</span></button>`).join('')}</nav>
      <div class="sb-spacer"></div>
      <button class="sb-impact" data-screen="impact" title="${esc(t('community_total'))}">
        <span class="sb-k">💚 ${t('community_total')}</span>
        <b id="sb-community">${State.fmtEuro(State.communityCents())}</b>
        <span class="sb-pom"><span>☕ ${t('project_month')}</span><span>${pomPct} %</span></span>
        <span class="progress amber"><i style="width:${pomPct}%"></i></span>
      </button>
      <div class="sb-me">
        <span class="sb-avatar">${d.avatar}</span>
        <span class="sb-lv"><b>${t('level')} ${lp.lv}</b><span class="progress indigo"><i style="width:${lp.pct}%"></i></span></span>
        ${starsPill(false)}
      </div>
      <div class="sb-tools">${langToggle()}${musicBtn('sm')}</div>
      <div class="sb-demo" title="${esc(L(DEMO_NOTE))}"><span class="full">${esc(L(DEMO_NOTE))}</span><span class="short">DEMO</span></div>`;
    const ro = document.getElementById('rotate-overlay');
    if (ro) ro.innerHTML = `<div class="ro-card"><svg class="ro-phone" viewBox="0 0 64 64" aria-hidden="true"><rect x="20" y="6" width="24" height="44" rx="5" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="32" cy="43" r="2.5" fill="currentColor"/><path d="M52 30a20 20 0 0 1-14 22" fill="none" stroke="#34d399" stroke-width="4" stroke-linecap="round"/><path d="M34 50l5 3-1-6" fill="none" stroke="#34d399" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg><b>${esc(L(ROTATE.t))}</b><span>${esc(L(ROTATE.s))}</span></div>`;
    const sb = $('#sidebar');
    sb.querySelectorAll('[data-screen]').forEach(b => b.addEventListener('click', () => {
      UI.sound('ui_tap'); const target = b.dataset.screen;
      if (screen === 'game') leaveGame(() => show(target)); else if (target !== screen) show(target);
    }));
    bindLang(sb); bindMusic(sb);
  }

  function renderTabbar() {
    $('#tabbar').innerHTML = NAV.map(([id, key]) =>
      `<button class="tab ${screen === id ? 'active' : ''}" data-screen="${id}"><span class="ico">${I[id]}</span><span>${t(key)}</span></button>`).join('');
    $('#tabbar').querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => { UI.sound('ui_tap'); if (b.dataset.screen !== screen) show(b.dataset.screen); }));
  }

  function unmountGame() {
    if (current) { try { current.handle && current.handle.destroy && current.handle.destroy(); } catch (e) { } current = null; }
    document.body.classList.remove('in-game', 'game-full', 'game-col');
  }

  function pageBar(icon, key) {
    $('#topbar').innerHTML = `<div class="title"><span class="t-ico">${icon}</span>${t(key)}<span class="tb-demo" title="${esc(L(DEMO_NOTE))}">${esc(t('demo_tag'))}</span></div>${starsPill()}`;
  }

  function show(name) {
    unmountGame();
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => { });
    Snd.music('hub');
    screen = name;
    const sc = $('#screen'); sc.className = 'screen'; sc.scrollTop = 0; sc.style.removeProperty('--accent');
    $('#tabbar').classList.remove('hidden');
    $('#topbar').className = 'topbar';
    if (name === 'home') renderHome();
    else if (name === 'impact') renderImpact();
    else if (name === 'shop') renderShop();
    else if (name === 'profile') renderProfile();
    void sc.offsetWidth; sc.classList.add('enter');
    renderTabbar(); renderSidebar();
  }

  /* ---------- Home ---------- */
  let heroImg; // cached probe result: url or '' when missing
  function probeHero(cb) {
    if (heroImg !== undefined) return cb(heroImg);
    const tryUrl = (urls) => {
      if (!urls.length) { heroImg = ''; return cb(''); }
      const im = new Image(); im.onload = () => { heroImg = urls[0]; cb(heroImg); }; im.onerror = () => tryUrl(urls.slice(1)); im.src = urls[0];
    };
    tryUrl(window.innerWidth < 700 ? ['assets/art/hub_hero_portrait.jpg', 'assets/art/hub_hero_wide.jpg'] : ['assets/art/hub_hero_wide.jpg', 'assets/art/hub_hero_portrait.jpg']);
  }
  const SEC = {
    casual: { de: 'Beliebt', en: 'Popular', ru: 'Популярное', uk: 'Популярне' },
    adv: { de: 'Abenteuer', en: 'Adventures', ru: 'Приключения', uk: 'Пригоди' },
    top: { de: 'Klassiker', en: 'Classics', ru: 'Классика', uk: 'Класика' },
    logic: { de: 'Logik', en: 'Logic', ru: 'Логика', uk: 'Логіка' }
  };
  const SEC_SUB = {
    casual: { de: 'Die Hits – kurze Runden, große Wirkung', en: 'The hits – short rounds, big impact', ru: 'Хиты — короткие раунды, большой эффект', uk: 'Хіти — короткі раунди, великий ефект' },
    adv: { de: 'Welten entdecken, Levels meistern', en: 'Explore worlds, master levels', ru: 'Открывай миры и проходи уровни', uk: 'Відкривай світи й проходь рівні' },
    top: { de: 'Zeitlose Spiele, modern gemacht', en: 'Timeless games, made modern', ru: 'Вечные игры в современном виде', uk: 'Вічні ігри в сучасному вигляді' },
    logic: { de: 'Für kluge Köpfe', en: 'For clever minds', ru: 'Для светлых голов', uk: 'Для кмітливих' }
  };
  function renderHome() {
    const d = State.data; const pom = State.PARTNERS.p6;
    const pomPct = Math.round(pom.raised / pom.goal * 100);
    $('#topbar').innerHTML = `<div class="logo"><span class="dot">${Art.logo()}</span><span class="logo-word">GoodPlay</span><span class="tb-demo" title="${esc(L(DEMO_NOTE))}">${esc(t('demo_tag'))}</span></div>${musicBtn('sm')}${starsPill()}`;
    bindMusic($('#topbar'));
    const players = 4860 + Math.floor((Date.now() / 60000) % 240);
    const casual = Games.list.filter(g => g.cat === 'casual');
    const adv = Games.list.filter(g => g.cat === 'adventure');
    const top = Games.list.filter(g => g.tier === 'top' && g.cat !== 'adventure' && g.cat !== 'casual');
    const logic = Games.list.filter(g => g.tier !== 'top' && !g.cat);
    const featured = casual[0] || top[0] || Games.list[0];
    let idx = 0;
    const section = (id, icon, list, variant) => list.length ? `
      <section class="sec sec-${id}" id="sec-${id}">
        <header class="sec-head"><span class="sec-ico">${icon}</span><div><h2>${esc(L(SEC[id]))}</h2><small>${esc(L(SEC_SUB[id]))}</small></div><span class="sec-count">${esc(Kit.plural(list.length, Kit.PL.games))}</span></header>
        <div class="cards cards-${variant}">${list.map(g => card(g, idx++, variant)).join('')}</div>
      </section>` : '';
    $('#screen').innerHTML = `
      <div class="home">
      <section class="hero2" id="hero">
        <div class="hero-bg" aria-hidden="true"><span class="orb o1"></span><span class="orb o2"></span><span class="orb o3"></span></div>
        <div class="hero-main">
          <span class="hero-kicker"><span class="pill demo">${t('demo')}</span>${esc(L({ de: 'Spielen · Helfen · Gemeinsam', en: 'Play · Help · Together', ru: 'Играй · Помогай · Вместе', uk: 'Грай · Допомагай · Разом' }))}</span>
          <h1>${esc(L({ de: 'Spiele, die Gutes tun', en: 'Games that do good', ru: 'Игры, которые делают добро', uk: 'Ігри, що творять добро' }))}</h1>
          <p class="hero-sub">${esc(t('split_note'))}</p>
          <div class="hero-total"><span class="label">${t('community_total')}</span><b id="community">${State.fmtEuro(State.communityCents())}</b></div>
          <div class="hero-stats">
            <div class="box"><b>${pomPct} %</b><span>☕ ${t('project_month')}</span></div>
            <div class="box"><b>${players.toLocaleString(LOCALE())}</b><span>${t('players_today')}</span></div>
            <div class="box"><b>${t('level')} ${State.level()}</b><span>${esc(Kit.plural(d.stars, Kit.PL.stars))}</span></div>
          </div>
          ${featured ? `<div class="hero-cta"><button class="btn btn-hero" data-game="${featured.id}">${I.play}<span>${t('play')}: ${esc(L(featured.name))}</span></button><button class="btn btn-glass" data-screen="impact">💚 ${t('tab_impact')}</button></div>` : ''}
        </div>
        <aside class="hero-pom">
          <div class="row between"><span class="pill amber">☕ ${t('project_month')}</span><span class="small">${t('goal')}: ${State.fmtEuro(pom.goal)}</span></div>
          <div class="pom-row"><span class="cafe">${Art.cafe()}</span><div><h3>${esc(pom.name)}</h3>
          <p>${esc(L({ de: 'Sprachcafé für Geflüchtete in Neuss: zwei Treffen pro Woche mit ehrenamtlichen Muttersprachlern.', en: 'Language café for refugees in Neuss: two meetings a week with volunteer native speakers.', ru: 'Языковое кафе для беженцев в Нойсе: 2 встречи в неделю, волонтёры-носители языка.', uk: 'Мовне кафе для біженців у Нойсі: дві зустрічі на тиждень із волонтерами — носіями мови.' }))}</p></div></div>
          <div class="progress amber"><i style="width:${pomPct}%"></i></div>
          <div class="row between mt"><b>${State.fmtEuro(pom.raised)} · ${pomPct} %</b>${Games[PROJECT_GAME] ? `<button class="btn btn-amber btn-sm" data-game="${PROJECT_GAME}">🧱 ${t('join_build')}</button>` : ''}</div>
        </aside>
      </section>
      <section class="daily" id="daily">${dailyCard()}</section>
      ${section('casual', '⭐', casual, 'feature')}
      ${section('adv', '🗺️', adv, 'wide')}
      ${section('top', '🔥', top, 'classic')}
      ${section('logic', '🧠', logic, 'compact')}
      <div class="footer">${t('footer')}<br><span class="demo-note">${esc(L(DEMO_NOTE))}</span></div>
      </div>`;
    const sc = $('#screen');
    bindDaily();
    sc.querySelectorAll('[data-game]').forEach(b => b.addEventListener('click', () => { UI.sound('ui_open'); openGame(b.dataset.game); }));
    sc.querySelectorAll('.hero-cta [data-screen]').forEach(b => b.addEventListener('click', () => { UI.sound('ui_tap'); show(b.dataset.screen); }));
    probeHero(url => { const h = $('#hero'); if (h && url) { h.style.setProperty('--hero-img', `url("${new URL(url, location.href).href}")`); h.classList.add('has-img'); } });
    const target = State.communityCents();
    countUpDone = false;
    FX.countUp($('#community'), target - 1800, target, v => State.fmtEuro(v), 1400);
    setTimeout(() => { countUpDone = true; }, 1500);
    animateIn();
  }

  /* ---------- daily gift: fixed 7-day ladder, stars only ---------- */
  const DAILY = [5, 8, 10, 12, 15, 20, 30];
  const DS = {
    title: { de: 'Tagesgeschenk', en: 'Daily gift', ru: 'Подарок дня', uk: 'Подарунок дня' },
    sub: { de: 'Komm jeden Tag wieder – die Belohnung wächst.', en: 'Come back every day – the reward grows.', ru: 'Заходи каждый день — награда растёт.', uk: 'Заходь щодня — нагорода зростає.' },
    day: { de: 'Tag {n}', en: 'Day {n}', ru: 'День {n}', uk: 'День {n}' },
    claim: { de: 'Abholen', en: 'Collect', ru: 'Забрать', uk: 'Забрати' },
    done: { de: 'Abgeholt · morgen +{n} ⭐', en: 'Collected · tomorrow +{n} ⭐', ru: 'Получено · завтра +{n} ⭐', uk: 'Отримано · завтра +{n} ⭐' }
  };
  const dayKey = off => { const d = new Date(Date.now() + (off || 0) * 864e5); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  function dailyInfo() {
    const dl = State.data.daily || { last: null, streak: 0 };
    const claimed = dl.last === dayKey(0);
    const day = claimed ? dl.streak : (dl.last === dayKey(-1) ? dl.streak + 1 : 1);
    return { claimed, day, idx: (day - 1) % 7, reward: DAILY[(day - 1) % 7], next: DAILY[day % 7] };
  }
  function dailyCard() {
    const di = dailyInfo();
    return `<div class="daily-head"><span class="daily-gift">🎁</span><div><h3>${esc(L(DS.title))}</h3><small>${esc(L(DS.sub))}</small></div></div>
      <div class="daily-days">${DAILY.map((r, i) => `<span class="dd ${i < di.idx || (di.claimed && i === di.idx) ? 'got' : ''} ${i === di.idx ? 'now' : ''}"><small data-x="${i + 1}">${esc(L(DS.day).replace('{n}', i + 1))}</small><b>+${r}</b><i>★</i></span>`).join('')}</div>
      ${di.claimed ? `<div class="daily-done">✓ ${esc(L(DS.done).replace('{n}', di.next))}</div>` : `<button class="btn btn-hero daily-claim" id="daily-claim">🎁 <span>${esc(L(DS.claim))} +${di.reward} ⭐</span></button>`}`;
  }
  function bindDaily() {
    const b = $('#daily-claim'); if (!b) return;
    b.addEventListener('click', () => {
      const di = dailyInfo(); if (di.claimed) return;
      State.data.daily = { last: dayKey(0), streak: di.day };
      const r = State.addStars(di.reward);
      UI.sound('coins'); FX.burstAt(b, { type: 'coins', count: 18, spread: 140 });
      const pill = $('#stars-pill'); if (pill && pill.offsetParent) FX.fly(b, pill, '⭐');
      updateStars(); renderSidebar();
      const box = $('#daily'); if (box) { box.innerHTML = dailyCard(); }
      if (r.levelUp) setTimeout(() => { UI.sound('levelup'); UI.toast(`🎉 ${t('new_level', { n: r.level })}`, 'good'); }, 600);
    });
  }

  function animateIn() {
    const m = window.__motion; if (!m) return;
    try {
      m.animate('#hero', { opacity: [0, 1], y: [16, 0] }, { duration: .45 });
      m.animate('.gcard', { opacity: [0, 1], y: [24, 0] }, { delay: m.stagger(.035), duration: .45, ease: [.2, .7, .2, 1] });
    } catch (e) { }
  }

  function pageHead(icon, title, sub) {
    return `<header class="page-head"><span class="ph-ico">${icon}</span><div><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div></header>`;
  }

  /* ---------- Impact ---------- */
  // What an amount buys per partner (all fictional examples).
  const UNITS = {
    p1: [5, { de: '1 Baumsetzling', en: '1 tree sapling', ru: '1 саженец дерева', uk: '1 саджанець дерева' }],
    p2: [10, { de: '1 Woche Futter für einen Tierheimhund', en: '1 week of food for a shelter dog', ru: 'неделя корма для собаки из приюта', uk: 'тиждень корму для собаки з притулку' }],
    p3: [8, { de: '1 Platz in einem Gesundheitskurs', en: '1 place in a health workshop', ru: '1 место на курсе о здоровье', uk: '1 місце на курсі про здоров’я' }],
    p4: [6, { de: '1 Bilderbuch für eine Kita', en: '1 picture book for a nursery', ru: '1 книжка с картинками для детсада', uk: '1 книжка з картинками для садочка' }],
    p5: [15, { de: '1 m² Fallschutz für den Spielplatz', en: '1 m² of safety surface for the playground', ru: '1 м² мягкого покрытия для площадки', uk: '1 м² м’якого покриття для майданчика' }],
    p6: [4, { de: '1 Abend Sprachcafé für eine Person', en: '1 language-café evening for one person', ru: '1 вечер языкового кафе для одного человека', uk: '1 вечір мовного кафе для однієї людини' }]
  };
  const IMP = {
    first: { de: 'Los geht’s!', en: "Let's go!", ru: 'Вперёд!', uk: 'Уперед!' },
    empty: { de: 'Noch keine Einträge. Spiel eine Runde – hier siehst du dann, was GoodPlay an die Projekte weitergibt.', en: 'Nothing here yet. Play a round – then you will see here what GoodPlay passes on to the projects.', ru: 'Пока пусто. Сыграй раунд — здесь появится, что GoodPlay передаёт проектам.', uk: 'Поки порожньо. Зіграй раунд — тут з’явиться, що GoodPlay передає проєктам.' },
    buys: { de: 'Was ein Betrag bewirkt', en: 'What an amount achieves', ru: 'Что даёт сумма', uk: 'Що дає сума' }
  };
  function unitLine(id) {
    const u = UNITS[id]; if (!u) return '';
    return `${State.fmtEuro(u[0] * 100)} = ${esc(L(u[1]))} (${esc(t('demo_ex'))})`;
  }
  function renderImpact() {
    const d = State.data;
    pageBar('💚', 'impact_title');
    const partners = Object.entries(State.PARTNERS).map(([id, p]) => {
      const mine = d.perPartner[id] || 0; const pct = Math.min(100, Math.round(p.raised / p.goal * 100));
      return `<div class="partner">
        <span class="ico" style="background:${p.bg}">${p.icon}</span>
        <div class="grow">
          <b>${esc(p.name)}</b>
          <span class="small muted">${esc(L(p.cat))} · ${t('month_goal')} ${State.fmtEuro(p.goal)}</span>
          <div class="progress bar"><i style="width:${pct}%"></i></div>
          <div class="row between small mt" style="margin-top:4px"><span>${State.fmtEuro(p.raised)} · ${pct} %</span>${mine > 0 ? `<span class="muted">${t('from_you')}: <b>${State.fmtCents(mine)}</b></span>` : ''}</div>
          ${UNITS[id] ? `<div class="unit-line">🎯 ${unitLine(id)}</div>` : ''}
        </div></div>`;
    }).join('');
    const hist = d.history.length ? d.history.slice(0, 12).map(h => {
      const p = State.PARTNERS[h.partnerId]; const dt = new Date(h.ts);
      return `<div><span>${dt.toLocaleDateString(LOCALE())} ${dt.toLocaleTimeString(LOCALE(), { hour: '2-digit', minute: '2-digit' })} · ${t(h.type === 'ad' ? 'src_ad' : 'src_iap')} → ${p ? p.icon : ''}</span><b>${State.fmtCents(h.cents)}</b></div>`;
    }).join('') : `<div class="empty-state"><span>🌱</span><p>${esc(L(IMP.empty))}</p></div>`;
    $('#screen').innerHTML = `<div class="page">
      ${pageHead('💚', t('impact_title'), t('split_note'))}
      <div class="impact-kpis">
        <div class="kpi k1"><span>${t('community_total')}</span><b>${State.fmtEuro(State.communityCents())}</b></div>
        <div class="kpi k2"><span>${t('your_share')}</span><b>${d.donatedCents > 0 ? State.fmtCents(d.donatedCents) : esc(L(IMP.first))}</b></div>
        <div class="kpi k3"><span>${t('stat_ads')}</span><b>${d.adsWatched}</b></div>
      </div>
      <div class="cols">
        <div class="col">
          <div class="card">
            <h3>${t('split_title')}</h3>
            <div class="row" style="gap:18px">
              <div class="donut"><i>50/50</i></div>
              <div class="legend grow">
                <div><span class="sw" style="background:var(--brand)"></span>50 % ${t('split_partner')}</div>
                <div><span class="sw" style="background:var(--indigo)"></span>50 % ${t('split_app')}</div>
                <p class="small muted" style="margin:8px 0 0">${esc(t('split_fee_note'))}</p>
              </div>
            </div>
          </div>
          <div class="card">
            <h3>${t('how_title')}</h3>
            <div class="how"><p><i>1</i>${esc(t('how_1'))}</p><p><i>2</i>${esc(t('how_2'))}</p><p><i>3</i>${esc(t('how_3'))}</p></div>
          </div>
          <div class="card">
            <h3>${t('history_title')}</h3>
            <div class="hist">${hist}</div>
          </div>
        </div>
        <div class="col">
          <div class="card">
            <div class="row between"><h3 style="margin:0">${t('partners_title')}</h3><span class="pill demo">${t('demo')}</span></div>
            ${partners}
          </div>
        </div>
      </div>
      <div class="footer">${t('footer')}</div></div>`;
  }

  /* ---------- Shop ---------- */
  function renderShop() {
    const d = State.data;
    pageBar('🛍️', 'shop_title');
    $('#screen').innerHTML = `<div class="page">
      ${pageHead('🛍️', t('shop_title'), t('shop_note'))}
      <div class="card note-card"><p style="margin:0">${esc(t('shop_note'))}</p><p class="small" style="margin:8px 0 0">✅ ${esc(t('no_lootboxes'))}</p></div>
      <div class="shop-grid">
      ${SHOP.map(it => {
        const owned = !it.repeat && State.hasPurchase(it.id);
        const charity = Math.round(it.price * (1 - State.STORE_FEE) / 2);
        return `<div class="card shop-item">
          <span class="ico" style="background:${it.bg}">${it.icon}</span>
          <div class="grow"><b>${t(it.name)}</b><p class="small" style="margin:2px 0">${esc(t(it.desc))}</p><span class="pill soft">💚 ${State.fmtEuro(charity)} ${t('shop_to_partner')}</span></div>
          <div class="center"><div class="price">${State.fmtEuro(it.price)}</div>
            <button class="btn btn-sm ${owned ? '' : 'btn-indigo'}" data-buy="${it.id}" ${owned ? 'disabled' : ''}>${owned ? t('owned') : t('buy')}</button></div>
        </div>`;
      }).join('')}
      </div>
      ${d.hints ? `<p class="center small muted">💡 ${t('hints_left', { n: d.hints })}</p>` : ''}
      <div class="footer">${t('footer')}</div></div>`;
    $('#screen').querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => { UI.sound('ui_open'); purchase(SHOP.find(i => i.id === b.dataset.buy)); }));
  }

  function purchase(it) {
    const fee = Math.round(it.price * State.STORE_FEE); const net = it.price - fee; const charity = Math.round(net / 2);
    UI.modal({
      title: t('purchase_title'),
      html: `<div class="row" style="gap:12px"><span class="ico" style="font-size:40px">${it.icon}</span><div><b>${t(it.name)}</b><div class="muted small">Google Play · App Store (${t('demo')})</div></div></div>
             <p>${esc(t('purchase_body', { price: State.fmtEuro(it.price), fee: State.fmtEuro(fee), net: State.fmtEuro(net), charity: State.fmtEuro(charity), app: State.fmtEuro(net - charity) }))}</p>`,
      actions: [
        { label: t('cancel'), cls: 'btn-ghost' },
        { label: `${t('confirm')} · ${State.fmtEuro(it.price)}`, cls: 'btn-indigo', onClick() {
          const d = State.data;
          d.purchases.push({ id: it.id, ts: Date.now(), price: it.price });
          if (it.id === 'stars') State.addStars(500);
          if (it.id === 'hints') d.hints += 5;
          if (it.id === 'adfree') d.adfreeUntil = Date.now() + 30 * 864e5;
          if (it.id === 'badge') State.unlockBadge('supporter');
          // Purchases without a game context go to the project of the month.
          State.donate(charity, { type: 'iap', partnerId: 'p6', itemId: it.id });
          UI.sound('buy'); UI.toast(`${t('bought')} · 💚 ${State.fmtEuro(charity)}`, 'good');
          FX.confetti(); FX.burst(innerWidth / 2, innerHeight * .55, { type: 'hearts', count: 16, spread: 160, gravity: -20, lift: 60 });
          show('shop');
        } }
      ]
    });
  }

  /* ---------- Profile ---------- */
  const AVATARS = ['🦊', '🐼', '🦉', '🐸', '🦄', '🐨', '🦋', '🐙'];
  function renderProfile() {
    const d = State.data; const lp = State.levelProgress();
    pageBar('👤', 'profile_title');
    const badges = allBadges();
    const got = badges.filter(b => d.badges[b.id]).length;
    const adfree = d.adfreeUntil > Date.now();
    $('#screen').innerHTML = `<div class="page">
      ${pageHead('👤', t('profile_title'))}
      <div class="cols">
        <div class="col">
          <div class="card profile-card">
            <div class="row" style="gap:16px">
              <div class="avatar">${d.avatar}</div>
              <div class="grow"><b style="font-size:20px">${t('level')} ${lp.lv}</b><div class="small muted">${d.stars} / ${lp.hi} ⭐</div>
                <div class="progress indigo mt" style="margin-top:8px"><i style="width:${lp.pct}%"></i></div></div>
            </div>
            <div class="avatars mt">${AVATARS.map(a => `<button class="${a === d.avatar ? 'active' : ''}" data-avatar="${a}">${a}</button>`).join('')}</div>
          </div>
          <div class="card">
            <div class="stats">
              <div class="box"><b>${d.gamesPlayed}</b><span>${t('stat_games')}</span></div>
              <div class="box"><b>${d.adsWatched}</b><span>${t('stat_ads')}</span></div>
              <div class="box"><b>${State.fmtCents(d.donatedCents)}</b><span>${t('stat_contrib')}</span></div>
              <div class="box"><b>${d.stars}</b><span>${t('stat_stars')}</span></div>
            </div>
          </div>
          <div class="card"><div class="row between"><h3 style="margin:0">${t('badges')}</h3><span class="pill soft">${got} / ${badges.length}</span></div>
            <div class="badge-list mt">${badges.map(b => `<span class="badge ${d.badges[b.id] ? '' : 'locked'}">${b.icon} ${esc(L(b.name))}</span>`).join('')}</div>
          </div>
        </div>
        <div class="col">
          <div class="card"><h3>${t('settings')}</h3>
            <div class="setting"><span>${t('lang')}</span>${langToggle()}</div>
            <div class="setting"><span>${esc(L(A11Y.big))}</span><button class="switch ${d.a11y && d.a11y.big ? 'on' : ''}" id="sw-big" aria-label="${esc(L(A11Y.big))}"></button></div>
            <div class="setting"><span>${esc(L(A11Y.hc))}</span><button class="switch ${d.a11y && d.a11y.hc ? 'on' : ''}" id="sw-hc" aria-label="${esc(L(A11Y.hc))}"></button></div>
            <div class="setting"><span>${t('sound')}</span><button class="switch ${d.sound ? 'on' : ''}" id="sw-sound"></button></div>
            <div class="setting"><span>${t('music')}</span><button class="switch ${d.music ? 'on' : ''}" id="sw-music"></button></div>
            <div class="setting"><span>${t('volume')}</span><input type="range" id="rg-vol" min="0" max="1" step="0.05" value="${d.volume}"></div>
            <div class="setting"><span>${t('consent')}: <b>${d.consent === 'all' ? t('consent_all') : t('consent_min')}</b></span><button class="btn btn-sm btn-outline" id="btn-consent">${t('change')}</button></div>
            <div class="setting"><span>${t('age_ok')}</span><span>${d.ageOk ? '✅' : '—'}</span></div>
            ${adfree ? `<div class="setting"><span>🚫 ${t('item_adfree')}</span><span class="pill soft">${t('owned')}</span></div>` : ''}
          </div>
          <div class="card"><h3>${t('about')}</h3><p>${esc(t('about_text'))}</p><p class="small muted" style="margin-top:6px">${esc(t('credits'))}</p>
            <button class="btn btn-outline btn-block mt" id="btn-reset" style="color:var(--rose)">${t('reset')}</button></div>
        </div>
      </div>
      <div class="footer">${t('footer')}</div></div>`;
    bindLang($('#screen'));
    $('#screen').querySelectorAll('[data-avatar]').forEach(b => b.addEventListener('click', () => { d.avatar = b.dataset.avatar; State.save(); UI.sound('select'); renderProfile(); renderSidebar(); }));
    const setA = (k) => { d.a11y = Object.assign({ big: false, hc: false }, d.a11y); d.a11y[k] = !d.a11y[k]; State.save(); applyA11y(); UI.sound('ui_toggle'); renderProfile(); };
    $('#sw-big').addEventListener('click', () => setA('big'));
    $('#sw-hc').addEventListener('click', () => setA('hc'));
    $('#sw-sound').addEventListener('click', () => { d.sound = !d.sound; State.save(); UI.sound('ui_toggle'); renderProfile(); });
    $('#sw-music').addEventListener('click', () => { Snd.setMusic(!d.music); UI.sound('ui_toggle'); renderProfile(); renderSidebar(); });
    $('#rg-vol').addEventListener('input', e => Snd.setVolume(+e.target.value));
    $('#rg-vol').addEventListener('change', () => UI.sound('coin'));
    $('#btn-consent').addEventListener('click', () => welcome(true));
    $('#btn-reset').addEventListener('click', () => UI.modal({
      title: t('reset'), html: `<p>${esc(t('reset_confirm'))}</p>`,
      actions: [{ label: t('cancel'), cls: 'btn-ghost' }, { label: t('reset'), cls: 'btn-indigo', onClick() { State.reset(); welcome(); show('home'); } }]
    }));
  }

  /* ---------- Accessibility ---------- */
  const A11Y = {
    both: { de: 'Große Schrift & Kontrast', en: 'Large text & contrast', ru: 'Крупный шрифт и контраст', uk: 'Великий шрифт і контраст' },
    bothSub: { de: 'Größere Texte und kräftigere Farben. Jederzeit im Profil änderbar.', en: 'Bigger text and stronger colours. You can change it any time in your profile.', ru: 'Крупнее текст и насыщеннее цвета. Можно изменить в профиле.', uk: 'Більший текст і насиченіші кольори. Можна змінити в профілі.' },
    big: { de: 'Große Schrift', en: 'Large text', ru: 'Крупный шрифт', uk: 'Великий шрифт' },
    hc: { de: 'Hoher Kontrast', en: 'High contrast', ru: 'Высокий контраст', uk: 'Високий контраст' }
  };
  function applyA11y() {
    const a = State.data.a11y || {};
    document.body.classList.toggle('a11y-big', !!a.big);
    document.body.classList.toggle('a11y-hc', !!a.hc);
  }

  /* ---------- Consent / welcome ---------- */
  const WC = {
    text: { de: 'Hier spielst du kostenlos. Die Hälfte der Einnahmen von GoodPlay geht an gemeinnützige Projekte. Manchmal zeigen wir Werbung – du entscheidest, ob sie auf dich zugeschnitten sein darf.', en: "You play for free here. Half of GoodPlay's revenue goes to nonprofit projects. Sometimes we show ads – you decide whether they may be tailored to you.", ru: 'Здесь ты играешь бесплатно. Половина доходов GoodPlay идёт некоммерческим проектам. Иногда мы показываем рекламу — ты решаешь, можно ли подбирать её под тебя.', uk: 'Тут ти граєш безкоштовно. Половина доходів GoodPlay іде неприбутковим проєктам. Іноді ми показуємо рекламу — ти вирішуєш, чи можна підбирати її під тебе.' },
    details: { de: 'Details', en: 'Details', ru: 'Подробнее', uk: 'Детальніше' },
    detailsText: { de: '„Alle akzeptieren“: Werbung darf personalisiert sein (Einwilligung nach IAB TCF 2.2 auf Android, App Tracking Transparency auf iOS). „Nur notwendige“: nur nicht-personalisierte Werbung, keine Profilbildung. Du kannst die Wahl jederzeit im Profil ändern. Alle Beträge und Partner in diesem Prototyp sind fiktiv.', en: '"Accept all": ads may be personalised (consent via IAB TCF 2.2 on Android, App Tracking Transparency on iOS). "Essential only": only non-personalised ads, no profiling. You can change this any time in your profile. All amounts and partners in this prototype are fictional.', ru: '«Принять всё»: реклама может быть персонализированной (согласие по IAB TCF 2.2 на Android, App Tracking Transparency на iOS). «Только необходимое»: только неперсонализированная реклама, без профилирования. Выбор можно изменить в профиле. Все суммы и партнёры в прототипе вымышлены.', uk: '«Прийняти все»: реклама може бути персоналізованою (згода за IAB TCF 2.2 на Android, App Tracking Transparency на iOS). «Лише необхідне»: лише неперсоналізована реклама, без профілювання. Вибір можна змінити в профілі. Усі суми й партнери в прототипі вигадані.' }
  };
  const LANG_NAMES = { de: 'Deutsch', en: 'English', ru: 'Русский', uk: 'Українська' };
  function welcome(change) {
    const d = State.data;
    let ageOk = !!d.ageOk, a11yOn = !!(d.a11y && (d.a11y.big || d.a11y.hc)), detailsOpen = false;
    const m = UI.modal({
      title: t('welcome_title'), dismissible: !!change, cls: 'wc-modal',
      html: '<div class="wc"></div>',
      actions: [
        { label: t('accept_min'), cls: 'btn-outline', onClick: api => pick('min', api) },
        { label: t('accept_all'), cls: 'btn-primary', onClick: api => pick('all', api) }
      ]
    });
    function draw() {
      const h = m.box.querySelector('h3'); if (h) h.textContent = t('welcome_title');
      const btns = m.actions.querySelectorAll('button'); if (btns[0]) btns[0].textContent = t('accept_min'); if (btns[1]) btns[1].textContent = t('accept_all');
      m.box.querySelector('.wc').innerHTML = `
        <div class="wc-langs" role="group" aria-label="${esc(t('lang'))}">${LANGS.map(l => `<button class="wc-lang ${LANG === l ? 'active' : ''}" data-wl="${l}" lang="${l}">${LANG_NAMES[l]}</button>`).join('')}</div>
        <p class="wc-text">${esc(L(WC.text))}</p>
        <button class="wc-more" type="button" aria-expanded="${detailsOpen}">${esc(L(WC.details))} ${detailsOpen ? '▴' : '▾'}</button>
        <p class="wc-details" ${detailsOpen ? '' : 'hidden'}>${esc(L(WC.detailsText))}</p>
        <label class="wc-check"><input type="checkbox" id="age-ck" ${ageOk ? 'checked' : ''}><span>${esc(t('welcome_age'))}</span></label>
        <p class="wc-err" id="age-err" role="alert" hidden>⚠ ${esc(t('need_age'))}</p>
        <label class="wc-check"><input type="checkbox" id="a11y-ck" ${a11yOn ? 'checked' : ''}><span><b>${esc(L(A11Y.both))}</b><small>${esc(L(A11Y.bothSub))}</small></span></label>`;
      m.box.querySelectorAll('[data-wl]').forEach(b => b.addEventListener('click', () => { setLang(b.dataset.wl); UI.sound('ui_toggle'); draw(); if (screen !== 'game') show(screen); }));
      m.box.querySelector('.wc-more').addEventListener('click', () => { detailsOpen = !detailsOpen; draw(); });
      m.box.querySelector('#age-ck').addEventListener('change', e => { ageOk = e.target.checked; if (ageOk) m.box.querySelector('#age-err').hidden = true; });
      m.box.querySelector('#a11y-ck').addEventListener('change', e => { a11yOn = e.target.checked; d.a11y = { big: a11yOn, hc: a11yOn }; State.save(); applyA11y(); });
    }
    draw();
    function pick(v) {
      if (!ageOk) { const e = m.box.querySelector('#age-err'); e.hidden = false; FX.shake(e); UI.sound('ui_error'); return false; }
      d.ageOk = true; d.consent = v; State.save();
      if (screen === 'profile') renderProfile();
    }
    return m;
  }

  /* ---------- Game shell ---------- */
  const LEAVE = { de: 'Level verlassen? Der Fortschritt in diesem Level geht verloren.', en: 'Leave the level? Progress in this level will be lost.', ru: 'Выйти из уровня? Прогресс на этом уровне пропадёт.', uk: 'Вийти з рівня? Прогрес на цьому рівні буде втрачено.' };
  function leaveGame(then) {
    const h = current && current.handle;
    if (h && typeof h.leaveGuard === 'function' && h.leaveGuard()) { Kit.confirm(L(LEAVE), then); return; }
    then();
  }
  function renderGameBar(g) {
    const partner = State.PARTNERS[g.partner] || { icon: '💚', name: '' };
    const fs = document.fullscreenEnabled ? `<button class="icon-btn gb-fs" id="btn-fs" title="Fullscreen" aria-label="Fullscreen">${I.full}</button>` : '';
    $('#topbar').className = 'topbar gamebar';
    $('#topbar').innerHTML = `<button class="icon-btn gb-back" id="btn-back" aria-label="${esc(t('back'))}">${I.back}</button>
      <div class="title gb-title"><span class="gb-ico">${g.icon || '🎮'}</span><span class="gb-name">${esc(L(g.name))}</span></div>
      <span class="gb-partner" title="${esc(t('partner'))}: ${esc(partner.name)}">💚 <span class="gb-pname">${partner.icon} ${esc(String(partner.name).replace(' (Beispiel)', ''))}</span><small class="gb-demo">${esc(t('demo_tag'))}${/\(Beispiel\)/.test(partner.name) ? ' · ' + esc(t('demo_ex')) : ''}</small></span>
      ${fs}${starsPill()}`;
    $('#btn-back').addEventListener('click', () => { UI.sound('ui_back'); leaveGame(() => show('home')); });
    const b = $('#btn-fs'); if (b) b.addEventListener('click', () => {
      UI.sound('ui_toggle');
      if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); else document.documentElement.requestFullscreen().catch(() => { });
    });
  }
  function openGame(id) {
    const g = Games[id]; if (!g) return;
    unmountGame();
    Snd.music(id);
    screen = 'game';
    const full = !!g.fullscreen;
    document.body.classList.add('in-game', full ? 'game-full' : 'game-col');
    $('#tabbar').classList.add('hidden');
    renderGameBar(g); renderSidebar();
    const sc = $('#screen'); sc.className = 'screen game ' + (full ? 'is-full' : 'is-col'); sc.scrollTop = 0;
    sc.innerHTML = `<div class="game-wrap game-root ${full ? 'is-full' : 'is-col'}" id="game-root"></div>`;
    fitGame();
    State.data.gamesPlayed++; State.save();
    const ctx = {
      gameId: id, data: State.game(id), save: State.save, fullscreen: full,
      a11y: { big: !!(State.data.a11y && State.data.a11y.big), hc: !!(State.data.a11y && State.data.a11y.hc) },
      stars(n, silent, fromEl) {
        const r = State.addStars(n);
        const pill = $('#stars-pill');
        const from = fromEl || $('#game-root .game-area') || $('#game-root');
        if (pill) { FX.fly(from, pill, '⭐'); setTimeout(() => { updateStars(); }, 700); }
        if (!silent) { UI.sound('star'); UI.toast(t('stars_earned', { n }), 'good'); FX.floatAt(from, `+${n} ⭐`, 'gold big'); }
        if (r.levelUp) setTimeout(() => { UI.sound('levelup'); UI.toast(`🎉 ${t('new_level', { n: r.level })}`, 'good'); FX.confetti(); }, 500);
      },
      ad() { return UI.rewardedAd({ partnerId: g.partner, gameId: id }); },
      badge(bid) { if (State.unlockBadge(bid)) setTimeout(() => UI.toast(`🏅 ${badgeName(bid)}`, 'good'), 600); },
      toast: UI.toast, sound: UI.sound, modal: UI.modal, partner: State.PARTNERS[g.partner]
    };
    current = { game: g, handle: g.mount($('#game-root'), ctx) };
  }

  function updateStars() {
    document.querySelectorAll('.stars-pill b').forEach(b => { b.textContent = State.data.stars; });
  }

  window.Hub = {
    init() { buildShell(); show('home'); if (!State.data.consent) welcome(); },
    show, openGame, welcome, current: () => current, screen: () => screen
  };
  document.addEventListener('state-changed', () => { updateStars(); if (screen !== 'game') renderSidebar(); });
  document.addEventListener('fullscreenchange', () => setTimeout(setAppHeight, 60));
})();
