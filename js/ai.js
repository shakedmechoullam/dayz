/* Dayz — local study assistant.
   Runs entirely on the device: nothing a student types leaves the browser.
   Later, `Dayz.AI.reply` can call a real backend (Claude API through a server
   function) and fall back to this engine when offline. */
(function () {
  'use strict';
  const D = window.Dayz;

  // ---------- number formatting ----------
  const fmt = (n) => {
    if (!isFinite(n)) return String(n);
    const r = Math.round(n * 10000) / 10000;
    return String(Object.is(r, -0) ? 0 : r);
  };
  const code = (s) => '`' + s + '`';

  // ---------- polynomial parser (degree ≤ 2, no eval) ----------
  // A polynomial is [c0, c1, c2] meaning c0 + c1·x + c2·x².
  const P = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    neg: (a) => [-a[0], -a[1], -a[2]],
    deg: (a) => (Math.abs(a[2]) > 1e-12 ? 2 : Math.abs(a[1]) > 1e-12 ? 1 : 0),
    mul(a, b) {
      const r = [0, 0, 0, 0, 0];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i + j] += a[i] * b[j];
      if (Math.abs(r[3]) > 1e-12 || Math.abs(r[4]) > 1e-12) throw new Error('deg');
      return [r[0], r[1], r[2]];
    },
  };

  function tokenize(src) {
    const out = [];
    let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) {
        let j = i;
        while (j < src.length && /[0-9.]/.test(src[j])) j++;
        const num = parseFloat(src.slice(i, j));
        if (isNaN(num)) throw new Error('num');
        out.push({ t: 'n', v: num });
        i = j; continue;
      }
      if (c === 'x') { out.push({ t: 'x' }); i++; continue; }
      if ('+-*/^()'.includes(c)) { out.push({ t: c }); i++; continue; }
      throw new Error('char ' + c);
    }
    // implicit multiplication: 2x, 3(x+1), x(x-2), (x+1)(x-1), )2
    const res = [];
    out.forEach((tok, idx) => {
      const prev = res[res.length - 1];
      if (prev && (prev.t === 'n' || prev.t === 'x' || prev.t === ')') &&
          (tok.t === 'x' || tok.t === '(' || (tok.t === 'n' && prev.t !== 'n'))) {
        res.push({ t: '*' });
      }
      res.push(tok);
    });
    return res;
  }

  function parsePoly(src) {
    const toks = tokenize(src);
    let pos = 0;
    const peek = () => toks[pos];
    const eat = (t) => { if (peek() && peek().t === t) { pos++; return true; } return false; };
    function expr() {
      let v = term();
      for (;;) {
        if (eat('+')) v = P.add(v, term());
        else if (eat('-')) v = P.add(v, P.neg(term()));
        else return v;
      }
    }
    function term() {
      let v = unary();
      for (;;) {
        if (eat('*')) v = P.mul(v, unary());
        else if (eat('/')) {
          const d = unary();
          if (P.deg(d) !== 0) throw new Error('div-x');
          if (Math.abs(d[0]) < 1e-12) throw new Error('div0');
          v = v.map((c) => c / d[0]);
        } else return v;
      }
    }
    function unary() {
      if (eat('-')) return P.neg(unary());
      if (eat('+')) return unary();
      return power();
    }
    function power() {
      const base = primary();
      if (eat('^')) {
        const e = unary();
        if (P.deg(e) !== 0) throw new Error('exp');
        const n = e[0];
        if (P.deg(base) === 0) return [Math.pow(base[0], n), 0, 0];
        if (!Number.isInteger(n) || n < 0) throw new Error('exp');
        let r = [1, 0, 0];
        for (let k = 0; k < n; k++) r = P.mul(r, base);
        return r;
      }
      return base;
    }
    function primary() {
      const t = peek();
      if (!t) throw new Error('end');
      if (t.t === 'n') { pos++; return [t.v, 0, 0]; }
      if (t.t === 'x') { pos++; return [0, 1, 0]; }
      if (eat('(')) { const v = expr(); if (!eat(')')) throw new Error('paren'); return v; }
      throw new Error('unexpected');
    }
    const v = expr();
    if (pos !== toks.length) throw new Error('trailing');
    return v;
  }

  const polyStr = (p) => {
    const parts = [];
    const term = (c, s) => {
      if (Math.abs(c) < 1e-12) return;
      const sign = c < 0 ? '-' : '+';
      const abs = Math.abs(c);
      const coef = s && abs === 1 ? '' : fmt(abs);
      parts.push({ sign, body: coef + s });
    };
    term(p[2], 'x²'); term(p[1], 'x'); term(p[0], '');
    if (!parts.length) return '0';
    return parts.map((t, i) => (i === 0 ? (t.sign === '-' ? '-' : '') + t.body : ` ${t.sign} ${t.body}`)).join('');
  };

  function normalizeMath(text) {
    return text
      .replace(/[×·∙]/g, '*').replace(/÷/g, '/').replace(/[−–—]/g, '-')
      .replace(/²/g, '^2').replace(/³/g, '^3')
      .replace(/[Xx×]/g, 'x')
      .replace(/x(2)(?![0-9.])/g, 'x^2'); // "x2" typed for x²
  }

  function extractMath(text) {
    const norm = normalizeMath(text);
    const candidates = norm.match(/[0-9xy+\-*/^().=\s]+/g) || [];
    let best = '';
    candidates.forEach((c) => {
      const s = c.trim();
      if (!/[0-9]/.test(s) && !/x/.test(s)) return;
      if (!/[+\-*/^=x]/.test(s)) return;
      if (s.length > best.length) best = s;
    });
    return best;
  }

  function solveMath(text) {
    const lower = text.toLowerCase();

    // percentages: "15% מ-200", "כמה זה 20 אחוז מ 80"
    let m = text.match(/(\d+(?:\.\d+)?)\s*(?:%|אחוז(?:ים)?)\s*(?:מתוך|מ|of)?\s*-?\s*(\d+(?:\.\d+)?)/);
    if (m) {
      const p = parseFloat(m[1]); const n = parseFloat(m[2]);
      return `**${code(`${fmt(p)}% × ${fmt(n)} = ${fmt((p / 100) * n)}`)}** 🎯\n\nאיך מחשבים:\n• מחלקים את האחוז ב-100: ${code(`${fmt(p)} / 100 = ${fmt(p / 100)}`)}\n• כופלים במספר: ${code(`${fmt(p / 100)} × ${fmt(n)} = ${fmt((p / 100) * n)}`)}`;
    }
    m = text.match(/(\d+(?:\.\d+)?)\s*(?:מתוך|out of)\s*(\d+(?:\.\d+)?)/);
    if (m && /אחוז|%|percent/.test(lower)) {
      const a = parseFloat(m[1]); const b = parseFloat(m[2]);
      if (b === 0) return 'אי אפשר לחלק באפס 🙃';
      return `**${fmt(a)} מתוך ${fmt(b)} = ${code(fmt((a / b) * 100) + "%")}** 🎯\n\nהנוסחה: ${code('(חלק / שלם) × 100')}\n${code(`(${fmt(a)} / ${fmt(b)}) × 100 = ${fmt((a / b) * 100)}%`)}`;
    }

    // Pythagoras
    if (/פיתגורס|פיתגורס|ניצב|יתר|pythag/.test(lower)) {
      const nums = (text.match(/\d+(?:\.\d+)?/g) || []).map(Number);
      if (nums.length >= 2) {
        const [a, b] = nums;
        if (/יתר/.test(text) && /ניצב/.test(text) && !/ניצבים/.test(text)) {
          const h = Math.max(a, b); const l = Math.min(a, b);
          const r = Math.sqrt(h * h - l * l);
          return `**הניצב השני: ${code("b ≈ " + fmt(r))}** 📐\n\nמשפט פיתגורס: ${code('a² + b² = c²')} (c הוא היתר)\n• ${code(`b² = ${fmt(h)}² - ${fmt(l)}² = ${fmt(h * h)} - ${fmt(l * l)} = ${fmt(h * h - l * l)}`)}\n• ${code(`b = √${fmt(h * h - l * l)} ≈ ${fmt(r)}`)}`;
        }
        const c = Math.sqrt(a * a + b * b);
        return `**היתר: ${code("c ≈ " + fmt(c))}** 📐\n\nמשפט פיתגורס: ${code('a² + b² = c²')}\n• ${code(`c² = ${fmt(a)}² + ${fmt(b)}² = ${fmt(a * a)} + ${fmt(b * b)} = ${fmt(a * a + b * b)}`)}\n• ${code(`c = √${fmt(a * a + b * b)} ≈ ${fmt(c)}`)}`;
      }
      return 'בשביל פיתגורס אני צריך שני אורכים 📐 למשל: "פיתגורס ניצב 3 ניצב 4" או "יתר 10 וניצב 6".';
    }

    const expr = extractMath(text);
    if (!expr) return null;

    try {
      // linear / quadratic function: y = 2x + 3
      const fn = expr.match(/^y\s*=\s*(.+)$/);
      if (fn) {
        const p = parsePoly(fn[1]);
        const d = P.deg(p);
        if (d === 1) {
          const [b, mm] = p;
          const root = -b / mm;
          return `**ניתוח הפונקציה ${code('y = ' + polyStr(p))}** 📈\n\n• שיפוע: ${code('m = ' + fmt(mm))} → הפונקציה ${mm > 0 ? '**עולה** ↗' : '**יורדת** ↘'}\n• חיתוך עם ציר y: ${code(`(0, ${fmt(b)})`)}\n• חיתוך עם ציר x: ${code(`(${fmt(root)}, 0)`)}\n\nטיפ: השיפוע אומר בכמה y משתנה כש-x גדל ב-1.`;
        }
        if (d === 2) {
          const [c, b, a] = p;
          const xv = -b / (2 * a); const yv = a * xv * xv + b * xv + c;
          return `**ניתוח הפרבולה ${code('y = ' + polyStr(p))}** 📈\n\n• ${a > 0 ? 'a חיובי → הפרבולה "מחייכת" ∪ ויש לה מינימום' : 'a שלילי → הפרבולה "עצובה" ∩ ויש לה מקסימום'}\n• קודקוד: ${code(`x = -b / 2a = ${fmt(xv)}`)} → ${code(`(${fmt(xv)}, ${fmt(yv)})`)}\n• חיתוך עם ציר y: ${code(`(0, ${fmt(c)})`)}`;
        }
        return `זו פונקציה קבועה: ${code('y = ' + fmt(p[0]))} — קו ישר מקביל לציר x.`;
      }

      const sides = expr.split('=');
      if (sides.length > 2) return null;
      if (sides.length === 1) {
        if (/x/.test(expr)) return null;
        const v = parsePoly(expr)[0];
        return `**${code(expr.replace(/\*/g, "×") + " = " + fmt(v))}** ✅\n\nזכרו את סדר פעולות החשבון: סוגריים → חזקות → כפל וחילוק → חיבור וחיסור.`;
      }

      const L = parsePoly(sides[0]); const R = parsePoly(sides[1]);
      const p = P.add(L, P.neg(R));
      const d = P.deg(p);
      const shown = expr.replace(/\*/g, '·').replace(/\^2/g, '²');

      if (d === 0) {
        return Math.abs(p[0]) < 1e-12
          ? `במשוואה ${code(shown)} שני האגפים תמיד שווים — **כל x הוא פתרון** ♾️`
          : `במשוואה ${code(shown)} מגיעים לסתירה (${code(fmt(p[0]) + ' = 0')}) — **אין פתרון** 🚫`;
      }
      if (d === 1) {
        const [b, a] = p;
        const x = -b / a;
        return `**${code("x = " + fmt(x))}** ✅\n\nשלבי הפתרון של ${code(shown)}:\n1. מעבירים הכל לאגף אחד ומכנסים איברים דומים: ${code(polyStr(p) + ' = 0')}\n2. מבודדים את x: ${code(`${fmt(a)}x = ${fmt(-b)}`)}\n3. מחלקים ב-${fmt(a)}: ${code(`x = ${fmt(-b)} / ${fmt(a)} = ${fmt(x)}`)}\n\nבדיקה: מציבים ${code('x = ' + fmt(x))} במשוואה המקורית ומוודאים ששני האגפים שווים 👌`;
      }
      // quadratic
      const [c, b, a] = p;
      const disc = b * b - 4 * a * c;
      const head = `שלבי הפתרון של ${code(shown)}:\n1. מסדרים לצורה ${code('ax² + bx + c = 0')}: ${code(polyStr(p) + ' = 0')}\n2. מזהים מקדמים: ${code(`a = ${fmt(a)}, b = ${fmt(b)}, c = ${fmt(c)}`)}\n3. מחשבים דיסקרימיננטה: ${code(`Δ = b² - 4ac = ${fmt(disc)}`)}`;
      if (disc < -1e-12) return `**אין פתרון ממשי** 🚫\n\n${head}\n4. Δ שלילי, ולכן אין שורש ממשי — הפרבולה לא חותכת את ציר x.`;
      if (Math.abs(disc) < 1e-12) return `**${code("x = " + fmt(-b / (2 * a)))}** ✅ (פתרון אחד)\n\n${head}\n4. Δ = 0 ולכן יש פתרון יחיד: ${code(`x = -b / 2a = ${fmt(-b / (2 * a))}`)}`;
      const s = Math.sqrt(disc);
      const x1 = (-b + s) / (2 * a); const x2 = (-b - s) / (2 * a);
      return `**${code(`x₁ = ${fmt(x1)}, x₂ = ${fmt(x2)}`)}** ✅\n\n${head}\n4. נוסחת השורשים: ${code('x = (-b ± √Δ) / 2a')}\n5. ${code(`x = (${fmt(-b)} ± ${fmt(s)}) / ${fmt(2 * a)}`)}`;
    } catch (e) {
      if (e.message === 'deg') return 'וואו, זו משוואה ממעלה גבוהה מ-2 🤯 כרגע אני פותר עד משוואות ריבועיות. העוזר המלא (עם AI אמיתי) יגיע בגרסה הבאה!';
      if (e.message === 'div0') return 'אי אפשר לחלק באפס 🙃';
      return null;
    }
  }

  // ---------- English helper ----------
  const DICT = {
    achieve: 'להשיג', although: 'למרות ש', ancient: 'עתיק', argue: 'להתווכח / לטעון', avoid: 'להימנע', borrow: 'לשאול (חפץ)', choose: 'לבחור',
    compare: 'להשוות', decide: 'להחליט', describe: 'לתאר', different: 'שונה', environment: 'סביבה', experience: 'ניסיון / חוויה', explain: 'להסביר',
    however: 'אולם, עם זאת', improve: 'לשפר', include: 'לכלול', knowledge: 'ידע', neighbour: 'שכן', opinion: 'דעה', perhaps: 'אולי',
    prefer: 'להעדיף', protect: 'להגן', reason: 'סיבה', several: 'כמה, מספר', society: 'חברה (ציבור)', suggest: 'להציע', therefore: 'לכן',
    through: 'דרך', weather: 'מזג אוויר', whether: 'האם (בין אם)', worried: 'מודאג', journey: 'מסע', healthy: 'בריא', success: 'הצלחה',
  };

  function englishHelp(text) {
    const lower = text.toLowerCase();
    if (/present simple|הווה פשוט/.test(lower)) {
      return '**Present Simple — הווה פשוט** 🇬🇧\n\nמשתמשים בו לדברים שקורים **באופן קבוע**, הרגלים ועובדות.\n• I/You/We/They + פועל: ' + code('I play football') + '\n• He/She/It + פועל + s: ' + code('She plays football') + '\n• שלילה: ' + code("I don't play / She doesn't play") + '\n• שאלה: ' + code('Do you play? / Does she play?') + '\n\nמילות זיהוי: every day, usually, always, never, often.';
    }
    if (/past simple|עבר פשוט/.test(lower)) {
      return '**Past Simple — עבר פשוט** 🇬🇧\n\nמשתמשים בו לפעולה **שהסתיימה בעבר**.\n• פועל רגיל + ed: ' + code('I played') + '\n• פעלים חריגים: ' + code('go → went, see → saw, eat → ate') + '\n• שלילה: ' + code("I didn't play") + ' (הפועל חוזר לצורת הבסיס!)\n• שאלה: ' + code('Did you play?') + '\n\nמילות זיהוי: yesterday, last week, ago, in 2020.';
    }
    const words = lower.match(/[a-z]+/g) || [];
    const asked = /מה זה|מה פירוש|תרגם|תרגום|באנגלית|mean|translate/.test(lower) || (words.length === 1 && lower.trim() === words[0]);
    if (!asked) return null;
    const found = words.filter((w) => DICT[w]);
    if (found.length) {
      return found.map((w) => `**${w}** = ${DICT[w]}`).join('\n') + '\n\nטיפ: כתבו משפט קצר משלכם עם המילה — ככה היא נכנסת לזיכרון 🧠';
    }
    if (words.length) return `את המילה ${code(words[0])} עוד אין לי במילון המקומי 📖 נסו מילון כמו מורפיקס, ובגרסה עם AI אמיתי אוכל לתרגם הכל.`;
    return null;
  }

  // ---------- Grade-8 knowledge base (10 topics) ----------
  const TOPICS = [
    {
      id: 'french', subject: 'היסטוריה', title: 'המהפכה הצרפתית', keys: ['צרפתית', 'בסטיליה', 'לואי', 'רובספייר', 'נפוליאון'],
      summary: '**המהפכה הצרפתית (1789)** 🇫🇷\n\n**הגורמים:**\n• משבר כלכלי וחובות כבדים של המלוכה.\n• אי-שוויון בין שלושת המעמדות — האצולה והכמורה כמעט לא שילמו מסים.\n• רעיונות הנאורות (חירות, שוויון, זכויות האדם).\n\n**אירועים מרכזיים:**\n• כינוס אסיפת המעמדות והקמת האספה הלאומית.\n• נפילת הבסטיליה — **14 ביולי 1789**.\n• הצהרת זכויות האדם והאזרח.\n• הוצאת לואי ה-16 להורג (1793) ושלטון הטרור של רובספייר.\n• עליית נפוליאון לשלטון (1799).',
      simple: 'תחשבו על כיתה שבה רק מעט תלמידים מחליטים הכל ולא עושים תורנויות, וכל השאר עובדים קשה 😤 בסוף נמאס לרוב — והם דורשים שוויון. זה בדיוק מה שקרה בצרפת: העם התקומם נגד המלך והמעמדות המיוחסים.',
      quiz: { q: 'באיזה תאריך נפלה הבסטיליה?', answers: ['14', '1789'], explain: 'הבסטיליה נפלה ב-14 ביולי 1789, ומאז זה היום הלאומי של צרפת.' },
    },
    {
      id: 'industrial', subject: 'היסטוריה', title: 'המהפכה התעשייתית', keys: ['תעשייתית', 'קיטור', 'ואט', 'פרולטריון', 'בורגנות', 'עיור'],
      summary: '**המהפכה התעשייתית** 🏭\n\n**איפה ומתי:** בבריטניה, מאמצע המאה ה-18.\n\n**למה דווקא שם:**\n• הרבה פחם וברזל.\n• מהפכה חקלאית ששחררה ידיים עובדות לעיר.\n• המצאות כמו **מנוע הקיטור** של ג׳יימס ואט.\n\n**השפעות:**\n• עיור — אנשים עברו מהכפר לערים.\n• מעמדות חדשים: **בורגנות** (בעלי ההון) ו**פרולטריון** (הפועלים).\n• תנאי עבודה קשים ועבודת ילדים → הקמת איגודים מקצועיים.\n• רכבות ואוניות קיטור שינו את התחבורה.',
      simple: 'לפני המהפכה כמעט הכל נעשה ביד בבית 🧵 אחריה — מכונות בבתי חרושת עשו את העבודה מהר פי כמה. זה כמו לעבור מלכתוב עבודה בכתב יד להקליד במחשב: הכל מהיר יותר, אבל גם החיים השתנו לגמרי.',
      quiz: { q: 'באיזו מדינה החלה המהפכה התעשייתית?', answers: ['בריטניה', 'אנגליה'], explain: 'המהפכה התעשייתית החלה בבריטניה, בזכות פחם, ברזל והמצאות כמו מנוע הקיטור.' },
    },
    {
      id: 'herzl', subject: 'היסטוריה', title: 'הרצל והציונות', keys: ['הרצל', 'ציונות', 'ציוני', 'דרייפוס', 'בזל', 'מדינת היהודים'],
      summary: '**הרצל והציונות** ✡️\n\n• **בנימין זאב הרצל** — עיתונאי מווינה, "חוזה המדינה".\n• **פרשת דרייפוס (1894)** שכנעה אותו שהאנטישמיות לא תיעלם גם בארצות נאורות.\n• **"מדינת היהודים" (1896)** — החוברת שבה הציע פתרון מדיני.\n• **הקונגרס הציוני הראשון — בזל, 1897**: הוקמה ההסתדרות הציונית ונקבעה "תוכנית בזל".\n• **"אלטנוילנד" (1902)**: "אם תרצו, אין זו אגדה".',
      simple: 'הרצל הבין שהיהודים צריכים בית משלהם כדי להיות בטוחים 🏡 במקום רק לחלום, הוא פעל: כתב ספר, כינס אנשים מכל העולם ופגש מנהיגים. הוא הפך רעיון לתנועה.',
      quiz: { q: 'באיזו עיר התכנס הקונגרס הציוני הראשון?', answers: ['בזל', 'באזל'], explain: 'הקונגרס הציוני הראשון התכנס בבזל שבשווייץ ב-1897.' },
    },
    {
      id: 'atom', subject: 'מדעים', title: 'מבנה האטום', keys: ['אטום', 'פרוטון', 'נייטרון', 'ניטרון', 'אלקטרון', 'גרעין'],
      summary: '**מבנה האטום** ⚛️\n\n• במרכז — **גרעין** ובו **פרוטונים** (מטען חיובי +) ו**נייטרונים** (ללא מטען).\n• סביב הגרעין נעים **אלקטרונים** (מטען שלילי −).\n• **מספר אטומי** = מספר הפרוטונים — הוא שקובע איזה יסוד זה.\n• באטום ניטרלי: מספר הפרוטונים = מספר האלקטרונים.',
      simple: 'דמיינו אצטדיון ענק 🏟️ — הגרעין הוא כדור קטן במרכז המגרש, והאלקטרונים מסתובבים רחוק ביציעים. רוב האטום הוא בעצם... ריק!',
      quiz: { q: 'מה המטען החשמלי של נייטרון?', answers: ['ניטרלי', 'אין', 'אפס', '0', 'בלי'], explain: 'לנייטרון אין מטען — הוא ניטרלי. לפרוטון מטען חיובי ולאלקטרון שלילי.' },
    },
    {
      id: 'compound', subject: 'מדעים', title: 'תרכובת מול תערובת', keys: ['תרכובת', 'תערובת', 'יסוד', 'הפרדה', 'סינון', 'זיקוק'],
      summary: '**תרכובת מול תערובת** 🧪\n\n**תרכובת:**\n• יסודות שנקשרו **בקשר כימי** ביחס קבוע (למשל מים — ' + code('H₂O') + ').\n• לחומר החדש תכונות אחרות מהיסודות.\n• מפרידים רק בתהליך כימי.\n\n**תערובת:**\n• חומרים מעורבבים **בלי קשר כימי**, ביחס משתנה (מי מלח, אוויר).\n• כל חומר שומר על תכונותיו.\n• מפרידים בדרכים פיזיקליות: סינון, אידוי, זיקוק.',
      simple: 'סלט פירות 🍓🍌 זו **תערובת** — אפשר להוציא כל פרי בחזרה. עוגה אפויה 🎂 דומה ל**תרכובת** — את הביצה והקמח כבר אי אפשר להפריד.',
      quiz: { q: 'מי מלח — תרכובת או תערובת?', answers: ['תערובת'], explain: 'מי מלח הם תערובת: המלח והמים לא נקשרים כימית, ואפשר להפריד ביניהם באידוי.' },
    },
    {
      id: 'heart', subject: 'מדעים', title: 'מערכת ההובלה והלב', keys: ['לב', 'הובלה', 'עורק', 'וריד', 'נימים', 'דם'],
      summary: '**מערכת ההובלה** ❤️\n\n• **הלב** — משאבה עם 4 חללים: 2 עליות ו-2 חדרים.\n• **עורקים** מובילים דם **מהלב**; **ורידים** מחזירים דם **אל הלב**; ב**נימים** מתבצע חילוף החומרים.\n• **מחזור דם קטן:** לב ← ריאות ← לב (קליטת חמצן).\n• **מחזור דם גדול:** לב ← כל הגוף ← לב.\n• **רכיבי הדם:** תאים אדומים (מובילים חמצן בעזרת המוגלובין), תאים לבנים (חיסון), טסיות (קרישה).',
      simple: 'הגוף הוא עיר 🏙️ והדם הוא משאיות משלוחים: הלב הוא המרכז הלוגיסטי, העורקים הם הכבישים היוצאים, הוורידים הכבישים החוזרים, והנימים הם הסמטאות שבהן מורידים את החבילות (חמצן ומזון).',
      quiz: { q: 'אילו כלי דם מובילים דם מהלב אל הגוף?', answers: ['עורק'], explain: 'העורקים מובילים דם מהלב; הוורידים מחזירים אותו אל הלב.' },
    },
    {
      id: 'digest', subject: 'מדעים', title: 'מערכת העיכול', keys: ['עיכול', 'קיבה', 'מעי', 'ושט', 'אנזים', 'מרה'],
      summary: '**מערכת העיכול** 🍎\n\n1. **פה** — לעיסה, והרוק מתחיל לפרק עמילן.\n2. **ושט** — מוביל את המזון לקיבה.\n3. **קיבה** — חומצה ואנזימים מפרקים חלבונים.\n4. **מעי דק** — עיקר הפירוק וה**ספיגה** לדם (בעזרת מרה מהכבד ואנזימים מהלבלב).\n5. **מעי גס** — ספיגת מים.\n6. פליטת השאריות.',
      simple: 'מערכת העיכול היא פס ייצור הפוך 🏭 — במקום להרכיב, היא מפרקת את האוכל לחלקים קטנטנים שהגוף יכול להכניס לדם ולהשתמש בהם.',
      quiz: { q: 'באיזה איבר נספגים רוב חומרי המזון לדם?', answers: ['מעי דק', 'הדק'], explain: 'רוב הספיגה מתרחשת במעי הדק, שהדפנות שלו מכוסות בסיסים זעירים שמגדילים את שטח הפנים.' },
    },
    {
      id: 'energy', subject: 'מדעים', title: 'אנרגיה', keys: ['אנרגיה', 'קינטית', 'פוטנציאלית', 'שימור', 'ג׳אול', "ג'אול"],
      summary: '**אנרגיה** ⚡\n\n**צורות אנרגיה:** קינטית (תנועה), פוטנציאלית (גובה / קפיץ מתוח), חום, כימית, חשמלית, קרינה.\n\n**חוק שימור האנרגיה:** אנרגיה **לא נוצרת ולא נעלמת** — היא רק עוברת מצורה לצורה.\n\n**דוגמאות למעברים:**\n• סוללה: כימית ← חשמלית.\n• נורה: חשמלית ← אור וחום.\n• כדור נופל: פוטנציאלית ← קינטית.\n\nהיחידה: **ג׳אול (J)**.',
      simple: 'אנרגיה היא כמו כסף בארנק 💰 אפשר להמיר שקלים לדולרים, אבל הסכום הכולל לא נעלם — הוא רק מחליף צורה.',
      quiz: { q: 'מה אומר חוק שימור האנרגיה?', answers: ['לא נוצרת', 'לא נעלמת', 'עוברת', 'הופכת', 'משתנה', 'מצורה לצורה'], explain: 'אנרגיה לא נוצרת יש מאין ולא נעלמת — היא רק עוברת מצורה אחת לאחרת.' },
    },
    {
      id: 'numbers', subject: 'ספרות', title: 'שם המספר (לשון)', keys: ['שם המספר', 'מספר', 'שלושה', 'שלוש', 'זכר', 'נקבה'],
      summary: '**שם המספר** 🔢\n\n• **1–2** מתאימים למין: ילד **אחד**, ילדה **אחת**; **שני** ילדים, **שתי** ילדות.\n• **3–10 — "ההפך":** לזכר **עם ה׳**, לנקבה **בלי ה׳**.\n  • **שלושה** ילדים / **שלוש** ילדות.\n  • **חמישה** ספרים / **חמש** מחברות.\n• **11–19:** אחד עשר ילדים / אחת עשרה ילדות.\n• **סמיכות:** שלושת הילדים, שלוש הילדות.',
      simple: 'טריק לזכור: במספרים 3–10, אם שם העצם "בת" (נקבה) — המספר מוריד את ה-ה׳: **שלוש בנות**. אם הוא "בן" (זכר) — המספר לוקח ה׳: **שלושה בנים** 🙃',
      quiz: { q: 'מה נכון: "שלוש מחברות" או "שלושה מחברות"?', answers: ['שלוש מחברות'], explain: '"מחברת" היא נקבה, ולכן אומרים **שלוש מחברות** (בלי ה׳).' },
    },
    {
      id: 'powers', subject: 'כללי', title: 'הפרדת רשויות', keys: ['רשויות', 'הפרדת', 'מחוקקת', 'מבצעת', 'שופטת', 'כנסת', 'מונטסקייה'],
      summary: '**הפרדת רשויות** ⚖️\n\n• **הרשות המחוקקת** — הכנסת: מחוקקת חוקים ומפקחת על הממשלה.\n• **הרשות המבצעת** — הממשלה: מבצעת את החוקים ומנהלת את המדינה.\n• **הרשות השופטת** — בתי המשפט: שופטים לפי החוק ומפרשים אותו.\n\nהרעיון (מונטסקייה): לחלק את הכוח כדי ש**אף גוף לא ישלוט לבד** — "איזונים ובלמים".',
      simple: 'במשחק כדורגל ⚽ יש מי שקובע את החוקים (התאחדות), מי שמשחק (השחקנים) ומי ששופט (השופט). אם השחקן היה גם השופט — המשחק לא היה הוגן.',
      quiz: { q: 'איזו רשות בישראל מחוקקת את החוקים?', answers: ['כנסת', 'מחוקקת'], explain: 'הכנסת היא הרשות המחוקקת בישראל.' },
    },
  ];

  const findTopic = (text) => {
    const t = text.toLowerCase();
    let best = null; let score = 0;
    TOPICS.forEach((tp) => {
      let s = 0;
      tp.keys.forEach((k) => { if (t.includes(k)) s += k.length; });
      if (t.includes(tp.title)) s += 20;
      if (s > score) { score = s; best = tp; }
    });
    return best;
  };

  // ---------- simple extractive summary ----------
  const STOP = new Set('של את על עם זה זו גם אבל או כי הוא היא הם הן אני אנחנו יש אין לא כן מה מי כל עוד רק כמו אם לפי אחרי לפני בין היה היו הייתה שהוא שהיא אשר כך כדי להיות the a an of to and in is are was were it that for on with as by'.split(' '));
  function summarize(text) {
    const clean = text.replace(/^(סכם|סכמי|תסכם|תסכמי|סיכום)[:\s]*/,'').trim();
    const sentences = clean.split(/(?<=[.!?。])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length > 12);
    if (sentences.length < 2) return null;
    const freq = {};
    const words = (s) => (s.toLowerCase().match(/[\u0590-\u05FFa-z]{2,}/g) || []).map((w) => w.replace(/^[והבכלמש](?=[\u0590-\u05FF]{3,})/, ''));
    sentences.forEach((s) => words(s).forEach((w) => { if (!STOP.has(w)) freq[w] = (freq[w] || 0) + 1; }));
    const scored = sentences.map((s, i) => ({ s, i, score: words(s).reduce((a, w) => a + (freq[w] || 0), 0) / Math.sqrt(words(s).length + 1) }));
    const keep = Math.min(3, Math.max(1, Math.ceil(sentences.length / 3)));
    const top = scored.slice().sort((a, b) => b.score - a.score).slice(0, keep).sort((a, b) => a.i - b.i);
    const keywords = Object.entries(freq).filter(([w]) => w.length > 2).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w]) => w);
    return `**הסיכום שלי** 📝\n\n${top.map((t) => '• ' + t.s).join('\n')}\n\n**מילות מפתח:** ${keywords.join(', ')}\n\nטיפ: נסו להסביר את הנקודות האלה בקול, בלי להסתכל — ככה בודקים שבאמת הבנתם.`;
  }

  // ---------- main reply ----------
  const memory = { lastTopic: null, pendingQuiz: null, waitingFor: null };

  function upcomingExamTopic(ctx) {
    const today = D.todayKey();
    const exams = (ctx.events || []).filter((e) => e.type === 'מבחן' && e.date >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    for (const ex of exams) {
      const tp = findTopic(ex.title) || TOPICS.find((t) => ex.title.includes(t.subject));
      if (tp) return { exam: ex, topic: tp };
    }
    return exams[0] ? { exam: exams[0], topic: null } : null;
  }

  function askQuiz(tp, g) {
    memory.pendingQuiz = tp;
    memory.lastTopic = tp;
    return `**שאלת חזרה: ${tp.title}** 🎯\n\n${tp.quiz.q}\n\n${g('כתבי', 'כתוב')} לי את התשובה ${g('שלך', 'שלך')} כאן למטה 👇`;
  }

  function reply(textRaw, ctx) {
    const g = ctx.g || ((f) => f);
    const name = (ctx.profile && ctx.profile.fullName || '').split(' ')[0] || '';
    const text = (textRaw || '').trim();
    const t = text.toLowerCase();

    if (ctx.hasImage) {
      return `קיבלתי את התמונה מהמחברת 📸✨\n\nבגרסה המקומית אני עוד לא יודע לקרוא תמונות — את זה יעשה העוזר עם ה-AI האמיתי בגרסה הבאה.\nבינתיים, ${g('הקלידי', 'הקלד')} לי את השאלה או המשוואה מהדף, ואפתור איתך שלב אחרי שלב 💪`;
    }

    // answer to a pending quiz question
    if (memory.pendingQuiz && !/^(✨|💡|📐|🎯)/.test(text)) {
      const tp = memory.pendingQuiz;
      memory.pendingQuiz = null;
      const ok = tp.quiz.answers.some((a) => t.includes(a.toLowerCase()));
      return ok
        ? `**נכון מאוד!** 🎉 ${g('את אלופה', 'אתה אלוף')}!\n\n${tp.quiz.explain}\n\nרוצה עוד שאלה? ${g('לחצי', 'לחץ')} על "🎯 שאלת חזרה".`
        : `כמעט! 🙂 התשובה הנכונה:\n\n${tp.quiz.explain}\n\nלא נורא — טעויות הן הדרך הכי טובה לזכור. ${g('רוצה', 'רוצה')} שאסביר את הנושא בפשטות? ${g('לחצי', 'לחץ')} על "💡 הסבר לי בפשטות".`;
    }

    // shortcut chips
    if (t.includes('סיכום למבחן')) {
      const tp = findTopic(text.replace('סיכום למבחן', ''));
      if (tp) { memory.lastTopic = tp; return tp.summary; }
      const up = upcomingExamTopic(ctx);
      if (up && up.topic) {
        memory.lastTopic = up.topic;
        return `ראיתי ביומן שיש לך **${up.exam.title}** ${D.readableDate(up.exam.date)} 📅\n\n${up.topic.summary}\n\nבהצלחה! 💪`;
      }
      memory.waitingFor = 'summary';
      return `על איזה נושא ${g('תרצי', 'תרצה')} סיכום? 📚 הנה מה שאני כבר מכיר:\n${TOPICS.map((x) => '• ' + x.title).join('\n')}\n\nאפשר גם להדביק טקסט ארוך מהספר ואסכם אותו.`;
    }
    if (t.includes('הסבר לי בפשטות')) {
      const tp = findTopic(text.replace('הסבר לי בפשטות', '')) || memory.lastTopic;
      if (tp) { memory.lastTopic = tp; return `**${tp.title} — בפשטות** 💡\n\n${tp.simple}`; }
      memory.waitingFor = 'simple';
      return `מה ${g('תרצי', 'תרצה')} שאסביר בפשטות? 💡 ${g('כתבי', 'כתוב')} נושא, למשל "מבנה האטום" או "הפרדת רשויות".`;
    }
    if (t.includes('פתור משוואה') && !extractMath(text)) {
      return `${g('כתבי', 'כתוב')} לי משוואה ואפתור שלב אחרי שלב 📐\n\nדוגמאות:\n• ${code('3x + 5 = 20')}\n• ${code('2(x - 3) = x + 4')}\n• ${code('x^2 - 5x + 6 = 0')}\n• ${code('y = 2x + 3')} (ניתוח פונקציה)\n• ${code('15% מ-240')}\n• "פיתגורס ניצב 6 ניצב 8"`;
    }
    if (t.includes('שאלת חזרה')) {
      const tp = findTopic(text.replace('שאלת חזרה', '')) || memory.lastTopic || (upcomingExamTopic(ctx) || {}).topic || TOPICS[Math.floor(Math.random() * TOPICS.length)];
      return askQuiz(tp, g);
    }

    // greetings / thanks
    if (/^(היי|הי|שלום|אהלן|בוקר טוב|ערב טוב|hello|hi|hey)(?=[\s!,.?]|$)/.test(t) && text.length < 25) {
      return `היי ${name}! 👋 במה נתחיל? אפשר לבקש סיכום, הסבר פשוט, לפתור משוואה או לקבל שאלת חזרה.`;
    }
    if (/תודה|thanks|thank you/.test(t) && text.length < 30) {
      return `בכיף! 💜 ${g('את', 'אתה')} ${g('עושה', 'עושה')} עבודה מעולה. אני כאן מתי ${g('שתצטרכי', 'שתצטרך')}.`;
    }

    // maths
    const math = solveMath(text);
    if (math) return math;

    // English
    const en = englishHelp(text);
    if (en) return en;

    // long pasted text → summary
    if (text.length > 140 || (/^(סכם|סכמי|תסכם|תסכמי)/.test(t) && text.length > 70)) {
      const s = summarize(text);
      if (s) return s;
    }

    // knowledge base
    const tp = findTopic(text);
    if (tp) {
      memory.lastTopic = tp;
      if (memory.waitingFor === 'simple' || /בפשטות|פשוט|לא הבנתי/.test(t)) { memory.waitingFor = null; return `**${tp.title} — בפשטות** 💡\n\n${tp.simple}`; }
      if (/שאלה|בחן אותי|תבחן/.test(t)) return askQuiz(tp, g);
      memory.waitingFor = null;
      return tp.summary + `\n\n${g('רוצה', 'רוצה')} שאבחן אותך? ${g('לחצי', 'לחץ')} על "🎯 שאלת חזרה".`;
    }

    if (/^(כן|בטח|יאללה|אוקיי|ok|סבבה)/.test(t) && memory.lastTopic) return askQuiz(memory.lastTopic, g);

    return `שאלה טובה${name ? ' ' + name : ''}! 🌟\n\nבגרסה המקומית אני מתמחה ב:\n• **מתמטיקה** — משוואות, אחוזים, פיתגורס, פונקציות.\n• **סיכומים** — ${g('הדביקי', 'הדבק')} טקסט ארוך ואסכם.\n• **אנגלית** — מילים וזמנים (Present / Past Simple).\n• **נושאי כיתה ח׳** — ${TOPICS.slice(0, 4).map((x) => x.title).join(', ')} ועוד.\n\nטיפ ללמידה: ${g('חלקי', 'חלק')} את הנושא ל-3 נקודות מפתח והסבר${g('י', '')} אותן במילים ${g('שלך', 'שלך')}.`;
  }

  function reset() { memory.lastTopic = null; memory.pendingQuiz = null; memory.waitingFor = null; }

  // ---------- tiny safe Markdown renderer ----------
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function inline(s) {
    return esc(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[\s(])\*([^*\s][^*]*)\*(?=[\s).,!?]|$)/g, '$1<em>$2</em>');
  }
  function markdown(src) {
    const lines = String(src || '').split('\n');
    let html = ''; let list = null;
    const close = () => { if (list) { html += `</${list}>`; list = null; } };
    lines.forEach((raw) => {
      const line = raw.trimEnd();
      let m;
      if ((m = line.match(/^\s*(?:[•\-*])\s+(.*)$/))) {
        if (list !== 'ul') { close(); html += '<ul>'; list = 'ul'; }
        html += `<li>${inline(m[1])}</li>`;
      } else if ((m = line.match(/^\s*(\d+)[.)]\s+(.*)$/))) {
        if (list !== 'ol') { close(); html += `<ol start="${m[1]}">`; list = 'ol'; }
        html += `<li>${inline(m[2])}</li>`;
      } else if ((m = line.match(/^#{1,4}\s+(.*)$/))) {
        close(); html += `<h4>${inline(m[1])}</h4>`;
      } else if (!line.trim()) {
        close();
      } else {
        close(); html += `<p>${inline(line)}</p>`;
      }
    });
    close();
    return html;
  }

  D.AI = { reply, reset, markdown, esc, solveMath, TOPICS };
})();
