/*
 * NomiPrash engine: mesin hitung penebak ukuran nominal dan suaian.
 * Copyright 2026 M.Prash. Lisensi Apache 2.0, lihat LICENSE dan NOTICE.
 * SPDX-License-Identifier: Apache-2.0
 *
 * Masukan : hasil ukur lubang dan poros (mm atau inci) dari satu atau beberapa pasangan sejenis, alat ukur, perkiraan aus.
 * Keluaran: 3 kandidat (nominal + suaian) dengan tingkat keyakinan, peluang bahwa suaiannya di luar daftar,
 *           peringatan, dan saran ukur ulang.
 *
 * Bisa dipakai di browser (<script src="nomiprash-engine.js">, lalu NomiPrash.guess(...))
 * dan di Node.js (require("./nomiprash-engine.js")). Tanpa pustaka lain, tanpa kirim data.
 *
 * Nilai toleransi dihitung dari rumus sistem ISO 286 (ukuran sampai 500 mm), bukan disalin sebagai tabel.
 * Standar menyatakan nilai terbitannya yang berlaku bila berbeda dari rumus. Selisih itu dicatat
 * satu per satu di IT_ADJUST dan DEV_ADJUST. Untuk part kritis, cek ke dokumen ISO 286-1 dan 286-2.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.NomiPrash = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const ABOUT = Object.freeze({ name: "NomiPrash", author: "M.Prash", copyright: "Copyright 2026 M.Prash", license: "Apache-2.0" });

  // ---------------------------------------------------------------- toleransi

  // Batas atas tiap rentang ukuran (mm). Rentang berarti "di atas ... sampai dengan ...".
  const MAIN_STEPS = [3, 6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400, 500];
  // Rentang yang lebih rapat, dipakai huruf c, r, s, dan u.
  const FINE_STEPS = [3, 6, 10, 14, 18, 24, 30, 40, 50, 65, 80, 100, 120, 140, 160, 180,
    200, 225, 250, 280, 315, 355, 400, 450, 500];

  const IT_MULTIPLIER = { 5: 7, 6: 10, 7: 16, 8: 25, 9: 40, 10: 64, 11: 100 };

  // Koreksi (µm) dari hasil rumus yang dibulatkan ke nilai terbitan. Kunci: batas atas rentang.
  const IT_ADJUST = {
    6: { 3: 1, 6: 1, 400: 1, 500: 1 },
    7: { 3: 1, 10: 1, 18: 1, 500: 1 },
    9: { 3: 3, 6: 1 },
    10: { 3: 5, 6: 1, 10: 1, 18: 1 },
    11: { 3: 6, 6: 2, 50: 5, 80: 5, 400: 10, 500: 10 },
  };
  const DEV_ADJUST = {
    c: { 3: 2, 14: 10, 18: 5, 24: 15, 30: 10, 40: 15, 80: -5, 100: 5, 120: -5, 200: -10, 280: -10, 450: 10, 500: 10 },
    d: { 10: 1 },
    e: { 120: 2, 400: 5 },
    f: { 3: -1, 400: 2, 500: 3 },
    g: { 3: -1 },
    k: { 3: -1 },
    m: { 3: -2 },
    n: { 3: -2, 120: -1 },
    r: { 3: 1, 14: 1, 18: 1, 40: 1, 50: 1, 160: -1, 200: -1, 225: -1, 500: 2 },
    u: { 3: 6, 6: 7, 10: 5, 14: 3, 18: -1, 24: -1, 280: -1, 315: 2, 355: -2, 400: 1, 450: 2, 500: 2 },
  };

  function checkSize(size) {
    if (typeof size !== "number" || !(size > 0 && size <= 500)) {
      throw new RangeError("Ukuran harus di atas 0 sampai 500 mm: " + size);
    }
  }

  function stepOf(steps, size) {
    const i = steps.findIndex((upper) => size <= upper);
    const upper = steps[i];
    // Rentang pertama memakai rata-rata geometrik 1 dan 3 mm.
    const lower = i === 0 ? 1 : steps[i - 1];
    return { upper, mean: Math.sqrt(lower * upper) };
  }

  // Pembulatan ke kelipatan tertentu; kelipatannya bergantung pada besar nilai.
  function roundBy(value, rules) {
    const unit = rules.find(([limit]) => value <= limit)[1];
    return Math.floor(value / unit + 0.5) * unit;
  }
  const ROUND_IT = [[100, 1], [200, 5], [Infinity, 10]];
  const ROUND_CLEARANCE = [[45, 1], [60, 2], [200, 5], [Infinity, 10]];
  const ROUND_INTERFERENCE = [[100, 1], [Infinity, 2]];

  /** Lebar toleransi IT (µm) untuk tingkat 5 sampai 11. */
  function itWidth(grade, size) {
    checkSize(size);
    const multiplier = IT_MULTIPLIER[grade];
    if (!multiplier) throw new RangeError("Tingkat IT tidak didukung: " + grade);
    const { upper, mean } = stepOf(MAIN_STEPS, size);
    const unit = 0.45 * Math.cbrt(mean) + 0.001 * mean;
    return roundBy(multiplier * unit, ROUND_IT) + ((IT_ADJUST[grade] || {})[upper] || 0);
  }

  // p = IT7 + tambahan kecil, s = IT8 + tambahan kecil (sampai 50 mm).
  const P_EXTRA = { 3: -4, 30: 1, 50: 1, 80: 2, 120: 2, 180: 3, 250: 4, 315: 4, 400: 5, 500: 5 };
  const S_EXTRA = { 3: 0, 6: 1, 10: 1, 18: 1, 30: 2, 50: 4 };

  const CLEARANCE = {
    c: (D) => (D <= 40 ? 52 * Math.pow(D, 0.2) : 95 + 0.8 * D),
    d: (D) => 16 * Math.pow(D, 0.44),
    e: (D) => 11 * Math.pow(D, 0.41),
    f: (D) => 5.5 * Math.pow(D, 0.41),
    g: (D) => 2.5 * Math.pow(D, 0.34),
  };

  function interferenceValue(letter, size) {
    const main = stepOf(MAIN_STEPS, size);
    const fine = stepOf(FINE_STEPS, size);
    switch (letter) {
      case "k": return 0.6 * Math.cbrt(main.mean);
      case "m": return itWidth(7, size) - itWidth(6, size);
      case "n": return 5 * Math.pow(main.mean, 0.34);
      case "p": return itWidth(7, size) + (P_EXTRA[main.upper] || 0);
      case "s": return size <= 50
        ? itWidth(8, size) + S_EXTRA[main.upper]
        : itWidth(7, size) + 0.4 * fine.mean;
      case "r": return Math.sqrt(shaftZone("p6", size).ei * shaftZone("s6", size).ei);
      case "u": return itWidth(7, size) + fine.mean;
      default: throw new RangeError("Huruf poros tidak didukung: " + letter);
    }
  }

  function parseClass(name, pattern) {
    const match = pattern.exec(name);
    if (!match) throw new RangeError("Kelas toleransi tidak didukung: " + name);
    return { letter: match[1], grade: Number(match[2]) };
  }

  /** Zona toleransi poros (µm terhadap nominal): es = batas atas, ei = batas bawah. */
  function shaftZone(name, size) {
    const { letter, grade } = parseClass(name, /^(js|[cdefghkmnprsu])(\d+)$/);
    const width = itWidth(grade, size);
    if (letter === "h") return { es: 0, ei: -width };
    if (letter === "js") return { es: width / 2, ei: -width / 2 };
    const { upper, mean } = stepOf(letter === "c" || letter === "r" || letter === "u" ? FINE_STEPS : MAIN_STEPS, size);
    const adjust = (DEV_ADJUST[letter] || {})[upper] || 0;
    if (CLEARANCE[letter]) {
      const es = -(roundBy(CLEARANCE[letter](mean), ROUND_CLEARANCE) + adjust);
      return { es, ei: es - width };
    }
    // Untuk k, nilai di atas nol hanya berlaku pada IT4 sampai IT7.
    const ei = letter === "k" && grade > 7
      ? 0
      : roundBy(interferenceValue(letter, size), ROUND_INTERFERENCE) + adjust;
    return { es: ei + width, ei };
  }

  /**
   * Zona toleransi lubang (µm terhadap nominal): ES = batas atas, EI = batas bawah.
   * Lubang selain H adalah cermin poros berhuruf sama. Untuk K sampai N (sampai IT8) dan P sampai U (sampai IT7)
   * pada ukuran di atas 3 mm, batasnya digeser selisih dua tingkat IT, supaya sesaknya sama dengan basis lubang.
   */
  function holeZone(name, size) {
    const { letter, grade } = parseClass(name, /^(JS|[CDEFGHKMNPRSU])(\d+)$/);
    const width = itWidth(grade, size);
    if (letter === "H") return { ES: width, EI: 0 };
    if (letter === "JS") return { ES: width / 2, EI: -width / 2 };
    const lower = letter.toLowerCase();
    if (CLEARANCE[lower]) {
      const EI = -shaftZone(lower + grade, size).es;
      return { ES: EI + width, EI };
    }
    const tight = "KMN".includes(letter);
    if (tight && grade > 8) throw new RangeError("Kelas toleransi tidak didukung: " + name);
    const shift = size > 3 && grade <= (tight ? 8 : 7) ? width - itWidth(grade - 1, size) : 0;
    // Satu pengecualian di standar: M6 pada 250 sampai 315 mm.
    const ES = letter === "M" && grade === 6 && size > 250 && size <= 315 ? -9
      : shift - shaftZone(lower + Math.min(grade, 7), size).ei;
    return { ES, EI: ES - width };
  }

  /** Batas lubang dan poros, celah, dan jenis suaian untuk mis. fitInfo(25, "H7/g6"). */
  function fitInfo(size, fit) {
    checkSize(size);
    const key = size + " " + fit;
    if (!fitCache.has(key)) fitCache.set(key, Object.freeze(computeFit(size, fit)));
    return fitCache.get(key);
  }
  const fitCache = new Map();

  function computeFit(size, fit) {
    const [holeClass, shaftClass] = fit.split("/");
    const hole = Object.freeze(holeZone(holeClass, size));
    const shaft = Object.freeze(shaftZone(shaftClass, size));
    const minClearance = hole.EI - shaft.es;
    const maxClearance = hole.ES - shaft.ei;
    return { hole, shaft, minClearance, maxClearance, type: typeOf(hole, shaft) };
  }

  function typeOf(hole, shaft) {
    return hole.EI >= shaft.es ? "clearance" : hole.ES <= shaft.ei ? "interference" : "transition";
  }

  // ---------------------------------------------------------------- penebak

  // Basis lubang (H), dari paling longgar ke paling sesak.
  const FITS_HOLE = ["H11/c11", "H10/d9", "H9/d9", "H9/e8", "H8/e8", "H8/f7", "H7/f7", "H7/g6",
    "H11/h11", "H10/h9", "H8/h7", "H7/h6", "H7/js6", "H7/k6", "H7/m6", "H7/n6", "H7/p6", "H7/p7",
    "H7/r6", "H7/s6", "H7/u6"];
  // Basis poros (h). H7/h6 termasuk keduanya dan sudah ada di atas.
  const FITS_SHAFT = ["C11/h11", "D9/h9", "F8/h7", "G7/h6", "K7/h6", "N7/h6", "P7/h6", "S7/h6", "U7/h6"];
  // Daftar bawaan. Semua suaian diberi bobot sama; frekuensi pemakaiannya tidak diketahui.
  const FITS = [...FITS_HOLE, ...FITS_SHAFT];
  // Daftar pendek, hanya untuk membandingkan di simulasi.
  const FITS_COMMON = ["H11/c11", "H9/d9", "H8/e8", "H8/f7", "H7/g6", "H7/h6", "H7/js6",
    "H7/k6", "H7/m6", "H7/n6", "H7/p6", "H7/r6", "H7/s6"];
  // 8 suaian yang dipakai studi kelayakan.
  const FITS_STUDY = ["H11/c11", "H9/d9", "H8/f7", "H7/g6", "H7/h6", "H7/k6", "H7/n6", "H7/p6"];

  /*
   * "Di luar daftar": kemungkinan bahwa suaian asli tidak ada di daftar. Tanpa ini penebak bisa yakin tetapi salah.
   * Wakilnya semua pasangan kelas di bawah yang tidak ada di daftar. OUTSIDE adalah bobot awalnya: dipilih dari
   * simulasi supaya jawaban "yakin" tetap benar sekitar 80% walau separuh part memakai suaian di luar daftar.
   * Ini bukan data lapangan. Setel lagi setelah ada hasil ukur part nyata.
   */
  const OUTSIDE = 0.3;
  const classList = (letters, from, to) => letters.flatMap((l) =>
    Array.from({ length: to - from + 1 }, (_, i) => l + (from + i)));
  const OTHER_HOLES = [...classList(["C", "D", "E", "F", "G", "H"], 6, 11), ...classList(["JS"], 6, 9),
    ...classList(["K", "M", "N", "P", "R", "S", "U"], 6, 8)];
  const OTHER_SHAFTS = [...classList(["c", "d", "e", "f", "g", "h"], 5, 11), ...classList(["js"], 5, 9),
    ...classList(["k", "m", "n", "p", "r", "s", "u"], 5, 8)];
  // [bobot, lubang yang dipakai, poros yang dipakai]: basis lubang, basis poros, dan kombinasi bebas.
  const OTHER_GROUPS = [
    [0.4, (h) => /^H\d/.test(h), () => true],
    [0.4, () => true, (s) => /^h\d/.test(s)],
    [0.2, () => true, () => true],
  ].map(([weight, holeOk, shaftOk]) => ({ holeOk, shaftOk,
    weight: weight / OTHER_HOLES.filter(holeOk).length / OTHER_SHAFTS.filter(shaftOk).length }));

  // Alat ukur, semua dalam µm. accuracy: batas galat; repeatability: simpangan baku antar pembacaan.
  // Angka sama dengan studi kelayakan. Ganti dengan data kalibrasi alat bila ada.
  const TOOLS = {
    caliper: { accuracy: 20, repeatability: 10, resolution: 10 },
    outsideMicrometer: { accuracy: 2, repeatability: 2, resolution: 1 },
    digitalMicrometer: { accuracy: 1, repeatability: 1, resolution: 1 },
    insideMicrometer: { accuracy: 4, repeatability: 2, resolution: 1 },
    boreGauge: { accuracy: 2, repeatability: 2, resolution: 1 },
    // Batas galat dan skala mikrometer 3 titik ikut ukuran. steps: [sampai mm, accuracy, resolution].
    threePointMicrometer: { accuracy: 2, repeatability: 2, resolution: 1, range: [2, 300],
      steps: [[12, 2, 1], [62, 3, 5], [100, 4, 5], [200, 5, 5], [300, 6, 5]] },
    // Dua alat pindah: ukurannya diambil di lubang, lalu dibaca dengan mikrometer. Pabrik tidak menulis galatnya karena
    // bergantung pada operator. Angka ini anggapan dari panduan bengkel: sekitar 5-25 µm dan 5-15 µm.
    telescopingGauge: { accuracy: 15, repeatability: 8, resolution: 1, range: [8, 150] },
    smallHoleGauge: { accuracy: 10, repeatability: 5, resolution: 1, range: [3, 13] },
    // CMM: ganti accuracy dengan angka di sertifikat kalibrasi. 3 µm setara CMM jembatan kelas umum untuk part kecil.
    cmm: { accuracy: 3, repeatability: 1, resolution: 0.1 },
  };
  // Pembacaan inci biasanya 0,0001 in; jangka sorong inci 0,0005 in.
  const INCH_RESOLUTION = { caliper: 12.7, digitalMicrometer: 1.27, cmm: 0.1 };

  // Angka satu alat (µm) pada ukuran tertentu (mm). name boleh juga objek { accuracy, repeatability, resolution }.
  function toolAt(name, size, unit) {
    if (typeof name === "object") return name;
    const tool = TOOLS[name];
    if (!tool) return null;
    const step = (tool.steps || []).find(([upper]) => size <= upper) || (tool.steps || []).at(-1);
    const { accuracy, resolution } = step ? { accuracy: step[1], resolution: step[2] } : tool;
    return { ...tool, accuracy, resolution: unit === "in" ? INCH_RESOLUTION[name] || Math.max(resolution, 2.54) : resolution };
  }

  // Aus maksimum per diameter (µm). "unknown" disamakan dengan "worn" supaya tidak salah yakin.
  const WEAR = { new: 0, worn: 20, unknown: 20 };

  const COMMON_SIZES = new Set([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 14, 15, 16, 18, 20, 22, 24, 25, 28,
    30, 32, 35, 38, 40, 42, 45, 48, 50, 55, 60, 63, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125,
    130, 140, 150, 160, 170, 180, 190, 200, 210, 220, 230, 240, 250, 260, 280, 300, 320, 340, 350, 360, 380,
    400, 420, 440, 450, 460, 480, 500]);

  // Bobot awal nominal (dugaan, bukan data lapangan): ukuran umum > bilangan bulat > setengah mm.
  function nominalWeight(size) {
    return COMMON_SIZES.has(size) ? 1 : Number.isInteger(size) ? 0.2 : 0.05;
  }

  function nearbyNominals(low, high) {
    const sizes = [];
    // c11 pada 500 mm bisa 0,88 mm di bawah nominal, jadi cari sampai 1 mm di atas hasil ukur.
    for (let half = Math.ceil((low - 0.5) * 2); half / 2 <= high + 1; half++) {
      if (half >= 2 && half <= 1000) sizes.push(half / 2);
    }
    return sizes;
  }

  // Distribusi normal kumulatif, ketelitian ganda (algoritma Hart, ditulis ulang dari West 2005).
  function normalCdf(x) {
    const z = Math.abs(x);
    let tail = 0;
    if (z <= 37) {
      const e = Math.exp(-z * z / 2);
      if (z < 7.07106781186547) {
        const a = [3.52624965998911e-2, 0.700383064443688, 6.37396220353165, 33.912866078383,
          112.079291497871, 221.213596169931, 220.206867912376];
        const b = [8.83883476483184e-2, 1.75566716318264, 16.064177579207, 86.7807322029461,
          296.564248779674, 637.333633378831, 793.826512519948, 440.413735824752];
        const poly = (c) => c.reduce((sum, k) => sum * z + k, 0);
        tail = e * poly(a) / poly(b);
      } else {
        tail = e / (z + 1 / (z + 2 / (z + 3 / (z + 4 / (z + 0.65))))) / 2.506628274631;
      }
    }
    return x > 0 ? 1 - tail : tail;
  }

  // Integral dari normalCdf((t) / sigma) sampai t.
  function cdfIntegral(t, sigma) {
    const z = t / sigma;
    return t * normalCdf(z) + sigma * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
  }

  /*
   * Peluang (rapat) membaca x bila ukuran asli merata di [lo, hi], ditambah aus merata 0..wear,
   * ditambah galat ukur normal sigma. Untuk poros, aus mengurangi ukuran: pakai cermin di pemanggil.
   */
  function density(x, lo, hi, wear, sigma) {
    const value = wear > 0
      ? (cdfIntegral(x - lo, sigma) - cdfIntegral(x - hi, sigma)
        - cdfIntegral(x - lo - wear, sigma) + cdfIntegral(x - hi - wear, sigma)) / (wear * (hi - lo))
      : (normalCdf((x - lo) / sigma) - normalCdf((x - hi) / sigma)) / (hi - lo);
    return value > 1e-13 ? value : 0; // di bawah ini hanya sisa pembulatan
  }

  // Jarak hasil ukur ke luar zona, dalam kelipatan sigma (0 = di dalam zona).
  function excess(x, lo, hi, wear, sigma) {
    return Math.max(lo - x, x - hi - wear, 0) / sigma;
  }

  /*
   * Ringkas satu sisi (lubang atau poros). parts = satu daftar pembacaan untuk tiap part sejenis.
   * bias  : galat alat, sama untuk semua part karena alatnya sama.
   * noise : galat antar pembacaan, berbeda di tiap part.
   */
  function summarize(side, defaultTool, label, unit) {
    const raw = side && (side.parts || (side.readings && [side.readings]));
    if (!Array.isArray(raw) || !raw.length || !raw.every((l) => Array.isArray(l) && l.length)) {
      throw new TypeError("Isi minimal satu pembacaan " + label + ".");
    }
    const toMm = unit === "in" ? 25.4 : 1;
    raw.flat().forEach((r) => {
      if (typeof r !== "number" || !(r > 0 && r * toMm <= 501)) {
        throw new RangeError("Pembacaan " + label + " tidak valid (maksimal 501 mm): " + r);
      }
    });
    const lists = toMm === 1 ? raw : raw.map((l) => l.map((r) => r * toMm));
    const all = lists.flat();
    const average = all.reduce((a, b) => a + b, 0) / all.length;
    const tool = toolAt(side.tool || defaultTool, average, unit);
    if (!tool || !(tool.accuracy >= 0 && tool.repeatability >= 0 && tool.resolution > 0)) {
      throw new RangeError("Alat ukur " + label + " tidak dikenal: " + side.tool);
    }
    const expected = Math.sqrt(tool.repeatability ** 2 + tool.resolution ** 2 / 12);
    const bias = tool.accuracy / Math.sqrt(3);
    const parts = lists.map((readings) => {
      const n = readings.length;
      const mean = readings.reduce((a, b) => a + b, 0) / n;
      const spread = n > 1
        ? 1000 * Math.sqrt(readings.reduce((a, r) => a + (r - mean) ** 2, 0) / (n - 1))
        : 0;
      const scattered = n >= 3 && spread > 2 * expected;
      // Galat alat tidak hilang dengan dirata-rata; hanya galat antar pembacaan yang mengecil.
      const noise = (scattered ? spread : expected) / Math.sqrt(n);
      return { mean, scattered, noise, sigma: Math.sqrt(bias ** 2 + noise ** 2) };
    });
    return {
      parts,
      bias,
      count: lists.flat().length,
      mean: parts.reduce((a, p) => a + p.mean, 0) / parts.length,
      sigma: Math.max(...parts.map((p) => p.sigma)),
      scattered: parts.some((p) => p.scattered),
      outOfRange: Boolean(tool.range) && (average < tool.range[0] - 0.5 || average > tool.range[1] + 0.5),
    };
  }

  /*
   * Kecocokan semua part satu sisi dengan satu zona [lo, hi]. sign = -1 untuk poros (dicerminkan).
   * score : peluang gabungan. off: jarak ke zona dalam kelipatan sigma, untuk menolak data yang tidak cocok.
   *
   * Part sejenis tidak sepenuhnya bebas satu sama lain. Bila itu diabaikan, simulasi menunjukkan jawaban
   * menjadi terlalu yakin. Karena itu ada tiga hal yang dirata-rata (diintegralkan):
   * 1. Galat alat sama untuk semua part, karena alatnya sama.
   * 2. Part satu setelan mesin bisa mengumpul di sebagian zona (BATCHES).
   * 3. Aus bisa berbeda di tiap part, atau sama di semua part.
   */
  // [bagian zona yang terisi, posisi kumpulan dari 0 (bawah) sampai 1 (atas)]; bobot tiap baris sama.
  const BATCHES = [[1, [0]], [0.5, [0, 0.25, 0.5, 0.75, 1]], [0.25, [0, 1 / 6, 1 / 3, 0.5, 2 / 3, 5 / 6, 1]]];

  // Titik dan bobot untuk geseran bersama: galat alat, dengan atau tanpa aus yang sama di semua part.
  function commonShifts({ parts, bias }, wear) {
    const step = Math.max(Math.min(...parts.map((p) => p.noise)), (8 * bias + wear) / 400) / 2;
    const from = -4 * bias, to = 4 * bias;
    const grid = (end, weightAt) => {
      const count = Math.max(1, Math.ceil((end - from) / Math.min(step, bias / 4 || step)));
      const points = Array.from({ length: count + 1 }, (_, i) => from + (end - from) * i / count);
      const weights = points.map(weightAt);
      const sum = weights.reduce((p, w) => p + w, 0);
      return points.map((shift, i) => [shift, weights[i] / sum]);
    };
    const toolOnly = bias > 0 ? grid(to, (t) => Math.exp(-((t / bias) ** 2) / 2)) : [[0, 1]];
    const modes = [[toolOnly, wear]];
    if (wear > 0) {
      modes.push([bias > 0 ? grid(to + wear, (t) => normalCdf(t / bias) - normalCdf((t - wear) / bias))
        : grid(wear, () => 1), 0]);
    }
    return { toolOnly, modes };
  }

  function sideMatch(side, nominal, sign, lo, hi, wear) {
    const { parts, bias } = side;
    const xs = parts.map((p) => sign * (p.mean - nominal) * 1000);
    if (xs.length === 1) {
      const { sigma } = parts[0];
      return { score: density(xs[0], lo, hi, wear, sigma), off: excess(xs[0], lo, hi, wear, sigma) };
    }
    const { toolOnly, modes } = side.shifts || (side.shifts = commonShifts(side, wear));

    let off = Infinity;
    for (const [shift] of toolOnly) {
      let distance = bias > 0 ? (shift / bias) ** 2 : 0;
      parts.forEach((p, i) => { distance += excess(xs[i] - shift, lo, hi, wear, p.noise) ** 2; });
      off = Math.min(off, distance);
    }
    off = Math.sqrt(off);
    if (off > 7) return { score: 0, off };

    let score = 0;
    for (const [shifts, ownWear] of modes) {
      for (const [share, places] of BATCHES) {
        const width = (hi - lo) * share;
        for (const place of places) {
          const start = lo + (hi - lo - width) * place;
          for (const [shift, weight] of shifts) {
            let product = weight / places.length;
            for (let i = 0; i < xs.length && product > 0; i++) {
              product *= density(xs[i] - shift, start, start + width, ownWear, parts[i].noise);
            }
            score += product;
          }
        }
      }
    }
    return { score: score / modes.length / BATCHES.length, off };
  }

  function wearLimit(value) {
    const limit = value === undefined ? WEAR.unknown : typeof value === "number" ? value : WEAR[value];
    if (!(limit >= 0 && limit <= 1000)) throw new RangeError("Aus tidak valid: " + value);
    return limit;
  }

  // Kedua ukuran dekat dengan kelipatan 1/16 inci yang sama?
  function nearInch(hole, shaft) {
    const inch = Math.round((hole + shaft) / 2 / 25.4 * 16) * 25.4 / 16;
    return inch >= 6 && Math.max(Math.abs(hole - inch), Math.abs(shaft - inch)) <= 0.06;
  }

  const MESSAGES = {
    OUTSIDE: ["Suaiannya kemungkinan besar tidak ada di daftar. Pakai nominal dan jenisnya aja.",
      "The fit is probably not in the list. Use only the nominal and the type."],
    INCH: ["Mirip ukuran inci. Suaian inci belum didukung.",
      "Close to an inch size. Inch fits are not supported."],
    TOOL_RANGE: ["Ukuran ini di luar jangkauan umum alatnya.",
      "This size is outside the tool's usual range."],
    NO_MATCH: ["Cek satuan, hasil baca, dan ausnya. Bisa juga ini suaian khusus.",
      "Check units, readings and wear. It may also be a special fit."],
    MIXED: ["Tidak ada satu suaian yang cocok untuk semua pasangan. Cek angkanya dan pastikan part-nya sejenis.",
      "No single fit matches all pairs. Check the numbers and make sure the parts are the same type."],
    NOT_SURE: ["Belum pasti, keyakinannya di bawah 80%.",
      "Not certain, confidence is below 80%."],
    FEW_READINGS: ["Angkanya kurang dari 3. Ukur lagi di posisi lain.",
      "Fewer than 3 readings. Measure at more positions."],
    SCATTERED: ["Hasil ukur terlalu menyebar. Part-nya mungkin lonjong, tirus, atau salah baca.",
      "Readings scatter too much. The part may be out of round, tapered, or misread."],
    USE_FINER_TOOL: ["Ukur ulang pakai alat yang lebih presisi. Tambah angka aja hampir tidak membantu.",
      "Use a finer tool. More readings alone barely help."],
    CHECK_WEAR: ["Aus menurunkan keyakinan. Coba ukur bagian yang tidak aus, lalu pilih Baru.",
      "Wear lowers confidence. Measure an unworn area and choose New."],
    CLUSTERED: ["Ukuran part hampir sama semua, jadi suaian dengan toleransi lebih lebar masih mungkin.",
      "The parts are nearly the same size, so a fit with a wider tolerance is still possible."],
    OVERLAP: ["Zona suaiannya tumpang tindih. Tambah pasangan atau pilih sesuai fungsi part.",
      "These fit zones overlap. Add pairs or decide by function."],
  };

  /**
   * Tebak ukuran nominal dan suaian.
   *
   * guess({
   *   hole:  { readings: [25.01, ...], tool: "insideMicrometer", wear: "new" },
   *   shaft: { readings: [24.98, ...], tool: "outsideMicrometer", wear: "new" },
   *   fits: NomiPrash.FITS,          // opsional
   *   nominals: [20, 25, 30],        // opsional; bila kosong dicari otomatis
   *   outside: NomiPrash.OUTSIDE,    // opsional; bobot awal "di luar daftar", 0 = daftar dianggap lengkap
   * })
   *
   * Untuk beberapa pasangan sejenis, ganti readings dengan parts, satu daftar per part:
   *   hole: { parts: [[25.01, 25.012], [25.008]], tool: ..., wear: ... }
   * Jumlah lubang dan poros boleh berbeda. Semua part satu sisi dianggap diukur dengan alat yang sama.
   *
   * Satuan pembacaan: unit "mm" (bawaan) atau "in". Hasilnya selalu mm dan µm.
   *
   * tool boleh nama di TOOLS atau { accuracy, repeatability, resolution } dalam µm.
   * wear boleh "new", "worn", "unknown", atau angka µm (aus maksimum pada diameter).
   *
   * status: "decisive"   suaian teratas berkeyakinan minimal 80%
   *         "candidates" belum pasti, pakai sebagai daftar kandidat
   *         "outside"    peluang di luar daftar minimal 50%
   *         "no_match"   tidak ada zona yang cocok, juga di luar daftar
   */
  function guess(input) {
    const unit = input.unit || "mm";
    if (unit !== "mm" && unit !== "in") throw new RangeError("Satuan tidak dikenal: " + unit);
    const hole = summarize(input.hole, "insideMicrometer", "lubang", unit);
    const shaft = summarize(input.shaft, "outsideMicrometer", "poros", unit);
    const holeWear = wearLimit(input.hole.wear);
    const shaftWear = wearLimit(input.shaft.wear);
    const fits = input.fits || FITS;
    const auto = !input.nominals;
    const means = [...hole.parts, ...shaft.parts].map((p) => p.mean);
    const several = hole.parts.length > 1 || shaft.parts.length > 1;
    const nominals = auto
      ? nearbyNominals(Math.min(...means), Math.max(...means))
      : input.nominals;

    const outside = input.outside === undefined ? OUTSIDE : input.outside;
    if (!(outside >= 0 && outside < 1)) throw new RangeError("Bobot di luar daftar tidak valid: " + outside);
    const listed = new Set(fits);

    const all = [];
    const byNominal = new Map(), byType = { clearance: 0, transition: 0, interference: 0 };
    let total = 0, outsideTotal = 0, outsideBest = { score: 0, off: Infinity };
    const count = (nominal, type, score) => {
      total += score;
      byType[type] += score;
      byNominal.set(nominal, (byNominal.get(nominal) || 0) + score);
    };
    for (const nominal of nominals) {
      const prior = auto ? nominalWeight(nominal) : 1;
      const known = new Map(); // satu kelas dipakai beberapa suaian, jadi dihitung sekali saja
      // Aus membesarkan lubang dan mengecilkan poros. Poros dicerminkan supaya rumusnya sama.
      const matchZone = (isHole, lo, hi) => {
        const key = (isHole ? "H" : "s") + lo + "/" + hi;
        if (!known.has(key)) {
          known.set(key, isHole ? sideMatch(hole, nominal, 1, lo, hi, holeWear) : sideMatch(shaft, nominal, -1, -hi, -lo, shaftWear));
        }
        return known.get(key);
      };
      const match = (name) => {
        const isHole = /^[A-Z]/.test(name);
        const zone = isHole ? holeZone(name, nominal) : shaftZone(name, nominal);
        return { ...(isHole ? matchZone(true, zone.EI, zone.ES) : matchZone(false, zone.ei, zone.es)), name, zone };
      };
      for (const fit of fits) {
        const info = fitInfo(nominal, fit);
        const h = matchZone(true, info.hole.EI, info.hole.ES);
        const s = matchZone(false, info.shaft.ei, info.shaft.es);
        const score = prior * (1 - outside) / fits.length * h.score * s.score;
        count(nominal, info.type, score);
        all.push({ nominal, fit, score, off: Math.max(h.off, s.off), info });
      }
      if (!outside) continue;
      const holes = OTHER_HOLES.map(match).filter((m) => m.score > 0);
      const shafts = OTHER_SHAFTS.map(match).filter((m) => m.score > 0);
      for (const h of holes) {
        for (const s of shafts) {
          if (listed.has(h.name + "/" + s.name)) continue;
          const weight = OTHER_GROUPS.reduce((sum, g) =>
            sum + (g.holeOk(h.name) && g.shaftOk(s.name) ? g.weight : 0), 0);
          const score = prior * outside * weight * h.score * s.score;
          count(nominal, typeOf(h.zone, s.zone), score);
          outsideTotal += score;
          if (score > outsideBest.score) outsideBest = { score, off: Math.max(h.off, s.off) };
        }
      }
    }
    all.sort((a, b) => b.score - a.score);

    const share = (score) => (total > 0 ? score / total : 0);
    const listOk = all.length > 0 && all[0].score > 0 && all[0].off <= 3;
    const outsideOk = outsideBest.off <= 3;
    const matched = listOk || outsideOk;
    const candidates = !listOk ? [] : all.slice(0, 3).filter((c) => c.score > 0).map((c) => ({
      nominal: c.nominal,
      fit: c.fit,
      confidence: share(c.score),
      type: c.info.type,
      holeLimits: [c.nominal + c.info.hole.EI / 1000, c.nominal + c.info.hole.ES / 1000],
      shaftLimits: [c.nominal + c.info.shaft.ei / 1000, c.nominal + c.info.shaft.es / 1000],
      clearance: [c.info.minClearance, c.info.maxClearance],
    }));
    const best = candidates[0];
    const outsideConfidence = matched ? share(outsideTotal) : 0;
    const beyond = matched && (!best || outsideConfidence >= 0.5);
    const decisive = Boolean(best) && best.confidence >= 0.8;
    const top = (entries) => entries.reduce((a, b) => (b[1] > a[1] ? b : a));
    // Tiga tingkat jawaban: nominal, jenis, lalu kelas (kandidat). Dua yang pertama ikut menghitung yang di luar daftar.
    const [nominal, nominalScore] = matched ? top([...byNominal]) : [null, 0];
    const [type, typeScore] = matched ? top(Object.entries(byType)) : [null, 0];
    const middle = (hole.mean + shaft.mean) / 2;
    const nearest = [...COMMON_SIZES].reduce((a, b) => (Math.abs(b - middle) < Math.abs(a - middle) ? b : a));

    const codes = [];
    if (!matched) codes.push(several ? "MIXED" : "NO_MATCH");
    else if (beyond) codes.push("OUTSIDE");
    else if (!decisive) codes.push("NOT_SURE");
    if ((!matched || beyond || !Number.isInteger(nominal)) && nearInch(hole.mean, shaft.mean)) codes.push("INCH");
    if (hole.outOfRange || shaft.outOfRange) codes.push("TOOL_RANGE");
    if (Math.min(hole.count, shaft.count) < 3) codes.push("FEW_READINGS");
    if (hole.scattered || shaft.scattered) codes.push("SCATTERED");
    if (best && !beyond) {
      // Lima part atau lebih, tetapi mengisi kurang dari separuh zona.
      const bunched = (side, [low, high]) => side.parts.length >= 5
        && Math.max(...side.parts.map((p) => p.mean)) - Math.min(...side.parts.map((p) => p.mean)) < (high - low) / 2;
      if (bunched(hole, best.holeLimits) || bunched(shaft, best.shaftLimits)) codes.push("CLUSTERED");
    }
    if (best && !beyond && !decisive) {
      // Alat dianggap terlalu kasar bila galatnya melebihi seperempat lebar zona yang tersempit.
      const coarse = hole.sigma > (best.holeLimits[1] - best.holeLimits[0]) * 250
        || shaft.sigma > (best.shaftLimits[1] - best.shaftLimits[0]) * 250;
      if (coarse) codes.push("USE_FINER_TOOL");
      if (holeWear > 0 || shaftWear > 0) codes.push("CHECK_WEAR");
      if (!coarse && holeWear === 0 && shaftWear === 0) codes.push("OVERLAP");
    }

    return {
      status: !matched ? "no_match" : beyond ? "outside" : decisive ? "decisive" : "candidates",
      candidates,
      nominal,
      nominalConfidence: share(nominalScore),
      type,
      typeConfidence: share(typeScore),
      outsideConfidence,
      standard: "ISO286",
      unit: "mm",
      nearest, // ukuran umum terdekat; hanya petunjuk saat status "no_match"
      measured: {
        hole: hole.mean,
        shaft: shaft.mean,
        clearance: (hole.mean - shaft.mean) * 1000,
        holeSigma: hole.sigma,
        shaftSigma: shaft.sigma,
        holes: hole.parts.map((p) => p.mean),
        shafts: shaft.parts.map((p) => p.mean),
      },
      messages: codes.map((code) => ({ code, id: MESSAGES[code][0], en: MESSAGES[code][1] })),
    };
  }

  return { guess, fitInfo, toolAt, holeZone, shaftZone, itWidth, normalCdf, FITS, FITS_HOLE, FITS_SHAFT, FITS_COMMON, FITS_STUDY, TOOLS, WEAR, OUTSIDE,
    MAIN_STEPS, FINE_STEPS, ABOUT };
});
