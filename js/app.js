(function () {
  const WAVES = 10;
  const MAX_HP = 4;
  const SECONDS = 20;
  const STORAGE_Q = "kk_questions";
  const STORAGE_SCORES = "kk_scores";
  const STORAGE_NAME = "kk_name";

  const state = {
    screen: "home",
    name: "",
    subject: "mix",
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
    circumference: 97.4
  };

  const $ = (id) => document.getElementById(id);
  const screens = {
    home: $("screen-home"),
    subject: $("screen-subject"),
    game: $("screen-game"),
    result: $("screen-result"),
    teacher: $("screen-teacher"),
    scores: $("screen-scores"),
    help: $("screen-help")
  };

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.hidden = true; }, 1800);
  }

  function show(name, fromPop) {
    if (state.screen === "game" && name !== "game") stopTimer();
    state.screen = name;
    Object.entries(screens).forEach(([key, el]) => {
      el.classList.toggle("is-on", key === name);
    });
    if (name === "teacher") renderTeacherList();
    if (name === "scores") renderScores();
    if (!fromPop) {
      try { history.pushState({ screen: name }, ""); } catch (e) {}
    }
  }

  function loadCustom() {
    try { return JSON.parse(localStorage.getItem(STORAGE_Q) || "[]"); }
    catch { return []; }
  }

  function saveCustom(list) {
    localStorage.setItem(STORAGE_Q, JSON.stringify(list));
  }

  function allQuestions() {
    return window.KK_DEFAULT_QUESTIONS.concat(loadCustom());
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function buzz(pattern) {
    if (navigator.vibrate) navigator.vibrate(pattern);
  }

  function makeStars() {
    const box = $("stars");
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

  function startGame(subject) {
    state.subject = subject;
    state.hp = MAX_HP;
    state.score = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.wave = 0;
    state.correct = 0;
    state.wrong = 0;
    const pool = allQuestions().filter((q) => subject === "mix" || q.subject === subject);
    state.deck = shuffle(pool).slice(0, WAVES);
    if (state.deck.length === 0) {
      toast("Bu konuda soru yok");
      return;
    }
    $("hud-name").textContent = state.name;
    show("game");
    nextWave();
  }

  function nextWave() {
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
    $("q-subject").textContent = state.current.subject === "math" ? "Matematik" : "Türkçe";
    $("q-text").textContent = state.current.q;
    const order = shuffle([0, 1, 2, 3]);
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

    const hit = choice === ok;
    if (hit) {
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
    setTimeout(nextWave, 850);
  }

  function subjectLabel(s) {
    if (s === "math") return "Matematik";
    if (s === "tr") return "Türkçe";
    return "Karışık";
  }

  function endGame() {
    stopTimer();
    const survived = state.hp > 0;
    $("castle").classList.toggle("is-win", survived);
    $("result-kicker").textContent = survived ? "Kale ayakta" : "Kale düştü";
    $("result-title").textContent = survived ? "Tebrikler, " + state.name : "Bir dahaki sefere";
    $("result-score").textContent = String(state.score);
    $("stat-ok").textContent = String(state.correct);
    $("stat-bad").textContent = String(state.wrong);
    $("stat-combo").textContent = String(state.maxCombo);
    saveScore();
    show("result");
  }

  function saveScore() {
    const list = loadScores();
    list.unshift({
      name: state.name,
      score: state.score,
      subject: state.subject,
      ok: state.correct,
      date: new Date().toISOString()
    });
    localStorage.setItem(STORAGE_SCORES, JSON.stringify(list.slice(0, 20)));
  }

  function loadScores() {
    try { return JSON.parse(localStorage.getItem(STORAGE_SCORES) || "[]"); }
    catch { return []; }
  }

  function renderScores() {
    const el = $("score-list");
    const list = loadScores();
    if (!list.length) {
      el.innerHTML = '<li class="empty">Henüz skor yok</li>';
      return;
    }
    el.innerHTML = list.map((s, i) => {
      const when = new Date(s.date).toLocaleDateString("tr-TR");
      return `<li><span>${i + 1}. ${escapeHtml(s.name)} · ${subjectLabel(s.subject)} · ${when}</span><strong>${s.score}</strong></li>`;
    }).join("");
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function renderTeacherList() {
    const list = loadCustom();
    const el = $("q-list");
    if (!list.length) {
      el.innerHTML = '<div class="q-item"><p>Henüz eklenen soru yok. Hazır sorular zaten oyunda.</p></div>';
      return;
    }
    el.innerHTML = "";
    list.forEach((q, i) => {
      const row = document.createElement("div");
      row.className = "q-item";
      row.innerHTML = `<p><strong>${q.subject === "math" ? "Mat" : "Tr"}</strong> · ${escapeHtml(q.q)}</p>`;
      const del = document.createElement("button");
      del.type = "button";
      del.className = "btn btn-ghost";
      del.textContent = "Sil";
      del.addEventListener("click", () => {
        const next = loadCustom().filter((_, idx) => idx !== i);
        saveCustom(next);
        renderTeacherList();
      });
      row.appendChild(del);
      el.appendChild(row);
    });
  }

  document.querySelectorAll("[data-go]").forEach((btn) => {
    btn.addEventListener("click", () => show(btn.getAttribute("data-go")));
  });

  document.querySelectorAll("[data-subject]").forEach((btn) => {
    btn.addEventListener("click", () => startGame(btn.getAttribute("data-subject")));
  });

  $("home-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("player-name").value.trim();
    if (!name) {
      toast("Adını yaz");
      $("player-name").focus();
      return;
    }
    state.name = name;
    localStorage.setItem(STORAGE_NAME, name);
    show("subject");
  });

  $("btn-again").addEventListener("click", () => startGame(state.subject));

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
      custom: true
    };
    const list = loadCustom();
    list.push(item);
    saveCustom(list);
    $("teacher-form").reset();
    renderTeacherList();
    toast("Soru eklendi");
  });

  $("btn-clear-scores").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_SCORES);
    renderScores();
  });

  const saved = localStorage.getItem(STORAGE_NAME);
  if (saved) $("player-name").value = saved;

  makeStars();

  function fitViewport() {
    const h = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
    document.documentElement.style.setProperty("--app-h", Math.round(h) + "px");
  }
  fitViewport();
  window.addEventListener("resize", fitViewport);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", fitViewport);
  }

  try { history.replaceState({ screen: "home" }, ""); } catch (e) {}
  window.addEventListener("popstate", (e) => {
    const scr = (e.state && e.state.screen) || "home";
    show(scr, true);
  });

  const isFile = location.protocol === "file:";
  const isAndroid = /Android/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches
    || window.navigator.standalone === true
    || isFile;
  const androidBox = $("android-box");
  const hint = $("install-hint");
  const installBtn = $("btn-install");

  function showAndroidHelp(url) {
    if (isFile || isStandalone) return;
    androidBox.hidden = false;
    if (url) $("lan-url").textContent = url;
    if (isAndroid) {
      $("android-title").textContent = "Chrome ile ana ekrana ekle";
      hint.textContent = "Sağ üst menü (⋮) → Ana ekrana ekle / Uygulamayı yükle";
    } else {
      $("android-title").textContent = "Android telefonda oyna";
      hint.textContent = "Telefonu aynı Wi-Fi’ye al, Chrome ile QR’ı okut veya adresi yaz.";
    }
  }

  if (isAndroid && !isStandalone && !isFile) {
    showAndroidHelp(location.origin);
  }

  if (!isFile) {
    fetch("api/host")
      .then((r) => r.json())
      .then((info) => {
        if (isStandalone) return;
        showAndroidHelp(info.url);
        if (!isAndroid && info.url && info.ip !== "127.0.0.1") {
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
    installBtn.hidden = false;
    androidBox.hidden = false;
    hint.textContent = "Telefona yükle ile ana ekrana ekleyebilirsin.";
  });

  installBtn.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    installBtn.hidden = true;
  });

  document.addEventListener("visibilitychange", () => {
    if (state.screen !== "game") return;
    if (document.hidden) pauseTimer();
    else resumeTimer();
  });
})();
