(function () {
  const WAVES_DEFAULT = 10;
  const MAX_HP = 4;
  const SECONDS = 20;
  const STORAGE_Q = "kk_questions";
  const STORAGE_SCORES = "kk_scores";

  const state = {
    screen: "auth",
    name: "",
    subject: "mix",
    band: "ortaokul",
    classCode: "",
    studentId: "",
    role: null,
    username: "",
    mode: "play",
    raceId: null,
    homeworkId: null,
    duoRaceId: null,
    pendingAlertId: null,
    playWeek: null,
    week: 1,
    bankTopic: null,
    wavesTarget: WAVES_DEFAULT,
    hp: MAX_HP,
    score: 0,
    combo: 0,
    maxCombo: 0,
    wave: 0,
    correct: 0,
    wrong: 0,
    deck: [],
    current: null,
    locked: false,
    time: SECONDS,
    timer: null,
    timerStarted: 0,
    pausedLeft: SECONDS,
    circumference: 97.4,
    playToken: 0,
    confirmYes: null
  };

  const $ = (id) => document.getElementById(id);
  const screens = {
    auth: $("screen-auth"),
    login: $("screen-login"),
    register: $("screen-register"),
    account: $("screen-account"),
    home: $("screen-home"),
    "student-login": $("screen-student-login"),
    student: $("screen-student"),
    "teacher-login": $("screen-teacher-login"),
    "teacher-dash": $("screen-teacher-dash"),
    subject: $("screen-subject"),
    game: $("screen-game"),
    result: $("screen-result"),
    scores: $("screen-scores"),
    help: $("screen-help")
  };

  const AUTH_FREE = { auth: 1, login: 1, register: 1, help: 1, scores: 1 };

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.hidden = true; }, 1800);
  }

  function isNativeApp() {
    try { return !!(window.KonuKalesi && window.KonuKalesi.exitApp); }
    catch (e) { return false; }
  }

  function tryExitApp() {
    if (isNativeApp()) {
      window.KonuKalesi.exitApp();
      return;
    }
    try { window.close(); } catch (e) {}
    toast("Sekmeyi kapatabilirsin");
  }

  function logoutToAuth() {
    window.KKAuth.logout();
    window.KKSchool.setSession(null);
    applySession();
    state.name = "";
    state.username = "";
    show("auth");
    toast("Hesaptan çıkıldı");
    if (isNativeApp()) {
      setTimeout(() => {
        try { window.KonuKalesi.exitApp(); } catch (e) {}
      }, 350);
      return;
    }
    try { window.close(); } catch (e) {}
  }

  function fillClassSelect(sel, schoolCode, band, selected) {
    if (!sel) return;
    let list = window.KKSchool.listSchoolSections(schoolCode, band);
    // Kademe filtresi boşsa okuldaki tüm kodları göster
    if (!list.length && schoolCode) {
      list = window.KKSchool.listSchoolSections(schoolCode, null);
    }
    sel.innerHTML = "";
    const empty = document.createElement("option");
    empty.value = "";
    if (!schoolCode) {
      empty.textContent = "Önce okul seç";
      sel.appendChild(empty);
      return;
    }
    if (!list.length) {
      empty.textContent = "Bu okulda sınıf kodu yok";
      sel.appendChild(empty);
      return;
    }
    empty.textContent = "Sınıf kodu seç";
    sel.appendChild(empty);
    list.forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s;
      opt.textContent = s;
      if (selected && String(selected).toUpperCase() === s) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  function fillRegSchoolSelect() {
    const sel = $("reg-school");
    if (!sel) return;
    const schools = window.KKSchool.listSchools();
    sel.innerHTML = "";
    if (!schools.length) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "Henüz okul yok (öğretmen tanımlamalı)";
      sel.appendChild(opt);
      return;
    }
    schools.forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s.code;
      opt.textContent = s.name + (s.city ? " · " + s.city : "") + " (" + s.code + ")";
      sel.appendChild(opt);
    });
    refreshRegClassSelect();
  }

  function refreshRegClassSelect() {
    const schoolCode = $("reg-school") && $("reg-school").value;
    const band = $("reg-band") && $("reg-band").value;
    fillClassSelect($("reg-classno"), schoolCode, band, null);
  }

  function fillAccountForm() {
    const u = window.KKAuth.currentUser();
    if (!u || u.role !== "teacher") return;
    if ($("acc-user")) $("acc-user").value = u.username;
    if ($("acc-role")) $("acc-role").value = "Öğretmen";
    if ($("acc-nick")) $("acc-nick").value = u.nick || u.username;
    if ($("acc-subject")) $("acc-subject").value = u.subject || "math";
    if ($("acc-pass")) $("acc-pass").value = "";
  }

  function openClassCreateModal() {
    const u = window.KKAuth.currentUser();
    if (!u || u.role !== "teacher") {
      toast("Öğretmen hesabı gerekli");
      return;
    }
    if (!window.KKSchool.getSelectedSchool()) {
      toast("Önce okul seç");
      openSchoolModal();
      return;
    }
    if (!u.subject) {
      toast("Hesap ayarlarından ders seç");
      show("account");
      return;
    }
    const dlg = $("class-create-dialog");
    if (!dlg) return;
    if ($("t-band")) $("t-band").value = "";
    fillGradeSelect($("t-grade"), "", null, true);
    fillTeacherSectionSelect("", "");
    if ($("class-create-note")) {
      $("class-create-note").textContent =
        "Ders: " + subjectLabel(u.subject) + " (hesabınızdan). Kademe, sınıf ve şube seçin.";
    }
    dlg.hidden = false;
    dlg.classList.add("is-on");
  }

  function closeClassCreateModal() {
    const dlg = $("class-create-dialog");
    if (!dlg) return;
    dlg.hidden = true;
    dlg.classList.remove("is-on");
  }

  function classCreateDialogOpen() {
    const dlg = $("class-create-dialog");
    return !!(dlg && !dlg.hidden);
  }

  function confirmOpen() {
    return !$("confirm-dialog").hidden;
  }

  function closeConfirm(yes) {
    const dlg = $("confirm-dialog");
    dlg.hidden = true;
    dlg.classList.remove("is-on");
    const cb = state.confirmYes;
    state.confirmYes = null;
    if (yes && cb) cb();
    else if (state.screen === "game") resumeTimer();
  }

  function openConfirm(msg, onYes) {
    $("confirm-msg").textContent = msg;
    state.confirmYes = onYes;
    const dlg = $("confirm-dialog");
    dlg.hidden = false;
    dlg.classList.add("is-on");
    if (state.screen === "game") pauseTimer();
  }

  function askQuitGame() {
    if (state.screen !== "game") return;
    if (confirmOpen()) return;
    openConfirm("Çıkmak istiyor musun?", quitGame);
  }

  function quitGame() {
    state.playToken += 1;
    stopTimer();
    state.pendingAlertId = null;
    goAfterPlay();
  }

  function goAfterPlay() {
    if (state.mode === "homework" || state.mode === "race" || state.mode === "duo") {
      show("student");
      return;
    }
    show("home");
  }

  function sessionReturnScreen() {
    const s = window.KKSchool && window.KKSchool.getSession();
    if (!s) return "home";
    if (s.role === "student") return "student";
    if (s.role === "teacher") return "teacher-dash";
    return "home";
  }

  function applySession() {
    const s = window.KKSchool && window.KKSchool.getSession();
    if (!s) {
      state.role = null;
      state.name = "";
      state.classCode = "";
      return;
    }
    state.role = s.role;
    state.name = s.nick || "";
    state.classCode = s.classCode || "";
    state.studentId = s.studentId || "";
    state.band = s.band || "ortaokul";
    const cls = window.KKSchool.getClass(state.classCode);
    if (cls) {
      state.week = cls.activeWeek || 1;
      if (!s.band) state.band = cls.band;
    }
  }

  function requireAuth(target) {
    const user = window.KKAuth && window.KKAuth.currentUser();
    if (!user) {
      if (state.screen !== "auth") {
        state.screen = "auth";
        Object.entries(screens).forEach(([key, el]) => {
          if (el) el.classList.toggle("is-on", key === "auth");
        });
        try { history.replaceState({ screen: "auth" }, ""); } catch (e) {}
      }
      return false;
    }
    state.username = user.username;
    if (!state.name) state.name = user.nick || user.username;
    return true;
  }

  function requireSchool(target) {
    if (AUTH_FREE[target]) return true;
    const u = window.KKAuth.currentUser();
    if (u && u.role === "student") {
      if (target === "home" || target === "subject" || target === "account" ||
          target === "game" || target === "result" || target === "student" ||
          target === "student-login") {
        return true;
      }
    }
    return !!(window.KKSchool && window.KKSchool.getSelectedSchool());
  }

  function schoolLabel(school) {
    if (!school) return "";
    return school.name + " · " + school.code + (school.city ? " · " + school.city : "");
  }

  function schoolDialogOpen() {
    const dlg = $("school-dialog");
    return !!(dlg && !dlg.hidden);
  }

  function openSchoolModal() {
    const u = window.KKAuth.currentUser();
    if (u && u.role === "student") {
      toast("Okul tanımı yalnızca öğretmen içindir");
      return;
    }
    const dlg = $("school-dialog");
    if (!dlg) return;
    dlg.hidden = false;
    dlg.classList.add("is-on");
    renderSchoolScreen();
  }

  function closeSchoolModal() {
    const dlg = $("school-dialog");
    if (!dlg) return;
    dlg.hidden = true;
    dlg.classList.remove("is-on");
  }

  function goAfterAuth() {
    const u = window.KKAuth.currentUser();
    if (u && u.role === "student") {
      if (u.schoolCode) window.KKSchool.selectSchool(u.schoolCode);
      show("home");
      return;
    }
    show("home");
    if (!window.KKSchool.getSelectedSchool()) openSchoolModal();
  }

  function renderSchoolScreen() {
    const u = window.KKAuth.currentUser();
    if (u && u.role === "student") {
      closeSchoolModal();
      toast("Okul tanımı yalnızca öğretmen içindir");
      return;
    }
    const school = window.KKSchool.getSelectedSchool();
    const box = $("school-current-box");
    const secBox = $("school-sections-box");
    if (box) box.hidden = !school;
    if (secBox) secBox.hidden = !school;
    if (school && $("school-current-line")) {
      $("school-current-line").textContent = schoolLabel(school);
    }
    renderTeacherSchoolSettings();
    fillSectionSelect($("school-sections"), { selected: [] });
    const createForm = $("school-create-form");
    if (createForm) createForm.hidden = false;
    const list = $("school-list");
    if (!list) return;
    const schools = window.KKSchool.listSchools();
    if (!schools.length) {
      list.innerHTML = '<div class="q-item"><p>Henüz okul yok.</p></div>';
      return;
    }
    list.innerHTML = "";
    schools.forEach((s) => {
      const row = document.createElement("div");
      row.className = "q-item";
      const selected = school && school.code === s.code;
      const secs = (s.sections || []).length
        ? " · " + s.sections.slice(0, 6).join(", ") + (s.sections.length > 6 ? "…" : "")
        : " · şube yok";
      row.innerHTML = `<p><strong>${escapeHtml(s.name)}</strong> · ${escapeHtml(s.code)}` +
        (s.city ? " · " + escapeHtml(s.city) : "") +
        escapeHtml(secs) +
        (s.isDemo ? " · demo" : "") +
        (selected ? " · seçili" : "") + `</p>`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-ghost";
      btn.textContent = selected ? "Seçili" : "Seç";
      btn.disabled = !!selected;
      btn.addEventListener("click", () => {
        const res = window.KKSchool.selectSchool(s.code);
        if (!res.ok) {
          toast(res.error);
          return;
        }
        toast(res.school.name + " seçildi");
        renderSchoolScreen();
        if ($("home-school-line") && state.screen === "home") {
          $("home-school-line").textContent = "Okul: " + schoolLabel(res.school);
        }
      });
      row.appendChild(btn);
      list.appendChild(row);
    });
  }

  function show(name, fromPop) {
    if (name === "school") {
      if (!requireAuth("home")) return;
      show("home", true);
      openSchoolModal();
      if (!fromPop) {
        try { history.pushState({ screen: "home", schoolModal: true }, ""); } catch (e) {}
      }
      return;
    }
    if (!AUTH_FREE[name] && !requireAuth(name)) {
      return;
    }
    const user = window.KKAuth && window.KKAuth.currentUser();
    if (user && user.role === "teacher" && (name === "student-login" || name === "student")) {
      toast("Öğretmen hesabı ile öğrenci paneli açılamaz");
      name = "home";
    }
    if (user && user.role === "student" && (name === "teacher-login" || name === "teacher-dash" || name === "account")) {
      if (name === "account") toast("Hesap ayarları yalnızca öğretmen içindir");
      else toast("Öğrenci hesabı ile öğretmen paneli açılamaz");
      name = "home";
    }
    if (!AUTH_FREE[name] && !requireSchool(name)) {
      name = "home";
      Object.entries(screens).forEach(([key, el]) => {
        if (el) el.classList.toggle("is-on", key === name);
      });
      state.screen = name;
      openSchoolModal();
      if (!fromPop) {
        try { history.pushState({ screen: name }, ""); } catch (e) {}
      }
      return;
    }
    closeSchoolModal();
    if (state.screen === "game" && name !== "game") stopTimer();
    state.screen = name;
    Object.entries(screens).forEach(([key, el]) => {
      if (el) el.classList.toggle("is-on", key === name);
    });
    if (name === "account") fillAccountForm();
    if (name === "register") {
      syncRegStudentFields();
      fillRegSchoolSelect();
    }
    if (name === "home") {
      const u = window.KKAuth.currentUser();
      if ($("home-user-line") && u) {
        $("home-user-line").textContent = "@" + u.username + " · " + (u.role === "teacher" ? "Öğretmen" : "Öğrenci");
      }
      const school = window.KKSchool.getSelectedSchool();
      if ($("home-school-line")) {
        if (u && u.role === "student") {
          const sc = u.schoolCode ? window.KKSchool.getSchool(u.schoolCode) : null;
          $("home-school-line").textContent =
            (sc ? sc.name : (u.schoolCode || "Okul")) +
            (u.classNo ? " · " + u.classNo : "") +
            (u.studentNo ? " · No " + u.studentNo : "") +
            (u.band ? " · " + bandLabel(u.band) : "");
        } else {
          $("home-school-line").textContent = school
            ? "Okul: " + schoolLabel(school)
            : "Okul seçilmedi";
        }
      }
      updateHomeRoleButtons(u);
    }
    if (name === "teacher-login") {
      const school = window.KKSchool.getSelectedSchool();
      if ($("teacher-school-note")) {
        $("teacher-school-note").textContent = school
          ? "Sınıflar şuna bağlanır: " + schoolLabel(school)
          : "Önce okul seçin.";
      }
      fillTeacherOpenCodes();
    }
    if (name === "student") renderStudentPanel();
    if (name === "teacher-dash") {
      renderTeacherDash();
      fillGenSettingsForm();
      renderTeacherList();
      showTeacherPanel("ozet");
      fillCurriculumList();
      fillHomeworkTopics();
    }
    if (name === "scores") renderScores();
    if (!fromPop) {
      try {
        if (name === "auth") history.replaceState({ screen: name }, "");
        else history.pushState({ screen: name }, "");
      } catch (e) {}
    }
  }

  function fillTeacherOpenCodes() {
    const school = window.KKSchool.getSelectedSchool();
    const list = school ? (window.KKSchool.listClassesForSchool(school.code) || []) : [];

    function fillSel(sel, emptyNoSchool, emptyNoList, emptyPick) {
      if (!sel) return;
      const prev = sel.value;
      sel.innerHTML = "";
      const empty = document.createElement("option");
      empty.value = "";
      if (!school) {
        empty.textContent = emptyNoSchool;
        sel.appendChild(empty);
        return;
      }
      if (!list.length) {
        empty.textContent = emptyNoList;
        sel.appendChild(empty);
        return;
      }
      empty.textContent = emptyPick;
      sel.appendChild(empty);
      list.forEach((c) => {
        const opt = document.createElement("option");
        opt.value = c.code;
        const bits = [c.code];
        if (c.section) bits.push(c.section);
        bits.push(subjectLabel(c.subject || "math"));
        bits.push(bandLabel(c.band) + " " + (c.gradeLevel || "") + ".");
        opt.textContent = bits.join(" · ");
        if (prev && prev === c.code) opt.selected = true;
        sel.appendChild(opt);
      });
    }

    fillSel($("t-open-code"), "Önce okul seç", "Henüz açılmış sınıf kodu yok", "Sınıf kodu seç");
    fillSel($("t-cancel-code"), "Önce okul seç", "İptal edilecek kod yok", "İptal edilecek kodu seç");
  }

  function loadCustom() {
    try { return JSON.parse(localStorage.getItem(STORAGE_Q) || "[]"); }
    catch { return []; }
  }

  function saveCustom(list) {
    localStorage.setItem(STORAGE_Q, JSON.stringify(list));
  }

  function loadGenerated() {
    try { return window.KKGenerator ? window.KKGenerator.loadCache() : []; }
    catch (e) { return []; }
  }

  function loadLocalScores() {
    try { return JSON.parse(localStorage.getItem(STORAGE_SCORES) || "[]"); }
    catch { return []; }
  }

  function saveLocalScore(entry) {
    const list = loadLocalScores();
    list.unshift(entry);
    localStorage.setItem(STORAGE_SCORES, JSON.stringify(list.slice(0, 20)));
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function hashSeed(str) {
    let h = 2166136261;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function seededShuffle(arr, seedStr) {
    const a = arr.slice();
    let s = hashSeed(seedStr) || 1;
    const rand = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function isAssignedMode(mode) {
    return mode === "homework" || mode === "race" || mode === "duo";
  }

  function studentShuffleKey() {
    return [
      state.classCode || "",
      state.studentId || "",
      state.name || "",
      state.mode || "",
      state.homeworkId || "",
      state.raceId || "",
      state.duoRaceId || ""
    ].join("|");
  }

  function buzz(pattern) {
    if (navigator.vibrate) navigator.vibrate(pattern);
  }

  function subjectLabel(s) {
    if (s === "mix") return "Karışık";
    if (window.KKCurriculum) return window.KKCurriculum.subjectLabel(s) || "Karışık";
    if (s === "math") return "Matematik";
    if (s === "tr") return "Türkçe";
    if (s === "fen") return "Fen";
    if (s === "en") return "İngilizce";
    return "Karışık";
  }

  function subjectShort(s) {
    if (s === "math") return "Mat";
    if (s === "tr") return "Tr";
    if (s === "fen") return "Fen";
    if (s === "en") return "En";
    return "Kar";
  }

  function bandLabel(b) {
    if (window.KKCurriculum && window.KKCurriculum.bandLabel) {
      return window.KKCurriculum.bandLabel(b);
    }
    const hit = window.KKCurriculum && window.KKCurriculum.bands().find((x) => x.id === b);
    return hit ? hit.label : b;
  }

  function fillGradeSelect(selectEl, band, selected, withEmpty) {
    if (!selectEl || !window.KKCurriculum) return;
    const grades = band ? window.KKCurriculum.gradesForBand(band) : [];
    let html = withEmpty || !band ? '<option value="">Sınıf seç</option>' : "";
    html += grades.map((g) =>
      `<option value="${g}"${Number(selected) === g ? " selected" : ""}>${g}. sınıf</option>`
    ).join("");
    selectEl.innerHTML = html;
  }

  function fillTeacherSectionSelect(band, grade) {
    const sel = $("t-section");
    if (!sel) return;
    const school = window.KKSchool.getSelectedSchool();
    sel.innerHTML = '<option value="">Şube seç</option>';
    if (!school) return;
    let list = window.KKSchool.listSchoolSections(school.code, band || null);
    if (grade) {
      const g = String(grade);
      list = list.filter((s) => String(s).startsWith(g));
    }
    list.forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s;
      opt.textContent = s;
      sel.appendChild(opt);
    });
  }

  function classMetaText(c) {
    if (!c) return "";
    const school = c.schoolCode ? window.KKSchool.getSchool(c.schoolCode) : window.KKSchool.getSelectedSchool();
    const schoolBit = school ? school.name + " · " : "";
    const ders = subjectLabel(c.subject || "math");
    const kademe = bandLabel(c.band);
    const sinif = (c.gradeLevel || "?") + ". sınıf";
    const sec = c.section ? " · Şube " + c.section : (c.room ? " · " + c.room : "");
    return schoolBit + ders + " · " + kademe + " " + sinif + sec;
  }

  function weekTopicText(band, week, subject) {
    const t = window.KKCurriculum && window.KKCurriculum.getTopic(band, week, subject);
    if (!t) return "";
    return t.title + " — " + t.goal;
  }

  function makeStars() {
    const box = $("stars");
    if (!box || box.childElementCount) return;
    for (let i = 0; i < 48; i++) {
      const s = document.createElement("span");
      s.className = "star";
      s.style.left = Math.random() * 100 + "%";
      s.style.top = Math.random() * 70 + "%";
      s.style.opacity = 0.25 + Math.random() * 0.7;
      s.style.width = s.style.height = (1 + Math.random() * 2) + "px";
      box.appendChild(s);
    }
  }

  function hearts() {
    const el = $("hud-hearts");
    el.innerHTML = "";
    for (let i = 0; i < MAX_HP; i++) {
      const h = document.createElement("span");
      h.className = "heart" + (i < state.hp ? "" : " is-empty");
      h.textContent = "♥";
      el.appendChild(h);
    }
  }

  function stopTimer() {
    clearInterval(state.timer);
    state.timer = null;
  }

  function setTimerVisual() {
    $("timer-num").textContent = Math.max(0, Math.ceil(state.time));
    const fg = $("timer-fg");
    const p = state.time / SECONDS;
    fg.style.strokeDashoffset = String(state.circumference * (1 - p));
    fg.style.stroke = state.time <= 5 ? "#e85d4c" : "#f4c95d";
  }

  function startTimer(from) {
    stopTimer();
    const total = from == null ? SECONDS : from;
    state.pausedLeft = total;
    state.time = total;
    setTimerVisual();
    const t0 = Date.now();
    state.timerStarted = t0;
    state.timer = setInterval(() => {
      state.time = Math.max(0, total - (Date.now() - t0) / 1000);
      state.pausedLeft = state.time;
      setTimerVisual();
      if (state.time <= 0) {
        stopTimer();
        resolve(-1);
      }
    }, 80);
  }

  function pauseTimer() {
    if (!state.timer) return;
    stopTimer();
  }

  function resumeTimer() {
    if (state.screen !== "game" || state.locked) return;
    if (state.pausedLeft <= 0) return;
    startTimer(state.pausedLeft);
  }

  function saveGenSettingsFromForm() {
    if (!window.KKGenerator) return;
    const s = window.KKGenerator.loadSettings();
    s.auto = !!$("t-auto").checked;
    s.apiKey = ($("t-api").value || "").trim();
    window.KKGenerator.saveSettings(s);
  }

  function fillGenSettingsForm() {
    if (!window.KKGenerator || !$("t-auto")) return;
    const s = window.KKGenerator.loadSettings();
    $("t-auto").checked = s.auto !== false;
    $("t-api").value = s.apiKey || "";
    const st = $("t-settings-status");
    if (st) {
      st.textContent = window.KKGenerator.isOnline()
        ? (s.apiKey ? "İnternet var · Gemini hazır" : "İnternet var · yerel üretim")
        : "Çevrimdışı · yerel üretim";
    }
  }

  function standardSectionOptions() {
    const letters = ["A", "B", "C", "D", "E", "F"];
    const out = [];
    for (let g = 1; g <= 12; g++) {
      letters.forEach((L) => out.push(g + "-" + L));
    }
    return out;
  }

  function fillSectionSelect(sel, opts) {
    opts = opts || {};
    if (!sel) return;
    const exclude = new Set((opts.exclude || []).map((x) => String(x).toUpperCase()));
    const selected = new Set((opts.selected || []).map((x) => String(x).toUpperCase()));
    const multi = !!sel.multiple;
    sel.innerHTML = "";
    if (!multi) {
      const empty = document.createElement("option");
      empty.value = "";
      empty.textContent = opts.emptyLabel || "Şube seç";
      sel.appendChild(empty);
    }
    standardSectionOptions().forEach((code) => {
      if (exclude.has(code)) return;
      const opt = document.createElement("option");
      opt.value = code;
      opt.textContent = code;
      if (selected.has(code)) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  function selectedMultiValues(sel) {
    if (!sel) return [];
    return Array.from(sel.selectedOptions || []).map((o) => o.value).filter(Boolean);
  }

  function renderTeacherSchoolSettings() {
    const school = window.KKSchool.getSelectedSchool();
    if ($("td-school-name")) $("td-school-name").value = school ? school.name : "";
    if ($("td-school-city")) $("td-school-city").value = school ? (school.city || "") : "";
    if ($("td-school-code-line")) {
      $("td-school-code-line").textContent = school
        ? "Okul kodu: " + school.code + " · öğrenciler kayıtta bu okulu görür"
        : "Önce okul seç / oluştur";
    }
    const defined = $("td-sections-defined");
    if (!school) {
      if (defined) {
        defined.innerHTML = '<option value="">Okul seçilmedi</option>';
      }
      fillSectionSelect($("td-section-new"), { emptyLabel: "Şube seç" });
      return;
    }
    const sections = window.KKSchool.listSchoolSections(school.code);
    fillSectionSelect($("td-section-new"), {
      exclude: sections,
      emptyLabel: sections.length ? "Eklenecek şube seç" : "Şube seç"
    });
    if (defined) {
      defined.innerHTML = "";
      if (!sections.length) {
        defined.innerHTML = '<option value="">Henüz sınıf kodu yok — aşağıdan ekle</option>';
      } else {
        sections.forEach((sec) => {
          const opt = document.createElement("option");
          opt.value = sec;
          opt.textContent = sec;
          defined.appendChild(opt);
        });
      }
    }
  }

  function showTeacherPanel(id) {
    const panelId = id || "ozet";
    document.querySelectorAll("[data-td-panel]").forEach((btn) => {
      btn.classList.toggle("is-on", btn.getAttribute("data-td-panel") === panelId);
    });
    document.querySelectorAll("[data-td-panel-body]").forEach((panel) => {
      const on = panel.getAttribute("data-td-panel-body") === panelId;
      panel.classList.toggle("is-on", on);
      panel.hidden = !on;
    });
    if (panelId === "ayarlar") {
      fillGenSettingsForm();
    }
    if (panelId === "manuel") {
      renderTeacherList();
      fillManuelTopics();
    }
    if (panelId === "banka") fillCurriculumList();
    if (panelId === "odev") {
      fillHomeworkTopics();
      renderHomeworkList();
    }
    if (panelId === "ogrenciler") {
      fillStudentSectionSelect();
      renderRegisteredStudents();
    }
  }

  function fillStudentSectionSelect() {
    const sel = $("td-st-section");
    if (!sel) return;
    const cls = window.KKSchool.getClass(state.classCode);
    const schoolCode = (cls && cls.schoolCode) || window.KKSchool.getSelectedSchoolCode();
    const prev = sel.value || (cls && cls.section) || "";
    const sections = window.KKSchool.listSchoolSections(schoolCode) || [];
    sel.innerHTML = "";
    const empty = document.createElement("option");
    empty.value = "";
    empty.textContent = sections.length ? "Derslik / şube seç" : "Okulda şube tanımı yok";
    sel.appendChild(empty);
    sections.forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s;
      opt.textContent = s;
      if (prev && String(prev).toUpperCase() === s) opt.selected = true;
      sel.appendChild(opt);
    });
    if ($("td-room-info")) {
      $("td-room-info").textContent = schoolCode
        ? "Okul kodu " + schoolCode + " · şube seçince kayıtlı öğrenciler gelir"
        : "Önce okul seçili olmalı";
    }
  }

  function renderRegisteredStudents() {
    const sel = $("td-students-reg");
    const meta = $("td-st-reg-meta");
    if (!sel) return;
    const section = $("td-st-section") && $("td-st-section").value;
    const cls = window.KKSchool.getClass(state.classCode);
    const schoolCode = (cls && cls.schoolCode) || window.KKSchool.getSelectedSchoolCode();
    sel.innerHTML = "";
    if (!section) {
      sel.innerHTML = '<option value="">Önce derslik / şube seç</option>';
      if (meta) meta.textContent = "";
      return;
    }
    const users = (window.KKAuth.listStudentsBySection && window.KKAuth.listStudentsBySection(schoolCode, section)) || [];
    if (!users.length) {
      sel.innerHTML = '<option value="">Bu şubede sisteme kayıtlı öğrenci yok</option>';
      if (meta) meta.textContent = section + " · 0 öğrenci";
      return;
    }
    const inClass = new Set((cls && cls.students || []).map((s) => String(s.nick || "").toLowerCase()));
    users.forEach((u) => {
      const opt = document.createElement("option");
      opt.value = u.username;
      const bits = [u.nick || u.username];
      if (u.studentNo) bits.push("No " + u.studentNo);
      bits.push("@" + u.username);
      if (inClass.has(String(u.nick || u.username).toLowerCase())) bits.push("· sınıfta");
      opt.textContent = bits.join(" · ");
      sel.appendChild(opt);
    });
    if (meta) meta.textContent = section + " · " + users.length + " kayıtlı öğrenci";
  }

  function syncRegisteredStudentsToClass(usernames) {
    const section = $("td-st-section") && $("td-st-section").value;
    const cls = window.KKSchool.getClass(state.classCode);
    const schoolCode = (cls && cls.schoolCode) || window.KKSchool.getSelectedSchoolCode();
    if (!section || !state.classCode) {
      toast("Önce şube seç");
      return 0;
    }
    const users = (window.KKAuth.listStudentsBySection && window.KKAuth.listStudentsBySection(schoolCode, section)) || [];
    const want = usernames && usernames.length
      ? users.filter((u) => usernames.includes(u.username))
      : users;
    let ok = 0;
    want.forEach((u) => {
      const res = window.KKSchool.addStudent(state.classCode, {
        nick: u.nick || u.username,
        classNo: section,
        studentCode: u.studentNo || "",
        room: (cls && (cls.section || cls.room)) || section
      });
      if (res.ok) ok += 1;
      else if (res.error && /zaten/.test(res.error)) ok += 1;
    });
    return ok;
  }

  function bankQuestions(subject) {
    if (!state.classCode || !window.KKSchool) return [];
    const week = state.playWeek || state.week;
    if (subject === "mix") {
      return ["math", "tr", "fen", "en"].flatMap((sub) =>
        window.KKSchool.getBank(state.classCode, week, sub)
      );
    }
    return window.KKSchool.getBank(state.classCode, week, subject);
  }

  function allQuestions(subject) {
    const base = window.KK_DEFAULT_QUESTIONS.concat(loadCustom()).concat(loadGenerated());
    const bank = bankQuestions(subject);
    return base.concat(bank);
  }

  async function prepareDeck(subject) {
    let pool = allQuestions(subject).filter((q) => subject === "mix" || q.subject === subject);
    const assigned = isAssignedMode(state.mode);
    const settings = window.KKGenerator ? window.KKGenerator.loadSettings() : { auto: true };
    const topic = (state.bankTopic && (state.bankTopic.goal || state.bankTopic.title))
      || weekTopicText(state.band, state.playWeek || state.week, subject === "mix" ? "math" : subject);
    // Ödev / yarışma / düelloda aynı havuz kalsın; yalnızca sıra öğrenciye göre değişsin
    if (!assigned && settings.auto !== false && window.KKGenerator) {
      try {
        const result = await window.KKGenerator.refresh(subject, 14, {
          grade: state.band,
          weekTopic: topic
        });
        pool = pool.concat(result.questions || []);
      } catch (e) { /* yerel */ }
    }
    const unique = [];
    const seen = new Set();
    const ordered = assigned
      ? seededShuffle(pool, "pool|" + studentShuffleKey() + "|" + subject)
      : shuffle(pool);
    ordered.forEach((q) => {
      if (!q || !q.q || seen.has(q.q)) return;
      seen.add(q.q);
      unique.push(q);
    });
    return unique;
  }

  async function startGame(subject, opts) {
    opts = opts || {};
    state.playToken += 1;
    const token = state.playToken;
    state.subject = subject;
    state.mode = opts.mode || "play";
    state.raceId = opts.raceId || null;
    state.homeworkId = opts.homeworkId || null;
    state.duoRaceId = opts.duoRaceId || null;
    state.pendingAlertId = opts.alertId || null;
    state.wavesTarget = opts.waves || WAVES_DEFAULT;
    state.playWeek = opts.week || (state.bankTopic && state.bankTopic.week) || state.week;
    if (opts.topicTitle) {
      state.bankTopic = {
        title: opts.topicTitle,
        goal: opts.topicTitle,
        label: opts.topicTitle,
        week: state.playWeek
      };
    }
    state.hp = MAX_HP;
    state.score = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.wave = 0;
    state.correct = 0;
    state.wrong = 0;
    if (!state.name) state.name = "Oyuncu";
    toast("Sorular hazırlanıyor…");
    const pool = await prepareDeck(subject);
    if (token !== state.playToken) return;
    if (isAssignedMode(state.mode)) {
      // Aynı ödev/yarışmada her öğrenci farklı sıra; aynı öğrenci aynı sırayı görür
      state.deck = seededShuffle(pool, "deck|" + studentShuffleKey()).slice(0, state.wavesTarget);
    } else {
      state.deck = shuffle(pool).slice(0, state.wavesTarget);
    }
    if (state.deck.length === 0) {
      toast("Bu konuda soru yok");
      return;
    }
    $("hud-name").textContent = state.name;
    show("game");
    nextWave();
  }

  function nextWave() {
    if (state.screen !== "game") return;
    if (state.hp <= 0 || state.wave >= state.deck.length) {
      endGame();
      return;
    }
    state.current = state.deck[state.wave];
    state.wave += 1;
    state.locked = false;
    $("hud-wave").textContent = state.wave + " / " + state.deck.length;
    $("hud-score").textContent = String(state.score);
    $("hud-combo").textContent = state.combo >= 2 ? "Seri ×" + state.combo : "";
    hearts();
    const castle = $("castle");
    castle.classList.toggle("is-hurt", state.hp <= 2);
    $("q-subject").textContent = subjectLabel(state.current.subject);
    $("q-text").textContent = state.current.q;
    const order = isAssignedMode(state.mode)
      ? seededShuffle([0, 1, 2, 3], "ans|" + studentShuffleKey() + "|" + state.current.q)
      : shuffle([0, 1, 2, 3]);
    const box = $("answers");
    box.innerHTML = "";
    order.forEach((idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "answer";
      b.textContent = state.current.a[idx];
      b.addEventListener("click", () => resolve(idx));
      b.addEventListener("touchend", (ev) => {
        ev.preventDefault();
        resolve(idx);
      }, { passive: false });
      box.appendChild(b);
    });
    startTimer();
  }

  function resolve(choice) {
    if (state.locked) return;
    state.locked = true;
    stopTimer();
    const ok = state.current.ok;
    const buttons = [...$("answers").children];
    buttons.forEach((b) => {
      const isOk = b.textContent === state.current.a[ok];
      if (isOk) b.classList.add("is-ok");
      else if (choice !== -1 && b.textContent === state.current.a[choice]) b.classList.add("is-bad");
      else b.classList.add("is-dim");
    });

    if (choice === ok) {
      state.correct += 1;
      state.combo += 1;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      const timeBonus = Math.round(state.time * 5);
      const comboBonus = state.combo >= 2 ? 40 * (state.combo - 1) : 0;
      state.score += 100 + timeBonus + comboBonus;
      buzz(20);
    } else {
      state.wrong += 1;
      state.combo = 0;
      state.hp -= 1;
      const castle = $("castle");
      castle.classList.add("is-hit");
      castle.classList.toggle("is-hurt", state.hp <= 2);
      setTimeout(() => castle.classList.remove("is-hit"), 380);
      buzz([40, 40, 60]);
    }
    hearts();
    $("hud-score").textContent = String(state.score);
    $("hud-combo").textContent = state.combo >= 2 ? "Seri ×" + state.combo : "";
    const token = state.playToken;
    setTimeout(() => {
      if (state.playToken !== token || state.screen !== "game") return;
      nextWave();
    }, 850);
  }

  function endGame() {
    stopTimer();
    const survived = state.hp > 0;
    $("castle").classList.toggle("is-win", survived);
    $("result-kicker").textContent = state.mode === "race"
      ? (survived ? "Yarışma tamam" : "Yarışma bitti")
      : state.mode === "duo"
        ? (survived ? "Düello tamam" : "Düello bitti")
      : state.mode === "homework"
        ? (survived ? "Ödev tamam" : "Ödev bitti")
      : (survived ? "Kale ayakta" : "Kale düştü");
    $("result-title").textContent = survived ? "Tebrikler, " + state.name : "Bir dahaki sefere";
    $("result-score").textContent = String(state.score);
    $("stat-ok").textContent = String(state.correct);
    $("stat-bad").textContent = String(state.wrong);
    $("stat-combo").textContent = String(state.maxCombo);

    saveLocalScore({
      name: state.name,
      score: state.score,
      subject: state.subject,
      ok: state.correct,
      date: new Date().toISOString()
    });

    if (state.classCode && window.KKSchool) {
      window.KKSchool.addScore({
        classCode: state.classCode,
        nick: state.name,
        studentId: state.studentId,
        subject: state.subject,
        score: state.score,
        ok: state.correct,
        wrong: state.wrong,
        mode: state.mode,
        raceId: state.raceId,
        duoRaceId: state.duoRaceId,
        homeworkId: state.homeworkId,
        week: state.playWeek || state.week
      });
      if (state.pendingAlertId && state.studentId) {
        window.KKSchool.dismissAlert(state.classCode, state.studentId, state.pendingAlertId);
        state.pendingAlertId = null;
      }
    }
    show("result");
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function renderScores() {
    const el = $("score-list");
    const list = loadLocalScores();
    if (!list.length) {
      el.innerHTML = '<li class="empty">Henüz skor yok</li>';
      return;
    }
    el.innerHTML = list.map((s, i) => {
      const when = new Date(s.date).toLocaleDateString("tr-TR");
      return `<li><span>${i + 1}. ${escapeHtml(s.name)} · ${subjectLabel(s.subject)} · ${when}</span><strong>${s.score}</strong></li>`;
    }).join("");
  }

  function renderTeacherList() {
    const list = loadCustom();
    const sel = $("q-list-select");
    const el = $("q-list");
    if (sel) {
      sel.innerHTML = "";
      if (!list.length) {
        sel.innerHTML = '<option value="">Henüz soru yok</option>';
      } else {
        list.forEach((q, i) => {
          const opt = document.createElement("option");
          opt.value = String(i);
          opt.textContent = subjectShort(q.subject) + " · " + String(q.q || "").slice(0, 60);
          sel.appendChild(opt);
        });
      }
    }
    if (el) {
      el.innerHTML = "";
      el.hidden = true;
    }
  }

  function fillManuelTopics() {
    const sel = $("t-topic");
    if (!sel) return;
    const cls = window.KKSchool.getClass(state.classCode);
    const subject = ($("t-subject") && $("t-subject").value) || (cls && cls.subject) || "math";
    const band = (cls && cls.band) || state.band || "ortaokul";
    const grade = cls && cls.gradeLevel;
    const topics = window.KKCurriculum.listTopicsForSubject(band, subject, grade);
    const prev = sel.value;
    sel.innerHTML = '<option value="">Konu seç / boş bırak</option>';
    topics.forEach((t) => {
      const opt = document.createElement("option");
      opt.value = t.id;
      opt.textContent = t.label || (t.weekTitle + " · " + t.title);
      if (prev && prev === t.id) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  function fillCurriculumList() {
    const sel = $("td-bank-topic");
    if (!sel) return;
    const cls = window.KKSchool.getClass(state.classCode);
    if (!cls) return;
    const subject = ($("td-bank-subject") && $("td-bank-subject").value) || cls.subject || "math";
    if ($("td-bank-year-info")) {
      $("td-bank-year-info").textContent =
        bandLabel(cls.band) + " · " + (cls.gradeLevel || "") + ". sınıf · " + subjectLabel(subject);
    }
    const topics = window.KKCurriculum.listTopicsForSubject(cls.band, subject, cls.gradeLevel);
    const prev = (state.bankTopic && state.bankTopic.id) || ($("td-bank-topic-id") && $("td-bank-topic-id").value) || "";
    sel.innerHTML = "";
    const empty = document.createElement("option");
    empty.value = "";
    empty.textContent = topics.length ? "Müfredat konusu seç" : "Bu ders için müfredat yok";
    sel.appendChild(empty);
    topics.forEach((t) => {
      const opt = document.createElement("option");
      opt.value = t.id;
      opt.textContent = t.label || (t.weekTitle + " · " + t.title);
      opt.dataset.week = String(t.week || "");
      if (prev && prev === t.id) opt.selected = true;
      sel.appendChild(opt);
    });
    if (prev) {
      const hit = topics.find((t) => t.id === prev);
      if (hit) {
        state.bankTopic = hit;
        if ($("td-bank-topic-id")) $("td-bank-topic-id").value = hit.id;
        if ($("td-bank-selected")) $("td-bank-selected").textContent = "Seçili: " + (hit.label || hit.title);
      }
    }
  }

  function onBankTopicChange() {
    const sel = $("td-bank-topic");
    if (!sel || !sel.value) {
      state.bankTopic = null;
      if ($("td-bank-topic-id")) $("td-bank-topic-id").value = "";
      if ($("td-bank-selected")) $("td-bank-selected").textContent = "Seçili konu yok";
      return;
    }
    const cls = window.KKSchool.getClass(state.classCode);
    if (!cls) return;
    const subject = ($("td-bank-subject") && $("td-bank-subject").value) || cls.subject || "math";
    const topics = window.KKCurriculum.listTopicsForSubject(cls.band, subject, cls.gradeLevel);
    const hit = topics.find((t) => t.id === sel.value);
    if (!hit) return;
    state.bankTopic = hit;
    if ($("td-bank-topic-id")) $("td-bank-topic-id").value = hit.id;
    if ($("td-bank-selected")) $("td-bank-selected").textContent = "Seçili: " + (hit.label || hit.title);
  }

  function renderStudentNotifs() {
    const box = $("st-notifs");
    const banner = $("st-alert-banner");
    if (!box) return;
    const alerts = window.KKSchool.studentAlerts(state.classCode, state.studentId);
    if (!alerts.length) {
      box.innerHTML = '<div class="q-item"><p>Bekleyen bildirim yok.</p></div>';
      if (banner) banner.hidden = true;
      return;
    }
    if (banner) {
      banner.hidden = false;
      $("st-alert-text").textContent = alerts[0].title + (alerts.length > 1 ? " (+" + (alerts.length - 1) + ")" : "");
    }
    box.innerHTML = "";
    alerts.forEach((a) => {
      const row = document.createElement("div");
      row.className = "notif-item";
      row.innerHTML =
        `<p><strong>${escapeHtml(a.title)}</strong></p>` +
        `<p class="block-sub" style="margin:0">${escapeHtml(a.detail || "")}</p>` +
        `<div class="notif-actions"></div>`;
      const actions = row.querySelector(".notif-actions");
      const go = document.createElement("button");
      go.type = "button";
      go.className = "btn btn-gold";
      go.textContent = a.type === "homework" ? "Ödeve başla"
        : a.type === "race" ? "Yarışmaya katıl"
        : a.type === "duo" ? "Düelloya katıl"
        : "Aç";
      go.addEventListener("click", () => actOnAlert(a));
      const later = document.createElement("button");
      later.type = "button";
      later.className = "btn btn-ghost";
      later.textContent = "Beklet";
      later.addEventListener("click", () => toast("Bildirim listede kaldı"));
      actions.appendChild(go);
      actions.appendChild(later);
      box.appendChild(row);
    });
  }

  function actOnAlert(alert) {
    if (alert.type === "race") {
      const cls = window.KKSchool.getClass(state.classCode);
      if (!cls || !cls.race || !cls.race.active) {
        toast("Yarışma aktif değil");
        window.KKSchool.dismissAlert(state.classCode, state.studentId, alert.id);
        renderStudentPanel();
        return;
      }
      if (alert.refId && cls.race.id !== alert.refId) {
        toast("Bu yarışma bitti; bildirim kapatıldı");
        window.KKSchool.dismissAlert(state.classCode, state.studentId, alert.id);
        renderStudentPanel();
        return;
      }
      startGame(cls.race.subject, {
        mode: "race",
        raceId: cls.race.id,
        waves: cls.race.waves,
        week: cls.race.week || state.week,
        alertId: alert.id
      });
      return;
    }
    if (alert.type === "homework") {
      const hw = window.KKSchool.getHomework(state.classCode, alert.refId);
      if (!hw || hw.active === false) {
        toast("Ödev bulunamadı");
        window.KKSchool.dismissAlert(state.classCode, state.studentId, alert.id);
        renderStudentPanel();
        return;
      }
      startGame(hw.subject, {
        mode: "homework",
        homeworkId: hw.id,
        waves: hw.waves,
        topicTitle: hw.topicTitle,
        week: hw.week || state.week,
        alertId: alert.id
      });
      return;
    }
    if (alert.type === "duo") {
      const cls = window.KKSchool.getClass(state.classCode);
      const duo = cls && cls.duoRace;
      if (!duo || !duo.active) {
        toast("İkili yarışma aktif değil");
        window.KKSchool.dismissAlert(state.classCode, state.studentId, alert.id);
        renderStudentPanel();
        return;
      }
      if (alert.refId && duo.id !== alert.refId) {
        toast("Bu düello bitti");
        window.KKSchool.dismissAlert(state.classCode, state.studentId, alert.id);
        renderStudentPanel();
        return;
      }
      startGame(duo.subject, {
        mode: "duo",
        duoRaceId: duo.id,
        waves: duo.waves,
        alertId: alert.id
      });
      return;
    }
    window.KKSchool.dismissAlert(state.classCode, state.studentId, alert.id);
    renderStudentPanel();
  }

  function leaderListHtml(rows) {
    if (!rows || !rows.length) return '<li class="empty">Skor yok</li>';
    return rows.map((s) => {
      const tier = s.tier || "normal";
      const medal = tier === "gold" ? "🥇 " : tier === "silver" ? "🥈 " : tier === "bronze" ? "🥉 " : "";
      return `<li class="rank-${tier}"><span>${medal}${s.rank || ""}. ${escapeHtml(s.nick)}</span><strong>${s.score}</strong></li>`;
    }).join("");
  }

  function badgeChipsHtml(badges) {
    if (!badges || !badges.length) return '<span class="block-sub">Henüz rozet yok — oyna, sıralamaya gir.</span>';
    return badges.slice(0, 12).map((b) =>
      `<span class="badge-chip tier-${escapeHtml(b.tier || "normal")}">${escapeHtml(b.title)}</span>`
    ).join("");
  }

  function fillClassNoSelect(selectEl, classCode, includeAll) {
    if (!selectEl) return;
    const prev = selectEl.value;
    const fromStudents = window.KKSchool.listClassNumbers(classCode);
    const cls = window.KKSchool.getClass(classCode);
    const fromSchool = cls && cls.schoolCode
      ? window.KKSchool.listSchoolSections(cls.schoolCode)
      : window.KKSchool.listSchoolSections(window.KKSchool.getSelectedSchoolCode());
    const nums = Array.from(new Set([].concat(fromSchool || [], fromStudents || [])))
      .sort((a, b) => String(a).localeCompare(String(b), "tr", { numeric: true }));
    let html = includeAll ? '<option value="*">Tümü</option>' : "";
    if (!nums.length && !includeAll) {
      html = '<option value="">Önce okulda sınıf kodu tanımla (Ayarlar)</option>';
    } else {
      html += nums.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join("");
    }
    selectEl.innerHTML = html;
    if (prev && [...selectEl.options].some((o) => o.value === prev)) selectEl.value = prev;
  }

  function refreshClassNoPanels() {
    const code = state.classCode;
    if (!code) return;
    fillClassNoSelect($("td-ozet-classno"), code, true);
    fillClassNoSelect($("td-hw-classno"), code, true);
    fillClassNoSelect($("td-race-classno"), code, true);
    const ozetNo = ($("td-ozet-classno") && $("td-ozet-classno").value) || "*";
    const hwNo = ($("td-hw-classno") && $("td-hw-classno").value) || "*";
    const raceNo = ($("td-race-classno") && $("td-race-classno").value) || "*";
    renderStudentPickList($("td-ozet-students"), window.KKSchool.studentsByClassNo(code, ozetNo));
    renderStudentPickList($("td-hw-students"), window.KKSchool.studentsByClassNo(code, hwNo));
    renderStudentPickList($("td-race-students"), window.KKSchool.studentsByClassNo(code, raceNo));
    return "*";
  }

  function renderStudentPickList(el, students, emptyMsg) {
    if (!el) return;
    if (!students || !students.length) {
      el.innerHTML = `<div class="q-item"><p>${escapeHtml(emptyMsg || "Bu sınıfta öğrenci yok.")}</p></div>`;
      return;
    }
    el.innerHTML = students.map((s) =>
      `<div class="q-item"><p><strong>${escapeHtml(s.nick)}</strong>` +
      (s.classNo ? " · " + escapeHtml(s.classNo) : "") +
      (s.studentCode ? " · " + escapeHtml(s.studentCode) : "") +
      `</p></div>`
    ).join("");
  }

  function fillDuoStudentSelects(cls) {
    const filter = ($("td-race-classno") && $("td-race-classno").value) || "*";
    const students = filter && filter !== "*"
      ? window.KKSchool.studentsByClassNo(state.classCode, filter)
      : (cls.students || []);
    const opts = students.map((s) =>
      `<option value="${escapeHtml(s.id)}">${escapeHtml(s.nick)}${s.classNo ? " (" + escapeHtml(s.classNo) + ")" : ""}</option>`
    ).join("");
    const empty = '<option value="">Öğrenci seç</option>';
    if ($("td-duo-a")) $("td-duo-a").innerHTML = empty + opts;
    if ($("td-duo-b")) $("td-duo-b").innerHTML = empty + opts;
  }

  function fillHomeworkTopics() {
    const sel = $("td-hw-topic");
    if (!sel) return;
    const cls = window.KKSchool.getClass(state.classCode);
    if (!cls) return;
    const subject = ($("td-hw-subject") && $("td-hw-subject").value) || cls.subject || "math";
    const topics = window.KKCurriculum.listTopicsForSubject(cls.band, subject, cls.gradeLevel);
    sel.innerHTML = topics.map((t) =>
      `<option value="${t.id}" data-title="${escapeHtml(t.title)}" data-week="${t.week}">${escapeHtml(t.label)}</option>`
    ).join("") || '<option value="">Konu yok</option>';
  }

  function renderHomeworkList() {
    const el = $("td-hw-list");
    if (!el) return;
    const cls = window.KKSchool.getClass(state.classCode);
    const list = (cls && cls.homeworks) || [];
    if (!list.length) {
      el.innerHTML = '<div class="q-item"><p>Henüz ödev yok.</p></div>';
      return;
    }
    el.innerHTML = list.slice(0, 10).map((h) =>
      `<div class="q-item"><p><strong>${escapeHtml(h.title)}</strong> · ${escapeHtml(subjectLabel(h.subject))}` +
      (h.targetClassNo ? " · Sınıf " + escapeHtml(h.targetClassNo) : " · Tümü") +
      (h.topicTitle ? " · " + escapeHtml(h.topicTitle) : "") +
      `</p></div>`
    ).join("");
  }

  function renderStudentPanel() {
    applySession();
    const u = window.KKAuth.currentUser();
    const assigned = (window.KKAuth.getAssignedClassCodes && window.KKAuth.getAssignedClassCodes(u)) || [];
    const assignedBox = $("st-assigned-box");
    const assignedList = $("st-assigned-codes");
    if (assignedBox && assignedList) {
      if (assigned.length) {
        assignedBox.hidden = false;
        assignedList.innerHTML = "";
        assigned.forEach((code) => {
          const row = document.createElement("div");
          row.className = "q-item";
          const clsInfo = window.KKSchool.getClass(code);
          row.innerHTML = `<p><strong>${escapeHtml(code)}</strong>` +
            (clsInfo ? " · " + escapeHtml(subjectLabel(clsInfo.subject)) : "") +
            (clsInfo && clsInfo.section ? " · " + escapeHtml(clsInfo.section) : "") +
            `</p>`;
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn btn-gold";
          btn.textContent = state.classCode === code ? "Açık" : "Aç";
          btn.disabled = state.classCode === code;
          btn.addEventListener("click", () => {
            if (u && u.schoolCode) window.KKSchool.selectSchool(u.schoolCode);
            const res = window.KKSchool.joinClass(
              code,
              (u && (u.nick || u.username)) || state.name,
              (u && u.band) || "ortaokul",
              (u && u.studentNo) || "",
              (u && u.classNo) || ""
            );
            if (!res.ok) {
              toast(res.error);
              return;
            }
            applySession();
            toast("Kod " + code + " açıldı");
            renderStudentPanel();
          });
          row.appendChild(btn);
          assignedList.appendChild(row);
        });
      } else {
        assignedBox.hidden = true;
      }
    }

    // Atanan kod varsa ve oturum yoksa ilkini otomatik bağla
    if (!state.classCode && assigned.length && u) {
      if (u.schoolCode) window.KKSchool.selectSchool(u.schoolCode);
      const res = window.KKSchool.joinClass(
        assigned[0],
        u.nick || u.username,
        u.band || "ortaokul",
        u.studentNo || "",
        u.classNo || ""
      );
      if (res.ok) applySession();
    }

    const cls = state.classCode ? window.KKSchool.getClass(state.classCode) : null;
    if ($("st-hello")) {
      $("st-hello").textContent = "Merhaba, " + (state.name || (u && u.nick) || "Öğrenci");
    }
    const linkBox = $("st-link-box");
    if (!cls) {
      if ($("st-meta")) {
        const sc = u && u.schoolCode ? window.KKSchool.getSchool(u.schoolCode) : null;
        $("st-meta").textContent =
          (sc ? sc.name + " · " : "") +
          (u && u.classNo ? u.classNo : "Sınıf bağlı değil") +
          (u && u.studentNo ? " · No " + u.studentNo : "");
      }
      if (linkBox) linkBox.hidden = assigned.length > 0;
      if ($("st-notifs")) {
        $("st-notifs").innerHTML = assigned.length
          ? '<div class="q-item"><p>Yukarıdaki atanan kodlardan birini aç.</p></div>'
          : '<div class="q-item"><p>Henüz atanmış sınıf kodu yok. Öğretmen şubene kod oluşturunca burada görünür.</p></div>';
      }
      if ($("st-alert-banner")) $("st-alert-banner").hidden = true;
      if ($("st-race-box")) $("st-race-box").hidden = true;
      if ($("st-duo-box")) $("st-duo-box").hidden = true;
      return;
    }
    if (linkBox) linkBox.hidden = true;
    state.week = cls.activeWeek || 1;
    state.band = (u && u.band) || cls.band;
    const me = (cls.students || []).find((s) => s.id === state.studentId || s.nick === state.name);
    const myClassNo = (me && me.classNo) || (u && u.classNo) || "";
    if ($("st-meta")) {
      const sc = u && u.schoolCode ? window.KKSchool.getSchool(u.schoolCode) : null;
      $("st-meta").textContent =
        (sc ? sc.name + " · " : "") +
        "Kod " + cls.code +
        (myClassNo ? " · " + myClassNo : "") +
        (u && u.studentNo ? " · No " + u.studentNo : "");
    }
    renderStudentNotifs();

    const raceBox = $("st-race-box");
    const raceOk = cls.race && cls.race.active && (
      !cls.race.targetClassNo ||
      String(cls.race.targetClassNo).toLowerCase() === String(myClassNo).toLowerCase()
    );
    if (raceBox) {
      if (raceOk) {
        raceBox.hidden = false;
        $("st-race-title").textContent =
          cls.race.title + " · " + subjectLabel(cls.race.subject) + " · " + cls.race.waves + " soru";
      } else {
        raceBox.hidden = true;
      }
    }

    const duoBox = $("st-duo-box");
    const duo = cls.duoRace;
    const inDuo = duo && duo.active && (
      (duo.a && duo.a.nick === state.name) ||
      (duo.b && duo.b.nick === state.name) ||
      (duo.a && duo.a.id && duo.a.id === state.studentId) ||
      (duo.b && duo.b.id && duo.b.id === state.studentId)
    );
    if (duoBox) {
      if (inDuo) {
        duoBox.hidden = false;
        $("st-duo-title").textContent =
          duo.title + " · " + duo.a.nick + " vs " + duo.b.nick + " · " + subjectLabel(duo.subject);
        const statsDuo = window.KKSchool.dashStats(state.classCode);
        const duoLead = (statsDuo && statsDuo.duoLeaders) || [];
        $("st-duo-score").textContent = duoLead.length
          ? duoLead.map((r) => r.nick + ": " + r.score).join(" · ")
          : "Henüz skor yok — düelloya katıl.";
      } else {
        duoBox.hidden = true;
      }
    }
  }

  function renderTeacherDash() {
    applySession();
    const stats = window.KKSchool.dashStats(state.classCode);
    if (!stats) {
      toast("Sınıf bulunamadı");
      show("teacher-login");
      return;
    }
    const c = stats.class;
    state.week = c.activeWeek || 1;
    state.band = c.band;
    $("td-code").textContent = "Sınıf kodu: " + c.code;
    $("td-meta").textContent = classMetaText(c);
    $("td-week").value = String(c.activeWeek || 1);
    const week = window.KKCurriculum.getWeek(c.band, c.activeWeek || 1);
    $("td-week-info").textContent = week.title;

    $("td-stats").innerHTML =
      `<div class="stat-pill"><strong>${stats.studentCount}</strong><span>öğrenci</span></div>` +
      `<div class="stat-pill"><strong>${stats.weekPlays}</strong><span>haftalık oyun</span></div>` +
      `<div class="stat-pill"><strong>${c.activeWeek}</strong><span>aktif hafta</span></div>`;

    if (c.race && c.race.active) {
      const msg = "Aktif: " + c.race.title + " (" + subjectLabel(c.race.subject) + ")";
      $("td-race-status").textContent = msg;
      if ($("td-ozet-race")) $("td-ozet-race").textContent = msg;
    } else {
      $("td-race-status").textContent = "Aktif yarışma yok";
      if ($("td-ozet-race")) $("td-ozet-race").textContent = "Aktif yarışma yok";
    }
    if ($("td-ozet-week")) $("td-ozet-week").textContent = "Aktif müfredat: " + week.title;

    const lead = $("td-leaders");
    if (lead) lead.innerHTML = leaderListHtml(stats.weekLeaders);
    if ($("td-week-period")) $("td-week-period").textContent = "Hafta " + (stats.calWeekKey || "") + " · 1–3. sıra rozet";
    if ($("td-month-leaders")) $("td-month-leaders").innerHTML = leaderListHtml(stats.monthLeaders);
    if ($("td-month-period")) $("td-month-period").textContent = "Ay " + (stats.monthKey || "") + " · 1–3. sıra rozet";

    const rlead = $("td-race-leaders");
    if (rlead) rlead.innerHTML = leaderListHtml(stats.raceLeaders);

    if ($("td-duo-status")) {
      if (c.duoRace && c.duoRace.active) {
        $("td-duo-status").textContent =
          "Aktif: " + c.duoRace.title + " · " + c.duoRace.a.nick + " vs " + c.duoRace.b.nick;
      } else {
        $("td-duo-status").textContent = "Aktif ikili yarışma yok";
      }
    }
    if ($("td-duo-leaders")) $("td-duo-leaders").innerHTML = leaderListHtml(stats.duoLeaders);
    refreshClassNoPanels();
    fillDuoStudentSelects(c);

    const badgeList = $("td-badge-list");
    if (badgeList) {
      const entries = Object.keys(stats.badges || {});
      if (!entries.length) {
        badgeList.innerHTML = '<div class="q-item"><p>Henüz rozet yok.</p></div>';
      } else {
        badgeList.innerHTML = entries.map((nick) => {
          const chips = badgeChipsHtml(stats.badges[nick]);
          return `<div class="q-item"><p><strong>${escapeHtml(nick)}</strong></p><div class="badge-row">${chips}</div></div>`;
        }).join("");
      }
    }

    const ul = $("td-students");
    fillStudentSectionSelect();
    renderRegisteredStudents();
    const sectionFilter = ($("td-st-section") && $("td-st-section").value) || "";
    const list = sectionFilter
      ? window.KKSchool.studentsByClassNo(state.classCode, sectionFilter)
      : (c.students || []);
    if (ul) {
      if (!list.length) {
        ul.innerHTML = '<div class="q-item"><p>Bu şubede sınıfa eklenmiş öğrenci yok. Yukarıdan kayıtlı öğrencileri ekleyebilirsin.</p></div>';
      } else {
        ul.innerHTML = "";
        list.forEach((s) => {
          const row = document.createElement("div");
          row.className = "q-item";
          row.innerHTML =
            `<p><strong>${escapeHtml(s.nick)}</strong>` +
            (s.classNo ? " · " + escapeHtml(s.classNo) : "") +
            (s.studentCode ? " · No " + escapeHtml(s.studentCode) : "") +
            `</p>`;
          const del = document.createElement("button");
          del.type = "button";
          del.className = "btn btn-ghost";
          del.textContent = "Sil";
          del.addEventListener("click", () => {
            window.KKSchool.removeStudent(state.classCode, s.id);
            renderTeacherDash();
            showTeacherPanel("ogrenciler");
            toast("Öğrenci silindi");
          });
          row.appendChild(del);
          ul.appendChild(row);
        });
      }
    }
    renderHomeworkList();
  }

  /* ---- events ---- */

  document.querySelectorAll("[data-go]").forEach((btn) => {
    btn.addEventListener("click", () => show(btn.getAttribute("data-go")));
  });

  document.querySelectorAll("[data-subject]").forEach((btn) => {
    btn.addEventListener("click", () => startGame(btn.getAttribute("data-subject")));
  });

  function updateHomeRoleButtons(u) {
    const teacherBox = $("home-teacher-actions");
    const studentBox = $("home-student-actions");
    const role = u && u.role;
    if (teacherBox) {
      teacherBox.hidden = role === "student";
      teacherBox.classList.toggle("is-hidden", role === "student");
    }
    if (studentBox) {
      studentBox.hidden = role !== "student";
      studentBox.classList.toggle("is-hidden", role !== "student");
    }
    const teacherBtn = $("btn-role-teacher");
    if (teacherBtn) {
      teacherBtn.hidden = role === "student";
      teacherBtn.classList.toggle("is-hidden", role === "student");
    }
    if ($("btn-account-settings")) {
      $("btn-account-settings").hidden = role !== "teacher";
    }
  }

  if ($("btn-practice")) {
    $("btn-practice").addEventListener("click", () => {
      const u = window.KKAuth.currentUser();
      if (u && u.band) state.band = u.band;
      if (u) state.name = u.nick || u.username;
      show("subject");
    });
  }

  if ($("btn-my-exams")) {
    $("btn-my-exams").addEventListener("click", () => {
      const u = window.KKAuth.currentUser();
      if (u) {
        state.name = u.nick || u.username;
        if (u.band) state.band = u.band;
      }
      applySession();
      show("student");
    });
  }

  if ($("btn-link-class")) {
    $("btn-link-class").addEventListener("click", () => show("student-login"));
  }

  $("btn-role-teacher").addEventListener("click", () => {
    const u = window.KKAuth.currentUser();
    if (u && u.role === "student") {
      toast("Öğrenci hesabı ile öğretmen paneli açılamaz");
      return;
    }
    show("teacher-login");
  });

  function showAuthTab(which) {
    show(which === "register" ? "register" : "login");
  }
  if ($("btn-go-login")) $("btn-go-login").addEventListener("click", () => show("login"));
  if ($("btn-go-register")) $("btn-go-register").addEventListener("click", () => show("register"));
  if ($("btn-login-to-register")) $("btn-login-to-register").addEventListener("click", () => show("register"));
  if ($("btn-register-to-login")) $("btn-register-to-login").addEventListener("click", () => show("login"));

  function syncRegStudentFields() {
    const role = $("reg-role") && $("reg-role").value;
    const stu = $("reg-student-fields");
    const tea = $("reg-teacher-fields");
    if (stu) stu.hidden = role !== "student";
    if (tea) tea.hidden = role !== "teacher";
    if (role === "student") fillRegSchoolSelect();
    ["reg-school", "reg-classno", "reg-studentno"].forEach((id) => {
      if ($(id)) $(id).required = role === "student";
    });
    if ($("reg-subject")) $("reg-subject").required = role === "teacher";
  }
  if ($("reg-role")) {
    $("reg-role").addEventListener("change", syncRegStudentFields);
    syncRegStudentFields();
  }
  if ($("reg-school")) $("reg-school").addEventListener("change", refreshRegClassSelect);
  if ($("reg-band")) $("reg-band").addEventListener("change", refreshRegClassSelect);

  if ($("btn-school-def")) {
    $("btn-school-def").addEventListener("click", () => {
      const u = window.KKAuth.currentUser();
      if (!u || u.role !== "teacher") {
        toast("Okul tanımı yalnızca öğretmen içindir");
        return;
      }
      openSchoolModal();
    });
  }

  if ($("login-form")) {
    $("login-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const res = window.KKAuth.login($("login-user").value, $("login-pass").value);
      if (!res.ok) {
        toast(res.error);
        return;
      }
      state.name = res.user.nick || res.user.username;
      state.username = res.user.username;
      if (res.user.band) state.band = res.user.band;
      toast("Hoş geldin");
      goAfterAuth();
    });
  }

  if ($("register-form")) {
    $("register-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const role = $("reg-role").value;
      if (role === "student") {
        const schoolCode = $("reg-school").value;
        const classNo = $("reg-classno").value;
        const school = window.KKSchool.getSchool(schoolCode);
        if (!school) {
          toast("Öğretmenin tanımladığı bir okul seç");
          return;
        }
        const allowed = window.KKSchool.listSchoolSections(schoolCode, $("reg-band").value);
        if (!classNo || !allowed.includes(classNo)) {
          toast("Geçerli bir sınıf seç (öğretmenin tanımladığı kodlar)");
          return;
        }
      }
      const res = window.KKAuth.register({
        username: $("reg-user").value,
        password: $("reg-pass").value,
        nick: $("reg-nick").value || $("reg-user").value,
        role,
        schoolCode: role === "student" ? $("reg-school").value : "",
        band: role === "student" ? $("reg-band").value : "",
        classNo: role === "student" ? $("reg-classno").value : "",
        studentNo: role === "student" ? $("reg-studentno").value : "",
        subject: role === "teacher" ? $("reg-subject").value : ""
      });
      if (!res.ok) {
        toast(res.error);
        return;
      }
      window.KKAuth.logout();
      window.KKSchool.setSession(null);
      applySession();
      state.name = "";
      state.username = "";
      if ($("login-user")) $("login-user").value = res.user.username;
      if ($("login-pass")) $("login-pass").value = "";
      if ($("register-form")) $("register-form").reset();
      syncRegStudentFields();
      toast("Hesap oluşturuldu · şimdi giriş yap");
      show("login");
    });
  }

  if ($("btn-account-settings")) {
    $("btn-account-settings").addEventListener("click", () => {
      const u = window.KKAuth.currentUser();
      if (!u || u.role !== "teacher") {
        toast("Hesap ayarları yalnızca öğretmen içindir");
        return;
      }
      show("account");
    });
  }

  if ($("account-form")) {
    $("account-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const u = window.KKAuth.currentUser();
      if (!u || u.role !== "teacher") {
        toast("Hesap ayarları yalnızca öğretmen içindir");
        return;
      }
      const res = window.KKAuth.updateProfile({
        nick: $("acc-nick").value,
        password: $("acc-pass").value,
        subject: $("acc-subject") ? $("acc-subject").value : undefined
      });
      if (!res.ok) {
        toast(res.error);
        return;
      }
      state.name = res.user.nick || res.user.username;
      toast("Hesap güncellendi");
      fillAccountForm();
      show("home");
    });
  }

  if ($("btn-school-continue")) {
    $("btn-school-continue").addEventListener("click", () => {
      if (!window.KKSchool.getSelectedSchool()) {
        toast("Önce okul seç");
        return;
      }
      closeSchoolModal();
      if (state.screen !== "home") show("home");
      else if ($("home-school-line")) {
        $("home-school-line").textContent = "Okul: " + schoolLabel(window.KKSchool.getSelectedSchool());
      }
    });
  }

  if ($("btn-school-close")) {
    $("btn-school-close").addEventListener("click", () => closeSchoolModal());
  }

  if ($("school-dialog")) {
    $("school-dialog").addEventListener("click", (e) => {
      if (e.target === $("school-dialog")) closeSchoolModal();
    });
  }

  if ($("school-join-form")) {
    $("school-join-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const res = window.KKSchool.selectSchool($("school-join-code").value);
      if (!res.ok) {
        toast(res.error);
        return;
      }
      toast(res.school.name + " seçildi");
      renderSchoolScreen();
      if ($("home-school-line")) $("home-school-line").textContent = "Okul: " + schoolLabel(res.school);
    });
  }

  if ($("school-create-form")) {
    $("school-create-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const u = window.KKAuth.currentUser();
      if (u && u.role === "student") {
        toast("Öğrenci hesabı yeni okul oluşturamaz");
        return;
      }
      const sections = selectedMultiValues($("school-sections"));
      const res = window.KKSchool.createSchool({
        name: $("school-name").value,
        city: $("school-city").value,
        sections,
        createdBy: u ? u.username : ""
      });
      if (!res.ok) {
        toast(res.error);
        return;
      }
      toast("Okul kodu: " + res.school.code);
      $("school-name").value = "";
      $("school-city").value = "";
      fillSectionSelect($("school-sections"), { selected: [] });
      renderSchoolScreen();
    });
  }

  if ($("btn-school-demo")) {
    $("btn-school-demo").addEventListener("click", () => {
      const res = window.KKSchool.selectSchool(window.KKSchool.DEMO_CODE);
      if (!res.ok) {
        toast(res.error);
        return;
      }
      toast("Demo Okul seçildi");
      renderSchoolScreen();
    });
  }

  if ($("btn-open-notifs")) {
    $("btn-open-notifs").addEventListener("click", () => {
      const el = $("st-notifs");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  $("student-login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const u = window.KKAuth.currentUser();
    if (!u || u.role === "teacher") {
      toast("Öğrenci hesabı gerekli");
      return;
    }
    if (!window.KKSchool.getSelectedSchool()) {
      if (u.schoolCode) window.KKSchool.selectSchool(u.schoolCode);
    }
    if (!window.KKSchool.getSelectedSchool()) {
      toast("Öğretmenin okulunu seçmesi gerekir (aynı cihaz / okul kodu)");
      return;
    }
    const res = window.KKSchool.joinClass(
      $("s-code").value,
      u.nick || u.username,
      u.band || "ortaokul",
      u.studentNo || "",
      u.classNo || ""
    );
    if (!res.ok) {
      toast(res.error);
      return;
    }
    applySession();
    state.name = u.nick || u.username;
    if (u.band) state.band = u.band;
    show("student");
  });

  if ($("btn-open-class-modal")) {
    $("btn-open-class-modal").addEventListener("click", () => openClassCreateModal());
  }
  if ($("btn-class-create-close")) {
    $("btn-class-create-close").addEventListener("click", () => closeClassCreateModal());
  }
  if ($("class-create-dialog")) {
    $("class-create-dialog").addEventListener("click", (e) => {
      if (e.target === $("class-create-dialog")) closeClassCreateModal();
    });
  }

  if ($("teacher-create-form")) {
    $("teacher-create-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const u = window.KKAuth.currentUser();
      if (!u || u.role === "student") {
        toast("Öğrenci hesabı ile sınıf açılamaz");
        return;
      }
      const band = $("t-band").value;
      const gradeLevel = Number($("t-grade").value);
      const section = $("t-section").value;
      const subject = u.subject || "math";
      const nick = u.nick || u.username || "Öğretmen";
      if (!band) {
        toast("Kademe seç");
        return;
      }
      if (!gradeLevel) {
        toast("Sınıf seç");
        return;
      }
      if (!section) {
        toast("Şube seç");
        return;
      }
      if (!u.subject) {
        toast("Hesap ayarlarından ders seç");
        closeClassCreateModal();
        show("account");
        return;
      }
      const school = window.KKSchool.getSelectedSchool();
      if (!school) {
        toast("Önce okul seç");
        closeClassCreateModal();
        openSchoolModal();
        return;
      }
      const cls = window.KKSchool.createClass({
        teacherNick: nick,
        subject,
        band,
        gradeLevel,
        section,
        room: section
      });
      if (!cls) {
        toast("Sınıf oluşturulamadı");
        return;
      }
      const assign = window.KKSchool.assignClassCodeToSection(school.code, section, cls.code);
      window.KKSchool.teacherSession(cls.code, nick);
      applySession();
      closeClassCreateModal();
      const n = (assign && (assign.assignedAccounts || 0)) || 0;
      toast("Kod " + cls.code + " · " + section + (n ? " · " + n + " öğrenciye atandı" : " · şubeye atandı"));
      show("teacher-dash");
    });
  }

  function onTeacherBandChange() {
    const band = $("t-band") && $("t-band").value;
    fillGradeSelect($("t-grade"), band, null, true);
    fillTeacherSectionSelect(band, $("t-grade") && $("t-grade").value);
  }
  function onTeacherGradeChange() {
    fillTeacherSectionSelect($("t-band") && $("t-band").value, $("t-grade") && $("t-grade").value);
  }
  if ($("t-band")) $("t-band").addEventListener("change", onTeacherBandChange);
  if ($("t-grade")) $("t-grade").addEventListener("change", onTeacherGradeChange);

  if ($("td-st-section")) {
    $("td-st-section").addEventListener("change", () => {
      renderRegisteredStudents();
      renderTeacherDash();
      showTeacherPanel("ogrenciler");
    });
  }

  if ($("btn-st-sync")) {
    $("btn-st-sync").addEventListener("click", () => {
      const sel = $("td-students-reg");
      const picked = sel ? Array.from(sel.selectedOptions).map((o) => o.value).filter(Boolean) : [];
      if (!picked.length) {
        toast("Listeden öğrenci seç");
        return;
      }
      const n = syncRegisteredStudentsToClass(picked);
      renderTeacherDash();
      showTeacherPanel("ogrenciler");
      toast(n + " öğrenci sınıfa eklendi / güncellendi");
    });
  }

  if ($("btn-st-sync-all")) {
    $("btn-st-sync-all").addEventListener("click", () => {
      const n = syncRegisteredStudentsToClass(null);
      renderTeacherDash();
      showTeacherPanel("ogrenciler");
      toast(n ? n + " öğrenci sınıfa eklendi" : "Eklenecek öğrenci yok");
    });
  }

  $("teacher-open-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const u = window.KKAuth.currentUser();
    if (u && u.role === "student") {
      toast("Öğrenci hesabı ile öğretmen paneli açılamaz");
      return;
    }
    const code = $("t-open-code").value.trim();
    const nick = (u && (u.nick || u.username)) || "Öğretmen";
    const res = window.KKSchool.teacherSession(code, nick);
    if (!res.ok) {
      toast(res.error || "Sınıf yok");
      return;
    }
    applySession();
    show("teacher-dash");
  });

  if ($("btn-cancel-class")) {
    $("btn-cancel-class").addEventListener("click", () => {
      const u = window.KKAuth.currentUser();
      if (u && u.role === "student") {
        toast("Öğrenci hesabı ile iptal edilemez");
        return;
      }
      const code = $("t-cancel-code") && $("t-cancel-code").value;
      if (!code) {
        toast("İptal edilecek sınıf kodunu seç");
        return;
      }
      openConfirm("Sınıf kodu " + code + " iptal edilsin mi? Öğrencilerden de kaldırılır.", () => {
        const res = window.KKSchool.deleteClass(code);
        if (!res.ok) {
          toast(res.error || "İptal edilemedi");
          return;
        }
        applySession();
        fillTeacherOpenCodes();
        toast(code + " iptal edildi");
      });
    });
  }

  $("btn-student-out").addEventListener("click", () => {
    window.KKSchool.setSession(null);
    applySession();
    show("home");
  });

  $("btn-teacher-out").addEventListener("click", () => {
    window.KKSchool.setSession(null);
    applySession();
    show("home");
  });

  document.querySelectorAll("[data-td-panel]").forEach((btn) => {
    btn.addEventListener("click", () => showTeacherPanel(btn.getAttribute("data-td-panel")));
  });

  $("btn-set-week").addEventListener("click", () => {
    const w = Number($("td-week").value);
    window.KKSchool.setActiveWeek(state.classCode, w);
    state.week = w;
    renderTeacherDash();
    toast("Hafta " + w + " aktif");
  });

  $("btn-gen-bank").addEventListener("click", async () => {
    saveGenSettingsFromForm();
    const subject = $("td-bank-subject").value;
    if (!state.bankTopic) {
      toast("Müfredattan konu seç");
      return;
    }
    const st = $("t-gen-status");
    st.textContent = "Üretiliyor…";
    $("btn-gen-bank").disabled = true;
    try {
      const topic = state.bankTopic.title + " — " + state.bankTopic.goal;
      const result = await window.KKGenerator.refresh(subject, 12, {
        grade: state.band,
        weekTopic: topic
      });
      const week = state.bankTopic.week || state.week;
      window.KKSchool.setBank(state.classCode, week, subject, result.questions);
      st.textContent =
        result.questions.length + " soru · " + state.bankTopic.title + " · Hafta " + week + " (" +
        (result.mode === "ai" ? "yapay zekâ" : "yerel") + ")";
      toast("Hafta " + week + " bankası hazır");
    } catch (e) {
      st.textContent = "Üretim başarısız";
      toast("Üretim olmadı");
    }
    $("btn-gen-bank").disabled = false;
  });

  if ($("td-bank-subject")) {
    $("td-bank-subject").addEventListener("change", () => {
      state.bankTopic = null;
      if ($("td-bank-selected")) $("td-bank-selected").textContent = "Seçili konu yok";
      if ($("td-bank-topic-id")) $("td-bank-topic-id").value = "";
      fillCurriculumList();
    });
  }
  if ($("td-bank-topic")) {
    $("td-bank-topic").addEventListener("change", onBankTopicChange);
  }

  if ($("td-hw-subject")) {
    $("td-hw-subject").addEventListener("change", fillHomeworkTopics);
  }

  if ($("t-subject")) {
    $("t-subject").addEventListener("change", fillManuelTopics);
  }

  if ($("btn-q-delete")) {
    $("btn-q-delete").addEventListener("click", () => {
      const sel = $("q-list-select");
      if (!sel || sel.value === "") {
        toast("Silinecek soruyu seç");
        return;
      }
      const idx = Number(sel.value);
      const next = loadCustom().filter((_, i) => i !== idx);
      saveCustom(next);
      renderTeacherList();
      toast("Soru silindi");
    });
  }

  ["td-ozet-classno", "td-hw-classno", "td-race-classno"].forEach((id) => {
    if ($(id)) {
      $(id).addEventListener("change", () => {
        const cls = window.KKSchool.getClass(state.classCode);
        if (!cls) return;
        const code = state.classCode;
        if (id === "td-ozet-classno") {
          renderStudentPickList($("td-ozet-students"), window.KKSchool.studentsByClassNo(code, $("td-ozet-classno").value));
        } else if (id === "td-hw-classno") {
          renderStudentPickList($("td-hw-students"), window.KKSchool.studentsByClassNo(code, $("td-hw-classno").value));
        } else if (id === "td-race-classno") {
          renderStudentPickList($("td-race-students"), window.KKSchool.studentsByClassNo(code, $("td-race-classno").value));
          fillDuoStudentSelects(cls);
        }
      });
    }
  });

  if ($("btn-hw-create")) {
    $("btn-hw-create").addEventListener("click", () => {
      const topicSel = $("td-hw-topic");
      const opt = topicSel && topicSel.selectedOptions[0];
      const topicTitle = opt ? (opt.getAttribute("data-title") || opt.textContent) : "";
      const week = opt ? Number(opt.getAttribute("data-week") || state.week) : state.week;
      const title = $("td-hw-title").value.trim() || topicTitle || "Ödev";
      const classNo = ($("td-hw-classno") && $("td-hw-classno").value) || "*";
      window.KKSchool.addHomework(state.classCode, {
        title,
        subject: $("td-hw-subject").value,
        week,
        topicTitle,
        waves: Number($("td-hw-waves").value),
        targetClassNo: classNo === "*" ? "" : classNo
      });
      renderTeacherDash();
      showTeacherPanel("odev");
      toast(classNo === "*" ? "Tüm sınıflara yayınlandı" : ("Sınıf " + classNo + " yayınlandı"));
    });
  }

  $("btn-race-start").addEventListener("click", () => {
    const title = $("td-race-title").value.trim() || "Haftalık yarışma";
    const classNo = ($("td-race-classno") && $("td-race-classno").value) || "*";
    window.KKSchool.setRace(state.classCode, {
      title,
      subject: $("td-race-subject").value,
      waves: Number($("td-race-waves").value),
      week: state.week,
      active: true,
      targetClassNo: classNo === "*" ? "" : classNo
    });
    renderTeacherDash();
    toast(classNo === "*" ? "Yarışma başladı (tümü)" : ("Yarışma · sınıf " + classNo));
  });

  $("btn-race-stop").addEventListener("click", () => {
    window.KKSchool.setRace(state.classCode, null);
    renderTeacherDash();
    toast("Yarışma bitti");
  });

  if ($("btn-duo-start")) {
    $("btn-duo-start").addEventListener("click", () => {
      const cls = window.KKSchool.getClass(state.classCode);
      if (!cls) return;
      const a = (cls.students || []).find((s) => s.id === $("td-duo-a").value);
      const b = (cls.students || []).find((s) => s.id === $("td-duo-b").value);
      if (!a || !b) {
        toast("İki öğrenci seç");
        return;
      }
      if (a.id === b.id) {
        toast("Farklı iki öğrenci seç");
        return;
      }
      const duo = window.KKSchool.setDuoRace(state.classCode, {
        title: $("td-duo-title").value.trim() || "İkili düello",
        subject: $("td-duo-subject").value,
        waves: Number($("td-duo-waves").value),
        a: { id: a.id, nick: a.nick },
        b: { id: b.id, nick: b.nick }
      });
      if (!duo) {
        toast("İkili yarışma açılamadı");
        return;
      }
      renderTeacherDash();
      showTeacherPanel("yarisma");
      toast(a.nick + " vs " + b.nick);
    });
  }

  if ($("btn-duo-stop")) {
    $("btn-duo-stop").addEventListener("click", () => {
      window.KKSchool.setDuoRace(state.classCode, { clear: true });
      renderTeacherDash();
      toast("İkili yarışma bitti");
    });
  }

  if ($("btn-student-play")) {
    $("btn-student-play").addEventListener("click", () => {
      const week = window.KKCurriculum.getWeek(state.band, state.week);
      const subs = Object.keys(week.topics);
      startGame(pickOrFirst(subs), { mode: "week" });
    });
  }

  function pickOrFirst(arr) {
    return arr[Math.floor(Math.random() * arr.length)] || "math";
  }

  $("btn-join-race").addEventListener("click", () => {
    const cls = window.KKSchool.getClass(state.classCode);
    if (!cls || !cls.race || !cls.race.active) {
      toast("Aktif yarışma yok");
      return;
    }
    const raceAlert = (cls.alerts || []).find((a) => a.type === "race" && a.refId === cls.race.id);
    startGame(cls.race.subject, {
      mode: "race",
      raceId: cls.race.id,
      waves: cls.race.waves,
      week: cls.race.week || state.week,
      alertId: raceAlert ? raceAlert.id : null
    });
  });

  if ($("btn-join-duo")) {
    $("btn-join-duo").addEventListener("click", () => {
      const cls = window.KKSchool.getClass(state.classCode);
      const duo = cls && cls.duoRace;
      if (!duo || !duo.active) {
        toast("Aktif ikili yarışma yok");
        return;
      }
      const duoAlert = (cls.alerts || []).find((a) => a.type === "duo" && a.refId === duo.id);
      startGame(duo.subject, {
        mode: "duo",
        duoRaceId: duo.id,
        waves: duo.waves,
        alertId: duoAlert ? duoAlert.id : null
      });
    });
  }

  $("btn-subject-back").addEventListener("click", () => {
    if (state.role === "student") show("student");
    else show("home");
  });

  $("btn-result-back").addEventListener("click", goAfterPlay);
  $("btn-again").addEventListener("click", () =>
    startGame(state.subject, {
      mode: state.mode,
      raceId: state.raceId,
      duoRaceId: state.duoRaceId,
      homeworkId: state.homeworkId,
      waves: state.wavesTarget,
      week: state.playWeek || state.week,
      topicTitle: state.bankTopic && state.bankTopic.title
    })
  );

  $("btn-game-exit").addEventListener("click", askQuitGame);
  $("btn-exit-home").addEventListener("click", logoutToAuth);
  $("confirm-yes").addEventListener("click", () => closeConfirm(true));
  $("confirm-no").addEventListener("click", () => closeConfirm(false));

  if ($("t-auto")) {
    $("t-auto").addEventListener("change", () => {
      saveGenSettingsFromForm();
      fillGenSettingsForm();
      toast("Ayar kaydedildi");
    });
    $("t-api").addEventListener("change", () => {
      saveGenSettingsFromForm();
      fillGenSettingsForm();
      toast("API anahtarı kaydedildi");
    });
    $("t-api").addEventListener("blur", saveGenSettingsFromForm);
  }

  $("teacher-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = $("t-q").value.trim();
    const a = [0, 1, 2, 3].map((i) => $("t-a" + i).value.trim());
    if (!q || a.some((x) => !x)) {
      toast("Soru ve dört şık gerekli");
      return;
    }
    const item = {
      subject: $("t-subject").value,
      q,
      a,
      ok: Number($("t-ok").value),
      custom: true,
      topicId: ($("t-topic") && $("t-topic").value) || ""
    };
    const list = loadCustom();
    list.push(item);
    saveCustom(list);
    if (state.classCode) {
      const bank = window.KKSchool.getBank(state.classCode, state.week, item.subject);
      bank.push(item);
      window.KKSchool.setBank(state.classCode, state.week, item.subject, bank);
    }
    $("teacher-form").reset();
    fillManuelTopics();
    renderTeacherList();
    toast("Soru eklendi");
  });

  $("btn-clear-scores").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_SCORES);
    renderScores();
  });

  makeStars();
  applySession();

  const bootUser = window.KKAuth && window.KKAuth.currentUser();
  if (bootUser) {
    state.name = bootUser.nick || bootUser.username;
    state.username = bootUser.username;
    show("home", true);
    if (bootUser.role === "teacher" && !window.KKSchool.getSelectedSchool()) {
      openSchoolModal();
    }
  } else {
    show("auth", true);
  }

  try { history.replaceState({ screen: state.screen }, ""); } catch (e) {}

  function fitViewport() {
    const h = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
    document.documentElement.style.setProperty("--app-h", Math.round(h) + "px");
  }
  fitViewport();
  window.addEventListener("resize", fitViewport);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", fitViewport);
  }

  window.addEventListener("popstate", (e) => {
    if (classCreateDialogOpen()) {
      closeClassCreateModal();
      return;
    }
    if (schoolDialogOpen()) {
      closeSchoolModal();
      return;
    }
    if (state.screen === "game") {
      try { history.pushState({ screen: "game" }, ""); } catch (err) {}
      askQuitGame();
      return;
    }
    if (state.screen === "auth") return;
    if (state.screen === "login" || state.screen === "register") {
      show("auth", true);
      return;
    }
    const scr = (e.state && e.state.screen) || (
      window.KKAuth.currentUser() ? "home" : "auth"
    );
    show(scr === "school" ? "home" : scr, true);
  });

  window.kkHandleBack = function () {
    if (confirmOpen()) {
      closeConfirm(false);
      return true;
    }
    if (schoolDialogOpen()) {
      closeSchoolModal();
      return true;
    }
    if (classCreateDialogOpen()) {
      closeClassCreateModal();
      return true;
    }
    if (state.screen === "game") {
      askQuitGame();
      return true;
    }
    if (state.screen === "auth") return false;
    if (state.screen === "login" || state.screen === "register") {
      show("auth");
      return true;
    }
    if (state.screen === "account") {
      show("home");
      return true;
    }
    if (state.screen === "home") return false;
    if (state.screen === "student" || state.screen === "teacher-dash") {
      show("home");
      return true;
    }
    if (state.screen === "result") {
      goAfterPlay();
      return true;
    }
    show(window.KKAuth.currentUser() ? "home" : "auth");
    return true;
  };

  /* PWA / Android yardım (önceki davranış) */
  const isFile = location.protocol === "file:";
  const isAndroid = /Android/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches
    || window.navigator.standalone === true
    || isFile;
  const androidBox = $("android-box");
  const hint = $("install-hint");
  const installBtn = $("btn-install");

  function showAndroidHelp(url) {
    if (isFile || isStandalone || !androidBox) return;
    androidBox.hidden = false;
    if (url && $("lan-url")) $("lan-url").textContent = url;
    if (isAndroid) {
      $("android-title").textContent = "Chrome ile ana ekrana ekle";
      if (hint) hint.textContent = "Sağ üst menü (⋮) → Ana ekrana ekle";
    } else {
      $("android-title").textContent = "Android telefonda oyna";
      if (hint) hint.textContent = "Aynı Wi-Fi · Chrome ile adresi aç";
    }
  }

  if (isAndroid && !isStandalone && !isFile) showAndroidHelp(location.origin);

  if (!isFile) {
    fetch("api/host")
      .then((r) => r.json())
      .then((info) => {
        if (isStandalone) return;
        showAndroidHelp(info.url);
        if (!isAndroid && info.url && info.ip !== "127.0.0.1" && $("qr-img")) {
          const qr = $("qr-img");
          qr.src = "https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=" + encodeURIComponent(info.url);
          qr.hidden = false;
        }
      })
      .catch(() => {});
  }

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn) installBtn.hidden = false;
    if (androidBox) androidBox.hidden = false;
    if (hint) hint.textContent = "Telefona yükle ile ana ekrana ekleyebilirsin.";
  });
  if (installBtn) {
    installBtn.addEventListener("click", async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      installBtn.hidden = true;
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (state.screen !== "game") return;
    if (document.hidden) pauseTimer();
    else resumeTimer();
  });

  if ($("btn-td-save-school")) {
    $("btn-td-save-school").addEventListener("click", () => {
      const school = window.KKSchool.getSelectedSchool();
      if (!school) {
        toast("Önce okul seç");
        return;
      }
      const res = window.KKSchool.updateSchool(school.code, {
        name: $("td-school-name").value,
        city: $("td-school-city").value
      });
      if (!res.ok) {
        toast(res.error);
        return;
      }
      toast("Okul bilgisi kaydedildi");
      renderSchoolScreen();
    });
  }

  if ($("btn-td-remove-section")) {
    $("btn-td-remove-section").addEventListener("click", () => {
      const school = window.KKSchool.getSelectedSchool();
      if (!school) {
        toast("Önce okul seç");
        return;
      }
      const val = $("td-sections-defined") && $("td-sections-defined").value;
      if (!val) {
        toast("Silinecek sınıf kodunu listeden seç");
        return;
      }
      const res = window.KKSchool.removeSchoolSection(school.code, val);
      if (!res.ok) {
        toast(res.error);
        return;
      }
      toast(val + " silindi");
      renderSchoolScreen();
    });
  }

  if ($("btn-td-add-section")) {
    $("btn-td-add-section").addEventListener("click", () => {
      const school = window.KKSchool.getSelectedSchool();
      if (!school) {
        toast("Önce okul seç");
        return;
      }
      const val = $("td-section-new") && $("td-section-new").value;
      if (!val) {
        toast("Şube seç");
        return;
      }
      const res = window.KKSchool.addSchoolSection(school.code, val);
      if (!res.ok) {
        toast(res.error);
        return;
      }
      toast(res.section + " eklendi");
      renderSchoolScreen();
    });
  }
})();
