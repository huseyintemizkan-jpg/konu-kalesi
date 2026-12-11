(function (global) {
  const CACHE_KEY = "kk_generated";
  const SETTINGS_KEY = "kk_gen_settings";
  const MAX_CACHE = 200;

  function rand(n) {
    return Math.floor(Math.random() * n);
  }

  function pick(arr) {
    return arr[rand(arr.length)];
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function uniqueChoices(correct, distractors) {
    const set = new Set([String(correct)]);
    const pool = shuffle(distractors.map(String).filter((x) => x !== String(correct)));
    const a = [String(correct)];
    for (const d of pool) {
      if (set.has(d)) continue;
      set.add(d);
      a.push(d);
      if (a.length === 4) break;
    }
    while (a.length < 4) {
      const filler = String(correct) + String(a.length);
      if (!set.has(filler)) {
        set.add(filler);
        a.push(filler);
      }
    }
    const ordered = shuffle(a);
    return { a: ordered, ok: ordered.indexOf(String(correct)) };
  }

  function loadCache() {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "[]"); }
    catch { return []; }
  }

  function saveCache(list) {
    localStorage.setItem(CACHE_KEY, JSON.stringify(list.slice(-MAX_CACHE)));
  }

  function loadSettings() {
    try {
      return Object.assign(
        { auto: true, apiKey: "" },
        JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}")
      );
    } catch {
      return { auto: true, apiKey: "" };
    }
  }

  function saveSettings(s) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  }

  function isOnline() {
    return typeof navigator !== "undefined" && navigator.onLine === true;
  }

  /* ---- Yerel üreticiler (internet şart değil) ---- */

  function mathOne(grade) {
    const g = grade || "ortaokul";
    const kinds =
      g === "ilkokul" ? ["add", "sub", "mul"] :
      g === "lise" ? ["add", "sub", "mul", "div", "pct", "square", "seq"] :
      ["add", "sub", "mul", "div", "pct", "square", "seq"];
    const kind = pick(kinds);
    let q;
    let correct;
    let wrong;
    const hi = g === "ilkokul" ? 20 : g === "lise" ? 90 : 48;

    if (kind === "add") {
      const a = 2 + rand(hi);
      const b = 2 + rand(hi);
      correct = a + b;
      q = a + " + " + b + " kaçtır?";
      wrong = [correct + 1, correct - 1, correct + 10, a + b + 2, Math.abs(a - b)];
    } else if (kind === "sub") {
      const a = (g === "ilkokul" ? 10 : 20) + rand(hi);
      const b = 1 + rand(Math.max(1, a - 1));
      correct = a - b;
      q = a + " − " + b + " kaçtır?";
      wrong = [correct + 1, correct - 1, a + b, Math.abs(b - a)];
    } else if (kind === "mul") {
      const a = 2 + rand(g === "ilkokul" ? 5 : 11);
      const b = 2 + rand(g === "ilkokul" ? 5 : 11);
      correct = a * b;
      q = a + " × " + b + " kaçtır?";
      wrong = [correct + a, correct - b, a + b, (a + 1) * b];
    } else if (kind === "div") {
      const b = 2 + rand(9);
      const correctN = 2 + rand(11);
      const a = b * correctN;
      correct = correctN;
      q = a + " ÷ " + b + " kaçtır?";
      wrong = [correct + 1, correct - 1, a - b, b];
    } else if (kind === "pct") {
      const base = pick([20, 25, 40, 50, 80, 100, 200]);
      const pct = pick([10, 20, 25, 50]);
      correct = (base * pct) / 100;
      q = base + " sayısının %" + pct + "’i kaçtır?";
      wrong = [base / 10, pct, base - pct, correct * 2];
    } else if (kind === "square") {
      const a = 2 + rand(g === "lise" ? 14 : 11);
      correct = a * a;
      q = a + "² kaçtır?";
      wrong = [a * 2, a + a, correct + a, a * a * a];
    } else {
      const start = 2 + rand(5);
      const step = pick([2, 3, 4, 5]);
      const seq = [start, start + step, start + 2 * step, start + 3 * step];
      correct = start + 4 * step;
      q = "Sıradaki sayı nedir? " + seq.join(", ") + ", …";
      wrong = [correct + step, correct - step, start + 5, seq[3] + 1];
    }

    const ch = uniqueChoices(correct, wrong);
    return { subject: "math", q, a: ch.a, ok: ch.ok, generated: true, source: "local", grade: g };
  }

  const TR_EQ = [
    ["güzel", "hoş"], ["cesur", "yiğit"], ["mutlu", "sevinçli"], ["hızlı", "çabuk"],
    ["akıllı", "zeki"], ["büyük", "iri"], ["küçük", "ufak"], ["zor", "güç"]
  ];
  const TR_OPP = [
    ["sıcak", "soğuk"], ["aç", "tok"], ["uzun", "kısa"], ["ağır", "hafif"],
    ["yeni", "eski"], ["doğru", "yanlış"], ["ileri", "geri"], ["kalın", "ince"]
  ];
  const TR_VERB = ["koşmak", "okumak", "yazmak", "gülmek", "yüzmek", "uyumak"];
  const TR_NOUN = ["kitap", "masa", "okul", "kalem", "bahçe", "öğrenci"];
  const TR_ADJ = ["kırmızı", "mavi", "büyük", "sessiz", "parlak"];

  function trOne() {
    const kind = pick(["eq", "opp", "pos", "spell", "proverb"]);
    if (kind === "eq") {
      const [w, eq] = pick(TR_EQ);
      const others = shuffle(TR_EQ.filter((x) => x[0] !== w).map((x) => x[1])).slice(0, 3);
      const ch = uniqueChoices(eq, others.concat(["kötü", "yavaş", "üzgün"]));
      return {
        subject: "tr",
        q: "“" + w.charAt(0).toUpperCase() + w.slice(1) + "” sözcüğünün eş anlamlısı hangisidir?",
        a: ch.a,
        ok: ch.ok,
        generated: true,
        source: "local"
      };
    }
    if (kind === "opp") {
      const [w, opp] = pick(TR_OPP);
      const others = shuffle(TR_OPP.filter((x) => x[0] !== w).map((x) => x[1])).slice(0, 3);
      const ch = uniqueChoices(opp, others);
      return {
        subject: "tr",
        q: "“" + w.charAt(0).toUpperCase() + w.slice(1) + "” sözcüğünün zıt anlamlısı hangisidir?",
        a: ch.a,
        ok: ch.ok,
        generated: true,
        source: "local"
      };
    }
    if (kind === "pos") {
      const mode = pick(["fiil", "isim", "sıfat"]);
      let correct;
      let wrong;
      if (mode === "fiil") {
        correct = pick(TR_VERB);
        wrong = TR_NOUN.concat(TR_ADJ);
      } else if (mode === "isim") {
        correct = pick(TR_NOUN);
        wrong = TR_VERB.concat(TR_ADJ);
      } else {
        correct = pick(TR_ADJ);
        wrong = TR_VERB.concat(TR_NOUN);
      }
      const ch = uniqueChoices(correct, wrong);
      return {
        subject: "tr",
        q: "Hangisi " + mode + "dir?",
        a: ch.a,
        ok: ch.ok,
        generated: true,
        source: "local"
      };
    }
    if (kind === "spell") {
      const pairs = [
        ["her şey", "herşey"],
        ["hiçbir", "hiç bir"],
        ["bir şey", "birşey"],
        ["yalnız", "yanlız"],
        ["sadece", "sadace"]
      ];
      const [good, bad] = pick(pairs);
      const ch = uniqueChoices(good, [bad, bad.replace(" ", ""), good + " ", "hiçbiri"]);
      return {
        subject: "tr",
        q: "Hangisi doğru yazılmıştır?",
        a: ch.a,
        ok: ch.ok,
        generated: true,
        source: "local"
      };
    }
    const proverbs = [
      ["Damlaya damlaya … olur.", "deniz", ["göl", "dere", "yağmur"]],
      ["Acele işe … karışır.", "şeytan", ["mutluluk", "kolaylık", "başarı"]],
      ["Sakla samanı … gerekir.", "gelir", ["gider", "yeter", "kalır"]]
    ];
    const [prompt, ans, distract] = pick(proverbs);
    const ch = uniqueChoices(ans, distract);
    return {
      subject: "tr",
      q: "Atasözünü tamamla: " + prompt,
      a: ch.a,
      ok: ch.ok,
      generated: true,
      source: "local"
    };
  }

  const FEN = [
    ["Dünya’nın uydusu hangisidir?", "Ay", ["Güneş", "Mars", "Venüs"]],
    ["Suyun katı hâli nedir?", "Buz", ["Buhar", "Yağmur", "Bulut"]],
    ["Güneş bir … dir.", "yıldız", ["gezegen", "uydu", "kuyrukluyıldız"]],
    ["Solunum organımız hangisidir?", "Akciğer", ["Mide", "Böbrek", "Karaciğer"]],
    ["Mıknatıs neyi çeker?", "Demir", ["Tahta", "Cam", "Plastik"]],
    ["Fotosentez için hangisi gerekir?", "Işık, su, karbondioksit", ["Sadece taş", "Karanlık", "Sadece rüzgâr"]],
    ["Kalp ne işe yarar?", "Kanı pompalamak", ["Düşünmek", "Yemek ezmek", "Işık üretmek"]],
    ["Hangi enerji yenilenebilirdir?", "Güneş", ["Kömür", "Petrol", "Doğalgaz"]],
    ["En yakın yıldız hangisidir?", "Güneş", ["Ay", "Mars", "Kutup Yıldızı"]],
    ["Gece ve gündüz neden oluşur?", "Dünya’nın kendi ekseni etrafında dönmesi", ["Ay tutulması", "Deprem", "Rüzgâr"]]
  ];

  function fenOne() {
    const [q, ans, distract] = pick(FEN);
    const ch = uniqueChoices(ans, distract);
    return { subject: "fen", q, a: ch.a, ok: ch.ok, generated: true, source: "local" };
  }

  const EN = [
    ["“Kitap” İngilizcesi?", "book", ["pen", "desk", "bag"]],
    ["“Kırmızı” İngilizcesi?", "red", ["blue", "green", "yellow"]],
    ["“Hello” ne demektir?", "Merhaba", ["Güle güle", "Teşekkürler", "Özür dilerim"]],
    ["“Cat” nedir?", "Kedi", ["Köpek", "Kuş", "Balık"]],
    ["“Water” nedir?", "Su", ["Ekmek", "Süt", "Çay"]],
    ["“School” ne demektir?", "Okul", ["Ev", "Park", "Market"]],
    ["“Thank you” ne demektir?", "Teşekkür ederim", ["Lütfen", "Hayır", "Evet"]],
    ["“Big” zıt anlamlısı?", "small", ["large", "tall", "long"]],
    ["“Monday” nedir?", "Pazartesi", ["Salı", "Pazar", "Cuma"]],
    ["“Apple” nedir?", "Elma", ["Armut", "Muz", "Üzüm"]],
    ["“Mother” nedir?", "Anne", ["Baba", "Kardeş", "Dede"]],
    ["“Please” ne demektir?", "Lütfen", ["Teşekkürler", "Hayır", "Evet"]]
  ];

  function enOne() {
    const [q, ans, distract] = pick(EN);
    const ch = uniqueChoices(ans, distract);
    return { subject: "en", q, a: ch.a, ok: ch.ok, generated: true, source: "local" };
  }

  function oneLocal(subject, grade) {
    if (subject === "math") return mathOne(grade);
    if (subject === "tr") return trOne();
    if (subject === "fen") return fenOne();
    if (subject === "en") return enOne();
    return pick([
      () => mathOne(grade),
      trOne,
      fenOne,
      enOne
    ])();
  }

  function generateLocal(subject, count, grade) {
    const out = [];
    const seen = new Set();
    let guard = 0;
    while (out.length < count && guard < count * 8) {
      guard += 1;
      const item = subject === "mix"
        ? oneLocal(pick(["math", "tr", "fen", "en"]), grade)
        : oneLocal(subject, grade);
      if (seen.has(item.q)) continue;
      seen.add(item.q);
      out.push(item);
    }
    return out;
  }

  /* ---- Online: Gemini (ücretsiz API anahtarı, öğretmen panelinden) ---- */

  function parseAiJson(text) {
    const cleaned = String(text || "")
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const data = JSON.parse(cleaned);
    const list = Array.isArray(data) ? data : data.questions;
    if (!Array.isArray(list)) return [];
    return list
      .map((row) => {
        if (!row || !row.q || !Array.isArray(row.a) || row.a.length !== 4) return null;
        const ok = Number(row.ok);
        if (ok < 0 || ok > 3) return null;
        return {
          subject: row.subject || "math",
          q: String(row.q).slice(0, 180),
          a: row.a.map((x) => String(x).slice(0, 80)),
          ok,
          generated: true,
          source: "ai"
        };
      })
      .filter(Boolean);
  }

  async function generateOnline(subject, count, apiKey, opts) {
    if (!apiKey || !isOnline()) return [];
    opts = opts || {};
    const label =
      subject === "math" ? "Matematik" :
      subject === "tr" ? "Türkçe" :
      subject === "fen" ? "Fen Bilimleri" :
      subject === "en" ? "İngilizce" : "karışık okul dersleri";
    const band =
      opts.grade === "ilkokul" ? "ilkokul 3-4" :
      opts.grade === "lise" ? "lise 9-12" : "ortaokul 5-8";
    const topicLine = opts.weekTopic
      ? (" Haftalık kazanım: " + opts.weekTopic + ".")
      : "";

    const prompt =
      band + " düzeyinde Türkçe konuşan öğrenciler için " + count +
      " adet çoktan seçmeli soru üret. Ders: " + label + "." + topicLine +
      " Her soruda tam 4 şık olsun. JSON dizi döndür, başka metin yazma. " +
      'Biçim: [{"subject":"math|tr|fen|en","q":"...","a":["A","B","C","D"],"ok":0}]. ' +
      "ok doğru şık indeksidir (0-3). Gerçek ad, iletişim, siyaset yok.";

    const url =
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=" +
      encodeURIComponent(apiKey);

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.8, maxOutputTokens: 2048 }
      })
    });

    if (!res.ok) throw new Error("AI yanıt vermedi (" + res.status + ")");
    const body = await res.json();
    const text =
      body &&
      body.candidates &&
      body.candidates[0] &&
      body.candidates[0].content &&
      body.candidates[0].content.parts &&
      body.candidates[0].content.parts[0] &&
      body.candidates[0].content.parts[0].text;
    return parseAiJson(text);
  }

  async function refresh(subject, count, opts) {
    opts = opts || {};
    const n = count || 12;
    const settings = loadSettings();
    let list = generateLocal(subject, n, opts.grade);
    let mode = "local";

    if (settings.auto && isOnline() && settings.apiKey) {
      try {
        const ai = await generateOnline(
          subject === "mix" ? "mix" : subject,
          Math.min(8, n),
          settings.apiKey,
          opts
        );
        if (ai.length) {
          list = shuffle(ai.concat(list)).slice(0, n);
          mode = "ai";
        }
      } catch (e) {
        mode = "local";
      }
    }

    const cache = loadCache().filter((q) => subject === "mix" || q.subject === subject);
    const merged = shuffle(list.concat(cache)).slice(0, MAX_CACHE);
    const allCached = loadCache()
      .filter((q) => !(subject === "mix" || q.subject === subject))
      .concat(merged);
    saveCache(allCached);
    return { questions: list, mode, online: isOnline() };
  }

  global.KKGenerator = {
    isOnline,
    loadCache,
    loadSettings,
    saveSettings,
    generateLocal,
    generateOnline,
    refresh
  };
})(window);
