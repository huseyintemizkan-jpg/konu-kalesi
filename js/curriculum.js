(function (global) {
  const SUBJECTS = {
    math: "Matematik",
    tr: "Türkçe",
    fen: "Fen",
    en: "İngilizce"
  };

  /** Örnek 4 haftalık müfredat iskeleti — ilkokul / ortaokul / lise */
  const CURRICULUM = {
    ilkokul: {
      label: "İlkokul (1–4)",
      weeks: {
        1: {
          title: "Hafta 1 — Temeller",
          topics: {
            math: { title: "Toplama ve çıkarma", goal: "İki basamaklı sayılarla toplama-çıkarma" },
            tr: { title: "Kelime anlamı", goal: "Eş ve zıt anlamlı basit sözcükler" },
            fen: { title: "Canlılar", goal: "Bitki ve hayvanları ayırt etme" },
            en: { title: "Colors & numbers", goal: "Renkler ve 1–20 sayılar" }
          }
        },
        2: {
          title: "Hafta 2 — Ölçme",
          topics: {
            math: { title: "Çarpmaya giriş", goal: "2–5 ile çarpma" },
            tr: { title: "Cümle", goal: "Büyük harf ve nokta" },
            fen: { title: "Duyu organları", goal: "Beş duyu" },
            en: { title: "Animals", goal: "Temel hayvan kelimeleri" }
          }
        },
        3: {
          title: "Hafta 3 — Geometri",
          topics: {
            math: { title: "Şekiller", goal: "Kare, dikdörtgen, üçgen" },
            tr: { title: "Atasözü", goal: "Basit atasözlerini tamamlama" },
            fen: { title: "Madde halleri", goal: "Katı, sıvı, gaz" },
            en: { title: "School", goal: "Okul eşyaları" }
          }
        },
        4: {
          title: "Hafta 4 — Problem",
          topics: {
            math: { title: "Basit problem", goal: "Tek adımlı sözel problem" },
            tr: { title: "Fiil", goal: "Eylem sözcüklerini tanıma" },
            fen: { title: "Güneş ve Ay", goal: "Gündüz-gece" },
            en: { title: "Greetings", goal: "Hello, thank you, please" }
          }
        }
      }
    },
    ortaokul: {
      label: "Ortaokul (5–8)",
      weeks: {
        1: {
          title: "Hafta 1 — Kesir ve dil",
          topics: {
            math: { title: "Kesirler", goal: "Basit kesirleri karşılaştırma ve toplama" },
            tr: { title: "Fiiller", goal: "Fiil, özne, nesne" },
            fen: { title: "Hücreye giriş", goal: "Canlıların temel birimi" },
            en: { title: "Present simple", goal: "Günlük rutin cümleleri" }
          }
        },
        2: {
          title: "Hafta 2 — Oran ve metin",
          topics: {
            math: { title: "Yüzde", goal: "Yüzde hesaplama" },
            tr: { title: "Paragraf", goal: "Ana düşünce" },
            fen: { title: "Kuvvet ve hareket", goal: "İtme-çekme, sürtünme" },
            en: { title: "Vocabulary", goal: "Okul ve ev kelimeleri" }
          }
        },
        3: {
          title: "Hafta 3 — Cebir başlangıç",
          topics: {
            math: { title: "Denklem", goal: "Bir bilinmeyenli basit denklem" },
            tr: { title: "Yazım", goal: "Birleşik ve ayrı yazım" },
            fen: { title: "Madde ve ısı", goal: "Isı ile sıcaklık farkı" },
            en: { title: "Past simple", goal: "Düzenli fiiller -ed" }
          }
        },
        4: {
          title: "Hafta 4 — Geometri",
          topics: {
            math: { title: "Alan çevre", goal: "Dikdörtgen ve kare alanı" },
            tr: { title: "Deyimler", goal: "Sık kullanılan deyimler" },
            fen: { title: "Elektrik", goal: "Basit elektrik devresi" },
            en: { title: "Reading", goal: "Kısa metin anlama" }
          }
        }
      }
    },
    lise: {
      label: "Lise (9–12)",
      weeks: {
        1: {
          title: "Hafta 1 — Sayılar ve paragraf",
          topics: {
            math: { title: "Denklemler", goal: "Doğrusal denklem çözme" },
            tr: { title: "Paragraf yorumu", goal: "Ana fikir ve yardımcı fikir" },
            fen: { title: "Fizik: hareket", goal: "Hız, yol, zaman" },
            en: { title: "Tenses review", goal: "Present / past ayrımı" }
          }
        },
        2: {
          title: "Hafta 2 — Fonksiyon ve dil",
          topics: {
            math: { title: "Oran-orantı", goal: "Problemlerde orantı" },
            tr: { title: "Anlatım bozukluğu", goal: "Temel anlatım hataları" },
            fen: { title: "Kimya: atom", goal: "Atom ve periyodik tabloya giriş" },
            en: { title: "Academic words", goal: "Sık akademik kelimeler" }
          }
        },
        3: {
          title: "Hafta 3 — Geometri",
          topics: {
            math: { title: "Üçgenler", goal: "Üçgen eşitsizliği ve açılar" },
            tr: { title: "Sözcükte yapı", goal: "Kök, ek, gövde" },
            fen: { title: "Biyoloji: hücre", goal: "Organel görevleri" },
            en: { title: "Conditionals", goal: "If + present (type 1)" }
          }
        },
        4: {
          title: "Hafta 4 — Problem çözme",
          topics: {
            math: { title: "Problemler", goal: "Çok adımlı sayı problemleri" },
            tr: { title: "Şiir / düz yazı", goal: "Tür ayırt etme" },
            fen: { title: "Enerji", goal: "Yenilenebilir enerji" },
            en: { title: "Writing short", goal: "Kısa paragraf kurma" }
          }
        }
      }
    }
  };

  function bands() {
    return Object.keys(CURRICULUM).map((id) => ({ id, label: CURRICULUM[id].label }));
  }

  function getBand(band) {
    return CURRICULUM[band] || CURRICULUM.ortaokul;
  }

  function getWeek(band, week) {
    const b = getBand(band);
    return b.weeks[week] || b.weeks[1];
  }

  function getTopic(band, week, subject) {
    const w = getWeek(band, week);
    return (w.topics && w.topics[subject]) || null;
  }

  function subjectLabel(s) {
    return SUBJECTS[s] || (s === "mix" ? "Karışık" : s);
  }

  function gradesForBand(band) {
    if (band === "ilkokul") return [1, 2, 3, 4];
    if (band === "lise") return [9, 10, 11, 12];
    return [5, 6, 7, 8];
  }

  function bandLabel(band) {
    if (band === "ilkokul") return "İlkokul";
    if (band === "lise") return "Lise";
    return "Ortaokul";
  }

  function listTopicsForSubject(band, subject, gradeLevel) {
    const b = getBand(band);
    const out = [];
    Object.keys(b.weeks).forEach((wk) => {
      const weekNum = Number(wk);
      const week = b.weeks[wk];
      const topic = week.topics && week.topics[subject];
      if (!topic) return;
      out.push({
        id: band + "-" + subject + "-w" + weekNum,
        week: weekNum,
        weekTitle: week.title,
        subject,
        title: topic.title,
        goal: topic.goal,
        gradeLevel: gradeLevel || null,
        label: "Hafta " + weekNum + " · " + topic.title
      });
    });
    return out;
  }

  global.KKCurriculum = {
    SUBJECTS,
    CURRICULUM,
    bands,
    getBand,
    getWeek,
    getTopic,
    subjectLabel,
    gradesForBand,
    bandLabel,
    listTopicsForSubject
  };
})(window);
