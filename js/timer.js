/**
 * Rest Timer - Timer di recupero non bloccante con Web Audio API, vibrazione,
 * feedback aptico iOS (best-effort), lampeggio visivo e notifica in background.
 */

const REST_TIMER_KEY = "hevy_rest_timer_v1";

const RestTimer = {
  endTime: null,
  totalDuration: 90,
  intervalId: null,
  isRunning: false,
  isPaused: false,
  remainingWhenPaused: 0,
  currentExerciseName: "",
  audioCtx: null,
  preWarned: false,
  doneTimeout: null,

  // Pattern ben percepibile: 3 impulsi lunghi (ms vibrazione / pausa)
  VIBRATION_PATTERN: [400, 150, 400, 150, 700],

  init() {
    this.renderBar();
    this.restoreState();

    // Quando l'app torna in primo piano (iOS sospende i timer in background)
    // ricalcola subito il tempo e, se scaduto, avvisa.
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && this.isRunning) this.tick();
    });
    window.addEventListener("pageshow", () => {
      if (this.isRunning) this.tick();
    });

    // Sblocca l'audio al primo tocco (richiesto da Safari iOS)
    const unlock = () => {
      this.getAudioContext();
      document.removeEventListener("touchend", unlock);
      document.removeEventListener("click", unlock);
    };
    document.addEventListener("touchend", unlock, { passive: true });
    document.addEventListener("click", unlock);
  },

  // ---------- Persistenza (sopravvive a reload / chiusura della PWA) ----------
  persistState() {
    try {
      if (this.isRunning) {
        localStorage.setItem(REST_TIMER_KEY, JSON.stringify({
          endTime: this.endTime,
          totalDuration: this.totalDuration,
          name: this.currentExerciseName,
          isPaused: this.isPaused,
          remainingWhenPaused: this.remainingWhenPaused
        }));
      } else {
        localStorage.removeItem(REST_TIMER_KEY);
      }
    } catch (e) { /* storage pieno o non disponibile */ }
  },

  restoreState() {
    try {
      const raw = localStorage.getItem(REST_TIMER_KEY);
      if (!raw) return;
      const st = JSON.parse(raw);
      if (!st || !st.endTime) return;
      // Recupero scaduto da più di 2 minuti: non ha più senso riproporlo
      if (!st.isPaused && Date.now() - st.endTime > 120000) {
        localStorage.removeItem(REST_TIMER_KEY);
        return;
      }
      this.totalDuration = st.totalDuration || 90;
      this.currentExerciseName = st.name || "Recupero";
      this.endTime = st.endTime;
      this.isPaused = !!st.isPaused;
      this.remainingWhenPaused = st.remainingWhenPaused || 0;
      this.isRunning = true;
      this.preWarned = true;
      this.intervalId = setInterval(() => this.tick(), 250);
      this.showBar();
      this.tick();
    } catch (e) {
      localStorage.removeItem(REST_TIMER_KEY);
    }
  },

  // ---------- Audio ----------
  getAudioContext() {
    if (!this.audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.audioCtx = new AudioContext();
      }
    }
    if (this.audioCtx && this.audioCtx.state === "suspended") {
      this.audioCtx.resume();
    }
    return this.audioCtx;
  },

  playBeep() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      // Sequenza a 3 toni tipo campana da palestra (C5 -> E5 -> G5), ripetuta due volte
      const notes = [
        { freq: 523.25, start: 0, dur: 0.15 },
        { freq: 659.25, start: 0.18, dur: 0.15 },
        { freq: 783.99, start: 0.36, dur: 0.35 },
        { freq: 523.25, start: 0.9, dur: 0.15 },
        { freq: 659.25, start: 1.08, dur: 0.15 },
        { freq: 783.99, start: 1.26, dur: 0.4 }
      ];

      notes.forEach(n => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(n.freq, now + n.start);

        gain.gain.setValueAtTime(0, now + n.start);
        gain.gain.linearRampToValueAtTime(0.3, now + n.start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur);
      });
    } catch (e) {
      console.warn("Audio non disponibile:", e);
    }
  },

  playTick() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } catch (e) { /* ignore */ }
  },

  // ---------- Vibrazione & aptica ----------
  canVibrate() {
    return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
  },

  isIOS() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  },

  /**
   * iOS Safari non implementa navigator.vibrate. Da iOS 18 il controllo
   * <input type="checkbox" switch> produce un "tap" aptico quando cambia stato:
   * lo usiamo come fallback best-effort (può non funzionare fuori da un tocco utente).
   */
  iosHapticPulse(times = 3, gap = 220) {
    try {
      let label = document.getElementById("ios-haptic-label");
      if (!label) {
        const input = document.createElement("input");
        input.type = "checkbox";
        input.setAttribute("switch", "");
        input.id = "ios-haptic-switch";
        input.setAttribute("aria-hidden", "true");
        input.tabIndex = -1;
        input.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;";
        label = document.createElement("label");
        label.id = "ios-haptic-label";
        label.htmlFor = input.id;
        label.setAttribute("aria-hidden", "true");
        label.style.cssText = input.style.cssText;
        document.body.appendChild(input);
        document.body.appendChild(label);
      }
      for (let i = 0; i < times; i++) {
        setTimeout(() => label.click(), i * gap);
      }
    } catch (e) { /* ignore */ }
  },

  triggerVibration(pattern = this.VIBRATION_PATTERN) {
    if (this.canVibrate()) {
      try {
        navigator.vibrate(pattern);
        return;
      } catch (e) { /* fallback sotto */ }
    }
    if (this.isIOS()) {
      this.iosHapticPulse(Array.isArray(pattern) ? Math.ceil(pattern.length / 2) : 1);
    }
  },

  getHapticSupportNote() {
    if (this.canVibrate()) {
      return "Vibrazione supportata su questo dispositivo.";
    }
    if (this.isIOS()) {
      return "iPhone: Safari non permette la vibrazione alle web app. Usiamo il feedback aptico di sistema (iOS 18+, best-effort), il suono e il lampeggio dello schermo. Con il telefono in silenzioso il suono non si sente.";
    }
    return "Questo browser non supporta la vibrazione: restano suono e avviso visivo.";
  },

  // ---------- Notifica (app in background) ----------
  async requestNotificationPermission() {
    if (!("Notification" in window)) return false;
    if (Notification.permission === "granted") return true;
    if (Notification.permission === "denied") return false;
    try {
      const res = await Notification.requestPermission();
      return res === "granted";
    } catch (e) {
      return false;
    }
  },

  async showSystemNotification() {
    try {
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      const title = "Recupero terminato ⏱️";
      const options = {
        body: `${this.currentExerciseName || "Serie"}: pronto per la prossima serie!`,
        tag: "hevy-rest-timer",
        renotify: true,
        vibrate: this.VIBRATION_PATTERN,
        icon: "icons/icon-192.png",
        badge: "icons/icon-192.png"
      };
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, options);
      } else {
        new Notification(title, options);
      }
    } catch (e) { /* ignore */ }
  },

  // ---------- Avviso visivo ----------
  flashScreen() {
    let el = document.getElementById("rest-done-flash");
    if (!el) {
      el = document.createElement("div");
      el.id = "rest-done-flash";
      el.className = "rest-done-flash";
      document.body.appendChild(el);
    }
    el.classList.remove("active");
    // forza il reflow per riavviare l'animazione
    void el.offsetWidth;
    el.classList.add("active");
  },

  /** Esegue tutti gli avvisi di fine recupero in base alle impostazioni */
  fireAlerts() {
    const settings = Store.getSettings();
    if (settings.soundEnabled) this.playBeep();
    if (settings.vibrationEnabled) this.triggerVibration();
    if (settings.flashEnabled !== false) this.flashScreen();
    if (settings.notifyEnabled && document.hidden) this.showSystemNotification();
  },

  testAlert() {
    this.getAudioContext();
    this.fireAlerts();
    if (window.App && window.App.showToast) {
      window.App.showToast("🔔 Questo è l'avviso di fine recupero");
    }
  },

  // ---------- Ciclo timer ----------
  start(seconds = 90, exerciseName = "") {
    // Inizializza audio su interazione utente
    this.getAudioContext();
    if (this.doneTimeout) {
      clearTimeout(this.doneTimeout);
      this.doneTimeout = null;
    }

    this.totalDuration = Math.max(5, parseInt(seconds, 10) || 90);
    this.currentExerciseName = exerciseName || "Recupero";
    this.endTime = Date.now() + this.totalDuration * 1000;
    this.isRunning = true;
    this.isPaused = false;
    this.preWarned = false;

    if (this.intervalId) clearInterval(this.intervalId);
    this.intervalId = setInterval(() => this.tick(), 250);

    const bar = document.getElementById("rest-timer-bar");
    if (bar) bar.classList.remove("timer-done");
    this.showBar();
    this.updateUI();
    this.persistState();
  },

  tick() {
    if (!this.isRunning || this.isPaused) return;

    const remaining = Math.max(0, Math.ceil((this.endTime - Date.now()) / 1000));
    this.updateUI(remaining);

    // Pre-avviso discreto a 3 secondi dalla fine
    if (!this.preWarned && remaining <= 3 && remaining > 0) {
      this.preWarned = true;
      const settings = Store.getSettings();
      if (settings.soundEnabled) this.playTick();
      if (settings.vibrationEnabled && this.canVibrate()) {
        try { navigator.vibrate(60); } catch (e) { /* ignore */ }
      }
    }

    if (remaining <= 0) {
      this.complete();
    }
  },

  complete() {
    this.isRunning = false;
    this.isPaused = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.persistState();

    this.fireAlerts();
    this.showDoneState();

    if (window.App && window.App.showToast) {
      window.App.showToast(`🔔 Recupero terminato! Pronto per la prossima serie.`);
    }
  },

  /** La barra resta visibile qualche secondo in verde con "Recupero terminato" */
  showDoneState() {
    const bar = document.getElementById("rest-timer-bar");
    if (!bar) return;
    bar.classList.add("timer-done");
    const timeDisplay = document.getElementById("timer-time-display");
    const nameDisplay = document.getElementById("timer-exercise-name");
    const progressFill = document.getElementById("timer-progress-fill");
    if (timeDisplay) timeDisplay.textContent = "0:00";
    if (nameDisplay) nameDisplay.textContent = "✓ Recupero terminato — vai!";
    if (progressFill) progressFill.style.width = "0%";
    this.showBar();
    if (this.doneTimeout) clearTimeout(this.doneTimeout);
    this.doneTimeout = setTimeout(() => {
      if (!this.isRunning) this.hideBar();
      bar.classList.remove("timer-done");
    }, 6000);
  },

  addTime(seconds) {
    if (!this.isRunning) return;
    if (this.isPaused) {
      this.remainingWhenPaused = Math.max(0, this.remainingWhenPaused + seconds);
    } else {
      this.endTime += seconds * 1000;
    }
    this.totalDuration = Math.max(5, this.totalDuration + seconds);
    if (seconds > 0) this.preWarned = false;
    this.persistState();
    this.tick();
  },

  togglePause() {
    if (!this.isRunning) return;
    if (this.isPaused) {
      this.isPaused = false;
      this.endTime = Date.now() + this.remainingWhenPaused * 1000;
    } else {
      this.isPaused = true;
      this.remainingWhenPaused = Math.max(0, Math.ceil((this.endTime - Date.now()) / 1000));
    }
    this.persistState();
    this.updateUI();
  },

  stop() {
    this.isRunning = false;
    this.isPaused = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.doneTimeout) {
      clearTimeout(this.doneTimeout);
      this.doneTimeout = null;
    }
    const bar = document.getElementById("rest-timer-bar");
    if (bar) bar.classList.remove("timer-done");
    this.persistState();
    this.hideBar();
  },

  formatTime(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  },

  renderBar() {
    let bar = document.getElementById("rest-timer-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "rest-timer-bar";
      bar.className = "rest-timer-bar hidden";
      bar.setAttribute("role", "timer");
      bar.setAttribute("aria-live", "polite");
      bar.innerHTML = `
        <div class="timer-progress-bg">
          <div class="timer-progress-fill" id="timer-progress-fill"></div>
        </div>
        <div class="timer-content">
          <div class="timer-info">
            <span class="timer-title" id="timer-exercise-name">Recupero</span>
            <div class="timer-digits-wrap">
              <span class="timer-time" id="timer-time-display">01:30</span>
              <span class="timer-status" id="timer-pause-status"></span>
            </div>
          </div>
          <div class="timer-actions">
            <button type="button" class="timer-btn" id="btn-timer-sub15" title="-15 secondi">-15s</button>
            <button type="button" class="timer-btn" id="btn-timer-add15" title="+15 secondi">+15s</button>
            <button type="button" class="timer-btn timer-btn-skip" id="btn-timer-skip">Salta</button>
            <button type="button" class="timer-btn timer-btn-ok" id="btn-timer-ok">OK</button>
          </div>
        </div>
      `;
      document.body.appendChild(bar);

      // Event listeners
      document.getElementById("btn-timer-add15").addEventListener("click", () => this.addTime(15));
      document.getElementById("btn-timer-sub15").addEventListener("click", () => this.addTime(-15));
      document.getElementById("btn-timer-skip").addEventListener("click", () => this.stop());
      document.getElementById("btn-timer-ok").addEventListener("click", () => this.stop());
      document.getElementById("timer-time-display").addEventListener("click", () => this.togglePause());
    }
  },

  showBar() {
    const bar = document.getElementById("rest-timer-bar");
    if (bar) bar.classList.remove("hidden");
    // Aggiunge spazio in fondo alla pagina così la barra non copre l'ultimo esercizio
    document.body.classList.add("rest-timer-open");
  },

  hideBar() {
    const bar = document.getElementById("rest-timer-bar");
    if (bar) bar.classList.add("hidden");
    document.body.classList.remove("rest-timer-open");
  },

  updateUI(customRemaining = null) {
    let remaining;
    if (this.isPaused) {
      remaining = this.remainingWhenPaused;
    } else if (customRemaining !== null) {
      remaining = customRemaining;
    } else {
      remaining = Math.max(0, Math.ceil((this.endTime - Date.now()) / 1000));
    }

    const timeDisplay = document.getElementById("timer-time-display");
    const nameDisplay = document.getElementById("timer-exercise-name");
    const progressFill = document.getElementById("timer-progress-fill");
    const pauseStatus = document.getElementById("timer-pause-status");

    if (timeDisplay) timeDisplay.textContent = this.formatTime(remaining);
    if (nameDisplay) nameDisplay.textContent = this.currentExerciseName || "Recupero";

    if (pauseStatus) {
      pauseStatus.textContent = this.isPaused ? "❚❚ In Pausa" : "";
    }

    if (progressFill && this.totalDuration > 0) {
      const pct = Math.max(0, Math.min(100, (remaining / this.totalDuration) * 100));
      progressFill.style.width = `${pct}%`;
    }
  }
};
