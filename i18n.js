// Interface text in Azerbaijani, Russian and English, and the language switch.
export const TEXT = {
  az: {
    qanun: 'Qanun', guitar: 'Gitara', drum: 'Baraban', piano: 'Piano',
    notes: ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'Si♭', 'Si'],
    drums: ['Kik', 'Snare', 'Çırtma', 'Hi-hat bağlı', 'Hi-hat açıq', 'Tom alçaq', 'Tom yüksək', 'Ride', 'Crash'],
    equal: 'Adi (12 yarımton)', rast: 'Rast (Mi, Si ¼ ton aşağı)', bayati: 'Bayatı (Mi ¼ ton aşağı)',
    newSong: 'Yeni mahnı', demoSong: 'Nümunə mahnı', untitled: 'Adsız mahnı', file: 'mahnı',
    language: 'Dil', play: 'Çal', stop: 'Dayan', undo: 'Geri al', redo: 'Qaytar',
    barOf: 'Xanə {bar}/{bars}', prevBar: 'Əvvəlki xanə', nextBar: 'Növbəti xanə', octave: 'Oktava',
    lower: 'Oktava aşağı', higher: 'Oktava yuxarı', thisBar: 'Bu xanə', thisBarTip: 'Yalnız bu xanəni təkrarla',
    fullStudio: 'Tam studiya', beatsOf: '{name}: beat-lər', beat: 'Beat {n}',
    studioTitle: 'EXENTION Studiya', songName: 'Mahnının adı', toStart: 'Əvvələ', record: 'Yaz',
    recordTip: 'Klaviatura ilə çaldığınızı yazır', loop: 'Təkrar', position: 'Xanə və vuruş', tempo: 'Temp', bars: 'Xanə',
    new: 'Yeni', open: 'Aç', save: 'Saxla', getWav: 'WAV yüklə', getMp3: 'MP3 yüklə', instruments: 'Alətlər',
    pen: 'Qələm', eraser: 'Pozan', clear: 'Aləti təmizlə', chord: 'Akkord', single: 'Tək not', major: 'Major', minor: 'Minor',
    seventh: '7-li', tuning: 'Köklənmə', strength: 'Güc', zoom: 'Böyütmə', editor: 'Not redaktoru',
    mute: 'Səssiz', muteTip: 'Səsini bağla', solo: 'Solo', soloTip: 'Yalnız bu alət', volumeOf: '{name}: səs',
    hint: 'Klik: not əlavə et. Sağa çək: uzat. Sağ klik: sil. Boşluq: çal/dayan. Klaviatura: A S D F G H J K L ağ notlar, W E T Y U O qara notlar, Z / X oktava.',
    sWelcome: '"Çal" düyməsini basın və ya notları dəyişin.', sFull: 'Avtomatik yaddaş doludur. "Saxla" ilə faylı saxlayın.',
    sOctave: 'Klaviatura oktavası: {n}', sRecording: 'Yazılır: klaviatura ilə çalın.',
    sNew: 'Yeni mahnı. Əvvəlkinə qayıtmaq üçün "Geri al" düyməsini basın.', sSaved: 'Mahnı faylı saxlanıldı. "Aç" ilə yenidən aça bilərsiniz.',
    sOpened: 'Açıldı: {name}', sBadFile: 'Bu fayl açılmadı. Studiyada saxlanılmış mahnını və ya MIDI faylını seçin.',
    sEmpty: 'Mahnı boşdur. Əvvəlcə not əlavə edin.', sPreparing: 'Hazırlanır…', sFailed: 'Fayl hazırlanmadı. Yenidən cəhd edin.',
    sMp3Progress: 'MP3 hazırlanır: {n}%', sMp3: 'MP3 yükləndi.', sWav: 'WAV yükləndi.',
    rhythm: 'Ritm', rhythmPick: 'Seçin…', pop: 'Pop', rock: 'Rok', dance: 'Rəqs', hiphop: 'Hip-hop', reggae: 'Reqqi',
    maqsum: 'Maqsum', baladi: 'Baladi', saidi: 'Saidi', select: 'Seç', copy: 'Köçür', paste: 'Yapışdır', duplicate: 'Təkrarla',
    copyTip: 'Seçilmiş notları köçür (Ctrl+C)', pasteTip: 'Göstəricinin yerinə yapışdır (Ctrl+V)',
    duplicateTip: 'Seçilmiş notların surətini onlardan sonra qoy (Ctrl+D)', metronome: 'Metronom', tap: 'Tempi vur',
    tapTip: 'Tempi təyin etmək üçün musiqinin ritmində basın', swing: 'Svinq', room: 'Otaq', echo: 'Əks-səda', minor7: 'Minor 7',
    major7: 'Major 7', sus4: 'Sus4', dim: 'Azaldılmış', getMidi: 'MIDI yüklə (başqa musiqi proqramları üçün)',
    copyBar: 'Xanəni köçür', copyBarTip: 'Bu xanəni növbəti xanəyə köçür',
    sRhythm: 'Baraban dolduruldu: {name}. Əvvəlkinə qayıtmaq üçün "Geri al" düyməsini basın.',
    sCopied: 'Köçürüldü: {n}. Göstəricini çəkin və yapışdırın.', sPasted: 'Yapışdırıldı: {n}',
    sNoPaste: 'Bu notlar bura uyğun gəlmir.', sSelect: 'Notların ətrafında çərçivə çəkin, hamısı üçün Ctrl+A basın.',
    sTap: 'Temp: {n}', sMidi: 'MIDI yükləndi.',
    keys: 'MIDI klaviatura',
    keysTip: 'Qoşulmuş MIDI klaviatura ilə çalın və yazın. Brauzer əvvəlcə icazə soruşur.',
    sKeys: 'Qoşuldu: {name}. Çalın, yadda saxlamaq üçün "Yaz" düyməsini basın.',
    sNoKeys: 'MIDI klaviatura hələ tapılmadı. Qoşan kimi işləyəcək.',
    sKeysDenied: 'Brauzer MIDI-yə icazə vermədi. Ünvanın yanındakı sayt ayarlarında icazə verin və yenidən cəhd edin.',
    sNoMidi: 'MIDI klaviatura bu brauzerdə və ya kompüterdə işləmir.',
    sKeysOff: 'MIDI klaviatura söndürüldü.',
    sOpenedMidi: 'Açıldı: {name}. Hər partiya dörd alətdən ən yaxınına keçdi.',
    sCut: 'Açıldı: {name}. Çox uzun idi, ona görə yalnız ilk 64 xanə götürüldü.',
    thanksTitle: 'EXENTION-u quraşdırdığınız üçün təşəkkür edirik',
    thanksLead: 'Artıq brauzerinizdə qanun, gitara, baraban və piano var. Belə başlayın:',
    thanksPin: 'Ünvan sətrinin yanındakı extension ikonuna klikləyin və EXENTION-u sancın ki, həmişə görünsün.',
    thanksBeat: 'EXENTION-a klikləyin və beat-ləri basın.',
    thanksSong: '"Tam studiya" düyməsi ilə onları mahnıya çevirin və yükləyin.',
    thanksOpen: 'Studiyanı aç',
    more: 'Daha çox', hintTouch: 'Toxunun: not əlavə et. Sürüşdürün: ətrafa bax. Notu çəkib yerini, sağ kənarını çəkib uzunluğunu dəyişin.',
  },
  ru: {
    qanun: 'Канун', guitar: 'Гитара', drum: 'Ударные', piano: 'Пианино',
    notes: ['До', 'До♯', 'Ре', 'Ми♭', 'Ми', 'Фа', 'Фа♯', 'Соль', 'Соль♯', 'Ля', 'Си♭', 'Си'],
    drums: ['Бочка', 'Малый', 'Хлопок', 'Хай-хэт закр.', 'Хай-хэт откр.', 'Том низкий', 'Том высокий', 'Райд', 'Крэш'],
    equal: 'Обычный (12 полутонов)', rast: 'Раст (Ми, Си на ¼ тона ниже)', bayati: 'Баяты (Ми на ¼ тона ниже)',
    newSong: 'Новая песня', demoSong: 'Пример песни', untitled: 'Без названия', file: 'песня',
    language: 'Язык', play: 'Играть', stop: 'Стоп', undo: 'Отменить', redo: 'Вернуть',
    barOf: 'Такт {bar}/{bars}', prevBar: 'Предыдущий такт', nextBar: 'Следующий такт', octave: 'Октава',
    lower: 'Октава ниже', higher: 'Октава выше', thisBar: 'Этот такт', thisBarTip: 'Повторять только этот такт',
    fullStudio: 'Вся студия', beatsOf: '{name}: доли', beat: 'Доля {n}',
    studioTitle: 'EXENTION Студия', songName: 'Название песни', toStart: 'В начало', record: 'Запись',
    recordTip: 'Записывает то, что вы играете на клавиатуре', loop: 'Повтор', position: 'Такт и доля', tempo: 'Темп', bars: 'Такты',
    new: 'Новая', open: 'Открыть', save: 'Сохранить', getWav: 'Скачать WAV', getMp3: 'Скачать MP3', instruments: 'Инструменты',
    pen: 'Карандаш', eraser: 'Ластик', clear: 'Очистить', chord: 'Аккорд', single: 'Одна нота', major: 'Мажор', minor: 'Минор',
    seventh: 'Септаккорд', tuning: 'Строй', strength: 'Сила', zoom: 'Масштаб', editor: 'Редактор нот',
    mute: 'Тихо', muteTip: 'Выключить звук', solo: 'Соло', soloTip: 'Только этот инструмент', volumeOf: '{name}: громкость',
    hint: 'Клик: добавить ноту. Тянуть вправо: удлинить. Правый клик: удалить. Пробел: играть/стоп. Клавиатура: A S D F G H J K L белые, W E T Y U O чёрные, Z / X октава.',
    sWelcome: 'Нажмите «Играть» или измените ноты.', sFull: 'Место для автосохранения закончилось. Сохраните файл кнопкой «Сохранить».',
    sOctave: 'Октава клавиатуры: {n}', sRecording: 'Идёт запись: играйте на клавиатуре.',
    sNew: 'Новая песня. Чтобы вернуть прежнюю, нажмите «Отменить».', sSaved: 'Файл песни сохранён. Открыть его можно кнопкой «Открыть».',
    sOpened: 'Открыто: {name}', sBadFile: 'Не удалось открыть файл. Выберите песню, сохранённую в студии, или файл MIDI.',
    sEmpty: 'Песня пустая. Сначала добавьте ноты.', sPreparing: 'Подготовка…', sFailed: 'Не удалось создать файл. Попробуйте ещё раз.',
    sMp3Progress: 'Создаётся MP3: {n}%', sMp3: 'MP3 скачан.', sWav: 'WAV скачан.',
    rhythm: 'Ритм', rhythmPick: 'Выбрать…', pop: 'Поп', rock: 'Рок', dance: 'Танцевальный', hiphop: 'Хип-хоп', reggae: 'Регги',
    maqsum: 'Максум', baladi: 'Балади', saidi: 'Саиди', select: 'Выбор', copy: 'Копировать', paste: 'Вставить',
    duplicate: 'Повторить', copyTip: 'Копировать выбранные ноты (Ctrl+C)', pasteTip: 'Вставить у курсора (Ctrl+V)',
    duplicateTip: 'Поставить копию сразу после выбранных нот (Ctrl+D)', metronome: 'Метроном', tap: 'Настучать темп',
    tapTip: 'Нажимайте в такт музыке, чтобы задать темп', swing: 'Свинг', room: 'Комната', echo: 'Эхо', minor7: 'Минорный 7',
    major7: 'Мажорный 7', sus4: 'Sus4', dim: 'Уменьшённый', getMidi: 'Скачать MIDI для других музыкальных программ',
    copyBar: 'Копия такта', copyBarTip: 'Копировать этот такт в следующий',
    sRhythm: 'Ударные заполнены: {name}. Чтобы вернуть прежние, нажмите «Отменить».',
    sCopied: 'Скопировано: {n}. Передвиньте курсор и вставьте.', sPasted: 'Вставлено: {n}',
    sNoPaste: 'Эти ноты сюда не подходят.', sSelect: 'Обведите ноты рамкой или нажмите Ctrl+A, чтобы выбрать все.',
    sTap: 'Темп: {n}', sMidi: 'MIDI скачан.',
    keys: 'MIDI-клавиши',
    keysTip: 'Играйте и записывайте на подключённой MIDI-клавиатуре. Сначала браузер спросит разрешение.',
    sKeys: 'Подключено: {name}. Играйте или нажмите «Запись», чтобы сохранить игру.',
    sNoKeys: 'MIDI-клавиатура пока не найдена. Подключите её, и она заработает.',
    sKeysDenied: 'Браузер не разрешил MIDI. Разрешите его в настройках сайта рядом с адресом и попробуйте снова.',
    sNoMidi: 'MIDI-клавиатуры не работают в этом браузере или на этом компьютере.',
    sKeysOff: 'MIDI-клавиатура выключена.',
    sOpenedMidi: 'Открыто: {name}. Каждая партия попала на самый близкий из четырёх инструментов.',
    sCut: 'Открыто: {name}. Файл слишком длинный, поэтому взяты только первые 64 такта.',
    thanksTitle: 'Спасибо, что установили EXENTION',
    thanksLead: 'Теперь в вашем браузере есть канун, гитара, ударные и пианино. Начните так:',
    thanksPin: 'Нажмите значок расширений рядом с адресной строкой и закрепите EXENTION, чтобы он всегда был под рукой.',
    thanksBeat: 'Нажмите на EXENTION и поставьте несколько долей.',
    thanksSong: 'Кнопка «Вся студия» превратит их в песню, которую можно скачать.',
    thanksOpen: 'Открыть студию',
    more: 'Ещё', hintTouch: 'Касание: добавить ноту. Проведите: прокрутка. Тяните ноту, чтобы сдвинуть её, или её правый край, чтобы удлинить.',
  },
  en: {
    qanun: 'Qanun', guitar: 'Guitar', drum: 'Drums', piano: 'Piano',
    notes: ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'],
    drums: ['Kick', 'Snare', 'Clap', 'Closed hat', 'Open hat', 'Low tom', 'High tom', 'Ride', 'Crash'],
    equal: 'Standard (12 semitones)', rast: 'Rast (E, B ¼ tone lower)', bayati: 'Bayati (E ¼ tone lower)',
    newSong: 'New song', demoSong: 'Demo song', untitled: 'Untitled song', file: 'song',
    language: 'Language', play: 'Play', stop: 'Stop', undo: 'Undo', redo: 'Redo',
    barOf: 'Bar {bar}/{bars}', prevBar: 'Previous bar', nextBar: 'Next bar', octave: 'Octave',
    lower: 'Octave down', higher: 'Octave up', thisBar: 'This bar', thisBarTip: 'Repeat only this bar',
    fullStudio: 'Full studio', beatsOf: '{name}: beats', beat: 'Beat {n}',
    studioTitle: 'EXENTION Studio', songName: 'Song name', toStart: 'Back to start', record: 'Record',
    recordTip: 'Records what you play on the keyboard', loop: 'Loop', position: 'Bar and beat', tempo: 'Tempo', bars: 'Bars',
    new: 'New', open: 'Open', save: 'Save', getWav: 'Get WAV', getMp3: 'Get MP3', instruments: 'Instruments',
    pen: 'Pen', eraser: 'Eraser', clear: 'Clear instrument', chord: 'Chord', single: 'Single note', major: 'Major', minor: 'Minor',
    seventh: '7th', tuning: 'Tuning', strength: 'Strength', zoom: 'Zoom', editor: 'Note editor',
    mute: 'Mute', muteTip: 'Silence this instrument', solo: 'Solo', soloTip: 'Hear only this instrument', volumeOf: '{name}: volume',
    hint: 'Click: add a note. Drag right: make it longer. Right-click: delete. Space: play/stop. Keyboard: A S D F G H J K L white keys, W E T Y U O black keys, Z / X octave.',
    sWelcome: 'Press Play, or change some notes.', sFull: 'Autosave is full. Use Save to keep your song as a file.',
    sOctave: 'Keyboard octave: {n}', sRecording: 'Recording: play on your keyboard.',
    sNew: 'New song. Press Undo to get the previous one back.', sSaved: 'Song file saved. Use Open to load it again.',
    sOpened: 'Opened: {name}', sBadFile: 'This file could not be opened. Choose a song saved in the studio, or a MIDI file.',
    sEmpty: 'The song is empty. Add some notes first.', sPreparing: 'Preparing…', sFailed: 'The file could not be made. Try again.',
    sMp3Progress: 'Making MP3: {n}%', sMp3: 'MP3 downloaded.', sWav: 'WAV downloaded.',
    rhythm: 'Rhythm', rhythmPick: 'Choose…', pop: 'Pop', rock: 'Rock', dance: 'Dance', hiphop: 'Hip-hop', reggae: 'Reggae',
    maqsum: 'Maqsum', baladi: 'Baladi', saidi: 'Saidi', select: 'Select', copy: 'Copy', paste: 'Paste', duplicate: 'Repeat',
    copyTip: 'Copy the selected notes (Ctrl+C)', pasteTip: 'Paste at the playhead (Ctrl+V)',
    duplicateTip: 'Put a copy right after the selected notes (Ctrl+D)', metronome: 'Metronome', tap: 'Tap tempo',
    tapTip: 'Press in time with the music to set the tempo', swing: 'Swing', room: 'Room', echo: 'Echo', minor7: 'Minor 7',
    major7: 'Major 7', sus4: 'Sus4', dim: 'Diminished', getMidi: 'Get MIDI, for other music programs', copyBar: 'Copy bar',
    copyBarTip: 'Copy this bar to the next one', sRhythm: 'Drums filled: {name}. Press Undo to get the old ones back.',
    sCopied: 'Copied: {n}. Move the playhead, then paste.', sPasted: 'Pasted: {n}', sNoPaste: 'These notes do not fit here.',
    sSelect: 'Drag a box around the notes, or press Ctrl+A for all.', sTap: 'Tempo: {n}', sMidi: 'MIDI downloaded.',
    keys: 'MIDI keyboard',
    keysTip: 'Play and record with a connected MIDI keyboard. The browser asks you first.',
    sKeys: 'Connected: {name}. Play, or press Record to keep what you play.',
    sNoKeys: 'No MIDI keyboard found yet. Plug one in and it starts working.',
    sKeysDenied: 'The browser did not allow MIDI. Allow it in the site settings next to the address, then try again.',
    sNoMidi: 'MIDI keyboards do not work in this browser or on this computer.',
    sKeysOff: 'MIDI keyboard turned off.',
    sOpenedMidi: 'Opened: {name}. Each part went to the closest of the four instruments.',
    sCut: 'Opened: {name}. It was too long, so only the first 64 bars are here.',
    thanksTitle: 'Thank you for installing EXENTION',
    thanksLead: 'You now have a qanun, a guitar, drums and a piano in your browser. Here is how to start:',
    thanksPin: 'Click the extensions icon next to the address bar and pin EXENTION, so it is always there.',
    thanksBeat: 'Click EXENTION and press some beats.',
    thanksSong: 'Press Full studio to turn them into a song and download it.',
    thanksOpen: 'Open the studio',
    more: 'More', hintTouch: 'Tap: add a note. Drag: look around. Drag a note to move it, or its right edge to make it longer.',
  },
};
const LANGUAGES = { az: 'Azərbaycanca', ru: 'Русский', en: 'English' };

const known = (code) => (Object.hasOwn(TEXT, code ?? '') ? code : null);
// Order: the website's choice (?lang=), the saved choice, the browser's language, English.
const fromPage = known(new URLSearchParams(location.search).get('lang'));
let current = fromPage ?? known(localStorage.getItem('lang')) ?? known(navigator.language.slice(0, 2)) ?? 'en';

/** Text in the current language, with {placeholders} filled in. */
export function t(key, values = {}) {
  const text = TEXT[current][key];
  return typeof text === 'string' ? text.replace(/\{(\w+)\}/g, (_, name) => values[name]) : text;
}

/** Name of a pitch or drum sound. Notes include the octave unless told otherwise. */
export function soundName(instrument, pitch, { octave = true } = {}) {
  if (instrument === 'drum') return t('drums')[pitch];
  const name = t('notes')[pitch % 12];
  return octave ? `${name} ${Math.floor(pitch / 12) - 1}` : name;
}

/** Translates the names the app gives to songs; names typed by people stay as they are. */
export function songName(name) {
  const key = ['newSong', 'demoSong'].find((k) => Object.values(TEXT).some((texts) => texts[k] === name));
  return key ? t(key) : name;
}

function translate(root) {
  document.documentElement.lang = current;
  for (const el of root.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of root.querySelectorAll('[data-t-label]')) el.setAttribute('aria-label', t(el.dataset.tLabel));
  for (const el of root.querySelectorAll('[data-t-title]')) el.title = t(el.dataset.tTitle);
}

/** Fills in the page's text, builds the switch, and calls onChange after each change. */
export function startI18n(switcher, onChange) {
  if (fromPage) localStorage.setItem('lang', fromPage);
  const buttons = Object.entries(LANGUAGES).map(([code, name]) => {
    const button = document.createElement('button');
    button.lang = code;
    button.title = name;
    button.setAttribute('aria-label', name);
    button.innerHTML = `<svg><use href="icons.svg#flag-${code}"/></svg>${code.toUpperCase()}`;
    button.addEventListener('click', () => {
      localStorage.setItem('lang', code);
      change(code);
    });
    return button;
  });
  switcher.append(...buttons);

  const show = () => {
    translate(document);
    buttons.forEach((b) => b.setAttribute('aria-pressed', b.lang === current));
  };
  const change = (code) => {
    if (code === current) return;
    current = code;
    show();
    onChange();
  };
  // The popup and the studio switch together.
  window.addEventListener('storage', (e) => {
    if (e.key === 'lang' && known(e.newValue)) change(e.newValue);
  });
  show();
}
