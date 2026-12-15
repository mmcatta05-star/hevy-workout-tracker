/**
 * Test della doppia progressione. Esegui con:  node tests/progression.test.js
 */
const assert = require("assert");
const { Progression } = require("../js/progression.js");

const S = (weight, ...reps) => reps.map(r => ({ weight, reps: r, completed: true }));
const calc = (sets, key = "petto", min = 6, max = 10, pctOverrides) =>
  Progression.calculateNextProgression({ sets, minRep: min, maxRep: max, muscleKey: key, pctOverrides });

const tests = {
  "tutte le serie a 10 → promozione, 110 kg +3,5% = 114 kg, riparte da 7": () => {
    const r = calc(S(110, 10, 10, 10), "quadricipiti");
    assert.strictEqual(r.action, "increase-load");
    assert.strictEqual(r.nextWeight, 114);
    assert.deepStrictEqual(r.targetReps, [7, 7, 7]);
  },
  "10/9/8 → nessun aumento, obiettivo 10/10/9": () => {
    const r = calc(S(80, 10, 9, 8));
    assert.strictEqual(r.action, "add-reps");
    assert.strictEqual(r.nextWeight, 80);
    assert.deepStrictEqual(r.targetReps, [10, 10, 9]);
    assert.strictEqual(r.setsAtMax, 1);
  },
  "oltre maxRep (12/11/10) → promozione": () => {
    assert.strictEqual(calc(S(60, 12, 11, 10)).action, "increase-load");
  },
  "carico basso: 20 kg +3% = 20,6 → arrotonda a 21 (comunque ≥ +1 kg)": () => {
    assert.strictEqual(calc(S(20, 10, 10)).nextWeight, 21);
  },
  "carico molto basso: 8 kg +5% = 8,4 → round 8 → forzato a 9": () => {
    assert.strictEqual(calc(S(8, 10, 10), "bicipiti").nextWeight, 9);
  },
  "arrotondamento: 100 kg +4% = 104; 37 kg +5% = 38,85 → 39": () => {
    assert.strictEqual(calc(S(100, 10, 10), "dorsoLarghezza").nextWeight, 104);
    assert.strictEqual(calc(S(37, 10, 10), "tricipiti").nextWeight, 39);
  },
  "serie sotto il minimo → consolida allo stesso carico": () => {
    const r = calc(S(100, 7, 5, 4));
    assert.strictEqual(r.action, "hold");
    assert.strictEqual(r.nextWeight, 100);
    assert.deepStrictEqual(r.targetReps, [7, 6, 6]);
  },
  "riscaldamento e drop set ignorati": () => {
    const sets = [
      { weight: 40, reps: 12, completed: true, type: "warmup" },
      ...S(90, 10, 10),
      { weight: 70, reps: 6, completed: true, type: "drop" }
    ];
    const r = calc(sets);
    assert.strictEqual(r.action, "increase-load");
    assert.strictEqual(r.currentWeight, 90);
  },
  "serie non completate ignorate; nessuna serie → null": () => {
    assert.strictEqual(calc([{ weight: 50, reps: 10, completed: false }]), null);
  },
  "carico di riferimento = il più alto (piramide)": () => {
    const r = calc([...S(100, 10), ...S(105, 10)]);
    assert.strictEqual(r.currentWeight, 105);
    assert.strictEqual(r.nextWeight, 108); // 105 × 1,03 = 108,15
  },
  "percentuale personalizzata dall'utente": () => {
    assert.strictEqual(calc(S(100, 10, 10), "petto", 6, 10, { petto: 5 }).nextWeight, 105);
  },
  "range diverso (10–15)": () => {
    const r = calc(S(12, 15, 15, 15), "spalle", 10, 15);
    assert.strictEqual(r.nextWeight, 13);
    assert.deepStrictEqual(r.targetReps, [11, 11, 11]);
  },
  "corpo libero: niente percentuali": () => {
    assert.strictEqual(calc(S(0, 8, 7)).action, "add-reps");
    assert.strictEqual(calc(S(0, 10, 10)).nextWeight, 0);
  },
  "parseRange": () => {
    assert.deepStrictEqual(Progression.parseRange("6-10"), { min: 6, max: 10 });
    assert.deepStrictEqual(Progression.parseRange("12 – 8"), { min: 8, max: 12 });
    assert.strictEqual(Progression.parseRange("abc"), null);
  },
  "classificazione gruppi": () => {
    const k = Progression.getMuscleKey.bind(Progression);
    assert.strictEqual(k("Schiena", "pulldown", "Lat Machine"), "dorsoLarghezza");
    assert.strictEqual(k("Schiena", "row", "Rematore"), "dorsoSpessore");
    assert.strictEqual(k("Gambe", "leg-curl", "Leg Curl"), "femoraliGlutei");
    assert.strictEqual(k("Gambe", "hip-thrust", "Hip Thrust"), "femoraliGlutei");
    assert.strictEqual(k("Gambe", "leg-press", "Leg Press"), "quadricipiti");
    assert.strictEqual(k("Gambe", "deadlift", "Stacco Rumeno"), "femoraliGlutei");
    assert.strictEqual(k("Gambe", "calf", "Calf Raise"), "altro");
    assert.strictEqual(k("Petto", "press", "Panca"), "petto");
  }
};

let failed = 0;
for (const [name, fn] of Object.entries(tests)) {
  try {
    fn();
    console.log("✓", name);
  } catch (e) {
    failed++;
    console.log("✗", name, "\n   ", e.message);
  }
}
console.log(failed ? `\n${failed} test falliti` : `\nTutti i ${Object.keys(tests).length} test passati`);
process.exit(failed ? 1 : 0);
