/*
 * Uji mesin hitung NomiPrash. Jalankan: node test/nomiprash-uji.js (sekitar 5 menit)
 * Uji cepat tanpa simulasi: node test/nomiprash-uji.js cepat
 * Copyright 2026 M.Prash. Lisensi Apache 2.0, lihat LICENSE dan NOTICE.
 * SPDX-License-Identifier: Apache-2.0
 */
"use strict";
const assert = require("node:assert/strict");
const N = require("../nomiprash-engine.js");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("lulus  " + name);
}
const near = (a, b, tol, note) => assert.ok(Math.abs(a - b) <= tol, `${note || ""} ${a} vs ${b}`);

// ---------------------------------------------------------------- toleransi
test("contoh suaian 25 mm", () => {
  const limits = (fit) => { const i = N.fitInfo(25, fit); return [i.hole.ES, i.shaft.ei, i.shaft.es, i.type]; };
  assert.deepEqual(limits("H7/g6"), [21, -20, -7, "clearance"]);
  assert.deepEqual(limits("H7/k6"), [21, 2, 15, "transition"]);
  assert.deepEqual(limits("H7/p6"), [21, 22, 35, "interference"]);
  assert.deepEqual(limits("H11/c11"), [130, -240, -110, "clearance"]);
});
test("batas rentang: 30 mm ikut 18-30, 30,01 mm ikut 30-50", () => {
  assert.equal(N.itWidth(7, 30), 21);
  assert.equal(N.itWidth(7, 30.01), 25);
  assert.equal(N.shaftZone("c11", 40).es, -120);
  assert.equal(N.shaftZone("c11", 40.01).es, -130);
});
test("lebar toleransi selalu naik mengikuti tingkat dan ukuran", () => {
  for (const g of [5, 6, 7, 8, 9, 10, 11]) {
    N.MAIN_STEPS.reduce((prev, d) => { const w = N.itWidth(g, d); assert.ok(w > prev); return w; }, 0);
    if (g > 5) N.MAIN_STEPS.forEach((d) => assert.ok(N.itWidth(g, d) > N.itWidth(g - 1, d)));
  }
});
test("contoh u6, p7, dan h9", () => {
  assert.deepEqual([5, 25, 100, 500].map((d) => N.shaftZone("u6", d).ei), [23, 48, 124, 540]);
  assert.deepEqual(N.shaftZone("p7", 20), { es: 43, ei: 22 });
  assert.deepEqual(N.shaftZone("h9", 25), { es: 0, ei: -52 });
});
test("ukuran dan kelas di luar cakupan ditolak", () => {
  for (const d of [0, -1, 500.1, NaN, "25"]) assert.throws(() => N.itWidth(7, d), RangeError);
  assert.throws(() => N.shaftZone("x6", 25), RangeError);
  assert.throws(() => N.holeZone("X7", 25), RangeError);
  assert.throws(() => N.itWidth(12, 25), RangeError);
});

test("lubang basis poros: contoh 25 mm, dan aturan khusus", () => {
  const z = (name, d = 25) => { const { ES, EI } = N.holeZone(name, d); return [ES, EI]; };
  assert.deepEqual([z("G7"), z("F8"), z("D9"), z("C11")], [[28, 7], [53, 20], [117, 65], [240, 110]]);
  assert.deepEqual([z("K7"), z("N7"), z("P7"), z("S7"), z("U7")], [[6, -15], [-7, -28], [-14, -35], [-27, -48], [-40, -61]]);
  assert.deepEqual(z("P7", 3), [-6, -16]); // sampai 3 mm tanpa geseran
  assert.deepEqual(z("M6", 300), [-9, -41]); // pengecualian M6
  assert.throws(() => N.holeZone("K9", 25), RangeError);
});
test("basis lubang dan basis poros yang sepasang punya celah yang sama", () => {
  for (const d of [5, 25, 90, 300, 480]) for (const [a, b] of [["H7/g6", "G7/h6"], ["H7/p6", "P7/h6"], ["H7/s6", "S7/h6"], ["H8/f7", "F8/h7"]]) {
    const x = N.fitInfo(d, a), y = N.fitInfo(d, b);
    assert.deepEqual([x.minClearance, x.maxClearance, x.type], [y.minClearance, y.maxClearance, y.type], d + " " + a);
  }
});

// ---------------------------------------------------------------- penebak
const ideal = { accuracy: 0.5, repeatability: 0.2, resolution: 0.1 };
const pair = (hole, shaft, wear = "new", tool) => N.guess({
  hole: { readings: hole, wear, tool }, shaft: { readings: shaft, wear, tool },
});
const mid = (size, fit) => {
  const i = N.fitInfo(size, fit);
  return [size + (i.hole.ES + i.hole.EI) / 2000, size + (i.shaft.es + i.shaft.ei) / 2000];
};
test("part di tengah zona: nominal benar dan suaian masuk 3 besar, 3-480 mm", () => {
  for (const size of [3, 6, 10, 25, 40, 63, 100, 160, 250, 320, 480]) {
    for (const fit of N.FITS) {
      const [h, s] = mid(size, fit);
      const r = pair([h, h, h], [s, s, s], "new", ideal);
      assert.equal(r.candidates[0].nominal, size, size + " " + fit);
      // H8/h7 dikecualikan: titik tengahnya masuk di tiga zona yang lebih sempit (H7/g6, H7/h6, G7/h6).
      if (fit !== "H8/h7") assert.ok(r.candidates.some((c) => c.fit === fit && c.nominal === size), size + " " + fit);
    }
  }
});
test("peluang semua kandidat berjumlah 1", () => {
  const [h, s] = mid(25, "H7/h6");
  const r = N.guess({ hole: { readings: [h], wear: "new" }, shaft: { readings: [s], wear: "new" }, fits: ["H7/h6", "H7/g6", "H8/f7"], nominals: [25] });
  near(r.candidates.reduce((a, c) => a + c.confidence, 0) + r.outsideConfidence, 1, 1e-12);
  assert.ok(r.outsideConfidence > 0);
});
test("suaian di luar daftar: tidak dijawab yakin, nominal dan jenis tetap ada", () => {
  // 25 D9/h9 di tengah zona dulu dijawab H11/h11 dengan keyakinan 99%.
  const q = { hole: { readings: [25.091, 25.091, 25.091], wear: "new" }, shaft: { readings: [24.974, 24.974, 24.974], wear: "new" } };
  assert.equal(N.guess(q).candidates[0].fit, "D9/h9");
  const r = N.guess({ ...q, fits: N.FITS.filter((f) => f !== "D9/h9") });
  assert.notEqual(r.status, "decisive");
  assert.equal(r.nominal, 25);
  assert.equal(r.type, "clearance");
  assert.ok(N.guess({ ...q, fits: N.FITS_HOLE, outside: 0 }).candidates[0].confidence > 0.98);
  // Lubang F8 dengan poros u7: jauh dari semua suaian di daftar.
  const far = pair([25.036, 25.036, 25.036], [25.058, 25.058, 25.058]);
  assert.equal(far.status, "outside");
  assert.equal(far.messages[0].code, "OUTSIDE");
  assert.equal(far.nominal, 25);
  assert.throws(() => N.guess({ ...q, outside: 1 }), RangeError);
});
test("ukuran inci diberi petunjuk", () => {
  for (const [h, s] of [[25.411, 25.387], [12.709, 12.69], [19.058, 19.038]]) {
    assert.ok(pair([h, h, h], [s, s, s]).messages.some((m) => m.code === "INCH"), String(h));
  }
  const [h, s] = mid(25, "H7/g6");
  assert.ok(!pair([h, h, h], [s, s, s]).messages.some((m) => m.code === "INCH"));
});
test("tidak cocok dengan suaian mana pun", () => {
  const r = pair([25.4, 25.4, 25.4], [25.0, 25.0, 25.0]);
  assert.equal(r.status, "no_match");
  assert.deepEqual(r.candidates, []);
  assert.equal(r.nominal, null);
  assert.equal(r.nearest, 25);
});
test("aus tidak diisi dianggap mungkin aus", () => {
  const [h, s] = mid(25, "H7/g6");
  const without = N.guess({ hole: { readings: [h, h, h] }, shaft: { readings: [s, s, s] } });
  assert.deepEqual(without.candidates, pair([h, h, h], [s, s, s], "worn").candidates);
});
test("peringatan ukur ulang", () => {
  const codes = (r) => r.messages.map((m) => m.code);
  const [h, s] = mid(25, "H7/h6");
  assert.ok(codes(pair([h], [s])).includes("FEW_READINGS"));
  assert.ok(codes(pair([h, h, h], [s, s, s], "new", "caliper")).includes("USE_FINER_TOOL"));
  assert.ok(codes(pair([h - 0.02, h, h + 0.02], [s, s, s])).includes("SCATTERED"));
  assert.ok(codes(pair([h, h, h], [s, s, s], "worn")).includes("CHECK_WEAR"));
});
test("masukan salah ditolak", () => {
  assert.throws(() => pair([], [25]), TypeError);
  assert.throws(() => pair([25, NaN], [25]), RangeError);
  assert.throws(() => pair([25], [25], "new", "penggaris"), RangeError);
  assert.throws(() => pair([25], [25], -5), RangeError);
});

// ---------------------------------------------------------------- beberapa pasangan sejenis
const several = (holes, shafts, wear = "new", tool) => N.guess({
  hole: { parts: holes.map((v) => [v, v, v]), wear, tool }, shaft: { parts: shafts.map((v) => [v, v, v]), wear, tool },
});
test("satu part lewat parts sama dengan readings", () => {
  assert.deepEqual(several([25.012], [24.985]), pair([25.012, 25.012, 25.012], [24.985, 24.985, 24.985]));
});
test("beberapa pasangan membedakan suaian yang seri", () => {
  const holes = [20.004, 20.011, 20.018, 20.008, 20.015], shafts = [20.025, 20.017, 20.021, 20.027, 20.019];
  assert.equal(several(holes.slice(0, 1), shafts.slice(0, 1)).status, "candidates");
  const r = several(holes, shafts);
  assert.equal(r.status, "decisive");
  assert.equal(r.candidates[0].fit, "H7/n6");
  assert.deepEqual(several([...holes].reverse(), shafts).candidates.map((c) => c.fit), r.candidates.map((c) => c.fit));
});
test("part yang mengumpul diberi peringatan", () => {
  const codes = (r) => r.messages.map((m) => m.code);
  const holes = [20.004, 20.011, 20.018, 20.008, 20.015];
  assert.ok(codes(several(holes, [20.024, 20.025, 20.024, 20.026, 20.025])).includes("CLUSTERED"));
  assert.ok(!codes(several(holes, [20.025, 20.017, 20.021, 20.027, 20.019])).includes("CLUSTERED"));
});
test("19 lubang dan 19 poros buatan yang mengisi zona 20 H7/p7", () => {
  const spread = (lo, hi) => Array.from({ length: 19 }, (_, i) => [20 + (lo + (hi - lo) * (i + 0.5) / 19) / 1000]);
  const { hole, shaft } = N.fitInfo(20, "H7/p7"), tool = { accuracy: 3, repeatability: 1, resolution: 1 };
  const r = N.guess({ hole: { parts: spread(hole.EI, hole.ES), wear: "new", tool }, shaft: { parts: spread(shaft.ei, shaft.es), wear: "new", tool } });
  assert.equal(r.status, "decisive");
  assert.equal(r.candidates[0].fit, "H7/p7");
});
test("jumlah lubang dan poros boleh berbeda", () => {
  assert.equal(several([25.01, 25.012], [24.985]).candidates[0].nominal, 25);
});
test("part campuran ditolak dengan pesan", () => {
  const r = several([25.01, 30.01], [24.985, 29.985]);
  assert.equal(r.status, "no_match");
  assert.equal(r.messages[0].code, "MIXED");
});
test("daftar part kosong ditolak", () => {
  assert.throws(() => several([], [25]), TypeError);
  assert.throws(() => N.guess({ hole: { parts: [[25], []] }, shaft: { readings: [25] } }), TypeError);
});

// ---------------------------------------------------------------- satuan inci dan alat tambahan
test("pembacaan mm dan inci memberi hasil sama", () => {
  const [h, s] = mid(25, "H7/g6"), side = (v, k) => ({ readings: [v / k, v / k, v / k], wear: "new", tool: ideal });
  const a = N.guess({ hole: side(h, 1), shaft: side(s, 1) }), b = N.guess({ unit: "in", hole: side(h, 25.4), shaft: side(s, 25.4) });
  assert.equal(b.nominal, 25);
  a.candidates.forEach((c, i) => { assert.equal(b.candidates[i].fit, c.fit); near(b.candidates[i].confidence, c.confidence, 1e-6); });
  assert.throws(() => N.guess({ unit: "cm", hole: side(h, 1), shaft: side(s, 1) }), RangeError);
});
test("alat tambahan: angka ikut ukuran, dan peringatan jangkauan", () => {
  assert.deepEqual([10, 25, 80, 150, 250].map((d) => N.toolAt("threePointMicrometer", d).accuracy), [2, 3, 4, 5, 6]);
  assert.equal(N.toolAt("caliper", 25, "in").resolution, 12.7);
  const [h, s] = mid(25, "H7/g6");
  const run = (tool) => N.guess({ hole: { readings: [h, h, h], tool, wear: "new" }, shaft: { readings: [s, s, s], wear: "new", tool: "cmm" } });
  const codes = (r) => r.messages.map((m) => m.code);
  for (const tool of ["telescopingGauge", "threePointMicrometer", "cmm"]) {
    assert.equal(run(tool).nominal, 25);
    assert.ok(!codes(run(tool)).includes("TOOL_RANGE"), tool);
  }
  assert.ok(codes(run("smallHoleGauge")).includes("TOOL_RANGE"));
  // Alat yang lebih kasar tidak boleh membuat jawaban lebih yakin daripada alat halus.
  assert.ok(run("telescopingGauge").measured.holeSigma > run("threePointMicrometer").measured.holeSigma);
});

// ---------------------------------------------------------------- simulasi (skenario studi kelayakan)
function randomSource(seed) { // mulberry32, supaya hasil bisa diulang
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SIZES = [6, 8, 10, 12, 14, 15, 16, 18, 20, 22, 24, 25, 28, 30, 32, 35, 40, 45, 50, 55, 60, 70, 80];
const CALIPER = ["caliper", "caliper"], MICROMETER = ["insideMicrometer", "outsideMicrometer"];

function simulate({ tools, wear = 0, assume = 0, truth = N.FITS_STUDY, fits = N.FITS_STUDY, nominals = SIZES, outside, count = 20000, seed = 1 }) {
  const rand = randomSource(seed);
  const uniform = (a, b) => a + (b - a) * rand();
  const normal = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  const read = (size, name) => {
    const t = N.TOOLS[name], bias = uniform(-t.accuracy, t.accuracy);
    return Array.from({ length: 5 }, () =>
      Math.round((size * 1000 + bias + t.repeatability * normal()) / t.resolution) * t.resolution / 1000);
  };
  let top1 = 0, top3 = 0, sure = 0, sureRight = 0, refused = 0;
  for (let k = 0; k < count; k++) {
    const size = SIZES[Math.floor(rand() * SIZES.length)], fit = truth[Math.floor(rand() * truth.length)];
    const { hole, shaft } = N.fitInfo(size, fit);
    const h = size + (uniform(hole.EI, hole.ES) + uniform(0, wear)) / 1000;
    const s = size + (uniform(shaft.ei, shaft.es) - uniform(0, wear)) / 1000;
    const r = N.guess({
      hole: { readings: read(h, tools[0]), tool: tools[0], wear: assume },
      shaft: { readings: read(s, tools[1]), tool: tools[1], wear: assume },
      fits, nominals, outside,
    });
    const right = r.candidates.map((c) => c.nominal === size && c.fit === fit);
    if (right[0]) top1++;
    if (right.includes(true)) top3++;
    if (r.status === "no_match") refused++;
    if (r.status === "decisive") { sure++; if (right[0]) sureRight++; }
  }
  return { top1: top1 / count, top3: top3 / count, sure: sure / count, rightWhenSure: sureRight / sure, refused: refused / count };
}

// Beberapa pasangan sejenis dari daftar bawaan. cluster: bagian zona yang dipakai satu kelompok part (1 = seluruh zona).
function simulateSeveral({ tools, pairs, truth = N.FITS, fits = N.FITS, outside, cluster = 1, wear = 0, sameWear = false, count = 600, seed = 7 }) {
  const rand = randomSource(seed);
  const uniform = (a, b) => a + (b - a) * rand();
  const normal = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  const batch = (size, lo, hi, sign, name) => {
    const t = N.TOOLS[name], bias = uniform(-t.accuracy, t.accuracy), shared = uniform(0, wear);
    const width = (hi - lo) * cluster, start = uniform(lo, hi - width);
    return Array.from({ length: pairs }, () => {
      const real = size * 1000 + uniform(start, start + width) + sign * (sameWear ? shared : uniform(0, wear));
      return Array.from({ length: 3 }, () => Math.round((real + bias + t.repeatability * normal()) / t.resolution) * t.resolution / 1000);
    });
  };
  let top1 = 0, top3 = 0, sure = 0, sureRight = 0, refused = 0;
  for (let k = 0; k < count; k++) {
    const size = SIZES[Math.floor(rand() * SIZES.length)], fit = truth[Math.floor(rand() * truth.length)];
    const { hole, shaft } = N.fitInfo(size, fit);
    const r = N.guess({
      hole: { parts: batch(size, hole.EI, hole.ES, 1, tools[0]), tool: tools[0], wear },
      shaft: { parts: batch(size, shaft.ei, shaft.es, -1, tools[1]), tool: tools[1], wear },
      fits, outside,
    });
    const right = r.candidates.map((c) => c.nominal === size && c.fit === fit);
    if (right[0]) top1++;
    if (right.includes(true)) top3++;
    if (r.status === "no_match") refused++;
    if (r.status === "decisive") { sure++; if (right[0]) sureRight++; }
  }
  return { top1: top1 / count, top3: top3 / count, sure: sure / count, rightWhenSure: sureRight / sure, refused: refused / count };
}
module.exports = { simulate, simulateSeveral, CALIPER, MICROMETER };

if (require.main === module && process.argv[2] === "cepat") console.log("\n" + passed + " uji lulus");
else if (require.main === module) {
  const show = (r) => Object.values(r).map((v) => (100 * v).toFixed(1).padStart(6) + "%").join(" ");
  const run = (name, options, expected) => {
    const r = simulate(options);
    console.log(name.padEnd(52) + show(r));
    // Angka studi kelayakan (Python). Batas 1,5 poin menampung galat acak dan model aus yang lebih rinci.
    if (expected) test("  sesuai studi kelayakan", () => {
      near(r.top1, expected[0], 0.015, "teratas"); near(r.top3, expected[1], 0.015, "3 besar");
    });
  };
  const head = "teratas  3 besar  yakin  benar saat yakin  ditolak";
  console.log("\nMeniru studi kelayakan: 8 suaian, daftar dianggap lengkap".padEnd(53) + head);
  const study = (name, options, expected) => run(name, { ...options, outside: 0 }, expected);
  study("Jangka sorong, part baru", { tools: CALIPER }, [0.54195, 0.92735]);
  study("Mikrometer, part baru", { tools: MICROMETER }, [0.85245, 1]);
  study("Jangka sorong, aus 20, diabaikan", { tools: CALIPER, wear: 20 }, [0.4849, 0.86915]);
  study("Mikrometer, aus 20, diabaikan", { tools: MICROMETER, wear: 20 });
  study("Jangka sorong, aus 20, diperhitungkan", { tools: CALIPER, wear: 20, assume: 20 });
  study("Mikrometer, aus 20, diperhitungkan", { tools: MICROMETER, wear: 20, assume: 20 });
  study("Mikrometer, baru, nominal dicari otomatis", { tools: MICROMETER, nominals: undefined });

  // Suaian yang masuk akal tetapi sengaja tidak ada di daftar 30.
  const missing = ["H7/f6", "H7/js7", "H7/k7", "H7/r7", "H7/s7", "H8/f8", "H8/h8", "H8/e7", "H9/h9", "H8/s7", "H8/u7", "H7/h7",
    "D10/h9", "E9/h8", "E8/h7", "F7/h6", "JS7/h6", "M7/h6", "R7/h6"];
  const setups = [["daftar 21 lama", { fits: N.FITS_HOLE, outside: 0 }], ["daftar 30, luar daftar 30%", {}]];
  for (const [label, tools] of [["Mikrometer", MICROMETER], ["Jangka sorong", CALIPER]]) {
    for (const pairs of [1, 5]) {
      console.log(("\n" + label + ", " + pairs + " pasangan").padEnd(53) + head);
      for (const [from, truth] of [["basis lubang", N.FITS_HOLE], ["basis poros", N.FITS_SHAFT], ["luar daftar", missing]]) {
        for (const [to, options] of setups) {
          const r = simulateSeveral({ tools, pairs, truth, count: pairs > 1 ? 1000 : 6000, ...options });
          console.log(("asli " + from + ", " + to).padEnd(52) + show(r) + ("  yakin tetapi salah " + (100 * r.sure * (1 - (r.rightWhenSure || 0))).toFixed(1) + "%"));
        }
      }
    }
  }
  console.log("\nSimulasi 600 kelompok, 30 suaian".padEnd(53) + head);
  for (const [name, options] of [["Mikrometer, menyebar di zona", { tools: MICROMETER }],
    ["Mikrometer, mengumpul di 1/3 zona", { tools: MICROMETER, cluster: 1 / 3 }],
    ["Mikrometer, aus 20 berbeda-beda", { tools: MICROMETER, wear: 20 }],
    ["Mikrometer, aus 20 seragam", { tools: MICROMETER, wear: 20, sameWear: true }],
    ["Jangka sorong, menyebar di zona", { tools: CALIPER }]]) {
    for (const pairs of [1, 3, 5, 10]) {
      const r = simulateSeveral({ ...options, pairs, count: pairs === 1 ? 4000 : 600 });
      console.log((name + ", " + pairs + " pasangan").padEnd(52) + show(r));
      // "Yakin" berarti keyakinan minimal 80%, jadi jawabannya harus benar minimal 80%.
      assert.ok(r.sure === 0 || r.rightWhenSure > 0.8, name + ": terlalu yakin");
    }
  }
  console.log("\n" + passed + " uji lulus");
}
