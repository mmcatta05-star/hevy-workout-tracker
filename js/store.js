/**
 * Store - Gestione LocalStorage, Calcoli 1RM, Sovraccarico Progressivo e Backup
 */

const STORAGE_KEYS = {
  ROUTINES: "hevy_routines_v1",
  HISTORY: "hevy_history_v1",
  ACTIVE_WORKOUT: "hevy_active_workout_v1",
  SETTINGS: "hevy_settings_v1",
  MACHINE_NOTES: "hevy_machine_notes_v1"
};

const Store = {
  init() {
    if (!localStorage.getItem(STORAGE_KEYS.ROUTINES)) {
      this.setRoutines(DEFAULT_ROUTINES);
    }
    if (!localStorage.getItem(STORAGE_KEYS.HISTORY)) {
      this.setHistory(generateMockHistory());
    }
    if (!localStorage.getItem(STORAGE_KEYS.SETTINGS)) {
      this.setSettings({
        soundEnabled: true,
        vibrationEnabled: true,
        defaultTimerIncrement: 15,
        theme: "dark"
      });
    }
  },

  // --- ROUTINES ---
  getRoutines() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ROUTINES);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error("Errore lettura routine:", e);
      return [];
    }
  },

  setRoutines(routines) {
    localStorage.setItem(STORAGE_KEYS.ROUTINES, JSON.stringify(routines));
  },

  getRoutineById(id) {
    const list = this.getRoutines();
    return list.find(r => r.id === id) || null;
  },

  saveRoutine(routine) {
    const list = this.getRoutines();
    const index = list.findIndex(r => r.id === routine.id);
    routine.updatedAt = new Date().toISOString();
    if (index >= 0) {
      list[index] = routine;
    } else {
      list.push(routine);
    }
    this.setRoutines(list);
    return routine;
  },

  duplicateRoutine(id) {
    const orig = this.getRoutineById(id);
    if (!orig) return null;
    const copy = JSON.parse(JSON.stringify(orig));
    copy.id = "routine_" + Date.now();
    copy.name = `${orig.name} (Copia)`;
    copy.updatedAt = new Date().toISOString();
    const list = this.getRoutines();
    list.push(copy);
    this.setRoutines(list);
    return copy;
  },

  deleteRoutine(id) {
    const list = this.getRoutines().filter(r => r.id !== id);
    this.setRoutines(list);
  },

  // --- STORICO ALLENAMENTI ---
  getHistory() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.HISTORY);
      const list = data ? JSON.parse(data) : [];
      // Ordine cronologico decrescente (più recenti prima)
      return list.sort((a, b) => new Date(b.date) - new Date(a.date));
    } catch (e) {
      console.error("Errore lettura storico:", e);
      return [];
    }
  },

  setHistory(history) {
    localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
  },

  saveWorkoutSession(session, updateRoutineDefaults = true) {
    const history = this.getHistory();
    history.unshift(session);
    this.setHistory(history);

    // Se l'allenamento appartiene a una routine, aggiorna i valori di riferimento per le serie se sono aumentati
    if (updateRoutineDefaults && session.routineId) {
      const routine = this.getRoutineById(session.routineId);
      if (routine && routine.exercises) {
        let changed = false;
        session.exercises.forEach(sessionEx => {
          const targetEx = routine.exercises.find(e => e.name.toLowerCase() === sessionEx.name.toLowerCase());
          if (targetEx && sessionEx.sets && sessionEx.sets.length > 0) {
            // Aggiorna le serie target con i valori eseguiti completati
            const completedSets = sessionEx.sets.filter(s => s.completed);
            if (completedSets.length > 0) {
              targetEx.sets = completedSets.map(s => {
                const out = { weight: Number(s.weight) || 0, reps: Number(s.reps) || 0 };
                if (s.type) out.type = s.type;
                return out;
              });
              changed = true;
            }
          }
        });
        if (changed) {
          this.saveRoutine(routine);
        }
      }
    }
  },

  isExerciseNameMatch(nameA, nameB) {
    if (!nameA || !nameB) return false;
    const a = nameA.toLowerCase().trim();
    const b = nameB.toLowerCase().trim();
    return a === b || a.includes(b) || b.includes(a);
  },

  getLastSessionForExercise(exerciseName) {
    const history = this.getHistory();
    for (const session of history) {
      if (!session.exercises) continue;
      const found = session.exercises.find(e => this.isExerciseNameMatch(e.name, exerciseName));
      if (found && found.sets && found.sets.some(s => s.completed)) {
        return {
          date: session.date,
          sessionName: session.routineName || "Allenamento",
          exercise: found
        };
      }
    }
    return null;
  },

  // --- RECORD PERSONALI (PR) TRACKING ---
  /**
   * Calcola i massimi storici precedenti per un dato esercizio nello storico completato
   * (esclude una sessione specifica se specificato sessionIdExclude, es. quella corrente)
   */
  getHistoricalRecordsForExercise(exerciseName, sessionIdExclude = null) {
    const history = this.getHistory();

    let maxWeight = 0;
    let maxSetVolume = 0;
    let hasCompletedSets = false;

    for (const session of history) {
      if (sessionIdExclude && session.id === sessionIdExclude) continue;
      if (!session.exercises) continue;

      const found = session.exercises.find(e => this.isExerciseNameMatch(e.name, exerciseName));
      if (found && found.sets) {
        for (const s of found.sets) {
          if (this.isWorkingSet(s) && Number(s.weight) > 0) {
            hasCompletedSets = true;
            const w = Number(s.weight);
            const reps = Number(s.reps) || 0;
            const vol = w * reps;

            if (w > maxWeight) maxWeight = w;
            if (vol > maxSetVolume) maxSetVolume = vol;
          }
        }
      }
    }

    return {
      allTimeMaxWeight: maxWeight,
      allTimeMaxSetVolume: maxSetVolume,
      hasHistory: hasCompletedSets
    };
  },

  /**
   * Controlla in tempo reale se le serie attuali stabiliscono un nuovo PR
   * (Carico Massimo 💪 o Miglior Serie / Volume Singolo 🏅)
   */
  checkExercisePRs(exerciseName, sets = [], sessionIdExclude = null) {
    const historical = this.getHistoricalRecordsForExercise(exerciseName, sessionIdExclude);
    
    let isMaxWeightPR = false;
    let currentMaxWeight = 0;
    let isMaxVolumePR = false;
    let currentMaxVolume = 0;

    for (const s of sets) {
      const w = Number(s.weight) || 0;
      const reps = Number(s.reps) || 0;
      const vol = w * reps;

      if (w > currentMaxWeight) currentMaxWeight = w;
      if (vol > currentMaxVolume) currentMaxVolume = vol;

      if (historical.allTimeMaxWeight > 0 && w > historical.allTimeMaxWeight) {
        isMaxWeightPR = true;
      }
      if (historical.allTimeMaxSetVolume > 0 && vol > historical.allTimeMaxSetVolume) {
        isMaxVolumePR = true;
      }
    }

    return {
      isMaxWeightPR,
      currentMaxWeight,
      prevMaxWeight: historical.allTimeMaxWeight,
      isMaxVolumePR,
      currentMaxVolume,
      prevMaxVolume: historical.allTimeMaxSetVolume,
      hasHistory: historical.hasHistory
    };
  },

  // --- SOVRACCARICO PROGRESSIVO (PROGRESSIVE OVERLOAD) ---
  /**
   * Logica di progressione automatica:
   * Se nell'ultima sessione l'utente ha completato tutte le serie target
   * con il carico previsto, suggeriamo un incremento per la sessione successiva:
   * - +2.5 kg per i grandi esercizi con bilanciere/macchina
   * - +1 o +2 reps se il carico era a corpo libero o se si consiglia progressione di volume
   */
  getProgressiveOverloadSuggestion(exerciseName, currentSets = []) {
    const lastSession = this.getLastSessionForExercise(exerciseName);
    if (!lastSession || !lastSession.exercise || !lastSession.exercise.sets) {
      return null;
    }

    const pastSets = lastSession.exercise.sets.filter(s => this.isWorkingSet(s));
    if (pastSets.length === 0) return null;

    // Controlla se tutte le serie sono state completate
    const allCompleted = pastSets.every(s => s.completed && s.reps > 0 && s.weight !== undefined);
    if (!allCompleted) return null;

    // Prendi il peso massimo usato nell'ultima sessione
    const maxWeight = Math.max(...pastSets.map(s => Number(s.weight) || 0));
    const minReps = Math.min(...pastSets.map(s => Number(s.reps) || 0));
    const avgReps = pastSets.reduce((sum, s) => sum + (Number(s.reps) || 0), 0) / pastSets.length;

    // Se l'utente ha completato almeno il numero di ripetizioni previste con facilità
    if (maxWeight > 0) {
      const increment = maxWeight >= 60 ? 2.5 : 1.25;
      return {
        type: "weight",
        value: increment,
        text: `Consiglio: +${increment} kg`,
        detail: `Hai completato tutte le ${pastSets.length} serie a ${maxWeight} kg nell'ultima sessione.`,
        suggestedWeight: maxWeight + increment
      };
    } else {
      return {
        type: "reps",
        value: 1,
        text: `Consiglio: +1 rep`,
        detail: `Ottima costanza! Prova ad aggiungere una ripetizione a ogni serie.`,
        suggestedReps: Math.round(avgReps) + 1
      };
    }
  },

  // --- TIPI DI SERIE ---
  /** Serie "di lavoro": completata e non di riscaldamento (conta per volume, record, progressione) */
  isWorkingSet(s) {
    return !!(s && s.completed && s.type !== "warmup");
  },

  // --- NOTE FISSE PER MACCHINARIO (regolazioni sedile, schienale, presa...) ---
  getMachineNotes() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.MACHINE_NOTES) || "{}") || {};
    } catch (e) {
      return {};
    }
  },

  getMachineNote(exerciseName = "") {
    const key = String(exerciseName).trim().toLowerCase();
    return this.getMachineNotes()[key] || "";
  },

  setMachineNote(exerciseName = "", text = "") {
    const key = String(exerciseName).trim().toLowerCase();
    if (!key) return;
    const all = this.getMachineNotes();
    const clean = String(text || "").trim().slice(0, 200);
    if (clean) all[key] = clean;
    else delete all[key];
    localStorage.setItem(STORAGE_KEYS.MACHINE_NOTES, JSON.stringify(all));
  },

  // --- STATISTICHE SETTIMANALI ---
  /** Lunedì 00:00 della settimana che contiene la data */
  startOfWeek(date = new Date()) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const day = (d.getDay() + 6) % 7; // 0 = lunedì
    d.setDate(d.getDate() - day);
    return d;
  },

  dayKey(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  },

  /** Insieme dei giorni (YYYY-MM-DD) con almeno un allenamento */
  getWorkoutDays() {
    const days = new Set();
    this.getHistory().forEach(h => { if (h.date) days.add(this.dayKey(h.date)); });
    return days;
  },

  /**
   * Settimane consecutive (fino a quella attuale) in cui è stato raggiunto l'obiettivo.
   * La settimana in corso conta solo se l'obiettivo è già raggiunto (non interrompe la serie se non ancora finita).
   */
  getWeeklyStreak(goal = 3) {
    const counts = {};
    this.getHistory().forEach(h => {
      if (!h.date) return;
      const k = this.dayKey(this.startOfWeek(h.date));
      counts[k] = (counts[k] || 0) + 1;
    });
    let streak = 0;
    const cursor = this.startOfWeek(new Date());
    const thisWeek = counts[this.dayKey(cursor)] || 0;
    if (thisWeek >= goal) streak++;
    cursor.setDate(cursor.getDate() - 7);
    for (let i = 0; i < 520; i++) {
      if ((counts[this.dayKey(cursor)] || 0) >= goal) {
        streak++;
        cursor.setDate(cursor.getDate() - 7);
      } else {
        break;
      }
    }
    return { streak, thisWeek };
  },

  /** Serie di lavoro completate per gruppo muscolare negli ultimi `days` giorni */
  getMuscleSetsLastDays(days = 7) {
    const since = Date.now() - days * 86400000;
    const counts = {};
    this.getHistory().forEach(h => {
      if (!h.date || new Date(h.date).getTime() < since) return;
      (h.exercises || []).forEach(ex => {
        const n = (ex.sets || []).filter(s => this.isWorkingSet(s)).length;
        if (!n) return;
        const g = typeof detectMuscleGroup === "function" ? detectMuscleGroup(ex.name) : "Altro";
        counts[g] = (counts[g] || 0) + n;
      });
    });
    return counts;
  },

  // --- CALCOLO 1RM EPLEY & VOLUME ---
  calculate1RM(weight, reps) {
    const w = Number(weight) || 0;
    const r = Number(reps) || 0;
    if (w <= 0 || r <= 0) return 0;
    if (r === 1) return w;
    // Formula di Epley: 1RM = w * (1 + r / 30)
    return Math.round(w * (1 + r / 30) * 10) / 10;
  },

  calculateVolume(sets = []) {
    return sets.reduce((sum, s) => {
      if (!s.completed && s.completed !== undefined) return sum;
      if (s.type === "warmup") return sum;
      const w = Number(s.weight) || 0;
      const r = Number(s.reps) || 0;
      return sum + (w * r);
    }, 0);
  },

  // --- ACTIVE WORKOUT IN CORSO ---
  getActiveWorkout() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ACTIVE_WORKOUT);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      return null;
    }
  },

  saveActiveWorkout(workout) {
    if (!workout) {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_WORKOUT);
    } else {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_WORKOUT, JSON.stringify(workout));
    }
  },

  clearActiveWorkout() {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_WORKOUT);
  },

  // --- IMPOSTAZIONI ---
  getSettings() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return data ? JSON.parse(data) : { soundEnabled: true, vibrationEnabled: true, defaultTimerIncrement: 15 };
    } catch (e) {
      return { soundEnabled: true, vibrationEnabled: true, defaultTimerIncrement: 15 };
    }
  },

  setSettings(settings) {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  },

  // --- BACKUP & RESTORE JSON ---
  exportBackup() {
    const backup = {
      app: "HevyGymTracker",
      version: "1.0.0",
      exportedAt: new Date().toISOString(),
      routines: this.getRoutines(),
      history: this.getHistory(),
      settings: this.getSettings(),
      machineNotes: this.getMachineNotes()
    };
    return JSON.stringify(backup, null, 2);
  },

  importBackup(jsonString) {
    try {
      const data = JSON.parse(jsonString);
      if (!data || !Array.isArray(data.routines) || !Array.isArray(data.history)) {
        throw new Error("Formato del file di backup non valido.");
      }
      this.setRoutines(data.routines);
      this.setHistory(data.history);
      if (data.settings) this.setSettings(data.settings);
      if (data.machineNotes && typeof data.machineNotes === "object") {
        localStorage.setItem(STORAGE_KEYS.MACHINE_NOTES, JSON.stringify(data.machineNotes));
      }
      return { success: true, countRoutines: data.routines.length, countHistory: data.history.length };
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  resetToDefaults() {
    this.setRoutines(DEFAULT_ROUTINES);
    this.setHistory(generateMockHistory());
    this.clearActiveWorkout();
  }
};
