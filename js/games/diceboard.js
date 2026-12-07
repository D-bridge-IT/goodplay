// Stadtrunde — roll-and-move board game around a small town on the Rhine (v0.9 pro remake).
// 24 looping tiles, two tumbling dice, coins, town projects, positive event cards, six landmarks with
// four upgrade levels, a deterministic sticker album, local neighbour bots and a weekly leaderboard.
// Rendering: PixiJS 8 (2.5D perspective board) + GSAP + CSS-3D dice. Logic unchanged from v0.8.
// Original GoodPlay IP for the Sprachcafé partner; genre mechanics only, no gambling, no losses, rolls are never sold.
(function () {
  'use strict';
  const esc = s => (window.UI ? UI.escapeHtml(s) : String(s));

  /* =====================================================================
     Pure logic (no DOM) — testable in Node via Games.diceboard.logic
     ===================================================================== */
  const Logic = (function () {
    const TILES = 24, GRID = 7;
    const ROLL_MAX = 30, ROLL_REGEN_MS = 720000 /* +5 per hour */, ROLL_AD = 15;
    const LAP_BONUS = 120, BLITZ_LAPS = 3, BLITZ_MS = 60000;
    const PROJECT_GOAL = 600, PROJECT_GIVE = 50, PROJECT_REWARD = 250, PROJECT_ROLLS = 3;
    const SHIELD_MAX = 3, LEVELS = 4, TOWN_MULT = 0.5;
    const LEVEL_MULT = [1, 2, 3.5, 5.5];

    // Tile ring, clockwise from the bottom-left corner (Start). v = coin value.
    const TILES_DEF = [
      { t: 'start' }, { t: 'coin', v: 40 }, { t: 'event' }, { t: 'coin', v: 50 }, { t: 'project' }, { t: 'coin', v: 40 },
      { t: 'shield' }, { t: 'coin', v: 60 }, { t: 'event' }, { t: 'coin', v: 50 }, { t: 'project' }, { t: 'coin', v: 60 },
      { t: 'travel' }, { t: 'coin', v: 70 }, { t: 'event' }, { t: 'coin', v: 60 }, { t: 'project' }, { t: 'coin', v: 80 },
      { t: 'bonus', v: 150 }, { t: 'coin', v: 70 }, { t: 'event' }, { t: 'coin', v: 80 }, { t: 'project' }, { t: 'coin', v: 90 }
    ];
    const TILE_NAMES = [
      { de: 'Start', en: 'Start', ru: 'Старт', uk: 'Старт' }, { de: 'Rheinufer', en: 'Rhine bank', ru: 'Берег Рейна', uk: 'Берег Рейну' }, { de: 'Postkarte', en: 'Postcard', ru: 'Открытка', uk: 'Листівка' },
      { de: 'Bäckerei', en: 'Bakery', ru: 'Пекарня', uk: 'Пекарня' }, { de: 'Baustelle', en: 'Building site', ru: 'Стройка', uk: 'Будівництво' }, { de: 'Kiosk', en: 'Kiosk', ru: 'Киоск', uk: 'Кіоск' },
      { de: 'Nachbarschaft', en: 'Neighbours', ru: 'Соседи', uk: 'Сусіди' }, { de: 'Marktplatz', en: 'Market square', ru: 'Рыночная площадь', uk: 'Ринкова площа' }, { de: 'Postkarte', en: 'Postcard', ru: 'Открытка', uk: 'Листівка' },
      { de: 'Bibliothek', en: 'Library', ru: 'Библиотека', uk: 'Бібліотека' }, { de: 'Baustelle', en: 'Building site', ru: 'Стройка', uk: 'Будівництво' }, { de: 'Schule', en: 'School', ru: 'Школа', uk: 'Школа' },
      { de: 'Bahnhof', en: 'Station', ru: 'Вокзал', uk: 'Вокзал' }, { de: 'Stadtpark', en: 'Town park', ru: 'Городской парк', uk: 'Міський парк' }, { de: 'Postkarte', en: 'Postcard', ru: 'Открытка', uk: 'Листівка' },
      { de: 'Spielplatz', en: 'Playground', ru: 'Детская площадка', uk: 'Дитячий майданчик' }, { de: 'Baustelle', en: 'Building site', ru: 'Стройка', uk: 'Будівництво' }, { de: 'Tierheim', en: 'Animal shelter', ru: 'Приют для животных', uk: 'Притулок для тварин' },
      { de: 'Stadtfest', en: 'Town fair', ru: 'Городской праздник', uk: 'Міське свято' }, { de: 'Sprachcafé', en: 'Language café', ru: 'Языковое кафе', uk: 'Мовне кафе' }, { de: 'Postkarte', en: 'Postcard', ru: 'Открытка', uk: 'Листівка' },
      { de: 'Hafen', en: 'Harbour', ru: 'Гавань', uk: 'Гавань' }, { de: 'Baustelle', en: 'Building site', ru: 'Стройка', uk: 'Будівництво' }, { de: 'Rathaus', en: 'Town hall', ru: 'Ратуша', uk: 'Ратуша' }
    ];

    const LANDMARKS = [
      { id: 'ufer', name: { de: 'Rheinpromenade', en: 'Rhine promenade', ru: 'Набережная Рейна', uk: 'Набережна Рейну' } },
      { id: 'markt', name: { de: 'Wochenmarkt', en: 'Weekly market', ru: 'Рынок', uk: 'Ринок' } },
      { id: 'cafe', name: { de: 'Sprachcafé', en: 'Language café', ru: 'Языковое кафе', uk: 'Мовне кафе' } },
      { id: 'park', name: { de: 'Stadtpark', en: 'Town park', ru: 'Городской парк', uk: 'Міський парк' } },
      { id: 'schule', name: { de: 'Schule', en: 'School', ru: 'Школа', uk: 'Школа' } },
      { id: 'tierheim', name: { de: 'Tierheim', en: 'Animal shelter', ru: 'Приют для животных', uk: 'Притулок для тварин' } }
    ];
    // Sticker j belongs to landmark floor(j/2); unlocked at level 2 (even j) and level 4 (odd j).
    const STICKERS = [
      { de: 'Uferbank', en: 'Riverside bench', ru: 'Скамейка у реки', uk: 'Лавка біля річки' }, { de: 'Rheinschiff', en: 'River boat', ru: 'Речной кораблик', uk: 'Річковий кораблик' },
      { de: 'Marktstand', en: 'Market stall', ru: 'Прилавок', uk: 'Прилавок' }, { de: 'Brezel', en: 'Pretzel', ru: 'Брецель', uk: 'Брецель' },
      { de: 'Kaffeetasse', en: 'Coffee cup', ru: 'Чашка кофе', uk: 'Чашка кави' }, { de: 'Wörterbuch', en: 'Dictionary', ru: 'Словарь', uk: 'Словник' },
      { de: 'Ente', en: 'Duck', ru: 'Утка', uk: 'Качка' }, { de: 'Kastanie', en: 'Chestnut tree', ru: 'Каштан', uk: 'Каштан' },
      { de: 'Schulglocke', en: 'School bell', ru: 'Школьный звонок', uk: 'Шкільний дзвоник' }, { de: 'Bücherstapel', en: 'Book pile', ru: 'Стопка книг', uk: 'Стос книжок' },
      { de: 'Hund', en: 'Dog', ru: 'Собака', uk: 'Собака' }, { de: 'Katze', en: 'Cat', ru: 'Кошка', uk: 'Кішка' }
    ];
    const BOTS = [
      { name: 'Mira', color: '#e76f51' }, { name: 'Jonas', color: '#2a9d8f' }, { name: 'Leyla', color: '#8e6bd6' }
    ];
    const EVENTS = [
      { id: 'fest', coins: 120, text: { de: 'Nachbarschaftsfest: +{n} Münzen', en: 'Neighbourhood party: +{n} coins', ru: 'Праздник соседей: +{n} монет', uk: 'Свято сусідів: +{n} монет' } },
      { id: 'lauf', rolls: 2, text: { de: 'Spendenlauf: 2 Würfe gratis', en: 'Charity run: 2 free rolls', ru: 'Благотворительный забег: 2 броска бесплатно', uk: 'Благодійний забіг: 2 кидки безкоштовно' } },
      { id: 'floh', coins: 80, text: { de: 'Flohmarkt am Rhein: +{n} Münzen', en: 'Flea market by the Rhine: +{n} coins', ru: 'Блошиный рынок у Рейна: +{n} монет', uk: 'Блошиний ринок біля Рейну: +{n} монет' } },
      { id: 'pflanz', coins: 60, shield: 1, text: { de: 'Pflanzaktion: +{n} Münzen und ein Schild', en: 'Tree planting day: +{n} coins and a shield', ru: 'Посадка деревьев: +{n} монет и щит', uk: 'Висадка дерев: +{n} монет і щит' } },
      { id: 'chor', coins: 150, text: { de: 'Chorkonzert im Park: +{n} Münzen', en: 'Choir concert in the park: +{n} coins', ru: 'Концерт хора в парке: +{n} монет', uk: 'Концерт хору в парку: +{n} монет' } },
      { id: 'repair', coins: 100, text: { de: 'Repair-Café: +{n} Münzen', en: 'Repair café: +{n} coins', ru: 'Ремонт-кафе: +{n} монет', uk: 'Ремонт-кафе: +{n} монет' } },
      { id: 'buecher', coins: 90, rolls: 1, text: { de: 'Bücherflohmarkt: +{n} Münzen und 1 Wurf', en: 'Book sale: +{n} coins and 1 roll', ru: 'Книжная ярмарка: +{n} монет и 1 бросок', uk: 'Книжковий ярмарок: +{n} монет і 1 кидок' } },
      { id: 'tierheim', coins: 110, text: { de: 'Tag der offenen Tür im Tierheim: +{n} Münzen', en: 'Open day at the animal shelter: +{n} coins', ru: 'День открытых дверей в приюте: +{n} монет', uk: 'День відкритих дверей у притулку: +{n} монет' } }
    ];
    const QUIZ_RIGHT = 150, QUIZ_WRONG = 30;
    const QUIZ = [
      { q: { de: 'Welcher Fluss fließt durch Neuss und Düsseldorf?', en: 'Which river flows past Neuss and Düsseldorf?', ru: 'Какая река течёт через Нойс и Дюссельдорф?', uk: 'Яка річка тече через Нойс і Дюссельдорф?' }, a: [{ de: 'Rhein', en: 'Rhine', ru: 'Рейн', uk: 'Рейн' }, { de: 'Donau', en: 'Danube', ru: 'Дунай', uk: 'Дунай' }, { de: 'Elbe', en: 'Elbe', ru: 'Эльба', uk: 'Ельба' }], ok: 0 },
      { q: { de: 'Wohin gehört eine leere Glasflasche?', en: 'Where does an empty glass bottle go?', ru: 'Куда выбросить пустую стеклянную бутылку?', uk: 'Куди викинути порожню скляну пляшку?' }, a: [{ de: 'Restmüll', en: 'General waste', ru: 'Общий мусор', uk: 'Загальне сміття' }, { de: 'Glascontainer', en: 'Glass container', ru: 'Контейнер для стекла', uk: 'Контейнер для скла' }, { de: 'Biotonne', en: 'Organic bin', ru: 'Органика', uk: 'Органіка' }], ok: 1 },
      { q: { de: 'Wie viele Beine hat eine Biene?', en: 'How many legs does a bee have?', ru: 'Сколько ног у пчелы?', uk: 'Скільки ніг у бджоли?' }, a: [{ de: '4', en: '4', ru: '4', uk: '4' }, { de: '6', en: '6', ru: '6', uk: '6' }, { de: '8', en: '8', ru: '8', uk: '8' }], ok: 1 },
      { q: { de: 'Was ist ein Ehrenamt?', en: 'What is volunteering?', ru: 'Что такое волонтёрство?', uk: 'Що таке волонтерство?' }, a: [{ de: 'Bezahlte Arbeit', en: 'Paid work', ru: 'Оплачиваемая работа', uk: 'Оплачувана робота' }, { de: 'Freiwillige, unbezahlte Hilfe', en: 'Voluntary, unpaid help', ru: 'Добровольная бесплатная помощь', uk: 'Добровільна безоплатна допомога' }, { de: 'Ein Amt im Rathaus', en: 'An office at the town hall', ru: 'Должность в ратуше', uk: 'Посада в ратуші' }], ok: 1 },
      { q: { de: 'Welcher Baum verliert im Winter seine Nadeln?', en: 'Which tree loses its needles in winter?', ru: 'Какое дерево сбрасывает хвою зимой?', uk: 'Яке дерево скидає хвою взимку?' }, a: [{ de: 'Fichte', en: 'Spruce', ru: 'Ель', uk: 'Ялина' }, { de: 'Kiefer', en: 'Pine', ru: 'Сосна', uk: 'Сосна' }, { de: 'Lärche', en: 'Larch', ru: 'Лиственница', uk: 'Модрина' }], ok: 2 },
      { q: { de: 'Welche Nummer hat der Notruf in Deutschland?', en: 'What is the emergency number in Germany?', ru: 'Какой номер экстренной службы в Германии?', uk: 'Який номер екстреної служби в Німеччині?' }, a: [{ de: '110 / 112', en: '110 / 112', ru: '110 / 112', uk: '110 / 112' }, { de: '911', en: '911', ru: '911', uk: '911' }, { de: '999', en: '999', ru: '999', uk: '999' }], ok: 0 },
      { q: { de: 'Was spart Energie zu Hause am meisten?', en: 'What saves the most energy at home?', ru: 'Что больше всего экономит энергию дома?', uk: 'Що найбільше заощаджує енергію вдома?' }, a: [{ de: 'Heizung um 1 °C senken', en: 'Lowering the heating by 1 °C', ru: 'Снизить отопление на 1 °C', uk: 'Знизити опалення на 1 °C' }, { de: 'Licht im Flur ausschalten', en: 'Switching off the hallway light', ru: 'Выключить свет в коридоре', uk: 'Вимкнути світло в коридорі' }, { de: 'Handy seltener laden', en: 'Charging the phone less often', ru: 'Реже заряжать телефон', uk: 'Рідше заряджати телефон' }], ok: 0 },
      { q: { de: 'Welches Tier lebt im Rhein?', en: 'Which animal lives in the Rhine?', ru: 'Какое животное живёт в Рейне?', uk: 'Яка тварина живе в Рейні?' }, a: [{ de: 'Lachs', en: 'Salmon', ru: 'Лосось', uk: 'Лосось' }, { de: 'Delfin', en: 'Dolphin', ru: 'Дельфин', uk: 'Дельфін' }, { de: 'Pinguin', en: 'Penguin', ru: 'Пингвин', uk: 'Пінгвін' }], ok: 0 },
      { q: { de: 'Wer darf in Deutschland bei der Kommunalwahl wählen?', en: 'Who may vote in German local elections?', ru: 'Кто может голосовать на местных выборах в Германии?', uk: 'Хто може голосувати на місцевих виборах у Німеччині?' }, a: [{ de: 'Nur Hausbesitzer', en: 'Only homeowners', ru: 'Только владельцы домов', uk: 'Лише власники будинків' }, { de: 'Deutsche und EU-Bürger ab 16/18', en: 'Germans and EU citizens from 16/18', ru: 'Немцы и граждане ЕС с 16/18 лет', uk: 'Німці та громадяни ЄС від 16/18 років' }, { de: 'Nur Männer', en: 'Only men', ru: 'Только мужчины', uk: 'Лише чоловіки' }], ok: 1 },
      { q: { de: 'Wie oft sollte man eine Vogeltränke im Sommer reinigen?', en: 'How often should a bird bath be cleaned in summer?', ru: 'Как часто летом нужно чистить птичью купальню?', uk: 'Як часто влітку треба чистити пташину купальню?' }, a: [{ de: 'Täglich', en: 'Daily', ru: 'Ежедневно', uk: 'Щодня' }, { de: 'Einmal im Monat', en: 'Once a month', ru: 'Раз в месяц', uk: 'Раз на місяць' }, { de: 'Nie', en: 'Never', ru: 'Никогда', uk: 'Ніколи' }], ok: 0 }
    ];

    // Seeded RNG (mulberry32) with exposed state for save/restore.
    function makeRng(seed) {
      let a = seed >>> 0;
      return {
        next() { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; },
        get state() { return a >>> 0; }, set state(v) { a = v >>> 0; }
      };
    }
    const rollDice = rng => [1 + Math.floor(rng.next() * 6), 1 + Math.floor(rng.next() * 6)];

    // Ring position of tile i on the GRID×GRID board: clockwise from bottom-left.
    function tilePos(i) {
      i = ((i % TILES) + TILES) % TILES; const m = GRID - 1;
      if (i <= m) return { r: m - i, c: 0 };
      if (i <= 2 * m) return { r: 0, c: i - m };
      if (i <= 3 * m) return { r: i - 2 * m, c: m };
      return { r: m, c: 4 * m - i };
    }
    // Move `steps` from pos: new position and laps completed (passing or landing on Start counts).
    function advance(pos, steps) { const raw = pos + steps; return { pos: raw % TILES, laps: Math.floor(raw / TILES) }; }

    // Roll budget {r, t}: +1 per ROLL_REGEN_MS up to ROLL_MAX.
    function rollsAt(rs, now) {
      if (!rs) return { r: ROLL_MAX, t: now };
      if (rs.r >= ROLL_MAX) return { r: ROLL_MAX, t: now };
      const n = Math.max(0, Math.floor((now - rs.t) / ROLL_REGEN_MS)), r = Math.min(ROLL_MAX, rs.r + n);
      return { r, t: r >= ROLL_MAX ? now : rs.t + n * ROLL_REGEN_MS };
    }
    function rollsNextIn(rs, now) { if (!rs || rs.r >= ROLL_MAX) return 0; return Math.max(0, ROLL_REGEN_MS - ((now - rs.t) % ROLL_REGEN_MS)); }

    // Landmark upgrade cost: landmark li (0..5) to reach level lvl+1 (lvl = current level 0..3) in town t.
    function cost(town, li, lvl) { return Math.round((60 + 20 * li) * LEVEL_MULT[lvl] * (1 + TOWN_MULT * town) / 5) * 5; }
    function townDone(lm) { return lm.length === LANDMARKS.length && lm.every(l => l >= LEVELS); }
    function stickerFor(li, lvl) { return lvl === 2 ? li * 2 : lvl === 4 ? li * 2 + 1 : -1; }
    const lapBonus = (town, mult) => Math.round(LAP_BONUS * (1 + TOWN_MULT * town)) * mult;
    const coinGain = (v, mult, blitz, shield) => v * mult * (blitz ? 2 : 1) * (shield ? 2 : 1);

    // Weeks start on Monday 00:00 UTC-ish; good enough for a local leaderboard.
    const WEEK = 7 * 86400000;
    const weekId = now => Math.floor((now + 3 * 86400000) / WEEK);
    const weekFrac = now => ((now + 3 * 86400000) % WEEK) / WEEK;
    // Deterministic bot weekly totals: a seeded base scaled by how much of the week has passed, plus live coins.
    function botWeekly(wk, i, now, live) { const r = makeRng(wk * 31 + i * 7 + 1).next(); return Math.round((150 + r * 900) * (0.1 + 0.9 * weekFrac(now))) + (live || 0); }

    return {
      TILES, GRID, ROLL_MAX, ROLL_REGEN_MS, ROLL_AD, LAP_BONUS, BLITZ_LAPS, BLITZ_MS, PROJECT_GOAL, PROJECT_GIVE, PROJECT_REWARD, PROJECT_ROLLS, SHIELD_MAX, LEVELS, LEVEL_MULT,
      TILES_DEF, TILE_NAMES, LANDMARKS, STICKERS, BOTS, EVENTS, QUIZ, QUIZ_RIGHT, QUIZ_WRONG,
      makeRng, rollDice, tilePos, advance, rollsAt, rollsNextIn, cost, townDone, stickerFor, lapBonus, coinGain, weekId, weekFrac, botWeekly
    };
  })();

  /* =====================================================================
     Art (SVG strings → textures / <img>)
     ===================================================================== */
  const Art = (function () {
    const lg = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
    const rg = (id, a, b, cx = .38, cy = .3, r = .78) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
    const S = (o, w = 2.6) => `stroke="${o}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
    const svg = (defs, body, vb = '0 0 64 64') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><defs>${defs}</defs>${body}</svg>`;
    const hl = (x, y, rx, ry, rot = -30, o = .6) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity="${o}" transform="rotate(${rot} ${x} ${y})"/>`;

    const PAL = [
      { accent: '#f4b942', tint: 0xffffff, name: { de: 'Rheinstadt', en: 'Rhine town', ru: 'Город на Рейне', uk: 'Місто на Рейні' } },
      { accent: '#e76f51', tint: 0xffe2c0, name: { de: 'Herbststadt', en: 'Autumn town', ru: 'Осенний город', uk: 'Осіннє місто' } },
      { accent: '#4ea8de', tint: 0xb8b0f0, name: { de: 'Abendstadt', en: 'Evening town', ru: 'Вечерний город', uk: 'Вечірнє місто' } }
    ];
    const pal = town => PAL[town % PAL.length];

    const TCOL = { start: '#2ebd6b', coin: '#ffc93a', event: '#8e6bd6', project: '#ff8a3d', shield: '#3fa2e8', travel: '#e8503a', bonus: '#ff5d8f' };
    const ICON = {
      start: () => svg(lg('f', '#5ef08f', '#16a34a'), `<path d="M16 58 V8" ${S('#2b3440', 5)}/><path d="M16 58 V8" stroke="#8a94a6" stroke-width="2.4"/><path d="M18 9 H52 L44 21 L52 33 H18Z" fill="url(#f)" ${S('#0e5a2a')}/><path d="M22 13 H44" stroke="#fff" stroke-width="2.4" opacity=".6"/><circle cx="16" cy="7" r="4" fill="#ffd166" ${S('#6b4300', 2)}/>`),
      coin: () => svg(rg('c', '#fff6b8', '#e8a400'), `<ellipse cx="32" cy="46" rx="20" ry="8" fill="#c88a00" ${S('#7a4a00')}/><ellipse cx="32" cy="40" rx="20" ry="8" fill="#e8a400" ${S('#7a4a00')}/><ellipse cx="32" cy="33" rx="20" ry="8" fill="#f4b800" ${S('#7a4a00')}/><circle cx="32" cy="22" r="15" fill="url(#c)" ${S('#7a4a00')}/><circle cx="32" cy="22" r="10" fill="none" stroke="#b37800" stroke-width="2"/><path d="M29 15 h6 l-2 6 h4 l-8 9 l2 -7 h-4z" fill="#b37800"/>${hl(26, 15, 5, 2.4)}`),
      event: () => svg(lg('e', '#ffffff', '#e8e2ff'), `<g transform="rotate(-8 32 32)"><rect x="8" y="14" width="48" height="36" rx="5" fill="url(#e)" ${S('#3b2f8a')}/><path d="M9 16 L32 34 L55 16" fill="none" ${S('#3b2f8a')}/><rect x="40" y="18" width="11" height="13" rx="2" fill="#ff5d8f" ${S('#7a1c40', 1.8)}/></g><circle cx="50" cy="13" r="8" fill="#ffd166" ${S('#6b4300', 2)}/><path d="M50 9 v5 M50 17 v.5" stroke="#6b4300" stroke-width="2.4"/>`),
      project: () => svg(lg('b', '#ffd36b', '#f08a00') + lg('m', '#8b96a8', '#4a5262'), `<path d="M14 58 V12 H50" ${S('#3a4150', 5)}/><path d="M14 58 V12 H50" stroke="#ffb400" stroke-width="2.6"/><path d="M42 12 V24" stroke="#3a4150" stroke-width="2"/><rect x="37" y="24" width="10" height="7" rx="1.5" fill="url(#m)" ${S('#2a2f3a', 1.6)}/>
        <rect x="24" y="36" width="30" height="22" rx="2" fill="url(#b)" ${S('#7a3a00')}/><path d="M24 44 H54 M34 36 V58 M44 36 V58" stroke="#7a3a00" stroke-width="1.6" opacity=".6"/>${hl(30, 39, 4, 1.4, 0)}`),
      shield: () => svg(lg('s', '#7cd0ff', '#1f6fc0'), `<path d="M32 6 L54 14 V30 C54 44 44 54 32 59 C20 54 10 44 10 30 V14Z" fill="url(#s)" ${S('#0f3a6a')}/><path d="M32 6 L54 14 V30 C54 44 44 54 32 59Z" fill="#0f3a6a" opacity=".18"/><path d="M22 31 L29 38 L43 24" fill="none" stroke="#fff" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/>${hl(21, 17, 6, 2.6)}`),
      travel: () => svg(lg('t', '#ff7a5c', '#c0301c'), `<rect x="10" y="10" width="44" height="38" rx="9" fill="url(#t)" ${S('#5a1608')}/><rect x="15" y="16" width="15" height="12" rx="2.4" fill="#bfe6ff" ${S('#5a1608', 2)}/><rect x="34" y="16" width="15" height="12" rx="2.4" fill="#bfe6ff" ${S('#5a1608', 2)}/>
        <rect x="10" y="33" width="44" height="5" fill="#ffd166"/><circle cx="20" cy="43" r="3" fill="#fff6c8"/><circle cx="44" cy="43" r="3" fill="#fff6c8"/><path d="M18 48 L12 58 M46 48 L52 58" ${S('#2b3440', 3)}/><path d="M24 6 H40" ${S('#2b3440', 3)}/>${hl(18, 13, 4, 1.4, 0)}`),
      bonus: () => svg(lg('g', '#ff86b0', '#d6336c') + lg('r', '#ffe27a', '#f0a400'), `<rect x="10" y="28" width="44" height="28" rx="4" fill="url(#g)" ${S('#6e1030')}/><rect x="7" y="20" width="50" height="11" rx="3" fill="url(#g)" ${S('#6e1030')}/><rect x="28" y="20" width="8" height="36" fill="url(#r)" ${S('#7a4a00', 2)}/>
        <path d="M32 20 C24 6 12 10 18 18 C21 21 28 20 32 20 C36 20 43 21 46 18 C52 10 40 6 32 20Z" fill="url(#r)" ${S('#7a4a00', 2)}/>${hl(16, 31, 4, 1.6, 0)}<circle cx="52" cy="12" r="2.4" fill="#fff"/><circle cx="10" cy="14" r="1.8" fill="#fff"/>`)
    };
    // Token "Bohni" — a round bean buddy with a sprout and a scarf (original GoodPlay mascot)
    const token = () => svg(rg('b', '#fff1a8', '#ffb21a', .38, .3, .85) + lg('sc', '#ff6b6b', '#c0301c'),
      `<ellipse cx="32" cy="60" rx="15" ry="3.2" fill="#000" opacity=".18"/><path d="M32 14 Q31 6 36 3" stroke="#2f8a22" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M36 3 C41 0 47 3 45 7 C41 9 37 8 36 3Z" fill="#7ee06a" ${S('#20501a', 1.6)}/>
      <path d="M32 12 C47 12 54 26 54 38 C54 51 44 58 32 58 C20 58 10 51 10 38 C10 26 17 12 32 12Z" fill="url(#b)" ${S('#8a4a00', 2.8)}/>
      <ellipse cx="25" cy="34" rx="4" ry="5" fill="#2b1d14"/><ellipse cx="39" cy="34" rx="4" ry="5" fill="#2b1d14"/><circle cx="26.4" cy="32.2" r="1.6" fill="#fff"/><circle cx="40.4" cy="32.2" r="1.6" fill="#fff"/>
      <ellipse cx="19" cy="41" rx="4" ry="2.4" fill="#ff7a7a" opacity=".55"/><ellipse cx="45" cy="41" rx="4" ry="2.4" fill="#ff7a7a" opacity=".55"/><path d="M28 42 Q32 46 36 42" stroke="#6b2a00" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M12 46 Q32 54 52 46 L52 50 Q32 58 12 50Z" fill="url(#sc)" ${S('#6e1810', 1.8)}/><path d="M42 50 L46 60 L50 58 L47 49Z" fill="url(#sc)" ${S('#6e1810', 1.6)}/>${hl(22, 20, 7, 3.4, -30, .65)}`);
    const pawn = col => svg(rg('p', '#ffffff', col, .38, .25, .9), `<ellipse cx="32" cy="58" rx="14" ry="3.4" fill="#000" opacity=".2"/><path d="M18 56 C18 44 25 40 27 34 H37 C39 40 46 44 46 56Z" fill="url(#p)" ${S('#1a1a2a', 2.4)}/><circle cx="32" cy="24" r="12" fill="url(#p)" ${S('#1a1a2a', 2.4)}/>${hl(27, 19, 4, 2.2)}`);
    const bubble = () => svg(rg('bb', 'rgba(200,240,255,.0)', 'rgba(90,190,255,.55)', .5, .5, .55), `<circle cx="32" cy="32" r="29" fill="url(#bb)" stroke="#dff4ff" stroke-width="2.4"/><path d="M13 23 Q17 11 29 9" stroke="#fff" stroke-width="3.6" fill="none" stroke-linecap="round"/><circle cx="47" cy="46" r="3" fill="#fff" opacity=".7"/>`);
    const coin = () => svg(rg('c', '#fff3b0', '#e8a400', .38, .32), `<circle cx="32" cy="32" r="27" fill="url(#c)" stroke="#8a5a00" stroke-width="3.4"/><circle cx="32" cy="32" r="19" fill="none" stroke="#b37800" stroke-width="2.6" opacity=".7"/><path d="M27 22 h10 l-3 8 h5 l-12 14 l3 -10 h-5z" fill="#b37800" opacity=".75"/><ellipse cx="23" cy="20" rx="7" ry="3.4" fill="#fff" opacity=".7" transform="rotate(-30 23 20)"/>`);
    const diceIco = () => svg(lg('d', '#ffffff', '#dfe5ee'), `<g transform="rotate(-12 32 32)"><rect x="10" y="10" width="44" height="44" rx="11" fill="url(#d)" ${S('#3a4150', 3)}/>${[[22, 22], [42, 22], [32, 32], [22, 42], [42, 42]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.4" fill="#e63946"/>`).join('')}${hl(20, 16, 6, 2.4)}</g>`);

    // Landmarks: viewBox 0 0 200 200, ground line y≈188. Levels add layers.
    const OL = '#3a2410';
    const house = (x, y, w, h, wall, roof, o = OL) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${wall}" ${S(o, 3)}/><path d="M${x - 8} ${y + 2} L${x + w / 2} ${y - h * .55} L${x + w + 8} ${y + 2}Z" fill="${roof}" ${S(o, 3)}/><path d="M${x + 4} ${y + 6} H${x + w * .45}" stroke="#fff" stroke-width="3" opacity=".4" stroke-linecap="round"/>`;
    const win = (x, y, w = 14, h = 16) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#9fd6ff" ${S(OL, 2.4)}/><path d="M${x + w / 2} ${y} V${y + h} M${x} ${y + h / 2} H${x + w}" stroke="#fff8ee" stroke-width="2"/>`;
    const tree = (x, y, s = 1) => `<rect x="${x - 4 * s}" y="${y - 22 * s}" width="${8 * s}" height="${24 * s}" fill="#8a5a33" ${S(OL, 2.4)}/><g stroke="#1d4a18" stroke-width="5">${[[0, -34, 18], [-13, -26, 12], [13, -26, 12]].map(([a, b, r]) => `<circle cx="${x + a * s}" cy="${y + b * s}" r="${r * s}"/>`).join('')}</g><g fill="#56b84a">${[[0, -34, 18], [-13, -26, 12], [13, -26, 12]].map(([a, b, r]) => `<circle cx="${x + a * s}" cy="${y + b * s}" r="${r * s}"/>`).join('')}</g><circle cx="${x - 6 * s}" cy="${y - 40 * s}" r="${5 * s}" fill="#fff" opacity=".3"/>`;
    const lamp = (x, y) => `<circle cx="${x}" cy="${y - 52}" r="14" fill="#ffe27a" opacity=".35"/><rect x="${x - 2.5}" y="${y - 50}" width="5" height="50" fill="#2f5a40" ${S('#14281c', 2)}/><rect x="${x - 7}" y="${y - 62}" width="14" height="14" rx="3" fill="#fff3b0" ${S('#14281c', 2.4)}/>`;
    const flag = (x, y, c) => `<rect x="${x - 1.5}" y="${y - 44}" width="3" height="44" fill="#4a5162"/><path d="M${x + 1.5} ${y - 44} H${x + 24} L${x + 18} ${y - 37} L${x + 24} ${y - 30} H${x + 1.5}Z" fill="${c}" ${S(OL, 2)}/>`;
    const bunting = (x0, x1, y, n) => `<path d="M${x0} ${y} Q${(x0 + x1) / 2} ${y + 14} ${x1} ${y}" stroke="${OL}" stroke-width="1.6" fill="none"/>${Array.from({ length: n }, (_, i) => { const t = (i + .5) / n, x = x0 + (x1 - x0) * t, yy = y + 14 * 4 * t * (1 - t) * .5 * 2 * .5; return `<path d="M${x - 5} ${yy + 1} L${x} ${yy + 11} L${x + 5} ${yy + 1}Z" fill="${['#ff5d8f', '#ffd166', '#5ec8ff', '#7ee06a'][i % 4]}" stroke="${OL}" stroke-width="1"/>`; }).join('')}`;
    const stall = (x, y, c) => `<rect x="${x}" y="${y - 30}" width="44" height="30" fill="#fff8ee" ${S(OL, 2.6)}/><path d="M${x - 4} ${y - 30} H${x + 48} L${x + 44} ${y - 44} H${x}Z" fill="${c}" ${S(OL, 2.6)}/>${[0, 1, 2, 3].map(i => `<path d="M${x + 4 + i * 11} ${y - 44} L${x + i * 12} ${y - 30}" stroke="#fff" stroke-width="5"/>`).join('')}<path d="M${x - 4} ${y - 30} H${x + 48} L${x + 44} ${y - 44} H${x}Z" fill="none" ${S(OL, 2.6)}/>${[0, 1, 2].map(i => `<circle cx="${x + 10 + i * 12}" cy="${y - 20}" r="5" fill="${['#ff4d4d', '#ffb400', '#7ee06a'][i]}" ${S(OL, 1.4)}/>`).join('')}`;
    const ground = (c = '#8fd16f') => `<ellipse cx="100" cy="186" rx="92" ry="14" fill="#000" opacity=".22"/><ellipse cx="100" cy="182" rx="88" ry="13" fill="${c}" ${S('#2d5a1a', 2.6)}/>`;
    const LM_LAYERS = [
      [ // Rheinpromenade
        () => `${ground('#cfc4b4')}<path d="M18 182 Q100 196 182 182 L182 190 Q100 204 18 190Z" fill="#4ea8de" ${S('#174a72', 2)}/><rect x="70" y="160" width="60" height="7" rx="3" fill="#dba061" ${S(OL, 2.4)}/><rect x="70" y="150" width="60" height="7" rx="3" fill="#c98b4a" ${S(OL, 2.4)}/><rect x="74" y="167" width="5" height="12" fill="#4b5563"/><rect x="121" y="167" width="5" height="12" fill="#4b5563"/>`,
        () => `${lamp(40, 180)}${lamp(160, 180)}<path d="M24 170 H176" stroke="${OL}" stroke-width="2"/>${[30, 50, 70, 130, 150, 170].map(x => `<rect x="${x - 1.5}" y="164" width="3" height="14" fill="#4a5162"/>`).join('')}`,
        () => `${house(84, 104, 40, 40, '#fff4e6', '#5ec8ff')}<rect x="96" y="124" width="16" height="20" rx="2" fill="#7a4a2a" ${S(OL, 2)}/><path d="M80 112 H128" stroke="#ffd166" stroke-width="6"/>`,
        () => `<g transform="translate(0 0)"><path d="M120 176 H190 L182 190 H128Z" fill="#e8503a" ${S(OL, 2.6)}/><rect x="134" y="160" width="40" height="16" rx="3" fill="#fff" ${S(OL, 2.4)}/>${[0, 1, 2].map(i => `<circle cx="${142 + i * 12}" cy="168" r="3" fill="#5ec8ff"/>`).join('')}<rect x="150" y="130" width="4" height="30" fill="#4a5162"/><path d="M154 130 L174 140 L154 146Z" fill="#ffd166" ${S(OL, 2)}/></g>${flag(30, 150, '#ff5d8f')}`
      ],
      [ // Wochenmarkt
        () => `${ground('#e4d6bf')}${stall(78, 178, '#ff5d8f')}`,
        () => `${stall(28, 176, '#5ec8ff')}${stall(128, 176, '#7ee06a')}<rect x="66" y="170" width="16" height="12" fill="#c98b4a" ${S(OL, 2)}/><circle cx="70" cy="168" r="4" fill="#ff4d4d"/><circle cx="78" cy="168" r="4" fill="#ffb400"/>`,
        () => `${bunting(20, 180, 112, 10)}<rect x="18" y="108" width="4" height="70" fill="#8a5a33"/><rect x="178" y="108" width="4" height="70" fill="#8a5a33"/>`,
        () => `<path d="M40 104 Q100 30 160 104" fill="none" ${S(OL, 12)}/><path d="M40 104 Q100 30 160 104" fill="none" stroke="#e8c48c" stroke-width="7"/><circle cx="100" cy="62" r="16" fill="#fff" ${S(OL, 3)}/><path d="M100 62 V52 M100 62 H108" stroke="${OL}" stroke-width="2.6"/>${flag(100, 46, '#ffd166')}`
      ],
      [ // Sprachcafé
        () => `${ground()}${house(56, 110, 88, 70, '#fff4e6', '#e8503a')}${win(66, 124)}${win(120, 124)}<rect x="92" y="146" width="18" height="34" rx="3" fill="#7a4a2a" ${S(OL, 2.4)}/>`,
        () => `<path d="M50 138 H150 L144 152 H56Z" fill="#ffd166" ${S(OL, 2.6)}/>${[0, 1, 2, 3, 4].map(i => `<path d="M${58 + i * 20} 152 l10 -14 l10 14" fill="#fff"/>`).join('')}<path d="M50 138 H150 L144 152 H56Z" fill="none" ${S(OL, 2.6)}/>${[34, 166].map(x => `<rect x="${x - 10}" y="168" width="20" height="4" rx="2" fill="#fff" ${S(OL, 1.6)}/><rect x="${x - 1.5}" y="170" width="3" height="12" fill="${OL}"/><path d="M${x - 14} 168 Q${x} 150 ${x + 14} 168" fill="#5ec8ff" ${S(OL, 1.8)}/>`).join('')}`,
        () => `${house(66, 70, 68, 40, '#fff8ee', '#c0301c')}${win(78, 80, 12, 14)}${win(110, 80, 12, 14)}<rect x="62" y="104" width="76" height="8" rx="2" fill="#b8693a" ${S(OL, 2)}/>${[0, 1, 2, 3].map(i => `<circle cx="${70 + i * 20}" cy="102" r="5" fill="${['#ff5d8f', '#ffd166', '#b28dff', '#ff8c42'][i]}" ${S(OL, 1.2)}/>`).join('')}`,
        () => `<rect x="70" y="30" width="60" height="18" rx="5" fill="#fff" ${S(OL, 3)}/><text x="100" y="44" font-family="Arial Black, Arial, sans-serif" font-size="13" font-weight="900" text-anchor="middle" fill="#c0301c">CAFÉ</text>${bunting(40, 160, 132, 9).replace(/#ff5d8f|#5ec8ff|#7ee06a/g, '#ffe27a')}`
      ],
      [ // Stadtpark
        () => `${ground('#7ccf5a')}${tree(60, 178, .9)}${[[120, 176], [140, 182], [104, 184]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#ff5d8f" ${S(OL, 1.2)}/>`).join('')}`,
        () => `${tree(130, 172, 1.5)}<rect x="66" y="166" width="36" height="5" rx="2" fill="#dba061" ${S(OL, 2)}/><rect x="70" y="171" width="4" height="9" fill="#4b5563"/><rect x="94" y="171" width="4" height="9" fill="#4b5563"/>`,
        () => `<ellipse cx="60" cy="176" rx="34" ry="10" fill="#5ec8ff" ${S('#174a72', 2.4)}/><path d="M44 175 q8 -4 16 0 M62 178 q8 -4 16 0" stroke="#fff" stroke-width="2" fill="none"/>${tree(170, 176, .8)}`,
        () => `<path d="M80 150 L100 112 L120 150Z" fill="#e8503a" ${S(OL, 3)}/><rect x="84" y="150" width="4" height="30" fill="#fff8ee" ${S(OL, 1.6)}/><rect x="112" y="150" width="4" height="30" fill="#fff8ee" ${S(OL, 1.6)}/><path d="M78 150 H122" ${S(OL, 4)}/>${flag(100, 112, '#7ee06a')}`
      ],
      [ // Schule
        () => `${ground('#cfc4b4')}<rect x="40" y="130" width="120" height="52" fill="#fff4e6" ${S(OL, 3)}/>`,
        () => `<path d="M30 132 L100 92 L170 132Z" fill="#8a94a6" ${S(OL, 3)}/>${win(52, 142)}${win(76, 142)}${win(110, 142)}${win(134, 142)}<rect x="92" y="152" width="16" height="30" rx="2" fill="#7a4a2a" ${S(OL, 2.4)}/>`,
        () => `<rect x="86" y="58" width="28" height="44" fill="#fff4e6" ${S(OL, 3)}/><path d="M80 60 L100 38 L120 60Z" fill="#c0301c" ${S(OL, 3)}/><circle cx="100" cy="76" r="9" fill="#fff" ${S(OL, 2.4)}/><path d="M100 76 V70 M100 76 H105" stroke="${OL}" stroke-width="2"/>`,
        () => `${flag(166, 130, '#5ec8ff')}<path d="M10 182 L22 140 M46 182 L34 140" ${S(OL, 4)}/><path d="M18 140 H38" ${S(OL, 4)}/><path d="M28 140 V164" stroke="${OL}" stroke-width="1.6"/><rect x="22" y="164" width="12" height="4" fill="#ff5d8f" ${S(OL, 1.4)}/>`
      ],
      [ // Tierheim
        () => `${ground()}<path d="M20 170 H180" stroke="#8a5a33" stroke-width="4"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${24 + i * 19} 184 V160 l3 -4 l3 4 V184" fill="#e9c38c" ${S(OL, 1.6)}/>`).join('')}<path d="M110 178 V150 L126 136 L142 150 V178Z" fill="#e8503a" ${S(OL, 2.6)}/><path d="M120 178 v-14 a6 6 0 0 1 12 0 v14z" fill="#3a2410"/>`,
        () => `${house(30, 116, 70, 56, '#fff8ee', '#8e6bd6')}${win(40, 130)}${win(74, 130)}<rect x="56" y="148" width="18" height="24" rx="2" fill="#7a4a2a" ${S(OL, 2.4)}/>`,
        () => `<g transform="translate(150 176)"><ellipse cx="0" cy="0" rx="14" ry="8" fill="#c98b4a" ${S(OL, 2)}/><circle cx="-13" cy="-8" r="7" fill="#c98b4a" ${S(OL, 2)}/><ellipse cx="-18" cy="-8" rx="3" ry="5" fill="#8a5a33"/><circle cx="-14" cy="-10" r="1.4" fill="${OL}"/><path d="M13 -2 q8 -6 4 -12" stroke="#c98b4a" stroke-width="4" fill="none"/></g><g transform="translate(176 178)"><ellipse cx="0" cy="0" rx="10" ry="7" fill="#9aa5b1" ${S(OL, 2)}/><circle cx="0" cy="-10" r="7" fill="#9aa5b1" ${S(OL, 2)}/><path d="M-6 -15 l1 -6 l4 4 M6 -15 l-1 -6 l-4 4" fill="#9aa5b1" ${S(OL, 1.4)}/></g>`,
        () => `<rect x="36" y="62" width="58" height="26" rx="6" fill="#fff" ${S(OL, 3)}/><path d="M65 82 C52 72 54 64 60 64 C63 64 65 67 65 67 C65 67 67 64 70 64 C76 64 78 72 65 82Z" fill="#ff5d8f" ${S('#7a1c40', 1.6)}/>${tree(176, 160, .75)}`
      ]
    ];
    const landmark = (i, lvl) => svg('', LM_LAYERS[i].slice(0, lvl).map(f => f()).join(''), '0 0 200 200');
    const plot = () => svg('', `<ellipse cx="100" cy="184" rx="80" ry="14" fill="#000" opacity=".2"/><ellipse cx="100" cy="179" rx="76" ry="15" fill="#b08a5a" ${S('#5a3a18', 2.6)}/><ellipse cx="92" cy="176" rx="50" ry="8" fill="#c9a272"/>
      ${[[36,176],[164,176],[70,168],[132,168],[60,188],[140,188]].map(([x,y])=>`<rect x="${x-3}" y="${y-26}" width="6" height="28" rx="2" fill="#c98b4a" ${S(OL, 2)}/>`).join('')}<path d="M36 156 L70 148 L132 148 L164 156 M60 166 L140 166" stroke="#ff8a3d" stroke-width="3.4" fill="none"/><path d="M36 156 L70 148 L132 148 L164 156 M60 166 L140 166" stroke="#fff" stroke-width="3.4" stroke-dasharray="7 7" fill="none"/>
      <rect x="118" y="168" width="22" height="14" rx="2" fill="#d9663a" ${S(OL, 2)}/><rect x="122" y="160" width="22" height="10" rx="2" fill="#e8834f" ${S(OL, 2)}/><circle cx="72" cy="182" r="6" fill="#9aa5b1" ${S(OL, 1.6)}/><circle cx="84" cy="185" r="4" fill="#b8c2cc" ${S(OL, 1.4)}/>`, '0 0 200 200');

    const STICKER_ART = [
      `<rect x="8" y="22" width="24" height="4" rx="1.5" fill="#c98b4a"/><rect x="8" y="16" width="24" height="4" rx="1.5" fill="#dba061"/><rect x="11" y="26" width="2.5" height="8" fill="#4b5563"/><rect x="26" y="26" width="2.5" height="8" fill="#4b5563"/>`,
      `<path d="M6 26h28l-4 7H10z" fill="#e76f51"/><rect x="12" y="18" width="14" height="8" rx="1" fill="#fff"/><rect x="17" y="10" width="3" height="8" fill="#374151"/><path d="M4 33q6 3 12 0t12 0 8 0" stroke="#4ea8de" stroke-width="2" fill="none"/>`,
      `<path d="M6 16h28l-3 16H9z" fill="#fff"/><path d="M4 10h32l-2 7H6z" fill="#e76f51"/><circle cx="15" cy="24" r="3" fill="#f472b6"/><circle cx="24" cy="24" r="3" fill="#fbbf24"/>`,
      `<path d="M20 10c-8 0-12 6-12 11s4 9 7 9 3-5 5-5 2 5 5 5 7-4 7-9-4-11-12-11z" fill="none" stroke="#c98b4a" stroke-width="4"/><circle cx="14" cy="14" r="1" fill="#fff"/><circle cx="26" cy="14" r="1" fill="#fff"/>`,
      `<path d="M8 14h20v12a6 6 0 0 1-6 6h-8a6 6 0 0 1-6-6z" fill="#fff" stroke="#374151" stroke-width="1.8"/><path d="M28 17h3a3 3 0 0 1 0 6h-3" fill="none" stroke="#374151" stroke-width="1.8"/><path d="M14 10q1-2 0-4M20 10q1-2 0-4" stroke="#9ca3af" stroke-width="1.5" fill="none"/>`,
      `<rect x="8" y="8" width="24" height="26" rx="2" fill="#4f46e5"/><rect x="11" y="8" width="18" height="26" fill="#6366f1"/><text x="20" y="25" font-size="10" text-anchor="middle" fill="#fff" font-weight="700" font-family="Arial">Aa</text>`,
      `<ellipse cx="20" cy="26" rx="11" ry="7" fill="#fbbf24"/><circle cx="29" cy="18" r="5" fill="#fbbf24"/><path d="M33 18l4 1-4 2z" fill="#e76f51"/><circle cx="30" cy="17" r="1" fill="#374151"/><path d="M8 32q12 3 24 0" stroke="#4ea8de" stroke-width="2" fill="none"/>`,
      `<rect x="18" y="24" width="4" height="10" fill="#8a5a33"/><circle cx="20" cy="16" r="10" fill="#3f9d4a"/><circle cx="14" cy="20" r="6" fill="#56b25f"/><circle cx="26" cy="20" r="6" fill="#56b25f"/><circle cx="20" cy="22" r="2" fill="#8a5a33"/>`,
      `<path d="M12 28c0-8 3-14 8-14s8 6 8 14z" fill="#f4b942"/><rect x="10" y="28" width="20" height="3" rx="1.5" fill="#d9a02a"/><circle cx="20" cy="33" r="2" fill="#374151"/><path d="M20 14V9" stroke="#374151" stroke-width="2"/>`,
      `<rect x="8" y="26" width="24" height="6" rx="1" fill="#e76f51"/><rect x="10" y="20" width="22" height="6" rx="1" fill="#4ea8de"/><rect x="7" y="14" width="22" height="6" rx="1" fill="#56b25f"/><rect x="11" y="8" width="18" height="6" rx="1" fill="#fbbf24"/>`,
      `<ellipse cx="22" cy="26" rx="11" ry="7" fill="#c98b4a"/><circle cx="11" cy="20" r="6" fill="#c98b4a"/><ellipse cx="6" cy="20" rx="2.5" ry="4" fill="#8a5a33"/><circle cx="9" cy="19" r="1" fill="#374151"/><path d="M33 24q4-4 2-8" stroke="#c98b4a" stroke-width="3" fill="none"/>`,
      `<ellipse cx="20" cy="27" rx="10" ry="7" fill="#9aa5b1"/><circle cx="20" cy="16" r="7" fill="#9aa5b1"/><path d="M14 11l1-5 4 4M26 11l-1-5-4 4" fill="#9aa5b1"/><circle cx="17.5" cy="15" r="1" fill="#374151"/><circle cx="22.5" cy="15" r="1" fill="#374151"/><path d="M30 28q5-3 3-8" stroke="#9aa5b1" stroke-width="3" fill="none"/>`
    ];
    const STK_BG = ['#bfe6ff', '#bfe6ff', '#ffe0ec', '#ffe9b8', '#ffe9d6', '#e3e1ff', '#fff3b0', '#d5f3c8', '#fff1c9', '#e0f2fe', '#f6e3cf', '#ececf2'];
    const sticker = j => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -6 52 52"><circle cx="20" cy="20" r="24" fill="#fff"/><circle cx="20" cy="20" r="20.5" fill="${STK_BG[j]}"/>${STICKER_ART[j]}<ellipse cx="11" cy="7" rx="9" ry="3.4" fill="#fff" opacity=".5" transform="rotate(-25 11 7)"/></svg>`;

    return { pal, PAL, TCOL, ICON, token, pawn, bubble, coin, diceIco, landmark, plot, sticker };
  })();
  const url = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  const UC = {};
  const U = (k, f) => UC[k] || (UC[k] = url(f()));

  /* =====================================================================
     Strings
     ===================================================================== */
  const STR = {
    de: {
      coins: 'Münzen', rolls: 'Würfe', laps: 'Runden', roll: 'Würfeln', mult: 'Einsatz', rolling: 'Die Würfel rollen…', nextRoll: '+1 Wurf in {t}',
      noRolls: 'Keine Würfe mehr', noRollsText: 'Alle 12 Minuten gibt es einen Wurf zurück (max. 30). Mit einer Anzeige sofort +{n}.', adRolls: 'Anzeige ansehen · +{n} Würfe', wait: 'Warten',
      landed: '{tile}', coinsGot: '+{n} Münzen', lap: 'Runde {n} geschafft! +{b} Münzen', doubles: 'Pasch! Der Wurf war gratis.', shield: 'Schild erhalten – die nächste Münzkachel zahlt doppelt.', shieldUsed: 'Schild eingesetzt: ×2!',
      blitz: 'Blitz! 60 Sekunden doppelte Münzen', blitzOn: 'BLITZ ×2', project: 'Stadtprojekt: {n} Münzen gespendet', projectDone: 'Stadtprojekt fertig! +{n} Münzen, +{r} Würfe', projectEmpty: 'Keine Münzen für das Projekt – nächstes Mal!',
      travel: 'Fahrkarte: Wohin soll es gehen?', eventTitle: 'Postkarte aus der Stadt', quizTitle: 'Stadtquiz', quizRight: 'Richtig! +{n} Münzen', quizWrong: 'Leider nicht – trotzdem +{n} Münzen fürs Mitmachen.', ok: 'Super!',
      build: 'Bauen', landmarks: 'Wahrzeichen', level: 'Stufe', upgrade: 'Ausbauen · {n}', maxed: 'Fertig ✓', notEnough: 'Nicht genug Münzen', built: '{name}: Stufe {n}!', landmarkDone: '{name} fertig ausgebaut!', townDone: 'Stadt vollendet!', townNext: 'Weiter zur nächsten Stadt: {name}',
      album: 'Album', albumTitle: 'Sticker-Album', sticker: 'Neuer Sticker: {name}', stickerHint: '{name} · Stufe {n}', albumFull: 'Alle 12 Sticker gesammelt!',
      board: 'Rangliste', boardTitle: 'Rangliste der Woche', you: 'Du', bots: 'Nachbarn spielen mit – alles lokal, keine echten Spieler.',
      town: 'Stadt {n}', rulesHtml: `<p><b>Stadtrunde</b> – würfle dich durch eine kleine Stadt am Rhein und baue sechs Wahrzeichen aus.</p><ul>
        <li><b>Würfeln:</b> Zwei Würfel, deine Figur hüpft entsprechend weiter. 30 Würfe am Tag, +5 pro Stunde; eine Anzeige gibt sofort +15.</li>
        <li><b>Einsatz ×2/×3:</b> kostet 2 bzw. 3 Würfe und vervielfacht die Münzen des Zuges. Es gibt nur Gewinne – nie Verluste.</li>
        <li><b>Felder:</b> Münzen sammeln · Baustelle spendet 50 Münzen ins Stadtprojekt (voll = Bonus) · Postkarte bringt ein Ereignis oder eine Quizfrage · Nachbarschaft gibt ein Schild (nächste Münzkachel ×2) · Bahnhof: Fahrkarte zu einem beliebigen Feld · Start: Rundenbonus.</li>
        <li><b>Blitz:</b> alle 3 Runden 60 Sekunden doppelte Münzen.</li>
        <li><b>Bauen:</b> Sechs Wahrzeichen mit je 4 Stufen. Jede fertige Stufe baut die Stadt in der Mitte aus; Stufe 2 und 4 schenken einen Sticker. Alle sechs fertig = neue Stadt mit neuen Farben.</li>
        <li>Mira, Jonas und Leyla sind lokale Nachbarn (Bots). Keine echten Spieler, keine Käufe, kein Glücksspiel.</li></ul>`
    },
    en: {
      coins: 'Coins', rolls: 'Rolls', laps: 'Laps', roll: 'Roll', mult: 'Stake', rolling: 'The dice are rolling…', nextRoll: '+1 roll in {t}',
      noRolls: 'No rolls left', noRollsText: 'You get one roll back every 12 minutes (max 30). An ad gives +{n} at once.', adRolls: 'Watch an ad · +{n} rolls', wait: 'Wait',
      landed: '{tile}', coinsGot: '+{n} coins', lap: 'Lap {n} done! +{b} coins', doubles: 'Doubles! That roll was free.', shield: 'Shield gained – the next coin tile pays double.', shieldUsed: 'Shield used: ×2!',
      blitz: 'Blitz! 60 seconds of double coins', blitzOn: 'BLITZ ×2', project: 'Town project: {n} coins donated', projectDone: 'Town project complete! +{n} coins, +{r} rolls', projectEmpty: 'No coins for the project – next time!',
      travel: 'Ticket: where to?', eventTitle: 'Postcard from town', quizTitle: 'Town quiz', quizRight: 'Correct! +{n} coins', quizWrong: 'Not quite – still +{n} coins for taking part.', ok: 'Great!',
      build: 'Build', landmarks: 'Landmarks', level: 'Level', upgrade: 'Upgrade · {n}', maxed: 'Done ✓', notEnough: 'Not enough coins', built: '{name}: level {n}!', landmarkDone: '{name} fully built!', townDone: 'Town complete!', townNext: 'On to the next town: {name}',
      album: 'Album', albumTitle: 'Sticker album', sticker: 'New sticker: {name}', stickerHint: '{name} · level {n}', albumFull: 'All 12 stickers collected!',
      board: 'Ranking', boardTitle: 'Weekly ranking', you: 'You', bots: 'Neighbours play along – all local, no real players.',
      town: 'Town {n}', rulesHtml: `<p><b>Town Round</b> – roll your way around a small town on the Rhine and build six landmarks.</p><ul>
        <li><b>Rolling:</b> two dice, your piece hops ahead. 30 rolls a day, +5 per hour; an ad gives +15 at once.</li>
        <li><b>Stake ×2/×3:</b> costs 2 or 3 rolls and multiplies the coins of that move. There are only gains – never losses.</li>
        <li><b>Tiles:</b> collect coins · a building site donates 50 coins to the town project (full = bonus) · a postcard brings an event or a quiz question · neighbours give a shield (next coin tile ×2) · the station sells a ticket to any tile · Start: lap bonus.</li>
        <li><b>Blitz:</b> every 3 laps, 60 seconds of double coins.</li>
        <li><b>Building:</b> six landmarks with 4 levels each. Every level grows the town in the middle; levels 2 and 4 give a sticker. All six done = a new town with new colours.</li>
        <li>Mira, Jonas and Leyla are local neighbours (bots). No real players, no purchases, no gambling.</li></ul>`
    },
    ru: {
      coins: 'Монеты', rolls: 'Броски', laps: 'Круги', roll: 'Бросить', mult: 'Ставка', rolling: 'Кубики катятся…', nextRoll: '+1 бросок через {t}',
      noRolls: 'Броски закончились', noRollsText: 'Каждые 12 минут возвращается один бросок (макс. 30). Реклама даёт сразу +{n}.', adRolls: 'Посмотреть рекламу · +{n} бросков', wait: 'Подождать',
      landed: '{tile}', coinsGot: '+{n} монет', lap: 'Круг {n} пройден! +{b} монет', doubles: 'Дубль! Бросок бесплатно.', shield: 'Щит получен — следующая клетка с монетами платит вдвое.', shieldUsed: 'Щит сработал: ×2!',
      blitz: 'Блиц! 60 секунд двойных монет', blitzOn: 'БЛИЦ ×2', project: 'Городской проект: пожертвовано {n} монет', projectDone: 'Городской проект завершён! +{n} монет, +{r} бросков', projectEmpty: 'Нет монет для проекта — в следующий раз!',
      travel: 'Билет: куда едем?', eventTitle: 'Открытка из города', quizTitle: 'Городская викторина', quizRight: 'Верно! +{n} монет', quizWrong: 'Не совсем — но +{n} монет за участие.', ok: 'Супер!',
      build: 'Строить', landmarks: 'Достопримечательности', level: 'Уровень', upgrade: 'Улучшить · {n}', maxed: 'Готово ✓', notEnough: 'Не хватает монет', built: '{name}: уровень {n}!', landmarkDone: '{name} — построено полностью!', townDone: 'Город завершён!', townNext: 'Дальше — следующий город: {name}',
      album: 'Альбом', albumTitle: 'Альбом наклеек', sticker: 'Новая наклейка: {name}', stickerHint: '{name} · уровень {n}', albumFull: 'Все 12 наклеек собраны!',
      board: 'Рейтинг', boardTitle: 'Рейтинг недели', you: 'Вы', bots: 'Соседи играют вместе с вами — всё локально, без реальных игроков.',
      town: 'Город {n}', rulesHtml: `<p><b>Круг по городу</b> — бросайте кубики, обходите маленький город на Рейне и стройте шесть достопримечательностей.</p><ul>
        <li><b>Броски:</b> два кубика, фигурка прыгает вперёд. 30 бросков в день, +5 в час; реклама даёт сразу +15.</li>
        <li><b>Ставка ×2/×3:</b> стоит 2 или 3 броска и умножает монеты за ход. Только выигрыши — никаких потерь.</li>
        <li><b>Клетки:</b> монеты · стройка жертвует 50 монет в городской проект (полный = бонус) · открытка — событие или вопрос викторины · соседи дают щит (следующая клетка с монетами ×2) · вокзал: билет на любую клетку · старт: бонус за круг.</li>
        <li><b>Блиц:</b> каждые 3 круга — 60 секунд двойных монет.</li>
        <li><b>Стройка:</b> шесть объектов по 4 уровня. Каждый уровень достраивает город в центре; уровни 2 и 4 дарят наклейку. Все шесть готовы — новый город с новыми цветами.</li>
        <li>Мира, Йонас и Лейла — местные соседи (боты). Без реальных игроков, покупок и азарта.</li></ul>`
    },
    uk: {
      coins: 'Монети', rolls: 'Кидки', laps: 'Кола', roll: 'Кинути', mult: 'Ставка', rolling: 'Кубики котяться…', nextRoll: '+1 кидок через {t}',
      noRolls: 'Кидки закінчилися', noRollsText: 'Кожні 12 хвилин повертається один кидок (макс. 30). Реклама дає одразу +{n}.', adRolls: 'Переглянути рекламу · +{n} кидків', wait: 'Почекати',
      landed: '{tile}', coinsGot: '+{n} монет', lap: 'Коло {n} пройдено! +{b} монет', doubles: 'Дубль! Кидок безкоштовний.', shield: 'Щит отримано — наступна клітинка з монетами платить удвічі.', shieldUsed: 'Щит спрацював: ×2!',
      blitz: 'Бліц! 60 секунд подвійних монет', blitzOn: 'БЛІЦ ×2', project: 'Міський проєкт: пожертвовано {n} монет', projectDone: 'Міський проєкт завершено! +{n} монет, +{r} кидків', projectEmpty: 'Немає монет для проєкту — наступного разу!',
      travel: 'Квиток: куди їдемо?', eventTitle: 'Листівка з міста', quizTitle: 'Міська вікторина', quizRight: 'Правильно! +{n} монет', quizWrong: 'Не зовсім — але +{n} монет за участь.', ok: 'Супер!',
      build: 'Будувати', landmarks: 'Памʼятки', level: 'Рівень', upgrade: 'Покращити · {n}', maxed: 'Готово ✓', notEnough: 'Не вистачає монет', built: '{name}: рівень {n}!', landmarkDone: '{name} — збудовано повністю!', townDone: 'Місто завершено!', townNext: 'Далі — наступне місто: {name}',
      album: 'Альбом', albumTitle: 'Альбом наліпок', sticker: 'Нова наліпка: {name}', stickerHint: '{name} · рівень {n}', albumFull: 'Усі 12 наліпок зібрано!',
      board: 'Рейтинг', boardTitle: 'Рейтинг тижня', you: 'Ви', bots: 'Сусіди грають разом із вами — усе локально, без реальних гравців.',
      town: 'Місто {n}', rulesHtml: `<p><b>Коло містом</b> — кидайте кубики, обходьте маленьке місто на Рейні та будуйте шість памʼяток.</p><ul>
        <li><b>Кидки:</b> два кубики, фігурка стрибає вперед. 30 кидків на день, +5 на годину; реклама дає одразу +15.</li>
        <li><b>Ставка ×2/×3:</b> коштує 2 або 3 кидки й множить монети за хід. Лише виграші — жодних втрат.</li>
        <li><b>Клітинки:</b> монети · будівництво жертвує 50 монет у міський проєкт (повний = бонус) · листівка — подія або питання вікторини · сусіди дають щит (наступна клітинка з монетами ×2) · вокзал: квиток на будь-яку клітинку · старт: бонус за коло.</li>
        <li><b>Бліц:</b> кожні 3 кола — 60 секунд подвійних монет.</li>
        <li><b>Будівництво:</b> шість обʼєктів по 4 рівні. Кожен рівень добудовує місто в центрі; рівні 2 і 4 дарують наліпку. Усі шість готові — нове місто з новими кольорами.</li>
        <li>Міра, Йонас і Лейла — місцеві сусіди (боти). Без реальних гравців, покупок і азарту.</li></ul>`
    }
  };
  const STR2 = {
    de: { combo: ['Super!', 'Fantastisch!', 'Unglaublich!'], loading: 'Die Stadt wird aufgebaut…', loadFail: 'Die Grafik konnte nicht geladen werden. Bitte prüfe die Internetverbindung.', retry: 'Nochmal versuchen', tapTile: 'Tippe auf ein Feld, um hinzufahren', projectT: 'Stadtprojekt', bot: 'Bot', next: 'Weiter', prev: 'Zurück', lapWord: 'Runde!', shieldN: 'Schilde', page: 'Seite {n}', tapCollect: 'Einsammeln', blitzLeft: 'Blitz in {n}', doublesT: 'Pasch!', freeRoll: 'Gratiswurf' },
    en: { combo: ['Great!', 'Fantastic!', 'Incredible!'], loading: 'Building the town…', loadFail: 'The graphics could not be loaded. Please check your internet connection.', retry: 'Try again', tapTile: 'Tap a tile to travel there', projectT: 'Town project', bot: 'Bot', next: 'Next', prev: 'Back', lapWord: 'Lap!', shieldN: 'Shields', page: 'Page {n}', tapCollect: 'Collect', blitzLeft: 'Blitz in {n}', doublesT: 'Doubles!', freeRoll: 'Free roll' },
    ru: { combo: ['Супер!', 'Фантастика!', 'Невероятно!'], loading: 'Город строится…', loadFail: 'Не удалось загрузить графику. Проверьте подключение к интернету.', retry: 'Попробовать снова', tapTile: 'Нажмите на клетку, чтобы поехать туда', projectT: 'Городской проект', bot: 'бот', next: 'Дальше', prev: 'Назад', lapWord: 'Круг!', shieldN: 'Щиты', page: 'Страница {n}', tapCollect: 'Забрать', blitzLeft: 'Блиц через {n}', doublesT: 'Дубль!', freeRoll: 'Бесплатный бросок' },
    uk: { combo: ['Супер!', 'Фантастика!', 'Неймовірно!'], loading: 'Місто будується…', loadFail: 'Не вдалося завантажити графіку. Перевірте підключення до інтернету.', retry: 'Спробувати знову', tapTile: 'Натисніть на клітинку, щоб поїхати туди', projectT: 'Міський проєкт', bot: 'бот', next: 'Далі', prev: 'Назад', lapWord: 'Коло!', shieldN: 'Щити', page: 'Сторінка {n}', tapCollect: 'Забрати', blitzLeft: 'Бліц через {n}', doublesT: 'Дубль!', freeRoll: 'Безкоштовний кидок' }
  };
  const STR3 = {
    de: { title: 'Stadtrunde', goal: 'Würfle, sammle Münzen und baue die Stadt aus', turbo: 'Schnell', skipHint: 'Tippen = schneller' },
    en: { title: 'Town Round', goal: 'Roll the dice, collect coins and build up the town', turbo: 'Fast', skipHint: 'Tap = faster' },
    ru: { title: 'Круг по городу', goal: 'Бросай кубики, собирай монеты и отстраивай город', turbo: 'Быстро', skipHint: 'Нажми — быстрее' },
    uk: { title: 'Коло містом', goal: 'Кидай кубики, збирай монети й відбудовуй місто', turbo: 'Швидко', skipHint: 'Торкнись — швидше' }
  };
  ['de', 'en', 'ru', 'uk'].forEach(l => Object.assign(STR[l], STR2[l], STR3[l]));
  // RU/UK noun plurals after numbers (Intl.PluralRules): "1 монета", "3 монеты", "5 монет"
  const PLF = {
    ru: [[/монет(?:а|ы)?/, ['монета', 'монеты', 'монет']], [/брос(?:ок|ка|ков)/, ['бросок', 'броска', 'бросков']], [/кидк(?:ів|и)|кидок/, ['кидок', 'кидки', 'кидків']]],
    uk: [[/монет(?:а|и)?/, ['монета', 'монети', 'монет']], [/кидк(?:ів|и)|кидок/, ['кидок', 'кидки', 'кидків']]]
  };
  function plur(text) {
    const lang = window.LANG; const F = PLF[lang]; if (!F || typeof text !== 'string') return text;
    const pr = new Intl.PluralRules(lang === 'uk' ? 'uk-UA' : 'ru-RU');
    return text.replace(/(\d[\d\u00a0\u202f .]*)\s+([А-Яа-яЁёІіЇїЄєҐґ]+)/g, (m, num, word) => {
      const n = parseInt(num.replace(/\D/g, ''), 10); if (isNaN(n)) return m;
      for (const [re, forms] of F) { const mm = word.match(new RegExp('^(' + re.source + ')$')); if (mm) { const c = pr.select(n); return num.trimEnd() + ' ' + (c === 'one' ? forms[0] : c === 'few' ? forms[1] : forms[2]); } }
      return m;
    });
  }

  /* =====================================================================
     Pro stack loader
     ===================================================================== */
  const LIBS = [
    'https://cdn.jsdelivr.net/npm/pixi.js@8.6.6/dist/pixi.min.js',
    'https://cdn.jsdelivr.net/npm/pixi-filters@6.0.5/dist/pixi-filters.js',
    'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js',
    'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/PixiPlugin.min.js'
  ];
  function loadPro() {
    let p;
    if (Kit.pro) p = Promise.resolve(Kit.pro());
    else if (window.PIXI && window.gsap && PIXI.Application) p = Promise.resolve();
    else if (Kit.loadScripts) p = Kit.loadScripts(LIBS);
    else p = LIBS.reduce((a, u) => a.then(() => Kit.loadScript(u)), Promise.resolve());
    return p.then(() => { if (!window.PIXI || !window.gsap) throw new Error('libs'); if (window.PixiPlugin && !loadPro.reg) { try { gsap.registerPlugin(PixiPlugin); PixiPlugin.registerPIXI(PIXI); } catch (e) { } loadPro.reg = 1; } });
  }
  function loadImg(src) { return new Promise(res => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }

  /* =====================================================================
     Mount
     ===================================================================== */
  function mount(root, ctx) {
    const s0 = Kit.strings(STR), s = (k, p) => plur(s0(k, p));
    const A11Y = ctx.a11y || {};
    const d = ctx.data, Lg = Logic;
    const now = () => Date.now();
    let destroyed = false, busy = false;
    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!destroyed) fn(); }, ms); timers.add(id); return id; };
    const wait = ms => new Promise(res => later(res, ms));
    const fmtT = ms => { const sec = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
    const fmtN = n => Math.round(n).toLocaleString(LOCALE());
    const snd = (n, o) => { try { ctx.sound(n, o); } catch (e) { } };
    const TAG = 'db' + Math.random();
    const rnd = Math.random;

    /* ---------- state (v0.8 save format kept) ---------- */
    let town, pos, coins, laps, lapsSinceBlitz, blitzLeft, blitzUntil, rolls, lm, project, shields, mult, rng, bots, album, week, completions, lapTotal;
    function fresh() {
      town = 0; pos = 0; coins = 120; laps = 0; lapTotal = 0; lapsSinceBlitz = 0; blitzLeft = 0; blitzUntil = 0;
      rolls = { r: Lg.ROLL_MAX, t: now() }; lm = [0, 0, 0, 0, 0, 0]; project = 0; shields = 0; mult = 1; completions = 0;
      rng = Lg.makeRng((now() ^ 0x9E3779B9) >>> 0);
      bots = Lg.BOTS.map((b, i) => ({ pos: (i * 5 + 3) % Lg.TILES, coins: 0 }));
      album = new Array(12).fill(false); week = { id: Lg.weekId(now()), coins: 0 };
    }
    function load() {
      const sv = d.save; if (!sv || !Array.isArray(sv.lm)) return false;
      town = sv.town || 0; pos = (sv.pos || 0) % Lg.TILES; coins = sv.coins || 0; laps = sv.laps || 0; lapTotal = sv.lapTotal || 0; lapsSinceBlitz = sv.lapsSinceBlitz || 0;
      blitzLeft = sv.blitzLeft || 0; blitzUntil = blitzLeft ? now() + blitzLeft : 0;
      rolls = sv.rolls || { r: Lg.ROLL_MAX, t: now() }; lm = sv.lm.slice(0, 6).map(x => Math.max(0, Math.min(Lg.LEVELS, x | 0))); while (lm.length < 6) lm.push(0);
      project = sv.project || 0; shields = sv.shields || 0; mult = [1, 2, 3].includes(sv.mult) ? sv.mult : 1; completions = sv.completions || 0;
      rng = Lg.makeRng(sv.rng != null ? sv.rng : now());
      bots = (sv.bots && sv.bots.length === 3) ? sv.bots : Lg.BOTS.map((b, i) => ({ pos: (i * 5 + 3) % Lg.TILES, coins: 0 }));
      album = (sv.album && sv.album.length === 12) ? sv.album : new Array(12).fill(false);
      week = sv.week || { id: Lg.weekId(now()), coins: 0 };
      return true;
    }
    function save() {
      const wk = Lg.weekId(now()); if (week.id !== wk) { week = { id: wk, coins: 0 }; bots.forEach(b => { b.coins = 0; }); }
      d.save = { town, pos, coins, laps, lapTotal, lapsSinceBlitz, blitzLeft: blitzUntil ? Math.max(0, blitzUntil - now()) : 0, rolls, lm: lm.slice(), project, shields, mult, rng: rng.state, bots: JSON.parse(JSON.stringify(bots)), album: album.slice(), week: Object.assign({}, week), completions };
      d.town = town; d.best = Math.max(d.best || 0, coins); d.v = 9;
      ctx.save();
    }
    const isBlitz = () => blitzUntil > now();
    if (!load()) { fresh(); save(); }

    /* ---------- DOM shell ---------- */
    if (root.clientHeight < 300) root.style.height = Math.max(560, window.innerHeight - root.getBoundingClientRect().top - 8) + 'px';
    root.innerHTML = '';
    const el = document.createElement('div'); el.className = 'db';
    const face = v => { const P = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[v]; return `<span class="db-face db-f${v}">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<i class="${P.includes(k) ? 'on' : ''}"></i>`).join('')}</span>`; };
    el.innerHTML = `
      <div class="db-canvas"></div>
      <div class="db-blitzborder"></div>
      <div class="db-hud">
        <div class="db-top">
          <div class="db-pill db-coins"><img src="${U('coin', Art.coin)}" alt=""><span class="db-odo"></span></div>
          <button class="db-pill db-rolls"><img src="${U('dice', Art.diceIco)}" alt=""><b></b><small></small><span class="db-plus">+</span></button>
          <span class="db-sp"></span>
          <button class="db-rb" data-a="rules" title="${esc(Kit.t('rules'))}">?</button>
        </div>
        <div class="db-sub">
          <div class="db-chip db-laps"><b>🔁 <span></span></b><span class="db-blitzdots"><i></i><i></i><i></i></span></div>
          <div class="db-chip db-proj"><img src="${url(Art.ICON.project())}" alt=""><span class="db-pbar"><i></i></span><small></small></div>
          <div class="db-chip db-shields" hidden><img src="${url(Art.ICON.shield())}" alt=""><b></b></div>
          <div class="db-blitzbadge" hidden><b>${esc(s('blitzOn'))}</b><span></span></div>
        </div>
        <div class="db-town"></div>
        <div class="db-goal">🎯 ${esc(s('goal'))}</div>
        <div class="db-panel">
          <h4>${esc(s('landmarks'))}</h4>
          <div class="db-lms"></div>
        </div>
        <div class="db-ctrl">
          <button class="db-side" data-a="album"><span>📒</span><small>${esc(s('album'))}</small></button>
          <button class="db-side" data-a="board"><span>🏆</span><small>${esc(s('board'))}</small></button>
          <button class="db-wheel" title="${esc(s('mult'))}"><span class="db-wheel-disc"><i>×1</i><i>×2</i><i>×3</i></span><b>×1</b></button>
          <button class="db-roll"><span class="db-roll-top"><img src="${U('dice', Art.diceIco)}" alt=""><b>${esc(s('roll'))}</b></span><small class="db-roll-sub"></small></button>
          <button class="db-side db-buildbtn" data-a="build"><span>🔨</span><small>${esc(s('build'))}</small><em hidden></em></button>
          <button class="db-side db-turbo" data-a="turbo" aria-pressed="false"><span>⏩</span><small>${esc(s('turbo'))}</small></button>
        </div>
        <div class="db-msg" hidden></div>
        <div class="db-banner" hidden></div>
      </div>
      <div class="db-dicestage"><div class="db-dwrap"><div class="db-dshadow"></div><div class="db-tilt"><div class="db-die">${[1, 2, 3, 4, 5, 6].map(face).join('')}</div></div></div><div class="db-dwrap"><div class="db-dshadow"></div><div class="db-tilt"><div class="db-die">${[1, 2, 3, 4, 5, 6].map(face).join('')}</div></div></div></div>
      <div class="db-layer" hidden></div>
      <div class="db-loader"><div class="db-ld-card"><img class="db-ld-tok" src="${U('tok', Art.token)}" alt=""><b>${esc(s('title'))}</b><span>${esc(s('loading'))}</span><span class="db-ld-bar"><i></i></span></div></div>`;
    root.appendChild(el);
    const $ = q => el.querySelector(q);
    const host = $('.db-canvas'), hud = $('.db-hud'), topEl = $('.db-top'), subEl = $('.db-sub'), panel = $('.db-panel'), lmsEl = $('.db-lms'), ctrl = $('.db-ctrl');
    const odo = $('.db-odo'), rollsBtn = $('.db-rolls'), rollBtn = $('.db-roll'), rollSub = $('.db-roll-sub'), wheel = $('.db-wheel'), msgEl = $('.db-msg'), banner = $('.db-banner');
    const diceStage = $('.db-dicestage'), dieWraps = Array.from(el.querySelectorAll('.db-dwrap')), dies = Array.from(el.querySelectorAll('.db-die'));
    const goalEl = $('.db-goal'), turboBtn = $('.db-turbo');
    if (A11Y.big) el.classList.add('db-big'); if (A11Y.hc) el.classList.add('db-hc');
    const layer = $('.db-layer'), loaderEl = $('.db-loader'), townEl = $('.db-town'), blitzBorder = $('.db-blitzborder'), blitzBadge = $('.db-blitzbadge');

    let msgT = 0;
    function msg(text, cls) { msgEl.hidden = false; msgEl.className = 'db-msg' + (cls ? ' ' + cls : ''); msgEl.textContent = text; msgEl.classList.remove('db-in'); void msgEl.offsetWidth; msgEl.classList.add('db-in'); clearTimeout(msgT); msgT = setTimeout(() => msgEl.classList.remove('db-in'), 2600); }
    function shakeEl(n) { n.classList.remove('db-shake'); void n.offsetWidth; n.classList.add('db-shake'); }
    function bump(n) { if (!n) return; n.classList.remove('db-bump'); void n.offsetWidth; n.classList.add('db-bump'); }

    /* ---------- odometer ---------- */
    let odoVal = null;
    function setOdo(v) {
      const str = fmtN(v);
      if (odo.dataset.s !== str) {
        const cols = Array.from(str);
        if (odo.children.length !== cols.length || odo.dataset.len !== String(cols.length)) {
          odo.innerHTML = cols.map(ch => /\d/.test(ch) ? `<span class="db-dg"><span class="db-strip">${'0123456789'.split('').map(n => `<i>${n}</i>`).join('')}</span></span>` : `<span class="db-sep">${ch}</span>`).join('');
          odo.dataset.len = cols.length;
          if (odoVal == null) odo.querySelectorAll('.db-strip').forEach(st => st.style.transition = 'none');
        }
        let k = 0; cols.forEach((ch, i) => { const c = odo.children[i]; if (/\d/.test(ch) && c.classList.contains('db-dg')) { c.firstChild.style.transform = `translateY(${-ch * 10}%)`; c.firstChild.style.transitionDelay = (cols.length - i) * 40 + 'ms'; } k++; });
        if (odoVal == null) requestAnimationFrame(() => odo.querySelectorAll('.db-strip').forEach(st => st.style.transition = ''));
        odo.dataset.s = str;
      }
      odoVal = v;
    }

    /* ---------- Pixi ---------- */
    let app = null, ready = false, P = null;
    const tex = {};
    let L_ = { W: 0, H: 0, wide: false, U: 40, cx: 0, cy: 0, A: { x: 0, y: 0, w: 0, h: 0 } };
    let backC, backSpr, boardRoot, plateG, tilesC, innerSpr, innerMask, lmC, pieceC, fxC, tokenC, tokSpr, tokShadow, shieldSpr;
    const lmSpr = [], ghostSpr = [], tileViews = [], botViews = [];
    const tok = { u: 0, v: 0, h: 0 };
    const camS = { x: 0, y: 0, z: 1, follow: true, punch: 0 };
    let shakeAmt = 0;
    function shake(a) { shakeAmt = Math.max(shakeAmt, a); }
    const to = (t, v) => gsap.to(t, Object.assign({ data: TAG }, v));
    const fromTo = (t, a, b) => gsap.fromTo(t, a, Object.assign({ data: TAG }, b));
    function bakeSVG(svgStr, w, h) { return loadImg(url(svgStr)).then(im => { const c = document.createElement('canvas'); c.width = w; c.height = h; if (im) c.getContext('2d').drawImage(im, 0, 0, w, h); return P.Texture.from(c); }); }
    function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return P.Texture.from(c); }

    // perspective projection of board-plane point (u, v in tile units 0..7) at height h
    const K = .055, SQ = .6;
    function proj(u, v, h = 0) { const X = u - 3.5, Z = v - 3.5, sc = 1 / (1 - K * Z); return { x: L_.cx + X * L_.U * sc, y: L_.cy + Z * L_.U * SQ * sc - h * L_.U * sc, s: sc }; }
    const tileUV = i => { const p = Lg.tilePos(i); return { u: p.c + .5, v: p.r + .5 }; };
    const LM_SPOT = [[1.95, 2.05], [3.5, 1.85], [5.05, 2.05], [1.95, 4.95], [3.5, 5.2], [5.05, 4.95]];
    const BOT_OFF = [[-.22, -.18], [.22, -.18], [0, .22]];

    async function init() {
      try { await loadPro(); } catch (e) { return showRetry(); }
      if (destroyed) return;
      P = PIXI;
      const bar = $('.db-ld-bar i');
      app = new P.Application();
      try { await app.init({ resizeTo: host, backgroundAlpha: 0, antialias: true, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true, powerPreference: 'high-performance' }); } catch (e) { return showRetry(); }
      if (destroyed) { app.destroy(true); return; }
      host.appendChild(app.canvas);
      const jobs = []; let n = 0;
      const T = (k, p) => jobs.push(p.then(t => { tex[k] = t; n++; if (bar) bar.style.width = (n / 40 * 100) + '%'; }));
      Object.keys(Art.ICON).forEach(k => T('t_' + k, bakeSVG(Art.ICON[k](), 128, 128)));
      T('token', bakeSVG(Art.token(), 160, 160)); T('bubble', bakeSVG(Art.bubble(), 160, 160)); T('coin', bakeSVG(Art.coin(), 64, 64)); T('plot', bakeSVG(Art.plot(), 240, 240));
      Lg.BOTS.forEach((b, i) => T('bot' + i, bakeSVG(Art.pawn(b.color), 96, 96)));
      for (let i = 0; i < 6; i++) for (let l = 1; l <= 4; l++) T(`lm${i}_${l}`, bakeSVG(Art.landmark(i, l), 280, 280));
      T('bgW', loadImg('assets/art/diceboard_bg_wide.jpg').then(im => im ? P.Texture.from(im) : null));
      T('bgP', loadImg('assets/art/diceboard_bg_portrait.jpg').then(im => im ? P.Texture.from(im) : null));
      await Promise.all(jobs);
      if (destroyed) return;
      procTex();
      buildWorld();
      ready = true;
      layout(); renderAll(); placeAll(true);
      app.ticker.add(onTick);
      loaderEl.classList.add('db-gone'); later(() => loaderEl.remove(), 600);
    }
    function showRetry() {
      if (destroyed) return;
      if (Kit.fail) { loaderEl.style.display = 'none'; Kit.fail(el, () => { if (destroyed) return; loaderEl.style.display = ''; init(); }); return; }
      loaderEl.innerHTML = `<div class="db-ld-card"><img class="db-ld-tok" src="${U('tok', Art.token)}" alt=""><b>${esc(s('title'))}</b><span>${esc(s('loadFail'))}</span><button class="db-btn3d">${esc(s('retry'))}</button></div>`;
      loaderEl.querySelector('button').addEventListener('click', () => { snd('ui_tap'); loaderEl.innerHTML = `<div class="db-ld-card"><b>${esc(s('title'))}</b><span>${esc(s('loading'))}</span><span class="db-ld-bar"><i></i></span></div>`; init(); });
    }
    function procTex() {
      tex.dot = canvasTex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
      tex.star = canvasTex(64, 64, g => { g.translate(32, 32); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? 11 : 28; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 8; g.fill(); });
      tex.conf = canvasTex(16, 10, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 16, 10); });
      tex.puff = canvasTex(96, 96, g => { for (let i = 0; i < 6; i++) { const x = 30 + Math.cos(i) * 16 + 18, y = 48 + Math.sin(i * 2) * 10, r = 22 + (i % 3) * 6; const rr = g.createRadialGradient(x, y, 0, x, y, r); rr.addColorStop(0, 'rgba(255,255,255,.95)'); rr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); } });
      tex.ring = canvasTex(128, 128, g => { g.strokeStyle = '#fff'; g.lineWidth = 7; g.shadowColor = '#fff'; g.shadowBlur = 10; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke(); });
      tex.rays = canvasTex(256, 256, g => { g.translate(128, 128); for (let i = 0; i < 14; i++) { g.rotate(Math.PI * 2 / 14); const gr = g.createLinearGradient(0, 0, 0, -128); gr.addColorStop(0, 'rgba(255,240,180,.9)'); gr.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(-14, -128); g.lineTo(14, -128); g.closePath(); g.fill(); } });
    }

    function buildWorld() {
      backC = new P.Container(); backSpr = new P.Sprite(); backC.addChild(backSpr); app.stage.addChild(backC);
      boardRoot = new P.Container(); app.stage.addChild(boardRoot);
      plateG = new P.Graphics(); boardRoot.addChild(plateG);
      innerSpr = new P.Sprite(); innerMask = new P.Graphics(); boardRoot.addChild(innerSpr, innerMask); innerSpr.mask = innerMask;
      const innerShade = new P.Graphics(); boardRoot.addChild(innerShade); boardRoot.innerShade = innerShade;
      tilesC = new P.Container(); boardRoot.addChild(tilesC);
      lmC = new P.Container(); lmC.sortableChildren = true; boardRoot.addChild(lmC);
      for (let i = 0; i < 6; i++) { const sp = new P.Sprite(tex.plot); sp.anchor.set(.5, .93); lmC.addChild(sp); lmSpr.push(sp); sp.lvl = -1; const gh = new P.Sprite(tex[`lm${i}_2`]); gh.anchor.set(.5, .93); gh.tint = 0xdde8f4; gh.alpha = .36; lmC.addChild(gh); ghostSpr.push(gh); }
      pieceC = new P.Container(); pieceC.sortableChildren = true; lmC.addChild(pieceC); pieceC.zIndex = 0;
      Lg.BOTS.forEach((b, i) => { const sp = new P.Sprite(tex['bot' + i]); sp.anchor.set(.5, .92); const sh = new P.Sprite(tex.dot); sh.anchor.set(.5); sh.tint = 0x000000; sh.alpha = .3; lmC.addChild(sh); lmC.addChild(sp); botViews.push({ sp, sh, u: 0, v: 0, h: 0 }); });
      tokShadow = new P.Sprite(tex.dot); tokShadow.anchor.set(.5); tokShadow.tint = 0x000000; tokShadow.alpha = .38; lmC.addChild(tokShadow);
      tokenC = new P.Container(); tokSpr = new P.Sprite(tex.token); tokSpr.anchor.set(.5, .93); tokenC.addChild(tokSpr);
      shieldSpr = new P.Sprite(tex.bubble); shieldSpr.anchor.set(.5); shieldSpr.visible = false; tokenC.addChild(shieldSpr);
      lmC.addChild(tokenC);
      fxC = new P.Container(); app.stage.addChild(fxC);
    }

    function drawBoard() {
      const g = plateG; g.clear();
      const quad = (pts, h) => pts.map(([u, v]) => { const p = proj(u, v, h); return [p.x, p.y]; }).flat();
      // island base with thickness
      const isl = [[-.7, -.7], [7.7, -.7], [7.7, 7.7], [-.7, 7.7]];
      g.poly(quad([[-.7, 7.7], [7.7, 7.7], [7.7, 7.7], [-.7, 7.7]].map(x => x), 0)); // noop safety
      g.clear();
      const top = quad(isl, 0), bot = quad(isl, -.55);
      g.poly([top[6], top[7], top[4], top[5], bot[4], bot[5], bot[6], bot[7]]).fill({ color: 0x7a4a24 });
      g.poly([top[2], top[3], top[4], top[5], bot[4], bot[5], bot[2], bot[3]]).fill({ color: 0x5e3818 });
      g.poly([top[0], top[1], top[6], top[7], bot[6], bot[7], bot[0], bot[1]]).fill({ color: 0x5e3818 });
      g.poly([top[6], top[7], top[4], top[5], bot[4] , bot[5] - 0, bot[6], bot[7]]).stroke({ width: 2, color: 0x3a2008, alpha: .6 });
      g.poly(quad([[-.7, 7.2], [7.7, 7.2], [7.7, 7.7], [-.7, 7.7]], 0)).fill({ color: 0x5aa83e });
      g.poly(top).fill({ color: 0x6cc24a }).stroke({ width: 3, color: 0x2d5a1a });
      // road ring
      const ro = quad([[-.28, -.28], [7.28, -.28], [7.28, 7.28], [-.28, 7.28]], 0), ri = quad([[1.12, 1.12], [5.88, 1.12], [5.88, 5.88], [1.12, 5.88]], 0);
      g.poly(ro).fill({ color: 0x5b6274 }); g.poly(ri).cut();
      g.poly(ro).stroke({ width: 3, color: 0xe8e2d4 }); g.poly(ri).stroke({ width: 4, color: 0xe8e2d4 });
      // dashed centre line of the road
      const dash = (u0, v0, u1, v1) => { const n = 14; for (let k = 0; k < n; k += 2) { const a = proj(u0 + (u1 - u0) * k / n, v0 + (v1 - v0) * k / n), b = proj(u0 + (u1 - u0) * (k + 1) / n, v0 + (v1 - v0) * (k + 1) / n); g.moveTo(a.x, a.y).lineTo(b.x, b.y); } };
      dash(.42, .42, 6.58, .42); dash(6.58, .42, 6.58, 6.58); dash(6.58, 6.58, .42, 6.58); dash(.42, 6.58, .42, .42);
      g.stroke({ width: Math.max(1, L_.U * .03), color: 0xfff4c0, alpha: .35 });
      // grass tufts / bushes around the island
      for (let k = 0; k < 28; k++) { const side = k % 4, t = ((k * 37) % 100) / 100, u = side === 0 ? -.5 + t * 8.2 : side === 1 ? 7.5 : side === 2 ? -.5 + t * 8.2 : -.5, v = side === 0 ? -.5 : side === 1 ? -.5 + t * 8.2 : side === 2 ? 7.5 : -.5 + t * 8.2; const p = proj(u, v); g.circle(p.x, p.y - L_.U * .08 * p.s, L_.U * .13 * p.s).fill({ color: k % 3 ? 0x3f9a2c : 0x58b83e }).stroke({ width: 1.5, color: 0x1d4a18 }); }
      // inner town window (crisp art) + soft inner shadow
      const img = tex.bgW || tex.bgP;
      innerMask.clear().poly(ri).fill({ color: 0xffffff });
      if (img) {
        innerSpr.texture = img; const a = proj(1.12, 1.12), b = proj(5.88, 5.88); const w = Math.max(b.x - a.x, 1), h = b.y - a.y;
        const k = Math.max(w * 1.2 / img.width, h * 1.25 / img.height); innerSpr.scale.set(k); innerSpr.anchor.set(.5, .62); innerSpr.position.set((a.x + b.x) / 2, (a.y + b.y) / 2);
        innerSpr.tint = Art.pal(town).tint; innerSpr.visible = true;
      } else innerSpr.visible = false;
      const sh = boardRoot.innerShade; sh.clear();
      if (!img) sh.poly(ri).fill({ color: 0x8fd16f });
      sh.poly(ri).stroke({ width: L_.U * .18, color: 0x000000, alpha: .18 });
      // tiles
      tilesC.removeChildren().forEach(c => c.destroy({ children: true }));
      tileViews.length = 0;
      const order = Lg.TILES_DEF.map((t, i) => i).sort((a, b) => tileUV(a).v - tileUV(b).v);
      order.forEach(i => {
        const def = Lg.TILES_DEF[i], p = Lg.tilePos(i), gap = .07, hgt = .16, corner = p.r % 6 === 0 && p.c % 6 === 0;
        const c = new P.Container(); const tg = new P.Graphics(); c.addChild(tg);
        const col = parseInt(Art.TCOL[def.t].slice(1), 16), dark = shade(col, .62), light = shade(col, 1.25);
        const q = [[p.c + gap, p.r + gap], [p.c + 1 - gap, p.r + gap], [p.c + 1 - gap, p.r + 1 - gap], [p.c + gap, p.r + 1 - gap]];
        const T_ = quad(q, hgt), B_ = quad(q, 0);
        tg.poly([T_[6], T_[7], T_[4], T_[5], B_[4], B_[5], B_[6], B_[7]]).fill({ color: dark });
        if (p.c + .5 < 3.5) tg.poly([T_[2], T_[3], T_[4], T_[5], B_[4], B_[5], B_[2], B_[3]]).fill({ color: shade(col, .5) });
        else tg.poly([T_[0], T_[1], T_[6], T_[7], B_[6], B_[7], B_[0], B_[1]]).fill({ color: shade(col, .5) });
        tg.poly(T_).fill({ color: col }).stroke({ width: 2, color: shade(col, .45) });
        const ins = .12; const Q2 = quad([[p.c + gap + ins, p.r + gap + ins], [p.c + 1 - gap - ins, p.r + gap + ins], [p.c + 1 - gap - ins, p.r + 1 - gap - ins], [p.c + gap + ins, p.r + 1 - gap - ins]], hgt);
        tg.poly(Q2).fill({ color: 0xfff8ea });
        const Q3 = quad([[p.c + gap + .06, p.r + gap + .04], [p.c + 1 - gap - .06, p.r + gap + .04], [p.c + 1 - gap - .2, p.r + gap + .09], [p.c + gap + .2, p.r + gap + .09]], hgt);
        tg.poly(Q3).fill({ color: light, alpha: .7 });
        const ctr = proj(p.c + .5, p.r + .5, hgt);
        const ic = new P.Sprite(tex['t_' + def.t]); ic.anchor.set(.5, .62); const isz = L_.U * ctr.s * (corner ? .78 : .56); ic.width = ic.height = isz; ic.position.set(ctr.x, ctr.y - (def.v ? L_.U * ctr.s * .06 : 0)); c.addChild(ic);
        if (def.v) { const tx = new P.Text({ text: '+' + def.v, style: { fontFamily: 'Segoe UI, system-ui, sans-serif', fontWeight: '900', fontSize: Math.round(L_.U * ctr.s * .2), fill: '#5a3a00', stroke: { color: '#ffffff', width: 3 } } }); tx.anchor.set(.5); tx.position.set(ctr.x, ctr.y + L_.U * ctr.s * .2); tx.scale.y = .9; c.addChild(tx); }
        const glow = new P.Graphics(); glow.poly(T_).fill({ color: 0xffffff }); glow.alpha = 0; glow.blendMode = 'add'; c.addChild(glow);
        tilesC.addChild(c); tileViews[i] = { c, glow, ic, ctr };
      });
      // landmarks
      LM_SPOT.forEach(([u, v], i) => { const p = proj(u, v); const sp = lmSpr[i]; sp.position.set(p.x, p.y); sp.zIndex = v * 10; sp.baseS = L_.U * p.s * 1.9 / 280; sp.scale.set(sp.baseS); sp.spot = { u, v }; const gh = ghostSpr[i]; gh.position.set(p.x, p.y); gh.zIndex = v * 10 + 1; gh.scale.set(sp.baseS); });
      setLandmarks(false);
    }
    function shade(c, f) { let r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255; r = Math.min(255, Math.round(r * f)); g = Math.min(255, Math.round(g * f)); b = Math.min(255, Math.round(b * f)); return (r << 16) | (g << 8) | b; }
    function setLandmarks() { lm.forEach((l, i) => { const sp = lmSpr[i]; if (sp.lvl !== l) { sp.texture = l ? tex[`lm${i}_${l}`] : tex.plot; sp.lvl = l; } sp.alpha = 1; if (ghostSpr[i]) ghostSpr[i].visible = !l; }); }
    function drawBack() {
      const W = L_.W, H = L_.H, img = (W / H < 1 ? tex.bgP : tex.bgW) || tex.bgW || tex.bgP, R = Math.min(app.renderer.resolution, 1.5);
      if (backSpr.texture && backSpr.texture !== P.Texture.EMPTY && backSpr.ownTex) backSpr.texture.destroy(true);
      backSpr.texture = canvasTex(Math.ceil(W * R), Math.ceil(H * R), (g, w, h) => {
        if (img) { const src = img.source.resource; const k = Math.max(w / src.width, h / src.height) * 1.08; g.filter = 'blur(7px) saturate(1.15) brightness(.82)'; g.drawImage(src, (w - src.width * k) / 2, (h - src.height * k) / 2, src.width * k, src.height * k); g.filter = 'none'; }
        else { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9fd8ff'); gr.addColorStop(.5, '#bfe8a8'); gr.addColorStop(1, '#5aa83e'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
        const v = g.createRadialGradient(w / 2, h * .45, Math.min(w, h) * .3, w / 2, h / 2, Math.max(w, h) * .75); v.addColorStop(0, 'rgba(0,10,30,0)'); v.addColorStop(1, 'rgba(0,10,30,.5)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
      });
      backSpr.ownTex = true; backSpr.scale.set(1 / R); backSpr.tint = Art.pal(town).tint;
    }

    /* ---------- layout ---------- */
    function layout() {
      const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
      const wide = W >= 860 && W / H >= 1.1;
      L_.W = W; L_.H = H; L_.wide = wide;
      el.classList.toggle('db-wide', wide); el.classList.toggle('db-narrow', !wide);
      let A;
      const CH = wide ? 170 : 168;
      if (wide) { const pw = Math.min(440, Math.max(350, W * .3)); A = { x: 0, y: 0, w: W - pw, h: H }; place(panel, W - pw + 12, 118, pw - 24, H - 118 - CH - 8); place(topEl, W - pw, 0, pw, 62); place(subEl, W - pw + 12, 64, pw - 24, null); place(ctrl, W - pw + 12, H - CH, pw - 24, CH - 6); }
      else { panel.style.cssText = ''; A = { x: 0, y: 100, w: W, h: H - 100 - CH }; place(topEl, 0, 0, W, 58); place(subEl, 8, 58, W - 16, null); place(ctrl, 0, H - CH, W, CH); }
      L_.A = A;
      // fit the projected board (≈ 8.4 × 6.1 units incl. island, landmarks, thickness)
      // projected extents: near edge is ×1.3 wider (perspective), ≈11 U wide and ≈7.4 U tall incl. landmarks + goal line
      const top = 64, Uw = (A.w - 16) / 11, Uh = (A.h - top) / 7.1;
      L_.U = Math.max(20, Math.min(Uw, Uh, 150));
      L_.cx = A.x + A.w / 2; L_.cy = A.y + top + (A.h - top) / 2 - L_.U * .55;
      townEl.style.left = (A.x + A.w / 2) + 'px'; townEl.style.top = (A.y + 4) + 'px';
      goalEl.style.left = (A.x + A.w / 2) + 'px'; goalEl.style.top = (A.y + 38) + 'px'; goalEl.style.maxWidth = (A.w - 16) + 'px';
      msgEl.style.left = (A.x + A.w / 2) + 'px'; msgEl.style.top = (A.y + A.h - 8) + 'px';
      banner.style.left = (A.x + A.w / 2) + 'px'; banner.style.top = (A.y + 40) + 'px';
      const c = proj(3.5, 3.45, .1); diceStage.style.left = c.x + 'px'; diceStage.style.top = c.y + 'px'; diceStage.style.setProperty('--ds', Math.round(Math.max(64, Math.min(124, Math.min(W, H) * .17))) + 'px');
      if (!ready) return;
      drawBack(); drawBoard(); placeAll(true); renderShield();
    }
    function place(node, x, y, w, h) { node.style.left = Math.round(x) + 'px'; node.style.top = Math.round(y) + 'px'; node.style.width = Math.round(w) + 'px'; if (h != null) node.style.height = Math.round(h) + 'px'; }
    const ro = new ResizeObserver(() => { if (!destroyed) layout(); }); ro.observe(el);

    /* ---------- pieces ---------- */
    function placePiece(view, u, v, h) {
      const p = proj(u, v, h || 0), g = proj(u, v, 0);
      view.sp.position.set(p.x, p.y); view.sp.zIndex = v * 10 + 5;
      view.sh.position.set(g.x, g.y); view.sh.zIndex = v * 10 + 4;
      const sz = L_.U * p.s; view.sp.scale.set(sz * .5 / 96 * (view.sq ? view.sq.x : 1), sz * .5 / 96 * (view.sq ? view.sq.y : 1));
      view.sh.width = sz * .42 * (1 - Math.min(.5, (h || 0) * .5)); view.sh.height = sz * .16 * (1 - Math.min(.5, (h || 0) * .5));
    }
    const tokSq = { x: 1, y: 1 };
    function placeToken() {
      const p = proj(tok.u, tok.v, .16 + tok.h), g = proj(tok.u, tok.v, .16);
      const sz = L_.U * p.s;
      tokenC.position.set(p.x, p.y); tokenC.zIndex = tok.v * 10 + 6;
      tokSpr.scale.set(sz * .74 / 160 * tokSq.x, sz * .74 / 160 * tokSq.y);
      shieldSpr.position.set(0, -sz * .3); shieldSpr.width = shieldSpr.height = sz * .82 * (1 + Math.sin(tAcc * 4) * .03);
      tokShadow.position.set(g.x, g.y); tokShadow.zIndex = tok.v * 10 + 5; const k = 1 - Math.min(.55, tok.h * .6); tokShadow.width = sz * .5 * k; tokShadow.height = sz * .18 * k; tokShadow.alpha = .38 * k;
    }
    function placeAll() {
      if (!ready) return;
      const t = tileUV(pos); tok.u = t.u; tok.v = t.v; tok.h = 0; placeToken();
      bots.forEach((b, i) => { const q = tileUV(b.pos), bv = botViews[i]; bv.u = q.u + BOT_OFF[i][0]; bv.v = q.v + BOT_OFF[i][1]; bv.h = .16; placePiece(bv, bv.u, bv.v, bv.h); });
    }
    function renderShield() { if (!ready) return; shieldSpr.visible = shields > 0; }

    /* ---------- camera ---------- */
    function updCam(dt) {
      const A = L_.A; let tx = 0, ty = 0, tz = 1;
      if (camS.follow) {
        const p = proj(tok.u, tok.v, .5);
        tz = 1 + camS.punch; tx = (A.x + A.w / 2 - p.x) * .04 * camS.punch * 10; ty = 0;
      }
      if (camS.focus) { const f = camS.focus; tz = f.z; const p = proj(f.u, f.v, .6); tx = (A.x + A.w / 2 - p.x); ty = (A.y + A.h / 2 - p.y); }
      const k = Math.min(1, dt / 260);
      camS.x += (tx - camS.x) * k; camS.y += (ty - camS.y) * k; camS.z += (tz - camS.z) * k;
      const cx = A.x + A.w / 2, cy = A.y + A.h / 2;
      boardRoot.pivot.set(cx, cy); boardRoot.position.set(cx + camS.x * camS.z, cy + camS.y * camS.z); boardRoot.scale.set(camS.z);
      backC.position.set(camS.x * .12, camS.y * .12);
    }
    const toScreen = (x, y) => ({ x: boardRoot.position.x + (x - boardRoot.pivot.x) * boardRoot.scale.x, y: boardRoot.position.y + (y - boardRoot.pivot.y) * boardRoot.scale.y });
    const tileScreen = (i, h = .3) => { const t = tileUV(i), p = proj(t.u, t.v, h); return toScreen(p.x, p.y); };

    /* ---------- particles ---------- */
    const parts = [], pool = [];
    function emit(texName, x, y, o) {
      if (parts.length > 360 || !fxC) return null;
      const sp = pool.pop() || new P.Sprite(); sp.texture = tex[texName]; sp.anchor.set(.5); sp.visible = true; sp.alpha = 1; sp.rotation = o.rot || 0;
      sp.tint = o.tint != null ? o.tint : 0xffffff; sp.blendMode = o.add ? 'add' : 'normal'; sp.position.set(x, y);
      const p = { sp, vx: o.vx || 0, vy: o.vy || 0, g: o.g || 0, life: 0, max: o.life || 800, spin: o.spin || 0, s0: o.s0 != null ? o.s0 : .5, s1: o.s1 != null ? o.s1 : 0, drag: o.drag || 0, flip: o.flip, onDie: o.onDie };
      sp.scale.set(p.s0); fxC.addChild(sp); parts.push(p); return p;
    }
    function updParts(dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.life += dt; const k = p.life / p.max;
        if (k >= 1) { p.sp.visible = false; fxC.removeChild(p.sp); pool.push(p.sp); parts.splice(i, 1); if (p.onDie) p.onDie(p.sp.x, p.sp.y); continue; }
        const f = dt / 1000; p.vy += p.g * f; if (p.drag) { p.vx *= 1 - p.drag * f; p.vy *= 1 - p.drag * f; }
        p.sp.x += p.vx * f; p.sp.y += p.vy * f; p.sp.rotation += p.spin * f;
        const sc = p.s0 + (p.s1 - p.s0) * k; p.sp.scale.set(p.flip ? sc * Math.abs(Math.cos(p.life / 90)) + .02 : sc, sc);
        p.sp.alpha = k < .6 ? 1 : 1 - (k - .6) / .4;
      }
    }
    function burst(x, y, o = {}) { const n = o.n || 14, sp = o.speed || 240; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rnd() * .4, v = sp * (.5 + rnd() * .7); emit('star', x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift || 60), g: o.g != null ? o.g : 360, life: 520 + rnd() * 420, s0: (o.size || .4) * (.6 + rnd() * .7), s1: 0, spin: (rnd() - .5) * 8, tint: i % 4 === 0 ? 0xffffff : (o.hue != null ? o.hue : 0xffe27a), add: true, drag: 1.3 }); } }
    function ringBurst(x, y, tint, size = 1) { emit('ring', x, y, { life: 520, s0: .15 * size, s1: 1.1 * size, tint, add: true }); }
    function puffs(x, y, n = 8, spread = 50) { for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2; emit('puff', x + Math.cos(a) * spread * .3, y, { vx: Math.cos(a) * spread * (1 + rnd()), vy: -20 - rnd() * 40, life: 700 + rnd() * 500, s0: .3 + rnd() * .3, s1: .9 + rnd() * .4, tint: 0xf4ead8, drag: 2.2 }); } }
    function confetti(x, y, n = 50, w = 300) { const cols = [0xff6b8a, 0xffd166, 0x5ec8ff, 0x7ee06a, 0xb28dff, 0xff8c42]; for (let i = 0; i < n; i++) emit('conf', x + (rnd() - .5) * w * .3, y, { vx: (rnd() - .5) * w * 2.4, vy: -260 - rnd() * 420, g: 620, life: 1500 + rnd() * 900, s0: .7 + rnd() * .6, s1: .7, spin: (rnd() - .5) * 14, tint: cols[i % cols.length], drag: 1.1, flip: true }); }
    function firework(x, y) {
      const cols = [0xff5d8f, 0xffd166, 0x5ec8ff, 0x7ee06a, 0xb28dff]; const col = cols[Math.floor(rnd() * cols.length)];
      const ty = y - (L_.H * .25 + rnd() * L_.H * .15);
      emit('dot', x, y, { vx: (rnd() - .5) * 60, vy: -(y - ty) / .6, g: 0, life: 600, s0: .35, s1: .2, tint: col, add: true, onDie: (ex, ey) => { snd('pop'); for (let k = 0; k < 26; k++) { const a = k / 26 * Math.PI * 2, v = 160 + rnd() * 90; emit(k % 2 ? 'star' : 'dot', ex, ey, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 140, life: 900 + rnd() * 400, s0: .4, s1: 0, tint: k % 5 ? col : 0xffffff, add: true, drag: 1.6 }); } emit('dot', ex, ey, { life: 250, s0: 1.4, s1: 2.4, tint: col, add: true }); } });
    }
    function announce(text, x, y, o = {}) {
      const fs = Math.round(o.size || Math.max(34, Math.min(70, L_.U * .9)));
      const t = canvasTex(Math.ceil(fs * text.length * .72 + 60), Math.ceil(fs * 1.8), (g, w, h) => {
        g.font = `900 ${fs}px "Segoe UI", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        g.shadowColor = 'rgba(30,10,60,.55)'; g.shadowOffsetY = fs * .08; g.shadowBlur = fs * .12; g.strokeStyle = o.stroke || '#3b1a7a'; g.lineWidth = fs * .22; g.strokeText(text, w / 2, h / 2); g.shadowColor = 'transparent';
        const gr = g.createLinearGradient(0, h * .2, 0, h * .8); gr.addColorStop(0, '#fffbd0'); gr.addColorStop(.5, '#ffd23a'); gr.addColorStop(1, '#ff8a1a'); g.fillStyle = gr; g.fillText(text, w / 2, h / 2);
        g.globalAlpha = .5; g.fillStyle = '#fff'; g.save(); g.beginPath(); g.rect(0, 0, w, h * .45); g.clip(); g.fillText(text, w / 2, h / 2); g.restore();
      });
      const sp = new P.Sprite(t); sp.anchor.set(.5); sp.position.set(x, y); sp.scale.set(.1); sp.alpha = 0; fxC.addChild(sp);
      to(sp, { alpha: 1, duration: .15 }); to(sp.scale, { x: .5, y: .5, duration: .7, ease: 'elastic.out(1, 0.5)' });
      to(sp, { y: y - 50, alpha: 0, duration: .5, delay: o.hold || .95, ease: 'power2.in', onComplete: () => { sp.destroy(); t.destroy(true); } });
    }
    function flySprite(texName, x0, y0, tgt, size, done, o = {}) {
      const sp = new P.Sprite(tex[texName]); sp.anchor.set(.5); sp.width = sp.height = size; sp.position.set(x0, y0); fxC.addChild(sp);
      const k0 = sp.scale.x, mid = { x: (x0 + tgt.x) / 2 + (o.side || 0), y: Math.min(y0, tgt.y) - (o.arc != null ? o.arc : 60) }, st = { t: 0 };
      to(st, { t: 1, duration: o.dur || .55, delay: o.delay || 0, ease: o.ease || 'power1.inOut', onUpdate: () => { const t = st.t, u = 1 - t; sp.x = u * u * x0 + 2 * u * t * mid.x + t * t * tgt.x; sp.y = u * u * y0 + 2 * u * t * mid.y + t * t * tgt.y; sp.scale.set(k0 * (1 + Math.sin(t * Math.PI) * .3) * (1 - t * .3)); sp.rotation = t * 6; }, onComplete: () => { sp.destroy(); done && done(); } });
    }
    const domC = n => { const r = n.getBoundingClientRect(), rr = el.getBoundingClientRect(); return { x: r.left - rr.left + r.width / 2, y: r.top - rr.top + r.height / 2 }; };
    function coinFountain(i, amount) {
      const p = tileScreen(i, .4), tg = domC($('.db-coins img')), n = Math.min(16, 5 + Math.round(amount / 30));
      ringBurst(p.x, p.y, 0xffe27a, L_.U / 70); burst(p.x, p.y, { n: 12, hue: 0xffd34a, speed: 200 });
      for (let k = 0; k < n; k++) {
        const vx = (rnd() - .5) * 260, vy = -340 - rnd() * 260;
        later(() => { const pp = emit('coin', p.x, p.y, { vx, vy, g: 900, life: 520, s0: .45, s1: .45, spin: 0, flip: true }); if (pp) pp.onDie = (x, y) => flySprite('coin', x, y, tg, 24, () => { snd('coin'); bump($('.db-coins')); }, { arc: 40, side: (rnd() - .5) * 80, dur: .45 }); }, k * 45);
      }
    }

    /* ---------- dice (CSS 3D, tumbled with GSAP) ---------- */
    const ROT = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };
    function setDieFace(die, v) { const [rx, ry] = ROT[v]; if (window.gsap) gsap.set(die, { rotationX: rx, rotationY: ry, rotationZ: 0 }); else die.style.transform = 'rotateY(' + ry + 'deg) rotateX(' + rx + 'deg)'; }
    function throwDice(a, b) {
      return new Promise(res => {
        diceStage.classList.add('db-show');
        const ds = parseFloat(getComputedStyle(diceStage).getPropertyValue('--ds')) || 64;
        [a, b].forEach((v, i) => {
          const w = dieWraps[i], die = dies[i], sh = w.querySelector('.db-dshadow'); const [rx, ry] = ROT[v];
          const side = i ? 1 : -1, endX = side * ds * .62, startX = side * ds * 2.6 + (rnd() - .5) * ds;
          gsap.killTweensOf([w, die, sh]);
          const tl = gsap.timeline({ data: TAG }); tl.timeScale(spd());
          tl.set(w, { x: startX, y: ds * 3.2, scale: 1.25 })
            .to(w, { x: endX + side * ds * .2, duration: .55, ease: 'power2.out' }, 0)
            .to(w, { keyframes: [{ y: -ds * 1.6, duration: .22, ease: 'power2.out' }, { y: 0, duration: .2, ease: 'power2.in' }, { y: -ds * .55, duration: .14, ease: 'power2.out' }, { y: 0, duration: .13, ease: 'power2.in' }, { y: -ds * .16, duration: .08 }, { y: 0, duration: .08, ease: 'power2.in' }] }, 0)
            .to(w, { scale: 1, duration: .5, ease: 'power2.out' }, 0)
            .to(w, { x: endX, duration: .3, ease: 'power1.out' }, .55)
            .fromTo(die, { rotationX: rx + 360 * (2 + i) + 40, rotationY: ry - 360 * (2 - i) - 50, rotationZ: side * 200 }, { rotationX: rx, rotationY: ry, rotationZ: 0, duration: .82, ease: 'power3.out' }, 0)
            .fromTo(sh, { scale: .5, opacity: .15 }, { keyframes: [{ scale: .45, opacity: .1, duration: .22 }, { scale: 1, opacity: .45, duration: .2 }, { scale: .7, opacity: .3, duration: .14 }, { scale: 1, opacity: .45, duration: .13 }] }, 0);
          later(() => snd('dice_land', { pan: side * .4 }), (420 + i * 30) / spd()); later(() => snd('dice_land', { pan: side * .4 }), 560 / spd());
        });
        snd('dice_roll'); camS.punch = .05;
        later(() => { if (!ready) return; const c = domC(diceStage); shake(7); camS.punch = .07; ringBurst(c.x, c.y + ds * .3, 0xffffff, ds / 55); burst(c.x, c.y, { n: 18, speed: 300, hue: 0xfff2a0 }); puffs(c.x, c.y + ds * .4, 6, ds * .8); }, 420 / spd());
        later(res, 880 / spd());
      });
    }
    function hideDice() { diceStage.classList.remove('db-show'); }

    /* ---------- rendering ---------- */
    function renderStats() {
      const rs = Lg.rollsAt(rolls, now()); rolls = rs;
      setOdo(coins);
      rollsBtn.querySelector('b').textContent = `${rs.r}/${Lg.ROLL_MAX}`;
      rollsBtn.querySelector('small').textContent = rs.r >= Lg.ROLL_MAX ? '' : fmtT(Lg.rollsNextIn(rs, now()));
      rollsBtn.classList.toggle('db-low', rs.r < 3);
      $('.db-laps span').textContent = lapTotal;
      $('.db-blitzdots').innerHTML = [0, 1, 2].map(k => `<i class="${k < lapsSinceBlitz ? 'on' : ''}"></i>`).join('');
      $('.db-pbar i').style.width = Math.min(100, project / Lg.PROJECT_GOAL * 100) + '%';
      $('.db-proj small').textContent = `${project}/${Lg.PROJECT_GOAL}`;
      const shEl = $('.db-shields'); shEl.hidden = !shields; shEl.querySelector('b').textContent = '×' + shields;
      renderRollBtn(); renderShield();
    }
    function renderRollBtn() {
      const rs = Lg.rollsAt(rolls, now());
      rollBtn.classList.toggle('db-busy', busy);
      rollBtn.classList.toggle('db-dry', rs.r < mult);
      rollSub.textContent = busy ? (skip || turbo ? '⏩' : s('skipHint')) : rs.r >= mult ? (mult > 1 ? `−${mult} 🎲 · ×${mult}` : `${rs.r} 🎲`) : s('nextRoll', { t: fmtT(Lg.rollsNextIn(rs, now())) });
      wheel.querySelector('b').textContent = '×' + mult; wheel.dataset.m = mult;
    }
    function renderGoal() { goalEl.hidden = !(town === 0 && lm.reduce((a, b) => a + b, 0) < 3); }
    function renderTown() { renderGoal(); townEl.innerHTML = `<b>${esc(s('town', { n: town + 1 }))}</b> · ${esc(L(Art.pal(town).name))}`; }
    function renderLandmarks() {
      const cards = Lg.LANDMARKS.map((l, i) => {
        const lvl = lm[i], done = lvl >= Lg.LEVELS, c = done ? 0 : Lg.cost(town, i, lvl), can = !done && coins >= c;
        const st = Lg.stickerFor(i, lvl + 1);
        return `<div class="db-lm${done ? ' db-done' : ''}${can ? ' db-can' : ''}" data-lm="${i}">
          <span class="db-lm-pv"><img src="${U(`lm${i}_${done ? 4 : lvl + 1}`, () => Art.landmark(i, done ? 4 : lvl + 1))}" alt="">${st >= 0 && !done ? `<em title="Sticker"><img src="${U('stk' + st, () => Art.sticker(st))}" alt=""></em>` : ''}</span>
          <span class="db-lm-tx"><b>${esc(L(l.name))}</b><span class="db-pips">${[0, 1, 2, 3].map(k => `<i class="${k < lvl ? 'on' : ''}"></i>`).join('')}</span></span>
          <button class="db-up" data-up="${i}" ${done ? 'disabled' : ''}>${done ? esc(s('maxed')) : `<img src="${U('coin', Art.coin)}" alt="">${fmtN(c)}`}</button></div>`;
      }).join('');
      lmsEl.innerHTML = cards;
      const nCan = Lg.LANDMARKS.filter((l, i) => lm[i] < Lg.LEVELS && coins >= Lg.cost(town, i, lm[i])).length;
      const em = $('.db-buildbtn em'); em.hidden = !nCan; em.textContent = nCan;
      $('.db-buildbtn').classList.toggle('db-glow', nCan > 0);
    }
    function renderBlitz() {
      const on = isBlitz(); blitzBadge.hidden = !on; blitzBorder.classList.toggle('db-on', on);
      if (on) blitzBadge.querySelector('span').textContent = fmtT(blitzUntil - now());
    }
    function renderAll() { renderStats(); renderTown(); renderLandmarks(); renderBlitz(); if (ready) { setLandmarks(); drawBack(); drawBoard(); } }

    /* ---------- ticker ---------- */
    let tAcc = 0, fr = 0, frT = 0, fps = 60;
    function onTick(tk) {
      const dt = Math.min(50, tk.deltaMS); tAcc += dt / 1000; fr++; frT += dt; if (frT > 1000) { fps = fr * 1000 / frT; fr = 0; frT = 0; }
      updParts(dt); updCam(dt);
      camS.punch *= Math.pow(.2, dt / 1000);
      if (shakeAmt > .3) { app.stage.position.set((rnd() - .5) * shakeAmt, (rnd() - .5) * shakeAmt); shakeAmt *= Math.pow(.004, dt / 1000); } else if (app.stage.x || app.stage.y) app.stage.position.set(0, 0);
      ghostSpr.forEach((g, i) => { if (g.visible) g.alpha = .34 + Math.sin(tAcc * 2.2 + i) * .1; });
      if (!tok.hopping) { const b = Math.sin(tAcc * 3); tokSq.x = 1 + b * .025; tokSq.y = 1 - b * .035; }
      placeToken();
      botViews.forEach((bv, i) => { if (!bv.moving) { bv.sq = { x: 1, y: 1 + Math.sin(tAcc * 2.4 + i) * .03 }; placePiece(bv, bv.u, bv.v, bv.h); } });
      lmSpr.forEach((sp, i) => { if (!sp.anim && sp.lvl >= Lg.LEVELS) { sp.scale.set(sp.baseS * (1 + Math.sin(tAcc * 2 + i) * .012)); if (rnd() < .02) { const p = toScreen(sp.x + (rnd() - .5) * sp.width * .6, sp.y - rnd() * sp.height * .8); emit('star', p.x, p.y, { life: 700, s0: .05, s1: .3, tint: 0xfff2a0, add: true, spin: 3 }); } } });
      if (travelPick) tileViews.forEach((tv, i) => { if (Lg.TILES_DEF[i].t !== 'travel') tv.glow.alpha = .18 + Math.sin(tAcc * 6 + i * .4) * .14; });
    }

    /* ---------- rolling ---------- */
    let turbo = !!d.turbo, skip = false;
    const spd = () => (turbo || skip) ? 3 : 1;
    const ws = ms => wait(ms / spd());
    function renderTurbo() { turboBtn.classList.toggle('db-on', turbo); turboBtn.setAttribute('aria-pressed', String(turbo)); }
    el.addEventListener('pointerdown', e => { if (busy && !skip && layer.hidden && !travelPick && !e.target.closest('.db-ctrl, .db-top')) { skip = true; renderRollBtn(); } });
    async function doRoll(forced) {
      if (busy || destroyed || !ready) return false;
      const rs = Lg.rollsAt(rolls, now());
      if (rs.r < mult) { shakeEl(rollBtn); msg(rs.r ? s('nextRoll', { t: fmtT(Lg.rollsNextIn(rs, now())) }) + ' · ×' + mult : s('noRolls'), 'bad'); offerRolls(); return false; }
      rolls = { r: rs.r - mult, t: rs.r >= Lg.ROLL_MAX ? now() : rs.t };
      busy = true; skip = false; renderStats(); closeSheet();
      const [a, b] = forced || Lg.rollDice(rng);
      save(); // the roll counts the moment it is thrown (spent roll + RNG state persisted)
      rollBtn.classList.add('db-press'); later(() => rollBtn.classList.remove('db-press'), 200);
      await throwDice(a, b); if (destroyed) return false;
      if (a === b) { rolls = { r: Math.min(Lg.ROLL_MAX, Lg.rollsAt(rolls, now()).r + mult), t: rolls.t }; const c = domC(diceStage); announce(s('doublesT'), c.x, c.y - 60); msg(s('doubles'), 'good'); snd('combo_voice', { level: 2 }); renderStats(); save(); }
      await ws(250);
      await moveMe(a + b); save(); if (destroyed) return false;
      hideDice();
      await landOn(pos); if (destroyed) return false;
      await moveBots(); if (destroyed) return false;
      busy = false; skip = false; save(); renderStats(); renderLandmarks();
      return true;
    }
    function hop(from, toUV, dur) {
      return new Promise(res => {
        tok.hopping = true; const st = { t: 0 }, u0 = tok.u, v0 = tok.v;
        to(tokSq, { x: .82, y: 1.2, duration: dur * .25, ease: 'power2.out' });
        to(st, { t: 1, duration: dur, ease: 'none', onUpdate: () => { const t = st.t; tok.u = u0 + (toUV.u - u0) * t; tok.v = v0 + (toUV.v - v0) * t; tok.h = Math.sin(t * Math.PI) * .75; },
          onComplete: () => { tok.u = toUV.u; tok.v = toUV.v; tok.h = 0; fromTo(tokSq, { x: 1.3, y: .7 }, { x: 1, y: 1, duration: .32, ease: 'elastic.out(1.2, 0.4)', onComplete: () => { tok.hopping = false; } }); res(); } });
      });
    }
    async function moveMe(steps) {
      for (let k = 0; k < steps; k++) {
        const nx = (pos + 1) % Lg.TILES; pos = nx;
        const last = k === steps - 1;
        await hop(pos, tileUV(pos), (last ? .3 : .21) / spd());
        if (destroyed) return;
        snd('step', { pan: (tok.u - 3.5) / 4 });
        const tv = tileViews[pos]; if (tv) { tv.glow.alpha = .55; to(tv.glow, { alpha: 0, duration: .4 }); }
        const g = tileScreen(pos, .16); puffs(g.x, g.y, last ? 6 : 2, last ? 30 : 14);
        if (pos === 0) await onLap();
        if (last) await ws(120);
      }
    }
    async function onLap() {
      laps++; lapTotal++; lapsSinceBlitz++;
      const b = Lg.lapBonus(town, mult);
      coins += b; week.coins += b;
      snd('win'); coinFountain(0, b);
      const A = L_.A; announce(s('lapWord'), A.x + A.w / 2, A.y + A.h * .3);
      for (let k = 0; k < 5; k++) later(() => firework(A.x + A.w * (.2 + rnd() * .6), A.y + A.h), k * 220);
      later(() => confetti(A.x + A.w / 2, A.y + A.h * .25, 50, A.w * .5), 300);
      msg(s('lap', { n: lapTotal, b: fmtN(b) }), 'good');
      if (lapsSinceBlitz >= Lg.BLITZ_LAPS) { lapsSinceBlitz = 0; blitzUntil = now() + Lg.BLITZ_MS; renderBlitz(); snd('lightning'); later(() => { announce('BLITZ ×2', A.x + A.w / 2, A.y + A.h * .45, { stroke: '#7a4a00' }); }, 700); }
      renderStats();
      save(); await ws(450);
    }
    function earnAt(i, n) { coins += n; week.coins += n; coinFountain(i, n); renderStats(); }
    async function landOn(i) {
      const def = Lg.TILES_DEF[i], tv = tileViews[i];
      snd('tile_click');
      if (tv) { to(tv.glow, { alpha: .7, duration: .1, yoyo: true, repeat: 1 }); fromTo(tv.ic.scale, { x: tv.ic.scale.x * 1.4, y: tv.ic.scale.y * 1.4 }, { x: tv.ic.scale.x, y: tv.ic.scale.y, duration: .6, ease: 'elastic.out(1.2, 0.4)' }); }
      const name = L(Lg.TILE_NAMES[i]);
      if (def.t === 'coin' || def.t === 'bonus') {
        const useShield = shields > 0; if (useShield) shields--;
        const gain = Lg.coinGain(def.v, mult, isBlitz(), useShield);
        if (useShield) { const p = toScreen(tokenC.x, tokenC.y - L_.U * .3); ringBurst(p.x, p.y, 0x9fe0ff, L_.U / 60); snd('bubble_pop'); }
        earnAt(i, gain); if (gain >= 100) shake(gain >= 300 ? 10 : 6); msg(`${name}: ${s('coinsGot', { n: fmtN(gain) })}${useShield ? ' · ' + s('shieldUsed') : ''}${isBlitz() ? ' · ⚡×2' : ''}`, 'good');
        snd(gain >= 200 ? 'coins' : 'coin');
        if (def.t === 'bonus') { const p = tileScreen(i, .4); confetti(p.x, p.y, 40, 200); announce(s('combo')[1], p.x, p.y - 50); snd('win'); }
        else if (gain >= 240) { const p = tileScreen(i, .4); announce(s('combo')[gain >= 480 ? 2 : 0], p.x, p.y - 50); }
        await wait(650);
      } else if (def.t === 'project') {
        const give = Math.min(coins, Lg.PROJECT_GIVE);
        if (give <= 0) { msg(s('projectEmpty')); await wait(300); return; }
        coins -= give; project += give; snd('write');
        const from = domC($('.db-coins img')), tg = domC($('.db-proj img'));
        for (let k = 0; k < 5; k++) flySprite('coin', from.x, from.y, tg, 22, k === 4 ? () => { bump($('.db-proj')); snd('coin'); } : null, { delay: k * .06, arc: 30 });
        msg(s('project', { n: give }), 'accent'); renderStats();
        if (project >= Lg.PROJECT_GOAL) {
          project -= Lg.PROJECT_GOAL;
          await wait(600); earnAt(i, Lg.PROJECT_REWARD * mult); rolls = { r: Math.min(Lg.ROLL_MAX, Lg.rollsAt(rolls, now()).r + Lg.PROJECT_ROLLS), t: rolls.t };
          snd('win_big'); ctx.toast(`🏗️ ${s('projectDone', { n: fmtN(Lg.PROJECT_REWARD * mult), r: Lg.PROJECT_ROLLS })}`, 'good');
          const A = L_.A; confetti(A.x + A.w / 2, A.y + A.h * .3, 60, A.w * .5);
        }
        renderStats(); await wait(500);
      } else if (def.t === 'shield') {
        shields = Math.min(Lg.SHIELD_MAX, shields + 1); snd('shock'); msg(s('shield'), 'accent');
        shieldSpr.visible = true; fromTo(shieldSpr.scale, { x: 0, y: 0 }, { x: shieldSpr.scale.x || 1, y: shieldSpr.scale.y || 1, duration: .6, ease: 'elastic.out(1, 0.5)' });
        const p = toScreen(tokenC.x, tokenC.y - L_.U * .3); ringBurst(p.x, p.y, 0x7cd0ff, L_.U / 50); burst(p.x, p.y, { n: 14, hue: 0x9fe0ff, speed: 180 });
        renderStats(); await wait(600);
      } else if (def.t === 'event') {
        await showEvent(i);
      } else if (def.t === 'travel') {
        await showTravel();
      } else if (def.t === 'start') { msg(name, 'good'); await wait(250); }
    }

    /* ---------- card layer (events, quiz) ---------- */
    function cardLayer(frontHtml, kind) {
      layer.hidden = false;
      layer.innerHTML = `<div class="db-rays"></div><div class="db-card3d db-${kind}"><div class="db-cface db-cback"><img src="${url(Art.ICON.event())}" alt=""><b>${esc(s('title'))}</b></div><div class="db-cface db-cfront">${frontHtml}</div></div>`;
      const card = layer.querySelector('.db-card3d');
      gsap.fromTo(card, { y: 260, rotationY: 0, rotationZ: -14, scale: .5 }, { y: 0, rotationZ: 0, scale: 1, duration: .5, ease: 'back.out(1.6)', data: TAG });
      gsap.to(card, { rotationY: 180, duration: .6, delay: .45, ease: 'power2.inOut', data: TAG, onStart: () => snd('card_flip') });
      gsap.fromTo(layer.querySelector('.db-rays'), { opacity: 0, scale: .4 }, { opacity: 1, scale: 1, duration: .5, delay: .7, data: TAG });
      return card;
    }
    function closeLayer() { return new Promise(r => { const card = layer.querySelector('.db-card3d'); if (!card) { layer.hidden = true; r(); return; } gsap.to(card, { y: -200, scale: .4, opacity: 0, duration: .35, ease: 'power2.in', data: TAG }); gsap.to(layer, { opacity: 0, duration: .35, data: TAG, onComplete: () => { layer.hidden = true; layer.style.opacity = ''; layer.innerHTML = ''; r(); } }); }); }
    function showEvent(i) {
      return new Promise(resolve => {
        const r = rng.next(), k = Math.floor(r * (Lg.EVENTS.length + 2)); save();
        if (k >= Lg.EVENTS.length) return showQuiz(i).then(resolve);
        const ev = Lg.EVENTS[k], c = ev.coins ? ev.coins * mult : 0, text = plur(L(ev.text).replace('{n}', fmtN(c)));
        snd('ui_open');
        const card = cardLayer(`<span class="db-ctag">${esc(s('eventTitle'))}</span><img class="db-cico" src="${url(Art.ICON.bonus())}" alt=""><p>${esc(text)}</p><div class="db-crew">${c ? `<span><img src="${U('coin', Art.coin)}" alt="">+${fmtN(c)}</span>` : ''}${ev.rolls ? `<span>🎲 +${ev.rolls}</span>` : ''}${ev.shield ? `<span><img src="${url(Art.ICON.shield())}" alt="">+${ev.shield}</span>` : ''}</div><button class="db-btn3d">${esc(s('tapCollect'))}</button>`, 'event');
        card.querySelector('button').addEventListener('click', async () => {
          snd('ui_tap'); await closeLayer();
          if (c) earnAt(i, c);
          if (ev.rolls) { rolls = { r: Math.min(Lg.ROLL_MAX, Lg.rollsAt(rolls, now()).r + ev.rolls), t: rolls.t }; bump(rollsBtn); snd('boost'); }
          if (ev.shield) { shields = Math.min(Lg.SHIELD_MAX, shields + ev.shield); }
          msg(text, 'good'); renderStats(); later(resolve, 500);
        }, { once: true });
      });
    }
    function showQuiz(i) {
      return new Promise(resolve => {
        const q = Lg.QUIZ[Math.floor(rng.next() * Lg.QUIZ.length)]; save();
        snd('ui_open');
        const card = cardLayer(`<span class="db-ctag">${esc(s('quizTitle'))}</span><p class="db-q">${esc(L(q.q))}</p><div class="db-opts">${q.a.map((a, k) => `<button class="db-opt" data-i="${k}">${esc(L(a))}</button>`).join('')}</div>`, 'quiz');
        card.querySelectorAll('.db-opt').forEach(b => b.addEventListener('click', () => {
          const k = +b.dataset.i, ok = k === q.ok;
          card.querySelectorAll('.db-opt').forEach(x => { x.disabled = true; if (+x.dataset.i === q.ok) x.classList.add('db-right'); });
          if (!ok) b.classList.add('db-wrong');
          snd(ok ? 'win' : 'ui_error');
          const gain = (ok ? Lg.QUIZ_RIGHT : Lg.QUIZ_WRONG) * mult;
          later(async () => { await closeLayer(); earnAt(i, gain); msg(ok ? s('quizRight', { n: fmtN(gain) }) : s('quizWrong', { n: fmtN(gain) }), ok ? 'good' : 'accent'); later(resolve, 500); }, 900);
        }));
      });
    }
    let travelPick = null;
    function showTravel() {
      return new Promise(resolve => {
        snd('whoosh'); banner.hidden = false; banner.textContent = `🎫 ${s('tapTile')}`; banner.classList.add('db-in');
        camS.follow = false;
        travelPick = async i => {
          travelPick = null; banner.hidden = true; tileViews.forEach(tv => { tv.glow.alpha = 0; });
          snd('whoosh');
          const passed = i < pos; const toUV = tileUV(i);
          tok.hopping = true; const st = { t: 0 }, u0 = tok.u, v0 = tok.v;
          await new Promise(r => to(st, { t: 1, duration: .8, ease: 'power2.inOut', onUpdate: () => { tok.u = u0 + (toUV.u - u0) * st.t; tok.v = v0 + (toUV.v - v0) * st.t; tok.h = Math.sin(st.t * Math.PI) * 2.2; }, onComplete: r }));
          tok.h = 0; tok.hopping = false; fromTo(tokSq, { x: 1.35, y: .65 }, { x: 1, y: 1, duration: .4, ease: 'elastic.out(1.2, 0.4)' });
          const g = tileScreen(i, .16); puffs(g.x, g.y, 8, 36); snd('land');
          pos = i; camS.follow = true;
          if (passed) await onLap();
          if (destroyed) return resolve();
          await landOn(pos); resolve();
        };
      });
    }
    function pickTile(px, py) {
      let best = -1, bd = 1e9;
      for (let i = 0; i < Lg.TILES; i++) { if (Lg.TILES_DEF[i].t === 'travel') continue; const p = tileScreen(i, .16), dd = Math.hypot(p.x - px, p.y - py); if (dd < bd) { bd = dd; best = i; } }
      return bd < L_.U * camS.z * .7 ? best : -1;
    }
    host.addEventListener('pointerdown', e => {
      if (!travelPick) return; const r = el.getBoundingClientRect(); const i = pickTile(e.clientX - r.left, e.clientY - r.top);
      if (i >= 0) travelPick(i); else snd('ui_error');
    });

    async function moveBots() {
      for (let i = 0; i < bots.length; i++) {
        const b = bots[i], steps = Lg.rollDice(rng).reduce((x, y) => x + y, 0);
        const adv = Lg.advance(b.pos, steps); b.pos = adv.pos;
        const def = Lg.TILES_DEF[b.pos]; if (def.v) b.coins += def.v; if (adv.laps) b.coins += Lg.LAP_BONUS;
        const bv = botViews[i], q = tileUV(b.pos), u0 = bv.u, v0 = bv.v, u1 = q.u + BOT_OFF[i][0], v1 = q.v + BOT_OFF[i][1], st = { t: 0 };
        bv.moving = true;
        await new Promise(r => to(st, { t: 1, duration: .32 / spd(), ease: 'power1.inOut', onUpdate: () => { bv.u = u0 + (u1 - u0) * st.t; bv.v = v0 + (v1 - v0) * st.t; bv.h = .16 + Math.sin(st.t * Math.PI) * 1; bv.sq = { x: 1, y: 1 }; placePiece(bv, bv.u, bv.v, bv.h); }, onComplete: r }));
        bv.h = .16; bv.moving = false; placePiece(bv, bv.u, bv.v, bv.h);
        if (destroyed) return;
      }
    }
    function offerRolls() {
      snd('ui_error');
      const m = UI.modal({
        title: s('noRolls'),
        html: `<div class="db-mdl"><img src="${U('dice', Art.diceIco)}" alt=""><p>${esc(s('noRollsText', { n: Lg.ROLL_AD }))}</p><p class="small muted db-next">${esc(s('nextRoll', { t: fmtT(Lg.rollsNextIn(rolls, now())) }))}</p></div>`,
        actions: [{ label: s('wait'), cls: 'btn-ghost' }, { label: `▶ ${s('adRolls', { n: Lg.ROLL_AD })}`, cls: 'btn-ad', async onClick() { const ok = await ctx.ad(); if (ok && !destroyed) { rolls = { r: Math.min(Lg.ROLL_MAX, Lg.rollsAt(rolls, now()).r + Lg.ROLL_AD), t: now() }; save(); renderStats(); snd('boost'); bump(rollsBtn); if (ready) { const p = domC(rollsBtn); burst(p.x, p.y, { n: 16, g: 0, lift: 0 }); } } } }]
      });
      m.actions.classList.add('stack');
    }

    /* ---------- controls ---------- */
    rollBtn.addEventListener('click', () => { if (!busy) { snd('ui_tap'); doRoll(); return; } if (!skip) { skip = true; renderRollBtn(); } shakeEl(rollBtn); snd('ui_toggle'); });
    rollsBtn.addEventListener('click', () => { snd('ui_tap'); const rs = Lg.rollsAt(rolls, now()); if (rs.r < Lg.ROLL_MAX) offerRolls(); else msg(`🎲 ${rs.r}/${Lg.ROLL_MAX}`); });
    let wheelRot = 0;
    wheel.addEventListener('click', () => {
      if (busy) return; mult = mult % 3 + 1; wheelRot -= 120; wheel.querySelector('.db-wheel-disc').style.transform = `rotate(${wheelRot}deg)`;
      snd('ui_toggle'); save(); renderRollBtn(); bump(wheel.querySelector('b'));
    });
    topEl.addEventListener('click', e => { const b = e.target.closest('[data-a="rules"]'); if (b) { snd('ui_tap'); Kit.rules(Kit.t('rules'), s('rulesHtml')); } });
    ctrl.addEventListener('click', e => {
      const b = e.target.closest('[data-a]'); if (!b) return; snd('ui_tap');
      if (b.dataset.a === 'turbo') { turbo = !turbo; d.turbo = turbo; ctx.save(); renderTurbo(); return; }
      if (b.dataset.a === 'album') openAlbum(); else if (b.dataset.a === 'board') openBoard(); else if (b.dataset.a === 'build') toggleSheet();
    });
    function toggleSheet() { if (L_.wide) return; el.classList.toggle('db-sheet-open'); snd(el.classList.contains('db-sheet-open') ? 'ui_open' : 'ui_close'); }
    function closeSheet() { el.classList.remove('db-sheet-open'); }
    panel.addEventListener('click', e => { if (e.target === panel && !L_.wide) closeSheet(); });

    /* ---------- building ---------- */
    lmsEl.addEventListener('click', e => { const b = e.target.closest('[data-up]'); if (!b) return; upgrade(+b.dataset.up, b); });
    function upgrade(i, btn) {
      const lvl = lm[i]; if (lvl >= Lg.LEVELS) return false;
      const c = Lg.cost(town, i, lvl);
      if (coins < c) { msg(s('notEnough'), 'bad'); snd('ui_error'); if (btn) bump(btn); return false; }
      coins -= c; lm[i] = lvl + 1;
      const name = L(Lg.LANDMARKS[i].name);
      snd('special_create'); renderStats(); renderLandmarks();
      if (!L_.wide) closeSheet();
      renderGoal();
      if (ready) riseLandmark(i);
      msg(s('built', { name, n: lm[i] }), 'good');
      const st = Lg.stickerFor(i, lm[i]);
      if (st >= 0 && !album[st]) { album[st] = true; later(() => stickerPop(st), 1500); }
      if (lm.every(l => l >= 1)) ctx.badge('diceboard_landmark6');
      let stars = 0, finished = false;
      if (lm[i] >= Lg.LEVELS) { completions++; stars += 6; }
      if (Lg.townDone(lm)) { finished = true; stars += 30; ctx.badge('diceboard_town'); }
      save();
      if (stars) later(() => {
        if (destroyed) return;
        const nextName = L(Art.pal(town + 1).name);
        Kit.result(ctx, {
          result: 'win', title: finished ? s('townDone') : s('landmarkDone', { name }),
          lines: finished ? [L(Art.pal(town).name), s('townNext', { name: nextName })] : [`${s('level')} ${Lg.LEVELS}/${Lg.LEVELS}`],
          stars, againLabel: Kit.t('next'),
          onAgain() { if (finished) nextTown(); }
        });
      }, st >= 0 ? 3200 : 2000);
      return true;
    }
    function riseLandmark(i) {
      const sp = lmSpr[i]; camS.focus = { u: sp.spot.u, v: sp.spot.v - .3, z: L_.wide ? 1.35 : 1.9 };
      sp.anim = true;
      later(() => {
        snd('whoosh');
        to(sp.scale, { y: 0, x: sp.baseS * 1.1, duration: .22, ease: 'power2.in', onComplete: () => {
          sp.texture = tex[`lm${i}_${lm[i]}`]; sp.lvl = lm[i]; ghostSpr[i].visible = false;
          fromTo(sp.scale, { x: sp.baseS * .6, y: 0 }, { x: sp.baseS, y: sp.baseS, duration: .9, ease: 'elastic.out(1, 0.45)', onComplete: () => { sp.anim = false; } });
          const p = toScreen(sp.x, sp.y); puffs(p.x, p.y, 14, L_.U * camS.z * .7); snd('land');
          later(() => { const q = toScreen(sp.x, sp.y - sp.height * .5); burst(q.x, q.y, { n: 22, speed: 260 }); ringBurst(q.x, q.y, 0xffe27a, L_.U / 45); announce(s('combo')[Math.min(2, lm[i] - 2 < 0 ? 0 : lm[i] - 2)], q.x, q.y - 40); if (lm[i] >= Lg.LEVELS) { snd('levelup'); const r = new P.Sprite(tex.rays); r.anchor.set(.5); r.blendMode = 'add'; r.position.set(q.x, q.y); r.scale.set(.2); r.alpha = .9; fxC.addChildAt(r, 0); to(r.scale, { x: L_.U / 70, y: L_.U / 70, duration: .5, ease: 'back.out(2)' }); to(r, { rotation: 1.5, duration: 1.8 }); to(r, { alpha: 0, delay: 1.3, duration: .5, onComplete: () => r.destroy() }); } else snd('star', { i: lm[i] - 1 }); }, 250);
        } });
      }, 600);
      later(() => { camS.focus = null; }, 2400);
    }
    function stickerPop(st) {
      snd('gem');
      layer.hidden = false;
      layer.innerHTML = `<div class="db-rays"></div><div class="db-stickerpop"><img src="${U('stk' + st, () => Art.sticker(st))}" alt=""><b>${esc(s('sticker', { name: L(Lg.STICKERS[st]) }))}</b><small>${album.filter(Boolean).length}/12</small></div>`;
      const sp = layer.querySelector('.db-stickerpop');
      gsap.fromTo(sp, { scale: 0, rotation: -30 }, { scale: 1, rotation: 0, duration: .7, ease: 'elastic.out(1, 0.5)', data: TAG });
      gsap.fromTo(layer.querySelector('.db-rays'), { opacity: 0 }, { opacity: 1, duration: .4, data: TAG });
      const close = () => { layer.removeEventListener('click', close); closeLayer(); if (album.every(Boolean)) later(() => ctx.toast(`🎉 ${s('albumFull')}`, 'good'), 400); };
      layer.addEventListener('click', close); later(() => { if (layer.querySelector('.db-stickerpop')) close(); }, 2600);
    }
    function nextTown() {
      town++; lm = [0, 0, 0, 0, 0, 0]; project = 0; save();
      snd('levelup'); const A = L_.A; confetti(A.x + A.w / 2, A.y + A.h * .3, 80, A.w * .6);
      for (let k = 0; k < 6; k++) later(() => firework(A.x + A.w * (.15 + rnd() * .7), A.y + A.h), k * 200);
      renderAll();
    }

    /* ---------- album (a book with page flips) & leaderboard ---------- */
    let spread = 0;
    function pageHtml(li) {
      if (li < 0 || li > 5) return `<div class="db-page db-blank"></div>`;
      return `<div class="db-page"><h5>${esc(L(Lg.LANDMARKS[li].name))}</h5><div class="db-pstk">${[0, 1].map(k => { const j = li * 2 + k, lvl = k ? 4 : 2; return `<div class="db-slot${album[j] ? ' on' : ''}">${album[j] ? `<img src="${U('stk' + j, () => Art.sticker(j))}" alt="">` : `<span>?</span>`}<b>${esc(album[j] ? L(Lg.STICKERS[j]) : s('stickerHint', { name: L(Lg.LANDMARKS[li].name), n: lvl }))}</b></div>`; }).join('')}</div><small class="db-pn">${li + 1}</small></div>`;
    }
    function openAlbum() {
      layer.hidden = false; layer.style.opacity = '';
      layer.innerHTML = `<div class="db-bookwrap"><div class="db-booktitle">📒 ${esc(s('albumTitle'))} · ${album.filter(Boolean).length}/12</div><div class="db-book"><div class="db-left"></div><div class="db-right"></div></div>
        <div class="db-booknav"><button class="db-btn3d db-ghost" data-n="-1">‹ ${esc(s('prev'))}</button><span class="db-dots"></span><button class="db-btn3d db-ghost" data-n="1">${esc(s('next'))} ›</button></div><button class="db-x" aria-label="${esc(Kit.t('close'))}">✕</button></div>`;
      const book = layer.querySelector('.db-book'), left = book.querySelector('.db-left'), right = book.querySelector('.db-right');
      const draw = () => { left.innerHTML = pageHtml(spread * 2); right.innerHTML = pageHtml(spread * 2 + 1); layer.querySelector('.db-dots').innerHTML = [0, 1, 2].map(k => `<i class="${k === spread ? 'on' : ''}"></i>`).join(''); };
      draw();
      gsap.fromTo(layer.querySelector('.db-bookwrap'), { y: 80, opacity: 0, scale: .85 }, { y: 0, opacity: 1, scale: 1, duration: .45, ease: 'back.out(1.6)', data: TAG });
      snd('ui_open');
      let flipping = false;
      const flip = dir => {
        const ns = spread + dir; if (ns < 0 || ns > 2 || flipping) return; flipping = true; snd('card_flip');
        const leaf = document.createElement('div'); leaf.className = 'db-leaf' + (dir < 0 ? ' db-back' : '');
        leaf.innerHTML = dir > 0 ? `<div class="db-lf db-lf-front">${pageHtml(spread * 2 + 1)}</div><div class="db-lf db-lf-back">${pageHtml(ns * 2)}</div>` : `<div class="db-lf db-lf-front">${pageHtml(spread * 2)}</div><div class="db-lf db-lf-back">${pageHtml(ns * 2 + 1)}</div>`;
        book.appendChild(leaf);
        if (dir > 0) right.innerHTML = pageHtml(ns * 2 + 1); else left.innerHTML = pageHtml(ns * 2);
        gsap.fromTo(leaf, { rotationY: 0 }, { rotationY: dir > 0 ? -180 : 180, duration: .7, ease: 'power2.inOut', data: TAG, onComplete: () => { leaf.remove(); spread = ns; draw(); flipping = false; } });
      };
      layer.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', () => flip(+b.dataset.n)));
      let sx = null; book.addEventListener('pointerdown', e => { sx = e.clientX; }); book.addEventListener('pointerup', e => { if (sx != null && Math.abs(e.clientX - sx) > 30) flip(e.clientX < sx ? 1 : -1); sx = null; });
      layer.querySelector('.db-x').addEventListener('click', () => { snd('ui_close'); gsap.to(layer.querySelector('.db-bookwrap'), { y: 60, opacity: 0, duration: .25, data: TAG, onComplete: () => { layer.hidden = true; layer.innerHTML = ''; } }); });
    }
    function openBoard() {
      const wk = Lg.weekId(now());
      const rows = [{ name: s('you'), coins: week.id === wk ? week.coins : 0, color: '#4f46e5', me: true }]
        .concat(Lg.BOTS.map((b, i) => ({ name: `${b.name} (${s('bot')})`, coins: Lg.botWeekly(wk, i, now(), bots[i].coins), color: b.color, bot: true })))
        .sort((a, b) => b.coins - a.coins);
      UI.modal({
        title: s('boardTitle'),
        html: `<div class="db-rank">${rows.map((r, i) => `<div class="db-rrow${r.me ? ' db-me' : ''}"><span class="db-rpos">${['🥇', '🥈', '🥉', '4.'][i]}</span><img class="db-rpiece" src="${r.me ? U('tok', Art.token) : url(Art.pawn(r.color))}" alt=""><b>${esc(r.name)}</b>${r.bot ? '<span class="db-bottag">BOT</span>' : ''}<span class="db-rcoins">🪙 ${fmtN(r.coins)}</span></div>`).join('')}</div><p class="small muted" style="margin:10px 0 0">${esc(s('bots'))}</p>`,
        actions: [{ label: Kit.t('close'), cls: 'btn-primary' }]
      });
    }

    /* ---------- ticking / pause ---------- */
    let iv = null, pausedBlitz = 0;
    function tick() {
      if (destroyed) return;
      renderRollBtn(); renderBlitz();
      const rs = Lg.rollsAt(rolls, now()); if (rs.r !== rolls.r) rolls = rs;
      rollsBtn.querySelector('b').textContent = `${rs.r}/${Lg.ROLL_MAX}`; rollsBtn.querySelector('small').textContent = rs.r >= Lg.ROLL_MAX ? '' : fmtT(Lg.rollsNextIn(rs, now()));
      if (blitzUntil && blitzUntil <= now()) { blitzUntil = 0; renderBlitz(); save(); }
      const nx = document.querySelector('.db-next'); if (nx) nx.textContent = s('nextRoll', { t: fmtT(Lg.rollsNextIn(rolls, now())) });
    }
    function startTick() { if (!iv) iv = setInterval(tick, 1000); }
    function stopTick() { if (iv) { clearInterval(iv); iv = null; } }
    const onVis = () => {
      if (document.hidden) { stopTick(); pausedBlitz = blitzUntil ? Math.max(0, blitzUntil - now()) : 0; save(); if (app && app.ticker) app.ticker.stop(); }
      else { if (pausedBlitz) { blitzUntil = now() + pausedBlitz; pausedBlitz = 0; } tick(); startTick(); if (app && app.ticker) app.ticker.start(); }
    };
    document.addEventListener('visibilitychange', onVis);

    /* ---------- start ---------- */
    dies.forEach((die, i) => setDieFace(die, 1 + Math.floor(Math.random() * 6)));
    wheel.querySelector('.db-wheel-disc').style.transform = `rotate(${-(mult - 1) * 120}deg)`; wheelRot = -(mult - 1) * 120;
    renderStats(); renderTown(); renderLandmarks(); renderBlitz(); renderTurbo(); layout();
    startTick(); init();

    root.__game = {
      logic: Lg,
      state: () => ({ town, pos, coins, laps: lapTotal, lapsSinceBlitz, blitz: isBlitz(), rolls: Lg.rollsAt(rolls, now()).r, lm: lm.slice(), project, shields, mult, album: album.slice(), bots: JSON.parse(JSON.stringify(bots)), week: Object.assign({}, week), rng: rng.state, busy, ready }),
      roll: (a, b) => doRoll(a && b ? [a, b] : null),
      travel: async i => { if (busy) return false; busy = true; const u = tileUV(i); pos = i; await hop(pos, u, .4); await landOn(pos); busy = false; save(); renderStats(); return true; },
      upgrade: i => upgrade(i),
      setMult: m => { mult = m; wheelRot = -(m - 1) * 120; wheel.querySelector('.db-wheel-disc').style.transform = `rotate(${wheelRot}deg)`; renderRollBtn(); },
      win() { for (let i = 0; i < 6; i++) if (lm[i] < Lg.LEVELS) { coins += Lg.cost(town, i, lm[i]); return upgrade(i); } return false; },
      complete() { for (let i = 0; i < 5; i++) { if (lm[i] < Lg.LEVELS) { if (lm[i] < 2) album[Lg.stickerFor(i, 2)] = true; album[Lg.stickerFor(i, 4)] = true; completions++; } lm[i] = Lg.LEVELS; } while (lm[5] < Lg.LEVELS - 1) lm[5]++; if (ready) setLandmarks(); renderLandmarks(); coins += Lg.cost(town, 5, lm[5]); return upgrade(5); },
      give(kind, n = 100) { if (kind === 'coins') { coins += n; week.coins += n; } else if (kind === 'rolls') rolls = { r: Math.max(0, Math.min(Lg.ROLL_MAX, Lg.rollsAt(rolls, now()).r + n)), t: now() }; save(); renderStats(); renderLandmarks(); },
      blitz() { blitzUntil = now() + Lg.BLITZ_MS; renderBlitz(); },
      reset() { fresh(); save(); renderAll(); placeAll(true); },
      levelSelect(t) { town = Math.max(0, t | 0); lm = [0, 0, 0, 0, 0, 0]; save(); renderAll(); },
      album: () => openAlbum(),
      fps: () => Math.round(fps),
      layout: () => Object.assign({}, L_)
    };

    return {
      destroy() {
        if (busy) { try { save(); } catch (e) { } }
        destroyed = true; stopTick(); ro.disconnect(); clearTimeout(msgT);
        document.removeEventListener('visibilitychange', onVis);
        timers.forEach(id => clearTimeout(id)); timers.clear();
        if (window.gsap) gsap.globalTimeline.getChildren(true, true, false).forEach(t => { if (t.data === TAG) t.kill(); });
        if (app) { try { app.ticker.remove(onTick); app.destroy(true, { children: true, texture: true, textureSource: true }); } catch (e) { } app = null; }
        delete root.__game;
      }
    };
  }

  /* =====================================================================
     Card art
     ===================================================================== */
  const dieSvg = (x, y, v, s, rot) => {
    const pip = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[v];
    return `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="${-s / 2 + 2}" y="${-s / 2 + 5}" width="${s}" height="${s}" rx="${s * .22}" fill="#000" opacity=".25"/><rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" rx="${s * .22}" fill="#fff" stroke="#c9d1dc" stroke-width="1.5"/><rect x="${-s / 2 + 3}" y="${-s / 2 + 2}" width="${s - 6}" height="${s * .32}" rx="${s * .18}" fill="#fff" opacity=".8"/>${pip.map(([a, b]) => `<circle cx="${a * s * .26}" cy="${b * s * .26}" r="${s * .09}" fill="#e63946"/>`).join('')}</g>`;
  };
  function thumb() {
    return `<image href="assets/art/diceboard_bg_wide.jpg" x="0" y="-10" width="160" height="100" preserveAspectRatio="xMidYMid slice"/><rect width="160" height="80" fill="#0a1a30" opacity=".15"/>
      ${[0, 1, 2, 3, 4].map(i => `<g transform="translate(${10 + i * 28} 54)"><rect width="24" height="20" rx="4" fill="${['#2ebd6b', '#ffc93a', '#8e6bd6', '#ffc93a', '#ff8a3d'][i]}" stroke="#2a1a0a" stroke-width="1.4"/><rect x="3" y="3" width="18" height="12" rx="2" fill="#fff8ea"/></g>`).join('')}
      <image href="${U('tok', Art.token)}" x="58" y="26" width="36" height="36"/>${dieSvg(118, 26, 5, 24, -12)}${dieSvg(142, 36, 3, 20, 14)}`;
  }
  function art() {
    return `<svg viewBox="0 0 320 170" xmlns="http://www.w3.org/2000/svg">
      <image href="assets/art/diceboard_bg_wide.jpg" x="0" y="-10" width="320" height="190" preserveAspectRatio="xMidYMid slice"/>
      <defs><linearGradient id="dbAg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1a30" stop-opacity="0"/><stop offset="1" stop-color="#0a1a30" stop-opacity=".45"/></linearGradient></defs><rect width="320" height="170" fill="url(#dbAg)"/>
      <path d="M20 160 L60 118 H260 L300 160Z" fill="#5b6274" stroke="#e8e2d4" stroke-width="2"/>
      ${[0, 1, 2, 3, 4, 5, 6].map(i => { const x0 = 26 + i * 39.4, x1 = x0 + 36; return `<path d="M${x0} 156 L${x0 + 14 - i * 1} 124 H${x1 + 8 - i * 2} L${x1} 156Z" fill="${['#2ebd6b', '#ffc93a', '#8e6bd6', '#ffc93a', '#ff8a3d', '#ffc93a', '#3fa2e8'][i]}" stroke="#2a1a0a" stroke-width="1.6"/><path d="M${x0 + 5} 150 L${x0 + 16 - i} 130 H${x1 + 3 - i * 2} L${x1 - 4} 150Z" fill="#fff8ea"/>`; }).join('')}
      <image href="${U('tok', Art.token)}" x="98" y="84" width="58" height="58"/>
      ${dieSvg(232, 74, 6, 44, -14)}${dieSvg(276, 100, 4, 38, 16)}
      <text x="16" y="26" font-family="Segoe UI, system-ui, sans-serif" font-size="16" font-weight="900" fill="#fff" stroke="#1b2a3a" stroke-width="3.6" paint-order="stroke">Stadtrunde</text>
    </svg>`;
  }

  Games.register({
    id: 'diceboard', icon: '🎲', partner: 'p6', tier: 'top', cat: 'casual', isNew: true, fullscreen: true,
    name: { de: 'Stadtrunde', en: 'Town Round', ru: 'Круг по городу', uk: 'Коло містом' },
    tagline: { de: 'Würfeln, Münzen sammeln und sechs Wahrzeichen der Stadt ausbauen.', en: 'Roll, collect coins and build six town landmarks.', ru: 'Бросай кубики, собирай монеты и строй шесть достопримечательностей.', uk: 'Кидай кубики, збирай монети й будуй шість памʼяток.' },
    kicker: { de: 'Würfel & Bauen', en: 'Dice & build', ru: 'Кубики и стройка', uk: 'Кубики та будова' },
    badges: [
      { id: 'diceboard_landmark6', icon: '🏗️', name: { de: 'Sechs Baustellen', en: 'Six building sites', ru: 'Шесть строек', uk: 'Шість будівництв' } },
      { id: 'diceboard_town', icon: '🏙️', name: { de: 'Stadt vollendet', en: 'Town complete', ru: 'Город завершён', uk: 'Місто завершено' } }
    ],
    thumb, art, mount,
    logic: Logic
  });
})();
