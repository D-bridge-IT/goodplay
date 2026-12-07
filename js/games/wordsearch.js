// Wortwiese — word search for vocabulary learners. v0.9 pro remake: PixiJS 8 letter tiles, glowing gradient capsules,
// bonus words for coins, streak/daily goal, translation cards that fly up from the grid. 24 topics, 4 languages,
// generator and vocabulary unchanged from v0.8. Prefix .wsx-
(function () {
  'use strict';

  /* =====================================================================
     Vocabulary — 24 topics × 12 concepts, each [de, en, ru, uk]
     ===================================================================== */
  const T = (id, icon, de, en, ru, uk, words) => ({ id, icon, name: { de, en, ru, uk }, words: words.map(w => ({ de: w[0], en: w[1], ru: w[2], uk: w[3] })) });
  const TOPICS = [
    T('animals', '🐾', 'Tiere', 'Animals', 'Животные', 'Тварини', [['Hund', 'dog', 'собака', 'собака'], ['Katze', 'cat', 'кошка', 'кішка'], ['Pferd', 'horse', 'лошадь', 'кінь'], ['Kuh', 'cow', 'корова', 'корова'], ['Schwein', 'pig', 'свинья', 'свиня'], ['Hase', 'rabbit', 'заяц', 'заєць'], ['Fuchs', 'fox', 'лиса', 'лисиця'], ['Bär', 'bear', 'медведь', 'ведмідь'], ['Wolf', 'wolf', 'волк', 'вовк'], ['Maus', 'mouse', 'мышь', 'миша'], ['Vogel', 'bird', 'птица', 'птах'], ['Fisch', 'fish', 'рыба', 'риба']]),
    T('kitchen', '🍳', 'Küche', 'Kitchen', 'Кухня', 'Кухня', [['Messer', 'knife', 'нож', 'ніж'], ['Gabel', 'fork', 'вилка', 'виделка'], ['Löffel', 'spoon', 'ложка', 'ложка'], ['Teller', 'plate', 'тарелка', 'тарілка'], ['Tasse', 'cup', 'чашка', 'чашка'], ['Glas', 'glass', 'стакан', 'склянка'], ['Topf', 'pot', 'кастрюля', 'каструля'], ['Pfanne', 'pan', 'сковорода', 'сковорідка'], ['Herd', 'stove', 'плита', 'плита'], ['Ofen', 'oven', 'духовка', 'духовка'], ['Schüssel', 'bowl', 'миска', 'миска'], ['Kühlschrank', 'fridge', 'холодильник', 'холодильник']]),
    T('school', '🎒', 'Schule', 'School', 'Школа', 'Школа', [['Lehrer', 'teacher', 'учитель', 'учитель'], ['Schüler', 'pupil', 'ученик', 'учень'], ['Tafel', 'board', 'доска', 'дошка'], ['Heft', 'notebook', 'тетрадь', 'зошит'], ['Buch', 'book', 'книга', 'книга'], ['Stift', 'pen', 'ручка', 'ручка'], ['Bleistift', 'pencil', 'карандаш', 'олівець'], ['Pause', 'break', 'перемена', 'перерва'], ['Klasse', 'class', 'класс', 'клас'], ['Aufgabe', 'task', 'задание', 'завдання'], ['Prüfung', 'exam', 'экзамен', 'іспит'], ['Note', 'grade', 'оценка', 'оцінка']]),
    T('city', '🏙️', 'Stadt', 'City', 'Город', 'Місто', [['Straße', 'street', 'улица', 'вулиця'], ['Platz', 'square', 'площадь', 'площа'], ['Brücke', 'bridge', 'мост', 'міст'], ['Bahnhof', 'station', 'вокзал', 'вокзал'], ['Markt', 'market', 'рынок', 'ринок'], ['Park', 'park', 'парк', 'парк'], ['Kirche', 'church', 'церковь', 'церква'], ['Museum', 'museum', 'музей', 'музей'], ['Apotheke', 'pharmacy', 'аптека', 'аптека'], ['Bäckerei', 'bakery', 'пекарня', 'пекарня'], ['Hotel', 'hotel', 'отель', 'готель'], ['Kino', 'cinema', 'кино', 'кіно']]),
    T('weather', '🌦️', 'Wetter', 'Weather', 'Погода', 'Погода', [['Sonne', 'sun', 'солнце', 'сонце'], ['Regen', 'rain', 'дождь', 'дощ'], ['Schnee', 'snow', 'снег', 'сніг'], ['Wind', 'wind', 'ветер', 'вітер'], ['Wolke', 'cloud', 'облако', 'хмара'], ['Nebel', 'fog', 'туман', 'туман'], ['Sturm', 'storm', 'буря', 'буря'], ['Blitz', 'lightning', 'молния', 'блискавка'], ['Donner', 'thunder', 'гром', 'грім'], ['Frost', 'frost', 'мороз', 'мороз'], ['Hitze', 'heat', 'жара', 'спека'], ['Regenbogen', 'rainbow', 'радуга', 'веселка']]),
    T('feelings', '💛', 'Gefühle', 'Feelings', 'Чувства', 'Почуття', [['Freude', 'joy', 'радость', 'радість'], ['Angst', 'fear', 'страх', 'страх'], ['Wut', 'anger', 'гнев', 'гнів'], ['Trauer', 'grief', 'печаль', 'смуток'], ['Liebe', 'love', 'любовь', 'любов'], ['Glück', 'happiness', 'счастье', 'щастя'], ['Stolz', 'pride', 'гордость', 'гордість'], ['Scham', 'shame', 'стыд', 'сором'], ['Hoffnung', 'hope', 'надежда', 'надія'], ['Neugier', 'curiosity', 'любопытство', 'цікавість'], ['Ruhe', 'calm', 'покой', 'спокій'], ['Mut', 'courage', 'смелость', 'сміливість']]),
    T('body', '🫀', 'Körper', 'Body', 'Тело', 'Тіло', [['Kopf', 'head', 'голова', 'голова'], ['Hand', 'hand', 'рука', 'рука'], ['Fuß', 'foot', 'нога', 'нога'], ['Auge', 'eye', 'глаз', 'око'], ['Ohr', 'ear', 'ухо', 'вухо'], ['Nase', 'nose', 'нос', 'ніс'], ['Mund', 'mouth', 'рот', 'рот'], ['Zahn', 'tooth', 'зуб', 'зуб'], ['Haar', 'hair', 'волосы', 'волосся'], ['Herz', 'heart', 'сердце', 'серце'], ['Rücken', 'back', 'спина', 'спина'], ['Knie', 'knee', 'колено', 'коліно']]),
    T('colours', '🎨', 'Farben', 'Colours', 'Цвета', 'Кольори', [['rot', 'red', 'красный', 'червоний'], ['blau', 'blue', 'синий', 'синій'], ['grün', 'green', 'зелёный', 'зелений'], ['gelb', 'yellow', 'жёлтый', 'жовтий'], ['schwarz', 'black', 'чёрный', 'чорний'], ['weiß', 'white', 'белый', 'білий'], ['braun', 'brown', 'коричневый', 'коричневий'], ['grau', 'grey', 'серый', 'сірий'], ['rosa', 'pink', 'розовый', 'рожевий'], ['orange', 'orange', 'оранжевый', 'помаранчевий'], ['lila', 'purple', 'фиолетовый', 'фіолетовий'], ['golden', 'golden', 'золотой', 'золотий']]),
    T('family', '👪', 'Familie', 'Family', 'Семья', 'Сім’я', [['Mutter', 'mother', 'мама', 'мама'], ['Vater', 'father', 'папа', 'тато'], ['Bruder', 'brother', 'брат', 'брат'], ['Schwester', 'sister', 'сестра', 'сестра'], ['Oma', 'grandma', 'бабушка', 'бабуся'], ['Opa', 'grandpa', 'дедушка', 'дідусь'], ['Tochter', 'daughter', 'дочь', 'донька'], ['Sohn', 'son', 'сын', 'син'], ['Tante', 'aunt', 'тётя', 'тітка'], ['Onkel', 'uncle', 'дядя', 'дядько'], ['Baby', 'baby', 'малыш', 'малюк'], ['Eltern', 'parents', 'родители', 'батьки']]),
    T('travel', '✈️', 'Reisen', 'Travel', 'Путешествия', 'Подорожі', [['Koffer', 'suitcase', 'чемодан', 'валіза'], ['Ticket', 'ticket', 'билет', 'квиток'], ['Pass', 'passport', 'паспорт', 'паспорт'], ['Flugzeug', 'plane', 'самолёт', 'літак'], ['Zug', 'train', 'поезд', 'потяг'], ['Karte', 'map', 'карта', 'мапа'], ['Strand', 'beach', 'пляж', 'пляж'], ['Urlaub', 'holiday', 'отпуск', 'відпустка'], ['Gepäck', 'luggage', 'багаж', 'багаж'], ['Flughafen', 'airport', 'аэропорт', 'аеропорт'], ['Zelt', 'tent', 'палатка', 'намет'], ['Insel', 'island', 'остров', 'острів']]),
    T('nature', '🌳', 'Natur', 'Nature', 'Природа', 'Природа', [['Baum', 'tree', 'дерево', 'дерево'], ['Blume', 'flower', 'цветок', 'квітка'], ['Wald', 'forest', 'лес', 'ліс'], ['Fluss', 'river', 'река', 'річка'], ['See', 'lake', 'озеро', 'озеро'], ['Berg', 'mountain', 'гора', 'гора'], ['Wiese', 'meadow', 'луг', 'луг'], ['Stein', 'stone', 'камень', 'камінь'], ['Gras', 'grass', 'трава', 'трава'], ['Meer', 'sea', 'море', 'море'], ['Himmel', 'sky', 'небо', 'небо'], ['Erde', 'earth', 'земля', 'земля']]),
    T('sport', '⚽', 'Sport', 'Sport', 'Спорт', 'Спорт', [['Fußball', 'football', 'футбол', 'футбол'], ['Tennis', 'tennis', 'теннис', 'теніс'], ['Schwimmen', 'swimming', 'плавание', 'плавання'], ['Laufen', 'running', 'бег', 'біг'], ['Ball', 'ball', 'мяч', 'м’яч'], ['Tor', 'goal', 'гол', 'гол'], ['Team', 'team', 'команда', 'команда'], ['Sieg', 'victory', 'победа', 'перемога'], ['Trainer', 'coach', 'тренер', 'тренер'], ['Medaille', 'medal', 'медаль', 'медаль'], ['Rad', 'bike', 'велосипед', 'велосипед'], ['Boxen', 'boxing', 'бокс', 'бокс']]),
    T('food', '🍎', 'Essen', 'Food', 'Еда', 'Їжа', [['Brot', 'bread', 'хлеб', 'хліб'], ['Käse', 'cheese', 'сыр', 'сир'], ['Butter', 'butter', 'масло', 'масло'], ['Apfel', 'apple', 'яблоко', 'яблуко'], ['Suppe', 'soup', 'суп', 'суп'], ['Reis', 'rice', 'рис', 'рис'], ['Nudeln', 'pasta', 'макароны', 'макарони'], ['Fleisch', 'meat', 'мясо', 'м’ясо'], ['Salat', 'salad', 'салат', 'салат'], ['Zucker', 'sugar', 'сахар', 'цукор'], ['Salz', 'salt', 'соль', 'сіль'], ['Honig', 'honey', 'мёд', 'мед']]),
    T('clothes', '👕', 'Kleidung', 'Clothes', 'Одежда', 'Одяг', [['Hose', 'trousers', 'брюки', 'штани'], ['Hemd', 'shirt', 'рубашка', 'сорочка'], ['Kleid', 'dress', 'платье', 'сукня'], ['Rock', 'skirt', 'юбка', 'спідниця'], ['Jacke', 'jacket', 'куртка', 'куртка'], ['Mantel', 'coat', 'пальто', 'пальто'], ['Schuhe', 'shoes', 'обувь', 'взуття'], ['Socken', 'socks', 'носки', 'шкарпетки'], ['Mütze', 'hat', 'шапка', 'шапка'], ['Schal', 'scarf', 'шарф', 'шарф'], ['Gürtel', 'belt', 'ремень', 'ремінь'], ['Handschuhe', 'gloves', 'перчатки', 'рукавички']]),
    T('home', '🏠', 'Zuhause', 'Home', 'Дом', 'Дім', [['Tür', 'door', 'дверь', 'двері'], ['Fenster', 'window', 'окно', 'вікно'], ['Tisch', 'table', 'стол', 'стіл'], ['Stuhl', 'chair', 'стул', 'стілець'], ['Bett', 'bed', 'кровать', 'ліжко'], ['Lampe', 'lamp', 'лампа', 'лампа'], ['Sofa', 'sofa', 'диван', 'диван'], ['Schrank', 'wardrobe', 'шкаф', 'шафа'], ['Küche', 'kitchen', 'кухня', 'кухня'], ['Bad', 'bathroom', 'ванная', 'ванна'], ['Treppe', 'stairs', 'лестница', 'сходи'], ['Spiegel', 'mirror', 'зеркало', 'дзеркало']]),
    T('work', '💼', 'Arbeit', 'Work', 'Работа', 'Робота', [['Büro', 'office', 'офис', 'офіс'], ['Chef', 'boss', 'начальник', 'начальник'], ['Kollege', 'colleague', 'коллега', 'колега'], ['Gehalt', 'salary', 'зарплата', 'зарплата'], ['Vertrag', 'contract', 'договор', 'договір'], ['Termin', 'appointment', 'встреча', 'зустріч'], ['Firma', 'company', 'фирма', 'фірма'], ['Computer', 'computer', 'компьютер', 'комп’ютер'], ['Projekt', 'project', 'проект', 'проєкт'], ['Kunde', 'customer', 'клиент', 'клієнт'], ['Bewerbung', 'application', 'заявка', 'заявка'], ['Beruf', 'profession', 'профессия', 'професія']]),
    T('time', '⏰', 'Zeit', 'Time', 'Время', 'Час', [['Stunde', 'hour', 'час', 'година'], ['Minute', 'minute', 'минута', 'хвилина'], ['Tag', 'day', 'день', 'день'], ['Woche', 'week', 'неделя', 'тиждень'], ['Monat', 'month', 'месяц', 'місяць'], ['Jahr', 'year', 'год', 'рік'], ['Morgen', 'morning', 'утро', 'ранок'], ['Abend', 'evening', 'вечер', 'вечір'], ['Nacht', 'night', 'ночь', 'ніч'], ['Heute', 'today', 'сегодня', 'сьогодні'], ['Gestern', 'yesterday', 'вчера', 'вчора'], ['Uhr', 'clock', 'часы', 'годинник']]),
    T('numbers', '🔢', 'Zahlen', 'Numbers', 'Числа', 'Числа', [['eins', 'one', 'один', 'один'], ['zwei', 'two', 'два', 'два'], ['drei', 'three', 'три', 'три'], ['vier', 'four', 'четыре', 'чотири'], ['fünf', 'five', 'пять', 'п’ять'], ['sechs', 'six', 'шесть', 'шість'], ['sieben', 'seven', 'семь', 'сім'], ['acht', 'eight', 'восемь', 'вісім'], ['neun', 'nine', 'девять', 'дев’ять'], ['zehn', 'ten', 'десять', 'десять'], ['hundert', 'hundred', 'сто', 'сто'], ['tausend', 'thousand', 'тысяча', 'тисяча']]),
    T('transport', '🚌', 'Verkehr', 'Transport', 'Транспорт', 'Транспорт', [['Bus', 'bus', 'автобус', 'автобус'], ['Auto', 'car', 'машина', 'машина'], ['Straßenbahn', 'tram', 'трамвай', 'трамвай'], ['Fahrrad', 'bicycle', 'велосипед', 'велосипед'], ['Taxi', 'taxi', 'такси', 'таксі'], ['Schiff', 'ship', 'корабль', 'корабель'], ['Motorrad', 'motorbike', 'мотоцикл', 'мотоцикл'], ['Roller', 'scooter', 'самокат', 'самокат'], ['Lkw', 'truck', 'грузовик', 'вантажівка'], ['Helm', 'helmet', 'шлем', 'шолом'], ['Haltestelle', 'stop', 'остановка', 'зупинка'], ['Benzin', 'petrol', 'бензин', 'бензин']]),
    T('health', '🩺', 'Gesundheit', 'Health', 'Здоровье', 'Здоров’я', [['Arzt', 'doctor', 'врач', 'лікар'], ['Fieber', 'fever', 'лихорадка', 'гарячка'], ['Husten', 'cough', 'кашель', 'кашель'], ['Tablette', 'pill', 'таблетка', 'пігулка'], ['Pflaster', 'plaster', 'пластырь', 'пластир'], ['Schmerz', 'pain', 'боль', 'біль'], ['Impfung', 'vaccine', 'прививка', 'щеплення'], ['Klinik', 'clinic', 'клиника', 'клініка'], ['Zahnarzt', 'dentist', 'стоматолог', 'стоматолог'], ['Rezept', 'prescription', 'рецепт', 'рецепт'], ['Schlaf', 'sleep', 'сон', 'сон'], ['Vitamin', 'vitamin', 'витамин', 'вітамін']]),
    T('music', '🎵', 'Musik', 'Music', 'Музыка', 'Музика', [['Lied', 'song', 'песня', 'пісня'], ['Gitarre', 'guitar', 'гитара', 'гітара'], ['Klavier', 'piano', 'пианино', 'піаніно'], ['Geige', 'violin', 'скрипка', 'скрипка'], ['Trommel', 'drum', 'барабан', 'барабан'], ['Flöte', 'flute', 'флейта', 'флейта'], ['Chor', 'choir', 'хор', 'хор'], ['Konzert', 'concert', 'концерт', 'концерт'], ['Note', 'note', 'нота', 'нота'], ['Stimme', 'voice', 'голос', 'голос'], ['Tanz', 'dance', 'танец', 'танець'], ['Melodie', 'melody', 'мелодия', 'мелодія']]),
    T('garden', '🌻', 'Garten', 'Garden', 'Сад', 'Сад', [['Rose', 'rose', 'роза', 'троянда'], ['Tulpe', 'tulip', 'тюльпан', 'тюльпан'], ['Beet', 'flowerbed', 'грядка', 'грядка'], ['Rasen', 'lawn', 'газон', 'газон'], ['Zaun', 'fence', 'забор', 'паркан'], ['Schaufel', 'shovel', 'лопата', 'лопата'], ['Schlauch', 'hose', 'шланг', 'шланг'], ['Samen', 'seed', 'семена', 'насіння'], ['Wurzel', 'root', 'корень', 'корінь'], ['Kirsche', 'cherry', 'вишня', 'вишня'], ['Erdbeere', 'strawberry', 'клубника', 'полуниця'], ['Biene', 'bee', 'пчела', 'бджола']]),
    T('shopping', '🛒', 'Einkaufen', 'Shopping', 'Покупки', 'Покупки', [['Geld', 'money', 'деньги', 'гроші'], ['Preis', 'price', 'цена', 'ціна'], ['Kasse', 'checkout', 'касса', 'каса'], ['Tüte', 'bag', 'пакет', 'пакет'], ['Rabatt', 'discount', 'скидка', 'знижка'], ['Angebot', 'offer', 'акция', 'акція'], ['Wagen', 'trolley', 'тележка', 'візок'], ['Quittung', 'receipt', 'чек', 'чек'], ['Regal', 'shelf', 'полка', 'полиця'], ['Laden', 'shop', 'магазин', 'магазин'], ['Münze', 'coin', 'монета', 'монета'], ['Schein', 'banknote', 'купюра', 'купюра']]),
    T('hobbies', '🎲', 'Freizeit', 'Hobbies', 'Хобби', 'Хобі', [['Lesen', 'reading', 'чтение', 'читання'], ['Malen', 'painting', 'рисование', 'малювання'], ['Kochen', 'cooking', 'кулинария', 'кулінарія'], ['Angeln', 'fishing', 'рыбалка', 'риболовля'], ['Wandern', 'hiking', 'походы', 'походи'], ['Fotografie', 'photography', 'фотография', 'фотографія'], ['Schach', 'chess', 'шахматы', 'шахи'], ['Puzzle', 'puzzle', 'пазл', 'пазл'], ['Theater', 'theatre', 'театр', 'театр'], ['Spiel', 'game', 'игра', 'гра'], ['Basteln', 'crafting', 'поделки', 'рукоділля'], ['Singen', 'singing', 'пение', 'спів']])
  ];

  /* =====================================================================
     Pure logic — exported as Games.wordsearch.logic for Node tests
     ===================================================================== */
  const Logic = (function () {
    const ALPHA = {
      de: 'EEEEEENNNNNIIIISSSSRRRRAAAATTTTDDDHHHUUULLLCCGGMMOOBBWWFFKKZZPVÄÖÜJYXQ',
      en: 'EEEEEETTTTTAAAAOOOOIIIINNNNSSSRRRHHHLLDDCCUUMMWWFFGGYYPPBBVKJXQZ',
      ru: 'ООООООЕЕЕЕЕАААААИИИИИННННТТТТССССРРРВВВЛЛЛККККММДДППУУЯЯЫЫЬЬГГЗЗБББЧЧЙЙХХЖЖШШЮЦЩЭФЪ',
      uk: 'ОООООАААААИИИИННННВВВІІІІТТТЕЕЕРРРССССЛЛЛКККУУДДММПППЗЗЯЯЬЬБББГГЧЧЙЙХХЖЖШШЇЄЮЦЩФҐ'
    };
    const DIRS8 = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];
    const DIRS = { 8: DIRS8.slice(0, 4), 10: DIRS8.slice(0, 6), 12: DIRS8 };
    const WORDS_FOR = { 8: 6, 10: 8, 12: 10 };
    // Grid form of a word: uppercase, ß→SS, ё→е, no apostrophes/hyphens/spaces.
    const norm = w => w.toUpperCase().replace(/ß/g, 'SS').replace(/Ё/g, 'Е').replace(/[’'\-\s]/g, '');
    const rngOf = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
    const shuffle = (a, rnd) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    // Choose the words of a puzzle: those that fit the grid, random subset, longest first for placement.
    function pickWords(topic, lang, n, rnd) {
      const fit = topic.words.filter(w => norm(w[lang]).length <= n && norm(w[lang]).length >= 3);
      const chosen = shuffle(fit, rnd).slice(0, WORDS_FOR[n]);
      return chosen.sort((a, b) => norm(b[lang]).length - norm(a[lang]).length);
    }

    // Place words into an n×n grid; returns { grid: string[n*n], placements: [{w, r, c, dr, dc, cells}] } or null.
    function place(words, n, dirs, rnd) {
      for (let attempt = 0; attempt < 40; attempt++) {
        const grid = new Array(n * n).fill(''), placements = [];
        let ok = true;
        for (const w of words) {
          const L = w.length; let done = false;
          const order = shuffle(dirs, rnd);
          for (let t = 0; t < 120 && !done; t++) {
            const [dr, dc] = order[t % order.length];
            const r0 = Math.floor(rnd() * n), c0 = Math.floor(rnd() * n);
            const r1 = r0 + dr * (L - 1), c1 = c0 + dc * (L - 1);
            if (r1 < 0 || r1 >= n || c1 < 0 || c1 >= n) continue;
            let fits = true, overlap = 0;
            for (let i = 0; i < L; i++) { const g = grid[(r0 + dr * i) * n + c0 + dc * i]; if (g && g !== w[i]) { fits = false; break; } if (g) overlap++; }
            if (!fits || overlap === L) continue;
            const cells = [];
            for (let i = 0; i < L; i++) { const r = r0 + dr * i, c = c0 + dc * i; grid[r * n + c] = w[i]; cells.push(r * n + c); }
            placements.push({ w, r: r0, c: c0, dr, dc, cells }); done = true;
          }
          if (!done) { ok = false; break; }
        }
        if (ok) return { grid, placements };
      }
      return null;
    }
    function fill(grid, lang, placed, rnd) {
      const a = ALPHA[lang] || ALPHA.en, letters = placed.join('');
      return grid.map(ch => ch || (rnd() < .35 && letters ? letters[Math.floor(rnd() * letters.length)] : a[Math.floor(rnd() * a.length)]));
    }
    // Full puzzle for a topic/lang/size with a seed. Drops the shortest word if placement is impossible (never for the shipped data).
    function generate(topic, lang, n, seed) {
      const rnd = rngOf(seed);
      let words = pickWords(topic, lang, n, rnd);
      let res = null;
      while (!res && words.length >= 3) { res = place(words.map(w => norm(w[lang])), n, DIRS[n], rnd); if (!res) words = words.slice(0, -1); }
      if (!res) return null;
      const grid = fill(res.grid, lang, res.placements.map(p => p.w), rnd);
      return { n, lang, topic: topic.id, grid, words: words.map((w, i) => ({ entry: w, key: res.placements[i].w, cells: res.placements[i].cells })) };
    }

    // Snap a drag from anchor cell (r0,c0) toward a fractional point (py,px in cell units) onto one of 8 directions.
    // Returns the list of cell indices (anchor first).
    function snapLine(r0, c0, py, px, n) {
      const dy = py - (r0 + .5), dx = px - (c0 + .5);
      const dist = Math.hypot(dx, dy);
      if (dist < .6) return [r0 * n + c0];
      const k = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
      const dr = Math.round(Math.sin(k * Math.PI / 4)), dc = Math.round(Math.cos(k * Math.PI / 4));
      const step = (dr && dc) ? Math.SQRT2 : 1;
      let len = Math.round(dist / step);
      const cells = [r0 * n + c0];
      for (let i = 1; i <= len; i++) { const r = r0 + dr * i, c = c0 + dc * i; if (r < 0 || r >= n || c < 0 || c >= n) break; cells.push(r * n + c); }
      return cells;
    }
    // Which unfound word (index) does this selection spell, forwards or backwards? -1 if none.
    function matchSelection(cells, grid, words, found) {
      const str = cells.map(i => grid[i]).join(''), rev = str.split('').reverse().join('');
      for (let i = 0; i < words.length; i++) {
        if (found[i]) continue;
        const w = words[i];
        const same = w.cells.length === cells.length && w.cells.every((c, k) => c === cells[k]);
        const sameRev = w.cells.length === cells.length && w.cells.every((c, k) => c === cells[cells.length - 1 - k]);
        if ((same || sameRev) && (str === w.key || rev === w.key)) return i;
      }
      return -1;
    }

    return { TOPICS, ALPHA, DIRS, WORDS_FOR, norm, rngOf, pickWords, place, fill, generate, snapLine, matchSelection };
  })();

  /* =====================================================================
     Strings
     ===================================================================== */
  const S_BASE = ({
    de: {
      learning: 'Ich lerne', found: 'Gefunden', learned: 'Gelernt', daily: 'Tagesrätsel', topics: 'Themen', drag: 'Ziehe über ein Wort – in alle 8 Richtungen.', dragEasy: 'Ziehe über ein Wort: waagrecht, senkrecht oder diagonal.',
      nice: 'Super!', wrong: 'Kein Wort.', already: 'Schon gefunden.', hintSub: '1. Buchstabe', hintMsg: 'Der erste Buchstabe leuchtet.', resumed: 'Rätsel fortgesetzt.',
      done: 'Alle Wörter gefunden!', cardsTitle: 'Deine Wörter · Übersetzung', cardsSub: 'Tippe eine Karte, um sie umzudrehen.', cont: 'Weiter', nextTopic: 'Nächstes Thema',
      dailyDone: 'Tagesrätsel heute schon gelöst – zum Spaß weiter!', bestTime: 'Beste Zeit', wordsN: '{n} Wörter', sizeEasy: '8×8', sizeMed: '10×10', sizeHard: '12×12',
      rulesHtml: `<p><b>Ziel:</b> Finde alle Wörter des Themas im Buchstabengitter.</p>
        <ul><li>Ziehe mit dem Finger oder der Maus in gerader Linie über ein Wort. 8×8: waagrecht, senkrecht, diagonal. 12×12: auch rückwärts.</li>
        <li>Gefundene Wörter werden farbig markiert und in der Liste abgehakt. Ein Buchstabe kann zu zwei Wörtern gehören.</li>
        <li>Stelle oben ein, welche Sprache du lernst: Das Rätsel ist in dieser Sprache, danach siehst du jedes Wort mit Übersetzung.</li>
        <li>Tipp zeigt den ersten Buchstaben eines fehlenden Wortes (für Münzen oder gegen Anzeige). Sterne: 5 / 8 / 12 je nach Gittergröße.</li>
        <li>Versteckte Bonuswörter des Themas geben Münzen. Tagesziel und Serie belohnen regelmäßiges Üben.</li><li>Das Tagesrätsel ist für alle gleich – vergleiche deine Zeit.</li></ul>`
    },
    en: {
      learning: 'I’m learning', found: 'Found', learned: 'Learned', daily: 'Daily puzzle', topics: 'Topics', drag: 'Drag across a word – in all 8 directions.', dragEasy: 'Drag across a word: across, down or diagonally.',
      nice: 'Nice!', wrong: 'Not a word.', already: 'Already found.', hintSub: '1st letter', hintMsg: 'The first letter is glowing.', resumed: 'Puzzle resumed.',
      done: 'All words found!', cardsTitle: 'Your words · translation', cardsSub: 'Tap a card to flip it.', cont: 'Continue', nextTopic: 'Next topic',
      dailyDone: 'Daily puzzle already solved today – playing for fun!', bestTime: 'Best time', wordsN: '{n} words', sizeEasy: '8×8', sizeMed: '10×10', sizeHard: '12×12',
      rulesHtml: `<p><b>Goal:</b> find all the topic’s words in the letter grid.</p>
        <ul><li>Drag your finger or mouse in a straight line across a word. 8×8: across, down, diagonal. 12×12: backwards too.</li>
        <li>Found words get a coloured capsule and are ticked off in the list. A letter may belong to two words.</li>
        <li>Choose the language you are learning at the top: the puzzle is in that language and afterwards every word is shown with its translation.</li>
        <li>Hint reveals the first letter of a missing word (for coins or for an ad). Stars: 5 / 8 / 12 by grid size.</li>
        <li>Hidden bonus words of the topic give coins. The daily goal and streak reward regular practice.</li><li>The daily puzzle is the same for everyone – compare your time.</li></ul>`
    },
    ru: {
      learning: 'Я учу', found: 'Найдено', learned: 'Выучено', daily: 'Задача дня', topics: 'Темы', drag: 'Проведи по слову — в любом из 8 направлений.', dragEasy: 'Проведи по слову: по горизонтали, вертикали или диагонали.',
      nice: 'Отлично!', wrong: 'Не слово.', already: 'Уже найдено.', hintSub: '1-я буква', hintMsg: 'Первая буква подсвечена.', resumed: 'Головоломка продолжена.',
      done: 'Все слова найдены!', cardsTitle: 'Твои слова · перевод', cardsSub: 'Нажми на карточку, чтобы перевернуть.', cont: 'Дальше', nextTopic: 'Следующая тема',
      dailyDone: 'Задача дня сегодня уже решена — играем ради удовольствия!', bestTime: 'Лучшее время', wordsN: 'Слов: {n}', sizeEasy: '8×8', sizeMed: '10×10', sizeHard: '12×12',
      rulesHtml: `<p><b>Цель:</b> найти все слова темы в сетке букв.</p>
        <ul><li>Проведи пальцем или мышью по прямой через слово. 8×8: по горизонтали, вертикали, диагонали. 12×12: также задом наперёд.</li>
        <li>Найденные слова выделяются цветной капсулой и вычёркиваются из списка. Одна буква может входить в два слова.</li>
        <li>Выбери сверху язык, который учишь: головоломка будет на нём, а после решения каждое слово показывается с переводом.</li>
        <li>Подсказка открывает первую букву ненайденного слова (за монеты или за рекламу). Звёзды: 5 / 8 / 12 в зависимости от размера сетки.</li>
        <li>Спрятанные бонусные слова темы дают монеты. Цель дня и серия награждают регулярную практику.</li><li>Задача дня одинакова для всех — сравни своё время.</li></ul>`
    },
    uk: {
      learning: 'Я вивчаю', found: 'Знайдено', learned: 'Вивчено', daily: 'Задача дня', topics: 'Теми', drag: 'Проведи по слову — у будь-якому з 8 напрямків.', dragEasy: 'Проведи по слову: по горизонталі, вертикалі або діагоналі.',
      nice: 'Чудово!', wrong: 'Не слово.', already: 'Уже знайдено.', hintSub: '1-ша літера', hintMsg: 'Перша літера підсвічена.', resumed: 'Головоломку продовжено.',
      done: 'Усі слова знайдено!', cardsTitle: 'Твої слова · переклад', cardsSub: 'Торкнись картки, щоб перевернути.', cont: 'Далі', nextTopic: 'Наступна тема',
      dailyDone: 'Задачу дня сьогодні вже розв’язано — граємо заради задоволення!', bestTime: 'Найкращий час', wordsN: 'Слів: {n}', sizeEasy: '8×8', sizeMed: '10×10', sizeHard: '12×12',
      rulesHtml: `<p><b>Мета:</b> знайти всі слова теми в сітці літер.</p>
        <ul><li>Проведи пальцем або мишею по прямій через слово. 8×8: по горизонталі, вертикалі, діагоналі. 12×12: також у зворотному напрямку.</li>
        <li>Знайдені слова виділяються кольоровою капсулою та викреслюються зі списку. Одна літера може належати двом словам.</li>
        <li>Обери вгорі мову, яку вивчаєш: головоломка буде нею, а після розв’язання кожне слово показується з перекладом.</li>
        <li>Підказка відкриває першу літеру незнайденого слова (за монети або за рекламу). Зірки: 5 / 8 / 12 залежно від розміру сітки.</li>
        <li>Сховані бонусні слова теми дають монети. Ціль дня та серія винагороджують регулярну практику.</li><li>Задача дня однакова для всіх — порівняй свій час.</li></ul>`
    }
  });
  const LANG_LABEL = { de: 'DE', en: 'EN', ru: 'RU', uk: 'UK' };
  const LANG_NATIVE = { de: 'Deutsch', en: 'English', ru: 'Русский', uk: 'Українська' };
  const LANG_FLAG = { de: '🇩🇪', en: '🇬🇧', ru: '🇷🇺', uk: '🇺🇦' };
  const COLORS = ['#f43f5e', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#0ea5e9', '#6366f1', '#a855f7', '#ec4899', '#84cc16', '#06b6d4', '#d946ef'];

  const S_ADD = {
    de: {
      coins: 'Münzen', bonus: 'Bonuswörter', bonusFound: 'Bonuswort! +{n} Münzen', streak: 'Serie', streakDays: '{n} Tage', goal: 'Tagesziel', goalWords: '{a}/{b} Wörter', goalDone: 'Tagesziel geschafft! +{n} Münzen',
      loading: 'Buchstaben werden gelegt …', loadFail: 'Die Grafik konnte nicht geladen werden.', retry: 'Nochmal versuchen', size: 'Gittergröße', play: 'Spielen', dailySub: 'Für alle gleich · 10×10',
      hintCoins: '{n} Münzen', hintAd: 'Anzeige', learnedCount: 'Gelernte Wörter', rating: 'Bewertung', words: 'Wörter', progress: 'Fortschritt', bonusHow: 'Versteckte Themenwörter geben Münzen',
      noCoins: 'Tipp gegen Anzeige?', perfect: 'Perfekt!', topicPick: 'Thema wählen', langTitle: 'Welche Sprache lernst du?', langSub: 'Die Wörter im Gitter sind in dieser Sprache. Nach jedem Fund siehst du die Übersetzung.', dirTitle: 'Lernrichtung ändern'
    },
    en: {
      coins: 'Coins', bonus: 'Bonus words', bonusFound: 'Bonus word! +{n} coins', streak: 'Streak', streakDays: '{n} days', goal: 'Daily goal', goalWords: '{a}/{b} words', goalDone: 'Daily goal reached! +{n} coins',
      loading: 'Laying out the letters …', loadFail: 'The graphics could not be loaded.', retry: 'Try again', size: 'Grid size', play: 'Play', dailySub: 'Same for everyone · 10×10',
      hintCoins: '{n} coins', hintAd: 'ad', learnedCount: 'Words learned', rating: 'Rating', words: 'Words', progress: 'Progress', bonusHow: 'Hidden topic words give coins',
      noCoins: 'Hint for an ad?', perfect: 'Perfect!', topicPick: 'Choose a topic', langTitle: 'Which language are you learning?', langSub: 'The words in the grid are in this language. After each find you see the translation.', dirTitle: 'Change learning direction'
    },
    ru: {
      coins: 'Монеты', bonus: 'Бонусные слова', bonusFound: 'Бонусное слово! +{n} монет', streak: 'Серия', streakDays: 'Дней: {n}', goal: 'Цель дня', goalWords: '{a}/{b} слов', goalDone: 'Цель дня выполнена! +{n} монет',
      loading: 'Раскладываем буквы …', loadFail: 'Не удалось загрузить графику.', retry: 'Попробовать снова', size: 'Размер сетки', play: 'Играть', dailySub: 'Одна для всех · 10×10',
      hintCoins: '{n} монет', hintAd: 'реклама', learnedCount: 'Выучено слов', rating: 'Оценка', words: 'Слова', progress: 'Прогресс', bonusHow: 'Спрятанные слова темы дают монеты',
      noCoins: 'Подсказка за рекламу?', perfect: 'Идеально!', topicPick: 'Выбор темы', langTitle: 'Какой язык ты учишь?', langSub: 'Слова в сетке — на этом языке. После каждой находки ты увидишь перевод.', dirTitle: 'Сменить направление обучения'
    },
    uk: {
      coins: 'Монети', bonus: 'Бонусні слова', bonusFound: 'Бонусне слово! +{n} монет', streak: 'Серія', streakDays: 'Днів: {n}', goal: 'Ціль дня', goalWords: '{a}/{b} слів', goalDone: 'Ціль дня виконано! +{n} монет',
      loading: 'Розкладаємо літери …', loadFail: 'Не вдалося завантажити графіку.', retry: 'Спробувати ще', size: 'Розмір сітки', play: 'Грати', dailySub: 'Одна для всіх · 10×10',
      hintCoins: '{n} монет', hintAd: 'реклама', learnedCount: 'Вивчено слів', rating: 'Оцінка', words: 'Слова', progress: 'Прогрес', bonusHow: 'Сховані слова теми дають монети',
      noCoins: 'Підказка за рекламу?', perfect: 'Ідеально!', topicPick: 'Вибір теми', langTitle: 'Яку мову ти вивчаєш?', langSub: 'Слова в сітці — цією мовою. Після кожної знахідки ти побачиш переклад.', dirTitle: 'Змінити напрямок навчання'
    }
  };
  for (const l in S_ADD) Object.assign(S_BASE[l], S_ADD[l]);
  const s = Kit.strings(S_BASE);
  const esc = t => UI.escapeHtml(String(t));
  const HINT_COST = 25, BONUS_COINS = 10, GOAL_WORDS = 20, GOAL_COINS = 20;

  /* =====================================================================
     Bonus words: up to 2 unused topic words hidden over filler cells (own RNG, the main puzzle is unchanged)
     ===================================================================== */
  function addBonus(P) {
    const topic = TOPICS.find(t => t.id === P.topic), n = P.n, lang = P.lang;
    const rnd = Logic.rngOf((P.seed ^ 0x5bd1e995) >>> 0);
    const used = new Set(P.words.map(w => w.key)), wordCell = new Set(); P.words.forEach(w => w.cells.forEach(c => wordCell.add(c)));
    const shuf = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const cand = shuf(topic.words.filter(w => { const k = Logic.norm(w[lang]); return k.length >= 3 && k.length <= Math.min(n, 7) && !used.has(k); }), rnd);
    const dirs = Logic.DIRS[n], grid = P.grid.slice(), bonus = [];
    for (const w of cand) {
      if (bonus.length >= 2) break;
      const key = Logic.norm(w[lang]), L = key.length;
      for (let t = 0; t < 200; t++) {
        const [dr, dc] = dirs[Math.floor(rnd() * dirs.length)], r0 = Math.floor(rnd() * n), c0 = Math.floor(rnd() * n);
        const r1 = r0 + dr * (L - 1), c1 = c0 + dc * (L - 1);
        if (r1 < 0 || r1 >= n || c1 < 0 || c1 >= n) continue;
        const cells = []; let ok = true, free = 0;
        for (let i = 0; i < L; i++) { const c = (r0 + dr * i) * n + c0 + dc * i; if (wordCell.has(c) && grid[c] !== key[i]) { ok = false; break; } if (!wordCell.has(c)) free++; cells.push(c); }
        if (!ok || free < 2) continue;
        cells.forEach((c, i) => { grid[c] = key[i]; wordCell.add(c); });
        bonus.push({ entry: w, key, cells }); break;
      }
    }
    P.grid = grid; P.bonus = bonus;
    return P;
  }
  function gen(topic, lang, n, seed) { const P = Logic.generate(topic, lang, n, seed); if (!P) return null; P.seed = seed; return addBonus(P); }
  function matchBonus(cells, P, bfound) {
    for (let i = 0; i < P.bonus.length; i++) {
      if (bfound[i]) continue; const w = P.bonus[i];
      if (w.cells.length !== cells.length) continue;
      if (w.cells.every((c, k) => c === cells[k]) || w.cells.every((c, k) => c === cells[cells.length - 1 - k])) return i;
    }
    return -1;
  }

  /* =====================================================================
     Shared pro helpers (libraries, sound names, sizing)
     ===================================================================== */
  const PRO_URLS = [
    'https://cdn.jsdelivr.net/npm/pixi.js@8.6.6/dist/pixi.min.js',
    'https://cdn.jsdelivr.net/npm/pixi-filters@6.0.5/dist/pixi-filters.js',
    'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js',
    'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/PixiPlugin.min.js'
  ];
  function loadPro() {
    let p;
    if (typeof Kit.pro === 'function') p = Promise.resolve(Kit.pro());
    else if (typeof Kit.loadScripts === 'function') p = Kit.loadScripts(PRO_URLS);
    else p = PRO_URLS.reduce((acc, u) => acc.then(() => Kit.loadScript(u)), Promise.resolve());
    return p.then(() => {
      if (!window.PIXI || !window.gsap) throw new Error('pro libs missing');
      if (window.PixiPlugin && !loadPro.reg) { try { gsap.registerPlugin(PixiPlugin); PixiPlugin.registerPIXI(PIXI); } catch (e) { } loadPro.reg = true; }
    });
  }
  const SND_OLD = {
    ui_tap: 'click', ui_open: 'open', ui_close: 'close', ui_toggle: 'toggle', ui_error: 'bad', ui_back: 'back', select: 'tap', deselect: 'tap', tile_click: 'tap',
    tile_match: 'match', combo_voice: 'rare', win_big: 'fanfare', coins: 'harvest', card_flip: 'pop', whoosh: 'whoosh', warning: 'alarm', write: 'tick', pop: 'pop', unlock: 'levelup', swap_fail: 'bad'
  };
  function sound(ctx, name, opts) {
    const S = window.Snd, bank = S && S.bank;
    const isNew = typeof Kit.pro === 'function' || !bank || bank.ui_tap || bank.tile_match || (S && S.version >= 5);
    if (isNew) return ctx.sound(name, opts);
    const old = bank[name] ? name : (SND_OLD[name] || 'click');
    ctx.sound(old, opts ? (opts.combo || opts.i || opts.step || opts.level) : undefined);
  }
  const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  function rrPath(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function loadImg(src) { return new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }
  const hexNum = h => parseInt(h.slice(1), 16);
  const shade = (hex, k) => { const n = hexNum(hex); const f = c => Math.max(0, Math.min(255, Math.round(c * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  const TOPIC_HUE = i => (i * 47 + 140) % 360;
  const dayKey = (dt = new Date()) => dt.getFullYear() * 10000 + (dt.getMonth() + 1) * 100 + dt.getDate();
  const yesterdayKey = () => { const dt = new Date(); dt.setDate(dt.getDate() - 1); return dayKey(dt); };

  /* =====================================================================
     Game
     ===================================================================== */
  function mount(root, ctx) {
    const d = ctx.data;
    d.topics = d.topics || {}; d.learned = d.learned | 0; d.solved = d.solved | 0; d.daily = d.daily || {};
    if (d.coins == null) d.coins = 30;                 // starter coins (v0.9)
    d.streak = d.streak || { day: 0, count: 0, best: 0 };
    d.today = d.today || { day: 0, words: 0, goal: false };
    d.topicStars = d.topicStars || {};
    d.bonusTotal = d.bonusTotal | 0;
    const SIZES = [8, 10, 12];
    const defaultLearn = () => 'de';   // German words; translation in the UI language (EN for a German UI)
    const firstStart = !['de', 'en', 'ru', 'uk'].includes(d.learn);
    let learn = ['de', 'en', 'ru', 'uk'].includes(d.learn) ? d.learn : defaultLearn();
    let size = SIZES.includes(d.size) ? d.size : 8;
    let topicIdx = Math.min(TOPICS.length - 1, d.topic | 0);
    let daily = false;
    const A11Y = ctx.a11y || {};
    const el0cls = (A11Y.big ? ' big' : '') + (A11Y.hc ? ' hc' : '');
    const GLYPH = A11Y.hc ? 0x111111 : 0x2a4a2f;
    const transLang = () => learn !== LANG ? LANG : (LANG === 'de' ? 'en' : 'de');

    let P = null, found = [], bfound = [], seed = 0, over = false, started = false, destroyed = false, hintUsed = 0, ready = false, streakN = 0;
    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!destroyed) fn(); }, ms); timers.add(id); return id; };
    const snd = (n, o) => sound(ctx, n, o);

    /* ---------- DOM chrome ---------- */
    root.innerHTML = '';
    const el = document.createElement('div'); el.className = 'wsx' + el0cls;
    el.innerHTML = `
      <div class="wsx-stage"></div>
      <div class="wsx-hud">
        <button class="wsx-topic" data-act="topics"></button>
        <div class="wsx-pills">
          <span class="wsx-pill" data-p="found"><i class="wsx-ic wsx-ic-lens"></i><b>0/0</b><small>${esc(s('found'))}</small></span>
          <span class="wsx-pill" data-p="time"><i class="wsx-ic wsx-ic-clock"></i><b>0:00</b><small>${esc(Kit.t('time'))}</small></span>
          <span class="wsx-pill wsx-coinpill" data-p="coins"><i class="wsx-ic wsx-ic-coin"></i><b>${d.coins}</b><small>${esc(s('coins'))}</small></span>
        </div>
        <div class="wsx-hbtns"><button class="wsx-langbtn" data-act="lang" title="${esc(s('dirTitle'))}"><span class="wsx-lgi">🎓</span><b data-v="dir"></b></button><button class="wsx-round" data-act="rules" title="${esc(Kit.t('rules'))}">?</button></div>
      </div>
      <div class="wsx-msg" aria-live="polite"></div>
      <aside class="wsx-panel">
        <div class="wsx-streak">
          <div class="wsx-flame"><span>🔥</span><b data-v="streak">0</b></div>
          <div class="wsx-goaltxt"><b>${esc(s('goal'))}</b><small data-v="goal"></small><div class="wsx-goalbar"><i data-v="goalbar"></i></div></div>
          <div class="wsx-learned"><small>${esc(s('learnedCount'))}</small><b data-v="learned">${d.learned}</b></div>
        </div>
        <div class="wsx-wordshead"><b>${esc(s('words'))}</b><span class="wsx-bonuschip" title="${esc(s('bonusHow'))}"><i class="wsx-ic wsx-ic-coin"></i><span data-v="bonus">0/0</span> ${esc(s('bonus'))}</span></div>
        <div class="wsx-words"></div>
        <div class="wsx-tools">
          <button class="wsx-tool" data-act="hint"><span class="wsx-ti">💡</span><b>${esc(Kit.t('hint'))}</b><em></em></button>
          <button class="wsx-tool" data-act="new"><span class="wsx-ti">↻</span><b>${esc(Kit.t('newGame'))}</b></button>
          <button class="wsx-tool" data-act="topics"><span class="wsx-ti">🗂</span><b>${esc(s('topics'))}</b></button>
        </div>
      </aside>
      <div class="wsx-loader"><div class="wsx-shimmer"><span>W</span><span>O</span><span>R</span><span>T</span></div><p>${esc(s('loading'))}</p></div>`;
    root.appendChild(el);
    const $ = q => el.querySelector(q);
    const stageEl = $('.wsx-stage'), hud = $('.wsx-hud'), panel = $('.wsx-panel'), msgEl = $('.wsx-msg'), wordsEl = $('.wsx-words'), loader = $('.wsx-loader');
    const pill = id => el.querySelector(`[data-p="${id}"] b`);
    const vEl = k => el.querySelector(`[data-v="${k}"]`);

    function sizeRoot() {
      el.style.height = '';
      if (el.clientHeight >= 200) return;
      const top = root.getBoundingClientRect().top, sc = root.closest('.screen');
      const bottom = sc ? sc.getBoundingClientRect().bottom : innerHeight;
      el.style.height = Math.max(440, bottom - top - 10) + 'px';
    }
    sizeRoot();
    let msgT = 0;
    function msg(text, cls) {
      msgEl.textContent = text || ''; msgEl.className = 'wsx-msg' + (cls ? ' ' + cls : '') + (text ? ' on' : '');
      clearTimeout(msgT); if (text) msgT = later(() => msgEl.classList.remove('on'), 2400);
    }
    function setPill(id, v) { const b = pill(id); if (!b) return; b.textContent = v; if (id !== 'time') Kit.bump(b.parentElement); }
    const timer = Kit.timer(txt => setPill('time', txt));
    function rollNumber(node, from, to, dur = 1) {
      if (!node) return;
      if (!window.gsap) { node.textContent = to; return; }
      const o = { v: from }; gsap.to(o, { v: to, duration: dur, ease: 'power2.out', onUpdate: () => { node.textContent = Math.round(o.v); } });
    }
    function setCoins(v, roll) { const from = d.coins; d.coins = v; ctx.save(); if (roll) rollNumber(pill('coins'), from, v, .8); else pill('coins').textContent = v; Kit.bump(pill('coins').parentElement); renderHintBtn(); }

    el.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b || !ready) return;
      const a = b.dataset.act;
      if (a === 'topics') { snd('ui_open'); openTopics(); }
      else if (a === 'lang') { snd('ui_open'); openLang(); }
      else if (a === 'rules') { snd('ui_open'); Kit.rules(Kit.t('rules'), s('rulesHtml')); }
      else if (a === 'hint') hint();
      else if (a === 'new') { snd('ui_tap'); if (started && !over) Kit.confirm(Kit.t('confirmNew'), () => newGame()); else newGame(); }
    });

    /* ---------- Pixi scene ---------- */
    let app = null;
    const T = {}; const ownTex = []; const tweened = new Set();
    const boardTw = new Set();
    const keep = t => { boardTw.add(t); t.eventCallback('onComplete', ((f) => function () { boardTw.delete(t); if (f) f.apply(this, arguments); })(t.eventCallback('onComplete'))); return t; };
    const tw = (target, vars) => { tweened.add(target); return keep(gsap.to(target, vars)); };
    const ftw = (target, a, b) => { tweened.add(target); return keep(gsap.fromTo(target, a, b)); };
    const killBoardTw = () => { boardTw.forEach(t => t.kill()); boardTw.clear(); };
    const texFrom = c => { const t = PIXI.Texture.from(c); ownTex.push(t); return t; };
    let bgSprite, bgShade, motes = [], sceneC, boardC, frameSp, tilesC, capC, glyphC, fxC, partC, liveCap = null, hintG;
    let cells = [];              // {tile, glyph, x, y}
    let vp = { x: 0, y: 0, w: 300, h: 300 }, cs = 40, bx = 0, by = 0, bakedCs = 0, shake = 0, hintCell = -1, hintT = 0;
    const caps = [];             // found capsules {sp, shine, mask, i}
    const RES = Math.min(window.devicePixelRatio || 1, 2);

    function bakeTile(c) {
      const S2 = Math.ceil(c * RES), cv = canvasOf(S2, S2), g = cv.getContext('2d'), k = S2 / 100;
      g.scale(k, k);
      g.fillStyle = 'rgba(60,90,40,.28)'; rrPath(g, 6, 9, 88, 88, 20); g.fill();
      g.fillStyle = '#d9c9a3'; rrPath(g, 5, 7, 90, 88, 20); g.fill();
      const gr = g.createLinearGradient(0, 4, 0, 92); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.6, '#fbf6e9'); gr.addColorStop(1, '#efe5cc');
      g.fillStyle = gr; rrPath(g, 5, 3, 90, 86, 20); g.fill();
      g.save(); rrPath(g, 5, 3, 90, 86, 20); g.clip();
      g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(36, 16, 30, 9, -.2, 0, Math.PI * 2); g.fill();
      g.restore();
      g.strokeStyle = 'rgba(150,120,70,.35)'; g.lineWidth = 1.6; rrPath(g, 5.8, 3.8, 88.4, 84.4, 19); g.stroke();
      return cv;
    }
    function bakeGlyph(ch, c) {
      const S2 = Math.ceil(c * RES), cv = canvasOf(S2, S2), g = cv.getContext('2d');
      g.font = `900 ${Math.round(S2 * .56)}px "Trebuchet MS", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#fff'; g.fillText(ch, S2 / 2, S2 * .49);
      return cv;
    }
    // Capsule for a 9-slice sprite: left cap colour a, right cap colour b, the stretched middle carries the gradient.
    function bakeCap(h, a, b, glow) {
      const H = Math.ceil(h * RES), pad = glow ? Math.ceil(H * .35) : 0, W = H * 3 + pad * 2, cv = canvasOf(W, H + pad * 2), g = cv.getContext('2d');
      if (glow) { g.filter = `blur(${Math.round(pad * .5)}px)`; g.fillStyle = 'rgba(255,255,255,.95)'; rrPath(g, pad, pad, H * 3, H, H / 2); g.fill(); return cv; }
      const gr = g.createLinearGradient(H * .5, 0, H * 2.5, 0); gr.addColorStop(0, a); gr.addColorStop(1, b);
      g.fillStyle = gr; rrPath(g, 0, 0, W, H, H / 2); g.fill();
      const gl = g.createLinearGradient(0, 0, 0, H); gl.addColorStop(0, 'rgba(255,255,255,.55)'); gl.addColorStop(.45, 'rgba(255,255,255,.08)'); gl.addColorStop(1, 'rgba(0,0,0,.12)');
      g.fillStyle = gl; rrPath(g, 0, 0, W, H, H / 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = Math.max(1.5, H * .05); rrPath(g, g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth, H / 2 - 1); g.stroke();
      return cv;
    }
    function bakeFrame(w, h) {
      const k = RES, cv = canvasOf(w * k, h * k), g = cv.getContext('2d'); g.scale(k, k);
      const r = Math.min(34, w * .06);
      g.shadowColor = 'rgba(20,50,20,.45)'; g.shadowBlur = 26; g.shadowOffsetY = 12;
      const wood = g.createLinearGradient(0, 0, 0, h); wood.addColorStop(0, '#c98d4e'); wood.addColorStop(1, '#8a5527');
      g.fillStyle = wood; rrPath(g, 8, 6, w - 16, h - 18, r); g.fill(); g.shadowColor = 'transparent';
      g.strokeStyle = 'rgba(255,230,180,.55)'; g.lineWidth = 2; rrPath(g, 9, 7, w - 18, h - 20, r); g.stroke();
      const inset = Math.max(10, w * .022);
      const paper = g.createLinearGradient(0, inset, 0, h - inset); paper.addColorStop(0, '#f6efd9'); paper.addColorStop(1, '#e9dcb8');
      g.fillStyle = paper; rrPath(g, 8 + inset, 6 + inset, w - 16 - inset * 2, h - 18 - inset * 2, r * .65); g.fill();
      g.save(); rrPath(g, 8 + inset, 6 + inset, w - 16 - inset * 2, h - 18 - inset * 2, r * .65); g.clip();
      g.shadowColor = 'rgba(80,50,10,.45)'; g.shadowBlur = 14; g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,.25)'; rrPath(g, 8 + inset - 5, 6 + inset - 5, w - 16 - inset * 2 + 10, h - 18 - inset * 2 + 10, r * .65); g.stroke();
      g.restore();
      return cv;
    }
    function bakeSpark() {
      const c = canvasOf(48, 48), g = c.getContext('2d');
      const gr = g.createRadialGradient(24, 24, 0, 24, 24, 24); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 48, 48); return c;
    }
    function bakeShine() {
      const c = canvasOf(64, 128), g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 128); return c;
    }

    /* ---------- background ---------- */
    let bgKey = '', bgImgs = {}, bgImgTex = {}, bgOwned = null;
    function proceduralBg(w, h) {
      const c = canvasOf(w, h), g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#bfe9ff'); gr.addColorStop(.5, '#e8f8d8'); gr.addColorStop(1, '#7cc96a');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(80,170,80,.6)'; g.beginPath(); g.moveTo(0, h * .7); for (let x = 0; x <= w; x += w / 6) g.quadraticCurveTo(x + w / 12, h * .62, x + w / 6, h * .7); g.lineTo(w, h); g.lineTo(0, h); g.fill();
      let a = 7; const r = () => ((a = (a * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 60; i++) { g.fillStyle = ['#fde047', '#f472b6', '#fff', '#a78bfa'][i % 4]; g.beginPath(); g.arc(r() * w, h * .72 + r() * h * .28, 2 + r() * 4, 0, Math.PI * 2); g.fill(); }
      return c;
    }
    function vignette(w, h) {
      const c = canvasOf(w, h), g = c.getContext('2d');
      const rg = g.createRadialGradient(w / 2, h * .45, Math.min(w, h) * .3, w / 2, h / 2, Math.max(w, h) * .78);
      rg.addColorStop(0, 'rgba(255,255,240,.08)'); rg.addColorStop(.55, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(10,40,20,.45)');
      g.fillStyle = rg; g.fillRect(0, 0, w, h); return c;
    }
    async function refreshBg() {
      if (!app) return;
      const w = app.screen.width, h = app.screen.height, kind = w > h * 1.05 ? 'wide' : 'portrait';
      const key = kind + Math.round(w / 40) + 'x' + Math.round(h / 40);
      if (key === bgKey) return; bgKey = key;
      if (!(kind in bgImgs)) bgImgs[kind] = await loadImg(`assets/art/wordsearch_bg_${kind}.jpg`);
      if (destroyed || !app) return;
      const img = bgImgs[kind], oldOwned = bgOwned, oldSh = bgShade.texture !== PIXI.Texture.EMPTY ? bgShade.texture : null;
      let tex;
      if (img) { tex = bgImgTex[kind] || (bgImgTex[kind] = PIXI.Texture.from(img)); bgOwned = null; } else { tex = PIXI.Texture.from(proceduralBg(Math.ceil(w), Math.ceil(h))); bgOwned = tex; }
      bgSprite.texture = tex; const k = Math.max((w + 40) / tex.width, (h + 40) / tex.height); bgSprite.scale.set(k); bgSprite.anchor.set(.5); bgSprite.position.set(w / 2, h / 2);
      bgShade.texture = PIXI.Texture.from(vignette(Math.ceil(w), Math.ceil(h)));
      if (oldOwned && oldOwned !== tex) oldOwned.destroy(true);
      if (oldSh) oldSh.destroy(true);
    }

    /* ---------- particles ---------- */
    const parts = [];
    function emit(x, y, color, n, o = {}) {
      for (let i = 0; i < n; i++) {
        let p = parts.find(q => !q.alive);
        if (!p) { if (parts.length > 200) return; const sp = new PIXI.Sprite(T.spark); sp.anchor.set(.5); sp.blendMode = 'add'; partC.addChild(sp); p = { sp }; parts.push(p); }
        const a = Math.random() * Math.PI * 2, v = (o.speed || 220) * (.35 + Math.random() * .75);
        Object.assign(p, { alive: true, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.lift || 60), life: 0, max: (o.life || .7) * (.6 + Math.random() * .6), g: o.g == null ? 420 : o.g, s0: (o.size || .4) * (.5 + Math.random()) });
        p.sp.visible = true; p.sp.tint = Array.isArray(color) ? color[i % color.length] : color; p.sp.position.set(x, y);
      }
    }
    function stepParts(dt) {
      for (const p of parts) {
        if (!p.alive) continue;
        p.life += dt; if (p.life >= p.max) { p.alive = false; p.sp.visible = false; continue; }
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        const k = 1 - p.life / p.max; p.sp.position.set(p.x, p.y); p.sp.alpha = Math.min(1, k * 1.5); p.sp.scale.set(p.s0 * (.4 + k * .8));
      }
    }

    /* ---------- layout ---------- */
    let wide = false;
    function layoutScreen() {
      sizeRoot();
      const W = el.clientWidth, H = el.clientHeight;
      wide = W >= 820 && W > H * 1.05;
      el.classList.toggle('wide', wide); el.classList.toggle('narrow', !wide);
      if (!app) return;
      app.resize();
      const er = el.getBoundingClientRect(), hr = hud.getBoundingClientRect(), pr = panel.getBoundingClientRect();
      if (wide) vp = { x: 20, y: hr.bottom - er.top + 6, w: pr.left - er.left - 40, h: H - (hr.bottom - er.top) - 20 };
      else vp = { x: 6, y: hr.bottom - er.top + 2, w: W - 12, h: pr.top - hr.bottom - 6 };
      vp.w = Math.max(160, vp.w); vp.h = Math.max(160, vp.h);
      refreshBg();
      if (P) buildGrid();
    }
    function cellCenter(i) { const n = P.n; return { x: bx + (i % n + .5) * cs, y: by + (Math.floor(i / n) + .5) * cs }; }

    function buildGrid() {
      const n = P.n, B = Math.min(vp.w, vp.h, wide ? 760 : 9999);
      const frameIn = Math.max(18, B * .05);
      cs = Math.floor((B - frameIn * 2) / n);
      const bw = cs * n + frameIn * 2;
      bx = Math.round(vp.x + (vp.w - bw) / 2 + frameIn); by = Math.round(vp.y + (vp.h - bw) / 2 + frameIn);
      if (Math.abs(bakedCs - cs) > 1 || !T.tile) {
        bakedCs = cs;
        [T.tile, T.frame, ...Object.values(T.glyph || {}), ...Object.values(T.cap || {})].forEach(t => { if (t) { const k = ownTex.indexOf(t); if (k >= 0) ownTex.splice(k, 1); later(() => { try { t.destroy(true); } catch (e) { } }, 50); } });
        T.tile = texFrom(bakeTile(cs)); T.glyph = {}; T.cap = {};
      }
      if (T.frameKey !== bw) { if (T.frame && !ownTex.includes(T.frame)) { } T.frame = texFrom(bakeFrame(bw + 16, bw + 18)); T.frameKey = bw; }
      const letters = new Set(P.grid); letters.forEach(ch => { if (!T.glyph[ch]) T.glyph[ch] = texFrom(bakeGlyph(ch, cs)); });
      if (boardC) { killBoardTw(); boardC.destroy({ children: true }); }
      boardC = new PIXI.Container(); sceneC.addChildAt(boardC, 0);
      frameSp = new PIXI.Sprite(T.frame); frameSp.scale.set(1 / RES); frameSp.position.set(bx - frameIn - 8, by - frameIn - 6);
      tilesC = new PIXI.Container(); capC = new PIXI.Container(); glyphC = new PIXI.Container(); fxC = new PIXI.Container();
      boardC.addChild(frameSp, tilesC, capC, glyphC, fxC);
      hintG = new PIXI.Graphics(); fxC.addChild(hintG);
      cells = P.grid.map((ch, i) => {
        const c = cellCenter(i);
        const tile = new PIXI.Sprite(T.tile); tile.anchor.set(.5); tile.scale.set(1 / RES); tile.position.set(c.x, c.y);
        const glyph = new PIXI.Sprite(T.glyph[ch]); glyph.anchor.set(.5); glyph.scale.set(1 / RES); glyph.position.set(c.x, c.y - cs * .02); glyph.tint = GLYPH;
        tilesC.addChild(tile); glyphC.addChild(glyph);
        return { tile, glyph, x: c.x, y: c.y };
      });
      caps.length = 0; liveCap = null;
      P.words.forEach((w, i) => { if (found[i]) addCapsule(w.cells, i, true); });
      P.bonus.forEach((w, i) => { if (bfound[i]) addCapsule(w.cells, -1 - i, true); });
      refreshGlyphTints();
    }
    function capTex(kind, a, b) {
      const key = kind + a + b;
      if (!T.cap[key]) T.cap[key] = texFrom(bakeCap(cs * .8, a, b, kind === 'glow'));
      return T.cap[key];
    }
    function makeCap(tex, glow) {
      const H = cs * .8, pad = glow ? Math.ceil(H * RES * .35) / RES : 0;
      const sl = Math.floor(H * RES);
      let sp;
      if (PIXI.NineSliceSprite) sp = new PIXI.NineSliceSprite({ texture: tex, leftWidth: sl + pad * RES, rightWidth: sl + pad * RES, topHeight: 2, bottomHeight: 2 });
      else sp = new PIXI.Sprite(tex);
      sp.scale.set(1 / RES); sp.pivot.set((pad * RES) + H * RES / 2, (pad * RES) + H * RES / 2);
      sp.__pad = pad; sp.__H = H;
      return sp;
    }
    function placeCap(sp, x1, y1, x2, y2) {
      const H = sp.__H, len = Math.hypot(x2 - x1, y2 - y1), pad = sp.__pad;
      sp.position.set(x1, y1); sp.rotation = Math.atan2(y2 - y1, x2 - x1);
      const wpx = (len + H + pad * 2) * RES;
      if (PIXI.NineSliceSprite && sp instanceof PIXI.NineSliceSprite) { sp.width = wpx; sp.height = (H + pad * 2) * RES; }
      else { sp.scale.x = wpx / sp.texture.width / RES; }
    }
    function lineEnds(cl) { const a = cellCenter(cl[0]), b = cellCenter(cl[cl.length - 1]); return [a.x, a.y, b.x, b.y]; }
    function addCapsule(cl, i, instant) {
      const col = i >= 0 ? COLORS[i % COLORS.length] : '#f5b301';
      const c = new PIXI.Container(); capC.addChild(c);
      const sp = makeCap(capTex('cap', shade(col, 1.25), col)); sp.alpha = .92;
      c.addChild(sp);
      const [x1, y1, x2, y2] = lineEnds(cl); placeCap(sp, x1, y1, x2, y2);
      // shine sweep masked by the capsule
      const m = makeCap(capTex('cap', shade(col, 1.25), col)); placeCap(m, x1, y1, x2, y2); c.addChild(m);
      const sh = new PIXI.Sprite(T.shine); sh.anchor.set(.5); sh.blendMode = 'add'; sh.height = cs * 1.4; sh.width = cs * .8; sh.alpha = .9; c.addChild(sh); sh.mask = m;
      const rec = { c, sp, sh, i, x1, y1, x2, y2 }; caps.push(rec);
      const sweep = (delay) => {
        const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
        sh.rotation = Math.atan2(dy, dx) + .5; sh.position.set(x1 - ux * cs, y1 - uy * cs);
        tw(sh, { x: x2 + ux * cs, y: y2 + uy * cs, duration: .55 + len / cs * .06, delay, ease: 'power2.inOut' });
      };
      if (!instant) {
        const len = Math.hypot(x2 - x1, y2 - y1), o = { k: 0 };
        tw(o, { k: 1, duration: .32, ease: 'expo.out', onUpdate: () => placeCap(sp, x1, y1, x1 + (x2 - x1) * o.k, y1 + (y2 - y1) * o.k) });
        sweep(.25); rec.sweepT = 4 + Math.random() * 4;
      } else { sh.position.set(-9999, -9999); rec.sweepT = 2 + Math.random() * 6; }
      rec.sweep = sweep;
      return rec;
    }
    function refreshGlyphTints() {
      const inCap = new Set();
      P.words.forEach((w, i) => { if (found[i]) w.cells.forEach(c => inCap.add(c)); });
      P.bonus.forEach((w, i) => { if (bfound[i]) w.cells.forEach(c => inCap.add(c)); });
      cells.forEach((c, i) => { c.glyph.tint = selSet.has(i) || inCap.has(i) ? 0xffffff : GLYPH; });
    }

    /* ---------- selection ---------- */
    let drag = null, selSet = new Set();
    function local(e) { const r = app.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function cellAt(p) { const n = P.n, px = (p.x - bx) / cs, py = (p.y - by) / cs; return { px, py, r: Math.floor(py), c: Math.floor(px), inside: px >= 0 && py >= 0 && px < n && py < n }; }
    function setSelection(cl, pt) {
      const old = selSet; selSet = new Set(cl);
      cl.forEach((i, k) => { if (!old.has(i)) { const g = cells[i].glyph; gsap.killTweensOf(g.scale); g.scale.set(1.45 / RES); tw(g.scale, { x: 1 / RES, y: 1 / RES, duration: .45, ease: 'elastic.out(1.1, 0.45)' }); ftw(cells[i].tile, { y: cells[i].y - cs * .08 }, { y: cells[i].y, duration: .35, ease: 'bounce.out' }); } });
      if (!liveCap) {
        const glow = makeCap(capTex('glow', '#fff', '#fff'), true); glow.tint = 0x9be7ff; glow.blendMode = 'add'; glow.alpha = .8;
        const sp = makeCap(capTex('cap', '#22d3ee', '#a855f7')); sp.alpha = .88;
        liveCap = { glow, sp }; capC.addChild(glow, sp);
      }
      const a = cellCenter(cl[0]); let b = cellCenter(cl[cl.length - 1]);
      // stretch smoothly toward the finger along the snapped direction
      if (pt && cl.length > 1) {
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
        const proj = Math.max(0, Math.min(len + cs * .45, (pt.x - a.x) * ux + (pt.y - a.y) * uy));
        b = { x: a.x + ux * proj, y: a.y + uy * proj };
      } else if (pt && cl.length === 1) {
        const dx = pt.x - a.x, dy = pt.y - a.y, len = Math.hypot(dx, dy), m = Math.min(len, cs * .4);
        if (len > 1) b = { x: a.x + dx / len * m, y: a.y + dy / len * m };
      }
      placeCap(liveCap.sp, a.x, a.y, b.x, b.y); placeCap(liveCap.glow, a.x, a.y, b.x, b.y);
      refreshGlyphTints();
    }
    function clearLive(bad) {
      const lc = liveCap; liveCap = null; selSet = new Set(); refreshGlyphTints();
      if (!lc) return;
      if (bad) {
        lc.sp.tint = 0xff6b6b; lc.glow.tint = 0xff4d4d;
        ftw([lc.sp, lc.glow], { x: '+=0' }, { x: '+=6', duration: .05, yoyo: true, repeat: 5 });
        tw(lc.sp, { alpha: 0, duration: .25, delay: .3 }); tw(lc.glow, { alpha: 0, duration: .25, delay: .3, onComplete: () => { lc.sp.destroy(); lc.glow.destroy(); } });
      } else { lc.sp.destroy(); lc.glow.destroy(); }
    }
    function onDown(e) {
      if (!ready || over || e.button || !P) return;
      const p = local(e), c = cellAt(p); if (!c.inside) return;
      try { stageEl.setPointerCapture(e.pointerId); } catch (_) { }
      if (!started) { started = true; timer.start(); }
      drag = { r0: c.r, c0: c.c, cells: [c.r * P.n + c.c], id: e.pointerId };
      setSelection(drag.cells, p); snd('select');
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.id) {
        if (ready && P && e.pointerType === 'mouse' && !drag) { const c = cellAt(local(e)); stageEl.style.cursor = c.inside && !over ? 'pointer' : 'default'; hoverCell(c.inside ? c.r * P.n + c.c : -1); }
        return;
      }
      const p = local(e), c = cellAt(p);
      const cl = Logic.snapLine(drag.r0, drag.c0, c.py, c.px, P.n);
      const changed = cl.length !== drag.cells.length || cl[cl.length - 1] !== drag.cells[drag.cells.length - 1];
      drag.cells = cl; setSelection(cl, p);
      if (changed && cl.length > 1) snd('tile_click', { step: cl.length });
    }
    let hovered = -1;
    function hoverCell(i) {
      if (i === hovered) return;
      if (hovered >= 0 && cells[hovered]) tw(cells[hovered].tile.scale, { x: 1 / RES, y: 1 / RES, duration: .15 });
      hovered = i;
      if (i >= 0 && cells[i]) tw(cells[i].tile.scale, { x: 1.08 / RES, y: 1.08 / RES, duration: .15, ease: 'back.out(3)' });
    }
    function onUp(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const cl = drag.cells; drag = null;
      if (e.type === 'pointercancel' || cl.length < 2) { clearLive(); return; }
      const i = Logic.matchSelection(cl, P.grid, P.words, found);
      if (i >= 0) { clearLive(); foundWord(i); return; }
      const bi = matchBonus(cl, P, bfound);
      if (bi >= 0) { clearLive(); foundBonus(bi); return; }
      const already = [...P.words.map((w, k) => found[k] && w), ...P.bonus.map((w, k) => bfound[k] && w)].some(w => w && w.cells.length === cl.length && (w.cells.every((c, j) => c === cl[j]) || w.cells.every((c, j) => c === cl[cl.length - 1 - j])));
      clearLive(!already); snd(already ? 'deselect' : 'swap_fail'); msg(already ? s('already') : s('wrong'), 'bad');
    }
    stageEl.addEventListener('pointerdown', onDown); stageEl.addEventListener('pointermove', onMove);
    stageEl.addEventListener('pointerup', onUp); stageEl.addEventListener('pointercancel', onUp);
    stageEl.addEventListener('pointerleave', () => hoverCell(-1));

    function canvasToPage(x, y) { const r = app.canvas.getBoundingClientRect(), er = el.getBoundingClientRect(); return { x: x + r.left - er.left, y: y + r.top - er.top }; }
    function wave(cl, color) {
      cl.forEach((ci, k) => {
        const c = cells[ci];
        later(() => {
          ftw(c.glyph.scale, { x: 1.5 / RES, y: 1.5 / RES }, { x: 1 / RES, y: 1 / RES, duration: .6, ease: 'elastic.out(1, 0.4)' });
          ftw(c.glyph, { y: c.y - cs * .02 - cs * .25 }, { y: c.y - cs * .02, duration: .5, ease: 'bounce.out' });
          emit(c.x, c.y, [color, 0xffffff], 5, { speed: 160, size: .32, life: .55 });
        }, k * 45);
      });
    }
    function foundWord(i) {
      found[i] = true; streakN++;
      const w = P.words[i], col = hexNum(COLORS[i % COLORS.length]);
      addCapsule(w.cells, i, false); refreshGlyphTints(); wave(w.cells, col);
      const combo = Math.min(10, found.filter(Boolean).length);
      snd('tile_match', { combo }); later(() => snd('pop'), 120);
      shake = 3;
      const nice = [s('nice'), S_NICE()[combo % 3]][combo > 2 ? 1 : 0];
      msg(nice, 'good');
      flipChip(i); showTrans(w);
      setPill('found', `${found.filter(Boolean).length}/${P.words.length}`);
      countToday(1);
      persist();
      if (found.every(Boolean)) later(win, 700);
    }
    const S_NICE = () => [s('nice'), s('perfect'), s('nice')];
    function foundBonus(bi) {
      bfound[bi] = true; d.bonusTotal++;
      const w = P.bonus[bi];
      addCapsule(w.cells, -1 - bi, false); refreshGlyphTints(); wave(w.cells, 0xffc400);
      snd('coins'); msg(s('bonusFound', { n: BONUS_COINS }), 'gold');
      const c = cellCenter(w.cells[Math.floor(w.cells.length / 2)]);
      flyCoins(c.x, c.y, 6, () => setCoins(d.coins + BONUS_COINS, true));
      renderBonus(); persist();
    }
    function flyCoins(x, y, n, done) {
      const from = canvasToPage(x, y), pr = pill('coins').parentElement.getBoundingClientRect(), er = el.getBoundingClientRect();
      const tx = pr.left - er.left + 18, ty = pr.top - er.top + pr.height / 2;
      for (let k = 0; k < n; k++) {
        const c = document.createElement('i'); c.className = 'wsx-flycoin'; el.appendChild(c);
        gsap.set(c, { x: from.x, y: from.y, scale: .3 });
        const tl = gsap.timeline({ delay: k * .06, onComplete: () => { c.remove(); if (k === n - 1 && done) done(); if (k % 2 === 0) snd('coin', { i: k }); } });
        tl.to(c, { x: from.x + (Math.random() - .5) * 90, y: from.y - 40 - Math.random() * 50, scale: 1, duration: .3, ease: 'power2.out' })
          .to(c, { x: tx, y: ty, scale: .6, duration: .55, ease: 'power3.in' });
      }
    }
    function countToday(nw) {
      const today = dayKey();
      if (d.today.day !== today) d.today = { day: today, words: 0, goal: false };
      if (d.streak.day !== today) { d.streak.count = d.streak.day === yesterdayKey() ? d.streak.count + 1 : 1; d.streak.day = today; d.streak.best = Math.max(d.streak.best | 0, d.streak.count); renderStreak(true); }
      d.today.words += nw;
      if (!d.today.goal && d.today.words >= GOAL_WORDS) { d.today.goal = true; later(() => { snd('unlock'); msg(s('goalDone', { n: GOAL_COINS }), 'gold'); const r = vEl('goalbar').getBoundingClientRect(), cr = app.canvas.getBoundingClientRect(); flyCoins(r.left - cr.left + r.width / 2, r.top - cr.top, 8, () => setCoins(d.coins + GOAL_COINS, true)); }, 900); }
      renderStreak();
    }

    /* ---------- chrome rendering ---------- */
    function renderTopicBtn() {
      renderDir();
      const t = TOPICS[topicIdx], rec = d.topics[t.id] || {};
      const pct = SIZES.filter(n => rec[n]).length / 3;
      $('.wsx-topic').innerHTML = `<span class="wsx-tico" style="--h:${TOPIC_HUE(topicIdx)}"><span>${t.icon}</span><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" class="bg"/><circle cx="18" cy="18" r="16" class="fg" style="stroke-dasharray:${(pct * 100.5).toFixed(1)} 100.5"/></svg></span>
        <span class="wsx-ttxt"><b>${esc(daily ? s('daily') : L(t.name))}</b><small>${P ? P.n + '×' + P.n : ''}</small></span><span class="wsx-chev">▾</span>`;
    }
    function renderDir() { const b = vEl('dir'); if (b) b.textContent = `${LANG_LABEL[learn]} → ${LANG_LABEL[transLang()]}`; }
    function openLang() {
      d.learn = learn; ctx.save();
      const g = overlay('wsx-langov', `
        <div class="wsx-galhead"><h3>🎓 ${esc(s('langTitle'))}</h3><button class="wsx-round" data-close>✕</button></div>
        <p class="wsx-langsub">${esc(s('langSub'))}</p>
        <div class="wsx-langgrid">${['de', 'en', 'ru', 'uk'].map(l => `<button class="wsx-langopt ${l === learn ? 'on' : ''}" data-l="${l}"><span>${LANG_LABEL[l]}</span><b>${LANG_NATIVE[l]}</b><small>${LANG_LABEL[l]} → ${LANG_LABEL[l !== LANG ? LANG : (LANG === 'de' ? 'en' : 'de')]}</small></button>`).join('')}</div>`);
      g.o.querySelectorAll('.wsx-langopt').forEach(b => b.addEventListener('click', () => {
        snd('ui_tap'); const id = b.dataset.l; g.close(); d.learn = id; ctx.save(); if (id === learn) return;
        const go = () => { learn = id; d.learn = id; newGame(); };
        if (started && !over) Kit.confirm(Kit.t('confirmNew'), go); else go();
      }));
    }
    // Translation pop right above the found word: "Schwein — свинья".
    let trPop = null;
    function showTrans(w) {
      const tl = transLang(); if (tl === P.lang || !w.entry[tl]) return;
      if (trPop) { gsap.killTweensOf(trPop); trPop.remove(); }
      const c0 = cellCenter(w.cells[0]), c1 = cellCenter(w.cells[w.cells.length - 1]);
      const pt = canvasToPage((c0.x + c1.x) / 2, Math.min(c0.y, c1.y) - cs * .9);
      const p = document.createElement('div'); p.className = 'wsx-trpop';
      p.innerHTML = `<b>${esc(w.entry[P.lang])}</b><i>—</i><em>${esc(w.entry[tl])}</em>`;
      el.appendChild(p); trPop = p;
      const pw = p.offsetWidth, ew = el.clientWidth;
      const x = Math.max(8, Math.min(ew - pw - 8, pt.x - pw / 2)), y = Math.max(70, pt.y - p.offsetHeight / 2);
      gsap.set(p, { x, y, scale: .4, opacity: 0, transformOrigin: '50% 100%' });
      gsap.timeline({ onComplete: () => { p.remove(); if (trPop === p) trPop = null; } })
        .to(p, { scale: 1, opacity: 1, duration: .45, ease: 'back.out(2.2)' })
        .to(p, { y: y - 14, opacity: 0, duration: .45, ease: 'power2.in' }, '+=2.2');
    }
    const chipTr = w => { const tl = transLang(); return tl !== P.lang && w.entry[tl] ? `<span class="wsx-ctr">${esc(w.entry[tl])}</span>` : ''; };
    function renderWords() {
      wordsEl.innerHTML = P.words.map((w, i) => `<span class="wsx-chip ${found[i] ? 'found' : ''}" style="--c:${COLORS[i % COLORS.length]}"><span class="wsx-chipin"><span class="wsx-cf">${esc(w.entry[P.lang])}</span><span class="wsx-cb"><i>✓</i>${esc(w.entry[P.lang])}</span></span>${found[i] ? chipTr(w) : ''}</span>`).join('');
      setPill('found', `${found.filter(Boolean).length}/${P.words.length}`);
    }
    function flipChip(i) {
      const chip = wordsEl.children[i]; if (!chip) return;
      chip.classList.add('found', 'flipnow');
      if (!chip.querySelector('.wsx-ctr')) chip.insertAdjacentHTML('beforeend', chipTr(P.words[i]));
      later(() => { chip.classList.remove('flipnow'); if (window.FX) FX.burstAt(chip, { type: 'sparks', count: 10, spread: 60 }); }, 280);
    }
    function renderBonus() { vEl('bonus').textContent = `${bfound.filter(Boolean).length}/${P.bonus.length}`; }
    function renderStreak(pop) {
      const today = dayKey(), alive = d.streak.day === today || d.streak.day === yesterdayKey();
      vEl('streak').textContent = alive ? d.streak.count : 0;
      const words = d.today.day === today ? d.today.words : 0;
      vEl('goal').textContent = s('goalWords', { a: Math.min(words, GOAL_WORDS), b: GOAL_WORDS });
      vEl('goalbar').style.width = Math.min(100, words / GOAL_WORDS * 100) + '%';
      $('.wsx-streak').classList.toggle('done', words >= GOAL_WORDS);
      if (pop) Kit.bump($('.wsx-flame'));
    }
    function renderHintBtn() {
      const b = el.querySelector('.wsx-tool[data-act="hint"]'), em = b.querySelector('em');
      if (d.coins >= HINT_COST) { em.innerHTML = `<i class="wsx-ic wsx-ic-coin"></i>${HINT_COST}`; b.classList.remove('ad'); b.title = s('hintCoins', { n: HINT_COST }); }
      else { em.textContent = '▶'; b.classList.add('ad'); b.title = s('hintAd'); }
      b.disabled = over;
    }
    function renderAll() {
      buildGrid(); renderWords(); renderBonus(); renderStreak(); renderTopicBtn(); renderHintBtn();
      msg(P.n === 8 ? s('dragEasy') : s('drag'));
    }

    async function hint() {
      if (over || !P) return;
      const left = P.words.map((w, i) => i).filter(i => !found[i]);
      if (!left.length) return;
      if (d.coins >= HINT_COST) { setCoins(d.coins - HINT_COST, true); snd('coin'); }
      else { const ok = await Kit.useHelp(ctx, 'hint'); if (!ok || destroyed) return; }
      hintUsed++;
      hintCell = P.words[left[Math.floor(Math.random() * left.length)]].cells[0]; hintT = 0;
      const c = cells[hintCell]; ftw(c.glyph.scale, { x: 1.6 / RES, y: 1.6 / RES }, { x: 1 / RES, y: 1 / RES, duration: .7, ease: 'elastic.out(1, .4)' });
      later(() => { hintCell = -1; if (hintG) hintG.clear(); }, 3800);
      if (!started) { started = true; timer.start(); }
      snd('ui_open'); msg(s('hintMsg'), 'accent'); persist();
    }
    function drawHint(dt) {
      if (hintCell < 0 || !hintG) return;
      hintT += dt; const c = cells[hintCell], k = (hintT * 1.6) % 1;
      hintG.clear();
      hintG.circle(c.x, c.y, cs * (.45 + k * .5)).stroke({ width: 4, color: 0xffd23f, alpha: 1 - k });
      hintG.circle(c.x, c.y, cs * .46).stroke({ width: 3, color: 0xff9d00, alpha: .9 });
    }

    /* ---------- game flow ---------- */
    function startPuzzle(sd) {
      seed = sd;
      const topic = TOPICS[topicIdx], n = daily ? 10 : size;
      P = gen(topic, learn, n, seed);
      found = P.words.map(() => false); bfound = P.bonus.map(() => false); over = false; started = false; hintUsed = 0; streakN = 0; hintCell = -1;
      timer.reset(0); closeDone();
      renderAll(); introGrid(); persist();
      if (daily && d.daily.seed === seed && d.daily.done) later(() => msg(s('dailyDone'), 'accent'), 1000);
    }
    function introGrid() {
      const n = P.n;
      cells.forEach((c, i) => {
        const r = Math.floor(i / n), q = i % n, delay = (r + q) * .025;
        c.tile.scale.set(0); c.glyph.scale.set(0);
        tw(c.tile.scale, { x: 1 / RES, y: 1 / RES, duration: .4, delay, ease: 'back.out(2.2)' });
        tw(c.glyph.scale, { x: 1 / RES, y: 1 / RES, duration: .4, delay: delay + .08, ease: 'back.out(2.6)' });
      });
      frameSp.alpha = 0; frameSp.y += 20; tw(frameSp, { alpha: 1, y: frameSp.y - 20, duration: .45, ease: 'power3.out' });
      later(() => snd('whoosh'), 50);
    }
    function newGame() { daily = false; startPuzzle((Math.random() * 1e9) | 0); }
    function startDaily() { daily = true; topicIdx = Kit.daySeed() % TOPICS.length; startPuzzle(Kit.daySeed(11)); }
    function levelSelect(i) { daily = false; topicIdx = Math.max(0, Math.min(TOPICS.length - 1, i | 0)); d.topic = topicIdx; newGame(); }

    function ratingFor(secs) {
      if (hintUsed > 1) return 1;
      const par = P.words.length * (P.n === 8 ? 10 : P.n === 10 ? 14 : 18);
      return hintUsed === 0 && secs <= par ? 3 : 2;
    }
    function win() {
      if (over) return; over = true; timer.stop(); renderHintBtn(); hintCell = -1;
      const secs = timer.seconds, n = P.n, tid = P.topic;
      const rec = d.topics[tid] = d.topics[tid] || {};
      const prevBest = rec[n] || 0;
      if (!prevBest || secs < prevBest) rec[n] = Math.max(1, secs);
      const rating = ratingFor(secs);
      const ts = d.topicStars[tid] = d.topicStars[tid] || {}; ts[n] = Math.max(ts[n] | 0, rating);
      if (daily) d.daily = { seed, done: true, secs };
      const learnedFrom = d.learned;
      d.solved++; d.learned += P.words.length; d.save = null; ctx.save();
      if (d.solved >= 10) ctx.badge('wordsearch_10');
      if (d.learned >= 100) ctx.badge('wordsearch_learn100');
      snd('win');
      // letters ripple across the grid
      cells.forEach((c, i) => { const r = Math.floor(i / n), q = i % n; ftw(c.glyph, { y: c.y - cs * .02 }, { y: c.y - cs * .02 - cs * .22, duration: .18, delay: (r + q) * .03, yoyo: true, repeat: 1, ease: 'power1.out' }); });
      later(() => emit(bx + cs * n / 2, by + cs * n / 2, [0xffd23f, 0x7cf2c4, 0xff7aa8, 0xffffff], 46, { speed: 520, size: .45, life: 1.1 }), 400);
      renderTopicBtn();
      later(() => showDone(secs, prevBest, rating, learnedFrom), 1000);
    }
    let doneEl = null;
    function closeDone() { if (doneEl) { doneEl.remove(); doneEl = null; } }
    // Completion: every word floats up from its capsule into a translation card, the cards flip, the learned counter rolls, then stars.
    function showDone(secs, prevBest, rating, learnedFrom) {
      closeDone();
      const tl = transLang();
      doneEl = document.createElement('div'); doneEl.className = 'wsx-done';
      doneEl.innerHTML = `<div class="wsx-donebox">
        <h3>${esc(s('done'))}</h3><p class="wsx-donesub">${esc(s('cardsSub'))}</p>
        <div class="wsx-cards">${P.words.map((w, i) => `<button class="wsx-card" style="--c:${COLORS[i % COLORS.length]}"><span class="wsx-cardin"><span class="wsx-front"><small>${LANG_LABEL[P.lang]}</small><b>${esc(w.entry[P.lang])}</b></span><span class="wsx-back"><small>${LANG_LABEL[tl]}</small><b>${esc(w.entry[tl])}</b></span></span></button>`).join('')}</div>
        <div class="wsx-donestats"><div class="wsx-counter"><small>🎓 ${esc(s('learnedCount'))}</small><b>${learnedFrom}</b><em>+${P.words.length}</em></div>
          </div>
        <button class="wsx-btn3d" data-cont>${esc(s('cont'))} ▶</button></div>`;
      el.appendChild(doneEl);
      const cardEls = [...doneEl.querySelectorAll('.wsx-card')];
      cardEls.forEach((c, i) => c.addEventListener('click', () => { snd('card_flip'); c.classList.toggle('flip'); }));
      // FLIP: start each card at its capsule on the grid
      const er = el.getBoundingClientRect();
      cardEls.forEach((c, i) => {
        const w = P.words[i], mid = cellCenter(w.cells[Math.floor(w.cells.length / 2)]), from = canvasToPage(mid.x, mid.y);
        const r = c.getBoundingClientRect(), cx = r.left - er.left + r.width / 2, cy = r.top - er.top + r.height / 2;
        gsap.fromTo(c, { x: from.x - cx, y: from.y - cy, scale: .35, opacity: 0, rotation: (Math.random() - .5) * 30 }, { x: 0, y: 0, scale: 1, opacity: 1, rotation: 0, duration: .8, delay: .15 + i * .09, ease: 'back.out(1.4)', onStart: () => snd('whoosh') });
        later(() => { c.classList.add('flip'); snd('card_flip'); }, 1100 + i * 120);
      });
      gsap.from(doneEl.querySelector('.wsx-donebox'), { opacity: 0, duration: .3 });
      const tEnd = 1100 + cardEls.length * 120 + 300;
      later(() => {
        const cnt = doneEl.querySelector('.wsx-counter b'); doneEl.querySelector('.wsx-counter').classList.add('on');
        rollNumber(cnt, learnedFrom, d.learned, 1.2); snd('coins'); rollNumber(vEl('learned'), learnedFrom, d.learned, 1.2);
      }, tEnd);
      doneEl.querySelectorAll('.wsx-rating i').forEach((st, k) => later(() => {
        st.classList.add('pop'); if (k < rating) { snd('star', { i: k + 1 }); const r = st.getBoundingClientRect(), cr = app.canvas.getBoundingClientRect(); emit(r.left - cr.left + r.width / 2, r.top - cr.top + r.height / 2, [0xffd23f, 0xffffff], 14, { speed: 260, size: .35 }); }
      }, tEnd + 900 + k * 330));
      doneEl.querySelector('[data-cont]').addEventListener('click', () => { snd('ui_tap'); closeDone(); showResult(secs, prevBest); });
    }
    function showResult(secs, prevBest) {
      const n = P.n, stars = n === 8 ? 5 : n === 10 ? 8 : 12;
      const lines = [`${L(TOPICS[topicIdx].name)} · ${n}×${n} · ${LANG_LABEL[P.lang]}`, `${Kit.t('time')}: ${timer.fmt(secs)}` + (prevBest ? ` · ${s('bestTime')}: ${timer.fmt(Math.min(prevBest, secs))}` : ''), `${s('learned')}: ${d.learned}`];
      Kit.result(ctx, {
        result: 'win', title: s('done'), lines, stars,
        onAgain: () => newGame(),
        onNext: daily ? null : () => levelSelect((topicIdx + 1) % TOPICS.length), nextLabel: s('nextTopic')
      });
    }

    /* ---------- topic gallery ---------- */
    function overlay(cls, html) {
      const o = document.createElement('div'); o.className = 'wsx-ov ' + cls; o.innerHTML = `<div class="wsx-ovbox">${html}</div>`;
      el.appendChild(o);
      const close = () => { snd('ui_close'); o.classList.add('out'); later(() => o.remove(), 220); };
      o.addEventListener('click', e => { if (e.target === o || e.target.closest('[data-close]')) close(); });
      return { o, close };
    }
    function openTopics() {
      const dayT = Kit.daySeed() % TOPICS.length, dailyDone = d.daily.seed === Kit.daySeed(11) && d.daily.done;
      const dateTxt = new Date().toLocaleDateString(window.LOCALE ? LOCALE() : undefined, { weekday: 'long', day: 'numeric', month: 'long' });
      const cards = TOPICS.map((t, i) => {
        const rec = d.topics[t.id] || {}, ts = d.topicStars[t.id] || {}, done = SIZES.filter(n => rec[n]).length;
        const stars = SIZES.reduce((a, n) => a + (ts[n] | 0 || (rec[n] ? 1 : 0)), 0);
        return `<button class="wsx-tc ${!daily && i === topicIdx ? 'on' : ''}" data-i="${i}" style="--h:${TOPIC_HUE(i)};--d:${i * 20}ms">
          <span class="wsx-tcart"><span class="wsx-tcemo">${t.icon}</span><svg class="wsx-ring" viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" class="bg"/><circle cx="18" cy="18" r="16" class="fg" style="stroke-dasharray:${(done / 3 * 100.5).toFixed(1)} 100.5"/></svg></span>
          <b>${esc(L(t.name))}</b>
          <span class="wsx-tcsz">${SIZES.map(n => `<em class="${rec[n] ? 'ok' : ''}">${n}</em>`).join('')}</span>
          <small>★ ${stars}/9</small></button>`;
      }).join('');
      const g = overlay('wsx-gal', `
        <div class="wsx-galhead"><h3>${esc(s('topicPick'))}</h3><button class="wsx-round" data-close>✕</button></div>
        <div class="wsx-setrow"><div><small>${esc(s('size'))}</small><span data-seg="size"></span></div><div><small>🎓 ${esc(s('learning'))}</small><span data-seg="learn"></span></div></div>
        <button class="wsx-daily ${dailyDone ? 'done' : ''}" data-daily="1" style="--h:${TOPIC_HUE(dayT)}"><span class="wsx-dailyemo">${TOPICS[dayT].icon}</span>
          <span class="wsx-dailytxt"><em>📅 ${esc(dateTxt)}</em><b>${esc(s('daily'))} · ${esc(L(TOPICS[dayT].name))}</b><small>${esc(dailyDone ? '✓ ' + s('dailyDone') : s('dailySub'))}</small></span><span class="wsx-play">${esc(s('play'))} ▶</span></button>
        <div class="wsx-tgrid">${cards}</div>`);
      const confirmGo = go => { if (started && !over) Kit.confirm(Kit.t('confirmNew'), go); else go(); };
      const segSize = Kit.segmented(SIZES.map(n => ({ id: String(n), label: n + '×' + n })), String(size), id => confirmGo(() => { size = +id; d.size = size; g.close(); newGame(); }));
      const segLearn = Kit.segmented(['de', 'en', 'ru', 'uk'].map(l => ({ id: l, label: LANG_LABEL[l] })), learn, id => confirmGo(() => { learn = id; d.learn = id; g.close(); newGame(); }));
      g.o.querySelector('[data-seg="size"]').appendChild(segSize.el); g.o.querySelector('[data-seg="learn"]').appendChild(segLearn.el);
      g.o.querySelector('[data-daily]').addEventListener('click', () => { snd('ui_tap'); g.close(); confirmGo(startDaily); });
      g.o.querySelectorAll('.wsx-tc').forEach(b => b.addEventListener('click', () => { snd('ui_tap'); g.close(); confirmGo(() => levelSelect(+b.dataset.i)); }));
    }

    /* ---------- persistence ---------- */
    function persist() {
      d.size = size; d.learn = learn; d.topic = topicIdx;
      d.save = over ? null : { seed, topic: topicIdx, size, learn, daily, found: found.map(f => f ? 1 : 0).join(''), bonus: bfound.map(f => f ? 1 : 0).join(''), ms: timer.ms, started, hintUsed };
      ctx.save();
    }
    function restore() {
      const sv = d.save; if (!sv || !TOPICS[sv.topic] || !['de', 'en', 'ru', 'uk'].includes(sv.learn)) return false;
      if (sv.daily && sv.seed !== Kit.daySeed(11)) return false;
      topicIdx = sv.topic; size = SIZES.includes(sv.size) ? sv.size : 8; learn = sv.learn; daily = !!sv.daily;
      seed = sv.seed; P = gen(TOPICS[topicIdx], learn, daily ? 10 : size, seed);
      if (!P || !sv.found || sv.found.length !== P.words.length) return false;
      found = [...sv.found].map(c => c === '1'); bfound = P.bonus.map((_, i) => (sv.bonus || '')[i] === '1');
      over = false; started = !!sv.started; hintUsed = sv.hintUsed | 0;
      timer.reset(sv.ms | 0); if (started) timer.start();
      renderAll(); introGrid(); msg(s('resumed'), 'accent');
      return true;
    }
    const onVis = () => { if (document.hidden) timer.stop(); else if (started && !over) timer.start(); };
    document.addEventListener('visibilitychange', onVis);
    const ro = new ResizeObserver(() => { if (!destroyed) layoutScreen(); }); ro.observe(el);
    const onWinResize = () => { if (!destroyed) layoutScreen(); };
    window.addEventListener('resize', onWinResize);

    /* ---------- frame loop ---------- */
    let fpsAcc = 0, fpsN = 0, fps = 60;
    function frame(tk) {
      const dt = Math.min(.05, tk.deltaMS / 1000);
      fpsAcc += tk.deltaMS; fpsN++; if (fpsAcc > 500) { fps = Math.round(fpsN * 1000 / fpsAcc); fpsAcc = 0; fpsN = 0; }
      stepParts(dt); drawHint(dt);
      if (liveCap) liveCap.glow.alpha = .6 + .3 * Math.sin(performance.now() / 120);
      for (const c of caps) { c.sweepT -= dt; if (c.sweepT <= 0) { c.sweepT = 5 + Math.random() * 5; c.sweep(0); } }
      if (shake > .1) { sceneC.position.set((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= Math.pow(.85, dt * 60); } else if (sceneC.x || sceneC.y) { sceneC.position.set(0, 0); shake = 0; }
      const W = app.screen.width, H = app.screen.height;
      for (const m of motes) { m.sp.y -= m.v * dt; m.sp.x += Math.sin(m.ph += dt) * 10 * dt; m.sp.alpha = .25 + .25 * Math.sin(m.ph * 1.7); if (m.sp.y < -10) { m.sp.y = H + 10; m.sp.x = Math.random() * W; } }
    }

    /* ---------- boot ---------- */
    async function boot() {
      loader.classList.remove('fail');
      loader.innerHTML = `<div class="wsx-shimmer"><span>W</span><span>O</span><span>R</span><span>T</span></div><p>${esc(s('loading'))}</p>`;
      try { await loadPro(); } catch (e) {
        if (destroyed) return;
        loader.classList.add('fail');
        loader.innerHTML = `<div class="wsx-failcard"><div class="wsx-failic">🔍</div><p>${esc(s('loadFail'))}</p><button class="wsx-btn3d">${esc(s('retry'))}</button></div>`;
        loader.querySelector('button').addEventListener('click', () => { snd('ui_tap'); boot(); });
        return;
      }
      if (destroyed) return;
      app = new PIXI.Application();
      await app.init({ resizeTo: stageEl, backgroundAlpha: 0, antialias: true, resolution: RES, autoDensity: true, preference: 'webgl' });
      if (destroyed) { app.destroy(true); return; }
      stageEl.appendChild(app.canvas); app.canvas.style.touchAction = 'none'; app.stage.eventMode = 'none';
      const bgC = new PIXI.Container(); bgSprite = new PIXI.Sprite(PIXI.Texture.EMPTY); bgShade = new PIXI.Sprite(PIXI.Texture.EMPTY); bgC.addChild(bgSprite, bgShade);
      sceneC = new PIXI.Container(); partC = new PIXI.Container();
      app.stage.addChild(bgC, sceneC); sceneC.addChild(partC);
      T.spark = texFrom(bakeSpark()); T.shine = texFrom(bakeShine());
      for (let i = 0; i < 22; i++) { const sp = new PIXI.Sprite(T.spark); sp.anchor.set(.5); sp.tint = i % 3 ? 0xfff6c8 : 0xc8ffd8; sp.blendMode = 'add'; sp.scale.set(.15 + Math.random() * .25); sp.position.set(Math.random() * 1400, Math.random() * 900); bgC.addChild(sp); motes.push({ sp, v: 8 + Math.random() * 18, ph: Math.random() * 6 }); }
      ready = true;
      layoutScreen();
      if (!restore()) newGame();
      app.ticker.add(frame);
      loader.classList.add('out'); later(() => loader.remove(), 400);
      if (firstStart) later(openLang, 550);   // first visit: make the learning direction an explicit choice
    }
    boot();

    root.__game = {
      logic: Logic, topics: TOPICS, ready: () => ready,
      state: () => P ? ({ topic: TOPICS[topicIdx].id, topicIdx, size: P.n, lang: P.lang, daily, seed, grid: P.grid.slice(), words: P.words.map(w => ({ word: w.entry[P.lang], key: w.key, cells: w.cells })), bonus: P.bonus.map(w => ({ key: w.key, cells: w.cells })), found: found.slice(), bfound: bfound.slice(), over, started, learned: d.learned, coins: d.coins, streak: d.streak.count, today: d.today.words, wide }) : null,
      levelSelect, newGame, startDaily, hint, topics: openTopics,
      select(cl) { const i = Logic.matchSelection(cl, P.grid, P.words, found); if (i >= 0) { foundWord(i); return i; } const b = matchBonus(cl, P, bfound); if (b >= 0) { foundBonus(b); return 100 + b; } return -1; },
      solveStep() { const i = found.indexOf(false); if (i < 0) return false; foundWord(i); return true; },
      bonusStep() { const i = bfound.indexOf(false); if (i < 0) return false; foundBonus(i); return true; },
      win() { P.words.forEach((w, i) => { if (!found[i]) { found[i] = true; addCapsule(w.cells, i, true); } }); refreshGlyphTints(); renderWords(); win(); },
      setLearn(l) { learn = l; d.learn = l; newGame(); },
      cellXY(i) { const c = cellCenter(i), r = app.canvas.getBoundingClientRect(); return { x: c.x + r.left, y: c.y + r.top }; },
      fps: () => fps
    };

    return {
      leaveGuard: () => false,
      destroy() {
        destroyed = true; timer.stop(); timers.forEach(id => clearTimeout(id)); timers.clear();
        ro.disconnect(); window.removeEventListener('resize', onWinResize);
        document.removeEventListener('visibilitychange', onVis);
        if (window.gsap) { tweened.forEach(t => gsap.killTweensOf(t)); cells.forEach(c => { gsap.killTweensOf(c.glyph); gsap.killTweensOf(c.glyph.scale); gsap.killTweensOf(c.tile); gsap.killTweensOf(c.tile.scale); }); el.querySelectorAll('*').forEach(n => gsap.killTweensOf(n)); }
        if (app) { try { app.ticker.remove(frame); app.destroy(true, { children: true }); } catch (e) { } app = null; }
        ownTex.forEach(t => { try { t.destroy(true); } catch (e) { } });
        delete root.__game;
      }
    };
  }

  /* =====================================================================
     Card art
     ===================================================================== */
  const tile = (x, y, ch, sz = 22, fs = 13) => `<rect x="${x}" y="${y}" width="${sz}" height="${sz}" rx="${sz * .22}" fill="#fff" opacity=".92"/><text x="${x + sz / 2}" y="${y + sz * .68}" font-size="${fs}" font-weight="800" font-family="system-ui,sans-serif" fill="#1f3d2b" text-anchor="middle">${ch}</text>`;
  function thumb() {
    const letters = ['W', 'I', 'E', 'S', 'E'];
    return `<defs><linearGradient id="wsT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bbf7d0"/><stop offset="1" stop-color="#4ade80"/></linearGradient></defs>
      <rect width="160" height="80" fill="url(#wsT)"/>
      ${letters.map((c, i) => tile(14 + i * 26, 28, c)).join('')}${tile(14, 2, 'B')}${tile(40, 2, 'A')}${tile(66, 2, 'U')}${tile(92, 2, 'M')}${tile(118, 2, 'K')}${tile(40, 54, 'R')}${tile(66, 54, 'O')}${tile(92, 54, 'T')}
      <rect x="10" y="24" width="131" height="30" rx="15" fill="#f59e0b" opacity=".5"/>
      <circle cx="146" cy="60" r="9" fill="none" stroke="#1f3d2b" stroke-width="3"/><line x1="152" y1="67" x2="158" y2="74" stroke="#1f3d2b" stroke-width="3.5" stroke-linecap="round"/>`;
  }
  function art() {
    const rows = ['WIESEKB', 'HASEOAR', 'BLUMEUO', 'XTSONNE'];
    let g = '';
    rows.forEach((row, r) => [...row].forEach((ch, c) => { g += tile(60 + c * 30, 32 + r * 30, ch, 26, 15); }));
    return `<svg viewBox="0 0 320 170" xmlns="http://www.w3.org/2000/svg"><defs>
      <linearGradient id="wsA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9f99d"/><stop offset=".5" stop-color="#86efac"/><stop offset="1" stop-color="#34d399"/></linearGradient>
      <radialGradient id="wsG" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
      <rect width="320" height="170" fill="url(#wsA)"/><circle cx="60" cy="30" r="70" fill="url(#wsG)"/>
      <path d="M0 150Q60 120 120 150T240 150T320 140V170H0Z" fill="#22c55e" opacity=".45"/>
      <g opacity=".9"><circle cx="28" cy="120" r="7" fill="#fde047"/><circle cx="28" cy="120" r="3" fill="#f97316"/><rect x="26.5" y="126" width="3" height="22" fill="#15803d"/><circle cx="296" cy="112" r="6" fill="#f472b6"/><circle cx="296" cy="112" r="2.5" fill="#fff"/><rect x="294.5" y="118" width="3" height="26" fill="#15803d"/><circle cx="40" cy="146" r="4.5" fill="#fff"/><circle cx="40" cy="146" r="1.8" fill="#fbbf24"/></g>
      ${g}
      <rect x="57" y="29" width="153" height="32" rx="16" fill="#f59e0b" opacity=".5"/>
      <rect x="57" y="89" width="153" height="32" rx="16" fill="#ec4899" opacity=".45"/>
      <rect x="147" y="119" width="123" height="32" rx="16" fill="#6366f1" opacity=".45"/>
      <g transform="translate(246 40)"><circle cx="0" cy="0" r="22" fill="none" stroke="#1f3d2b" stroke-width="6"/><circle cx="0" cy="0" r="18" fill="#fff" opacity=".35"/><line x1="16" y1="16" x2="34" y2="34" stroke="#1f3d2b" stroke-width="8" stroke-linecap="round"/></g>
      <g fill="#fff"><path d="M30 60l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M290 70l1.5 4.5 4.5 1.5-4.5 1.5-1.5 4.5-1.5-4.5-4.5-1.5 4.5-1.5z"/></g>
    </svg>`;
  }

  Games.register({
    id: 'wordsearch', icon: '🔍', partner: 'p4', tier: 'top', cat: 'casual', isNew: true, fullscreen: true,
    name: { de: 'Wortwiese', en: 'Word Meadow', ru: 'Поляна слов', uk: 'Галявина слів' },
    tagline: { de: 'Wortsuche zum Vokabellernen: 24 Themen, 4 Sprachen, jedes Wort mit Übersetzung.', en: 'Word search for vocabulary: 24 topics, 4 languages, every word with its translation.', ru: 'Поиск слов для изучения языка: 24 темы, 4 языка, каждое слово с переводом.', uk: 'Пошук слів для вивчення мови: 24 теми, 4 мови, кожне слово з перекладом.' },
    kicker: { de: 'Wortsuche · Vokabeln', en: 'Word search · vocabulary', ru: 'Поиск слов · словарь', uk: 'Пошук слів · словник' },
    badges: [
      { id: 'wordsearch_10', icon: '🔍', name: { de: '10 Rätsel gelöst', en: '10 puzzles solved', ru: '10 головоломок решено', uk: '10 головоломок розв’язано' } },
      { id: 'wordsearch_learn100', icon: '🎓', name: { de: '100 Wörter gelernt', en: '100 words learned', ru: '100 слов выучено', uk: '100 слів вивчено' } }
    ],
    thumb, art, mount, logic: Logic, bonusGen: gen, matchBonus
  });
})();
