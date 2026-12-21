/* Dayz — app shell: state, screens, modals and actions.
   Rendering is plain template strings + event delegation (data-a / data-form / data-in). */
(function () {
  'use strict';
  const D = window.Dayz;
  const S = D.Store;
  const icon = D.icon;
  const esc = D.AI.esc;
  const $ = (sel, root = document) => root.querySelector(sel);
  const GOOGLE_G = `<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;

  // ---------- state ----------
  const state = S.loadAll();
  const ui = {
    screen: sessionStorage.getItem('dayz_entered') ? 1 : 0,
    calView: 'daily',
    selDate: new Date(),
    calFilter: 'הכל',
    taskFilter: 'הכל',
    modal: null,
    chatDraft: '',
    journalDraft: '',
    attached: null, // { blob, url }
    typing: false,
    rec: null, // { recorder, chunks, start, timer, stream }
    clip: null, // { blob, url, duration }
    playing: null,
    audio: null,
    focus: { mode: 25, left: 25 * 60, running: false, endsAt: 0, timer: null },
  };

  const C = D.Cloud;
  const needsLogin = () => C.enabled && !C.user && localStorage.getItem("dayz_local_mode") !== "1";
  const save = () => {
    if (C.enabled && !C.user) localStorage.setItem("dayz_local_used", "1");
    S.saveAll(state);
  };
  const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const g = (f, m) => (state.profile.gender === 'm' ? m : f);
  const firstName = () => (state.profile.fullName || '').trim().split(/\s+/)[0] || '';
  const moodById = (id) => D.MOOD_OPTIONS.find((m) => m.id === id) || null;
  const moodLabel = (m) => (m ? (state.profile.gender === 'm' ? m.m : m.f) : '');
  const todaysMood = () => moodById(state.moodLog[D.todayKey()]);
  if (!state.chat || !state.chat.length) state.chat = [welcomeMessage()];

  function welcomeMessage() {
    return {
      id: uid('m'), sender: 'ai', time: D.nowHHMM(),
      text: `היי${firstName() ? " " + firstName() : ""}! 🤖✨ אני העוזר הלימודי שלך ב-Dayz.\nאפשר לבקש ממני **סיכום למבחן**, **הסבר פשוט**, לפתור **משוואה** שלב אחרי שלב, או לקבל **שאלת חזרה**.\n\nהכל קורה כאן במכשיר — שום דבר לא נשלח החוצה 🔒`,
    };
  }

  // ---------- events helpers (supports weekly repeat) ----------
  function eventsOn(key) {
    const wd = D.fromKey(key).getDay();
    return state.events
      .filter((e) => e.date === key || (e.repeat === 'weekly' && key >= e.date && D.fromKey(e.date).getDay() === wd))
      .sort((a, b) => a.time.localeCompare(b.time));
  }
  const weekStart = (d) => D.addDays(d, -d.getDay());
  const weekDates = (d) => Array.from({ length: 7 }, (_, i) => D.addDays(weekStart(d), i));

  // ---------- toast ----------
  let toastTimer = null; let toastAction = null;
  function toast(msg, actionLabel, onAction) {
    clearTimeout(toastTimer);
    toastAction = onAction || null;
    $('#toast-root').innerHTML = `<div class="toast" role="status"><div class="row">${icon('checkCircle')}<span>${esc(msg)}</span></div>${actionLabel ? `<button data-a="toastAction">${icon('rotate')}${esc(actionLabel)}</button>` : ''}</div>`;
    toastTimer = setTimeout(() => { $('#toast-root').innerHTML = ''; toastAction = null; }, 3500);
  }

  // =====================================================================
  //  SCREENS
  // =====================================================================
  function splash() {
    const p = state.profile;
    return `<section class="splash">
      <div class="deco">
        <div class="blob1"></div><div class="blob2"></div>
        ${D.CoffeeMug(64, 'top:40px;right:24px', 'floaty')}
        ${D.OpenNotebook(80, 'top:112px;left:20px;transform:rotate(12deg)')}
        ${D.CuteRobot(52, 'top:250px;right:12px;transform:rotate(6deg)')}
        ${D.TwinkleStar(28, '#FDE68A', 'top:56px;left:96px')}
        ${D.TwinkleStar(24, '#D4F8E8', 'bottom:140px;left:40px')}
        ${D.TwinkleStar(20, '#FFD8BE', 'top:200px;left:36px')}
      </div>
      <div class="splash-center">
        <div class="logo-card">${D.DayzLogo('lg')}</div>
        ${needsLogin() ? "<h1>ברוכים הבאים! 👋</h1>" : `<h1>היי${firstName() ? " " + esc(firstName()) : ""}! 👋</h1>${p.school || p.gradeClass ? `<span class="tag">${esc([p.school, p.gradeClass].filter(Boolean).join(" • "))}</span>` : ""}`}
        <p class="lead">המקום הרגוע שלך לסדר בלימודים, במשימות ובמחשבות</p>
      </div>
      <div class="splash-foot">
        ${needsLogin() ? `<button class="btn btn-cta btn-lg btn-block" data-a="googleLogin">${GOOGLE_G} התחברות עם Google</button>
        <button class="sub" style="display:block;margin:14px auto 0;text-decoration:underline" data-a="localMode">להמשיך בלי חשבון (רק במכשיר הזה)</button>`
        : `<button class="btn btn-cta btn-lg btn-block" data-a="enter">היכנסו ${icon("chevLeft")}</button>`}
      </div>
    </section>`;
  }

  function home() {
    const today = D.todayKey();
    const p = state.profile;
    const todays = eventsOn(today);
    const mood = todaysMood();
    const urgent = state.tasks.filter((t) => t.urgent && (!t.done || t.dueDate >= today))
      .sort((a, b) => Number(a.done) - Number(b.done) || a.dueDate.localeCompare(b.dueDate)).slice(0, 4);
    const wk = weekDates(new Date()).map(D.toDateKey);
    const weekTasks = state.tasks.filter((t) => t.dueDate >= wk[0] && t.dueDate <= wk[6]);
    const doneWeek = weekTasks.filter((t) => t.done).length;
    const exams = state.events.filter((e) => e.type === 'מבחן' && e.date >= today && D.dayDiff(e.date) <= 14)
      .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
    const focusMin = state.focus.sessions[today] || 0;

    return `<div class="page with-fabs">
      <header class="between">
        <div>
          <h1 class="h1">היי${firstName() ? " " + esc(firstName()) : ""}! ☀️</h1>
          <p class="sub">${[D.longDate(new Date()), p.gradeClass ? "כיתה " + esc(p.gradeClass) : "", esc(p.school || "")].filter(Boolean).join(" • ")}</p>
        </div>
        <button class="icon-btn lg" data-a="openProfile" aria-label="פרופיל והגדרות">${icon('settings')}</button>
      </header>

      ${!p.school || !p.gradeClass || !p.fullName ? `<button class="card between" style="text-align:right;width:100%;background:rgba(226,212,248,.6)" data-a="openProfile"><div><p class="h2" style="font-size:14px">בואו נכיר! 👋</p><p class="t-meta">${g("ספרי", "ספר")} לנו את השם, בית הספר והכיתה</p></div>${icon("chevLeft")}</button>` : ""}
      ${exams.length ? `<section class="card">
        <div class="card-head"><div class="row"><span class="icon-badge peach">${icon('flame')}</span><h2 class="h2">המבחנים הקרובים</h2></div></div>
        <div class="countdown no-scrollbar">
          ${exams.map((e) => { const d = D.dayDiff(e.date); return `<button class="count-tile" data-a="openEvent" data-id="${e.id}">
            <b>${d === 0 ? 'היום!' : d === 1 ? 'מחר' : d}</b><span>${d > 1 ? 'ימים • ' : ''}${esc(e.time)}</span>
            <span class="truncate" style="color:var(--ink);font-weight:700;margin-top:4px">${esc(e.title)}</span></button>`; }).join('')}
        </div>
      </section>` : ''}

      <section class="card">
        <div class="card-head">
          <div class="row"><span class="icon-badge lav">${icon('calendar')}</span><h2 class="h2">תקציר הלו״ז להיום</h2></div>
          <button class="link-pill btn-lav" data-a="go" data-s="2">ללו״ז המלא ←</button>
        </div>
        <div class="stack">
          ${todays.length ? todays.slice(0, 3).map((ev) => `
            <button class="mini-event ${ev.type === 'מבחן' ? 'exam' : ''}" data-a="openEvent" data-id="${ev.id}" data-date="${today}">
              <div class="row grow"><span class="time-pill">${esc(ev.time)}</span>
                <div class="grow"><p class="t-title truncate">${esc(ev.title)}</p><p class="t-meta truncate">${esc(ev.room || '')}</p></div></div>
              <span class="chip cat ${D.eventCls(ev.type)}">${esc(ev.type)}</span>
            </button>`).join('') + (todays.length > 3 ? `<button class="sub" data-a="go" data-s="2" style="text-align:center">ועוד ${todays.length - 3} אירועים היום…</button>` : '')
            : `<div class="empty">אין אירועים היום 🌿 יום רגוע!</div>`}
        </div>
      </section>

      <section class="card">
        <div class="card-head">
          <div class="row"><span class="icon-badge mint">${icon('checkSquare')}</span><h2 class="h2">משימות דחופות</h2></div>
          <button class="link-pill btn-mint" data-a="go" data-s="3">לכל המשימות ←</button>
        </div>
        ${weekTasks.length ? `<div class="between sub" style="margin-bottom:6px"><span>השבוע: ${doneWeek} מתוך ${weekTasks.length} הושלמו</span><span>${Math.round((doneWeek / weekTasks.length) * 100)}%</span></div>
          <div class="progress" style="margin-bottom:12px"><i style="width:${(doneWeek / weekTasks.length) * 100}%"></i></div>` : ''}
        <div class="stack">
          ${urgent.length ? urgent.map((t) => `
            <div class="task ${t.done ? 'done' : ''}" style="padding:10px 12px">
              <button class="check ${t.done ? 'on' : ''}" data-a="toggleTask" data-id="${t.id}" aria-label="${t.done ? 'בטל סימון' : 'סמן כבוצע'}">${t.done ? icon('check') : ''}</button>
              <div class="grow"><p class="task-title truncate" style="font-size:12px">${esc(t.title)}</p>
                <div class="task-meta" style="margin-top:4px"><span class="chip subj ${D.subjectCls(t.subject)}">${esc(t.subject)}</span><span class="chip gray">${icon('clock')}${D.readableDate(t.dueDate)}</span></div></div>
            </div>`).join('') : `<div class="empty">אין משימות דחופות 🎉 ${g('כל הכבוד', 'כל הכבוד')}!</div>`}
        </div>
      </section>

      <section class="card between" style="background:rgba(255,255,255,.85)">
        <div class="row">
          <div class="mood-face ${mood ? mood.cls : ''}" style="${mood ? '' : 'background:#fff;border-color:#E2E8F0'}">${mood ? mood.emoji : '🙂'}</div>
          <div><p class="t-meta" style="font-weight:600">מצב הרוח שלי היום</p><p style="font-weight:800;font-size:14px">${mood ? moodLabel(mood) : 'עוד לא ' + g('בחרת', 'בחרת')}</p></div>
        </div>
        <button class="btn btn-sm btn-yel" data-a="go" data-s="5">${g('עדכני', 'עדכן')} מצב רוח</button>
      </section>

      <section class="card between">
        <div class="row">
          <span class="icon-badge yel">${icon('timer')}</span>
          <div><p class="h2" style="font-size:14px">זמן ריכוז</p><p class="t-meta">${focusMin ? `היום ${g('למדת', 'למדת')} ${focusMin} דקות 💪` : 'טיימר פומודורו ללמידה ממוקדת'}</p></div>
        </div>
        <button class="btn btn-sm btn-dark" data-a="openFocus">${ui.focus.running ? fmtSec(ui.focus.left) : 'התחל'}</button>
      </section>
    </div>`;
  }

  function calendar() {
    const sel = ui.selDate;
    const selKey = D.toDateKey(sel);
    const today = D.todayKey();
    let label = D.longDate(sel);
    if (ui.calView === 'weekly') {
      const w = weekDates(sel);
      label = `${w[0].getDate()} ${D.HEBREW_MONTHS[w[0].getMonth()]} – ${w[6].getDate()} ${D.HEBREW_MONTHS[w[6].getMonth()]}`;
    } else if (ui.calView === 'monthly') {
      label = `${D.HEBREW_MONTHS[sel.getMonth()]} ${sel.getFullYear()}`;
    }
    const dotsFor = (key, max) => {
      const types = [...new Set(eventsOn(key).map((e) => e.type))].slice(0, max);
      return `<span class="dots">${types.map((t) => `<i class="cat-dot ${D.eventCls(t)}"></i>`).join('')}</span>`;
    };

    let strip = '';
    if (ui.calView === 'weekly' || ui.calView === 'daily') {
      strip = `<div class="week-strip">${weekDates(sel).map((d) => { const k = D.toDateKey(d); return `
        <button class="day-cell ${k === selKey ? 'sel' : ''} ${k === today ? 'today' : ''}" data-a="pickDate" data-k="${k}" aria-label="${D.longDate(d)}">
          ${D.HEBREW_DAYS_SHORT[d.getDay()]}<b>${d.getDate()}</b>${dotsFor(k, 3)}</button>`; }).join('')}</div>`;
    }
    let grid = '';
    if (ui.calView === 'monthly') {
      const first = new Date(sel.getFullYear(), sel.getMonth(), 1);
      const days = new Date(sel.getFullYear(), sel.getMonth() + 1, 0).getDate();
      const cells = Math.ceil((first.getDay() + days) / 7) * 7;
      const start = D.addDays(first, -first.getDay());
      grid = `<div class="card" style="padding:12px"><div class="month-grid">
        ${D.HEBREW_DAYS_SHORT.map((d) => `<span class="wd">${d}</span>`).join('')}
        ${Array.from({ length: cells }, (_, i) => { const d = D.addDays(start, i); const k = D.toDateKey(d); return `
          <button class="m-cell ${d.getMonth() !== sel.getMonth() ? 'out' : ''} ${k === selKey ? 'sel' : ''} ${k === today ? 'today' : ''}" data-a="pickDate" data-k="${k}" aria-label="${D.longDate(d)}">
            ${d.getDate()}${dotsFor(k, 3)}</button>`; }).join('')}
      </div></div>`;
    }

    const list = eventsOn(selKey).filter((e) => ui.calFilter === 'הכל' || e.type === ui.calFilter);
    return `<div class="page">
      <header class="between">
        <div><h1 class="h1">הלו״ז שלי 📅</h1><p class="sub">שיעורים, מבחנים ואירועים</p></div>
        <button class="btn btn-sm btn-cta" data-a="newEvent">${icon('plus')} אירוע / מבחן</button>
      </header>
      <div class="seg" role="tablist">
        ${[['daily', 'יומי'], ['weekly', 'שבועי'], ['monthly', 'חודשי']].map(([v, l]) => `<button role="tab" aria-selected="${ui.calView === v}" class="${ui.calView === v ? 'on' : ''}" data-a="calView" data-v="${v}">${l}</button>`).join('')}
      </div>
      <div class="date-nav">
        <button class="icon-btn lg" data-a="calNav" data-d="-1" aria-label="הקודם">${icon('chevRight')}</button>
        <div class="lbl">${label}</div>
        <button class="btn btn-sm btn-ghost" data-a="calToday">היום</button>
        <button class="icon-btn lg" data-a="calNav" data-d="1" aria-label="הבא">${icon('chevLeft')}</button>
      </div>
      ${strip}${grid}
      <div class="pills no-scrollbar">
        ${['הכל', ...D.EVENT_TYPES.map((t) => t.name)].map((c) => `<button class="pill ${ui.calFilter === c ? 'on' : ''}" data-a="calFilter" data-v="${c}">${c}</button>`).join('')}
      </div>
      <h2 class="h2">${ui.calView === 'daily' ? 'האירועים של היום הזה' : 'אירועים ב' + D.longDate(sel).replace('יום ', '')}</h2>
      <div class="stack" style="gap:10px">
        ${list.length ? list.map((ev) => `
          <button class="ev-item" data-a="openEvent" data-id="${ev.id}" data-date="${selKey}">
            <span class="ev-time">${esc(ev.time)}</span>
            <span class="ev-body cat ${D.eventCls(ev.type)}">
              <span class="between"><span class="t">${esc(ev.title)}</span><span class="chip" style="background:rgba(255,255,255,.7)">${esc(ev.type)}</span></span>
              <span class="m">
                ${ev.room ? `<span>${icon('mapPin')}${esc(ev.room)}</span>` : ''}
                ${ev.reminder ? `<span>${icon('bell')}תזכורת</span>` : ''}
                ${ev.repeat === 'weekly' ? `<span>${icon('repeat')}כל שבוע</span>` : ''}
              </span>
            </span>
          </button>`).join('') : `<div class="empty">אין אירועים ${ui.calFilter !== 'הכל' ? 'מהסוג הזה ' : ''}ביום הזה.<br><button class="btn btn-sm btn-ghost" style="margin-top:8px" data-a="newEvent">${icon('plus')} הוספת אירוע</button></div>`}
      </div>
    </div>`;
  }

  function taskCard(t) {
    const today = D.todayKey();
    const late = !t.done && t.dueDate < today;
    return `<div class="task ${t.done ? 'done' : ''}">
      <button class="check ${t.done ? 'on' : ''}" data-a="toggleTask" data-id="${t.id}" aria-label="${t.done ? 'בטל סימון' : 'סמן משימה כבוצעה'}">${t.done ? icon('check') : ''}</button>
      <div class="grow">
        <p class="task-title">${esc(t.title)}</p>
        <div class="task-meta">
          <span class="chip subj ${D.subjectCls(t.subject)}">${esc(t.subject)}</span>
          <span class="chip ${late ? 'late' : 'gray'}">${icon('clock')}${late ? 'באיחור • ' : ''}${D.readableDate(t.dueDate)}</span>
          ${t.urgent && !t.done ? '<span class="chip urgent">דחוף 🔥</span>' : ''}
          ${t.photoId || t.bookPageLabel ? `<button class="chip book" data-a="openBook" data-id="${t.id}">📷 עמוד מהספר</button>` : ''}
        </div>
      </div>
      <div class="row" style="gap:2px">
        <button class="icon-btn" data-a="editTask" data-id="${t.id}" aria-label="ערוך משימה">${icon('edit')}</button>
        <button class="icon-btn del" data-a="deleteTask" data-id="${t.id}" aria-label="מחק משימה">${icon('trash')}</button>
      </div>
    </div>`;
  }

  function tasks() {
    const today = D.todayKey();
    const sorted = state.tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || a.dueDate.localeCompare(b.dueDate));
    const open = state.tasks.filter((t) => !t.done).length;
    let body = '';
    if (ui.taskFilter === 'לפי מקצוע') {
      body = D.SUBJECTS.map((s) => {
        const list = sorted.filter((t) => t.subject === s.name);
        if (!list.length) return '';
        return `<h3 class="group-title ${s.cls}"><i class="subj-dot"></i>${s.name} <span class="muted" style="font-weight:600">(${list.length})</span></h3>${list.map(taskCard).join('')}`;
      }).join('');
    } else {
      let list = sorted;
      if (ui.taskFilter === 'דחוף') list = sorted.filter((t) => t.urgent);
      if (ui.taskFilter === 'המשימות של השבוע') {
        const w = weekDates(new Date()).map(D.toDateKey);
        list = sorted.filter((t) => t.dueDate >= w[0] && t.dueDate <= w[6]);
      }
      body = list.map(taskCard).join('');
    }
    return `<div class="page">
      <header class="between">
        <div><h1 class="h1">המשימות שלי ✅</h1><p class="sub">${open ? `${open} משימות פתוחות` : 'הכל הושלם! 🎉'}${state.profile.gradeClass ? ` • כיתה ${esc(state.profile.gradeClass)}` : ""}</p></div>
        <button class="btn btn-sm btn-cta" data-a="newTask">${icon('plus')} משימה חדשה</button>
      </header>
      <div class="pills no-scrollbar">
        ${['הכל', 'דחוף', 'לפי מקצוע', 'המשימות של השבוע'].map((f) => `<button class="pill ${ui.taskFilter === f ? 'on' : ''}" data-a="taskFilter" data-v="${f}">${f}</button>`).join('')}
      </div>
      <div class="stack" style="gap:10px">${body || `<div class="empty">אין כאן משימות 🌈<br><button class="btn btn-sm btn-ghost" style="margin-top:8px" data-a="newTask">${icon('plus')} הוספת משימה</button></div>`}</div>
      ${state.tasks.some((t) => t.done) ? `<button class="btn btn-sm btn-ghost" style="align-self:center" data-a="clearDone">ניקוי משימות שהושלמו</button>` : ''}
    </div>`;
  }

  function chatFeedHtml() {
    return state.chat.map((m) => `
      <div class="bubble ${m.sender}">
        ${m.imageId ? `<img data-media="${m.imageId}" alt="צילום מהמחברת" />` : ''}
        <div class="md">${D.AI.markdown(m.text)}</div>
        <div class="time">${esc(m.time || '')}</div>
      </div>`).join('') + (ui.typing ? '<div class="bubble ai typing" aria-label="העוזר מקליד"><i></i><i></i><i></i></div>' : '');
  }

  function assistant() {
    return `<div class="chat">
      <div class="chat-head">
        <div class="row">${D.CuteRobot(40)}<div><h1 class="h2">העוזר הלימודי</h1><p class="online">פועל במכשיר • גם בלי אינטרנט</p></div></div>
        <button class="btn btn-sm btn-ghost" data-a="newChat">${icon('rotate')} חדש</button>
      </div>
      <div class="chat-feed" id="chat-feed" aria-live="polite">${chatFeedHtml()}</div>
      <div class="chat-bottom">
        <div class="shortcuts no-scrollbar">
          ${['✨ סיכום למבחן', '💡 הסבר לי בפשטות', '📐 פתור משוואה', '🎯 שאלת חזרה'].map((s) => `<button data-a="shortcut" data-v="${s}">${s}</button>`).join('')}
        </div>
        ${ui.attached ? `<div class="attach-chip"><img src="${ui.attached.url}" alt="" /><span class="grow">צילום מהמחברת מצורף</span><button class="icon-btn del" data-a="removeAttach" aria-label="הסר תמונה">${icon('x')}</button></div>` : ''}
        <form class="input-row" data-form="chat">
          <label class="round-btn btn-lav" style="cursor:pointer" aria-label="צירוף צילום מהמחברת">${icon('camera')}
            <input type="file" accept="image/*" class="sr-only" data-change="chatImage" /></label>
          <input type="text" name="msg" placeholder="${g('שאלי', 'שאל')} אותי משהו…" autocomplete="off" value="${esc(ui.chatDraft)}" data-in="chatDraft" aria-label="הודעה לעוזר" />
          <button class="round-btn btn-dark" type="submit" aria-label="שליחה">${icon('send')}</button>
        </form>
      </div>
    </div>`;
  }

  function journal() {
    const mood = todaysMood();
    const days = Array.from({ length: 7 }, (_, i) => D.addDays(new Date(), i - 6));
    return `<div class="page">
      <header><h1 class="h1">היומן האישי שלי 📖</h1><p class="sub">מקום בטוח למחשבות, רגשות וזיכרונות — נשמר רק אצלך</p></header>

      <section class="card" style="padding:12px 14px">
        <p class="t-meta" style="font-weight:700;margin-bottom:8px">מצב הרוח שלי השבוע</p>
        <div class="mood-week">${days.map((d) => { const m = moodById(state.moodLog[D.toDateKey(d)]); return `<div><span class="${m ? 'has' : ''}" title="${m ? moodLabel(m) : ''}">${m ? m.emoji : ''}</span>${D.HEBREW_DAYS_SHORT[d.getDay()]}</div>`; }).join('')}</div>
      </section>

      <section class="card solid">
        <h2 class="h2" style="margin-bottom:10px">איך ${g('את מרגישה', 'אתה מרגיש')} היום?</h2>
        <div class="mood-row">
          ${D.MOOD_OPTIONS.map((m) => `<button class="mood-opt ${m.cls} ${mood && mood.id === m.id ? 'on' : ''}" data-a="setMood" data-id="${m.id}" aria-pressed="${!!(mood && mood.id === m.id)}"><span>${m.emoji}</span>${moodLabel(m)}</button>`).join('')}
        </div>
        <textarea class="journal" style="margin-top:12px" placeholder="מה קרה היום? על מה ${g('את חושבת', 'אתה חושב')}?…" data-in="journalDraft" aria-label="טקסט חופשי ליומן">${esc(ui.journalDraft)}</textarea>
        <div id="rec-slot" style="margin-top:10px">${recSlotHtml()}</div>
        <div class="row" style="margin-top:12px">
          <button class="btn ${ui.rec ? 'btn-danger' : 'btn-lav'}" data-a="toggleRec">${ui.rec ? icon('square') + ' עצירה' : icon('mic') + ' הקלטה קולית'}</button>
          <button class="btn btn-cta grow" data-a="saveJournal">שמור חוויה ✨</button>
        </div>
      </section>

      <h2 class="h2">פיד הזיכרונות שלי</h2>
      <div class="stack" style="gap:10px">
        ${state.journal.length ? state.journal.map((j) => { const m = moodById(j.moodId) || D.MOOD_OPTIONS[0]; return `
          <article class="memory">
            <div class="between">
              <div class="row"><span class="mood-face ${m.cls}" style="width:36px;height:36px;font-size:18px;border-radius:12px">${m.emoji}</span>
                <div><p style="font-weight:800;font-size:13px">${moodLabel(m)}</p><p class="t-meta">${D.relativeStamp(j.createdAt)}</p></div></div>
              <button class="icon-btn del" data-a="deleteJournal" data-id="${j.id}" aria-label="מחק זיכרון">${icon('trash')}</button>
            </div>
            ${j.text ? `<p class="txt">${esc(j.text)}</p>` : ''}
            ${j.audioId ? `<div class="clip"><button class="round-btn btn-dark" style="width:32px;height:32px;border-radius:10px" data-a="playAudio" data-id="${j.id}" aria-label="${ui.playing === j.id ? 'השהה' : 'נגן'} הקלטה">${icon(ui.playing === j.id ? 'pause' : 'play')}</button><span>הקלטה קולית • ${fmtSec(j.audioDuration || 0)}</span></div>` : ''}
          </article>`; }).join('') : '<div class="empty">עוד אין זיכרונות. מה הדבר הכי טוב שקרה לך היום? 💭</div>'}
      </div>
    </div>`;
  }

  function recSlotHtml() {
    if (ui.rec) return `<div class="rec-bar"><span class="rec-dot"></span><span id="rec-time">${fmtSec(Math.floor((Date.now() - ui.rec.start) / 1000))}</span><span class="wave">${Array.from({ length: 14 }, (_, i) => `<i style="animation-delay:${(i % 5) * 0.12}s"></i>`).join('')}</span></div>`;
    if (ui.clip) return `<div class="clip"><button class="round-btn btn-dark" style="width:32px;height:32px;border-radius:10px" data-a="playClip" aria-label="נגן הקלטה">${icon('play')}</button><span class="grow">הקלטה מוכנה • ${fmtSec(ui.clip.duration)}</span><button class="icon-btn del" data-a="dropClip" aria-label="מחק הקלטה">${icon('trash')}</button></div>`;
    return '';
  }

  const fmtSec = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  // ---------- nav ----------
  const NAV = [
    { id: 1, label: 'בית', icon: 'home' },
    { id: 2, label: 'לו״ז', icon: 'calendar' },
    { id: 3, label: 'משימות', icon: 'checkSquare' },
    { id: 4, label: 'עוזר AI', icon: 'bot' },
    { id: 5, label: 'יומן אישי', icon: 'bookHeart' },
  ];

  // =====================================================================
  //  RENDER
  // =====================================================================
  let lastScreen = null;
  function render() {
    const view = $('#view');
    const keepScroll = lastScreen === ui.screen ? view.scrollTop : 0;
    const screens = { 0: splash, 1: home, 2: calendar, 3: tasks, 4: assistant, 5: journal };
    view.innerHTML = screens[ui.screen]();
    view.style.overflowY = ui.screen === 4 ? 'hidden' : 'auto';
    view.scrollTop = keepScroll;

    const nav = $('#nav');
    nav.hidden = ui.screen === 0;
    nav.innerHTML = NAV.map((n) => `<button class="nav-btn ${ui.screen === n.id ? 'on' : ''}" data-a="go" data-s="${n.id}" aria-current="${ui.screen === n.id ? 'page' : 'false'}">${icon(n.icon)}<span>${n.label}</span></button>`).join('');

    $('#fab-root').innerHTML = ui.screen === 1 ? `
      <button class="fab-plus" data-a="openQuickAdd" aria-label="הוספה מהירה">${icon('plus')}</button>
      <button class="fab-ai" data-a="go" data-s="4" aria-label="עוזר AI לימודי">${D.CuteRobot(32)}<span>עוזר AI</span></button>` : '';

    if (ui.screen === 4) { hydrateMedia($('#chat-feed')); scrollChat(); }
    lastScreen = ui.screen;
    renderModal();
  }

  function renderChatFeed() {
    const feed = $('#chat-feed');
    if (!feed) return;
    feed.innerHTML = chatFeedHtml();
    hydrateMedia(feed);
    scrollChat();
  }
  function scrollChat() { const f = $('#chat-feed'); if (f) requestAnimationFrame(() => { f.scrollTop = f.scrollHeight; }); }

  // Images stored in IndexedDB are filled in after render.
  function hydrateMedia(root) {
    if (!root) return;
    root.querySelectorAll('img[data-media]').forEach(async (img) => {
      const url = await S.mediaUrl(img.dataset.media);
      if (url) { img.src = url; img.onload = scrollChat; } else img.remove();
    });
  }

  // =====================================================================
  //  MODALS
  // =====================================================================
  const sheet = (title, body, opts = {}) => `<div class="overlay" data-a="overlay">
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-grip"></div>
      <div class="sheet-head"><h2>${title}</h2><button class="icon-btn" data-a="closeModal" aria-label="סגירה">${icon('x')}</button></div>
      ${body}
    </div></div>`;

  const sw = (name, checked, title, desc) => `<label class="toggle-row"><span><span class="t">${title}</span>${desc ? `<br><span class="d">${desc}</span>` : ''}</span>
    <span class="switch"><input type="checkbox" name="${name}" ${checked ? 'checked' : ''} data-change="${name}" /><span></span></span></label>`;

  const subjectChoices = (current) => `<div class="choice-grid three">${D.SUBJECTS.map((s) => `<label class="choice ${s.cls}"><input type="radio" name="subject" value="${s.name}" ${s.name === current ? 'checked' : ''} /><span>${s.name}</span></label>`).join('')}</div>`;
  const typeChoices = (current) => `<div class="choice-grid">${D.EVENT_TYPES.map((t) => `<label class="choice ${t.cls}"><input type="radio" name="type" value="${t.name}" ${t.name === current ? 'checked' : ''} /><span>${t.emoji} ${t.name}</span></label>`).join('')}</div>`;

  function taskFormBody(t) {
    return `<form data-form="task">
      <div class="field"><label for="tf-title">מה צריך לעשות?</label><input id="tf-title" class="input" name="title" required maxlength="140" value="${esc(t.title || '')}" placeholder="למשל: תרגילים 1-10 עמוד 52" /></div>
      <div class="field"><span class="lbl">מקצוע</span>${subjectChoices(t.subject || 'מתמטיקה')}</div>
      <div class="field"><label for="tf-due">תאריך הגשה</label><input id="tf-due" type="date" class="input" name="dueDate" required value="${t.dueDate || D.todayKey()}" /></div>
      ${sw('urgent', !!t.urgent, 'דחוף 🔥', 'יופיע במסך הבית')}
      <div class="field"><label for="tf-book">עמוד מהספר (לא חובה)</label><input id="tf-book" class="input" name="bookPageLabel" maxlength="80" value="${esc(t.bookPageLabel || '')}" placeholder="למשל: ספר מתמטיקה עמ׳ 84" /></div>
      <label class="photo-pick" style="cursor:pointer;margin-bottom:16px">
        <span id="tf-photo-prev">${ui.modal.photoUrl ? `<img src="${ui.modal.photoUrl}" alt="" />` : icon('camera')}</span>
        <span class="grow">${ui.modal.photoUrl ? 'צילום מצורף — לחיצה להחלפה' : 'צירוף צילום של העמוד'}</span>
        <input type="file" accept="image/*" capture="environment" class="sr-only" data-change="taskPhoto" />
      </label>
      ${ui.modal.photoUrl ? `<button type="button" class="btn btn-sm btn-danger" style="margin:-8px 0 16px" data-a="removeTaskPhoto">${icon('trash')} הסרת הצילום</button>` : ''}
      <button class="btn btn-cta btn-block" type="submit" style="padding:14px;font-size:15px">${t.id ? 'שמירת שינויים' : 'הוספת משימה'}</button>
    </form>`;
  }

  function eventFormBody(e, compact) {
    return `<form data-form="event">
      <div class="field"><label for="ef-title">כותרת</label><input id="ef-title" class="input" name="title" required maxlength="100" value="${esc(e.title || '')}" placeholder="למשל: מבחן במתמטיקה" /></div>
      <div class="field"><span class="lbl">סוג</span>${typeChoices(e.type || 'מבחן')}</div>
      <div class="grid2">
        <div class="field"><label for="ef-date">תאריך</label><input id="ef-date" type="date" class="input" name="date" required value="${e.date || D.toDateKey(ui.selDate)}" /></div>
        <div class="field"><label for="ef-time">שעה</label><input id="ef-time" type="time" class="input" name="time" required value="${e.time || '09:00'}" /></div>
      </div>
      ${compact ? '' : `<div class="field"><label for="ef-room">מיקום / חדר</label><input id="ef-room" class="input" name="room" maxlength="60" value="${esc(e.room || '')}" placeholder="למשל: חדר 204" /></div>
      ${sw('repeat', e.repeat === 'weekly', 'חוזר כל שבוע', 'מתאים לשיעורים במערכת השעות')}`}
      ${sw('reminder', e.reminder !== false, 'תזכורת חכמה 🔔', 'תזכורת לפני האירוע (כשהאפליקציה פתוחה)')}
      <button class="btn btn-cta btn-block" type="submit" style="padding:14px;font-size:15px">${e.id ? 'שמירת שינויים' : 'הוספה ללו״ז'}</button>
    </form>`;
  }

  const APP_VERSION = "0.2";
  function syncLabel() {
    const s = C.status;
    const pend = C.pendingCount();
    if (s.state === "syncing") return "מסנכרן…";
    if (s.state === "offline") return `אין חיבור לאינטרנט${pend ? ` • ${pend} שינויים יסונכרנו אחר כך` : ""}`;
    if (s.state === "error") return "הסנכרון נכשל — ננסה שוב בקרוב";
    if (s.lastSync) return `מסונכרן • ${D.relativeStamp(s.lastSync)}`;
    return pend ? `${pend} שינויים ממתינים` : "מחובר";
  }
  function accountSection() {
    if (!C.enabled) return "";
    if (!C.user) return `<p class="section-lbl">חשבון</p>
      <div class="card solid" style="padding:14px"><p class="sub" style="margin-bottom:10px">התחברות שומרת את המידע בענן ומסנכרנת בין הטלפון למחשב.</p>
      <button class="btn btn-ghost btn-block" data-a="googleLogin">${GOOGLE_G} התחברות עם Google</button></div>`;
    const md = C.user.user_metadata || {};
    const pic = md.avatar_url || md.picture;
    return `<p class="section-lbl">חשבון</p>
      <div class="card solid" style="padding:14px">
        <div class="row" style="margin-bottom:12px">
          ${pic ? `<img src="${esc(pic)}" alt="" width="40" height="40" style="border-radius:14px" referrerpolicy="no-referrer" />` : `<span class="icon-badge lav" style="width:40px;height:40px">${icon("checkCircle")}</span>`}
          <div class="grow"><p style="font-weight:800;font-size:14px" class="truncate">${esc(md.full_name || md.name || "")}</p><p class="t-meta truncate ltr" style="text-align:right">${esc(C.user.email || "")}</p></div>
        </div>
        <p class="t-meta" id="sync-label" style="margin-bottom:10px">☁️ ${syncLabel()}</p>
        <div class="grid2">
          <button class="btn btn-ghost" data-a="syncNow">${icon("rotate")} סנכרון עכשיו</button>
          <button class="btn btn-ghost" data-a="signOut">${icon("logOut")} התנתקות</button>
        </div>
      </div>`;
  }

  function renderModal() {
    const root = $('#modal-root');
    const m = ui.modal;
    if (!m) { root.innerHTML = ''; return; }
    let html = '';
    if (m.type === 'profile') {
      const p = state.profile; const n = state.notif;
      html = sheet('פרופיל והגדרות', `
        <form data-form="profile">
          <div class="field"><label for="pf-name">שם מלא</label><input id="pf-name" class="input" name="fullName" value="${esc(p.fullName)}" data-in="profile.fullName" maxlength="40" /></div>
          <div class="grid2">
            <div class="field"><label for="pf-school">בית ספר</label><input id="pf-school" class="input" name="school" value="${esc(p.school)}" data-in="profile.school" maxlength="40" /></div>
            <div class="field"><label for="pf-class">כיתה</label><input id="pf-class" class="input" name="gradeClass" value="${esc(p.gradeClass)}" data-in="profile.gradeClass" maxlength="12" /></div>
          </div>
          <div class="field"><span class="lbl">איך לפנות אלייך באפליקציה?</span>
            <div class="choice-grid">
              <label class="choice"><input type="radio" name="gender" value="f" ${p.gender !== 'm' ? 'checked' : ''} data-change="gender" /><span>בלשון נקבה</span></label>
              <label class="choice"><input type="radio" name="gender" value="m" ${p.gender === 'm' ? 'checked' : ''} data-change="gender" /><span>בלשון זכר</span></label>
            </div></div>
        </form>
        <p class="section-lbl">התראות</p>
        ${sw('n_exams', n.exams, 'תזכורת למבחנים 📝', 'יום לפני כל מבחן')}
        ${sw('n_homework', n.homework, 'שיעורי בית 📚', 'משימות להגשה מחר')}
        ${sw('n_dailyMood', n.dailyMood, 'מצב רוח יומי 💜', 'תזכורת ערב לכתוב ביומן')}
        <p class="t-meta" style="margin:-2px 2px 8px">התראות עובדות כשהאפליקציה פתוחה. התראות Push מלאות יגיעו עם השרת.</p>
        ${accountSection()}
        <p class="section-lbl">הנתונים שלי</p>
        <div class="stack">
          <div class="grid2">
            <button class="btn btn-ghost" data-a="exportData">${icon('download')} גיבוי לקובץ</button>
            <label class="btn btn-ghost" style="cursor:pointer">${icon('upload')} שחזור מגיבוי<input type="file" accept="application/json,.json" class="sr-only" data-change="importData" /></label>
          </div>
          <div class="grid2">
            <button class="btn btn-ghost" data-a="restoreSamples">${icon('rotate')} שחזר דוגמאות</button>
            <button class="btn btn-danger" data-a="wipe">${icon('trash')} התחל מדף חלק</button>
          </div>
          <button class="btn btn-ghost" data-a="toSplash">${icon('logOut')} חזרה למסך הפתיחה</button>
        </div>
        <p class="t-meta" style="text-align:center;margin-top:16px">${C.user ? "🔒 המידע שלך מוגן — רק " + g("את", "אתה") + " רואה אותו" : "🔒 כל המידע נשמר רק במכשיר הזה"} • Dayz ${APP_VERSION}</p>`);
    } else if (m.type === 'quickAdd') {
      html = sheet('הוספה מהירה', `
        <div class="seg" style="margin-bottom:16px">
          <button class="${m.tab === 'task' ? 'on' : ''}" data-a="quickTab" data-v="task">משימה חדשה</button>
          <button class="${m.tab === 'event' ? 'on' : ''}" data-a="quickTab" data-v="event">אירוע ביומן</button>
        </div>
        ${m.tab === 'task' ? taskFormBody(m.task) : eventFormBody({}, true)}`);
    } else if (m.type === 'task') {
      html = sheet(m.task.id ? 'עריכת משימה' : 'משימה חדשה', taskFormBody(m.task));
    } else if (m.type === 'event') {
      html = sheet(m.event.id ? 'עריכת אירוע' : 'הוספת אירוע / מבחן', eventFormBody(m.event));
    } else if (m.type === 'eventDetail') {
      const e = state.events.find((x) => x.id === m.id);
      if (!e) { ui.modal = null; root.innerHTML = ''; return; }
      const type = D.EVENT_TYPES.find((t) => t.name === e.type) || D.EVENT_TYPES[0];
      const when = m.date || e.date;
      html = sheet('פרטי האירוע', `
        <div class="ev-body cat ${type.cls}" style="margin-bottom:12px;padding:16px"><span class="t" style="font-size:17px">${type.emoji} ${esc(e.title)}</span><span class="chip" style="background:rgba(255,255,255,.7);align-self:flex-start">${esc(e.type)}</span></div>
        <div class="card solid" style="padding:4px 14px;margin-bottom:16px">
          <div class="detail-row">${icon('calendar')}<span>${D.longDate(D.fromKey(when))}${D.dayDiff(when) >= 0 && D.dayDiff(when) <= 1 ? ` (${D.readableDate(when)})` : ''}</span></div>
          <div class="detail-row">${icon('clock')}<span>${esc(e.time)}</span></div>
          ${e.room ? `<div class="detail-row">${icon('mapPin')}<span>${esc(e.room)}</span></div>` : ''}
          <div class="detail-row">${icon('bell')}<span>${e.reminder ? 'תזכורת פעילה' : 'בלי תזכורת'}</span></div>
          ${e.repeat === 'weekly' ? `<div class="detail-row">${icon('repeat')}<span>חוזר כל יום ${D.HEBREW_DAYS_FULL[D.fromKey(e.date).getDay()]}</span></div>` : ''}
        </div>
        ${e.type === 'מבחן' ? `<button class="btn btn-lav btn-block" style="margin-bottom:10px" data-a="studyFor" data-id="${e.id}">${icon('bot')} עזרה בלמידה למבחן</button>` : ''}
        <div class="grid2">
          <button class="btn btn-ghost" data-a="editEvent" data-id="${e.id}">${icon('edit')} עריכה</button>
          <button class="btn btn-danger" data-a="deleteEvent" data-id="${e.id}">${icon('trash')} מחיקה מהיומן</button>
        </div>`);
    } else if (m.type === 'book') {
      const t = state.tasks.find((x) => x.id === m.id);
      if (!t) { ui.modal = null; root.innerHTML = ''; return; }
      html = sheet('עמוד מהספר 📷', `
        <p style="font-weight:700;margin-bottom:4px">${esc(t.title)}</p>
        <p class="sub" style="margin-bottom:12px">${esc(t.bookPageLabel || t.subject)}</p>
        <div class="book-preview">
          ${t.photoId ? `<img data-media="${t.photoId}" alt="צילום עמוד מהספר" />` : `<div style="padding:28px;text-align:center">${D.OpenNotebook(96)}<p class="sub" style="margin-top:8px">עוד לא צורף צילום לעמוד הזה.</p></div>`}
        </div>
        <div class="grid2" style="margin-top:14px">
          <button class="btn btn-ghost" data-a="editTask" data-id="${t.id}">${icon('camera')} ${t.photoId ? 'החלפת צילום' : 'צירוף צילום'}</button>
          <button class="btn btn-lav" data-a="askAboutTask" data-id="${t.id}">${icon('bot')} שאלה לעוזר</button>
        </div>`);
    } else if (m.type === 'focus') {
      const f = ui.focus; const total = f.mode * 60; const frac = f.left / total; const r = 80; const circ = 2 * Math.PI * r;
      html = sheet('זמן ריכוז ⏳', `
        <div class="seg" style="margin-bottom:8px">
          ${[[25, 'למידה 25'], [15, 'קצר 15'], [5, 'הפסקה 5']].map(([v, l]) => `<button class="${f.mode === v ? 'on' : ''}" data-a="focusMode" data-v="${v}" ${f.running ? 'disabled' : ''}>${l}</button>`).join('')}
        </div>
        <div class="focus-ring">
          <svg viewBox="0 0 180 180" aria-hidden="true"><circle cx="90" cy="90" r="${r}" stroke="#F1F5F9" stroke-width="12" fill="none"/>
            <circle id="focus-arc" cx="90" cy="90" r="${r}" stroke="url(#fg)" stroke-width="12" fill="none" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${circ * (1 - frac)}"/>
            <defs><linearGradient id="fg"><stop stop-color="#6EE7B7"/><stop offset="1" stop-color="#A78BFA"/></linearGradient></defs></svg>
          <div class="lbl"><b id="focus-time">${fmtSec(f.left)}</b><span class="t-meta">${f.mode === 5 ? 'הפסקה 🌿' : 'מתרכזים 📚'}</span></div>
        </div>
        <div class="grid2">
          <button class="btn ${f.running ? 'btn-ghost' : 'btn-cta'}" data-a="focusToggle">${icon(f.running ? 'pause' : 'play')} ${f.running ? 'השהיה' : 'התחלה'}</button>
          <button class="btn btn-ghost" data-a="focusReset">${icon('rotate')} איפוס</button>
        </div>
        <p class="t-meta" style="text-align:center;margin-top:14px">טיפ: הניחו את הטלפון בצד, ובסוף הסבב קחו הפסקה קצרה 💧</p>`);
    } else if (m.type === 'confirm') {
      html = sheet(m.title, `<p style="margin-bottom:16px;line-height:1.6">${m.text}</p>
        <div class="grid2"><button class="btn btn-ghost" data-a="closeModal">ביטול</button><button class="btn btn-danger" data-a="confirmYes">${m.yes}</button></div>`);
    }
    root.innerHTML = html;
    hydrateMedia(root);
  }

  function openModal(m) { ui.modal = m; renderModal(); const first = $('#modal-root input.input'); if (first && !('ontouchstart' in window)) first.focus(); }
  function closeModal() {
    if (ui.modal && ui.modal.photoUrlTemp) URL.revokeObjectURL(ui.modal.photoUrlTemp);
    ui.modal = null; renderModal();
  }

  // =====================================================================
  //  ACTIONS
  // =====================================================================
  function go(screen) {
    ui.screen = screen;
    if (screen !== 0) sessionStorage.setItem('dayz_entered', '1');
    render();
  }

  function toggleTask(id) {
    const t = state.tasks.find((x) => x.id === id);
    if (!t) return;
    t.done = !t.done;
    save(); render();
    if (t.done) {
      const left = state.tasks.filter((x) => !x.done).length;
      toast(left ? `כל הכבוד! ✨ נשארו ${left} משימות` : 'סיימת הכל! 🎉 זמן לנוח', 'בטל', () => { t.done = false; save(); render(); });
    }
  }

  function deleteWithUndo(listName, id, label, mediaKey) {
    const list = state[listName];
    const idx = list.findIndex((x) => x.id === id);
    if (idx < 0) return;
    const [item] = list.splice(idx, 1);
    save(); closeModal(); render();
    toast(label, 'בטל מחיקה', () => { list.splice(Math.min(idx, list.length), 0, item); save(); render(); toast('שוחזר ✨'); });
    if (mediaKey && item[mediaKey]) {
      setTimeout(() => { if (!state[listName].some((x) => x.id === id)) { S.deleteMedia(item[mediaKey]); S.forgetUrl(item[mediaKey]); } }, 4000);
    }
  }

  async function sendChat(text) {
    const msg = (text || '').trim();
    const att = ui.attached;
    if (!msg && !att) return;
    const userMsg = { id: uid('m'), sender: 'user', text: msg || 'העליתי צילום מהמחברת לעזרה 📸', time: D.nowHHMM() };
    if (att) {
      const id = 'chat_' + userMsg.id;
      try { await S.putMedia(id, att.blob); userMsg.imageId = id; } catch (e) { /* show without saving */ }
    }
    state.chat.push(userMsg);
    ui.chatDraft = ''; ui.attached = null; ui.typing = true;
    save();
    if (ui.screen === 4) {
      const input = $('input[name=msg]'); if (input) input.value = '';
      const chip = $('.attach-chip'); if (chip) chip.remove();
      renderChatFeed();
    }
    const replyText = D.AI.reply(msg, { profile: state.profile, events: state.events, tasks: state.tasks, hasImage: !!att && !msg, g });
    setTimeout(() => {
      ui.typing = false;
      state.chat.push({ id: uid('m'), sender: 'ai', text: replyText, time: D.nowHHMM() });
      save();
      if (ui.screen === 4) renderChatFeed();
    }, 500 + Math.min(900, replyText.length * 2));
  }

  // ----- recording -----
  async function toggleRec() {
    if (ui.rec) { ui.rec.recorder.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast('ההקלטה לא נתמכת בדפדפן הזה 🙁'); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { toast('אין גישה למיקרופון — צריך לאשר בהגדרות הדפדפן'); return; }
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      const duration = Math.max(1, Math.round((Date.now() - ui.rec.start) / 1000));
      clearInterval(ui.rec.timer);
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      if (ui.clip) URL.revokeObjectURL(ui.clip.url);
      ui.clip = { blob, url: URL.createObjectURL(blob), duration };
      ui.rec = null;
      render();
    };
    recorder.start();
    ui.rec = { recorder, start: Date.now(), timer: setInterval(() => { const el = $('#rec-time'); if (el) el.textContent = fmtSec(Math.floor((Date.now() - ui.rec.start) / 1000)); if (Date.now() - ui.rec.start > 5 * 60000) recorder.stop(); }, 500) };
    render();
  }

  function playUrl(url, id) {
    if (ui.audio) { ui.audio.pause(); ui.audio = null; }
    if (ui.playing === id) { ui.playing = null; render(); return; }
    const a = new Audio(url);
    ui.audio = a; ui.playing = id;
    a.onended = () => { ui.playing = null; ui.audio = null; render(); };
    a.play().catch(() => { ui.playing = null; toast('לא הצלחתי לנגן את ההקלטה'); render(); });
    render();
  }

  async function saveJournal() {
    const text = ui.journalDraft.trim();
    if (!text && !ui.clip) { toast('כתבו משהו או הקליטו לפני השמירה 💭'); return; }
    const entry = { id: uid('j'), moodId: state.moodLog[D.todayKey()] || 'calm', text, createdAt: Date.now(), audioId: null, audioDuration: 0 };
    if (ui.clip) {
      const mid = 'audio_' + entry.id;
      try { await S.putMedia(mid, ui.clip.blob); entry.audioId = mid; entry.audioDuration = ui.clip.duration; }
      catch (e) { toast('לא הצלחתי לשמור את ההקלטה'); }
      URL.revokeObjectURL(ui.clip.url); ui.clip = null;
    }
    state.journal.unshift(entry);
    if (!state.moodLog[D.todayKey()]) state.moodLog[D.todayKey()] = entry.moodId;
    ui.journalDraft = '';
    save(); render();
    toast('החוויה נשמרה ביומן ✨');
  }

  // ----- focus timer -----
  function focusTick() {
    const f = ui.focus;
    f.left = Math.max(0, Math.round((f.endsAt - Date.now()) / 1000));
    const el = $('#focus-time'); if (el) el.textContent = fmtSec(f.left);
    const arc = $('#focus-arc');
    if (arc) { const circ = 2 * Math.PI * 80; arc.setAttribute('stroke-dashoffset', circ * (1 - f.left / (f.mode * 60))); }
    if (f.left <= 0) {
      clearInterval(f.timer); f.running = false;
      if (f.mode !== 5) {
        const k = D.todayKey();
        state.focus.sessions[k] = (state.focus.sessions[k] || 0) + f.mode; save();
      }
      notify(f.mode === 5 ? 'ההפסקה נגמרה — חוזרים ללמוד? 📚' : `סיימת ${f.mode} דקות ריכוז! 🎉 זמן להפסקה קצרה`);
      f.left = f.mode * 60;
      render();
    }
  }

  // ----- reminders (local, while the app is open) -----
  function notify(body) {
    if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
      try { new Notification('Dayz', { body, icon: 'icons/icon.svg', lang: 'he', dir: 'rtl' }); return; } catch (e) { /* fall through */ }
    }
    toast(body);
  }
  function checkReminders() {
    if (ui.screen === 0) return;
    const today = D.todayKey(); const tomorrow = D.toDateKey(D.addDays(new Date(), 1));
    const once = (key, msg) => { if (state.notified[key]) return; state.notified[key] = 1; save(); notify(msg); };
    const n = state.notif;
    if (n.exams) eventsOn(tomorrow).filter((e) => e.type === 'מבחן').forEach((e) => once(`exam_${e.id}_${today}`, `מחר ${e.title} ב-${e.time}. בהצלחה! 🍀`));
    const now = new Date(); const mins = now.getHours() * 60 + now.getMinutes();
    eventsOn(today).filter((e) => e.reminder).forEach((e) => {
      const [h, mm] = e.time.split(':').map(Number); const diff = h * 60 + mm - mins;
      if (diff > 0 && diff <= 30) once(`ev_${e.id}_${today}`, `בעוד ${diff} דקות: ${e.title}${e.room ? ' • ' + e.room : ''}`);
    });
    if (n.homework) {
      const due = state.tasks.filter((t) => !t.done && t.dueDate === tomorrow).length;
      if (due && now.getHours() >= 16) once(`hw_${today}`, `יש לך ${due} משימות להגשה מחר 📚`);
    }
    if (n.dailyMood && now.getHours() >= 19 && !state.moodLog[today]) once(`mood_${today}`, `איך עבר היום? ${g('ספרי', 'ספר')} ליומן 💜`);
    // keep the notified map small
    Object.keys(state.notified).forEach((k) => { if (!k.endsWith(today)) delete state.notified[k]; });
  }

  // ----- action table -----
  const A = {
    enter: () => go(1),
    go: (el) => go(Number(el.dataset.s)),
    toastAction: () => { const f = toastAction; $('#toast-root').innerHTML = ''; toastAction = null; if (f) f(); },
    overlay: (el, ev) => { if (ev.target === el) closeModal(); },
    closeModal,
    openProfile: () => openModal({ type: 'profile' }),
    openQuickAdd: () => openModal({ type: 'quickAdd', tab: 'task', task: { urgent: true, subject: 'מתמטיקה', dueDate: D.todayKey() } }),
    quickTab: (el) => { ui.modal.tab = el.dataset.v; renderModal(); },
    toggleTask: (el) => toggleTask(el.dataset.id),
    newTask: () => openModal({ type: 'task', task: { subject: 'מתמטיקה', dueDate: D.todayKey() } }),
    editTask: async (el) => {
      const t = state.tasks.find((x) => x.id === el.dataset.id); if (!t) return;
      const photoUrl = t.photoId ? await S.mediaUrl(t.photoId) : null;
      openModal({ type: 'task', task: { ...t }, photoUrl, photoBlob: undefined });
    },
    deleteTask: (el) => deleteWithUndo('tasks', el.dataset.id, 'המשימה נמחקה', 'photoId'),
    clearDone: () => {
      const done = state.tasks.filter((t) => t.done);
      state.tasks = state.tasks.filter((t) => !t.done); save(); render();
      toast(`${done.length} משימות הוסרו`, 'בטל', () => { state.tasks = state.tasks.concat(done); save(); render(); });
    },
    taskFilter: (el) => { ui.taskFilter = el.dataset.v; render(); },
    openBook: (el) => openModal({ type: 'book', id: el.dataset.id }),
    removeTaskPhoto: () => { ui.modal.photoUrl = null; ui.modal.photoBlob = null; ui.modal.removePhoto = true; renderModal(); },
    askAboutTask: (el) => {
      const t = state.tasks.find((x) => x.id === el.dataset.id); closeModal(); go(4);
      ui.chatDraft = t ? `עזרה במשימה: ${t.title}` : ''; render();
    },
    calView: (el) => { ui.calView = el.dataset.v; render(); },
    calNav: (el) => {
      const d = Number(el.dataset.d); const s = ui.selDate;
      if (ui.calView === 'daily') ui.selDate = D.addDays(s, d);
      else if (ui.calView === 'weekly') ui.selDate = D.addDays(s, 7 * d);
      else { const n = new Date(s.getFullYear(), s.getMonth() + d, 1); ui.selDate = n; }
      render();
    },
    calToday: () => { ui.selDate = new Date(); render(); },
    pickDate: (el) => { ui.selDate = D.fromKey(el.dataset.k); render(); },
    calFilter: (el) => { ui.calFilter = el.dataset.v; render(); },
    newEvent: () => openModal({ type: 'event', event: { date: D.toDateKey(ui.selDate), type: 'מבחן', reminder: true } }),
    openEvent: (el) => openModal({ type: 'eventDetail', id: el.dataset.id, date: el.dataset.date }),
    editEvent: (el) => { const e = state.events.find((x) => x.id === el.dataset.id); if (e) openModal({ type: 'event', event: { ...e } }); },
    deleteEvent: (el) => deleteWithUndo('events', el.dataset.id, 'האירוע נמחק מהיומן'),
    studyFor: (el) => {
      const e = state.events.find((x) => x.id === el.dataset.id); closeModal(); go(4);
      if (e) sendChat(`✨ סיכום למבחן ${e.title}`);
    },
    shortcut: (el) => sendChat(el.dataset.v),
    newChat: () => {
      state.chat.forEach((m) => m.imageId && S.deleteMedia(m.imageId));
      state.chat = [welcomeMessage()]; D.AI.reset(); save(); render(); toast('שיחה חדשה התחילה 🤖');
    },
    removeAttach: () => { if (ui.attached) URL.revokeObjectURL(ui.attached.url); ui.attached = null; render(); },
    setMood: (el) => {
      state.moodLog[D.todayKey()] = el.dataset.id; save(); render();
      const m = moodById(el.dataset.id);
      toast(m.id === 'stress' ? 'זה בסדר להרגיש לחץ. נשימה עמוקה 🌬️ — ' + g('את לא לבד', 'אתה לא לבד') : `מצב הרוח עודכן ${m.emoji}`);
    },
    toggleRec,
    dropClip: () => { if (ui.clip) URL.revokeObjectURL(ui.clip.url); ui.clip = null; render(); },
    playClip: () => ui.clip && playUrl(ui.clip.url, 'clip'),
    playAudio: async (el) => {
      const j = state.journal.find((x) => x.id === el.dataset.id); if (!j) return;
      const url = await S.mediaUrl(j.audioId);
      if (!url) { toast('ההקלטה לא נמצאה במכשיר'); return; }
      playUrl(url, j.id);
    },
    saveJournal,
    deleteJournal: (el) => deleteWithUndo('journal', el.dataset.id, 'הזיכרון נמחק', 'audioId'),
    openFocus: () => openModal({ type: 'focus' }),
    focusMode: (el) => { const f = ui.focus; f.mode = Number(el.dataset.v); f.left = f.mode * 60; renderModal(); },
    focusToggle: () => {
      const f = ui.focus;
      if (f.running) { clearInterval(f.timer); f.running = false; f.left = Math.max(0, Math.round((f.endsAt - Date.now()) / 1000)); }
      else { f.endsAt = Date.now() + f.left * 1000; f.running = true; f.timer = setInterval(focusTick, 500); }
      renderModal(); if (ui.screen === 1) render();
    },
    focusReset: () => { const f = ui.focus; clearInterval(f.timer); f.running = false; f.left = f.mode * 60; renderModal(); },
    exportData: async () => {
      const data = await S.exportBackup(state);
      const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `dayz-backup-${D.todayKey()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast('קובץ הגיבוי נשמר 💾');
    },
    restoreSamples: () => openModal({ type: 'confirm', title: 'לשחזר דוגמאות?', text: 'המשימות, האירועים והיומן יוחלפו בנתוני הדוגמה. כדאי לגבות קודם אם יש לך נתונים חשובים.', yes: 'כן, לשחזר', run: () => {
      const seed = D.buildSeed(); Object.assign(state, seed); save(); closeModal(); go(1); toast('הדוגמאות שוחזרו ✨');
    } }),
    wipe: () => openModal({ type: 'confirm', title: 'להתחיל מדף חלק?', text: 'כל המשימות, האירועים, היומן וההקלטות יימחקו מהמכשיר' + (C.user ? ' ומהענן' : '') + '. <b>אי אפשר לבטל את זה</b> (אלא אם שמרת גיבוי).', yes: 'מחיקת הכל', run: () => {
      state.tasks = []; state.events = []; state.journal = []; state.moodLog = {}; state.chat = [welcomeMessage()];
      S.clearMedia(); save(); closeModal(); go(1); toast('התחלנו מדף חלק 🌱');
    } }),
    confirmYes: () => ui.modal && ui.modal.run && ui.modal.run(),
    toSplash: () => { closeModal(); sessionStorage.removeItem('dayz_entered'); go(0); },
    googleLogin: async () => {
      if (!navigator.onLine) { toast("צריך חיבור לאינטרנט כדי להתחבר"); return; }
      localStorage.removeItem("dayz_local_mode");
      try { await C.signInWithGoogle(); } catch (e) { toast("ההתחברות לא הצליחה, נסו שוב"); }
    },
    localMode: () => { localStorage.setItem("dayz_local_mode", "1"); go(1); },
    syncNow: async () => { await C.sync(); renderModal(); toast(C.status.state === "ok" ? "הכל מסונכרן ☁️" : syncLabel()); },
    signOut: () => openModal({ type: "confirm", title: "להתנתק?", text: "המידע שלך שמור בענן ויחזור " + g("כשתתחברי", "כשתתחבר") + " שוב. מהמכשיר הזה הוא יימחק, כדי שאף אחד אחר לא יראה אותו.", yes: "התנתקות", run: async () => {
      if (C.pendingCount() && !navigator.onLine) { toast("יש שינויים שעוד לא סונכרנו — התחברו לאינטרנט לפני ההתנתקות"); closeModal(); return; }
      await C.signOut();
      Object.keys(localStorage).filter((k) => k.startsWith("dayz_")).forEach((k) => localStorage.removeItem(k));
      sessionStorage.clear();
      await S.clearMedia();
      location.reload();
    } }),
  };

  // ----- forms -----
  const FORMS = {
    chat: (form) => sendChat(form.msg.value),
    task: async (form) => {
      const fd = new FormData(form);
      const title = String(fd.get('title') || '').trim();
      if (!title) return;
      const m = ui.modal;
      const base = m.type === 'task' && m.task.id ? state.tasks.find((t) => t.id === m.task.id) : null;
      const t = base || { id: uid('t'), done: false, photoId: null };
      Object.assign(t, { title, subject: fd.get('subject') || 'כללי', dueDate: fd.get('dueDate') || D.todayKey(), urgent: form.urgent.checked, bookPageLabel: String(fd.get('bookPageLabel') || '').trim() });
      if (m.photoBlob) {
        const pid = 'photo_' + t.id + '_' + Date.now();
        try { await S.putMedia(pid, m.photoBlob); if (t.photoId) { S.deleteMedia(t.photoId); S.forgetUrl(t.photoId); } t.photoId = pid; }
        catch (e) { toast('לא הצלחתי לשמור את הצילום'); }
      } else if (m.removePhoto && t.photoId) { S.deleteMedia(t.photoId); S.forgetUrl(t.photoId); t.photoId = null; }
      if (!base) state.tasks.unshift(t);
      save(); closeModal(); render();
      toast(base ? 'המשימה עודכנה ✏️' : 'משימה חדשה נוספה! ✅');
    },
    event: (form) => {
      const fd = new FormData(form);
      const title = String(fd.get('title') || '').trim();
      if (!title) return;
      const m = ui.modal;
      const base = m.type === 'event' && m.event.id ? state.events.find((e) => e.id === m.event.id) : null;
      const e = base || { id: uid('e') };
      Object.assign(e, {
        title, type: fd.get('type') || 'שיעור', date: fd.get('date'), time: fd.get('time') || '09:00',
        room: String(fd.get('room') || (base ? base.room : '') || '').trim(),
        reminder: form.reminder.checked, repeat: form.repeat ? (form.repeat.checked ? 'weekly' : 'none') : (base ? base.repeat : 'none'),
      });
      if (!base) state.events.push(e);
      ui.selDate = D.fromKey(e.date);
      save(); closeModal(); render();
      toast(base ? 'האירוע עודכן ✏️' : 'האירוע נוסף ללו״ז! 📅');
    },
    profile: () => {},
  };

  // ----- change handlers (files, switches, radios) -----
  const CHANGE = {
    chatImage: async (el) => {
      const file = el.files && el.files[0]; if (!file) return;
      try { const blob = await S.compressImage(file, 1200, 0.8); if (ui.attached) URL.revokeObjectURL(ui.attached.url); ui.attached = { blob, url: URL.createObjectURL(blob) }; render(); }
      catch (e) { toast('לא הצלחתי לפתוח את התמונה'); }
    },
    taskPhoto: async (el) => {
      const file = el.files && el.files[0]; if (!file) return;
      try {
        const blob = await S.compressImage(file);
        const m = ui.modal; const form = $('#modal-root form');
        // keep what was already typed
        if (form && m.task) { const fd = new FormData(form); Object.assign(m.task, { title: fd.get('title'), subject: fd.get('subject'), dueDate: fd.get('dueDate'), urgent: form.urgent.checked, bookPageLabel: fd.get('bookPageLabel') }); }
        if (m.photoUrlTemp) URL.revokeObjectURL(m.photoUrlTemp);
        m.photoBlob = blob; m.photoUrlTemp = URL.createObjectURL(blob); m.photoUrl = m.photoUrlTemp; m.removePhoto = false;
        renderModal();
      } catch (e) { toast('לא הצלחתי לפתוח את התמונה'); }
    },
    gender: (el) => { state.profile.gender = el.value; save(); render(); },
    n_exams: (el) => setNotif('exams', el.checked),
    n_homework: (el) => setNotif('homework', el.checked),
    n_dailyMood: (el) => setNotif('dailyMood', el.checked),
    importData: async (el) => {
      const file = el.files && el.files[0]; if (!file) return;
      try {
        const obj = JSON.parse(await file.text());
        const restored = await S.importBackup(obj);
        Object.assign(state, restored); save(); closeModal(); go(1); toast('הגיבוי שוחזר בהצלחה ✨');
      } catch (e) { toast('הקובץ הזה לא נראה כמו גיבוי של Dayz'); }
    },
  };

  async function setNotif(key, on) {
    state.notif[key] = on; save();
    if (on && 'Notification' in window && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch (e) { /* ignore */ }
    }
    toast(on ? 'ההתראה הופעלה 🔔' : 'ההתראה כובתה');
  }

  // ---------- event delegation ----------
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-a]');
    if (!el) return;
    const fn = A[el.dataset.a];
    if (!fn) return;
    if (el.dataset.a === 'overlay') { fn(el, ev); return; }
    ev.preventDefault();
    fn(el, ev);
  });
  document.addEventListener('submit', (ev) => {
    const form = ev.target.closest('[data-form]');
    if (!form) return;
    ev.preventDefault();
    FORMS[form.dataset.form] && FORMS[form.dataset.form](form);
  });
  document.addEventListener('input', (ev) => {
    const el = ev.target; const key = el.dataset && el.dataset.in;
    if (!key) return;
    if (key.startsWith('profile.')) {
      state.profile[key.slice(8)] = el.value; save();
    } else ui[key] = el.value;
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target; const key = el.dataset && el.dataset.change;
    if (key && CHANGE[key]) CHANGE[key](el);
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && ui.modal) closeModal(); });
  // re-render the screen behind the profile sheet once it closes, so name changes show up
  const origClose = closeModal;

  // ---------- clock, reminders, day change ----------
  const tickClock = () => { const el = $('#sb-time'); if (el) el.textContent = D.nowHHMM(); };
  let renderedDay = D.todayKey();
  setInterval(() => {
    tickClock();
    if (D.todayKey() !== renderedDay) { renderedDay = D.todayKey(); ui.selDate = new Date(); if (!ui.modal) render(); }
  }, 15000);
  setInterval(checkReminders, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkReminders(); if (D.todayKey() !== renderedDay) { renderedDay = D.todayKey(); render(); } } });

  // profile edits should refresh names on the screen when the sheet closes
  A.closeModal = () => { const wasProfile = ui.modal && ui.modal.type === 'profile'; origClose(); if (wasProfile) render(); };
  A.overlay = (el, ev) => { if (ev.target === el) A.closeModal(); };

  // ---------- boot ----------
  window.addEventListener("dayz:savefail", () => toast("האחסון במכשיר מלא — כדאי לשמור גיבוי ולמחוק הקלטות ישנות"));
  C.onStatus(() => { const el = document.getElementById("sync-label"); if (el) el.textContent = "☁️ " + syncLabel(); });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  async function boot() {
    tickClock();
    if (C.enabled) {
      await C.init().catch((e) => console.warn("Dayz: cloud init failed", e));
      if (C.user) {
        localStorage.removeItem("dayz_local_mode");
        if (ui.screen === 0) ui.screen = 1;
        sessionStorage.setItem("dayz_entered", "1");
        render();
        await C.start(state, {
          localWasUsed: localStorage.getItem("dayz_local_used") === "1",
          onRemoteChange: () => { if (state.chat == null) state.chat = [welcomeMessage()]; if (!ui.modal) render(); },
        });
        localStorage.removeItem("dayz_local_used");
      } else if (needsLogin()) { ui.screen = 0; }
    }
    render();
    setTimeout(checkReminders, 2500);
  }
  boot();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ });
  }
})();
