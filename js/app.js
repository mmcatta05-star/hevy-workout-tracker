/**
 * Hevy Gym Tracker - Applicazione Principale
 * Gestisce navigazione, esecuzione allenamento, routine editor,
 * catalogo 90+ esercizi, illustrazioni anatomiche SVG e badge PR in tempo reale.
 */

const App = {
  currentView: "view-routines",
  activeWorkout: null,
  workoutTimerInterval: null,
  activeExercisePickerContext: null, // "editor" o "active_workout"
  pickerMuscleFilter: "Tutti",
  pickerEquipmentFilter: "Tutti",
  pickerBrandFilter: "Tutti",
  finishSummaryData: null,
  currentEditorExercises: [],

  init() {
    Store.init();
    RestTimer.init();

    this.bindNavigation();
    this.bindModals();
    this.bindSettings();
    this.bindExercisePickerFilters();
    this.renderRoutines();

    // Controlla se c'è un allenamento già attivo salvato in LocalStorage
    const savedActive = Store.getActiveWorkout();
    if (savedActive) {
      this.activeWorkout = savedActive;
      this.resumeActiveWorkout();
    }

    // Inizializza i grafici
    ChartsManager.init();

    // Gestione selettori grafici
    const exSelect = document.getElementById("chart-exercise-select");
    const metricSelect = document.getElementById("chart-metric-select");
    const rtSelect = document.getElementById("chart-routine-select");

    if (exSelect) {
      exSelect.addEventListener("change", () => {
        ChartsManager.renderExerciseChart(exSelect.value, metricSelect ? metricSelect.value : "both");
      });
    }
    if (metricSelect) {
      metricSelect.addEventListener("change", () => {
        ChartsManager.renderExerciseChart(exSelect ? exSelect.value : "", metricSelect.value);
      });
    }
    if (rtSelect) {
      rtSelect.addEventListener("change", () => {
        ChartsManager.renderRoutineChart(rtSelect.value);
      });
    }

    // Tab switcher in statistiche (Grafici vs Storico)
    const tabCharts = document.getElementById("tab-btn-charts");
    const tabHistory = document.getElementById("tab-btn-history");
    const panelCharts = document.getElementById("stats-panel-charts");
    const panelHistory = document.getElementById("stats-panel-history");

    if (tabCharts && tabHistory && panelCharts && panelHistory) {
      tabCharts.addEventListener("click", () => {
        tabCharts.className = "btn btn-primary btn-sm flex-1";
        tabHistory.className = "btn btn-secondary btn-sm flex-1";
        panelCharts.style.display = "block";
        panelHistory.style.display = "none";
        ChartsManager.renderCurrentCharts();
      });

      tabHistory.addEventListener("click", () => {
        tabHistory.className = "btn btn-primary btn-sm flex-1";
        tabCharts.className = "btn btn-secondary btn-sm flex-1";
        panelCharts.style.display = "none";
        panelHistory.style.display = "block";
        this.renderHistoryList();
      });
    }

    // Amici & condivisione (gestisce anche i link #share=... in ingresso)
    if (typeof Friends !== "undefined") {
      Friends.init();
    }
  },

  // ================= 1. NAVIGAZIONE =================
  bindNavigation() {
    const navButtons = document.querySelectorAll(".nav-item");
    navButtons.forEach(btn => {
      btn.addEventListener("click", () => {
        const targetView = btn.getAttribute("data-view");
        this.switchView(targetView);
      });
    });

    const btnQuick = document.getElementById("btn-start-quick-workout");
    if (btnQuick) {
      btnQuick.addEventListener("click", () => this.startQuickWorkout());
    }

    const btnGoToRoutines = document.getElementById("btn-goto-routines");
    if (btnGoToRoutines) {
      btnGoToRoutines.addEventListener("click", () => this.switchView("view-routines"));
    }
  },

  switchView(viewId) {
    this.currentView = viewId;

    document.querySelectorAll(".nav-item").forEach(btn => {
      if (btn.getAttribute("data-view") === viewId) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    });

    document.querySelectorAll(".view-section").forEach(sec => {
      if (sec.id === viewId) {
        sec.classList.add("active");
      } else {
        sec.classList.remove("active");
      }
    });

    if (viewId === "view-routines") {
      this.renderRoutines();
    } else if (viewId === "view-active") {
      this.renderActiveWorkout();
    } else if (viewId === "view-stats") {
      this.renderStatsOverview();
      ChartsManager.populateSelectors();
      ChartsManager.renderCurrentCharts();
      this.renderHistoryList();
    } else if (viewId === "view-friends" && typeof Friends !== "undefined") {
      Friends.render();
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  },

  updateActiveNavBadge() {
    const dot = document.getElementById("nav-active-dot");
    if (dot) {
      dot.style.display = this.activeWorkout ? "block" : "none";
    }
  },

  // ================= 2. GESTIONE ROUTINE =================
  renderRoutines() {
    const container = document.getElementById("routines-list-container");
    if (!container) return;

    const routines = Store.getRoutines();
    if (routines.length === 0) {
      container.innerHTML = `
        <div class="card text-center" style="padding: 30px 16px;">
          <p style="color: var(--text-secondary); margin-bottom: 12px;">Nessuna scheda salvata.</p>
          <button class="btn btn-primary btn-sm" onclick="App.openRoutineEditor()">Crea la tua prima scheda</button>
        </div>
      `;
      return;
    }

    container.innerHTML = routines.map(r => {
      const exerciseCount = r.exercises ? r.exercises.length : 0;
      const previewExercises = (r.exercises || []).slice(0, 3).map(ex => {
        const setsCount = ex.sets ? ex.sets.length : 0;
        const firstSet = ex.sets && ex.sets[0] ? `${ex.sets[0].weight}kg × ${ex.sets[0].reps}` : "";
        const mGroup = detectMuscleGroup(ex.name);
        return `
          <div class="preview-item">
            <div style="display: flex; align-items: center; gap: 6px;">
              <span class="anatomy-thumb-btn" style="cursor: pointer;" onclick="event.stopPropagation(); Anatomy.openModal('${this.escapeHtml(ex.name)}', '${mGroup}')" title="Visualizza anatomia">
                ${Anatomy.getExerciseIcon(ex.name, 28, mGroup)}
              </span>
              <span>${this.escapeHtml(ex.name)}</span>
            </div>
            <span class="preview-sets">${setsCount} serie ${firstSet ? '(' + firstSet + ')' : ''}</span>
          </div>
        `;
      }).join("");

      return `
        <div class="routine-card" data-id="${r.id}">
          <div class="routine-header">
            <div>
              <h2 class="routine-title">${this.escapeHtml(r.name)}</h2>
              <div class="routine-meta">${exerciseCount} esercizi</div>
            </div>
            <div style="display: flex; gap: 0;">
              <button class="icon-btn" onclick="Friends.openShareSheet('routine', '${r.id}')" title="Condividi Scheda" aria-label="Condividi scheda">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
              </button>
              <button class="icon-btn" onclick="App.duplicateRoutine('${r.id}')" title="Duplica Scheda">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              </button>
              <button class="icon-btn" onclick="App.openRoutineEditor('${r.id}')" title="Modifica Scheda">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              </button>
              <button class="icon-btn" onclick="App.deleteRoutine('${r.id}')" title="Elimina Scheda" style="color: var(--accent-red);">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </button>
            </div>
          </div>
          ${r.description ? `<p class="routine-desc">${this.escapeHtml(r.description)}</p>` : ""}
          <div class="routine-exercise-preview">
            ${previewExercises}
            ${exerciseCount > 3 ? `<div class="preview-item" style="color: var(--text-muted); font-style: italic;">+ altri ${exerciseCount - 3} esercizi</div>` : ""}
          </div>
          <div class="routine-actions">
            <button class="btn btn-primary" onclick="App.startWorkoutFromRoutine('${r.id}')">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="5 3 19 12 5 21 5 3"/></svg>
              Avvia Allenamento
            </button>
          </div>
        </div>
      `;
    }).join("");
  },

  openRoutineEditor(routineId = null) {
    const modal = document.getElementById("modal-routine-editor");
    const titleEl = document.getElementById("routine-editor-title");
    const idEl = document.getElementById("edit-routine-id");
    const nameEl = document.getElementById("edit-routine-name");
    const descEl = document.getElementById("edit-routine-desc");

    if (routineId) {
      const routine = Store.getRoutineById(routineId);
      if (!routine) return;
      titleEl.textContent = "Modifica Scheda";
      idEl.value = routine.id;
      nameEl.value = routine.name;
      descEl.value = routine.description || "";
      this.currentEditorExercises = JSON.parse(JSON.stringify(routine.exercises || []));
    } else {
      titleEl.textContent = "Nuova Scheda";
      idEl.value = "";
      nameEl.value = "";
      descEl.value = "";
      this.currentEditorExercises = [];
    }

    this.renderEditorExercises();
    modal.classList.add("open");
  },

  renderEditorExercises() {
    const container = document.getElementById("editor-exercises-list");
    if (!container) return;

    if (!this.currentEditorExercises || this.currentEditorExercises.length === 0) {
      container.innerHTML = `<p style="font-size: 0.85rem; color: var(--text-muted); text-align: center; padding: 16px;">Nessun esercizio aggiunto. Clicca "+ Aggiungi Esercizio".</p>`;
      return;
    }

    container.innerHTML = this.currentEditorExercises.map((ex, exIdx) => {
      const mGroup = detectMuscleGroup(ex.name);
      const exMeta = this.getExerciseMeta(ex.name);
      const brandBadge = this.brandBadgeHtml(exMeta && exMeta.brand);
      const setsHtml = (ex.sets || []).map((s, sIdx) => `
        <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 6px;">
          <span style="font-size: 0.8rem; font-weight: 700; color: var(--text-muted); width: 20px;">S${sIdx + 1}</span>
          <input type="number" class="input-stepper" style="height: 32px;" value="${s.weight}" step="0.5" placeholder="kg" onchange="App.updateEditorSet(${exIdx}, ${sIdx}, 'weight', this.value)">
          <span style="font-size: 0.8rem; color: var(--text-muted);">kg ×</span>
          <input type="number" class="input-stepper" style="height: 32px;" value="${s.reps}" step="1" placeholder="reps" onchange="App.updateEditorSet(${exIdx}, ${sIdx}, 'reps', this.value)">
          <span style="font-size: 0.8rem; color: var(--text-muted);">rep</span>
          <button type="button" class="icon-btn" style="width: 32px; height: 32px; color: var(--accent-red);" onclick="App.removeEditorSet(${exIdx}, ${sIdx})">✕</button>
        </div>
      `).join("");

      return `
        <div class="card" style="margin-bottom: 12px; padding: 12px; background-color: var(--bg-card);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <button type="button" class="anatomy-thumb-btn" onclick="Anatomy.openModal('${this.escapeHtml(ex.name)}', '${mGroup}')" title="Visualizza muscoli bersaglio">
                ${Anatomy.getExerciseIcon(ex.name, 36, mGroup)}
              </button>
              <div>
                <strong style="font-size: 0.95rem;">${this.escapeHtml(ex.name)}</strong>
                <div style="display: flex; align-items: center; gap: 6px; font-size: 0.72rem; color: var(--accent-blue); font-weight: 600;">
                  <span>${mGroup}</span>${brandBadge}
                </div>
              </div>
            </div>
            <button type="button" class="icon-btn" style="color: var(--accent-red);" onclick="App.removeEditorExercise(${exIdx})">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
          
          <div style="display: grid; grid-template-columns: 0.8fr 0.8fr 1.4fr; gap: 8px; margin-bottom: 10px;">
            <div>
              <label class="form-label" style="font-size: 0.72rem;">Rep range</label>
              <input type="text" inputmode="numeric" class="form-input" style="padding: 6px 8px; font-size: 0.85rem;" value="${this.repRangeText(ex)}" placeholder="6-10" onchange="App.updateEditorExerciseRange(${exIdx}, this)">
            </div>
            <div>
              <label class="form-label" style="font-size: 0.72rem;">Recupero (s)</label>
              <input type="number" class="form-input" style="padding: 6px 8px; font-size: 0.85rem;" value="${ex.restSeconds || 90}" step="15" onchange="App.updateEditorExerciseRest(${exIdx}, this.value)">
            </div>
            <div>
              <label class="form-label" style="font-size: 0.72rem;">Note esecuzione</label>
              <input type="text" class="form-input" style="padding: 6px 8px; font-size: 0.85rem;" value="${this.escapeHtml(ex.notes || '')}" placeholder="es. presa stretta" onchange="App.updateEditorExerciseNotes(${exIdx}, this.value)">
            </div>
          </div>

          <label class="form-label" style="font-size: 0.72rem; margin-bottom: 4px;">Serie Programmate</label>
          ${setsHtml}

          <button type="button" class="btn-add-set" onclick="App.addEditorSet(${exIdx})">
            + Aggiungi Serie
          </button>
        </div>
      `;
    }).join("");
  },

  /** Impostazioni: percentuale di salto per gruppo muscolare */
  renderProgressionSettings() {
    const el = document.getElementById("progression-settings");
    if (!el) return;
    const overrides = Store.getSettings().progressionPct || {};
    const muscles = Progression.CONFIG.muscles;
    el.innerHTML = Object.keys(muscles).map(key => {
      const m = muscles[key];
      const val = Progression.getPct(key, overrides);
      return `
        <label class="prog-setting-row">
          <span>${this.escapeHtml(m.label)}<small>consigliato ${String(m.min).replace(".", ",")}–${String(m.max).replace(".", ",")}%</small></span>
          <span class="prog-setting-input"><input type="number" inputmode="decimal" step="0.5" min="0.5" max="20" value="${val}" data-prog-key="${key}">%</span>
        </label>`;
    }).join("") + `<button type="button" class="btn btn-secondary btn-sm btn-block mt-2" id="btn-reset-progression">Ripristina valori consigliati</button>`;

    el.querySelectorAll("[data-prog-key]").forEach(input => {
      input.addEventListener("change", () => {
        const s = Store.getSettings();
        s.progressionPct = s.progressionPct || {};
        const v = Math.round((parseFloat(String(input.value).replace(",", ".")) || 0) * 10) / 10;
        if (v > 0 && v <= 20) {
          s.progressionPct[input.dataset.progKey] = v;
          input.value = v;
        } else {
          delete s.progressionPct[input.dataset.progKey];
          input.value = Progression.getPct(input.dataset.progKey, {});
        }
        Store.setSettings(s);
      });
    });
    const reset = document.getElementById("btn-reset-progression");
    if (reset) reset.addEventListener("click", () => {
      const s = Store.getSettings();
      delete s.progressionPct;
      Store.setSettings(s);
      this.renderProgressionSettings();
      this.showToast("Percentuali ripristinate.");
    });
  },

  repRangeText(ex) {
    const r = Progression.normalizeRange(ex && ex.minRep, ex && ex.maxRep);
    return `${r.min}-${r.max}`;
  },

  updateEditorExerciseRange(exIdx, input) {
    const ex = this.currentEditorExercises[exIdx];
    if (!ex) return;
    const r = Progression.parseRange(input.value);
    if (!r) {
      this.showToast("Scrivi il range come 6-10.");
      input.value = this.repRangeText(ex);
      return;
    }
    ex.minRep = r.min;
    ex.maxRep = r.max;
    input.value = `${r.min}-${r.max}`;
  },

  updateEditorExerciseRest(exIdx, val) {
    if (this.currentEditorExercises[exIdx]) {
      this.currentEditorExercises[exIdx].restSeconds = Math.max(15, parseInt(val, 10) || 90);
    }
  },

  updateEditorExerciseNotes(exIdx, val) {
    if (this.currentEditorExercises[exIdx]) {
      this.currentEditorExercises[exIdx].notes = val;
    }
  },

  updateEditorSet(exIdx, sIdx, field, val) {
    if (this.currentEditorExercises[exIdx] && this.currentEditorExercises[exIdx].sets[sIdx]) {
      this.currentEditorExercises[exIdx].sets[sIdx][field] = Number(val) || 0;
    }
  },

  addEditorSet(exIdx) {
    if (this.currentEditorExercises[exIdx]) {
      const sets = this.currentEditorExercises[exIdx].sets;
      const last = sets[sets.length - 1] || { weight: 50, reps: 10 };
      sets.push({ weight: last.weight, reps: last.reps });
      this.renderEditorExercises();
    }
  },

  removeEditorSet(exIdx, sIdx) {
    if (this.currentEditorExercises[exIdx]) {
      this.currentEditorExercises[exIdx].sets.splice(sIdx, 1);
      this.renderEditorExercises();
    }
  },

  removeEditorExercise(exIdx) {
    this.currentEditorExercises.splice(exIdx, 1);
    this.renderEditorExercises();
  },

  saveRoutineFromEditor() {
    const id = document.getElementById("edit-routine-id").value;
    const name = document.getElementById("edit-routine-name").value.trim();
    const desc = document.getElementById("edit-routine-desc").value.trim();

    if (!name) {
      this.showToast("Inserisci un nome per la scheda.");
      return;
    }

    const routine = {
      id: id || "routine_" + Date.now(),
      name,
      description: desc,
      updatedAt: new Date().toISOString(),
      exercises: this.currentEditorExercises || []
    };

    Store.saveRoutine(routine);
    this.closeModal("modal-routine-editor");
    this.renderRoutines();
    ChartsManager.populateSelectors();
    this.showToast(`Scheda "${name}" salvata con successo!`);
  },

  duplicateRoutine(id) {
    const copy = Store.duplicateRoutine(id);
    if (copy) {
      this.renderRoutines();
      ChartsManager.populateSelectors();
      this.showToast(`Scheda duplicata: ${copy.name}`);
    }
  },

  deleteRoutine(id) {
    const routine = Store.getRoutineById(id);
    if (!routine) return;
    if (confirm(`Sei sicuro di voler eliminare la scheda "${routine.name}"?`)) {
      Store.deleteRoutine(id);
      this.renderRoutines();
      ChartsManager.populateSelectors();
      this.showToast(`Scheda eliminata.`);
    }
  },

  // ================= 3. ESECUZIONE ALLENAMENTO ATTIVO =================
  startWorkoutFromRoutine(routineId) {
    const routine = Store.getRoutineById(routineId);
    if (!routine) return;

    if (this.activeWorkout) {
      if (!confirm("C'è già un allenamento in corso. Vuoi abbandonarlo per avviare questo?")) {
        this.switchView("view-active");
        return;
      }
    }

    this.activeWorkout = {
      id: "workout_" + Date.now(),
      routineId: routine.id,
      routineName: routine.name,
      startTime: Date.now(),
      exercises: (routine.exercises || []).map(ex => ({
        name: ex.name,
        notes: ex.notes || "",
        restSeconds: ex.restSeconds || 90,
        minRep: ex.minRep,
        maxRep: ex.maxRep,
        sets: (ex.sets || []).map((s, idx) => {
          const out = { setNumber: idx + 1, weight: s.weight, reps: s.reps, completed: false };
          if (s.type) out.type = s.type;
          return out;
        })
      }))
    };

    Store.saveActiveWorkout(this.activeWorkout);
    this.startWorkoutTimer();
    this.updateActiveNavBadge();
    this.switchView("view-active");
    this.showToast(`Iniziato allenamento: ${routine.name}`);
  },

  startQuickWorkout() {
    this.activeWorkout = {
      id: "workout_" + Date.now(),
      routineId: null,
      routineName: "Sessione Libera",
      startTime: Date.now(),
      exercises: []
    };
    Store.saveActiveWorkout(this.activeWorkout);
    this.startWorkoutTimer();
    this.updateActiveNavBadge();
    this.switchView("view-active");
    this.openExercisePicker("active_workout");
  },

  resumeActiveWorkout() {
    this.startWorkoutTimer();
    this.updateActiveNavBadge();
    if (this.currentView === "view-active") {
      this.renderActiveWorkout();
    }
  },

  startWorkoutTimer() {
    if (this.workoutTimerInterval) clearInterval(this.workoutTimerInterval);
    this.updateElapsedDisplay();
    this.workoutTimerInterval = setInterval(() => this.updateElapsedDisplay(), 1000);
  },

  updateElapsedDisplay() {
    if (!this.activeWorkout || !this.activeWorkout.startTime) return;
    const diffSec = Math.floor((Date.now() - this.activeWorkout.startTime) / 1000);
    const hrs = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;

    const formatted = hrs > 0
      ? `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`
      : `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;

    const timerEl = document.getElementById("active-elapsed-time");
    if (timerEl) timerEl.textContent = formatted;
  },

  /**
   * Genera i badge PR (💪 Carico Max e 🏅 Miglior Serie) per un esercizio
   */
  generatePRBadgesHtml(exerciseName, sets = [], exIdx = null) {
    // Contano solo le serie spuntate: il record "nasce" quando la serie è finita
    const prs = Store.checkExercisePRs(exerciseName, (sets || []).filter(s => Store.isWorkingSet(s)));
    let badges = [];

    if (prs.isMaxWeightPR) {
      badges.push(`
        <span class="pr-badge pr-badge-weight" onclick="App.showPRToast('weight', '${this.escapeHtml(exerciseName)}', ${prs.currentMaxWeight}, ${prs.prevMaxWeight})" title="Record Carico Max: ${prs.currentMaxWeight} kg (Precedente: ${prs.prevMaxWeight} kg)">
          💪 <span class="pr-badge-text">PR ${prs.currentMaxWeight}kg</span>
        </span>
      `);
    }

    if (prs.isMaxVolumePR) {
      badges.push(`
        <span class="pr-badge pr-badge-volume" onclick="App.showPRToast('volume', '${this.escapeHtml(exerciseName)}', ${prs.currentMaxVolume}, ${prs.prevMaxVolume})" title="Record Miglior Serie (kg × reps): ${prs.currentMaxVolume} kg (Precedente: ${prs.prevMaxVolume} kg)">
          ⭐ <span class="pr-badge-text">Record ${prs.currentMaxVolume}kg</span>
        </span>
      `);
    }

    const idAttr = exIdx !== null ? `id="pr-badges-wrap-${exIdx}"` : "";
    return `<div class="pr-badges-wrap" ${idAttr}>${badges.join("")}</div>`;
  },

  /**
   * Individua quali serie COMPLETATE hanno battuto un record storico:
   *  💪 = carico più alto di sempre, ⭐ = miglior serie (kg × reps) di sempre.
   * Il badge va sulla migliore serie della sessione che supera il record.
   */
  getSetPRFlags(ex) {
    const flags = {};
    if (!ex || !Array.isArray(ex.sets)) return flags;
    const hist = Store.getHistoricalRecordsForExercise(ex.name);
    if (!hist.hasHistory) return flags;
    let bestW = -1, bestWIdx = -1, bestV = -1, bestVIdx = -1;
    ex.sets.forEach((s, i) => {
      if (!Store.isWorkingSet(s)) return;
      const w = Number(s.weight) || 0;
      const v = w * (Number(s.reps) || 0);
      if (w > bestW) { bestW = w; bestWIdx = i; }
      if (v > bestV) { bestV = v; bestVIdx = i; }
    });
    if (bestWIdx >= 0 && hist.allTimeMaxWeight > 0 && bestW > hist.allTimeMaxWeight) {
      flags[bestWIdx] = Object.assign(flags[bestWIdx] || {}, { weight: true, value: bestW, prev: hist.allTimeMaxWeight });
    }
    if (bestVIdx >= 0 && hist.allTimeMaxSetVolume > 0 && bestV > hist.allTimeMaxSetVolume) {
      flags[bestVIdx] = Object.assign(flags[bestVIdx] || {}, { volume: true, volValue: bestV, volPrev: hist.allTimeMaxSetVolume });
    }
    return flags;
  },

  setPRChipsHtml(flag) {
    if (!flag) return "";
    let html = "";
    if (flag.weight) html += `<span class="set-pr-chip set-pr-weight" title="Record di carico: ${flag.value} kg (prima ${flag.prev} kg)">💪</span>`;
    if (flag.volume) html += `<span class="set-pr-chip set-pr-volume" title="Miglior serie di sempre: ${flag.volValue} kg×reps (prima ${flag.volPrev})">⭐</span>`;
    return html;
  },

  /** Aggiorna i badge sulle righe delle serie; ritorna true se è comparso un record sulla serie indicata */
  updateSetPRChips(exIdx, justCompletedIdx = null) {
    const ex = this.activeWorkout && this.activeWorkout.exercises[exIdx];
    if (!ex) return false;
    const flags = this.getSetPRFlags(ex);
    let newOnTarget = false;
    ex.sets.forEach((s, sIdx) => {
      const slot = document.getElementById(`set-pr-${exIdx}-${sIdx}`);
      if (!slot) return;
      const before = slot.dataset.pr || "";
      const f = flags[sIdx];
      const after = f ? `${f.weight ? "w" : ""}${f.volume ? "v" : ""}` : "";
      if (before === after) return;
      slot.dataset.pr = after;
      slot.innerHTML = this.setPRChipsHtml(f);
      if (after && after.length > before.length) {
        slot.classList.remove("pop");
        void slot.offsetWidth;
        slot.classList.add("pop");
        if (sIdx === justCompletedIdx) newOnTarget = true;
      }
    });
    return newOnTarget;
  },

  showPRToast(type, exerciseName, current, prev) {
    if (type === "weight") {
      this.showToast(`💪 RECORD CARICO MAX su ${exerciseName}: ${current} kg! (Superato il precedente record di ${prev} kg)`);
    } else {
      this.showToast(`⭐ RECORD MIGLIOR SERIE (kg × reps) su ${exerciseName}: ${current} kg! (Superato il precedente record di ${prev} kg)`);
    }
  },

  renderActiveWorkout() {
    const emptyState = document.getElementById("active-empty-state");
    const container = document.getElementById("active-workout-container");
    const nameEl = document.getElementById("active-routine-name");
    const statsEl = document.getElementById("active-summary-stats");
    const listEl = document.getElementById("active-exercises-list");

    if (!this.activeWorkout) {
      if (emptyState) emptyState.style.display = "block";
      if (container) container.style.display = "none";
      return;
    }

    if (emptyState) emptyState.style.display = "none";
    if (container) container.style.display = "block";

    if (nameEl) nameEl.textContent = this.activeWorkout.routineName || "Allenamento";

    let totalCompletedSets = 0;
    let totalAllSets = 0;
    let totalVolume = 0;

    (this.activeWorkout.exercises || []).forEach(ex => {
      (ex.sets || []).forEach(s => {
        totalAllSets++;
        if (s.completed) {
          totalCompletedSets++;
          if (s.type !== "warmup") totalVolume += (Number(s.weight) || 0) * (Number(s.reps) || 0);
        }
      });
    });

    if (statsEl) {
      statsEl.textContent = `${totalCompletedSets}/${totalAllSets} • ${totalVolume.toLocaleString("it-IT")} kg`;
    }

    if (!listEl) return;
    if (this.activeWorkout.exercises.length === 0) {
      listEl.innerHTML = `
        <div class="card text-center" style="padding: 24px;">
          <p style="color: var(--text-secondary); margin-bottom: 10px;">Nessun esercizio aggiunto a questo allenamento.</p>
          <button class="btn btn-primary btn-sm" onclick="App.openExercisePicker('active_workout')">+ Aggiungi Esercizio</button>
        </div>
      `;
      return;
    }

    const editBanner = this.workoutEditMode ? `
      <div class="workout-edit-banner">
        <div>
          <strong>Stai modificando la scheda</strong>
          <span>Riordina gli esercizi, elimina serie, cambia i recuperi. Tocca il nome in alto per rinominarla. Il numero di una serie, toccato, la segna come riscaldamento (R) o drop set (D).</span>
        </div>
        <div class="workout-edit-banner-actions">
          <button type="button" class="btn btn-secondary btn-sm" onclick="App.saveActiveToRoutine()">Salva nella scheda</button>
          <button type="button" class="btn btn-primary btn-sm" onclick="App.toggleWorkoutEditMode(false)">Fine</button>
        </div>
      </div>` : "";

    listEl.innerHTML = editBanner + this.activeWorkout.exercises.map((ex, exIdx) => {
      const lastSessionInfo = Store.getLastSessionForExercise(ex.name);
      const lastSetsText = (lastSessionInfo && lastSessionInfo.exercise && lastSessionInfo.exercise.sets)
        ? lastSessionInfo.exercise.sets.filter(s => s.completed)
        : [];

      const range = Progression.normalizeRange(ex.minRep, ex.maxRep);
      const suggestion = Store.getProgressiveOverloadSuggestion(ex.name, range);
      const mGroup = detectMuscleGroup(ex.name);
      const exMeta = this.getExerciseMeta(ex.name);
      const brandBadge = this.brandBadgeHtml(exMeta && exMeta.brand);
      const prBadgesHtml = this.generatePRBadgesHtml(ex.name, ex.sets, exIdx);
      const setFlags = this.getSetPRFlags(ex);
      const editing = !!this.workoutEditMode;
      const isFirst = exIdx === 0;
      const isLast = exIdx === this.activeWorkout.exercises.length - 1;

      const setsRows = (ex.sets || []).map((s, sIdx) => {
        const prevSet = lastSetsText[sIdx];
        const prevLabel = prevSet ? `${prevSet.weight}kg × ${prevSet.reps}` : "-";
        const f = setFlags[sIdx];
        const prCode = f ? `${f.weight ? "w" : ""}${f.volume ? "v" : ""}` : "";

        const actionCell = editing
          ? `<button type="button" class="btn-set-delete" onclick="App.removeSetFromActive(${exIdx}, ${sIdx})" aria-label="Elimina serie ${sIdx + 1}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><line x1="6" y1="12" x2="18" y2="12"></line></svg>
              </button>`
          : `<button type="button" class="btn-set-check" 
                onclick="App.toggleSetCompletion(${exIdx}, ${sIdx})" 
                aria-label="Segna serie completata">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              </button>`;

        return `
          <div class="set-row ${s.completed ? 'completed' : ''} ${s.type ? 'set-type-' + s.type : ''}" id="row-${exIdx}-${sIdx}">
            <div class="set-num-badge" onclick="App.cycleSetType(${exIdx}, ${sIdx})" role="button" tabindex="0" title="Tocca per segnare riscaldamento (R) o drop set (D)">
              <span class="set-num" id="set-num-${exIdx}-${sIdx}">${this.setLabel(ex.sets, sIdx)}</span>
              <span class="set-pr-slot" id="set-pr-${exIdx}-${sIdx}" data-pr="${prCode}">${this.setPRChipsHtml(f)}</span>
            </div>
            <div class="set-prev-info" title="Prestazione sessione precedente">${prevLabel}</div>
            <div>
              <input type="number" inputmode="decimal" class="input-stepper" 
                value="${s.weight}" step="0.5" 
                onchange="App.handleSetInputChange(${exIdx}, ${sIdx}, 'weight', this.value)"
                aria-label="Carico kg">
            </div>
            <div>
              <input type="number" inputmode="numeric" class="input-stepper" 
                value="${s.reps}" step="1" 
                onchange="App.handleSetInputChange(${exIdx}, ${sIdx}, 'reps', this.value)"
                aria-label="Ripetizioni">
            </div>
            <div>
              ${actionCell}
            </div>
          </div>
        `;
      }).join("");

      return `
        <div class="exercise-box ${editing ? 'is-editing' : ''}" data-exercise-index="${exIdx}">
          
          <!-- Intestazione con Miniatura Anatomica SVG e Badge PR -->
          <div class="exercise-header">
            <div class="exercise-main-header">
              <button type="button" class="anatomy-thumb-btn" onclick="Anatomy.openModal('${this.escapeHtml(ex.name)}', '${mGroup}')" title="Tocca per ingrandire l'illustrazione anatomica">
                ${Anatomy.getExerciseIcon(ex.name, 44, mGroup)}
              </button>
              
              <div class="exercise-header-details">
                <div class="exercise-title-line">
                  <h3 class="exercise-title">${this.escapeHtml(ex.name)}</h3>
                  ${editing ? `
                  <div class="exercise-move-btns">
                    <button class="icon-btn" ${isFirst ? "disabled" : ""} onclick="App.moveActiveExercise(${exIdx}, -1)" title="Sposta su" aria-label="Sposta esercizio su">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="18 15 12 9 6 15"></polyline></svg>
                    </button>
                    <button class="icon-btn" ${isLast ? "disabled" : ""} onclick="App.moveActiveExercise(${exIdx}, 1)" title="Sposta giù" aria-label="Sposta esercizio giù">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="6 9 12 15 18 9"></polyline></svg>
                    </button>
                  </div>` : ""}
                  <button class="icon-btn" style="color: var(--text-muted); width: 32px; height: 32px;" onclick="App.removeExerciseFromActive(${exIdx})" title="Rimuovi Esercizio">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                  </button>
                </div>
                
                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 2px;">
                  <span class="exercise-category-pill">${mGroup}</span>
                  ${brandBadge}
                  <span style="font-size: 0.75rem; color: var(--text-muted);">
                    Recupero: <strong style="color: var(--accent-blue); cursor: pointer;" onclick="App.editExerciseRest(${exIdx})">${ex.restSeconds || 90}s</strong>
                  </span>
                  <button type="button" class="chip-btn" onclick="App.editActiveRepRange(${exIdx})" title="Rep range per la doppia progressione">Range ${range.min}–${range.max}</button>
                  ${this.usesPlates(ex.name) ? `<button type="button" class="chip-btn" onclick="App.openPlateCalculator(${exIdx})" title="Quali dischi caricare">◎ Dischi</button>` : ""}
                </div>
                ${this.machineNoteHtml(ex.name, exIdx)}

                <!-- Contenitore Badge PR in Tempo Reale -->
                <div id="pr-slot-${exIdx}">${prBadgesHtml}</div>
              </div>
            </div>
          </div>

          <input type="text" class="exercise-notes-input" 
            placeholder="Aggiungi note (es. sensazioni, drop set...)" 
            value="${this.escapeHtml(ex.notes || '')}"
            onchange="App.updateActiveExerciseNotes(${exIdx}, this.value)">

          ${suggestion ? this.progressionBannerHtml(suggestion, exIdx, ex) : ""}

          <!-- Intestazione Tabella Serie -->
          <div class="sets-grid-header">
            <div>SET</div>
            <div style="text-align: left; padding-left: 4px;">PREC.</div>
            <div>KG</div>
            <div>REPS</div>
            <div>✓</div>
          </div>

          <!-- Righe Serie -->
          ${setsRows}

          <button type="button" class="btn-add-set" onclick="App.addSetToActiveExercise(${exIdx})">
            + Aggiungi Serie
          </button>
        </div>
      `;
    }).join("");

    const editBtn = document.getElementById("btn-toggle-workout-edit");
    if (editBtn) {
      editBtn.classList.toggle("active", !!this.workoutEditMode);
      editBtn.setAttribute("aria-pressed", this.workoutEditMode ? "true" : "false");
    }
  },

  // ---------- Statistiche: settimana, calendario, muscoli ----------
  renderStatsOverview() {
    const el = document.getElementById("stats-overview");
    if (!el) return;
    const settings = Store.getSettings();
    const goal = Math.max(1, Math.min(7, Number(settings.weeklyGoal) || 3));
    const { streak, thisWeek } = Store.getWeeklyStreak(goal);

    // --- Calendario del mese ---
    if (!this.calMonth) {
      const now = new Date();
      this.calMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    }
    const month = this.calMonth;
    const days = Store.getWorkoutDays();
    const todayKey = Store.dayKey(new Date());
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    let cells = "";
    for (let i = 0; i < offset; i++) cells += `<span class="cal-cell cal-empty"></span>`;
    let monthCount = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const key = Store.dayKey(new Date(month.getFullYear(), month.getMonth(), d));
      const done = days.has(key);
      if (done) monthCount++;
      cells += `<span class="cal-cell ${done ? "cal-done" : ""} ${key === todayKey ? "cal-today" : ""}" ${done ? 'title="Allenamento"' : ""}>${d}</span>`;
    }
    const monthName = month.toLocaleDateString("it-IT", { month: "long", year: "numeric" });

    // --- Muscoli ultimi 7 giorni ---
    const groups = ["Petto", "Schiena", "Spalle", "Gambe", "Bicipiti", "Tricipiti", "Addome"];
    const counts = Store.getMuscleSetsLastDays(7);
    const TARGET = 10; // ~10 serie a settimana per gruppo = stimolo pieno
    const heat = {};
    groups.forEach(g => { heat[g] = (counts[g] || 0) / TARGET; });
    const maxCount = Math.max(TARGET, ...groups.map(g => counts[g] || 0));
    const rows = groups.map(g => {
      const n = counts[g] || 0;
      return `<div class="muscle-row ${n === 0 ? "muscle-zero" : ""}">
        <span class="muscle-name">${g}</span>
        <span class="muscle-bar"><span style="width:${Math.round((n / maxCount) * 100)}%"></span></span>
        <span class="muscle-count">${n}</span>
      </div>`;
    }).join("");
    const neglected = groups.filter(g => (counts[g] || 0) < 4 && g !== "Addome");

    const dots = Array.from({ length: goal }, (_, i) => `<span class="goal-dot ${i < thisWeek ? "on" : ""}"></span>`).join("");

    el.innerHTML = `
      <div class="card week-card">
        <div class="week-top">
          <div>
            <div class="week-big">${thisWeek}<span>/${goal}</span></div>
            <div class="week-label">allenamenti questa settimana</div>
            <div class="goal-dots">${dots}</div>
          </div>
          <div class="streak-box ${streak > 0 ? "" : "streak-zero"}">
            <div class="streak-num">${streak}</div>
            <div class="streak-label">${streak === 1 ? "settimana" : "settimane"} di fila<br>con l'obiettivo</div>
          </div>
        </div>
        <button type="button" class="chip-btn" onclick="App.editWeeklyGoal()">Cambia obiettivo (${goal} a settimana)</button>

        <div class="cal-head">
          <button type="button" class="icon-btn" onclick="App.shiftCalendar(-1)" aria-label="Mese precedente">‹</button>
          <span class="cal-title">${monthName} <small>${monthCount} allenamenti</small></span>
          <button type="button" class="icon-btn" onclick="App.shiftCalendar(1)" aria-label="Mese successivo">›</button>
        </div>
        <div class="cal-grid">
          <span class="cal-dow">L</span><span class="cal-dow">M</span><span class="cal-dow">M</span><span class="cal-dow">G</span><span class="cal-dow">V</span><span class="cal-dow">S</span><span class="cal-dow">D</span>
          ${cells}
        </div>
      </div>

      <div class="card muscles-card">
        <h3 class="muscles-title">Muscoli allenati negli ultimi 7 giorni</h3>
        <div class="muscles-body">
          <div class="muscles-figure">${Anatomy.getSvg("", 112, 134, "", heat)}</div>
          <div class="muscles-list">${rows}</div>
        </div>
        <p class="muscles-hint">${neglected.length
          ? `Poche serie per: <strong>${neglected.join(", ")}</strong>. Le serie di riscaldamento non contano.`
          : "Settimana equilibrata: tutti i gruppi principali hanno almeno 4 serie."}</p>
      </div>
    `;
  },

  shiftCalendar(dir) {
    const m = this.calMonth || new Date();
    this.calMonth = new Date(m.getFullYear(), m.getMonth() + dir, 1);
    this.renderStatsOverview();
  },

  editWeeklyGoal() {
    const s = Store.getSettings();
    const res = prompt("Quanti allenamenti a settimana vuoi fare? (1-7)", s.weeklyGoal || 3);
    if (res === null) return;
    const n = Math.max(1, Math.min(7, parseInt(res, 10) || 3));
    s.weeklyGoal = n;
    Store.setSettings(s);
    this.renderStatsOverview();
  },

  // ---------- Tipi di serie: normale, riscaldamento (R), drop set (D) ----------
  setLabel(sets, sIdx) {
    const s = sets[sIdx];
    if (s && s.type === "warmup") return "R";
    if (s && s.type === "drop") return "D";
    // Numerazione solo delle serie di lavoro
    let n = 0;
    for (let i = 0; i <= sIdx; i++) if (!sets[i].type || sets[i].type === "drop") n++;
    return String(n);
  },

  cycleSetType(exIdx, sIdx) {
    const ex = this.activeWorkout && this.activeWorkout.exercises[exIdx];
    const set = ex && ex.sets[sIdx];
    if (!set) return;
    const order = [undefined, "warmup", "drop"];
    const next = order[(order.indexOf(set.type) + 1) % order.length];
    if (next) set.type = next; else delete set.type;
    Store.saveActiveWorkout(this.activeWorkout);

    const row = document.getElementById(`row-${exIdx}-${sIdx}`);
    if (row) {
      row.classList.remove("set-type-warmup", "set-type-drop");
      if (next) row.classList.add("set-type-" + next);
    }
    ex.sets.forEach((_, i) => {
      const el = document.getElementById(`set-num-${exIdx}-${i}`);
      if (el) el.textContent = this.setLabel(ex.sets, i);
    });
    this.updateActiveHeaderStats();
    this.updateSetPRChips(exIdx);
    this.updateExercisePRsRealtime(exIdx, true);
    const msg = { warmup: "Serie di riscaldamento: non conta per volume e record", drop: "Drop set", undefined: "Serie normale" };
    this.showToast(msg[next]);
  },

  // ---------- Note fisse per macchinario ----------
  machineNoteHtml(name, exIdx) {
    const note = Store.getMachineNote(name);
    return note
      ? `<button type="button" class="machine-note" onclick="App.editMachineNote(${exIdx})" title="Modifica regolazioni">📌 ${this.escapeHtml(note)}</button>`
      : `<button type="button" class="machine-note machine-note-empty" onclick="App.editMachineNote(${exIdx})">📌 Aggiungi regolazioni (sedile, schienale…)</button>`;
  },

  editMachineNote(exIdx) {
    const ex = this.activeWorkout && this.activeWorkout.exercises[exIdx];
    if (!ex) return;
    const res = prompt(`Regolazioni per "${ex.name}" (ricompaiono ogni volta):`, Store.getMachineNote(ex.name));
    if (res === null) return;
    Store.setMachineNote(ex.name, res);
    this.renderActiveWorkout();
    this.showToast(res.trim() ? "Regolazioni salvate." : "Regolazioni rimosse.");
  },

  // ---------- Calcolatore dischi ----------
  PLATE_SIZES: [25, 20, 15, 10, 5, 2.5, 1.25],
  PLATE_COLORS: { 25: "#e3262f", 20: "#2563eb", 15: "#f2b705", 10: "#16a34a", 5: "#f4efea", 2.5: "#3a3133", 1.25: "#a8a29e" },

  usesPlates(name = "") {
    const meta = this.getExerciseMeta(name);
    if (meta && meta.equipmentType === "plate-loaded") return true;
    return /bilanciere|barbell|smith|carico libero|plate|landmine|t-bar/i.test(name);
  },

  defaultPlateBase(name = "") {
    const saved = (Store.getSettings().plateBase || {})[name.toLowerCase()];
    if (typeof saved === "number") return saved;
    const meta = this.getExerciseMeta(name);
    if (meta && meta.equipmentType === "plate-loaded") return 0;
    if (/ez/i.test(name)) return 10;
    return 20;
  },

  /** Dischi per lato (algoritmo goloso sui dischi disponibili) */
  computePlates(total, base) {
    let perSide = (Number(total) - Number(base)) / 2;
    if (!(perSide > 0)) return { perSide: 0, plates: [], rest: 0 };
    const plates = [];
    for (const p of this.PLATE_SIZES) {
      while (perSide >= p - 1e-9) {
        plates.push(p);
        perSide = Math.round((perSide - p) * 1000) / 1000;
      }
    }
    return { perSide: (Number(total) - Number(base)) / 2, plates, rest: perSide };
  },

  openPlateCalculator(exIdx) {
    const ex = this.activeWorkout && this.activeWorkout.exercises[exIdx];
    if (!ex) return;
    const firstTodo = ex.sets.find(s => !s.completed) || ex.sets[ex.sets.length - 1] || { weight: 60 };
    this.plateCtx = { exIdx, name: ex.name, weight: Number(firstTodo.weight) || 0, base: this.defaultPlateBase(ex.name) };

    let modal = document.getElementById("modal-plates");
    if (!modal) {
      modal = document.createElement("div");
      modal.className = "modal-overlay";
      modal.id = "modal-plates";
      modal.innerHTML = `
        <div class="modal-content">
          <div class="modal-header">
            <div style="min-width:0;">
              <h3 class="modal-title">Dischi da caricare</h3>
              <div id="plates-ex-name" class="share-subtitle"></div>
            </div>
            <button type="button" class="icon-btn close-modal-btn" aria-label="Chiudi">✕</button>
          </div>
          <div class="modal-body">
            <label class="form-label" for="plates-weight">Peso totale (kg)</label>
            <input type="number" inputmode="decimal" step="0.5" id="plates-weight" class="form-input plates-weight-input">
            <div class="form-label" style="margin-top: 14px;">Peso di partenza</div>
            <div class="plates-base-row" id="plates-base-row">
              <button type="button" class="filter-chip" data-base="20">Bilanciere 20</button>
              <button type="button" class="filter-chip" data-base="15">Bilanciere 15</button>
              <button type="button" class="filter-chip" data-base="10">EZ 10</button>
              <button type="button" class="filter-chip" data-base="0">Solo dischi</button>
            </div>
            <div id="plates-result" class="plates-result"></div>
          </div>
        </div>`;
      document.body.appendChild(modal);
      modal.querySelector(".close-modal-btn").addEventListener("click", () => modal.classList.remove("open"));
      modal.addEventListener("click", (e) => { if (e.target === modal) modal.classList.remove("open"); });
      modal.querySelector("#plates-weight").addEventListener("input", (e) => {
        this.plateCtx.weight = Number(e.target.value) || 0;
        this.renderPlateResult();
      });
      modal.querySelectorAll("[data-base]").forEach(b => b.addEventListener("click", () => {
        this.plateCtx.base = Number(b.dataset.base);
        const st = Store.getSettings();
        st.plateBase = st.plateBase || {};
        st.plateBase[this.plateCtx.name.toLowerCase()] = this.plateCtx.base;
        Store.setSettings(st);
        this.renderPlateResult();
      }));
    }
    modal.querySelector("#plates-ex-name").textContent = ex.name;
    modal.querySelector("#plates-weight").value = this.plateCtx.weight;
    this.renderPlateResult();
    modal.classList.add("open");
  },

  renderPlateResult() {
    const ctx = this.plateCtx;
    const out = document.getElementById("plates-result");
    if (!ctx || !out) return;
    document.querySelectorAll("#plates-base-row [data-base]").forEach(b => {
      b.classList.toggle("active", Number(b.dataset.base) === ctx.base);
    });
    const r = this.computePlates(ctx.weight, ctx.base);
    if (ctx.weight <= ctx.base) {
      out.innerHTML = `<p class="plates-note">Con ${ctx.base} kg di partenza non servono dischi.</p>`;
      return;
    }
    const discs = r.plates.map(p => {
      const h = 34 + p * 2.2;
      const w = p >= 10 ? 16 : 11;
      return `<span class="plate-disc" style="height:${h}px; width:${w}px; background:${this.PLATE_COLORS[p]};" title="${p} kg"></span>`;
    }).join("");
    const counts = {};
    r.plates.forEach(p => { counts[p] = (counts[p] || 0) + 1; });
    const list = Object.keys(counts).map(Number).sort((a, b) => b - a)
      .map(p => `<li><span class="plate-dot" style="background:${this.PLATE_COLORS[p]}"></span><strong>${counts[p]} ×</strong> ${String(p).replace(".", ",")} kg</li>`).join("");
    out.innerHTML = `
      <div class="plates-per-side">Per lato: <strong>${String(r.perSide).replace(".", ",")} kg</strong></div>
      <div class="plates-visual"><span class="plate-bar"></span>${discs}<span class="plate-collar"></span></div>
      <ul class="plates-list">${list}</ul>
      ${r.rest > 0 ? `<p class="plates-note">Mancano ${String(r.rest).replace(".", ",")} kg per lato: con dischi standard (25…1,25) non si arriva esattamente a questo peso.</p>` : ""}
    `;
  },

  // ---------- Modifica della scheda durante l'allenamento ----------
  toggleWorkoutEditMode(force) {
    if (!this.activeWorkout) return;
    this.workoutEditMode = typeof force === "boolean" ? force : !this.workoutEditMode;
    this.renderActiveWorkout();
    if (this.workoutEditMode) {
      const list = document.getElementById("active-exercises-list");
      if (list) list.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  },

  moveActiveExercise(exIdx, dir) {
    if (!this.activeWorkout) return;
    const list = this.activeWorkout.exercises;
    const to = exIdx + dir;
    if (to < 0 || to >= list.length) return;
    const [item] = list.splice(exIdx, 1);
    list.splice(to, 0, item);
    Store.saveActiveWorkout(this.activeWorkout);
    this.renderActiveWorkout();
  },

  removeSetFromActive(exIdx, sIdx) {
    const ex = this.activeWorkout && this.activeWorkout.exercises[exIdx];
    if (!ex || !ex.sets[sIdx]) return;
    if (ex.sets.length === 1) {
      this.removeExerciseFromActive(exIdx);
      return;
    }
    ex.sets.splice(sIdx, 1);
    ex.sets.forEach((s, i) => { s.setNumber = i + 1; });
    Store.saveActiveWorkout(this.activeWorkout);
    this.renderActiveWorkout();
    this.updateActiveHeaderStats();
  },

  renameActiveWorkout() {
    if (!this.activeWorkout) return;
    const res = prompt("Nome della scheda:", this.activeWorkout.routineName || "");
    if (res === null) return;
    const name = res.trim().slice(0, 80);
    if (!name) return;
    this.activeWorkout.routineName = name;
    Store.saveActiveWorkout(this.activeWorkout);
    this.renderActiveWorkout();
  },

  /** Converte gli esercizi dell'allenamento in corso nel formato scheda */
  activeExercisesAsRoutine(existingRoutine = null, keepOldLoads = false) {
    const stamp = Date.now();
    return (this.activeWorkout.exercises || []).map((ex, i) => {
      const old = existingRoutine && (existingRoutine.exercises || []).find(e => e.name === ex.name);
      return {
        id: old ? old.id : `ex_${stamp}_${i}`,
        name: ex.name,
        notes: ex.notes || "",
        restSeconds: ex.restSeconds || 90,
        minRep: ex.minRep,
        maxRep: ex.maxRep,
        sets: (ex.sets || []).map((s, sIdx) => {
          // Se non si vogliono aggiornare i carichi, le serie già presenti mantengono i valori della scheda
          const oldSet = keepOldLoads && old && old.sets ? old.sets[sIdx] : null;
          const out = oldSet
            ? { weight: Number(oldSet.weight) || 0, reps: Number(oldSet.reps) || 0 }
            : { weight: Number(s.weight) || 0, reps: Number(s.reps) || 0 };
          if (s.type) out.type = s.type;
          return out;
        })
      };
    });
  },

  /** true se esercizi, ordine, numero serie, recuperi, note o nome differiscono dalla scheda salvata */
  hasStructuralChanges() {
    if (!this.activeWorkout) return false;
    const routine = this.activeWorkout.routineId ? Store.getRoutineById(this.activeWorkout.routineId) : null;
    if (!routine) return (this.activeWorkout.exercises || []).length > 0;
    if ((routine.name || "") !== (this.activeWorkout.routineName || "")) return true;
    const a = this.activeWorkout.exercises || [];
    const b = routine.exercises || [];
    if (a.length !== b.length) return true;
    return a.some((ex, i) =>
      ex.name !== b[i].name ||
      (ex.sets || []).length !== (b[i].sets || []).length ||
      (ex.restSeconds || 90) !== (b[i].restSeconds || 90) ||
      (ex.minRep || 0) !== (b[i].minRep || 0) || (ex.maxRep || 0) !== (b[i].maxRep || 0) ||
      (ex.notes || "") !== (b[i].notes || "")
    );
  },

  /** Salva la struttura attuale dell'allenamento nella scheda (o in una nuova scheda) */
  saveActiveToRoutine(silent = false, keepOldLoads = false) {
    if (!this.activeWorkout) return null;
    let routine = this.activeWorkout.routineId ? Store.getRoutineById(this.activeWorkout.routineId) : null;
    if (routine) {
      routine.name = this.activeWorkout.routineName || routine.name;
      routine.exercises = this.activeExercisesAsRoutine(routine, keepOldLoads);
      routine.updatedAt = new Date().toISOString();
    } else {
      routine = {
        id: "routine_" + Date.now(),
        name: this.activeWorkout.routineName && this.activeWorkout.routineName !== "Sessione Libera"
          ? this.activeWorkout.routineName
          : `Scheda del ${new Date().toLocaleDateString("it-IT", { day: "numeric", month: "short" })}`,
        description: "Creata durante un allenamento",
        updatedAt: new Date().toISOString(),
        exercises: this.activeExercisesAsRoutine(null)
      };
      this.activeWorkout.routineId = routine.id;
      this.activeWorkout.routineName = routine.name;
      Store.saveActiveWorkout(this.activeWorkout);
    }
    Store.saveRoutine(routine);
    if (typeof ChartsManager !== "undefined") ChartsManager.populateSelectors();
    if (!silent) this.showToast(`Scheda "${routine.name}" aggiornata.`);
    return routine;
  },

  handleSetInputChange(exIdx, sIdx, field, val) {
    if (!this.activeWorkout || !this.activeWorkout.exercises[exIdx]) return;
    const ex = this.activeWorkout.exercises[exIdx];
    const set = ex.sets[sIdx];
    if (set) {
      set[field] = Number(val) || 0;
      Store.saveActiveWorkout(this.activeWorkout);
      this.updateActiveHeaderStats();
      if (set.completed) {
        this.updateSetPRChips(exIdx);
        this.updateExercisePRsRealtime(exIdx, true);
      }
    }
  },

  /**
   * Aggiorna in tempo reale i badge PR 💪 e 🏅 senza rigenerare l'intero DOM dell'esercizio
   */
  updateExercisePRsRealtime(exIdx, silent = false) {
    if (!this.activeWorkout || !this.activeWorkout.exercises[exIdx]) return;
    const ex = this.activeWorkout.exercises[exIdx];
    const slotEl = document.getElementById(`pr-slot-${exIdx}`);
    if (slotEl) {
      const prevBadgesCount = slotEl.querySelectorAll(".pr-badge").length;
      slotEl.innerHTML = this.generatePRBadgesHtml(ex.name, ex.sets, exIdx);
      const newBadgesCount = slotEl.querySelectorAll(".pr-badge").length;
      
      // Se è comparso un nuovo badge PR per la prima volta
      if (newBadgesCount > prevBadgesCount && !silent) {
        if ("vibrate" in navigator) {
          navigator.vibrate([40, 60, 80]);
        }
        this.showToast(`🔥 Nuovo Record Personale su ${ex.name}!`);
      }
    }
  },

  updateActiveExerciseNotes(exIdx, val) {
    if (this.activeWorkout && this.activeWorkout.exercises[exIdx]) {
      this.activeWorkout.exercises[exIdx].notes = val;
      Store.saveActiveWorkout(this.activeWorkout);
    }
  },

  editExerciseRest(exIdx) {
    const ex = this.activeWorkout.exercises[exIdx];
    if (!ex) return;
    const current = ex.restSeconds || 90;
    const res = prompt("Imposta tempo di recupero in secondi:", current);
    if (res !== null) {
      const parsed = Math.max(15, parseInt(res, 10) || 90);
      ex.restSeconds = parsed;
      Store.saveActiveWorkout(this.activeWorkout);
      this.renderActiveWorkout();
    }
  },

  toggleSetCompletion(exIdx, sIdx) {
    if (!this.activeWorkout || !this.activeWorkout.exercises[exIdx]) return;
    const ex = this.activeWorkout.exercises[exIdx];
    const set = ex.sets[sIdx];
    if (!set) return;

    set.completed = !set.completed;
    Store.saveActiveWorkout(this.activeWorkout);

    if ("vibrate" in navigator) {
      navigator.vibrate(20);
    }

    const rowEl = document.getElementById(`row-${exIdx}-${sIdx}`);
    if (rowEl) {
      if (set.completed) {
        rowEl.classList.add("completed");
      } else {
        rowEl.classList.remove("completed");
      }
    }
    this.updateActiveHeaderStats();

    // Badge 💪 / ⭐ accanto alla serie appena spuntata, insieme al timer di recupero
    const isNewRecord = this.updateSetPRChips(exIdx, set.completed ? sIdx : null);
    this.updateExercisePRsRealtime(exIdx, true);

    if (set.completed) {
      const restSec = ex.restSeconds || 90;
      RestTimer.start(restSec, ex.name);
      if (isNewRecord) {
        const f = this.getSetPRFlags(ex)[sIdx] || {};
        const what = f.weight ? `💪 Record di carico: ${f.value} kg` : `⭐ Miglior serie di sempre`;
        this.showToast(`${what}! Recupero: ${restSec}s`);
        if ("vibrate" in navigator) navigator.vibrate([40, 60, 120]);
      } else {
        this.showToast(`Serie completata! Recupero: ${restSec}s`);
      }
    }
  },

  updateActiveHeaderStats() {
    let totalCompleted = 0;
    let totalSets = 0;
    let totalVolume = 0;

    (this.activeWorkout.exercises || []).forEach(ex => {
      (ex.sets || []).forEach(s => {
        totalSets++;
        if (s.completed) {
          totalCompleted++;
          if (s.type !== "warmup") totalVolume += (Number(s.weight) || 0) * (Number(s.reps) || 0);
        }
      });
    });

    const statsEl = document.getElementById("active-summary-stats");
    if (statsEl) {
      statsEl.textContent = `${totalCompleted}/${totalSets} • ${totalVolume.toLocaleString("it-IT")} kg`;
    }
  },

  /** Banner con il suggerimento di doppia progressione per l'esercizio */
  progressionBannerHtml(sug, exIdx, ex) {
    const tone = sug.action === "increase-load" ? "prog-up" : (sug.action === "hold" ? "prog-hold" : "prog-reps");
    const icon = sug.action === "increase-load" ? "▲" : (sug.action === "hold" ? "■" : "+1");
    const applied = !!ex.progressionApplied;
    const canApply = !(sug.action === "hold" && sug.nextWeight === 0);
    return `
      <div class="progression-card ${tone} ${applied ? "is-applied" : ""}">
        <div class="progression-icon" aria-hidden="true">${icon}</div>
        <div class="progression-text">
          <div class="progression-label">${this.escapeHtml(sug.label)}</div>
          <div class="progression-detail">${this.escapeHtml(sug.detail)} Sforzo assunto: ${this.escapeHtml(Progression.CONFIG.assumedEffort)}.</div>
        </div>
        ${canApply ? (applied
          ? `<span class="progression-applied">✓ Applicato</span>`
          : `<button type="button" class="btn btn-primary btn-sm" onclick="App.applyOverloadSuggestion(${exIdx})">Applica</button>`) : ""}
      </div>`;
  },

  /** Applica il suggerimento: carico e ripetizioni obiettivo sulle serie di lavoro (non riscaldamento) */
  applyOverloadSuggestion(exIdx) {
    if (!this.activeWorkout || !this.activeWorkout.exercises[exIdx]) return;
    const ex = this.activeWorkout.exercises[exIdx];
    const range = Progression.normalizeRange(ex.minRep, ex.maxRep);
    const sug = Store.getProgressiveOverloadSuggestion(ex.name, range);
    if (!sug || !ex.sets) return;

    let i = 0;
    ex.sets.forEach(s => {
      if (s.completed || s.type === "warmup" || s.type === "drop") return;
      if (sug.nextWeight > 0) s.weight = sug.nextWeight;
      const t = sug.targetReps[Math.min(i, sug.targetReps.length - 1)];
      if (t) s.reps = t;
      i++;
    });
    ex.progressionApplied = true;
    Store.saveActiveWorkout(this.activeWorkout);
    this.renderActiveWorkout();
    this.updateActiveHeaderStats();
    this.showToast(sug.action === "increase-load"
      ? `Carico aggiornato a ${sug.nextWeight} kg: obiettivo ${sug.targetReps[0]} rep.`
      : `Obiettivo ripetizioni aggiornato: ${sug.targetReps.join("/")}.`);
  },

  editActiveRepRange(exIdx) {
    const ex = this.activeWorkout && this.activeWorkout.exercises[exIdx];
    if (!ex) return;
    const cur = Progression.normalizeRange(ex.minRep, ex.maxRep);
    const res = prompt(`Rep range per "${ex.name}" (es. 6-10):`, `${cur.min}-${cur.max}`);
    if (res === null) return;
    const r = Progression.parseRange(res);
    if (!r) {
      this.showToast("Scrivi il range come 6-10.");
      return;
    }
    ex.minRep = r.min;
    ex.maxRep = r.max;
    ex.progressionApplied = false;
    Store.saveActiveWorkout(this.activeWorkout);
    this.renderActiveWorkout();
    this.showToast(`Range ${r.min}–${r.max} impostato. Salvalo nella scheda a fine allenamento.`);
  },

  addSetToActiveExercise(exIdx) {
    if (!this.activeWorkout || !this.activeWorkout.exercises[exIdx]) return;
    const sets = this.activeWorkout.exercises[exIdx].sets;
    const last = sets[sets.length - 1] || { weight: 50, reps: 10 };
    sets.push({
      setNumber: sets.length + 1,
      weight: last.weight,
      reps: last.reps,
      completed: false
    });
    Store.saveActiveWorkout(this.activeWorkout);
    this.renderActiveWorkout();
  },

  removeExerciseFromActive(exIdx) {
    if (!this.activeWorkout) return;
    const ex = this.activeWorkout.exercises[exIdx];
    if (confirm(`Rimuovere "${ex.name}" da questo allenamento?`)) {
      this.activeWorkout.exercises.splice(exIdx, 1);
      Store.saveActiveWorkout(this.activeWorkout);
      this.renderActiveWorkout();
    }
  },

  cancelActiveWorkout() {
    if (!this.activeWorkout) return;
    if (confirm("Sei sicuro di voler annullare e cancellare questo allenamento in corso?")) {
      if (this.workoutTimerInterval) clearInterval(this.workoutTimerInterval);
      RestTimer.stop();
      Store.clearActiveWorkout();
      this.activeWorkout = null;
      this.updateActiveNavBadge();
      this.renderActiveWorkout();
      this.showToast("Allenamento annullato.");
    }
  },

  finishActiveWorkout() {
    if (!this.activeWorkout) return;

    let completedSetsCount = 0;
    let totalVolume = 0;
    const exercisesData = [];

    (this.activeWorkout.exercises || []).forEach(ex => {
      const completedSets = (ex.sets || []).filter(s => s.completed);
      if (completedSets.length > 0) {
        completedSetsCount += completedSets.length;
        completedSets.filter(s => s.type !== "warmup").forEach(s => {
          totalVolume += (Number(s.weight) || 0) * (Number(s.reps) || 0);
        });
      }
      exercisesData.push({
        name: ex.name,
        notes: ex.notes || "",
        minRep: ex.minRep,
        maxRep: ex.maxRep,
        sets: (ex.sets || []).map(s => {
          const out = {
            setNumber: s.setNumber,
            weight: Number(s.weight) || 0,
            reps: Number(s.reps) || 0,
            completed: !!s.completed
          };
          if (s.type) out.type = s.type;
          return out;
        })
      });
    });

    if (completedSetsCount === 0) {
      if (!confirm("Non hai completato nessuna serie con la spunta. Vuoi terminare comunque?")) {
        return;
      }
    }

    const durationMin = Math.max(1, Math.round((Date.now() - this.activeWorkout.startTime) / 60000));

    // Raccoglie tutti i record personali battuti
    const newPRs = [];
    exercisesData.forEach(ex => {
      const prs = Store.checkExercisePRs(ex.name, ex.sets.filter(s => Store.isWorkingSet(s)));
      if (prs.isMaxWeightPR) {
        newPRs.push(`💪 ${ex.name}: Nuovo record di carico ${prs.currentMaxWeight} kg (prec: ${prs.prevMaxWeight} kg)!`);
      }
      if (prs.isMaxVolumePR) {
        newPRs.push(`⭐ ${ex.name}: Nuovo record serie ${prs.currentMaxVolume} kg (prec: ${prs.prevMaxVolume} kg)!`);
      }
    });

    const finishedSession = {
      id: this.activeWorkout.id,
      routineId: this.activeWorkout.routineId,
      routineName: this.activeWorkout.routineName || "Allenamento",
      date: new Date().toISOString(),
      durationMinutes: durationMin,
      totalVolumeKg: totalVolume,
      exercises: exercisesData
    };

    this.finishSummaryData = finishedSession;

    const nameEl = document.getElementById("summary-workout-name");
    const durEl = document.getElementById("summary-duration");
    const volEl = document.getElementById("summary-volume");
    const setsEl = document.getElementById("summary-sets");
    const prsEl = document.getElementById("summary-prs-container");

    if (nameEl) nameEl.textContent = finishedSession.routineName;
    if (durEl) durEl.textContent = `${durationMin} min`;
    if (volEl) volEl.textContent = `${totalVolume.toLocaleString("it-IT")} kg`;
    if (setsEl) setsEl.textContent = completedSetsCount;

    if (prsEl) {
      if (newPRs.length > 0) {
        prsEl.innerHTML = newPRs.map(pr => `
          <div class="badge-progression" style="display: block; margin-bottom: 6px; padding: 8px 12px; font-size: 0.85rem; text-align: left;">
            ${this.escapeHtml(pr)}
          </div>
        `).join("");
      } else {
        prsEl.innerHTML = "";
      }
    }

    // Opzione per salvare nella scheda le modifiche fatte durante l'allenamento
    const structWrap = document.getElementById("summary-structure-wrap");
    const structChk = document.getElementById("chk-update-routine-structure");
    const structLbl = document.getElementById("summary-structure-label");
    const changed = this.hasStructuralChanges();
    if (structWrap && structChk) {
      const hasRoutine = !!(this.activeWorkout.routineId && Store.getRoutineById(this.activeWorkout.routineId));
      structWrap.style.display = changed ? "flex" : "none";
      structChk.checked = changed && hasRoutine;
      if (structLbl) {
        structLbl.textContent = hasRoutine
          ? `Salva nella scheda "${this.activeWorkout.routineName}" le modifiche di oggi (esercizi, ordine, serie, recuperi)`
          : `Salva questo allenamento come nuova scheda`;
      }
    }

    const modal = document.getElementById("modal-workout-summary");
    if (modal) modal.classList.add("open");
  },

  confirmSaveAndCloseSummary() {
    if (!this.finishSummaryData) return;

    const chkUpdate = document.getElementById("chk-update-routine-loads");
    const shouldUpdate = chkUpdate ? chkUpdate.checked : true;
    const structChk = document.getElementById("chk-update-routine-structure");
    const structWrap = document.getElementById("summary-structure-wrap");
    const saveStructure = !!(structChk && structChk.checked && structWrap && structWrap.style.display !== "none");

    if (saveStructure && this.activeWorkout) {
      // La struttura salvata include già i carichi di oggi (se richiesti): niente doppio aggiornamento
      const routine = this.saveActiveToRoutine(true, !shouldUpdate);
      if (routine) {
        this.finishSummaryData.routineId = routine.id;
        this.finishSummaryData.routineName = routine.name;
      }
    }

    Store.saveWorkoutSession(this.finishSummaryData, shouldUpdate && !saveStructure);
    this.workoutEditMode = false;

    if (this.workoutTimerInterval) clearInterval(this.workoutTimerInterval);
    RestTimer.stop();
    Store.clearActiveWorkout();
    this.activeWorkout = null;
    this.finishSummaryData = null;

    this.closeModal("modal-workout-summary");
    this.updateActiveNavBadge();

    ChartsManager.populateSelectors();
    ChartsManager.renderCurrentCharts();
    this.renderHistoryList();
    this.switchView("view-stats");

    this.showToast("Ottimo lavoro! Allenamento registrato con successo.");
  },

  // ================= 4. SELETTORE ESERCIZI (LIBRERIA 115+ E PANATTA) =================
  getExerciseMeta(name = "") {
    return Anatomy.findExerciseMeta(name);
  },

  /** Badge marca (Panatta rosso, altre marche con colore dedicato) */
  brandBadgeHtml(brand) {
    if (!brand) return "";
    const slug = String(brand).toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const cls = brand === "Panatta" ? "brand-badge-panatta" : `brand-badge brand-${slug}`;
    return `<span class="${cls}">${this.escapeHtml(brand)}</span>`;
  },

  /** Genera i chip filtro marca in base al catalogo (Panatta + altre marche) */
  renderBrandFilterChips() {
    const container = document.getElementById("picker-equipment-filter");
    if (!container || typeof getCatalogBrands !== "function") return;
    container.querySelectorAll(".filter-chip[data-brand]").forEach(c => c.remove());
    getCatalogBrands().forEach(brand => {
      const slug = brand.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = brand === "Panatta" ? "filter-chip filter-chip-panatta" : `filter-chip filter-chip-brand brand-chip-${slug}`;
      btn.dataset.brand = brand;
      btn.textContent = brand;
      container.appendChild(btn);
    });
  },

  bindExercisePickerFilters() {
    const filterContainer = document.getElementById("picker-muscle-filter");
    if (filterContainer) {
      filterContainer.querySelectorAll(".filter-chip").forEach(chip => {
        chip.addEventListener("click", () => {
          filterContainer.querySelectorAll(".filter-chip").forEach(c => c.classList.remove("active"));
          chip.classList.add("active");
          this.pickerMuscleFilter = chip.getAttribute("data-group") || "Tutti";
          const searchInput = document.getElementById("search-exercise-input");
          this.renderPickerExercises(searchInput ? searchInput.value : "");
        });
      });
    }

    this.renderBrandFilterChips();
    this.bindEquipmentFilterChips();
  },

  bindEquipmentFilterChips() {
    const container = document.getElementById("picker-equipment-filter");
    if (!container) return;

    const eqChips = container.querySelectorAll(".filter-chip[data-equipment]");
    const brandChips = container.querySelectorAll(".filter-chip[data-brand]");

    eqChips.forEach(chip => {
      chip.addEventListener("click", () => {
        const selectedEq = chip.dataset.equipment || "Tutti";
        // Se "Tutti" è già selezionato ma il filtro brand è attivo, azzera anche il filtro brand
        if (selectedEq === "Tutti" && this.pickerEquipmentFilter === "Tutti" && this.pickerBrandFilter !== "Tutti") {
          this.pickerBrandFilter = "Tutti";
          brandChips.forEach(b => b.classList.remove("active"));
        }
        eqChips.forEach(c => c.classList.remove("active"));
        chip.classList.add("active");
        this.pickerEquipmentFilter = selectedEq;

        const searchInput = document.getElementById("search-exercise-input");
        this.renderPickerExercises(searchInput ? searchInput.value : "");
      });
    });

    brandChips.forEach(chip => {
      chip.addEventListener("click", () => {
        const brand = chip.dataset.brand || "Tutti";
        if (this.pickerBrandFilter === brand) {
          this.pickerBrandFilter = "Tutti";
          chip.classList.remove("active");
        } else {
          this.pickerBrandFilter = brand;
          brandChips.forEach(b => b.classList.remove("active"));
          chip.classList.add("active");
        }

        const searchInput = document.getElementById("search-exercise-input");
        this.renderPickerExercises(searchInput ? searchInput.value : "");
      });
    });
  },

  openExercisePicker(context = "editor") {
    this.activeExercisePickerContext = context;
    const modal = document.getElementById("modal-exercise-picker");
    const searchInput = document.getElementById("search-exercise-input");
    const customInput = document.getElementById("custom-exercise-name");

    if (searchInput) searchInput.value = "";
    if (customInput) customInput.value = "";

    this.pickerMuscleFilter = "Tutti";
    const filterContainer = document.getElementById("picker-muscle-filter");
    if (filterContainer) {
      filterContainer.querySelectorAll(".filter-chip").forEach(c => {
        if (c.getAttribute("data-group") === "Tutti") c.classList.add("active");
        else c.classList.remove("active");
      });
    }

    this.pickerEquipmentFilter = "Tutti";
    this.pickerBrandFilter = "Tutti";
    const eqContainer = document.getElementById("picker-equipment-filter");
    if (eqContainer) {
      eqContainer.querySelectorAll(".filter-chip").forEach(c => {
        if (c.dataset.equipment === "Tutti") c.classList.add("active");
        else c.classList.remove("active");
      });
      eqContainer.scrollLeft = 0;
    }

    this.renderPickerExercises("");
    modal.classList.add("open");

    if (searchInput) {
      searchInput.oninput = (e) => this.renderPickerExercises(e.target.value);
    }
  },

  renderPickerExercises(query = "") {
    const listEl = document.getElementById("picker-exercises-list");
    const subtitleEl = document.getElementById("picker-subtitle");
    if (!listEl) return;

    const q = query.trim().toLowerCase();
    const groupFilter = this.pickerMuscleFilter;
    const equipmentFilter = this.pickerEquipmentFilter;
    const brandFilter = this.pickerBrandFilter;

    const filtered = DEFAULT_EXERCISES.filter(ex => {
      // Filtro per gruppo muscolare
      if (groupFilter !== "Tutti" && ex.muscleGroup !== groupFilter) {
        return false;
      }
      // Filtro per tipo di attrezzatura
      if (equipmentFilter !== "Tutti" && ex.equipmentType !== equipmentFilter) {
        return false;
      }
      // Filtro per brand (es. Panatta)
      if (brandFilter !== "Tutti" && ex.brand !== brandFilter) {
        return false;
      }
      // Filtro per ricerca testuale bilingue e metadati macchinario
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        (ex.nameIt && ex.nameIt.toLowerCase().includes(q)) ||
        (ex.nameEn && ex.nameEn.toLowerCase().includes(q)) ||
        (ex.category && ex.category.toLowerCase().includes(q)) ||
        (ex.muscleGroup && ex.muscleGroup.toLowerCase().includes(q)) ||
        (ex.brand && ex.brand.toLowerCase().includes(q)) ||
        (ex.line && ex.line.toLowerCase().includes(q)) ||
        (Array.isArray(ex.aliases) && ex.aliases.some(a => a.toLowerCase().includes(q)))
      );
    });

    if (subtitleEl) {
      const activeFilters = [];
      if (groupFilter !== "Tutti") activeFilters.push(groupFilter);
      if (equipmentFilter === "plate-loaded") activeFilters.push("Carico libero");
      else if (equipmentFilter === "selectorized") activeFilters.push("Pacco pesi");
      if (brandFilter !== "Tutti") activeFilters.push(brandFilter);
      subtitleEl.textContent = `${filtered.length} esercizi trovati${activeFilters.length ? " (" + activeFilters.join(" • ") + ")" : ""}`;
    }

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div style="padding: 24px 16px; color: var(--text-muted); text-align: center;">
          <p style="margin-bottom: 8px;">Nessun esercizio trovato${query ? ' per "' + this.escapeHtml(query) + '"' : ''}.</p>
          <p style="font-size: 0.8rem;">Prova a cambiare i filtri o crealo subito usando il campo personalizzato sopra!</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered.map(ex => {
      const mGroup = ex.muscleGroup || detectMuscleGroup(ex.name);
      const eqLabel = ex.equipmentType === "plate-loaded"
        ? "Carico libero"
        : (ex.equipmentType === "selectorized" ? "Pacco pesi" : "");

      let thumbHtml = "";
      if (ex.image) {
        thumbHtml = `<img src="${this.escapeHtml(ex.image)}" alt="${this.escapeHtml(ex.nameIt || ex.name)}" class="machine-thumb" loading="lazy" onerror="fallbackIcon(this, '${this.escapeHtml(ex.iconType || "press")}', '${this.escapeHtml(ex.equipmentType || "")}')">`;
      } else {
        thumbHtml = Anatomy.getExerciseIcon(ex.name, 40, mGroup);
      }

      const brandBadgeHtml = this.brandBadgeHtml(ex.brand);
      const aliasText = Array.isArray(ex.aliases) && ex.aliases.length ? `aka ${ex.aliases.join(", ")}` : "";
      const machineMetaParts = [ex.line, eqLabel, aliasText].filter(Boolean).join(" • ");

      return `
        <div class="card" style="display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; margin-bottom: 8px; cursor: pointer;" onclick="App.selectExerciseFromPicker('${this.escapeHtml(ex.name)}', ${ex.defaultRest})">
          <div style="display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1;">
            <button type="button" class="anatomy-thumb-btn" onclick="event.stopPropagation(); Anatomy.openModal('${this.escapeHtml(ex.name)}', '${mGroup}')" title="Visualizza anatomia">
              ${thumbHtml}
            </button>
            <div style="min-width: 0; flex: 1;">
              <div style="display: flex; align-items: center; gap: 6px; min-width: 0;">
                <span style="font-weight: 700; font-size: 0.92rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                  ${this.escapeHtml(ex.nameIt || ex.name)}
                </span>
                ${brandBadgeHtml}
              </div>
              <div class="picker-item-sub">
                ${ex.nameEn ? `<span style="color: var(--text-secondary);">${this.escapeHtml(ex.nameEn)}</span> • ` : ''}
                ${machineMetaParts ? `<span style="color: var(--text-secondary);">${this.escapeHtml(machineMetaParts)}</span> • ` : ''}
                <span style="color: var(--accent-blue); font-weight: 600;">${mGroup}</span> • ${ex.defaultRest}s
              </div>
            </div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" style="margin-left: 8px; flex-shrink: 0;">+ Scegli</button>
        </div>
      `;
    }).join("");
  },

  selectExerciseFromPicker(name, defaultRest = 90) {
    if (this.activeExercisePickerContext === "editor") {
      this.currentEditorExercises = this.currentEditorExercises || [];
      this.currentEditorExercises.push({
        id: "ex_" + Date.now(),
        name,
        notes: "",
        restSeconds: defaultRest,
        sets: [
          { weight: 50, reps: 8 },
          { weight: 50, reps: 8 },
          { weight: 50, reps: 8 }
        ]
      });
      this.renderEditorExercises();
    } else if (this.activeExercisePickerContext === "active_workout") {
      if (this.activeWorkout) {
        this.activeWorkout.exercises.push({
          name,
          notes: "",
          restSeconds: defaultRest,
          sets: [
            { setNumber: 1, weight: 50, reps: 8, completed: false },
            { setNumber: 2, weight: 50, reps: 8, completed: false },
            { setNumber: 3, weight: 50, reps: 8, completed: false }
          ]
        });
        Store.saveActiveWorkout(this.activeWorkout);
        this.renderActiveWorkout();
      }
    }

    this.closeModal("modal-exercise-picker");
    this.showToast(`Aggiunto: ${name}`);
  },

  addCustomExercise() {
    const input = document.getElementById("custom-exercise-name");
    const name = input ? input.value.trim() : "";
    if (!name) {
      this.showToast("Inserisci il nome del nuovo esercizio.");
      return;
    }
    const detected = detectMuscleGroup(name);
    this.selectExerciseFromPicker(name, 90);
    this.showToast(`Esercizio personalizzato aggiunto! Gruppo muscolare associato: ${detected}`);
  },

  // ================= 5. STORICO SESSIONI =================
  renderHistoryList() {
    const container = document.getElementById("history-cards-container");
    if (!container) return;

    const history = Store.getHistory();
    if (history.length === 0) {
      container.innerHTML = `
        <div class="card text-center" style="padding: 30px 16px;">
          <p style="color: var(--text-secondary);">Nessun allenamento completato ancora.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = history.map(item => {
      const d = new Date(item.date);
      const formattedDate = d.toLocaleDateString("it-IT", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
      });

      const exercisesSummary = (item.exercises || []).map(ex => {
        const completedSets = (ex.sets || []).filter(s => s.completed);
        const setStrings = completedSets.map(s => `${s.weight}kg × ${s.reps}`).join(", ");
        const mGroup = detectMuscleGroup(ex.name);
        
        // Calcola se questo esercizio ha avuto un PR in questa sessione
        const prs = Store.checkExercisePRs(ex.name, (ex.sets || []).filter(s => Store.isWorkingSet(s)), item.id);
        const prBadges = [];
        if (prs.isMaxWeightPR) prBadges.push(`<span class="pr-badge pr-badge-weight" style="font-size: 0.65rem; padding: 1px 6px;">💪 PR ${prs.currentMaxWeight}kg</span>`);
        if (prs.isMaxVolumePR) prBadges.push(`<span class="pr-badge pr-badge-volume" style="font-size: 0.65rem; padding: 1px 6px;">⭐ Record ${prs.currentMaxVolume}kg</span>`);

        return `
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; font-size: 0.82rem; border-bottom: 1px solid rgba(255,255,255,0.04); padding-bottom: 6px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <button type="button" class="anatomy-thumb-btn" onclick="Anatomy.openModal('${this.escapeHtml(ex.name)}', '${mGroup}')" title="Visualizza anatomia">
                ${Anatomy.getExerciseIcon(ex.name, 30, mGroup)}
              </button>
              <div>
                <strong>${this.escapeHtml(ex.name)}</strong>
                <div style="color: var(--text-secondary); font-family: var(--font-mono); font-size: 0.76rem;">${setStrings || 'Nessuna serie completata'}</div>
              </div>
            </div>
            <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 3px;">
              ${prBadges.join("")}
            </div>
          </div>
        `;
      }).join("");

      return `
        <div class="history-item-card">
          <div class="history-item-header">
            <div>
              <h3 class="history-item-title">${this.escapeHtml(item.routineName || "Allenamento")}</h3>
              <div class="history-item-date">${formattedDate}</div>
            </div>
            <div style="display: flex;">
              <button class="icon-btn" onclick="Friends.openShareSheet('workout', '${item.id}')" title="Condividi allenamento" aria-label="Condividi allenamento">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
              </button>
              <button class="icon-btn" style="color: var(--accent-red);" onclick="App.deleteHistoryItem('${item.id}')" title="Elimina dallo storico">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
              </button>
            </div>
          </div>
          <div class="history-metrics-row">
            <div>Volume: <span>${(item.totalVolumeKg || 0).toLocaleString("it-IT")} kg</span></div>
            <div>Durata: <span>${item.durationMinutes || 0} min</span></div>
            <div>Esercizi: <span>${(item.exercises || []).length}</span></div>
          </div>
          <div style="background-color: var(--bg-surface); padding: 10px; border-radius: var(--radius-sm); border: 1px solid var(--border-subtle);">
            ${exercisesSummary}
          </div>
        </div>
      `;
    }).join("");
  },

  deleteHistoryItem(id) {
    if (confirm("Eliminare questa sessione dallo storico?")) {
      const history = Store.getHistory().filter(h => h.id !== id);
      Store.setHistory(history);
      this.renderHistoryList();
      ChartsManager.populateSelectors();
      ChartsManager.renderCurrentCharts();
      this.showToast("Sessione eliminata.");
    }
  },

  // ================= 6. MODALI, IMPOSTAZIONI & BACKUP =================
  bindModals() {
    document.querySelectorAll(".close-modal-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const modal = btn.closest(".modal-overlay");
        if (modal) modal.classList.remove("open");
      });
    });

    document.querySelectorAll(".modal-overlay").forEach(overlay => {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) {
          overlay.classList.remove("open");
        }
      });
    });

    const btnCreateRoutine = document.getElementById("btn-create-routine");
    if (btnCreateRoutine) {
      btnCreateRoutine.addEventListener("click", () => this.openRoutineEditor());
    }

    const btnSaveRoutine = document.getElementById("btn-save-routine");
    if (btnSaveRoutine) {
      btnSaveRoutine.addEventListener("click", () => this.saveRoutineFromEditor());
    }

    const btnEditorAddEx = document.getElementById("btn-editor-add-exercise");
    if (btnEditorAddEx) {
      btnEditorAddEx.addEventListener("click", () => this.openExercisePicker("editor"));
    }

    const btnActiveAddEx = document.getElementById("btn-add-exercise-to-active");
    if (btnActiveAddEx) {
      btnActiveAddEx.addEventListener("click", () => this.openExercisePicker("active_workout"));
    }

    const btnAddCustom = document.getElementById("btn-add-custom-exercise");
    if (btnAddCustom) {
      btnAddCustom.addEventListener("click", () => this.addCustomExercise());
    }

    const btnFinish = document.getElementById("btn-finish-workout");
    if (btnFinish) {
      btnFinish.addEventListener("click", () => this.finishActiveWorkout());
    }

    const btnEdit = document.getElementById("btn-toggle-workout-edit");
    if (btnEdit) btnEdit.addEventListener("click", () => this.toggleWorkoutEditMode());
    const titleEl = document.getElementById("active-routine-name");
    if (titleEl) titleEl.addEventListener("click", () => { if (this.workoutEditMode) this.renameActiveWorkout(); });

    const btnCancel = document.getElementById("btn-cancel-workout");
    if (btnCancel) {
      btnCancel.addEventListener("click", () => this.cancelActiveWorkout());
    }

    const btnConfirmSummary = document.getElementById("btn-confirm-save-summary");
    if (btnConfirmSummary) {
      btnConfirmSummary.addEventListener("click", () => this.confirmSaveAndCloseSummary());
    }
  },

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove("open");
  },

  bindSettings() {
    const btnOpenSettings = document.getElementById("btn-open-settings");
    if (btnOpenSettings) {
      btnOpenSettings.addEventListener("click", () => {
        const settings = Store.getSettings();
        const chkSound = document.getElementById("setting-sound");
        const chkVibe = document.getElementById("setting-vibe");
        const chkFlash = document.getElementById("setting-flash");
        const chkNotify = document.getElementById("setting-notify");
        if (chkSound) chkSound.checked = !!settings.soundEnabled;
        if (chkVibe) chkVibe.checked = !!settings.vibrationEnabled;
        if (chkFlash) chkFlash.checked = settings.flashEnabled !== false;
        if (chkNotify) chkNotify.checked = !!settings.notifyEnabled && ("Notification" in window) && Notification.permission === "granted";
        const note = document.getElementById("haptic-support-note");
        if (note) note.textContent = RestTimer.getHapticSupportNote();
        this.renderProgressionSettings();
        document.getElementById("modal-settings").classList.add("open");
      });
    }

    const chkSound = document.getElementById("setting-sound");
    if (chkSound) {
      chkSound.addEventListener("change", () => {
        const s = Store.getSettings();
        s.soundEnabled = chkSound.checked;
        Store.setSettings(s);
      });
    }

    const chkVibe = document.getElementById("setting-vibe");
    if (chkVibe) {
      chkVibe.addEventListener("change", () => {
        const s = Store.getSettings();
        s.vibrationEnabled = chkVibe.checked;
        Store.setSettings(s);
      });
    }

    const chkFlash = document.getElementById("setting-flash");
    if (chkFlash) {
      chkFlash.addEventListener("change", () => {
        const s = Store.getSettings();
        s.flashEnabled = chkFlash.checked;
        Store.setSettings(s);
      });
    }

    const chkNotify = document.getElementById("setting-notify");
    if (chkNotify) {
      chkNotify.addEventListener("change", async () => {
        const s = Store.getSettings();
        if (chkNotify.checked) {
          const granted = await RestTimer.requestNotificationPermission();
          if (!granted) {
            chkNotify.checked = false;
            this.showToast("Notifiche non disponibili: su iPhone serve l'app installata nella Home (iOS 16.4+).");
          }
          s.notifyEnabled = granted;
        } else {
          s.notifyEnabled = false;
        }
        Store.setSettings(s);
      });
    }

    const btnTestAlert = document.getElementById("btn-test-rest-alert");
    if (btnTestAlert) {
      btnTestAlert.addEventListener("click", () => RestTimer.testAlert());
    }

    const btnExport = document.getElementById("btn-export-backup");
    if (btnExport) {
      btnExport.addEventListener("click", () => {
        const jsonStr = Store.exportBackup();
        const blob = new Blob([jsonStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        const dateStr = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `hevy_backup_${dateStr}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        this.showToast("Backup JSON scaricato con successo!");
      });
    }

    const inputImport = document.getElementById("input-import-backup");
    if (inputImport) {
      inputImport.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
          const res = Store.importBackup(event.target.result);
          if (res.success) {
            this.renderRoutines();
            ChartsManager.populateSelectors();
            ChartsManager.renderCurrentCharts();
            this.renderHistoryList();
            this.closeModal("modal-settings");
            this.showToast(`Import completato: ${res.countRoutines} schede, ${res.countHistory} sessioni!`);
          } else {
            alert("Errore nell'importazione: " + res.error);
          }
        };
        reader.readAsText(file);
      });
    }

    const btnReset = document.getElementById("btn-reset-sample-data");
    if (btnReset) {
      btnReset.addEventListener("click", () => {
        if (confirm("Vuoi sovrascrivere i dati correnti con i dati di esempio iniziali (Full Body A + 4 settimane di storico)?")) {
          Store.resetToDefaults();
          this.renderRoutines();
          ChartsManager.populateSelectors();
          ChartsManager.renderCurrentCharts();
          this.renderHistoryList();
          this.closeModal("modal-settings");
          this.showToast("Dati di esempio ripristinati!");
        }
      });
    }
  },

  showToast(message) {
    const toast = document.getElementById("app-toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      toast.classList.remove("show");
    }, 2800);
  },

  escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
};

// Esposto su window: timer.js e friends.js usano window.App (le "const" globali non lo sono)
window.App = App;

document.addEventListener("DOMContentLoaded", () => {
  App.init();
});

/**
 * Fallback automatico quando la miniatura immagine di un macchinario Panatta non è disponibile
 */
function fallbackIcon(imgElem, iconType, equipmentType) {
  if (!imgElem || !imgElem.parentElement) return;
  const parent = imgElem.parentElement;
  imgElem.onerror = null;
  imgElem.remove();
  if (typeof Anatomy !== "undefined" && typeof Anatomy.getMachineIcon === "function") {
    parent.insertAdjacentHTML("afterbegin", Anatomy.getMachineIcon(iconType || "press", 40, 40, equipmentType || ""));
  }
}
