(function (global) {
  const KEY = "kk_users_v1";
  const AUTH_SESSION = "kk_auth_v1";

  function hash(str) {
    let h = 5381;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h) ^ s.charCodeAt(i);
    return "h" + (h >>> 0).toString(16);
  }

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!raw || !raw.users) return { users: {} };
      return raw;
    } catch {
      return { users: {} };
    }
  }

  function save(store) {
    localStorage.setItem(KEY, JSON.stringify(store));
  }

  function getAuth() {
    try { return JSON.parse(localStorage.getItem(AUTH_SESSION) || "null"); }
    catch { return null; }
  }

  function setAuth(user) {
    if (!user) localStorage.removeItem(AUTH_SESSION);
    else {
      localStorage.setItem(AUTH_SESSION, JSON.stringify({
        username: user.username,
        role: user.role,
        nick: user.nick
      }));
    }
  }

  function register(opts) {
    const username = String(opts.username || "").trim().toLowerCase().slice(0, 24);
    const password = String(opts.password || "");
    const role = opts.role === "teacher" ? "teacher" : "student";
    const nick = String(opts.nick || username).trim().slice(0, 20);
    if (!/^[a-z0-9._-]{3,24}$/.test(username)) {
      return { ok: false, error: "Kullanıcı adı 3–24 karakter: harf, rakam, . _ -" };
    }
    if (password.length < 4) return { ok: false, error: "Şifre en az 4 karakter" };
    const schoolCode = String(opts.schoolCode || "").trim().toUpperCase().slice(0, 10);
    const band = opts.band || "ortaokul";
    const classNo = String(opts.classNo || "").trim().toUpperCase().replace(/\s+/g, "").slice(0, 12);
    const studentNo = String(opts.studentNo || "").trim().slice(0, 20);
    const subject = opts.subject || "math";
    if (role === "student") {
      if (!schoolCode) return { ok: false, error: "Okul seç" };
      if (!classNo) return { ok: false, error: "Sınıf seç" };
      if (!studentNo) return { ok: false, error: "Okul numaranı yaz" };
    }
    if (role === "teacher" && !["math", "tr", "fen", "en"].includes(subject)) {
      return { ok: false, error: "Ders seç" };
    }
    const store = load();
    if (store.users[username]) return { ok: false, error: "Bu kullanıcı adı alınmış" };
    store.users[username] = {
      username,
      passHash: hash(password),
      role,
      nick,
      subject: role === "teacher" ? subject : "",
      schoolCode: role === "student" ? schoolCode : "",
      schoolName: "",
      band: role === "student" ? band : "",
      classNo: role === "student" ? classNo : "",
      studentNo: role === "student" ? studentNo : "",
      assignedClassCodes: [],
      createdAt: new Date().toISOString()
    };
    save(store);
    return { ok: true, user: store.users[username] };
  }

  function login(username, password) {
    const u = String(username || "").trim().toLowerCase();
    const store = load();
    const user = store.users[u];
    if (!user || user.passHash !== hash(password)) {
      return { ok: false, error: "Kullanıcı adı veya şifre hatalı" };
    }
    setAuth(user);
    return { ok: true, user };
  }

  function logout() {
    setAuth(null);
  }

  function currentUser() {
    const auth = getAuth();
    if (!auth) return null;
    const store = load();
    return store.users[auth.username] || null;
  }

  function updateProfile(opts) {
    opts = opts || {};
    const user = currentUser();
    if (!user) return { ok: false, error: "Oturum yok" };
    const nick = String(opts.nick != null ? opts.nick : user.nick).trim().slice(0, 20);
    if (!nick) return { ok: false, error: "Takma ad gerekli" };
    const store = load();
    const u = store.users[user.username];
    if (!u) return { ok: false, error: "Hesap bulunamadı" };
    u.nick = nick;
    if (u.role === "teacher" && opts.subject != null) {
      const sub = String(opts.subject);
      if (!["math", "tr", "fen", "en"].includes(sub)) return { ok: false, error: "Ders seç" };
      u.subject = sub;
    }
    if (u.role === "student") {
      if (opts.schoolCode != null) {
        const sc = String(opts.schoolCode).trim().toUpperCase().slice(0, 10);
        if (!sc) return { ok: false, error: "Okul seç" };
        u.schoolCode = sc;
      }
      if (opts.band != null) u.band = opts.band;
      if (opts.classNo != null) {
        const cn = String(opts.classNo).trim().toUpperCase().replace(/\s+/g, "").slice(0, 12);
        if (!cn) return { ok: false, error: "Sınıf seç" };
        u.classNo = cn;
      }
      if (opts.studentNo != null) {
        const sn = String(opts.studentNo).trim().slice(0, 20);
        if (!sn) return { ok: false, error: "Okul numaranı yaz" };
        u.studentNo = sn;
      }
    }
    if (opts.password != null && String(opts.password).length) {
      if (String(opts.password).length < 4) return { ok: false, error: "Şifre en az 4 karakter" };
      u.passHash = hash(opts.password);
    }
    save(store);
    setAuth(u);
    return { ok: true, user: u };
  }

  function listStudentsBySection(schoolCode, classNo) {
    const sc = String(schoolCode || "").trim().toUpperCase();
    const cn = String(classNo || "").trim().toUpperCase().replace(/\s+/g, "");
    if (!sc || !cn) return [];
    const store = load();
    return Object.values(store.users).filter((u) =>
      u.role === "student" &&
      String(u.schoolCode || "").toUpperCase() === sc &&
      String(u.classNo || "").toUpperCase().replace(/\s+/g, "") === cn
    );
  }

  function assignClassCodeToSection(schoolCode, classNo, classCode) {
    const code = String(classCode || "").trim().toUpperCase();
    const students = listStudentsBySection(schoolCode, classNo);
    if (!code) return { ok: false, error: "Sınıf kodu yok", count: 0 };
    const store = load();
    let count = 0;
    students.forEach((st) => {
      const u = store.users[st.username];
      if (!u) return;
      if (!Array.isArray(u.assignedClassCodes)) u.assignedClassCodes = [];
      if (!u.assignedClassCodes.includes(code)) {
        u.assignedClassCodes.push(code);
        count += 1;
      }
    });
    save(store);
    return { ok: true, count, students: students.length };
  }

  function revokeClassCodeFromUsers(classCode) {
    const code = String(classCode || "").trim().toUpperCase();
    if (!code) return { ok: false, count: 0 };
    const store = load();
    let count = 0;
    Object.values(store.users).forEach((u) => {
      if (!u || !Array.isArray(u.assignedClassCodes)) return;
      const before = u.assignedClassCodes.length;
      u.assignedClassCodes = u.assignedClassCodes.filter((c) => String(c).toUpperCase() !== code);
      if (u.assignedClassCodes.length !== before) count += 1;
    });
    save(store);
    return { ok: true, count };
  }

  function getAssignedClassCodes(user) {
    const u = user || currentUser();
    if (!u) return [];
    const fromUser = Array.isArray(u.assignedClassCodes) ? u.assignedClassCodes.slice() : [];
    let fromSchool = [];
    if (u.schoolCode && u.classNo && global.KKSchool && global.KKSchool.listSectionClassCodes) {
      fromSchool = global.KKSchool.listSectionClassCodes(u.schoolCode, u.classNo) || [];
    }
    return Array.from(new Set([].concat(fromUser, fromSchool).map((c) => String(c).toUpperCase())));
  }

  global.KKAuth = {
    register,
    login,
    logout,
    currentUser,
    updateProfile,
    listStudentsBySection,
    assignClassCodeToSection,
    revokeClassCodeFromUsers,
    getAssignedClassCodes,
    getAuth,
    setAuth
  };
})(window);
