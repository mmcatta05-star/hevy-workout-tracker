/**
 * Progression - Doppia progressione nel rep range con salti di carico per gruppo muscolare.
 *
 * Regole (sforzo assunto costante: RIR 1–2 / RPE 8–9, l'app non registra il RIR):
 *  1. Serie di lavoro = completate, non di riscaldamento, non drop set.
 *  2. PROMOZIONE quando TUTTE le serie di lavoro raggiungono o superano maxRep:
 *       nuovoCarico = max(carico + 1, round(carico × (1 + %gruppo)))   (passo minimo 1 kg)
 *       obiettivo ripetizioni = minRep + 1 (es. 7 su un range 6–10)
 *  3. AGGIUNGI REP se tutte le serie sono nel range ma non tutte a maxRep:
 *       stesso carico, +1 rep sulle serie sotto maxRep (quelle già a maxRep restano).
 *  4. CONSOLIDA se almeno una serie è sotto minRep: stesso carico, obiettivo minRep.
 *  Il carico di riferimento è il più alto usato nelle serie di lavoro.
 *
 * Il file è "puro": nessun accesso a DOM o localStorage, quindi è testabile con Node
 * (vedi tests/progression.test.js).
 */

const PROGRESSION_CONFIG = {
  defaultRepRange: { min: 6, max: 10 },
  minIncrementKg: 1,
  assumedEffort: "RIR 1–2 / RPE 8–9",
  // pct = default consigliato; min/max = intervallo indicativo mostrato in Impostazioni
  muscles: {
    petto:          { label: "Petto",              min: 2, max: 5, pct: 3 },
    quadricipiti:   { label: "Quadricipiti",       min: 2, max: 5, pct: 3.5 },
    femoraliGlutei: { label: "Femorali e glutei",  min: 3, max: 5, pct: 4 },
    dorsoLarghezza: { label: "Dorso (larghezza)",  min: 3, max: 6, pct: 4 },
    dorsoSpessore:  { label: "Dorso (spessore)",   min: 3, max: 6, pct: 4 },
    spalle:         { label: "Spalle",             min: 3, max: 6, pct: 4 },
    bicipiti:       { label: "Bicipiti",           min: 4, max: 7, pct: 5 },
    tricipiti:      { label: "Tricipiti",          min: 4, max: 7, pct: 5 },
    altro:          { label: "Altri (addome, polpacci…)", min: 2, max: 6, pct: 3 }
  }
};

const Progression = {
  CONFIG: PROGRESSION_CONFIG,

  /** Normalizza un rep range; valori non validi → range di default */
  normalizeRange(minRep, maxRep) {
    let min = parseInt(minRep, 10);
    let max = parseInt(maxRep, 10);
    if (!(min > 0)) min = PROGRESSION_CONFIG.defaultRepRange.min;
    if (!(max > 0)) max = PROGRESSION_CONFIG.defaultRepRange.max;
    if (max < min) [min, max] = [max, min];
    return { min, max };
  },

  /** Legge "6-10", "6–10", "6 10" → {min, max} oppure null */
  parseRange(text) {
    const m = String(text || "").match(/(\d{1,2})\s*[-–— ]\s*(\d{1,2})/);
    if (!m) return null;
    const r = this.normalizeRange(m[1], m[2]);
    return r.max === r.min ? null : r;
  },

  /** Percentuale di salto per gruppo (con eventuali override utente, in %) */
  getPct(muscleKey, overrides = {}) {
    const key = PROGRESSION_CONFIG.muscles[muscleKey] ? muscleKey : "altro";
    const o = overrides && Number(overrides[key]);
    if (o > 0 && o <= 20) return o;
    return PROGRESSION_CONFIG.muscles[key].pct;
  },

  /** Carico promosso: arrotondato al kg intero, almeno +1 kg */
  promotedWeight(current, pct) {
    const w = Number(current) || 0;
    return Math.max(w + PROGRESSION_CONFIG.minIncrementKg, Math.round(w * (1 + pct / 100)));
  },

  /**
   * Classifica l'esercizio in uno dei gruppi di progressione.
   * @param {string} muscleGroup  gruppo dell'app (Petto, Schiena, Spalle, Gambe, Bicipiti, Tricipiti, Addome)
   * @param {string} iconType     tipo di movimento (pulldown, row, leg-curl, hip-thrust, ...)
   * @param {string} name         nome esercizio (per parole chiave)
   */
  getMuscleKey(muscleGroup = "", iconType = "", name = "") {
    const n = String(name).toLowerCase();
    const t = String(iconType || "");
    const isHamGlute = /leg-curl|hip-thrust|glute-kickback|abductor/.test(t) ||
      /rumeno|romanian|rdl|stiff|leg curl|curling|hip thrust|glute|gluteus|femoral|good morning|ponte|kick ?back|abduct/.test(n);
    const isCalf = /calf|polpacc/.test(n) || t === "calf";

    switch (muscleGroup) {
      case "Petto": return "petto";
      case "Spalle": return "spalle";
      case "Bicipiti": return "bicipiti";
      case "Tricipiti": return "tricipiti";
      case "Addome": return "altro";
      case "Schiena":
        if (isHamGlute) return "femoraliGlutei";
        if (t === "pulldown" || /pulldown|lat machine|lat pull|trazion|pull ?up|chin|pullover|dorsy/.test(n)) return "dorsoLarghezza";
        return "dorsoSpessore";
      case "Gambe":
        if (isCalf) return "altro";
        if (isHamGlute) return "femoraliGlutei";
        return "quadricipiti";
      default:
        if (isHamGlute) return "femoraliGlutei";
        return "altro";
    }
  },

  /** Serie che contano per la progressione */
  workingSets(sets = []) {
    return (sets || []).filter(s => s && s.completed && s.type !== "warmup" && s.type !== "drop" && (Number(s.reps) || 0) > 0);
  },

  formatKg(n) {
    return String(Math.round(n * 100) / 100).replace(".", ",");
  },

  /**
   * Calcola la progressione per la sessione successiva.
   * @returns {null | {
   *   action: "increase-load" | "add-reps" | "hold",
   *   currentWeight, nextWeight, pct, minRep, maxRep,
   *   targetReps: number[],   // obiettivo per ciascuna serie di lavoro (stesso ordine)
   *   setsAtMax, setsTotal,   // es. 2/3 serie a maxRep
   *   label, detail, short
   * }}
   */
  calculateNextProgression({ sets = [], minRep, maxRep, muscleKey = "altro", pctOverrides = {} } = {}) {
    const work = this.workingSets(sets);
    if (!work.length) return null;

    const { min, max } = this.normalizeRange(minRep, maxRep);
    const pct = this.getPct(muscleKey, pctOverrides);
    const currentWeight = Math.max(...work.map(s => Number(s.weight) || 0));
    const reps = work.map(s => Number(s.reps) || 0);
    const setsAtMax = reps.filter(r => r >= max).length;
    const base = { currentWeight, pct, minRep: min, maxRep: max, setsAtMax, setsTotal: work.length, muscleKey };

    // Corpo libero o carico zero: la percentuale non ha senso
    if (currentWeight <= 0) {
      const targetReps = reps.map(r => Math.min(max, r + 1));
      const allMax = setsAtMax === work.length;
      return Object.assign(base, {
        action: allMax ? "hold" : "add-reps",
        nextWeight: 0,
        targetReps: allMax ? reps.map(() => max) : targetReps,
        short: allMax ? "Aggiungi zavorra" : "+1 rep",
        label: allMax
          ? `${max} rep su tutte le serie a corpo libero: aggiungi zavorra o passa a una variante più difficile`
          : `Corpo libero: punta a ${targetReps.join("/")} rep`,
        detail: `Serie a ${max} rep: ${setsAtMax}/${work.length}.`
      });
    }

    // 2. Promozione: tutte le serie a maxRep
    if (setsAtMax === work.length) {
      const nextWeight = this.promotedWeight(currentWeight, pct);
      const restart = Math.min(max, min + 1);
      const raw = currentWeight * (1 + pct / 100);
      const groupLabel = (PROGRESSION_CONFIG.muscles[muscleKey] || PROGRESSION_CONFIG.muscles.altro).label.toLowerCase();
      const forcedMin = nextWeight !== Math.round(raw);
      return Object.assign(base, {
        action: "increase-load",
        nextWeight,
        targetReps: work.map(() => restart),
        short: `${nextWeight} kg`,
        label: `${max} rep su tutte le serie: suggerito ${this.formatKg(nextWeight)} kg (+${this.formatKg(pct)}%) per ripartire da ${restart} rep`,
        detail: `${groupLabel[0].toUpperCase() + groupLabel.slice(1)}: ${this.formatKg(currentWeight)} kg + ${this.formatKg(pct)}% = ${this.formatKg(Math.round(raw * 100) / 100)} kg → ${forcedMin ? "minimo +1 kg" : "arrotondato al kg"}.`
      });
    }

    // 4. Consolida: almeno una serie sotto il minimo del range
    if (reps.some(r => r < min)) {
      return Object.assign(base, {
        action: "hold",
        nextWeight: currentWeight,
        targetReps: reps.map(r => Math.max(r, min)),
        short: `Consolida ${min}+ rep`,
        label: `Sotto il range (${min}–${max}): resta a ${this.formatKg(currentWeight)} kg e punta ad almeno ${min} rep su ogni serie`,
        detail: `Serie a ${max} rep: ${setsAtMax}/${work.length}.`
      });
    }

    // 3. Aggiungi rep: +1 sulle serie sotto maxRep
    const targetReps = reps.map(r => (r >= max ? max : r + 1));
    return Object.assign(base, {
      action: "add-reps",
      nextWeight: currentWeight,
      targetReps,
      short: "+1 rep",
      label: `Stesso carico (${this.formatKg(currentWeight)} kg): punta a ${targetReps.join("/")} rep`,
      detail: `Il carico sale quando tutte le serie arrivano a ${max} rep (ora ${setsAtMax}/${work.length}).`
    });
  }
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = { Progression, PROGRESSION_CONFIG };
}
