/**
 * Friends - Sezione Amici & Condivisione
 *  - Condivisione immediata via link/codice (Web Share API, copia link, copia codice)
 *  - Importazione da link (#share=...) o da codice incollato
 *  - Interfaccia Amici online (Supabase) attiva solo se configurata in js/cloud-config.js
 */

const Friends = {
  shareState: null,     // { payload, code, link, title, kind }
  importPayload: null,  // payload decodificato in anteprima
  importCode: "",
  loginEmail: "",

  esc(s) {
    return App.escapeHtml(s);
  },

  init() {
    this.buildModals();
    this.bindStaticButtons();
    this.checkIncomingLink();
    window.addEventListener("hashchange", () => this.checkIncomingLink());

    if (typeof Cloud !== "undefined" && Cloud.isConfigured()) {
      Cloud.onChange(() => {
        if (App.currentView === "view-friends") this.render();
      });
      Cloud.init();
    }
  },

  getSenderName() {
    const s = Store.getSettings();
    if (s.displayName) return s.displayName;
    if (typeof Cloud !== "undefined" && Cloud.profile) return Cloud.profile.display_name || Cloud.profile.username || "";
    return "";
  },

  // =========================================================================
  // MODALI (creati via JS per non appesantire index.html)
  // =========================================================================
  buildModals() {
    if (document.getElementById("modal-share-sheet")) return;
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div class="modal-overlay" id="modal-share-sheet">
        <div class="modal-content">
          <div class="modal-header">
            <div style="min-width:0;">
              <h3 class="modal-title">Condividi</h3>
              <div id="share-sheet-subtitle" class="share-subtitle"></div>
            </div>
            <button type="button" class="icon-btn close-modal-btn">✕</button>
          </div>
          <div class="modal-body">
            <div class="share-actions">
              <button type="button" class="btn btn-primary btn-block" id="btn-share-native">📤 Invia link agli amici</button>
              <div class="share-actions-row">
                <button type="button" class="btn btn-secondary flex-1" id="btn-share-copy-link">🔗 Copia link</button>
                <button type="button" class="btn btn-secondary flex-1" id="btn-share-copy-code">🔢 Copia codice</button>
              </div>
              <button type="button" class="btn btn-secondary btn-block" id="btn-share-publish" style="display:none;">👥 Pubblica nel feed dei tuoi amici</button>
            </div>
            <div class="share-code-box" id="share-code-box">Generazione codice…</div>
            <p class="share-hint">Chi riceve il link lo apre e tocca <strong>Aggiungi alle mie schede</strong>. Se usa l'app installata su iPhone, può incollare il codice in <strong>Amici → Importa</strong>.</p>
          </div>
        </div>
      </div>

      <div class="modal-overlay" id="modal-share-import">
        <div class="modal-content">
          <div class="modal-header">
            <div style="min-width:0;">
              <h3 class="modal-title" id="import-title">Scheda condivisa</h3>
              <div id="import-subtitle" class="share-subtitle"></div>
            </div>
            <button type="button" class="icon-btn close-modal-btn">✕</button>
          </div>
          <div class="modal-body">
            <div id="import-meta" class="import-meta"></div>
            <div id="import-exercises"></div>
            <div id="import-standalone-hint" class="share-hint" style="display:none;">
              Stai usando Safari: se hai HEVYTRACK installata nella schermata Home, tocca <strong>Copia codice</strong> e incollalo nell'app in <strong>Amici → Importa</strong> (Safari e l'app hanno memorie separate).
            </div>
          </div>
          <div class="modal-footer" style="flex-wrap: wrap;">
            <button type="button" class="btn btn-secondary" id="btn-import-copy-code">Copia codice</button>
            <button type="button" class="btn btn-primary flex-1" id="btn-import-confirm">Aggiungi alle mie schede</button>
          </div>
        </div>
      </div>
    `;
    while (wrap.firstElementChild) document.body.appendChild(wrap.firstElementChild);

    ["modal-share-sheet", "modal-share-import"].forEach(id => {
      const modal = document.getElementById(id);
      modal.querySelectorAll(".close-modal-btn").forEach(b => b.addEventListener("click", () => modal.classList.remove("open")));
      modal.addEventListener("click", (e) => { if (e.target === modal) modal.classList.remove("open"); });
    });

    document.getElementById("btn-share-native").addEventListener("click", () => this.shareNative());
    document.getElementById("btn-share-copy-link").addEventListener("click", () => this.copyText(this.shareState && this.shareState.link, "Link copiato!"));
    document.getElementById("btn-share-copy-code").addEventListener("click", () => this.copyText(this.shareState && this.shareState.code, "Codice copiato!"));
    document.getElementById("btn-share-publish").addEventListener("click", () => this.publishToFriends());
    document.getElementById("btn-import-confirm").addEventListener("click", () => this.confirmImport());
    document.getElementById("btn-import-copy-code").addEventListener("click", () => this.copyText(this.importCode, "Codice copiato! Incollalo in Amici → Importa nell'app."));
  },

  bindStaticButtons() {
    const btnImport = document.getElementById("btn-open-import");
    if (btnImport) {
      btnImport.addEventListener("click", () => {
        App.switchView("view-friends");
        setTimeout(() => {
          const ta = document.getElementById("friends-import-input");
          if (ta) ta.focus();
        }, 250);
      });
    }
    const btnSummaryShare = document.getElementById("btn-share-summary");
    if (btnSummaryShare) {
      btnSummaryShare.addEventListener("click", () => this.openShareSheet("summary"));
    }
  },

  // =========================================================================
  // CONDIVISIONE
  // =========================================================================
  async openShareSheet(kind, id) {
    let payload = null;
    let title = "";
    const sender = this.getSenderName();

    if (kind === "routine") {
      const routine = Store.getRoutineById(id);
      if (!routine) return;
      payload = ShareCodec.buildRoutinePayload(routine, sender);
      title = routine.name;
    } else if (kind === "workout" || kind === "summary") {
      const session = kind === "summary"
        ? App.finishSummaryData
        : Store.getHistory().find(h => h.id === id);
      if (!session) return;
      payload = ShareCodec.buildWorkoutPayload(session, sender);
      title = session.routineName || "Allenamento";
    }
    if (!payload) return;

    this.shareState = { payload, code: "", link: "", title, kind: payload.k === "r" ? "routine" : "workout" };

    const sub = document.getElementById("share-sheet-subtitle");
    if (sub) sub.textContent = `${payload.k === "r" ? "Scheda" : "Allenamento"}: ${title} • ${payload.e.length} esercizi`;
    const box = document.getElementById("share-code-box");
    if (box) box.textContent = "Generazione codice…";

    const publishBtn = document.getElementById("btn-share-publish");
    if (publishBtn) publishBtn.style.display = (typeof Cloud !== "undefined" && Cloud.isLoggedIn() && Cloud.profile) ? "" : "none";

    document.getElementById("modal-share-sheet").classList.add("open");

    // Il codice viene preparato subito, così "Invia link" chiama navigator.share
    // direttamente dentro il tap (richiesto da Safari iOS).
    try {
      const code = await ShareCodec.encode(payload);
      this.shareState.code = code;
      this.shareState.link = ShareCodec.buildLink(code);
      if (box) box.textContent = this.shareState.link;
    } catch (e) {
      if (box) box.textContent = "Errore nella generazione del codice: " + e.message;
    }
  },

  shareNative() {
    const st = this.shareState;
    if (!st || !st.link) {
      App.showToast("Attendi un istante, sto preparando il link…");
      return;
    }
    const isRoutine = st.kind === "routine";
    const text = isRoutine
      ? `Ti condivido la mia scheda "${st.title}" su HEVYTRACK 💪`
      : `Guarda il mio allenamento "${st.title}" su HEVYTRACK 🏋️`;
    if (navigator.share) {
      navigator.share({ title: `HEVYTRACK • ${st.title}`, text, url: st.link }).catch(err => {
        if (err && err.name !== "AbortError") this.copyText(st.link, "Link copiato negli appunti!");
      });
    } else {
      this.copyText(st.link, "Link copiato negli appunti! Incollalo in chat.");
    }
  },

  copyText(text, okMsg) {
    if (!text) {
      App.showToast("Niente da copiare (ancora).");
      return;
    }
    const fallback = () => {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      if (ok) App.showToast(okMsg);
      else window.prompt("Copia manualmente:", text);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => App.showToast(okMsg)).catch(fallback);
    } else {
      fallback();
    }
  },

  async publishToFriends() {
    const st = this.shareState;
    if (!st || typeof Cloud === "undefined" || !Cloud.isLoggedIn()) return;
    try {
      await Cloud.publish(st.kind, st.title, st.payload);
      App.showToast("Pubblicato nel feed dei tuoi amici!");
      App.closeModal("modal-share-sheet");
    } catch (e) {
      App.showToast("Errore: " + e.message);
    }
  },

  // =========================================================================
  // IMPORTAZIONE
  // =========================================================================
  async checkIncomingLink() {
    const hash = window.location.hash || "";
    if (!hash.includes("share=")) return;
    const code = ShareCodec.extractCode(hash);
    // Pulisce l'URL così un refresh non ripropone l'import
    try {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch (e) { /* ignore */ }
    if (code) await this.importFromCode(code, true);
  },

  async importFromText(text) {
    const code = ShareCodec.extractCode(text);
    if (!code) {
      App.showToast("Link o codice non valido.");
      return;
    }
    await this.importFromCode(code, false);
  },

  async importFromCode(code, fromLink) {
    try {
      const payload = await ShareCodec.decode(code);
      this.importCode = code;
      this.showImportPreview(payload, fromLink);
    } catch (e) {
      App.showToast("Impossibile leggere il codice: " + e.message);
    }
  },

  showImportPreview(payload, fromLink = false) {
    this.importPayload = payload;
    const isWorkout = payload.k === "w";
    const titleEl = document.getElementById("import-title");
    const subEl = document.getElementById("import-subtitle");
    const metaEl = document.getElementById("import-meta");
    const listEl = document.getElementById("import-exercises");
    const hintEl = document.getElementById("import-standalone-hint");
    const confirmBtn = document.getElementById("btn-import-confirm");
    const copyBtn = document.getElementById("btn-import-copy-code");

    if (titleEl) titleEl.textContent = payload.n;
    if (subEl) {
      subEl.textContent = `${isWorkout ? "Allenamento completato" : "Scheda di allenamento"}${payload.by ? " • da " + payload.by : ""}`;
    }

    if (metaEl) {
      if (isWorkout) {
        const d = payload.dt ? new Date(payload.dt) : null;
        const dateStr = d && !isNaN(d) ? d.toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" }) : "";
        metaEl.innerHTML = `
          <div class="stat-grid-3 mb-2">
            <div class="stat-box"><div class="stat-box-val">${payload.du || 0} min</div><div class="stat-box-lbl">Durata</div></div>
            <div class="stat-box"><div class="stat-box-val">${Number(payload.vol || 0).toLocaleString("it-IT")} kg</div><div class="stat-box-lbl">Volume</div></div>
            <div class="stat-box"><div class="stat-box-val">${payload.e.length}</div><div class="stat-box-lbl">Esercizi</div></div>
          </div>
          ${dateStr ? `<div class="share-subtitle" style="margin-bottom:10px;">Eseguito ${this.esc(dateStr)}</div>` : ""}`;
      } else {
        metaEl.innerHTML = payload.d ? `<p class="share-subtitle" style="margin-bottom:10px;">${this.esc(payload.d)}</p>` : "";
      }
    }

    if (listEl) {
      listEl.innerHTML = payload.e.map(ex => {
        const sets = isWorkout ? (ex.s.filter(s => s[2]).length ? ex.s.filter(s => s[2]) : ex.s) : ex.s;
        const setsTxt = sets.map(s => `${s[0]}×${s[1]}`).join(" · ");
        const meta = Anatomy.findExerciseMeta(ex.n);
        return `
          <div class="import-ex-row">
            ${Anatomy.getExerciseIcon(ex.n, 36, meta ? meta.muscleGroup : "")}
            <div style="min-width:0; flex:1;">
              <div class="import-ex-name">${this.esc(ex.n)} ${App.brandBadgeHtml(meta && meta.brand)}</div>
              <div class="import-ex-sets">${sets.length} serie${setsTxt ? " • " + this.esc(setsTxt) : ""}</div>
            </div>
          </div>`;
      }).join("");
    }

    if (confirmBtn) confirmBtn.textContent = isWorkout ? "Salva come nuova scheda" : "Aggiungi alle mie schede";
    const isStandalone = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (hintEl) hintEl.style.display = (fromLink && isIOS && !isStandalone) ? "block" : "none";
    if (copyBtn) copyBtn.style.display = (fromLink && this.importCode) ? "" : "none";

    document.getElementById("modal-share-import").classList.add("open");
  },

  confirmImport() {
    if (!this.importPayload) return;
    const routine = ShareCodec.payloadToRoutine(this.importPayload);
    Store.saveRoutine(routine);
    this.importPayload = null;
    App.closeModal("modal-share-import");
    if (typeof ChartsManager !== "undefined") ChartsManager.populateSelectors();
    App.switchView("view-routines");
    App.showToast(`Scheda "${routine.name}" aggiunta!`);
  },

  // =========================================================================
  // VISTA AMICI
  // =========================================================================
  render() {
    const container = document.getElementById("friends-container");
    if (!container) return;

    const settings = Store.getSettings();
    const routines = Store.getRoutines();
    const history = Store.getHistory().slice(0, 5);

    const routinesHtml = routines.length ? routines.map(r => `
      <div class="share-list-row">
        <div style="min-width:0;">
          <div class="share-list-title">${this.esc(r.name)}</div>
          <div class="share-list-sub">${(r.exercises || []).length} esercizi</div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-share-routine="${this.esc(r.id)}">Condividi</button>
      </div>`).join("") : `<p class="share-list-sub">Nessuna scheda da condividere.</p>`;

    const historyHtml = history.length ? history.map(h => {
      const d = new Date(h.date);
      const dateStr = isNaN(d) ? "" : d.toLocaleDateString("it-IT", { day: "numeric", month: "short" });
      return `
      <div class="share-list-row">
        <div style="min-width:0;">
          <div class="share-list-title">${this.esc(h.routineName || "Allenamento")}</div>
          <div class="share-list-sub">${this.esc(dateStr)} • ${(h.totalVolumeKg || 0).toLocaleString("it-IT")} kg • ${h.durationMinutes || 0} min</div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-share-workout="${this.esc(h.id)}">Condividi</button>
      </div>`;
    }).join("") : `<p class="share-list-sub">Nessun allenamento completato.</p>`;

    container.innerHTML = `
      <div class="card">
        <label class="form-label" for="friends-display-name">Il tuo nome (visibile a chi riceve le tue schede)</label>
        <input type="text" id="friends-display-name" class="form-input" maxlength="40" placeholder="es. Marco" value="${this.esc(settings.displayName || "")}">
      </div>

      <h3 class="friends-section-title">📥 Ricevi da un amico</h3>
      <div class="card">
        <textarea id="friends-import-input" class="form-input" rows="2" placeholder="Incolla qui il link o il codice ricevuto…" style="resize:none; font-family: var(--font-mono); font-size: 0.8rem;"></textarea>
        <button type="button" id="btn-friends-import" class="btn btn-primary btn-block mt-2">Importa</button>
      </div>

      <h3 class="friends-section-title">📤 Le tue schede</h3>
      <div class="card">${routinesHtml}</div>

      <h3 class="friends-section-title">🏋️ Ultimi allenamenti</h3>
      <div class="card">${historyHtml}</div>

      <h3 class="friends-section-title">👥 Amici online</h3>
      <div id="friends-cloud-panel">${this.renderCloudPanel()}</div>
    `;

    const nameInput = document.getElementById("friends-display-name");
    if (nameInput) {
      nameInput.addEventListener("change", () => {
        const s = Store.getSettings();
        s.displayName = nameInput.value.trim().slice(0, 40);
        Store.setSettings(s);
        App.showToast("Nome salvato.");
      });
    }
    const importBtn = document.getElementById("btn-friends-import");
    if (importBtn) {
      importBtn.addEventListener("click", () => {
        const ta = document.getElementById("friends-import-input");
        this.importFromText(ta ? ta.value : "");
      });
    }
    container.querySelectorAll("[data-share-routine]").forEach(b => b.addEventListener("click", () => this.openShareSheet("routine", b.dataset.shareRoutine)));
    container.querySelectorAll("[data-share-workout]").forEach(b => b.addEventListener("click", () => this.openShareSheet("workout", b.dataset.shareWorkout)));

    this.bindCloudPanel();
  },

  // ---------- Pannello Cloud ----------
  renderCloudPanel() {
    if (typeof Cloud === "undefined" || !Cloud.isConfigured()) {
      return `
        <div class="card cloud-off">
          <p><strong>Non ancora attivo.</strong> Profili, richieste d'amicizia e feed condiviso richiedono il collegamento a un backend gratuito (Supabase).</p>
          <p class="share-list-sub" style="margin-top:6px;">Nel frattempo la condivisione via link/codice funziona già, senza account.</p>
        </div>`;
    }
    if (!Cloud.ready) {
      if (Cloud.initError) {
        return `<div class="card"><p class="share-list-sub">Amici online non raggiungibili (${this.esc(Cloud.initError)}). Controlla la connessione e riapri l'app.</p></div>`;
      }
      return `<div class="card"><p class="share-list-sub">Connessione al server…</p></div>`;
    }
    if (!Cloud.isLoggedIn()) {
      return `
        <div class="card">
          <p class="share-list-sub" style="margin-bottom:8px;">Accedi o crea un account per aggiungere amici e vedere cosa condividono.</p>
          <input type="email" id="cloud-email" class="form-input" placeholder="la-tua@email.it" autocomplete="email" autocapitalize="off" value="${this.esc(this.loginEmail)}">
          <input type="password" id="cloud-password" class="form-input mt-2" placeholder="Password (almeno 6 caratteri)" autocomplete="current-password">
          <div style="display:flex; gap:8px; margin-top:10px;">
            <button type="button" id="btn-cloud-signin" class="btn btn-primary flex-1">Accedi</button>
            <button type="button" id="btn-cloud-signup" class="btn btn-secondary flex-1">Crea account</button>
          </div>
        </div>`;
    }
    if (!Cloud.profile) {
      return `
        <div class="card">
          <p class="share-list-sub" style="margin-bottom:8px;">Scegli un username: i tuoi amici ti troveranno così.</p>
          <input type="text" id="cloud-username" class="form-input" placeholder="username (es. marco_gym)" autocapitalize="off" maxlength="20">
          <button type="button" id="btn-cloud-save-profile" class="btn btn-primary btn-block mt-2">Crea profilo</button>
          <button type="button" id="btn-cloud-logout" class="btn btn-secondary btn-block mt-2">Esci</button>
        </div>`;
    }
    return `
      <div class="card">
        <div class="share-list-row" style="border:none; padding-top:0;">
          <div><div class="share-list-title">@${this.esc(Cloud.profile.username)}</div><div class="share-list-sub">${this.esc(Cloud.user.email || "")}</div></div>
          <button type="button" id="btn-cloud-logout" class="btn btn-secondary btn-sm">Esci</button>
        </div>
        <div style="display:flex; gap:8px; margin-top:8px;">
          <input type="text" id="cloud-add-friend" class="form-input" placeholder="@username amico" autocapitalize="off">
          <button type="button" id="btn-cloud-add-friend" class="btn btn-primary">Aggiungi</button>
        </div>
      </div>
      <div class="card" id="cloud-friends-list"><p class="share-list-sub">Caricamento amici…</p></div>
      <h3 class="friends-section-title">📰 Condivisi dai tuoi amici</h3>
      <div class="card" id="cloud-feed"><p class="share-list-sub">Caricamento feed…</p></div>`;
  },

  bindCloudPanel() {
    if (typeof Cloud === "undefined" || !Cloud.isConfigured() || !Cloud.ready) return;
    const on = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", fn);
    };
    const run = async (fn, okMsg) => {
      try {
        await fn();
        if (okMsg) App.showToast(okMsg);
      } catch (e) {
        App.showToast("Errore: " + e.message);
      }
    };

    const creds = () => {
      const email = (document.getElementById("cloud-email").value || "").trim();
      const password = document.getElementById("cloud-password").value || "";
      this.loginEmail = email;
      return { email, password };
    };
    on("btn-cloud-signin", () => {
      const { email, password } = creds();
      if (!email || !password) return App.showToast("Inserisci email e password.");
      run(() => Cloud.signIn(email, password), "Accesso effettuato!");
    });
    on("btn-cloud-signup", () => {
      const { email, password } = creds();
      if (!email || !password) return App.showToast("Inserisci email e una password.");
      run(async () => {
        const inside = await Cloud.signUp(email, password);
        App.showToast(inside
          ? "Account creato! Ora scegli il tuo username."
          : "Account creato: apri l'email di conferma, poi torna qui e premi Accedi.");
      });
    });
    on("btn-cloud-save-profile", () => {
      const u = document.getElementById("cloud-username").value;
      run(() => Cloud.saveProfile(u, this.getSenderName()), "Profilo creato!");
    });
    on("btn-cloud-logout", () => run(() => Cloud.signOut(), "Disconnesso."));
    on("btn-cloud-add-friend", () => {
      const u = document.getElementById("cloud-add-friend").value;
      run(async () => {
        const t = await Cloud.sendFriendRequest(u);
        App.showToast(`Richiesta inviata a @${t.username}`);
        this.loadCloudLists();
      });
    });

    if (Cloud.isLoggedIn() && Cloud.profile) this.loadCloudLists();
  },

  async loadCloudLists() {
    const friendsEl = document.getElementById("cloud-friends-list");
    const feedEl = document.getElementById("cloud-feed");
    try {
      const rows = await Cloud.listFriendships();
      const incoming = rows.filter(r => r.status === "pending" && !r.outgoing);
      const outgoing = rows.filter(r => r.status === "pending" && r.outgoing);
      const friends = rows.filter(r => r.status === "accepted");
      if (friendsEl) {
        friendsEl.innerHTML = `
          ${incoming.length ? `<div class="form-label">Richieste ricevute</div>` + incoming.map(r => `
            <div class="share-list-row">
              <div class="share-list-title">@${this.esc(r.username)}</div>
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn btn-primary btn-sm" data-accept="${r.id}">Accetta</button>
                <button type="button" class="btn btn-secondary btn-sm" data-remove="${r.id}">Rifiuta</button>
              </div>
            </div>`).join("") : ""}
          <div class="form-label" style="margin-top:6px;">Amici (${friends.length})</div>
          ${friends.length ? friends.map(r => `
            <div class="share-list-row">
              <div><div class="share-list-title">@${this.esc(r.username)}</div>${r.displayName ? `<div class="share-list-sub">${this.esc(r.displayName)}</div>` : ""}</div>
              <button type="button" class="icon-btn" style="color: var(--text-muted);" data-remove="${r.id}" title="Rimuovi amico">✕</button>
            </div>`).join("") : `<p class="share-list-sub">Nessun amico ancora: aggiungine uno con il suo username.</p>`}
          ${outgoing.length ? `<div class="share-list-sub" style="margin-top:8px;">In attesa: ${outgoing.map(r => "@" + this.esc(r.username)).join(", ")}</div>` : ""}
        `;
        friendsEl.querySelectorAll("[data-accept]").forEach(b => b.addEventListener("click", async () => {
          try { await Cloud.acceptFriend(Number(b.dataset.accept)); App.showToast("Amicizia accettata!"); this.loadCloudLists(); } catch (e) { App.showToast("Errore: " + e.message); }
        }));
        friendsEl.querySelectorAll("[data-remove]").forEach(b => b.addEventListener("click", async () => {
          if (!confirm("Rimuovere questa amicizia/richiesta?")) return;
          try { await Cloud.removeFriendship(Number(b.dataset.remove)); this.loadCloudLists(); } catch (e) { App.showToast("Errore: " + e.message); }
        }));
      }

      const feed = await Cloud.feed();
      this.feedItems = feed;
      if (feedEl) {
        feedEl.innerHTML = feed.length ? feed.map((it, idx) => {
          const who = it.owner_profile ? "@" + it.owner_profile.username : "amico";
          const d = new Date(it.created_at);
          return `
            <div class="share-list-row">
              <div style="min-width:0;">
                <div class="share-list-title">${it.kind === "routine" ? "📋" : "🏋️"} ${this.esc(it.title)}</div>
                <div class="share-list-sub">${this.esc(who)} • ${isNaN(d) ? "" : d.toLocaleDateString("it-IT", { day: "numeric", month: "short" })}</div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-feed-idx="${idx}">Apri</button>
            </div>`;
        }).join("") : `<p class="share-list-sub">Nessun contenuto condiviso dai tuoi amici per ora.</p>`;
        feedEl.querySelectorAll("[data-feed-idx]").forEach(b => b.addEventListener("click", () => {
          const it = this.feedItems[Number(b.dataset.feedIdx)];
          if (!it) return;
          try {
            const p = ShareCodec.sanitize(it.payload);
            if (!p.by && it.owner_profile) p.by = it.owner_profile.display_name || it.owner_profile.username;
            this.importCode = "";
            this.showImportPreview(p, false);
          } catch (e) {
            App.showToast("Contenuto non valido.");
          }
        }));
      }
    } catch (e) {
      if (friendsEl) friendsEl.innerHTML = `<p class="share-list-sub">Errore: ${this.esc(e.message)}</p>`;
    }
  }
};
