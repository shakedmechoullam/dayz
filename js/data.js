/* Dayz — constants, illustrations, icons and seed data.
   Plain script (no build step) so the app opens straight from index.html. */
(function () {
  'use strict';

  // ---------- Icons (paths from the lucide set, MIT licence) ----------
  const ICON_PATHS = {
    home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    checkSquare: '<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2M20 14h2M15 13v2M9 13v2"/>',
    bookHeart: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/><path d="M16 8.2C16 7 15 6 13.8 6c-.8 0-1.4.3-1.8.9-.4-.6-1-.9-1.8-.9C9 6 8 7 8 8.2c0 .6.3 1.2.7 1.6L12 13l3.3-3.2c.4-.4.7-1 .7-1.6"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    trash: '<path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>',
    square: '<rect width="14" height="14" x="5" y="5" rx="2"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3"/>',
    pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
    chevRight: '<path d="m9 18 6-6-6-6"/>',
    chevLeft: '<path d="m15 18-6-6 6-6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    mapPin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    rotate: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    logOut: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    timer: '<path d="M10 2h4M12 14l3-3"/><circle cx="12" cy="14" r="8"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  };
  const icon = (name, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;

  // ---------- Hand-drawn style illustrations (section 2.5) ----------
  let gradSeq = 0;
  const DayzLogo = (size = 'lg') => {
    const lg = size === 'lg';
    const id = ++gradSeq;
    return `<div class="${lg ? 'stack' : 'row'}" style="align-items:center;${lg ? 'gap:8px' : 'gap:6px'}">
      <svg width="${lg ? 118 : 38}" height="${lg ? 105 : 34}" viewBox="0 0 120 105" fill="none" aria-hidden="true">
        <circle cx="58" cy="54" r="44" fill="#FFFFFF" fill-opacity="0.65"/>
        <path d="M26 22C26 18.6863 28.6863 16 32 16H50C72.0914 16 88 31.9086 88 53C88 74.0914 72.0914 90 50 90H32C28.6863 90 26 87.3137 26 84V22Z" stroke="url(#dg${id})" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M44 52L61 71L103 23" stroke="url(#vg${id})" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="104" cy="46" r="5" fill="#FDE68A"/>
        <defs>
          <linearGradient id="dg${id}" x1="22" y1="16" x2="86" y2="90" gradientUnits="userSpaceOnUse"><stop stop-color="#A78BFA"/><stop offset="0.55" stop-color="#C4B5FD"/><stop offset="1" stop-color="#6EE7B7"/></linearGradient>
          <linearGradient id="vg${id}" x1="44" y1="52" x2="103" y2="23" gradientUnits="userSpaceOnUse"><stop stop-color="#FB923C"/><stop offset="0.5" stop-color="#FDBA74"/><stop offset="1" stop-color="#FACC15"/></linearGradient>
        </defs>
      </svg>
      <span class="logo-word" style="font-size:${lg ? 36 : 20}px">Dayz</span>
    </div>`;
  };

  const CuteRobot = (px = 48, style = '') => `<svg viewBox="0 0 80 80" width="${px}" height="${px}" fill="none" style="${style}" aria-hidden="true">
    <path d="M40 16V8" stroke="#1E293B" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="40" cy="7" r="4.5" fill="#FFD8BE" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="10" y="34" width="7" height="16" rx="3.5" fill="#E2D4F8" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="63" y="34" width="7" height="16" rx="3.5" fill="#E2D4F8" stroke="#1E293B" stroke-width="2.5"/>
    <rect x="16" y="18" width="48" height="44" rx="20" fill="#FFFFFF" stroke="#1E293B" stroke-width="3"/>
    <rect x="23" y="27" width="34" height="20" rx="10" fill="#D4F8E8" stroke="#1E293B" stroke-width="2.5"/>
    <circle cx="33" cy="37" r="3" fill="#1E293B"/><circle cx="47" cy="37" r="3" fill="#1E293B"/>
    <ellipse cx="27" cy="43" rx="3" ry="1.8" fill="#FDA4AF" opacity="0.7"/><ellipse cx="53" cy="43" rx="3" ry="1.8" fill="#FDA4AF" opacity="0.7"/>
    <path d="M36 53C37.5 55 42.5 55 44 53" stroke="#1E293B" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`;

  const CoffeeMug = (px = 56, style = '', cls = '') => `<svg viewBox="0 0 80 80" width="${px}" height="${px}" fill="none" style="${style}" class="${cls}" aria-hidden="true">
    <path d="M30 22C28 17 32 13 30 8" stroke="#1E293B" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>
    <path d="M42 20C40 15 44 11 42 6" stroke="#1E293B" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>
    <path d="M56 36H62C66.4183 36 70 39.5817 70 44V48C70 52.4183 66.4183 56 62 56H56" stroke="#1E293B" stroke-width="3" stroke-linecap="round"/>
    <path d="M20 30H56V52C56 60.8366 48.8366 68 40 68H36C27.1634 68 20 60.8366 20 52V30Z" fill="#FFD8BE" stroke="#1E293B" stroke-width="3" stroke-linejoin="round"/>
    <path d="M38 51C38 51 31 46.5 31 42.5C31 40.5 32.5 39 34.5 39C36 39 37.3 40 38 41.2C38.7 40 40 39 41.5 39C43.5 39 45 40.5 45 42.5C45 46.5 38 51 38 51Z" fill="#FFFFFF"/>
  </svg>`;

  const OpenNotebook = (px = 64, style = '') => `<svg viewBox="0 0 90 75" width="${px}" height="${px}" fill="none" style="${style}" aria-hidden="true">
    <rect x="8" y="16" width="74" height="48" rx="8" fill="#E2D4F8" stroke="#1E293B" stroke-width="3"/>
    <path d="M13 19C13 16.7909 14.7909 15 17 15H45V59H17C14.7909 59 13 57.2091 13 55V19Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.5"/>
    <path d="M45 15H73C75.2091 15 77 16.7909 77 19V55C77 57.2091 75.2091 59 73 59H45V15Z" fill="#FFFBEB" stroke="#1E293B" stroke-width="2.5"/>
    <path d="M20 26H38M20 34H38M20 42H33" stroke="#94A3B8" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M52 26H70M52 34H70M52 42H64" stroke="#94A3B8" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`;

  const TwinkleStar = (px = 32, fill = '#FDE68A', style = '') => `<svg viewBox="0 0 40 40" width="${px}" height="${px}" fill="none" style="${style}" aria-hidden="true">
    <path d="M20 4L23.8 15.2L35 19L23.8 22.8L20 34L16.2 22.8L5 19L16.2 15.2L20 4Z" fill="${fill}" stroke="#1E293B" stroke-width="2.2" stroke-linejoin="round"/>
  </svg>`;

  // ---------- Constants ----------
  // Subjects follow the spec (2.2). `cls` maps to the colour classes in styles.css.
  const SUBJECTS = [
    { name: 'מתמטיקה', cls: 's-math' },
    { name: 'היסטוריה', cls: 's-hist' },
    { name: 'אנגלית', cls: 's-eng' },
    { name: 'ספרות', cls: 's-lit' },
    { name: 'מדעים', cls: 's-sci' },
    { name: 'כללי', cls: 's-gen' },
  ];
  const subjectCls = (name) => (SUBJECTS.find((s) => s.name === name) || SUBJECTS[5]).cls;

  const EVENT_TYPES = [
    { name: 'שיעור', cls: 'c-lesson', emoji: '📘' },
    { name: 'מבחן', cls: 'c-exam', emoji: '📝' },
    { name: 'יום הולדת', cls: 'c-bday', emoji: '🎂' },
    { name: 'אירוע כיתתי', cls: 'c-class', emoji: '🎒' },
  ];
  const eventCls = (type) => (EVENT_TYPES.find((t) => t.name === type) || EVENT_TYPES[0]).cls;

  // Moods (2.4). Labels come in feminine / masculine form; the profile chooses.
  const MOOD_OPTIONS = [
    { id: 'calm', emoji: '😊', f: 'רגועה ושמחה', m: 'רגוע ושמח', cls: 'm-calm' },
    { id: 'tired', emoji: '😴', f: 'עייפה', m: 'עייף', cls: 'm-tired' },
    { id: 'stress', emoji: '😤', f: 'לחוצה', m: 'לחוץ', cls: 'm-stress' },
    { id: 'energy', emoji: '🌟', f: 'מלאת אנרגיה', m: 'מלא אנרגיה', cls: 'm-energy' },
  ];

  const HEBREW_DAYS_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
  const HEBREW_DAYS_FULL = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const HEBREW_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

  // ---------- Date helpers (always dynamic: no hard-coded "today") ----------
  const toDateKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const fromKey = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
  const todayKey = () => toDateKey(new Date());
  const dayDiff = (key) => Math.round((fromKey(key) - fromKey(todayKey())) / 86400000);
  const nowHHMM = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

  const readableDate = (key) => {
    if (!key) return '';
    const diff = dayDiff(key);
    if (diff === 0) return 'היום';
    if (diff === 1) return 'מחר';
    if (diff === -1) return 'אתמול';
    const d = fromKey(key);
    return `${d.getDate()} ב${HEBREW_MONTHS[d.getMonth()]}`;
  };
  const longDate = (d) => `יום ${HEBREW_DAYS_FULL[d.getDay()]}, ${d.getDate()} ב${HEBREW_MONTHS[d.getMonth()]}`;
  const relativeStamp = (ts) => {
    const d = new Date(ts);
    const t = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const diff = dayDiff(toDateKey(d));
    if (diff === 0) return `היום, ${t}`;
    if (diff === -1) return `אתמול, ${t}`;
    return `${d.getDate()} ב${HEBREW_MONTHS[d.getMonth()]}, ${t}`;
  };

  // ---------- Seed data, built relative to today so the demo always looks current ----------
  function buildSeed() {
    const k = (n) => toDateKey(addDays(new Date(), n));
    const now = Date.now();
    const tasks = [
      { id: 't1', title: 'תרגילים 1-12 בעמוד 84 (משוואות ריבועיות)', subject: 'מתמטיקה', dueDate: k(0), urgent: true, done: false, bookPageLabel: 'ספר מתמטיקה לכיתה ח׳ - עמ׳ 84', photoId: null },
      { id: 't2', title: 'סיכום על המהפכה התעשייתית באנגליה', subject: 'היסטוריה', dueDate: k(1), urgent: true, done: false, bookPageLabel: '', photoId: null },
      { id: 't3', title: 'כתיבת חיבור Opinion Essay (120 מילים)', subject: 'אנגלית', dueDate: k(3), urgent: false, done: false, bookPageLabel: '', photoId: null },
      { id: 't4', title: 'קריאת הסיפור "הכל עובר" ומענה על שאלות 1-4', subject: 'ספרות', dueDate: k(-1), urgent: true, done: true, bookPageLabel: '', photoId: null },
      { id: 't5', title: 'הכנת מצגת קצרה על מערכת העיכול', subject: 'מדעים', dueDate: k(8), urgent: false, done: false, bookPageLabel: '', photoId: null },
    ];
    const events = [
      { id: 'e1', title: 'מתמטיקה', type: 'שיעור', date: k(0), time: '08:15', room: 'חדר 204', reminder: false, repeat: 'none' },
      { id: 'e2', title: 'מבחן בהיסטוריה - פרקים 1-3', type: 'מבחן', date: k(2), time: '10:00', room: 'אולם ב׳', reminder: true, repeat: 'none' },
      { id: 'e3', title: 'אנגלית', type: 'שיעור', date: k(0), time: '12:00', room: 'חדר 108', reminder: false, repeat: 'none' },
      { id: 'e4', title: 'שיעור חינוך והכנה לטיול', type: 'אירוע כיתתי', date: k(0), time: '13:45', room: 'כיתה ח׳6', reminder: true, repeat: 'none' },
      { id: 'e5', title: 'מדעים + מעבדה', type: 'שיעור', date: k(1), time: '09:00', room: 'מעבדה 2', reminder: false, repeat: 'none' },
      { id: 'e6', title: 'יום הולדת למאיה 🎂', type: 'יום הולדת', date: k(1), time: '16:30', room: 'קפה בגינה', reminder: true, repeat: 'none' },
      { id: 'e7', title: 'בוחן באנגלית (אוצר מילים)', type: 'מבחן', date: k(4), time: '11:00', room: 'חדר 108', reminder: true, repeat: 'none' },
      { id: 'e8', title: 'התנדבות מחויבות אישית', type: 'אירוע כיתתי', date: k(6), time: '15:00', room: 'מתנ״ס', reminder: true, repeat: 'none' },
    ];
    const journal = [
      { id: 'j1', moodId: 'calm', text: 'המבחן בהיסטוריה הלך הרבה יותר טוב ממה שציפיתי! הסיכומים שהכנתי אתמול בערב ממש עזרו לי לזכור את כל התאריכים.', createdAt: now - 3 * 3600000, audioId: null, audioDuration: 0 },
      { id: 'j2', moodId: 'energy', text: 'ישבתי עם מאיה ונועם בהפסקה הגדולה על הדשא, צחקנו מלא ותכננו את הטיול השנתי.', createdAt: now - 26 * 3600000, audioId: null, audioDuration: 0 },
    ];
    const moodLog = { [k(-1)]: 'energy', [k(-2)]: 'tired', [k(-3)]: 'calm' };
    return { tasks, events, journal, moodLog };
  }

  window.Dayz = window.Dayz || {};
  Object.assign(window.Dayz, {
    icon, DayzLogo, CuteRobot, CoffeeMug, OpenNotebook, TwinkleStar,
    SUBJECTS, subjectCls, EVENT_TYPES, eventCls, MOOD_OPTIONS,
    HEBREW_DAYS_SHORT, HEBREW_DAYS_FULL, HEBREW_MONTHS,
    toDateKey, fromKey, addDays, todayKey, dayDiff, nowHHMM, readableDate, longDate, relativeStamp,
    buildSeed,
  });
})();
