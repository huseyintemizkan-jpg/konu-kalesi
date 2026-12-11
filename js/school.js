(function (global) {
  const KEY = "kk_school_v1";
  const SESSION = "kk_session_v1";
  const SCHOOL_SEL = "kk_school_sel_v1";
  const DEMO_CODE = "OKDEMO1";

  function uid() {
    return "id_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  function code6() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  function schoolCodeGen() {
    return ("OK" + code6()).slice(0, 8);
  }

  function emptyStore() {
    return { classes: {}, banks: {}, schools: {}, version: 3 };
  }

  function ensureClassShape(c) {
    if (!c.homeworks) c.homeworks = [];
    if (!c.alerts) c.alerts = [];
    if (!c.students) c.students = [];
    if (!c.scores) c.scores = [];
    if (!c.badges) c.badges = {};
    if (c.duoRace === undefined) c.duoRace = null;
    if (!c.subject) c.subject = "math";
    if (!c.band) c.band = "ortaokul";
    if (!c.room) c.room = "";
    if (!c.section) c.section = "";
    if (!c.schoolCode) c.schoolCode = "";
    if (!c.gradeLevel) {
      c.gradeLevel = c.band === "ilkokul" ? 3 : c.band === "lise" ? 9 : 5;
    }
    if (!c.activeWeek) c.activeWeek = 1;
    (c.students || []).forEach((s) => {
      if (!s.dismissedAlerts) s.dismissedAlerts = [];
      if (!s.room) s.room = c.room || "";
    });
    return c;
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function monthKey(d) {
    const x = d instanceof Date ? d : new Date(d || Date.now());
    return x.getFullYear() + "-" + pad2(x.getMonth() + 1);
  }

  function calWeekKey(d) {
    const x = d instanceof Date ? d : new Date(d || Date.now());
    const t = new Date(Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((t - yearStart) / 86400000) + 1) / 7);
    return t.getUTCFullYear() + "-W" + pad2(weekNo);
  }

  function sumBoard(scores, pred) {
    const map = {};
    (scores || []).forEach((s) => {
      if (pred && !pred(s)) return;
      if (!map[s.nick]) map[s.nick] = { nick: s.nick, score: 0, ok: 0, plays: 0 };
      map[s.nick].score += Number(s.score) || 0;
      map[s.nick].ok += Number(s.ok) || 0;
      map[s.nick].plays += 1;
    });
    return Object.values(map).sort((a, b) => b.score - a.score || b.ok - a.ok);
  }

  function bestBoard(scores, pred) {
    const map = {};
    (scores || []).forEach((s) => {
      if (pred && !pred(s)) return;
      if (!map[s.nick] || s.score > map[s.nick].score) {
        map[s.nick] = { nick: s.nick, score: s.score, ok: s.ok };
      }
    });
    return Object.values(map).sort((a, b) => b.score - a.score);
  }

  function rankTier(i) {
    if (i === 0) return "gold";
    if (i === 1) return "silver";
    if (i === 2) return "bronze";
    return "normal";
  }

  function badgeDefs() {
    return {
      week_gold: { id: "week_gold", title: "Haftanın Altını", tier: "gold", period: "week" },
      week_silver: { id: "week_silver", title: "Haftanın Gümüşü", tier: "silver", period: "week" },
      week_bronze: { id: "week_bronze", title: "Haftanın Bronzu", tier: "bronze", period: "week" },
      month_gold: { id: "month_gold", title: "Ayın Altını", tier: "gold", period: "month" },
      month_silver: { id: "month_silver", title: "Ayın Gümüşü", tier: "silver", period: "month" },
      month_bronze: { id: "month_bronze", title: "Ayın Bronzu", tier: "bronze", period: "month" },
      duo_win: { id: "duo_win", title: "İkili Şampiyon", tier: "gold", period: "duo" }
    };
  }

  function grantBadge(c, nick, def, periodKey) {
    if (!nick || !def) return;
    c.badges = c.badges || {};
    const list = c.badges[nick] || [];
    const exists = list.some((b) => b.id === def.id && b.periodKey === periodKey);
    if (exists) return;
    list.unshift({
      id: def.id,
      title: def.title,
      tier: def.tier,
      period: def.period,
      periodKey: periodKey,
      earnedAt: new Date().toISOString()
    });
    c.badges[nick] = list.slice(0, 40);
  }

  function refreshRewards(c) {
    ensureClassShape(c);
    const defs = badgeDefs();
    const nowWeek = calWeekKey(new Date());
    const nowMonth = monthKey(new Date());
    const weekBoard = sumBoard(c.scores, (s) => (s.calWeekKey || calWeekKey(s.date)) === nowWeek);
    const monthBoard = sumBoard(c.scores, (s) => (s.monthKey || monthKey(s.date)) === nowMonth);
    const weekIds = ["week_gold", "week_silver", "week_bronze"];
    const monthIds = ["month_gold", "month_silver", "month_bronze"];
    weekBoard.slice(0, 3).forEach((row, i) => grantBadge(c, row.nick, defs[weekIds[i]], nowWeek));
    monthBoard.slice(0, 3).forEach((row, i) => grantBadge(c, row.nick, defs[monthIds[i]], nowMonth));

    if (c.duoRace && c.duoRace.active) {
      const duoScores = sumBoard(c.scores, (s) => s.duoRaceId === c.duoRace.id);
      if (duoScores.length >= 2 && duoScores[0].score > duoScores[1].score) {
        grantBadge(c, duoScores[0].nick, defs.duo_win, c.duoRace.id);
      }
    }
    return { weekBoard, monthBoard };
  }

  function getBadges(code, nick) {
    const c = getClass(code);
    if (!c || !nick) return [];
    return (c.badges && c.badges[nick]) || [];
  }

  function normalizeSection(label) {
    let s = String(label || "").trim().toUpperCase().replace(/\s+/g, "").replace(/\//g, "-");
    if (/^\d{1,2}[A-ZÇĞİÖŞÜ]$/.test(s)) {
      s = s.slice(0, -1) + "-" + s.slice(-1);
    }
    return s.slice(0, 12);
  }

  function bandFromSection(label) {
    const m = String(label || "").match(/^(\d+)/);
    if (!m) return null;
    const g = Number(m[1]);
    if (g >= 1 && g <= 4) return "ilkokul";
    if (g >= 5 && g <= 8) return "ortaokul";
    if (g >= 9 && g <= 12) return "lise";
    return null;
  }

  function ensureSchoolShape(s) {
    if (!s) return s;
    if (!Array.isArray(s.sections)) s.sections = [];
    s.sections = s.sections
      .map(normalizeSection)
      .filter(Boolean)
      .filter((v, i, a) => a.indexOf(v) === i)
      .sort((a, b) => a.localeCompare(b, "tr", { numeric: true }));
    if (!s.city) s.city = "";
    if (!s.sectionCodes || typeof s.sectionCodes !== "object") s.sectionCodes = {};
    return s;
  }

  function ensureDemoSchool(store) {
    if (!store.schools) store.schools = {};
    if (!store.schools[DEMO_CODE]) {
      store.schools[DEMO_CODE] = {
        code: DEMO_CODE,
        name: "Demo Okul",
        city: "",
        createdBy: "system",
        isDemo: true,
        sections: ["5-A", "5-B", "6-A", "7-A", "8-A", "9-A", "10-A", "11-A", "11-B", "12-A"],
        createdAt: new Date().toISOString()
      };
    }
    Object.keys(store.schools).forEach((k) => ensureSchoolShape(store.schools[k]));
    if (!store.schools[DEMO_CODE].sections.length) {
      store.schools[DEMO_CODE].sections = ["5-A", "5-B", "6-A", "7-A", "8-A", "9-A", "10-A", "11-A", "11-B", "12-A"];
    }
  }

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!raw || typeof raw !== "object") {
        const empty = emptyStore();
        ensureDemoSchool(empty);
        save(empty);
        return empty;
      }
      if (!raw.classes) raw.classes = {};
      if (!raw.banks) raw.banks = {};
      if (!raw.schools) raw.schools = {};
      ensureDemoSchool(raw);
      if (raw.version < 3) raw.version = 3;
      return raw;
    } catch {
      const empty = emptyStore();
      ensureDemoSchool(empty);
      return empty;
    }
  }

  function save(store) {
    localStorage.setItem(KEY, JSON.stringify(store));
  }

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION) || "null");
    } catch {
      return null;
    }
  }

  function setSession(s) {
    if (!s) localStorage.removeItem(SESSION);
    else localStorage.setItem(SESSION, JSON.stringify(s));
  }

  function getSelectedSchoolCode() {
    try {
      const raw = JSON.parse(localStorage.getItem(SCHOOL_SEL) || "null");
      return (raw && raw.code) || "";
    } catch {
      return "";
    }
  }

  function setSelectedSchoolCode(code) {
    if (!code) localStorage.removeItem(SCHOOL_SEL);
    else localStorage.setItem(SCHOOL_SEL, JSON.stringify({ code: String(code).toUpperCase() }));
  }

  function getSchool(code) {
    if (!code) return null;
    const store = load();
    const s = store.schools[String(code).trim().toUpperCase()] || null;
    return s ? ensureSchoolShape(s) : null;
  }

  function getSelectedSchool() {
    return getSchool(getSelectedSchoolCode());
  }

  function listSchools() {
    const store = load();
    return Object.values(store.schools || {}).sort((a, b) => {
      if (a.isDemo && !b.isDemo) return -1;
      if (!a.isDemo && b.isDemo) return 1;
      return String(a.name).localeCompare(String(b.name), "tr");
    });
  }

  function createSchool(opts) {
    opts = opts || {};
    const name = String(opts.name || "").trim().slice(0, 60);
    if (name.length < 2) return { ok: false, error: "Okul adı en az 2 karakter" };
    const city = String(opts.city || "").trim().slice(0, 30);
    const store = load();
    let code = schoolCodeGen();
    while (store.schools[code] || store.classes[code]) code = schoolCodeGen();
    const sections = Array.isArray(opts.sections)
      ? opts.sections.map(normalizeSection).filter(Boolean)
      : [];
    const school = ensureSchoolShape({
      code,
      name,
      city,
      createdBy: String(opts.createdBy || "").slice(0, 24),
      isDemo: false,
      sections,
      createdAt: new Date().toISOString()
    });
    store.schools[code] = school;
    save(store);
    setSelectedSchoolCode(code);
    return { ok: true, school };
  }

  function updateSchool(code, opts) {
    opts = opts || {};
    const clean = String(code || "").trim().toUpperCase();
    const store = load();
    const school = store.schools[clean];
    if (!school) return { ok: false, error: "Okul bulunamadı" };
    if (opts.name != null) {
      const name = String(opts.name).trim().slice(0, 60);
      if (name.length < 2) return { ok: false, error: "Okul adı en az 2 karakter" };
      school.name = name;
    }
    if (opts.city != null) school.city = String(opts.city).trim().slice(0, 30);
    if (Array.isArray(opts.sections)) {
      school.sections = opts.sections.map(normalizeSection).filter(Boolean);
    }
    ensureSchoolShape(school);
    save(store);
    return { ok: true, school };
  }

  function addSchoolSection(code, label) {
    const sec = normalizeSection(label);
    if (!sec) return { ok: false, error: "Sınıf kodu yaz (örn. 11-A)" };
    if (!/^\d{1,2}-?[A-ZÇĞİÖŞÜ]$/i.test(sec.replace("-", "-")) && !/^\d{1,2}-[A-Z0-9]{1,3}$/i.test(sec)) {
      // soft check: allow 11-A, 5B, 11/A already normalized
    }
    const store = load();
    const school = store.schools[String(code || "").trim().toUpperCase()];
    if (!school) return { ok: false, error: "Okul bulunamadı" };
    ensureSchoolShape(school);
    if (school.sections.includes(sec)) return { ok: false, error: "Bu sınıf zaten var" };
    school.sections.push(sec);
    ensureSchoolShape(school);
    save(store);
    return { ok: true, school, section: sec };
  }

  function removeSchoolSection(code, label) {
    const sec = normalizeSection(label);
    const store = load();
    const school = store.schools[String(code || "").trim().toUpperCase()];
    if (!school) return { ok: false, error: "Okul bulunamadı" };
    ensureSchoolShape(school);
    school.sections = school.sections.filter((s) => s !== sec);
    save(store);
    return { ok: true, school };
  }

  function listSchoolSections(code, band) {
    const school = getSchool(code);
    if (!school) return [];
    ensureSchoolShape(school);
    const list = school.sections.slice();
    if (!band) return list;
    return list.filter((s) => {
      const b = bandFromSection(s);
      return !b || b === band;
    });
  }

  function selectSchool(code) {
    const clean = String(code || "").trim().toUpperCase();
    if (!clean) return { ok: false, error: "Okul kodu yaz" };
    const school = getSchool(clean);
    if (!school) return { ok: false, error: "Okul kodu bulunamadı" };
    ensureSchoolShape(school);
    setSelectedSchoolCode(clean);
    return { ok: true, school };
  }

  function clearSchoolSelection() {
    setSelectedSchoolCode(null);
  }

  function requireSelectedSchool() {
    const school = getSelectedSchool();
    if (!school) return { ok: false, error: "Önce okul seç" };
    return { ok: true, school };
  }

  function createClass(opts) {
    opts = opts || {};
    const schoolCode = String(opts.schoolCode || getSelectedSchoolCode() || "").trim().toUpperCase();
    if (!schoolCode || !getSchool(schoolCode)) {
      return null;
    }
    const store = load();
    let code = code6();
    while (store.classes[code] || store.schools[code]) code = code6();
    const band = opts.band || "ortaokul";
    const gradeLevel = Number(opts.gradeLevel) || (band === "ilkokul" ? 3 : band === "lise" ? 9 : 5);
    store.classes[code] = {
      code,
      schoolCode,
      teacherNick: String(opts.teacherNick || "Öğretmen").slice(0, 24),
      subject: opts.subject || "math",
      band,
      gradeLevel,
      room: String(opts.room || "").trim().slice(0, 20),
      section: String(opts.section || opts.classNo || "").trim().toUpperCase().slice(0, 12),
      createdAt: new Date().toISOString(),
      activeWeek: 1,
      students: Array.isArray(opts.students) ? opts.students : [],
      race: null,
      homeworks: [],
      alerts: [],
      scores: []
    };
    save(store);
    return store.classes[code];
  }

  function ensureSchoolSectionCodes(school) {
    if (!school.sectionCodes || typeof school.sectionCodes !== "object") school.sectionCodes = {};
    return school;
  }

  function assignClassCodeToSection(schoolCode, section, classCode) {
    const sc = String(schoolCode || "").trim().toUpperCase();
    const sec = normalizeSection(section);
    const code = String(classCode || "").trim().toUpperCase();
    if (!sc || !sec || !code) return { ok: false, error: "Okul / şube / kod gerekli" };
    const store = load();
    const school = store.schools[sc];
    if (!school) return { ok: false, error: "Okul bulunamadı" };
    ensureSchoolShape(school);
    ensureSchoolSectionCodes(school);
    if (!Array.isArray(school.sectionCodes[sec])) school.sectionCodes[sec] = [];
    if (!school.sectionCodes[sec].includes(code)) school.sectionCodes[sec].push(code);
    save(store);
    let authCount = 0;
    if (global.KKAuth && global.KKAuth.assignClassCodeToSection) {
      const ar = global.KKAuth.assignClassCodeToSection(sc, sec, code);
      authCount = (ar && ar.count) || 0;
    }
    // Kayıtlı öğrencileri ders sınıfına ekle
    if (global.KKAuth && global.KKAuth.listStudentsBySection) {
      const list = global.KKAuth.listStudentsBySection(sc, sec);
      list.forEach((u) => {
        joinClass(code, u.nick || u.username, u.band || "", u.studentNo || "", sec);
      });
    }
    return { ok: true, school: getSchool(sc), assignedAccounts: authCount };
  }

  function listSectionClassCodes(schoolCode, section) {
    const school = getSchool(schoolCode);
    if (!school) return [];
    ensureSchoolSectionCodes(school);
    const sec = normalizeSection(section);
    return (school.sectionCodes[sec] || []).slice();
  }

  function addStudent(code, data) {
    const nick = String((data && data.nick) || "").trim().slice(0, 20);
    if (!nick) return { ok: false, error: "Takma ad gerekli" };
    const classNo = String((data && data.classNo) || "").trim().slice(0, 12);
    if (!classNo) return { ok: false, error: "Sınıf numarası gerekli" };
    const cls = getClass(code);
    if (!cls) return { ok: false, error: "Sınıf yok" };
    if (cls.students.some((s) => s.nick.toLowerCase() === nick.toLowerCase())) {
      return { ok: false, error: "Bu takma ad zaten var" };
    }
    const student = {
      id: uid(),
      nick,
      band: cls.band,
      gradeLevel: cls.gradeLevel,
      classNo,
      studentCode: String((data && data.studentCode) || "").trim().slice(0, 12),
      room: String((data && data.room) || cls.room || "").trim().slice(0, 20),
      dismissedAlerts: [],
      joinedAt: new Date().toISOString(),
      addedBy: "teacher"
    };
    updateClass(code, (c) => {
      c.students.push(student);
    });
    return { ok: true, student, class: getClass(code) };
  }

  function removeStudent(code, studentId) {
    return updateClass(code, (c) => {
      c.students = (c.students || []).filter((s) => s.id !== studentId);
    });
  }

  function setClassRoom(code, room) {
    return updateClass(code, (c) => {
      c.room = String(room || "").trim().slice(0, 20);
    });
  }

  function listClassesForSchool(schoolCode) {
    const sc = String(schoolCode || getSelectedSchoolCode() || "").trim().toUpperCase();
    const store = load();
    return Object.values(store.classes || {})
      .filter((c) => {
        ensureClassShape(c);
        if (sc) return String(c.schoolCode || "").toUpperCase() === sc;
        return true;
      })
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  }

  function deleteClass(code) {
    const clean = String(code || "").trim().toUpperCase();
    if (!clean) return { ok: false, error: "Sınıf kodu seç" };
    const store = load();
    const cls = store.classes[clean];
    if (!cls) return { ok: false, error: "Sınıf kodu bulunamadı" };
    const schoolCode = cls.schoolCode || "";
    const section = normalizeSection(cls.section || cls.room || "");
    delete store.classes[clean];
    if (store.banks) delete store.banks[clean];
    if (schoolCode && store.schools[schoolCode]) {
      ensureSchoolShape(store.schools[schoolCode]);
      const scodes = store.schools[schoolCode].sectionCodes || {};
      Object.keys(scodes).forEach((sec) => {
        scodes[sec] = (scodes[sec] || []).filter((c) => String(c).toUpperCase() !== clean);
        if (!scodes[sec].length) delete scodes[sec];
      });
      store.schools[schoolCode].sectionCodes = scodes;
    }
    save(store);
    if (global.KKAuth && global.KKAuth.revokeClassCodeFromUsers) {
      global.KKAuth.revokeClassCodeFromUsers(clean);
    }
    const sess = getSession();
    if (sess && String(sess.classCode || "").toUpperCase() === clean) {
      setSession(null);
    }
    return { ok: true, code: clean, schoolCode, section };
  }

  function getClass(code) {
    if (!code) return null;
    const store = load();
    const key = String(code).toUpperCase();
    const c = store.classes[key];
    if (!c) return null;
    const before = JSON.stringify(c);
    ensureClassShape(c);
    if (JSON.stringify(c) !== before) {
      store.classes[key] = c;
      save(store);
    }
    return c;
  }

  function updateClass(code, fn) {
    const store = load();
    const c = store.classes[String(code).toUpperCase()];
    if (!c) return null;
    fn(c);
    save(store);
    return c;
  }

  function classBelongsToSelectedSchool(cls) {
    if (!cls) return false;
    const sel = getSelectedSchoolCode();
    if (!sel) return false;
    if (!cls.schoolCode) return true;
    return cls.schoolCode === sel;
  }

  function joinClass(code, nick, band, studentCode, classNo) {
    const clean = String(code || "").trim().toUpperCase();
    const name = String(nick || "").trim().slice(0, 20);
    const cno = normalizeSection(classNo);
    if (!clean || !name) return { ok: false, error: "Takma ad ve sınıf kodu gerekli" };
    if (!cno) return { ok: false, error: "Sınıf seç (örn. 11-A)" };
    const sel = getSelectedSchoolCode();
    if (!sel) return { ok: false, error: "Önce okul seç" };
    const cls = getClass(clean);
    if (!cls) return { ok: false, error: "Sınıf kodu bulunamadı" };
    if (cls.schoolCode && cls.schoolCode !== sel) {
      return { ok: false, error: "Bu sınıf seçili okula ait değil" };
    }
    if (!cls.schoolCode) {
      updateClass(clean, (c) => { c.schoolCode = sel; });
    }
    if (band && band !== cls.band) {
      return { ok: false, error: "Kademe bu sınıfa uymuyor (" + cls.band + ")" };
    }
    if (cls.schoolCode) {
      const allowed = listSchoolSections(cls.schoolCode);
      if (allowed.length && !allowed.includes(cno)) {
        return { ok: false, error: "Sınıf kodu okul listesinde yok (örn. " + allowed.slice(0, 3).join(", ") + ")" };
      }
    }

    let student = cls.students.find((s) => s.nick.toLowerCase() === name.toLowerCase());
    if (!student) {
      student = {
        id: uid(),
        nick: name,
        band: cls.band,
        gradeLevel: cls.gradeLevel,
        classNo: cno,
        studentCode: String(studentCode || "").trim().slice(0, 12),
        room: cls.room || "",
        dismissedAlerts: [],
        joinedAt: new Date().toISOString()
      };
      updateClass(clean, (c) => {
        c.students.push(student);
      });
    } else {
      updateClass(clean, (c) => {
        const s = c.students.find((x) => x.id === student.id);
        if (s) {
          s.band = cls.band;
          s.gradeLevel = cls.gradeLevel;
          s.classNo = cno;
          if (studentCode) s.studentCode = String(studentCode).trim().slice(0, 12);
          if (!s.room) s.room = cls.room || "";
          if (!s.dismissedAlerts) s.dismissedAlerts = [];
        }
      });
      student = getClass(clean).students.find((s) => s.nick.toLowerCase() === name.toLowerCase());
    }

    setSession({
      role: "student",
      classCode: clean,
      schoolCode: sel,
      nick: name,
      studentId: student.id,
      band: cls.band,
      classNo: cno
    });
    return { ok: true, student, class: getClass(clean) };
  }

  function listClassNumbers(code) {
    const c = getClass(code);
    if (!c) return [];
    const set = {};
    (c.students || []).forEach((s) => {
      const n = String(s.classNo || "").trim();
      if (n) set[n] = true;
    });
    return Object.keys(set).sort((a, b) => a.localeCompare(b, "tr"));
  }

  function studentsByClassNo(code, classNo) {
    const c = getClass(code);
    if (!c) return [];
    const want = String(classNo || "").trim().toLowerCase();
    if (!want || want === "*") return (c.students || []).slice();
    return (c.students || []).filter((s) => String(s.classNo || "").trim().toLowerCase() === want);
  }

  function teacherSession(code, nick) {
    const cls = getClass(code);
    if (!cls) return { ok: false, error: "Sınıf yok" };
    const sel = getSelectedSchoolCode();
    if (!sel) return { ok: false, error: "Önce okul seç" };
    if (cls.schoolCode && cls.schoolCode !== sel) {
      return { ok: false, error: "Bu sınıf seçili okula ait değil" };
    }
    if (!cls.schoolCode) {
      updateClass(code, (c) => { c.schoolCode = sel; });
    }
    setSession({
      role: "teacher",
      classCode: String(code).toUpperCase(),
      schoolCode: sel,
      nick: nick || cls.teacherNick
    });
    return { ok: true, class: getClass(code) };
  }

  function setActiveWeek(code, week) {
    return updateClass(code, (c) => {
      c.activeWeek = Math.max(1, Math.min(4, Number(week) || 1));
    });
  }

  function pushAlert(code, alert) {
    return updateClass(code, (c) => {
      ensureClassShape(c);
      c.alerts.unshift({
        id: alert.id || uid(),
        type: alert.type || "info",
        title: String(alert.title || "Bildirim").slice(0, 80),
        detail: String(alert.detail || "").slice(0, 160),
        refId: alert.refId || null,
        subject: alert.subject || null,
        targetClassNo: alert.targetClassNo || null,
        targetIds: alert.targetIds || null,
        targetNicks: alert.targetNicks || null,
        createdAt: alert.createdAt || new Date().toISOString()
      });
      c.alerts = c.alerts.slice(0, 50);
    });
  }

  function setRace(code, race) {
    let created = null;
    updateClass(code, (c) => {
      ensureClassShape(c);
      if (!race) {
        c.race = null;
        return;
      }
      const targetClassNo = String(race.targetClassNo || "").trim() || null;
      created = {
        id: race.id || uid(),
        title: String(race.title || "Haftalık yarışma").slice(0, 60),
        subject: race.subject || "mix",
        week: Number(race.week) || c.activeWeek,
        waves: Math.max(5, Math.min(15, Number(race.waves) || 10)),
        targetClassNo,
        active: race.active !== false,
        createdAt: race.createdAt || new Date().toISOString()
      };
      c.race = created;
      c.alerts.unshift({
        id: uid(),
        type: "race",
        title: "Yeni yarışma: " + created.title,
        detail: targetClassNo
          ? ("Sınıf " + targetClassNo + " · katılmak için bildirime dokun.")
          : "Katılmak için bildirime dokun.",
        refId: created.id,
        subject: created.subject,
        targetClassNo,
        createdAt: created.createdAt
      });
      c.alerts = c.alerts.slice(0, 50);
    });
    return getClass(code);
  }

  function addHomework(code, hw) {
    let item = null;
    updateClass(code, (c) => {
      ensureClassShape(c);
      const targetClassNo = String(hw.targetClassNo || "").trim() || null;
      item = {
        id: hw.id || uid(),
        title: String(hw.title || "Ödev").slice(0, 60),
        subject: hw.subject || c.subject || "math",
        week: Number(hw.week) || c.activeWeek,
        topicTitle: String(hw.topicTitle || "").slice(0, 80),
        waves: Math.max(5, Math.min(15, Number(hw.waves) || 10)),
        targetClassNo,
        active: hw.active !== false,
        createdAt: new Date().toISOString()
      };
      c.homeworks.unshift(item);
      c.homeworks = c.homeworks.slice(0, 30);
      c.alerts.unshift({
        id: uid(),
        type: "homework",
        title: "Yeni ödev: " + item.title,
        detail: (targetClassNo ? ("Sınıf " + targetClassNo + " · ") : "") + (item.topicTitle || "Ödevi tamamla."),
        refId: item.id,
        subject: item.subject,
        targetClassNo,
        createdAt: item.createdAt
      });
      c.alerts = c.alerts.slice(0, 50);
    });
    return item;
  }

  function getHomework(code, id) {
    const c = getClass(code);
    if (!c) return null;
    return (c.homeworks || []).find((h) => h.id === id) || null;
  }

  function studentAlerts(code, studentId) {
    const c = getClass(code);
    if (!c) return [];
    const st = (c.students || []).find((s) => s.id === studentId);
    const dismissed = (st && st.dismissedAlerts) || [];
    return (c.alerts || []).filter((a) => {
      if (dismissed.indexOf(a.id) !== -1) return false;
      if (a.targetClassNo) {
        const mine = String((st && st.classNo) || "").trim().toLowerCase();
        if (mine !== String(a.targetClassNo).trim().toLowerCase()) return false;
      }
      const hasTargets = (a.targetIds && a.targetIds.length) || (a.targetNicks && a.targetNicks.length);
      if (!hasTargets) return true;
      if (a.targetIds && a.targetIds.length && studentId && a.targetIds.indexOf(studentId) !== -1) return true;
      if (a.targetNicks && a.targetNicks.length && st && a.targetNicks.indexOf(st.nick) !== -1) return true;
      return false;
    });
  }

  function dismissAlert(code, studentId, alertId) {
    return updateClass(code, (c) => {
      const st = (c.students || []).find((s) => s.id === studentId);
      if (!st) return;
      st.dismissedAlerts = st.dismissedAlerts || [];
      if (st.dismissedAlerts.indexOf(alertId) === -1) st.dismissedAlerts.push(alertId);
    });
  }

  function addScore(entry) {
    const code = entry.classCode;
    if (!code) return;
    updateClass(code, (c) => {
      ensureClassShape(c);
      const now = new Date();
      c.scores = c.scores || [];
      c.scores.unshift({
        id: uid(),
        nick: entry.nick,
        studentId: entry.studentId || "",
        subject: entry.subject,
        score: entry.score,
        ok: entry.ok,
        wrong: entry.wrong,
        mode: entry.mode || "play",
        raceId: entry.raceId || null,
        duoRaceId: entry.duoRaceId || null,
        week: entry.week || c.activeWeek,
        monthKey: monthKey(now),
        calWeekKey: calWeekKey(now),
        date: now.toISOString()
      });
      c.scores = c.scores.slice(0, 300);
      refreshRewards(c);
    });
  }

  function setDuoRace(code, opts) {
    opts = opts || {};
    let created = null;
    updateClass(code, (c) => {
      ensureClassShape(c);
      if (!opts || opts.clear) {
        c.duoRace = null;
        return;
      }
      const a = opts.a;
      const b = opts.b;
      if (!a || !b || !a.nick || !b.nick || a.nick === b.nick) return;
      created = {
        id: opts.id || uid(),
        title: String(opts.title || "İkili düello").slice(0, 60),
        subject: opts.subject || "mix",
        waves: Math.max(5, Math.min(15, Number(opts.waves) || 10)),
        active: true,
        a: { id: a.id || "", nick: a.nick },
        b: { id: b.id || "", nick: b.nick },
        createdAt: new Date().toISOString()
      };
      c.duoRace = created;
      const targetIds = [created.a.id, created.b.id].filter(Boolean);
      c.alerts.unshift({
        id: uid(),
        type: "duo",
        title: "İkili yarışma: " + created.title,
        detail: created.a.nick + " vs " + created.b.nick,
        refId: created.id,
        subject: created.subject,
        targetIds: targetIds.length ? targetIds : null,
        targetNicks: [created.a.nick, created.b.nick],
        createdAt: created.createdAt
      });
      c.alerts = c.alerts.slice(0, 50);
    });
    return getClass(code) && getClass(code).duoRace;
  }

  function bankKey(code, week, subject) {
    return String(code).toUpperCase() + "_w" + week + "_" + subject;
  }

  function getBank(code, week, subject) {
    const store = load();
    return store.banks[bankKey(code, week, subject)] || [];
  }

  function setBank(code, week, subject, questions) {
    const store = load();
    store.banks[bankKey(code, week, subject)] = (questions || []).slice(0, 80);
    save(store);
  }

  function withRanks(board) {
    return (board || []).slice(0, 20).map((row, i) => Object.assign({}, row, {
      rank: i + 1,
      tier: rankTier(i)
    }));
  }

  function dashStats(code) {
    const c = getClass(code);
    if (!c) return null;
    ensureClassShape(c);
    const rewards = refreshRewards(c);
    const store = load();
    store.classes[String(code).toUpperCase()] = c;
    save(store);

    const curriculumWeek = c.activeWeek;
    const nowWeek = calWeekKey(new Date());
    const nowMonth = monthKey(new Date());
    const weekBoard = rewards.weekBoard.length
      ? rewards.weekBoard
      : sumBoard(c.scores, (s) => (s.calWeekKey || calWeekKey(s.date)) === nowWeek);
    const monthBoard = rewards.monthBoard.length
      ? rewards.monthBoard
      : sumBoard(c.scores, (s) => (s.monthKey || monthKey(s.date)) === nowMonth);

    const raceScores = c.race
      ? (c.scores || []).filter((s) => s.raceId === c.race.id)
      : [];
    const duoScores = c.duoRace
      ? (c.scores || []).filter((s) => s.duoRaceId === c.duoRace.id)
      : [];

    return {
      class: c,
      studentCount: (c.students || []).length,
      weekPlays: weekBoard.reduce((n, r) => n + (r.plays || 0), 0),
      calWeekKey: nowWeek,
      monthKey: nowMonth,
      weekLeaders: withRanks(weekBoard),
      monthLeaders: withRanks(monthBoard),
      curriculumLeaders: withRanks(sumBoard(c.scores, (s) => s.week === curriculumWeek)),
      raceLeaders: withRanks(bestBoard(raceScores)),
      duoLeaders: withRanks(sumBoard(duoScores)),
      badges: c.badges || {}
    };
  }

  global.KKSchool = {
    DEMO_CODE,
    load,
    save,
    getSession,
    setSession,
    getSelectedSchoolCode,
    getSelectedSchool,
    listSchools,
    createSchool,
    updateSchool,
    addSchoolSection,
    removeSchoolSection,
    listSchoolSections,
    normalizeSection,
    bandFromSection,
    selectSchool,
    clearSchoolSelection,
    requireSelectedSchool,
    createClass,
    listClassesForSchool,
    deleteClass,
    assignClassCodeToSection,
    listSectionClassCodes,
    addStudent,
    removeStudent,
    setClassRoom,
    getClass,
    updateClass,
    getSchool,
    classBelongsToSelectedSchool,
    joinClass,
    listClassNumbers,
    studentsByClassNo,
    teacherSession,
    setActiveWeek,
    setRace,
    setDuoRace,
    addHomework,
    getHomework,
    studentAlerts,
    dismissAlert,
    pushAlert,
    addScore,
    getBank,
    setBank,
    getBadges,
    rankTier,
    monthKey,
    calWeekKey,
    dashStats,
    uid
  };
})(window);
