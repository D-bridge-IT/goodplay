// Stadtrunde — roll-and-move board game around a stylised small town on the Rhine.
// 24 looping tiles, two tumbling dice, coins, town projects, positive event cards, six landmarks with
// four upgrade levels, a deterministic sticker album, local neighbour bots and a weekly leaderboard.
// Original GoodPlay IP for the Sprachcafé partner; genre mechanics only, no gambling, no losses.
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
     Art: tile icons, pieces, stickers, town scene
     ===================================================================== */
  const Art = (function () {
    const PAL = [
      { sky: ['#bfe3ff', '#eef8ff'], ground: ['#a7dc8c', '#5fb04e'], water: '#4ea8de', path: '#e8dcc6', roof: '#e76f51', wall: '#fff4e6', accent: '#f4b942', name: { de: 'Rheinstadt', en: 'Rhine town', ru: 'Город на Рейне', uk: 'Місто на Рейні' } },
      { sky: ['#ffd9b3', '#fff1e0'], ground: ['#e3c36a', '#b98a3c'], water: '#3b8fc4', path: '#f1e4cf', roof: '#8e6bd6', wall: '#fff8ee', accent: '#e76f51', name: { de: 'Herbststadt', en: 'Autumn town', ru: 'Осенний город', uk: 'Осіннє місто' } },
      { sky: ['#5b6bb5', '#c7b4e8'], ground: ['#7fc9a4', '#3f8f6f'], water: '#2f6fa8', path: '#e2d6f5', roof: '#f4b942', wall: '#f6f0ff', accent: '#4ea8de', name: { de: 'Abendstadt', en: 'Evening town', ru: 'Вечерний город', uk: 'Вечірнє місто' } }
    ];
    const pal = town => PAL[town % PAL.length];

    const tileIcon = {
      start: `<path d="M12 34V8" stroke="#374151" stroke-width="2.4" stroke-linecap="round"/><path d="M13 9h16l-4 6 4 6H13z" fill="#16a34a"/>`,
      coin: `<ellipse cx="20" cy="27" rx="12" ry="5" fill="#d9a02a"/><ellipse cx="20" cy="23" rx="12" ry="5" fill="#f1b31c"/><ellipse cx="20" cy="19" rx="12" ry="5" fill="#ffd54f"/><ellipse cx="20" cy="19" rx="7" ry="2.8" fill="#ffe9a8"/>`,
      project: `<path d="M8 32h24v3H8z" fill="#6b7280"/><path d="M10 32V14l10-6 10 6v18" fill="#fde68a" stroke="#f59e0b" stroke-width="1.5"/><rect x="16" y="22" width="8" height="10" fill="#f59e0b"/><path d="M4 12l10-5" stroke="#374151" stroke-width="2"/><rect x="2" y="10" width="4" height="12" fill="#374151"/>`,
      event: `<rect x="7" y="10" width="26" height="20" rx="3" fill="#fff" stroke="#4f46e5" stroke-width="1.8"/><path d="M8 12l12 9 12-9" fill="none" stroke="#4f46e5" stroke-width="1.8"/><circle cx="31" cy="11" r="4" fill="#f472b6"/>`,
      shield: `<path d="M20 6l12 4v10c0 7-5 12-12 15-7-3-12-8-12-15V10z" fill="#4ea8de"/><path d="M20 6l12 4v10c0 7-5 12-12 15z" fill="#3b8fc4"/><path d="M14 20l4 4 8-8" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
      travel: `<rect x="6" y="10" width="28" height="18" rx="4" fill="#e76f51"/><rect x="9" y="13" width="9" height="7" rx="1.5" fill="#bfe3ff"/><rect x="22" y="13" width="9" height="7" rx="1.5" fill="#bfe3ff"/><circle cx="12" cy="30" r="3" fill="#374151"/><circle cx="28" cy="30" r="3" fill="#374151"/><path d="M14 6h12" stroke="#374151" stroke-width="2"/>`,
      bonus: `<path d="M6 16h28l-3 16H9z" fill="#fff"/><path d="M4 10h32l-2 7H6z" fill="#e76f51"/><path d="M8 10l2 7M14 10l1 7M26 10l-1 7M32 10l-2 7" stroke="#fff" stroke-width="1.5"/><circle cx="15" cy="24" r="3" fill="#f472b6"/><circle cx="24" cy="24" r="3" fill="#fbbf24"/>`
    };
    const tile = (type) => `<svg viewBox="0 0 40 40" class="db-tico">${tileIcon[type]}</svg>`;

    const piece = (color, player) => `<svg viewBox="0 0 40 48" class="db-pawn"><ellipse cx="20" cy="45" rx="11" ry="3" fill="#000" opacity=".18"/><path d="M9 42c0-8 5-11 7-15h8c2 4 7 7 7 15z" fill="${color}"/><path d="M9 42c0-8 5-11 7-15h4v15z" fill="#000" opacity=".12"/><circle cx="20" cy="18" r="9" fill="${color}"/><circle cx="17" cy="15" r="3" fill="#fff" opacity=".45"/>${player ? `<path d="M20 25l-3.5-3.4a2.1 2.1 0 0 1 3-3l.5.5.5-.5a2.1 2.1 0 0 1 3 3z" fill="#fff"/>` : ''}</svg>`;

    const STICKER_ART = [
      `<rect x="8" y="22" width="24" height="4" rx="1.5" fill="#c98b4a"/><rect x="8" y="16" width="24" height="4" rx="1.5" fill="#dba061"/><rect x="11" y="26" width="2.5" height="8" fill="#4b5563"/><rect x="26" y="26" width="2.5" height="8" fill="#4b5563"/>`,
      `<path d="M6 26h28l-4 7H10z" fill="#e76f51"/><rect x="12" y="18" width="14" height="8" rx="1" fill="#fff"/><rect x="17" y="10" width="3" height="8" fill="#374151"/><path d="M4 33q6 3 12 0t12 0 8 0" stroke="#4ea8de" stroke-width="2" fill="none"/>`,
      `<path d="M6 16h28l-3 16H9z" fill="#fff"/><path d="M4 10h32l-2 7H6z" fill="#e76f51"/><circle cx="15" cy="24" r="3" fill="#f472b6"/><circle cx="24" cy="24" r="3" fill="#fbbf24"/>`,
      `<path d="M20 10c-8 0-12 6-12 11s4 9 7 9 3-5 5-5 2 5 5 5 7-4 7-9-4-11-12-11z" fill="none" stroke="#c98b4a" stroke-width="4"/><circle cx="14" cy="14" r="1" fill="#fff"/><circle cx="26" cy="14" r="1" fill="#fff"/>`,
      `<path d="M8 14h20v12a6 6 0 0 1-6 6h-8a6 6 0 0 1-6-6z" fill="#fff" stroke="#374151" stroke-width="1.8"/><path d="M28 17h3a3 3 0 0 1 0 6h-3" fill="none" stroke="#374151" stroke-width="1.8"/><path d="M14 10q1-2 0-4M20 10q1-2 0-4" stroke="#9ca3af" stroke-width="1.5" fill="none"/>`,
      `<rect x="8" y="8" width="24" height="26" rx="2" fill="#4f46e5"/><rect x="11" y="8" width="18" height="26" fill="#6366f1"/><text x="20" y="25" font-size="10" text-anchor="middle" fill="#fff" font-weight="700">Aa</text>`,
      `<ellipse cx="20" cy="26" rx="11" ry="7" fill="#fbbf24"/><circle cx="29" cy="18" r="5" fill="#fbbf24"/><path d="M33 18l4 1-4 2z" fill="#e76f51"/><circle cx="30" cy="17" r="1" fill="#374151"/><path d="M8 32q12 3 24 0" stroke="#4ea8de" stroke-width="2" fill="none"/>`,
      `<rect x="18" y="24" width="4" height="10" fill="#8a5a33"/><circle cx="20" cy="16" r="10" fill="#3f9d4a"/><circle cx="14" cy="20" r="6" fill="#56b25f"/><circle cx="26" cy="20" r="6" fill="#56b25f"/><circle cx="20" cy="22" r="2" fill="#8a5a33"/>`,
      `<path d="M12 28c0-8 3-14 8-14s8 6 8 14z" fill="#f4b942"/><rect x="10" y="28" width="20" height="3" rx="1.5" fill="#d9a02a"/><circle cx="20" cy="33" r="2" fill="#374151"/><path d="M20 14V9" stroke="#374151" stroke-width="2"/>`,
      `<rect x="8" y="26" width="24" height="6" rx="1" fill="#e76f51"/><rect x="10" y="20" width="22" height="6" rx="1" fill="#4ea8de"/><rect x="7" y="14" width="22" height="6" rx="1" fill="#56b25f"/><rect x="11" y="8" width="18" height="6" rx="1" fill="#fbbf24"/>`,
      `<ellipse cx="22" cy="26" rx="11" ry="7" fill="#c98b4a"/><circle cx="11" cy="20" r="6" fill="#c98b4a"/><ellipse cx="6" cy="20" rx="2.5" ry="4" fill="#8a5a33"/><circle cx="9" cy="19" r="1" fill="#374151"/><path d="M33 24q4-4 2-8" stroke="#c98b4a" stroke-width="3" fill="none"/>`,
      `<ellipse cx="20" cy="27" rx="10" ry="7" fill="#9aa5b1"/><circle cx="20" cy="16" r="7" fill="#9aa5b1"/><path d="M14 11l1-5 4 4M26 11l-1-5-4 4" fill="#9aa5b1"/><circle cx="17.5" cy="15" r="1" fill="#374151"/><circle cx="22.5" cy="15" r="1" fill="#374151"/><path d="M30 28q5-3 3-8" stroke="#9aa5b1" stroke-width="3" fill="none"/>`
    ];
    const sticker = i => `<svg viewBox="0 0 40 40" class="db-stk">${STICKER_ART[i]}</svg>`;

    // Central town scene. levels: array of 6 landmark levels (0..4). project: 0..1.
    function scene(town, levels, project) {
      const P = pal(town), L = levels;
      const lm = (i, inner) => `<g class="db-lm" data-lm="${i}">${inner}</g>`;
      const lv = (i, n, inner) => L[i] >= n ? `<g class="db-lv" data-lv="${n}">${inner}</g>` : '';
      const house = (x, y, w, h, roof, wall) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${wall}"/><path d="M${x - 3} ${y} L${x + w / 2} ${y - h * .45} L${x + w + 3} ${y}Z" fill="${roof}"/>`;
      const win = (x, y) => `<rect x="${x}" y="${y}" width="6" height="7" rx="1" fill="#9ec5e8"/>`;
      const tree = (x, y, s) => `<rect x="${x - 1.5 * s}" y="${y - 6 * s}" width="${3 * s}" height="${7 * s}" fill="#8a5a33"/><circle cx="${x}" cy="${y - 10 * s}" r="${7 * s}" fill="#3f9d4a"/><circle cx="${x - 4 * s}" cy="${y - 7 * s}" r="${4.5 * s}" fill="#56b25f"/><circle cx="${x + 4 * s}" cy="${y - 7 * s}" r="${4.5 * s}" fill="#56b25f"/>`;
      return `<svg viewBox="0 0 260 150" class="db-scene" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="dbSky${town % 3}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.sky[0]}"/><stop offset="1" stop-color="${P.sky[1]}"/></linearGradient>
        <linearGradient id="dbGr${town % 3}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.ground[0]}"/><stop offset="1" stop-color="${P.ground[1]}"/></linearGradient></defs>
        <rect width="260" height="150" fill="url(#dbSky${town % 3})"/>
        <circle cx="222" cy="26" r="12" fill="#fff4b8" opacity=".95"/>
        <ellipse cx="60" cy="30" rx="22" ry="7" fill="#fff" opacity=".7"/><ellipse cx="150" cy="20" rx="16" ry="5" fill="#fff" opacity=".6"/>
        <rect x="0" y="60" width="260" height="90" fill="url(#dbGr${town % 3})"/>
        <path d="M0 150 L0 128 Q130 112 260 128 L260 150Z" fill="${P.water}"/>
        <path d="M20 136q10 2 20 0t20 0 20 0M150 140q10 2 20 0t20 0 20 0" stroke="#fff" stroke-width="1.5" fill="none" opacity=".5"/>
        <path d="M100 60 L118 60 L140 126 L78 126Z" fill="${P.path}"/>
        ${lm(0, `${lv(0, 1, `<path d="M0 128 Q130 112 260 128 L260 124 Q130 108 0 124Z" fill="${P.path}"/>`)}
          ${lv(0, 2, `<rect x="40" y="114" width="16" height="3" rx="1" fill="#c98b4a"/><rect x="40" y="110" width="16" height="3" rx="1" fill="#dba061"/><rect x="42" y="117" width="1.5" height="5" fill="#4b5563"/><rect x="52" y="117" width="1.5" height="5" fill="#4b5563"/>`)}
          ${lv(0, 3, `<rect x="28" y="104" width="1.6" height="18" fill="#2b3440"/><rect x="25.5" y="100" width="6.6" height="5" rx="1" fill="#fde68a" stroke="#2b3440" stroke-width=".8"/><rect x="68" y="104" width="1.6" height="18" fill="#2b3440"/><rect x="65.5" y="100" width="6.6" height="5" rx="1" fill="#fde68a" stroke="#2b3440" stroke-width=".8"/>`)}
          ${lv(0, 4, `<g class="db-boat"><path d="M186 138h40l-5 6h-30z" fill="#e76f51"/><rect x="196" y="130" width="18" height="8" rx="1" fill="#fff"/><rect x="203" y="122" width="3" height="8" fill="#374151"/><path d="M204 122l10 4-10 1z" fill="${P.accent}"/></g>`)}`)}
        ${lm(1, `${lv(1, 1, `<rect x="134" y="92" width="60" height="30" rx="2" fill="${P.path}" opacity=".9"/>`)}
          ${lv(1, 2, `<path d="M138 102h18l-2 14h-14z" fill="#fff"/><path d="M136 98h22l-1.5 5h-19z" fill="${P.roof}"/>`)}
          ${lv(1, 3, `<path d="M160 102h18l-2 14h-14z" fill="#fff"/><path d="M158 98h22l-1.5 5h-19z" fill="#4ea8de"/><path d="M180 102h12l-1.5 14h-9z" fill="#fff"/><path d="M178 98h16l-1 5h-14z" fill="#56b25f"/><circle cx="146" cy="108" r="2" fill="#f472b6"/><circle cx="168" cy="108" r="2" fill="#fbbf24"/>`)}
          ${lv(1, 4, `<path d="M134 90 L194 90" stroke="#374151" stroke-width=".6"/>${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${136 + i * 11} 90 l3 5 3-5z" fill="${['#f472b6', '#fbbf24', '#4ea8de', '#56b25f'][i % 4]}"/>`).join('')}<ellipse cx="164" cy="122" rx="9" ry="3" fill="#7cc4ec"/><rect x="163" y="112" width="2" height="10" fill="#9aa5b1"/>`)}`)}
        ${lm(2, `${lv(2, 1, house(36, 78, 36, 26, P.roof, P.wall))}
          ${lv(2, 2, `<path d="M32 86h44v5h-44z" fill="${P.accent}"/><path d="M32 91h44l-2 4h-40z" fill="#fff"/>${win(42, 94)}${win(60, 94)}`)}
          ${lv(2, 3, `<rect x="30" y="106" width="8" height="1.5" fill="#fff"/><rect x="33.5" y="106" width="1.2" height="5" fill="#374151"/><rect x="72" y="106" width="8" height="1.5" fill="#fff"/><rect x="75.5" y="106" width="1.2" height="5" fill="#374151"/><circle cx="34" cy="104" r="1.6" fill="#f472b6"/><circle cx="76" cy="104" r="1.6" fill="#fbbf24"/>`)}
          ${lv(2, 4, `<rect x="44" y="70" width="20" height="7" rx="1.5" fill="#fff" stroke="${P.accent}" stroke-width="1"/><text x="54" y="75.5" font-size="4.5" text-anchor="middle" fill="#374151" font-weight="700">CAFÉ</text><path d="M30 84 Q54 92 78 84" stroke="#374151" stroke-width=".5" fill="none"/>${[36, 44, 52, 60, 68].map(x => `<circle cx="${x}" cy="${86 + Math.sin((x - 30) / 48 * Math.PI) * 4}" r="1.3" fill="#fde68a"/>`).join('')}`)}`)}
        ${lm(3, `${lv(3, 1, `<ellipse cx="222" cy="100" rx="34" ry="14" fill="${P.ground[0]}"/>`)}
          ${lv(3, 2, tree(210, 100, 1.1))}
          ${lv(3, 3, `${tree(238, 104, .9)}${tree(196, 108, .7)}<path d="M200 112 Q222 100 244 112" stroke="${P.path}" stroke-width="2" fill="none"/>`)}
          ${lv(3, 4, `<path d="M222 110 L226 94 L236 94 L240 110" stroke="#6b7280" stroke-width="1.4" fill="none"/><rect x="229" y="102" width="5" height="1.6" fill="#e76f51"/><rect x="212" y="104" width="10" height="6" rx="1" fill="#dba061"/><rect x="213" y="105" width="8" height="4" fill="#f3e3b5"/>`)}`)}
        ${lm(4, `${lv(4, 1, house(86, 56, 46, 30, '#9aa5b1', P.wall))}
          ${lv(4, 2, `${win(92, 62)}${win(106, 62)}${win(120, 62)}${win(92, 74)}${win(120, 74)}<rect x="105" y="74" width="8" height="12" fill="#8a5a33"/>`)}
          ${lv(4, 3, `<circle cx="109" cy="48" r="4" fill="#fff" stroke="#374151" stroke-width=".8"/><path d="M109 48V45.5M109 48h1.8" stroke="#374151" stroke-width=".8"/><rect x="134" y="50" width="1.2" height="20" fill="#374151"/><path d="M135 50h8l-2 2.5 2 2.5h-8z" fill="${P.accent}"/>`)}
          ${lv(4, 4, `<rect x="60" y="68" width="26" height="18" fill="${P.wall}"/><path d="M58 68h30v-3h-30z" fill="#9aa5b1"/>${win(64, 72)}${win(74, 72)}<circle cx="72" cy="90" r="3" fill="#e76f51"/><circle cx="80" cy="91" r="2" fill="#4ea8de"/>`)}`)}
        ${lm(5, `${lv(5, 1, `<path d="M160 70h50" stroke="#c98b4a" stroke-width="1.5"/>${[160, 168, 176, 184, 192, 200, 208].map(x => `<rect x="${x}" y="66" width="2" height="8" fill="#dba061"/>`).join('')}`)}
          ${lv(5, 2, `<rect x="170" y="58" width="22" height="14" fill="#dba061"/><path d="M168 58l13-8 13 8z" fill="${P.roof}"/><path d="M177 72v-8a4 4 0 0 1 8 0v8z" fill="#374151"/>`)}
          ${lv(5, 3, `<ellipse cx="200" cy="70" rx="5" ry="3" fill="#c98b4a"/><circle cx="195" cy="67" r="2.6" fill="#c98b4a"/><ellipse cx="163" cy="70" rx="4" ry="2.6" fill="#9aa5b1"/><circle cx="160" cy="67" r="2.2" fill="#9aa5b1"/><path d="M158 65l.5-2 1.5 1.5M162 65l-.5-2-1.5 1.5" fill="#9aa5b1"/>`)}
          ${lv(5, 4, `<rect x="156" y="44" width="30" height="8" rx="2" fill="#fff" stroke="#374151" stroke-width=".8"/><path d="M164 48a3 3 0 0 1 6 0 3 3 0 0 1-6 0" fill="#e76f51"/><text x="178" y="50.5" font-size="4" text-anchor="middle" fill="#374151" font-weight="700">♥</text>${tree(214, 64, .8)}`)}`)}
        <g class="db-proj"><rect x="8" y="8" width="90" height="6" rx="3" fill="#fff" opacity=".7"/><rect x="8" y="8" width="${Math.max(0, Math.min(90, 90 * project))}" height="6" rx="3" fill="${P.accent}"/></g>
      </svg>`;
    }

    return { pal, PAL, tile, piece, sticker, scene };
  })();

  /* =====================================================================
     Strings
     ===================================================================== */
  const STR = {
    de: {
      coins: 'Münzen', rolls: 'Würfe', laps: 'Runden', roll: 'Würfeln', mult: 'Einsatz', rolling: 'Die Würfel rollen…', nextRoll: '+1 Wurf in {t}',
      noRolls: 'Keine Würfe mehr', noRollsText: 'Alle 12 Minuten gibt es einen Wurf zurück (max. 30). Mit einer Anzeige (Spende an das Sprachcafé) sofort +{n}.', adRolls: 'Anzeige ansehen · +{n} Würfe', wait: 'Warten',
      landed: '{tile}', coinsGot: '+{n} Münzen', lap: 'Runde {n} geschafft! +{b} Münzen', doubles: 'Pasch! Der Wurf war gratis.', shield: 'Schild erhalten – die nächste Münzkachel zahlt doppelt.', shieldUsed: 'Schild eingesetzt: ×2!',
      blitz: 'Blitz! 60 Sekunden doppelte Münzen', blitzOn: 'BLITZ ×2', project: 'Stadtprojekt: {n} Münzen gespendet', projectDone: 'Stadtprojekt fertig! +{n} Münzen, +{r} Würfe', projectEmpty: 'Keine Münzen für das Projekt – nächstes Mal!',
      travel: 'Fahrkarte: Wohin soll es gehen?', eventTitle: 'Postkarte aus der Stadt', quizTitle: 'Stadtquiz', quizRight: 'Richtig! +{n} Münzen', quizWrong: 'Leider nicht – trotzdem +{n} Münzen fürs Mitmachen.', ok: 'Super!',
      build: 'Bauen', landmarks: 'Wahrzeichen', level: 'Stufe', upgrade: 'Ausbauen · {n}', maxed: 'Fertig ✓', notEnough: 'Nicht genug Münzen', built: '{name}: Stufe {n}!', landmarkDone: '{name} fertig ausgebaut!', townDone: 'Stadt vollendet!', townNext: 'Weiter zur nächsten Stadt: {name}',
      album: 'Album', albumTitle: 'Sticker-Album', sticker: 'Neuer Sticker: {name}', stickerHint: '{name} · Stufe {n}', albumFull: 'Alle 12 Sticker gesammelt!',
      board: 'Rangliste', boardTitle: 'Rangliste der Woche', you: 'Du', bots: 'Nachbarn spielen mit – alles lokal, keine echten Spieler.',
      town: 'Stadt {n}', rulesHtml: `<p><b>Stadtrunde</b> – würfle dich durch eine kleine Stadt am Rhein und baue sechs Wahrzeichen aus.</p><ul>
        <li><b>Würfeln:</b> Zwei Würfel, deine Figur hüpft entsprechend weiter. 30 Würfe am Tag, +5 pro Stunde; eine Anzeige (Spende an das Sprachcafé) gibt sofort +15.</li>
        <li><b>Einsatz ×2/×3:</b> kostet 2 bzw. 3 Würfe und vervielfacht die Münzen des Zuges. Es gibt nur Gewinne – nie Verluste.</li>
        <li><b>Felder:</b> Münzen sammeln · Baustelle spendet 50 Münzen ins Stadtprojekt (voll = Bonus) · Postkarte bringt ein Ereignis oder eine Quizfrage · Nachbarschaft gibt ein Schild (nächste Münzkachel ×2) · Bahnhof: Fahrkarte zu einem beliebigen Feld · Start: Rundenbonus.</li>
        <li><b>Blitz:</b> alle 3 Runden 60 Sekunden doppelte Münzen.</li>
        <li><b>Bauen:</b> Sechs Wahrzeichen mit je 4 Stufen. Jede fertige Stufe baut die Stadt in der Mitte aus; Stufe 2 und 4 schenken einen Sticker. Alle sechs fertig = neue Stadt mit neuen Farben.</li>
        <li>Mira, Jonas und Leyla sind lokale Nachbarn (Bots). Keine echten Spieler, keine Käufe, kein Glücksspiel.</li></ul>`
    },
    en: {
      coins: 'Coins', rolls: 'Rolls', laps: 'Laps', roll: 'Roll', mult: 'Stake', rolling: 'The dice are rolling…', nextRoll: '+1 roll in {t}',
      noRolls: 'No rolls left', noRollsText: 'You get one roll back every 12 minutes (max 30). An ad (a donation to the language café) gives +{n} at once.', adRolls: 'Watch an ad · +{n} rolls', wait: 'Wait',
      landed: '{tile}', coinsGot: '+{n} coins', lap: 'Lap {n} done! +{b} coins', doubles: 'Doubles! That roll was free.', shield: 'Shield gained – the next coin tile pays double.', shieldUsed: 'Shield used: ×2!',
      blitz: 'Blitz! 60 seconds of double coins', blitzOn: 'BLITZ ×2', project: 'Town project: {n} coins donated', projectDone: 'Town project complete! +{n} coins, +{r} rolls', projectEmpty: 'No coins for the project – next time!',
      travel: 'Ticket: where to?', eventTitle: 'Postcard from town', quizTitle: 'Town quiz', quizRight: 'Correct! +{n} coins', quizWrong: 'Not quite – still +{n} coins for taking part.', ok: 'Great!',
      build: 'Build', landmarks: 'Landmarks', level: 'Level', upgrade: 'Upgrade · {n}', maxed: 'Done ✓', notEnough: 'Not enough coins', built: '{name}: level {n}!', landmarkDone: '{name} fully built!', townDone: 'Town complete!', townNext: 'On to the next town: {name}',
      album: 'Album', albumTitle: 'Sticker album', sticker: 'New sticker: {name}', stickerHint: '{name} · level {n}', albumFull: 'All 12 stickers collected!',
      board: 'Ranking', boardTitle: 'Weekly ranking', you: 'You', bots: 'Neighbours play along – all local, no real players.',
      town: 'Town {n}', rulesHtml: `<p><b>Town Round</b> – roll your way around a small town on the Rhine and build six landmarks.</p><ul>
        <li><b>Rolling:</b> two dice, your piece hops ahead. 30 rolls a day, +5 per hour; an ad (a donation to the language café) gives +15 at once.</li>
        <li><b>Stake ×2/×3:</b> costs 2 or 3 rolls and multiplies the coins of that move. There are only gains – never losses.</li>
        <li><b>Tiles:</b> collect coins · a building site donates 50 coins to the town project (full = bonus) · a postcard brings an event or a quiz question · neighbours give a shield (next coin tile ×2) · the station sells a ticket to any tile · Start: lap bonus.</li>
        <li><b>Blitz:</b> every 3 laps, 60 seconds of double coins.</li>
        <li><b>Building:</b> six landmarks with 4 levels each. Every level grows the town in the middle; levels 2 and 4 give a sticker. All six done = a new town with new colours.</li>
        <li>Mira, Jonas and Leyla are local neighbours (bots). No real players, no purchases, no gambling.</li></ul>`
    },
    ru: {
      coins: 'Монеты', rolls: 'Броски', laps: 'Круги', roll: 'Бросить', mult: 'Ставка', rolling: 'Кубики катятся…', nextRoll: '+1 бросок через {t}',
      noRolls: 'Броски закончились', noRollsText: 'Каждые 12 минут возвращается один бросок (макс. 30). Реклама (пожертвование языковому кафе) даёт сразу +{n}.', adRolls: 'Посмотреть рекламу · +{n} бросков', wait: 'Подождать',
      landed: '{tile}', coinsGot: '+{n} монет', lap: 'Круг {n} пройден! +{b} монет', doubles: 'Дубль! Бросок бесплатно.', shield: 'Щит получен — следующая клетка с монетами платит вдвое.', shieldUsed: 'Щит сработал: ×2!',
      blitz: 'Блиц! 60 секунд двойных монет', blitzOn: 'БЛИЦ ×2', project: 'Городской проект: пожертвовано {n} монет', projectDone: 'Городской проект завершён! +{n} монет, +{r} бросков', projectEmpty: 'Нет монет для проекта — в следующий раз!',
      travel: 'Билет: куда едем?', eventTitle: 'Открытка из города', quizTitle: 'Городская викторина', quizRight: 'Верно! +{n} монет', quizWrong: 'Не совсем — но +{n} монет за участие.', ok: 'Супер!',
      build: 'Строить', landmarks: 'Достопримечательности', level: 'Уровень', upgrade: 'Улучшить · {n}', maxed: 'Готово ✓', notEnough: 'Не хватает монет', built: '{name}: уровень {n}!', landmarkDone: '{name} — построено полностью!', townDone: 'Город завершён!', townNext: 'Дальше — следующий город: {name}',
      album: 'Альбом', albumTitle: 'Альбом наклеек', sticker: 'Новая наклейка: {name}', stickerHint: '{name} · уровень {n}', albumFull: 'Все 12 наклеек собраны!',
      board: 'Рейтинг', boardTitle: 'Рейтинг недели', you: 'Вы', bots: 'Соседи играют вместе с вами — всё локально, без реальных игроков.',
      town: 'Город {n}', rulesHtml: `<p><b>Круг по городу</b> — бросайте кубики, обходите маленький город на Рейне и стройте шесть достопримечательностей.</p><ul>
        <li><b>Броски:</b> два кубика, фигурка прыгает вперёд. 30 бросков в день, +5 в час; реклама (пожертвование языковому кафе) даёт сразу +15.</li>
        <li><b>Ставка ×2/×3:</b> стоит 2 или 3 броска и умножает монеты за ход. Только выигрыши — никаких потерь.</li>
        <li><b>Клетки:</b> монеты · стройка жертвует 50 монет в городской проект (полный = бонус) · открытка — событие или вопрос викторины · соседи дают щит (следующая клетка с монетами ×2) · вокзал: билет на любую клетку · старт: бонус за круг.</li>
        <li><b>Блиц:</b> каждые 3 круга — 60 секунд двойных монет.</li>
        <li><b>Стройка:</b> шесть объектов по 4 уровня. Каждый уровень достраивает город в центре; уровни 2 и 4 дарят наклейку. Все шесть готовы — новый город с новыми цветами.</li>
        <li>Мира, Йонас и Лейла — местные соседи (боты). Без реальных игроков, покупок и азарта.</li></ul>`
    },
    uk: {
      coins: 'Монети', rolls: 'Кидки', laps: 'Кола', roll: 'Кинути', mult: 'Ставка', rolling: 'Кубики котяться…', nextRoll: '+1 кидок через {t}',
      noRolls: 'Кидки закінчилися', noRollsText: 'Кожні 12 хвилин повертається один кидок (макс. 30). Реклама (пожертва мовному кафе) дає одразу +{n}.', adRolls: 'Переглянути рекламу · +{n} кидків', wait: 'Почекати',
      landed: '{tile}', coinsGot: '+{n} монет', lap: 'Коло {n} пройдено! +{b} монет', doubles: 'Дубль! Кидок безкоштовний.', shield: 'Щит отримано — наступна клітинка з монетами платить удвічі.', shieldUsed: 'Щит спрацював: ×2!',
      blitz: 'Бліц! 60 секунд подвійних монет', blitzOn: 'БЛІЦ ×2', project: 'Міський проєкт: пожертвовано {n} монет', projectDone: 'Міський проєкт завершено! +{n} монет, +{r} кидків', projectEmpty: 'Немає монет для проєкту — наступного разу!',
      travel: 'Квиток: куди їдемо?', eventTitle: 'Листівка з міста', quizTitle: 'Міська вікторина', quizRight: 'Правильно! +{n} монет', quizWrong: 'Не зовсім — але +{n} монет за участь.', ok: 'Супер!',
      build: 'Будувати', landmarks: 'Памʼятки', level: 'Рівень', upgrade: 'Покращити · {n}', maxed: 'Готово ✓', notEnough: 'Не вистачає монет', built: '{name}: рівень {n}!', landmarkDone: '{name} — збудовано повністю!', townDone: 'Місто завершено!', townNext: 'Далі — наступне місто: {name}',
      album: 'Альбом', albumTitle: 'Альбом наліпок', sticker: 'Нова наліпка: {name}', stickerHint: '{name} · рівень {n}', albumFull: 'Усі 12 наліпок зібрано!',
      board: 'Рейтинг', boardTitle: 'Рейтинг тижня', you: 'Ви', bots: 'Сусіди грають разом із вами — усе локально, без реальних гравців.',
      town: 'Місто {n}', rulesHtml: `<p><b>Коло містом</b> — кидайте кубики, обходьте маленьке місто на Рейні та будуйте шість памʼяток.</p><ul>
        <li><b>Кидки:</b> два кубики, фігурка стрибає вперед. 30 кидків на день, +5 на годину; реклама (пожертва мовному кафе) дає одразу +15.</li>
        <li><b>Ставка ×2/×3:</b> коштує 2 або 3 кидки й множить монети за хід. Лише виграші — жодних втрат.</li>
        <li><b>Клітинки:</b> монети · будівництво жертвує 50 монет у міський проєкт (повний = бонус) · листівка — подія або питання вікторини · сусіди дають щит (наступна клітинка з монетами ×2) · вокзал: квиток на будь-яку клітинку · старт: бонус за коло.</li>
        <li><b>Бліц:</b> кожні 3 кола — 60 секунд подвійних монет.</li>
        <li><b>Будівництво:</b> шість обʼєктів по 4 рівні. Кожен рівень добудовує місто в центрі; рівні 2 і 4 дарують наліпку. Усі шість готові — нове місто з новими кольорами.</li>
        <li>Міра, Йонас і Лейла — місцеві сусіди (боти). Без реальних гравців, покупок і азарту.</li></ul>`
    }
  };

  /* =====================================================================
     Mount
     ===================================================================== */
  function mount(root, ctx) {
    const s = Kit.strings(STR);
    const d = ctx.data, Lg = Logic;
    const now = () => Date.now();
    let destroyed = false, busy = false;
    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!destroyed) fn(); }, ms); timers.add(id); return id; };
    const wait = ms => new Promise(res => later(res, ms));
    const fmtT = ms => { const sec = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
    const fmtN = n => n.toLocaleString(LOCALE());

    /* ---------- state ---------- */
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
      town = sv.town || 0; pos = sv.pos || 0; coins = sv.coins || 0; laps = sv.laps || 0; lapTotal = sv.lapTotal || 0; lapsSinceBlitz = sv.lapsSinceBlitz || 0;
      blitzLeft = sv.blitzLeft || 0; blitzUntil = blitzLeft ? now() + blitzLeft : 0;
      rolls = sv.rolls || { r: Lg.ROLL_MAX, t: now() }; lm = sv.lm.slice(0, 6); while (lm.length < 6) lm.push(0);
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
      d.town = town; d.best = Math.max(d.best || 0, coins);
      ctx.save();
    }
    const isBlitz = () => blitzUntil > now();
    function earn(n, anchor) {
      coins += n; week.coins += n;
      if (anchor) { FX.floatAt(anchor, `+${fmtN(n)} 🪙`, 'gold'); FX.burstAt(anchor, { type: 'coins', count: Math.min(24, 8 + Math.round(n / 25)), spread: 90, lift: 60, gravity: 90 }); }
      ctx.sound('coin'); renderStats();
    }

    /* ---------- layout ---------- */
    const K = Kit.shell(root, {
      cls: 'clear db-area',
      stats: [
        { id: 'coins', icon: '🪙', value: '', label: s('coins') },
        { id: 'rolls', icon: '🎲', value: '', label: s('rolls') },
        { id: 'laps', icon: '🔁', value: '', label: s('laps') }
      ]
    });
    K.el.classList.add('db');
    const tilesHtml = Lg.TILES_DEF.map((t, i) => { const p = Lg.tilePos(i); return `<div class="db-tile db-t-${t.t}" data-i="${i}" style="grid-row:${p.r + 1};grid-column:${p.c + 1}">${Art.tile(t.t)}${t.v ? `<b>+${t.v}</b>` : ''}</div>`; }).join('');
    K.board.innerHTML = `
      <div class="db-boardwrap">
        <div class="db-board" style="--n:${Lg.GRID}">${tilesHtml}
          <div class="db-center">
            <div class="db-scenewrap"><div class="db-scene-host"></div><div class="db-townname"></div><div class="db-blitz" hidden><b>${esc(s('blitzOn'))}</b><span class="db-blitz-t"></span></div><div class="db-shields"></div></div>
            <div class="db-dice"><div class="db-die" data-v="1"></div><div class="db-die" data-v="1"></div></div>
          </div>
          <div class="db-pieces"></div>
        </div>
      </div>
      <div class="db-ctrl">
        <div class="db-multwrap"></div>
        <button class="db-roll"><span class="db-roll-ico">🎲</span><span class="db-roll-txt">${esc(s('roll'))}</span><small class="db-roll-sub"></small></button>
      </div>
      <div class="db-lms"></div>`;
    const boardEl = K.board.querySelector('.db-board'), piecesEl = K.board.querySelector('.db-pieces'), sceneHost = K.board.querySelector('.db-scene-host');
    const townNameEl = K.board.querySelector('.db-townname'), blitzEl = K.board.querySelector('.db-blitz'), blitzT = K.board.querySelector('.db-blitz-t'), shieldsEl = K.board.querySelector('.db-shields');
    const dice = Array.from(K.board.querySelectorAll('.db-die')), rollBtn = K.board.querySelector('.db-roll'), rollSub = K.board.querySelector('.db-roll-sub'), lmsEl = K.board.querySelector('.db-lms');
    const tiles = Array.from(boardEl.querySelectorAll('.db-tile'));
    const coinsStat = K.head.querySelector('[data-stat="coins"]'), rollsStat = K.head.querySelector('[data-stat="rolls"]');
    const multSeg = Kit.segmented([{ id: '1', label: '×1' }, { id: '2', label: '×2' }, { id: '3', label: '×3' }], '1', id => { mult = +id; save(); renderRollBtn(); });
    K.board.querySelector('.db-multwrap').appendChild(multSeg.el);
    dice.forEach(die => { die.innerHTML = [1, 2, 3, 4, 5, 6].map(f => `<span class="db-face db-f${f}">${'<i></i>'.repeat(f)}</span>`).join(''); });

    K.tool(`<span class="ico">📒</span>${esc(s('album'))}`, () => openAlbum());
    K.tool(`<span class="ico">🏆</span>${esc(s('board'))}`, () => openBoard());
    K.tool(`<span class="ico">📖</span>${esc(Kit.t('rules'))}`, () => Kit.rules(Kit.t('rules'), s('rulesHtml')));

    // Pieces: player + 3 bots.
    const pieceEls = [];
    const mkPiece = (color, player, i) => { const el = document.createElement('div'); el.className = 'db-piece' + (player ? ' db-me' : ' db-bot'); el.dataset.k = i; el.innerHTML = Art.piece(color, player); piecesEl.appendChild(el); return el; };
    const mePiece = mkPiece('#4f46e5', true, 0);
    Lg.BOTS.forEach((b, i) => pieceEls.push(mkPiece(b.color, false, i + 1)));
    const OFF = [[0, -6], [-12, 8], [0, 10], [12, 8]];
    function placePiece(el, tileIdx, k, instant) {
      const p = Lg.tilePos(tileIdx), r = boardEl.getBoundingClientRect(), cell = r.width / Lg.GRID;
      const x = (p.c + .5) * cell + OFF[k][0], y = (p.r + .5) * cell + OFF[k][1];
      if (instant) el.style.transition = 'none';
      el.style.left = x + 'px'; el.style.top = y + 'px';
      if (instant) { void el.offsetWidth; el.style.transition = ''; }
    }
    function placeAll(instant) { placePiece(mePiece, pos, 0, instant); bots.forEach((b, i) => placePiece(pieceEls[i], b.pos, i + 1, instant)); }
    const ro = new ResizeObserver(() => placeAll(true)); ro.observe(boardEl);

    /* ---------- rendering ---------- */
    function renderStats() {
      const rs = Lg.rollsAt(rolls, now()); rolls = rs;
      K.stat('coins', fmtN(coins)); K.stat('rolls', `${rs.r}/${Lg.ROLL_MAX}`); K.stat('laps', lapTotal);
      renderRollBtn();
    }
    function renderRollBtn() {
      const rs = Lg.rollsAt(rolls, now());
      rollBtn.disabled = busy;
      rollBtn.classList.toggle('db-dry', rs.r < mult);
      rollSub.textContent = rs.r >= mult ? (mult > 1 ? `−${mult} 🎲` : '') : s('nextRoll', { t: fmtT(Lg.rollsNextIn(rs, now())) });
    }
    function renderScene() {
      sceneHost.innerHTML = Art.scene(town, lm, project / Lg.PROJECT_GOAL);
      townNameEl.textContent = `${s('town', { n: town + 1 })} · ${L(Art.pal(town).name)}`;
      shieldsEl.innerHTML = shields ? `<span>${'🛡️'.repeat(Math.min(shields, Lg.SHIELD_MAX))}</span>` : '';
      boardEl.style.setProperty('--db-accent', Art.pal(town).accent);
    }
    function renderLandmarks() {
      lmsEl.innerHTML = Lg.LANDMARKS.map((l, i) => {
        const lvl = lm[i], done = lvl >= Lg.LEVELS, c = done ? 0 : Lg.cost(town, i, lvl), can = !done && coins >= c;
        return `<div class="db-lm-card${done ? ' db-done' : ''}" data-lm="${i}">
          <span class="db-lm-ico">${Art.sticker(i * 2)}</span>
          <b>${esc(L(l.name))}</b>
          <span class="db-pips">${[0, 1, 2, 3].map(k => `<i class="${k < lvl ? 'on' : ''}"></i>`).join('')}</span>
          <button class="db-up${can ? ' db-can' : ''}" data-up="${i}" ${done ? 'disabled' : ''}>${done ? esc(s('maxed')) : `🪙 ${esc(s('upgrade', { n: fmtN(c) }))}`}</button>
        </div>`;
      }).join('');
    }
    function renderAll() { renderStats(); renderScene(); renderLandmarks(); multSeg.set(String(mult)); placeAll(true); renderBlitz(); }
    function renderBlitz() {
      const on = isBlitz(); blitzEl.hidden = !on; boardEl.classList.toggle('db-blitzing', on);
      if (on) blitzT.textContent = fmtT(blitzUntil - now());
    }

    /* ---------- dice ---------- */
    const ROT = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };
    let spins = 0;
    function showDice(a, b, animate) {
      spins += 2;
      [a, b].forEach((v, i) => {
        const [rx, ry] = ROT[v], die = dice[i];
        die.dataset.v = v;
        if (!animate) { die.style.transition = 'none'; die.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`; void die.offsetWidth; die.style.transition = ''; return; }
        die.style.transform = `rotateX(${rx + 360 * (spins + i)}deg) rotateY(${ry + 360 * (spins + 1 - i)}deg) rotateZ(${(i ? -1 : 1) * 360}deg)`;
        die.parentElement.classList.remove('db-shake'); void die.offsetWidth; die.parentElement.classList.add('db-shake');
      });
    }

    /* ---------- rolling ---------- */
    async function doRoll(forced) {
      if (busy || destroyed) return false;
      const rs = Lg.rollsAt(rolls, now());
      if (rs.r < mult) { offerRolls(); return false; }
      rolls = { r: rs.r - mult, t: rs.r >= Lg.ROLL_MAX ? now() : rs.t };
      busy = true; renderStats(); K.msg(s('rolling'));
      const [a, b] = forced || Lg.rollDice(rng);
      ctx.sound('whoosh'); showDice(a, b, true);
      await wait(950); if (destroyed) return false;
      ctx.sound('drop');
      if (a === b) { rolls = { r: Math.min(Lg.ROLL_MAX, Lg.rollsAt(rolls, now()).r + mult), t: rolls.t }; K.msg(s('doubles'), 'good'); FX.floatAt(dice[0].parentElement, '×2', 'gold'); ctx.sound('bell'); }
      await moveMe(a + b); if (destroyed) return false;
      await landOn(pos); if (destroyed) return false;
      await moveBots(); if (destroyed) return false;
      busy = false; save(); renderStats(); renderLandmarks();
      return true;
    }
    async function moveMe(steps) {
      for (let k = 0; k < steps; k++) {
        const nx = (pos + 1) % Lg.TILES;
        pos = nx; placePiece(mePiece, pos, 0, false);
        mePiece.classList.remove('db-hop'); void mePiece.offsetWidth; mePiece.classList.add('db-hop');
        ctx.sound('step');
        if (pos === 0) onLap();
        await wait(k === steps - 1 ? 240 : 170);
        if (destroyed) return;
      }
    }
    function onLap() {
      laps++; lapTotal++; lapsSinceBlitz++;
      const b = Lg.lapBonus(town, mult);
      earn(b, tiles[0]); K.msg(s('lap', { n: lapTotal, b: fmtN(b) }), 'good');
      ctx.sound('fanfare'); FX.confetti();
      if (lapsSinceBlitz >= Lg.BLITZ_LAPS) { lapsSinceBlitz = 0; blitzUntil = now() + Lg.BLITZ_MS; renderBlitz(); ctx.sound('zap'); later(() => ctx.toast(`⚡ ${s('blitz')}`, 'good'), 400); }
    }
    function glow(i) { const t = tiles[i]; t.classList.remove('db-land'); void t.offsetWidth; t.classList.add('db-land'); }
    async function landOn(i) {
      const def = Lg.TILES_DEF[i], tile = tiles[i];
      glow(i); ctx.sound('place');
      const name = L(Lg.TILE_NAMES[i]);
      if (def.t === 'coin' || def.t === 'bonus') {
        const useShield = shields > 0; if (useShield) shields--;
        const gain = Lg.coinGain(def.v, mult, isBlitz(), useShield);
        earn(gain, tile); K.msg(`${name}: ${s('coinsGot', { n: fmtN(gain) })}${useShield ? ' · ' + s('shieldUsed') : ''}${isBlitz() ? ' · ⚡×2' : ''}`, 'good');
        if (def.t === 'bonus') { FX.burstAt(tile, { type: 'confetti', count: 20, spread: 120 }); }
        renderScene(); await wait(350);
      } else if (def.t === 'project') {
        const give = Math.min(coins, Lg.PROJECT_GIVE);
        if (give <= 0) { K.msg(s('projectEmpty')); await wait(300); return; }
        coins -= give; project += give; ctx.sound('brick'); FX.fly(coinsStat, tile, '🪙');
        K.msg(s('project', { n: give }), 'accent');
        if (project >= Lg.PROJECT_GOAL) {
          project -= Lg.PROJECT_GOAL;
          await wait(500); earn(Lg.PROJECT_REWARD * mult, tile); rolls = { r: Math.min(Lg.ROLL_MAX, Lg.rollsAt(rolls, now()).r + Lg.PROJECT_ROLLS), t: rolls.t };
          ctx.sound('fanfare'); ctx.toast(`🏗️ ${s('projectDone', { n: fmtN(Lg.PROJECT_REWARD * mult), r: Lg.PROJECT_ROLLS })}`, 'good');
        }
        renderScene(); renderStats(); await wait(350);
      } else if (def.t === 'shield') {
        shields = Math.min(Lg.SHIELD_MAX, shields + 1); ctx.sound('bell'); K.msg(s('shield'), 'accent'); renderScene(); FX.burstAt(tile, { type: 'sparks', count: 12 }); await wait(400);
      } else if (def.t === 'event') {
        await showEvent(tile);
      } else if (def.t === 'travel') {
        await showTravel();
      } else if (def.t === 'start') {
        K.msg(name, 'good'); await wait(250);
      }
    }
    function showEvent(tile) {
      return new Promise(resolve => {
        const r = rng.next(), k = Math.floor(r * (Lg.EVENTS.length + 2)); // quiz is twice as likely as any single card
        if (k >= Lg.EVENTS.length) return showQuiz(tile).then(resolve);
        const ev = Lg.EVENTS[k], c = ev.coins ? ev.coins * mult : 0;
        ctx.sound('question');
        UI.modal({
          dismissible: false,
          html: `<div class="db-card"><div class="db-card-ico">${Art.tile('event')}</div><h3>${esc(s('eventTitle'))}</h3><p>${esc(L(ev.text).replace('{n}', fmtN(c)))}</p></div>`,
          actions: [{ label: s('ok'), cls: 'btn-primary', onClick() {
            if (c) earn(c, tile);
            if (ev.rolls) { rolls = { r: Math.min(Lg.ROLL_MAX, Lg.rollsAt(rolls, now()).r + ev.rolls), t: rolls.t }; FX.floatAt(rollsStat, `+${ev.rolls} 🎲`, 'gold'); }
            if (ev.shield) { shields = Math.min(Lg.SHIELD_MAX, shields + ev.shield); renderScene(); }
            K.msg(L(ev.text).replace('{n}', fmtN(c)), 'good'); renderStats(); resolve();
          } }]
        });
      });
    }
    function showQuiz(tile) {
      return new Promise(resolve => {
        const q = Lg.QUIZ[Math.floor(rng.next() * Lg.QUIZ.length)];
        ctx.sound('question');
        const m = UI.modal({
          dismissible: false,
          html: `<div class="db-card db-quiz"><div class="db-card-ico">❓</div><h3>${esc(s('quizTitle'))}</h3><p>${esc(L(q.q))}</p><div class="db-quiz-opts">${q.a.map((a, i) => `<button class="db-opt" data-i="${i}">${esc(L(a))}</button>`).join('')}</div></div>`,
          actions: []
        });
        m.box.querySelectorAll('.db-opt').forEach(b => b.addEventListener('click', () => {
          const i = +b.dataset.i, ok = i === q.ok;
          m.box.querySelectorAll('.db-opt').forEach(x => { x.disabled = true; if (+x.dataset.i === q.ok) x.classList.add('db-right'); });
          if (!ok) b.classList.add('db-wrong');
          ctx.sound(ok ? 'ok' : 'bad');
          const gain = (ok ? Lg.QUIZ_RIGHT : Lg.QUIZ_WRONG) * mult;
          later(() => { m.close(); earn(gain, tile); K.msg(ok ? s('quizRight', { n: fmtN(gain) }) : s('quizWrong', { n: fmtN(gain) }), ok ? 'good' : 'accent'); resolve(); }, 800);
        }));
      });
    }
    function showTravel() {
      return new Promise(resolve => {
        ctx.sound('whoosh');
        const m = UI.modal({
          dismissible: false, title: s('travel'),
          html: `<div class="db-travel">${Lg.TILES_DEF.map((t, i) => t.t === 'travel' ? '' : `<button class="db-tbtn db-t-${t.t}" data-i="${i}">${Art.tile(t.t)}<small>${esc(L(Lg.TILE_NAMES[i]))}</small>${t.v ? `<b>+${t.v}</b>` : ''}</button>`).join('')}</div>`,
          actions: []
        });
        m.box.querySelectorAll('.db-tbtn').forEach(b => b.addEventListener('click', async () => {
          const i = +b.dataset.i; m.close(); ctx.sound('whoosh');
          if (i < pos) onLap(); // travelling past Start completes the lap
          pos = i; mePiece.classList.add('db-flying'); placePiece(mePiece, pos, 0, false);
          await wait(520); mePiece.classList.remove('db-flying');
          if (destroyed) return resolve();
          await landOn(pos); resolve();
        }));
      });
    }
    async function moveBots() {
      for (let i = 0; i < bots.length; i++) {
        const b = bots[i], steps = Lg.rollDice(rng).reduce((x, y) => x + y, 0);
        const adv = Lg.advance(b.pos, steps); b.pos = adv.pos;
        const el = pieceEls[i]; el.classList.add('db-flying'); placePiece(el, b.pos, i + 1, false);
        const def = Lg.TILES_DEF[b.pos]; if (def.v) b.coins += def.v; if (adv.laps) b.coins += Lg.LAP_BONUS;
        await wait(160); el.classList.remove('db-flying');
        if (destroyed) return;
      }
    }
    function offerRolls() {
      ctx.sound('bad');
      const m = UI.modal({
        title: s('noRolls'),
        html: `<p>${esc(s('noRollsText', { n: Lg.ROLL_AD }))}</p><p class="small muted db-next">${esc(s('nextRoll', { t: fmtT(Lg.rollsNextIn(rolls, now())) }))}</p>`,
        actions: [{ label: s('wait'), cls: 'btn-ghost' }, { label: `▶ ${s('adRolls', { n: Lg.ROLL_AD })}`, cls: 'btn-ad', async onClick() { const ok = await ctx.ad(); if (ok && !destroyed) { rolls = { r: Math.min(Lg.ROLL_MAX, Lg.rollsAt(rolls, now()).r + Lg.ROLL_AD), t: now() }; save(); renderStats(); FX.burstAt(rollsStat, { type: 'sparks', count: 14 }); ctx.sound('zap'); } } }]
      });
      m.actions.classList.add('stack');
    }
    rollBtn.addEventListener('click', () => { if (!busy) { ctx.sound('tap'); doRoll(); } });

    /* ---------- building ---------- */
    lmsEl.addEventListener('click', e => {
      const b = e.target.closest('[data-up]'); if (!b) return;
      upgrade(+b.dataset.up, b);
    });
    function upgrade(i, btn) {
      const lvl = lm[i]; if (lvl >= Lg.LEVELS) return false;
      const c = Lg.cost(town, i, lvl);
      if (coins < c) { K.msg(s('notEnough'), 'bad'); ctx.sound('bad'); if (btn) FX.shake(btn); return false; }
      coins -= c; lm[i] = lvl + 1; // spending does not reduce the weekly score
      const name = L(Lg.LANDMARKS[i].name);
      ctx.sound('brick'); later(() => ctx.sound('ok'), 220);
      renderScene(); renderStats(); renderLandmarks();
      const g = sceneHost.querySelector(`.db-lm[data-lm="${i}"]`); if (g) { g.classList.add('db-grow'); }
      FX.burstAt(sceneHost, { type: 'sparks', count: 16, spread: 90, lift: 40, gravity: 60 });
      K.msg(s('built', { name, n: lm[i] }), 'good');
      // Sticker
      const st = Lg.stickerFor(i, lm[i]);
      if (st >= 0 && !album[st]) { album[st] = true; later(() => { ctx.sound('rare'); ctx.toast(`📒 ${s('sticker', { name: L(Lg.STICKERS[st]) })}`, 'good'); if (album.every(Boolean)) later(() => ctx.toast(`🎉 ${s('albumFull')}`, 'good'), 900); }, 500); }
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
      }, 700);
      return true;
    }
    function nextTown() {
      town++; lm = [0, 0, 0, 0, 0, 0]; project = 0; save();
      sceneHost.classList.add('db-newtown'); later(() => sceneHost.classList.remove('db-newtown'), 900);
      ctx.sound('levelup'); FX.confetti(); renderAll();
    }

    /* ---------- album & leaderboard ---------- */
    function openAlbum() {
      ctx.sound('tap');
      UI.modal({
        title: s('albumTitle'),
        html: `<div class="db-album">${Lg.STICKERS.map((st, j) => { const li = Math.floor(j / 2), lvl = j % 2 ? 4 : 2; return `<div class="db-stkcard${album[j] ? ' on' : ''}">${album[j] ? Art.sticker(j) : '<span class="db-q">?</span>'}<b>${esc(album[j] ? L(st) : s('stickerHint', { name: L(Lg.LANDMARKS[li].name), n: lvl }))}</b></div>`; }).join('')}</div>
          <p class="small muted" style="margin:10px 0 0;text-align:center">${album.filter(Boolean).length}/12</p>`,
        actions: [{ label: Kit.t('close'), cls: 'btn-primary' }]
      });
    }
    function openBoard() {
      ctx.sound('tap');
      const wk = Lg.weekId(now());
      const rows = [{ name: s('you'), coins: week.id === wk ? week.coins : 0, color: '#4f46e5', me: true }]
        .concat(Lg.BOTS.map((b, i) => ({ name: b.name, coins: Lg.botWeekly(wk, i, now(), bots[i].coins), color: b.color })))
        .sort((a, b) => b.coins - a.coins);
      UI.modal({
        title: s('boardTitle'),
        html: `<div class="db-rank">${rows.map((r, i) => `<div class="db-rrow${r.me ? ' db-me' : ''}"><span class="db-rpos">${['🥇', '🥈', '🥉', '4.'][i]}</span><span class="db-rpiece">${Art.piece(r.color, r.me)}</span><b>${esc(r.name)}</b><span class="db-rcoins">🪙 ${fmtN(r.coins)}</span></div>`).join('')}</div><p class="small muted" style="margin:10px 0 0">${esc(s('bots'))}</p>`,
        actions: [{ label: Kit.t('close'), cls: 'btn-primary' }]
      });
    }

    /* ---------- ticking / pause ---------- */
    let iv = null, pausedBlitz = 0;
    function tick() {
      if (destroyed) return;
      renderRollBtn(); renderBlitz();
      const rs = Lg.rollsAt(rolls, now()); if (rs.r !== rolls.r) { rolls = rs; K.stat('rolls', `${rs.r}/${Lg.ROLL_MAX}`); }
      if (blitzUntil && blitzUntil <= now()) { blitzUntil = 0; renderBlitz(); save(); }
      const nx = document.querySelector('.db-next'); if (nx) nx.textContent = s('nextRoll', { t: fmtT(Lg.rollsNextIn(rolls, now())) });
    }
    function startTick() { if (!iv) iv = setInterval(tick, 1000); }
    function stopTick() { if (iv) { clearInterval(iv); iv = null; } }
    const onVis = () => {
      if (document.hidden) { stopTick(); pausedBlitz = blitzUntil ? Math.max(0, blitzUntil - now()) : 0; save(); }
      else { if (pausedBlitz) { blitzUntil = now() + pausedBlitz; pausedBlitz = 0; } tick(); startTick(); }
    };
    document.addEventListener('visibilitychange', onVis);

    /* ---------- start ---------- */
    if (!load()) { fresh(); save(); }
    renderAll();
    showDice(1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6), false);
    later(() => placeAll(true), 50);
    startTick();

    root.__game = {
      logic: Lg,
      state: () => ({ town, pos, coins, laps: lapTotal, lapsSinceBlitz, blitz: isBlitz(), rolls: Lg.rollsAt(rolls, now()).r, lm: lm.slice(), project, shields, mult, album: album.slice(), bots: JSON.parse(JSON.stringify(bots)), week: Object.assign({}, week), rng: rng.state, busy }),
      roll: (a, b) => doRoll(a && b ? [a, b] : null),
      travel: async i => { if (busy) return false; busy = true; pos = i; placePiece(mePiece, pos, 0, false); await wait(300); await landOn(pos); busy = false; save(); renderStats(); return true; },
      upgrade: i => upgrade(i),
      setMult: m => { mult = m; multSeg.set(String(m)); renderRollBtn(); },
      win() { for (let i = 0; i < 6; i++) if (lm[i] < Lg.LEVELS) { coins += Lg.cost(town, i, lm[i]); return upgrade(i); } return false; },
      complete() { for (let i = 0; i < 5; i++) { if (lm[i] < Lg.LEVELS) { if (lm[i] < 2) album[Lg.stickerFor(i, 2)] = true; album[Lg.stickerFor(i, 4)] = true; completions++; } lm[i] = Lg.LEVELS; } while (lm[5] < Lg.LEVELS - 1) lm[5]++; renderScene(); renderLandmarks(); coins += Lg.cost(town, 5, lm[5]); return upgrade(5); },
      give(kind, n = 100) { if (kind === 'coins') earn(n, coinsStat); else if (kind === 'rolls') rolls = { r: Math.max(0, Math.min(Lg.ROLL_MAX, Lg.rollsAt(rolls, now()).r + n)), t: now() }; save(); renderStats(); renderLandmarks(); },
      blitz() { blitzUntil = now() + Lg.BLITZ_MS; renderBlitz(); },
      reset() { fresh(); save(); renderAll(); }
    };

    return {
      destroy() {
        destroyed = true; stopTick(); ro.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        timers.forEach(id => clearTimeout(id)); timers.clear();
        delete root.__game;
      }
    };
  }

  /* =====================================================================
     Card art
     ===================================================================== */
  const dieSvg = (x, y, v, s, rot) => {
    const pip = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[v];
    return `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" rx="${s * .22}" fill="#fff" stroke="#d6dbe3" stroke-width="1.5"/><rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s * .35}" rx="${s * .22}" fill="#fff" opacity=".6"/>${pip.map(([a, b]) => `<circle cx="${a * s * .26}" cy="${b * s * .26}" r="${s * .09}" fill="#17202b"/>`).join('')}</g>`;
  };
  function thumb() {
    return `<defs><linearGradient id="dbT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bfe3ff"/><stop offset="1" stop-color="#4ea8de"/></linearGradient></defs>
      <rect width="160" height="80" fill="url(#dbT)"/>
      ${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${8 + i * 24}" y="54" width="20" height="20" rx="4" fill="#fff" opacity="${i === 2 ? 1 : .8}" ${i === 2 ? 'stroke="#f59e0b" stroke-width="2"' : ''}/>`).join('')}
      <ellipse cx="66" cy="54" rx="6" ry="1.6" fill="#000" opacity=".2"/>
      <g transform="translate(66 44) scale(.9)">${Art.piece('#4f46e5', true).replace(/<\/?svg[^>]*>/g, '').replace(/class="db-pawn"/, '')}</g>
      ${dieSvg(112, 26, 5, 24, -12)}${dieSvg(138, 34, 3, 22, 14)}`;
  }
  function art() {
    const house = (x, y, w, h, roof, wall) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${wall}"/><path d="M${x - 4} ${y} L${x + w / 2} ${y - h * .5} L${x + w + 4} ${y}Z" fill="${roof}"/>`;
    const tile = (x, y, col, inner) => `<g transform="translate(${x} ${y})"><rect width="34" height="34" rx="8" fill="#fff" filter="url(#dbSh)"/><rect width="34" height="8" rx="4" fill="${col}"/>${inner}</g>`;
    return `<svg viewBox="0 0 320 170" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="dbA1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe3ff"/><stop offset="1" stop-color="#e8f5ff"/></linearGradient>
      <linearGradient id="dbA2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a7dc8c"/><stop offset="1" stop-color="#5fb04e"/></linearGradient>
      <filter id="dbSh" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#1b2a3a" flood-opacity=".22"/></filter></defs>
      <rect width="320" height="170" fill="url(#dbA1)"/>
      <circle cx="270" cy="30" r="14" fill="#fff4b8"/>
      <ellipse cx="80" cy="36" rx="26" ry="8" fill="#fff" opacity=".75"/>
      <rect x="0" y="86" width="320" height="84" fill="url(#dbA2)"/>
      <path d="M0 170 L0 146 Q160 128 320 146 L320 170Z" fill="#4ea8de"/>
      <path d="M30 154q10 2 20 0t20 0M200 158q10 2 20 0t20 0" stroke="#fff" stroke-width="1.6" fill="none" opacity=".5"/>
      ${house(40, 66, 50, 30, '#e76f51', '#fff4e6')}<rect x="48" y="74" width="8" height="9" rx="1" fill="#9ec5e8"/><rect x="74" y="74" width="8" height="9" rx="1" fill="#9ec5e8"/><path d="M36 76h58v6h-58z" fill="#f4b942"/>
      ${house(120, 56, 70, 40, '#9aa5b1', '#fff')}<rect x="130" y="64" width="10" height="11" rx="1" fill="#9ec5e8"/><rect x="150" y="64" width="10" height="11" rx="1" fill="#9ec5e8"/><rect x="170" y="64" width="10" height="11" rx="1" fill="#9ec5e8"/><rect x="149" y="82" width="12" height="14" fill="#8a5a33"/>
      <rect x="222" y="60" width="4" height="36" fill="#8a5a33"/><circle cx="224" cy="52" r="18" fill="#3f9d4a"/><circle cx="212" cy="60" r="11" fill="#56b25f"/><circle cx="236" cy="60" r="11" fill="#56b25f"/>
      <g class="db-art-tiles">
        ${tile(14, 112, '#f1b31c', `<ellipse cx="17" cy="23" rx="8" ry="3.4" fill="#f1b31c"/><ellipse cx="17" cy="20" rx="8" ry="3.4" fill="#ffd54f"/>`)}
        ${tile(54, 112, '#4f46e5', `<rect x="8" y="14" width="18" height="13" rx="2" fill="#fff" stroke="#4f46e5" stroke-width="1.5"/><path d="M9 15l8 6 8-6" fill="none" stroke="#4f46e5" stroke-width="1.5"/>`)}
        ${tile(94, 112, '#4ea8de', `<path d="M17 12l8 2.5v6c0 4.5-3.5 7.5-8 9.5-4.5-2-8-5-8-9.5v-6z" fill="#4ea8de"/><path d="M13 21l3 3 5-5" stroke="#fff" stroke-width="2" fill="none"/>`)}
        ${tile(134, 112, '#e76f51', `<rect x="7" y="13" width="20" height="12" rx="3" fill="#e76f51"/><rect x="10" y="15" width="6" height="5" fill="#bfe3ff"/><rect x="18" y="15" width="6" height="5" fill="#bfe3ff"/><circle cx="12" cy="27" r="2" fill="#374151"/><circle cx="22" cy="27" r="2" fill="#374151"/>`)}
        ${tile(174, 112, '#16a34a', `<path d="M12 28V12" stroke="#374151" stroke-width="2"/><path d="M13 13h11l-3 4 3 4H13z" fill="#16a34a"/>`)}
      </g>
      <g transform="translate(70 100) scale(1.1)" filter="url(#dbSh)">${Art.piece('#4f46e5', true).replace(/<\/?svg[^>]*>/g, '')}</g>
      <g filter="url(#dbSh)">${dieSvg(258, 108, 6, 42, -14)}${dieSvg(292, 134, 4, 36, 16)}</g>
      <path d="M232 92 q14 -22 30 -8" stroke="#fff" stroke-width="2" fill="none" stroke-dasharray="3 4" opacity=".8"/>
      <text x="16" y="24" font-family="system-ui, sans-serif" font-size="13" font-weight="800" fill="#1b2a3a" opacity=".85">Stadtrunde</text>
    </svg>`;
  }

  Games.register({
    id: 'diceboard', icon: '🎲', partner: 'p6', tier: 'top', cat: 'casual', isNew: true,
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
