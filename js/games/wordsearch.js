// Wortwiese — word search for vocabulary learners. 24 topics, 4 languages, every found word is shown with its
// translation into the language the learner is studying (D-Bridge integration mission). Prefix .ws-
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
  const s = Kit.strings({
    de: {
      learning: 'Ich lerne', found: 'Gefunden', learned: 'Gelernt', daily: 'Tagesrätsel', topics: 'Themen', drag: 'Ziehe über ein Wort – in alle 8 Richtungen.', dragEasy: 'Ziehe über ein Wort: waagrecht, senkrecht oder diagonal.',
      nice: 'Super!', wrong: 'Kein Wort.', already: 'Schon gefunden.', hintSub: '1. Buchstabe', hintMsg: 'Der erste Buchstabe leuchtet.', resumed: 'Rätsel fortgesetzt.',
      done: 'Alle Wörter gefunden!', cardsTitle: 'Deine Wörter · Übersetzung', cardsSub: 'Tippe eine Karte, um sie umzudrehen.', cont: 'Weiter', nextTopic: 'Nächstes Thema',
      dailyDone: 'Tagesrätsel heute schon gelöst – zum Spaß weiter!', bestTime: 'Beste Zeit', wordsN: '{n} Wörter', sizeEasy: '8×8', sizeMed: '10×10', sizeHard: '12×12',
      rulesHtml: `<p><b>Ziel:</b> Finde alle Wörter des Themas im Buchstabengitter.</p>
        <ul><li>Ziehe mit dem Finger oder der Maus in gerader Linie über ein Wort. 8×8: waagrecht, senkrecht, diagonal. 12×12: auch rückwärts.</li>
        <li>Gefundene Wörter werden farbig markiert und in der Liste abgehakt. Ein Buchstabe kann zu zwei Wörtern gehören.</li>
        <li>Stelle oben ein, welche Sprache du lernst: Das Rätsel ist in dieser Sprache, danach siehst du jedes Wort mit Übersetzung.</li>
        <li>Tipp zeigt den ersten Buchstaben eines fehlenden Wortes (gegen Anzeige – eine Spende). Sterne: 5 / 8 / 12 je nach Gittergröße.</li>
        <li>Das Tagesrätsel ist für alle gleich – vergleiche deine Zeit.</li></ul>`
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
        <li>Hint reveals the first letter of a missing word (for an ad – a donation). Stars: 5 / 8 / 12 by grid size.</li>
        <li>The daily puzzle is the same for everyone – compare your time.</li></ul>`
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
        <li>Подсказка открывает первую букву ненайденного слова (за рекламу — это пожертвование). Звёзды: 5 / 8 / 12 в зависимости от размера сетки.</li>
        <li>Задача дня одинакова для всех — сравни своё время.</li></ul>`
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
        <li>Підказка відкриває першу літеру незнайденого слова (за рекламу — це пожертва). Зірки: 5 / 8 / 12 залежно від розміру сітки.</li>
        <li>Задача дня однакова для всіх — порівняй свій час.</li></ul>`
    }
  });
  const LANG_LABEL = { de: 'DE', en: 'EN', ru: 'RU', uk: 'UK' };
  const COLORS = ['#f43f5e', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#0ea5e9', '#6366f1', '#a855f7', '#ec4899', '#84cc16', '#06b6d4', '#d946ef'];

  /* =====================================================================
     Game
     ===================================================================== */
  function mount(root, ctx) {
    const d = ctx.data;
    d.topics = d.topics || {}; d.learned = d.learned | 0; d.solved = d.solved | 0; d.daily = d.daily || {};
    const SIZES = [8, 10, 12];
    const defaultLearn = () => LANG === 'de' ? 'en' : 'de';
    let learn = ['de', 'en', 'ru', 'uk'].includes(d.learn) ? d.learn : defaultLearn();
    let size = SIZES.includes(d.size) ? d.size : 8;
    let topicIdx = Math.min(TOPICS.length - 1, d.topic | 0);
    let daily = false;
    // Translation target: the interface language, or the other main language when it equals the puzzle language.
    const transLang = () => learn !== LANG ? LANG : (LANG === 'de' ? 'en' : 'de');

    let P = null, found = [], seed = 0, over = false, started = false, destroyed = false, hintUsed = 0;
    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!destroyed) fn(); }, ms); timers.add(id); return id; };

    const K = Kit.shell(root, {
      top: true, cls: 'flush ws-boardwrap',
      stats: [{ id: 'found', icon: '🔍', value: '0/0', label: s('found') }, { id: 'time', icon: '⏱', value: '0:00', label: Kit.t('time') }, { id: 'learned', icon: '🎓', value: d.learned, label: s('learned') }]
    });
    K.el.classList.add('ws');
    // top: size + learning language
    const row1 = document.createElement('div'); row1.className = 'ws-row';
    const segSize = Kit.segmented(SIZES.map(n => ({ id: String(n), label: n + '×' + n })), String(size), id => { const go = () => { size = +id; d.size = size; newGame(); }; if (started && !over) Kit.confirm(Kit.t('confirmNew'), go); else go(); later(() => segSize.set(String(size)), 50); });
    row1.appendChild(segSize.el);
    const learnWrap = document.createElement('div'); learnWrap.className = 'ws-learn';
    learnWrap.innerHTML = `<span>🎓 ${UI.escapeHtml(s('learning'))}</span>`;
    const segLearn = Kit.segmented(['de', 'en', 'ru', 'uk'].map(l => ({ id: l, label: LANG_LABEL[l] })), learn, id => { const go = () => { learn = id; d.learn = id; newGame(); }; if (started && !over) Kit.confirm(Kit.t('confirmNew'), go); else go(); later(() => segLearn.set(learn), 50); });
    learnWrap.appendChild(segLearn.el); row1.appendChild(learnWrap);
    K.top.appendChild(row1);
    const strip = document.createElement('div'); strip.className = 'ws-strip'; K.top.appendChild(strip);

    K.board.innerHTML = `<div class="ws-wrap"><div class="ws-grid"></div><svg class="ws-overlay"></svg></div><div class="ws-words"></div>`;
    const wrap = K.board.querySelector('.ws-wrap'), gridEl = K.board.querySelector('.ws-grid'), svg = K.board.querySelector('.ws-overlay'), wordsEl = K.board.querySelector('.ws-words');
    const foundStat = K.head.querySelector('[data-stat="found"]');

    const hintBtn = K.tool(`<span class="ico">💡</span>${UI.escapeHtml(Kit.t('hint'))}<small>${UI.escapeHtml(s('hintSub'))}</small>`, () => hint());
    K.tool(`<span class="ico">↻</span>${UI.escapeHtml(Kit.t('newGame'))}`, () => { if (started && !over) Kit.confirm(Kit.t('confirmNew'), () => newGame()); else newGame(); });
    K.tool(`<span class="ico">📖</span>${UI.escapeHtml(Kit.t('rules'))}`, () => Kit.rules(Kit.t('rules'), s('rulesHtml')));
    const timer = Kit.timer(txt => K.stat('time', txt));

    /* ---------- rendering ---------- */
    function renderStrip() {
      const dayTopic = Kit.daySeed() % TOPICS.length;
      const dailyRec = d.daily.seed === Kit.daySeed(11) && d.daily.done;
      strip.innerHTML = `<button class="ws-chip ws-daily ${daily ? 'on' : ''} ${dailyRec ? 'done' : ''}" data-daily="1"><i>📅</i><b>${UI.escapeHtml(s('daily'))}</b><small>${UI.escapeHtml(L(TOPICS[dayTopic].name))} · 10×10</small></button>` +
        TOPICS.map((t, i) => {
          const rec = d.topics[t.id] || {};
          const dots = SIZES.map(n => `<em class="${rec[n] ? 'ok' : ''}"></em>`).join('');
          return `<button class="ws-chip ${!daily && i === topicIdx ? 'on' : ''}" data-i="${i}"><i>${t.icon}</i><b>${UI.escapeHtml(L(t.name))}</b><small>${dots}</small></button>`;
        }).join('');
      strip.querySelectorAll('.ws-chip').forEach(b => b.addEventListener('click', () => {
        UI.sound('click');
        const go = () => { if (b.dataset.daily) startDaily(); else { daily = false; topicIdx = +b.dataset.i; d.topic = topicIdx; newGame(); } };
        if (started && !over) Kit.confirm(Kit.t('confirmNew'), go); else go();
      }));
      const on = strip.querySelector('.ws-chip.on'); if (on) later(() => { strip.scrollTo({ left: on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' }); }, 30);
    }
    function renderGrid() {
      const n = P.n; gridEl.style.setProperty('--n', n); gridEl.dataset.n = n;
      gridEl.innerHTML = P.grid.map((ch, i) => `<span class="ws-cell" data-i="${i}">${ch}</span>`).join('');
      svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
      svg.innerHTML = `<g class="ws-caps"></g><line class="ws-live" x1="0" y1="0" x2="0" y2="0" style="display:none"/>`;
      P.words.forEach((w, i) => { if (found[i]) drawCapsule(i, true); });
    }
    function capsuleLine(i) {
      const w = P.words[i], n = P.n, a = w.cells[0], b = w.cells[w.cells.length - 1];
      return { x1: a % n + .5, y1: Math.floor(a / n) + .5, x2: b % n + .5, y2: Math.floor(b / n) + .5 };
    }
    function drawCapsule(i, instant) {
      const { x1, y1, x2, y2 } = capsuleLine(i);
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      el.setAttribute('class', 'ws-cap'); el.setAttribute('x1', x1); el.setAttribute('y1', y1); el.setAttribute('x2', x2); el.setAttribute('y2', y2);
      el.setAttribute('stroke', COLORS[i % COLORS.length]);
      svg.querySelector('.ws-caps').appendChild(el);
      if (!instant) {
        const len = Math.hypot(x2 - x1, y2 - y1) + .8;
        el.style.strokeDasharray = len + 'px'; el.style.strokeDashoffset = len + 'px';
        void el.getBoundingClientRect();
        el.style.transition = `stroke-dashoffset ${260 + len * 40}ms ease-out`; el.style.strokeDashoffset = '0px';
        later(() => { el.style.transition = ''; el.style.strokeDasharray = ''; el.style.strokeDashoffset = ''; }, 320 + len * 40);
      }
    }
    function renderWords() {
      wordsEl.innerHTML = P.words.map((w, i) => `<span class="ws-word ${found[i] ? 'found' : ''}" style="--c:${COLORS[i % COLORS.length]}">${UI.escapeHtml(w.entry[P.lang])}</span>`).join('');
      K.stat('found', `${found.filter(Boolean).length}/${P.words.length}`);
    }
    function renderAll() { renderGrid(); renderWords(); renderStrip(); K.msg(P.n === 8 ? s('dragEasy') : s('drag')); hintBtn.disabled = over; }

    /* ---------- selection ---------- */
    let drag = null; // {anchor, cells}
    const live = () => svg.querySelector('.ws-live');
    function cellAt(cx, cy) {
      const r = gridEl.getBoundingClientRect(), n = P.n;
      const px = (cx - r.left) / r.width * n, py = (cy - r.top) / r.height * n;
      return { px, py, r: Math.floor(py), c: Math.floor(px), inside: px >= 0 && py >= 0 && px < n && py < n };
    }
    function showLive(cells, cls) {
      const n = P.n, a = cells[0], b = cells[cells.length - 1], l = live();
      l.setAttribute('x1', a % n + .5); l.setAttribute('y1', Math.floor(a / n) + .5); l.setAttribute('x2', b % n + .5); l.setAttribute('y2', Math.floor(b / n) + .5);
      l.style.display = ''; l.setAttribute('class', 'ws-live ' + (cls || ''));
      gridEl.querySelectorAll('.ws-cell.sel').forEach(c => c.classList.remove('sel'));
      cells.forEach(i => gridEl.children[i].classList.add('sel'));
    }
    function hideLive() { live().style.display = 'none'; gridEl.querySelectorAll('.ws-cell.sel').forEach(c => c.classList.remove('sel')); }
    wrap.addEventListener('pointerdown', e => {
      if (over || e.button) return;
      const p = cellAt(e.clientX, e.clientY); if (!p.inside) return;
      try { wrap.setPointerCapture(e.pointerId); } catch (_) { }
      if (!started) { started = true; timer.start(); }
      drag = { r0: p.r, c0: p.c, cells: [p.r * P.n + p.c], id: e.pointerId };
      showLive(drag.cells); UI.sound('tap');
    });
    wrap.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const p = cellAt(e.clientX, e.clientY);
      const cells = Logic.snapLine(drag.r0, drag.c0, p.py, p.px, P.n);
      if (cells.length !== drag.cells.length || cells[cells.length - 1] !== drag.cells[drag.cells.length - 1]) { drag.cells = cells; showLive(cells); if (cells.length > 1) UI.sound('tick'); }
    });
    const endDrag = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const cells = drag.cells; drag = null;
      if (e.type === 'pointercancel' || cells.length < 2) { hideLive(); return; }
      const i = Logic.matchSelection(cells, P.grid, P.words, found);
      if (i >= 0) { hideLive(); foundWord(i); }
      else {
        const already = P.words.some((w, k) => found[k] && w.cells.length === cells.length && (w.cells.every((c, j) => c === cells[j]) || w.cells.every((c, j) => c === cells[cells.length - 1 - j])));
        showLive(cells, 'bad'); UI.sound(already ? 'tap' : 'bad'); K.msg(already ? s('already') : s('wrong'), 'bad');
        later(hideLive, 320);
      }
    };
    wrap.addEventListener('pointerup', endDrag); wrap.addEventListener('pointercancel', endDrag);

    function foundWord(i) {
      found[i] = true;
      drawCapsule(i);
      const cells = P.words[i].cells;
      cells.forEach((ci, k) => { const el = gridEl.children[ci]; el.classList.remove('pop'); void el.offsetWidth; el.style.animationDelay = (k * 35) + 'ms'; el.classList.add('pop'); });
      UI.sound('match'); K.msg(s('nice'), 'good');
      renderWords();
      const chip = wordsEl.children[i]; if (chip) { chip.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 320 }); FX.burstAt(chip, { type: 'sparks', count: 8, spread: 50 }); }
      Kit.bump(foundStat);
      persist();
      if (found.every(Boolean)) later(win, 500);
    }

    async function hint() {
      if (over || !P) return;
      const left = P.words.map((w, i) => i).filter(i => !found[i]);
      if (!left.length) return;
      const ok = await Kit.useHelp(ctx, 'hint'); if (!ok || destroyed) return;
      hintUsed++;
      const i = left[Math.floor(Math.random() * left.length)], el = gridEl.children[P.words[i].cells[0]];
      el.classList.add('hintcell'); later(() => el.classList.remove('hintcell'), 3500);
      if (!started) { started = true; timer.start(); }
      K.msg(s('hintMsg'), 'accent'); persist();
    }

    /* ---------- game flow ---------- */
    function startPuzzle(sd) {
      seed = sd;
      const topic = TOPICS[topicIdx], n = daily ? 10 : size;
      P = Logic.generate(topic, learn, n, seed);
      found = P.words.map(() => false); over = false; started = false; hintUsed = 0;
      timer.reset(0); hideLiveSafe();
      renderAll(); persist();
      if (daily && d.daily.seed === seed && d.daily.done) later(() => K.msg(s('dailyDone'), 'accent'), 900);
    }
    function hideLiveSafe() { if (svg.querySelector('.ws-live')) hideLive(); }
    function newGame() { daily = false; startPuzzle((Math.random() * 1e9) | 0); }
    function startDaily() { daily = true; topicIdx = Kit.daySeed() % TOPICS.length; startPuzzle(Kit.daySeed(11)); }
    function levelSelect(i) { daily = false; topicIdx = Math.max(0, Math.min(TOPICS.length - 1, i | 0)); d.topic = topicIdx; newGame(); }

    function win() {
      if (over) return; over = true; timer.stop(); hintBtn.disabled = true;
      const secs = timer.seconds, n = P.n, tid = P.topic;
      const rec = d.topics[tid] = d.topics[tid] || {};
      const prevBest = rec[n] || 0;
      if (!prevBest || secs < prevBest) rec[n] = Math.max(1, secs);
      if (daily) d.daily = { seed, done: true, secs };
      d.solved++; d.learned += P.words.length; K.stat('learned', d.learned); ctx.save();
      if (d.solved >= 10) ctx.badge('wordsearch_10');
      if (d.learned >= 100) ctx.badge('wordsearch_learn100');
      UI.sound('win'); FX.confetti();
      gridEl.querySelectorAll('.ws-cell').forEach((c, i) => { c.style.animationDelay = (i % n) * 25 + 'ms'; c.classList.add('wave'); });
      renderStrip();
      later(showCards, 900);
      function showCards() {
        const tl = transLang();
        const cards = P.words.map((w, i) => `<button class="ws-card" style="--c:${COLORS[i % COLORS.length]};--d:${i * 110}ms"><span class="ws-cardin"><span class="ws-front"><small>${LANG_LABEL[P.lang]}</small><b>${UI.escapeHtml(w.entry[P.lang])}</b></span><span class="ws-back"><small>${LANG_LABEL[tl]}</small><b>${UI.escapeHtml(w.entry[tl])}</b></span></span></button>`).join('');
        const m = UI.modal({
          dismissible: false,
          html: `<div class="ws-cards-head"><h3>🎓 ${UI.escapeHtml(s('cardsTitle'))}</h3><p>${UI.escapeHtml(s('cardsSub'))} · ${UI.escapeHtml(s('wordsN', { n: P.words.length }))}</p></div><div class="ws-cards">${cards}</div>`,
          actions: [{ label: s('cont'), cls: 'btn-primary', onClick: () => showResult() }]
        });
        m.box.querySelectorAll('.ws-card').forEach(c => c.addEventListener('click', () => { UI.sound('pop'); c.classList.toggle('flip'); }));
        later(() => m.box.querySelectorAll('.ws-card').forEach(c => c.classList.add('flip')), 500);
        FX.floatAt(K.head.querySelector('[data-stat="learned"]'), `+${P.words.length}`, 'gold big');
      }
      function showResult() {
        const stars = n === 8 ? 5 : n === 10 ? 8 : 12;
        const lines = [`${L(TOPICS[topicIdx].name)} · ${n}×${n} · ${LANG_LABEL[P.lang]}`, `${Kit.t('time')}: ${timer.fmt(secs)}` + (prevBest ? ` · ${s('bestTime')}: ${timer.fmt(Math.min(prevBest, secs))}` : ''), `${s('learned')}: ${d.learned}`];
        Kit.result(ctx, {
          result: 'win', title: s('done'), lines, stars,
          onAgain: () => newGame(),
          onNext: daily ? null : () => levelSelect((topicIdx + 1) % TOPICS.length), nextLabel: s('nextTopic')
        });
      }
    }

    /* ---------- persistence ---------- */
    function persist() {
      d.size = size; d.learn = learn; d.topic = topicIdx;
      d.save = over ? null : { seed, topic: topicIdx, size, learn, daily, found: found.map(f => f ? 1 : 0).join(''), ms: timer.ms, started, hintUsed };
      ctx.save();
    }
    function restore() {
      const sv = d.save; if (!sv || !TOPICS[sv.topic] || !['de', 'en', 'ru', 'uk'].includes(sv.learn)) return false;
      if (sv.daily && sv.seed !== Kit.daySeed(11)) return false;
      topicIdx = sv.topic; size = SIZES.includes(sv.size) ? sv.size : 8; learn = sv.learn; daily = !!sv.daily; segSize.set(String(size)); segLearn.set(learn);
      seed = sv.seed; P = Logic.generate(TOPICS[topicIdx], learn, daily ? 10 : size, seed);
      if (!P || !sv.found || sv.found.length !== P.words.length) return false;
      found = [...sv.found].map(c => c === '1'); over = false; started = !!sv.started; hintUsed = sv.hintUsed | 0;
      timer.reset(sv.ms | 0); if (started) timer.start();
      renderAll(); K.msg(s('resumed'), 'accent');
      return true;
    }
    const onVis = () => { if (document.hidden) timer.stop(); else if (started && !over) timer.start(); };
    document.addEventListener('visibilitychange', onVis);

    if (!restore()) newGame();

    root.__game = {
      logic: Logic, topics: TOPICS,
      state: () => ({ topic: TOPICS[topicIdx].id, topicIdx, size: P.n, lang: P.lang, daily, seed, grid: P.grid.slice(), words: P.words.map(w => ({ word: w.entry[P.lang], key: w.key, cells: w.cells })), found: found.slice(), over, started, learned: d.learned }),
      levelSelect, newGame, startDaily, hint,
      select(cells) { const i = Logic.matchSelection(cells, P.grid, P.words, found); if (i >= 0) foundWord(i); return i; },
      solveStep() { const i = found.indexOf(false); if (i < 0) return false; foundWord(i); return true; },
      win() { P.words.forEach((w, i) => { if (!found[i]) { found[i] = true; drawCapsule(i, true); } }); renderWords(); win(); },
      setLearn(l) { learn = l; d.learn = l; segLearn.set(l); newGame(); }
    };

    return {
      leaveGuard: () => false,
      destroy() {
        destroyed = true; timer.stop(); timers.forEach(id => clearTimeout(id)); timers.clear();
        document.removeEventListener('visibilitychange', onVis);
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
    id: 'wordsearch', icon: '🔍', partner: 'p4', tier: 'top', cat: 'casual', isNew: true,
    name: { de: 'Wortwiese', en: 'Word Meadow', ru: 'Поляна слов', uk: 'Галявина слів' },
    tagline: { de: 'Wortsuche zum Vokabellernen: 24 Themen, 4 Sprachen, jedes Wort mit Übersetzung.', en: 'Word search for vocabulary: 24 topics, 4 languages, every word with its translation.', ru: 'Поиск слов для изучения языка: 24 темы, 4 языка, каждое слово с переводом.', uk: 'Пошук слів для вивчення мови: 24 теми, 4 мови, кожне слово з перекладом.' },
    kicker: { de: 'Wortsuche · Vokabeln', en: 'Word search · vocabulary', ru: 'Поиск слов · словарь', uk: 'Пошук слів · словник' },
    badges: [
      { id: 'wordsearch_10', icon: '🔍', name: { de: '10 Rätsel gelöst', en: '10 puzzles solved', ru: '10 головоломок решено', uk: '10 головоломок розв’язано' } },
      { id: 'wordsearch_learn100', icon: '🎓', name: { de: '100 Wörter gelernt', en: '100 words learned', ru: '100 слов выучено', uk: '100 слів вивчено' } }
    ],
    thumb, art, mount, logic: Logic
  });
})();
