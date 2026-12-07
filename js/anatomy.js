/**
 * Anatomy - Componente SVG e visualizzatore muscolare stile Hevy
 * Genera miniature SVG e modale anatomico ad alta definizione
 */

const Anatomy = {
  // Dati anatomici dettagliati per gruppo muscolare
  MUSCLE_INFO: {
    "Petto": {
      name: "Petto (Chest)",
      primary: "Gran Pettorale (Fascio Clavicolare e Sternocostale), Piccolo Pettorale",
      secondary: "Deltoide Anteriore, Tricipite Brachiale, Dentato Anteriore",
      tips: "Mantieni l'arco fisiologico, le scapole addotte e i gomiti a circa 45-75° rispetto al busto per massimizzare il reclutamento pettorale.",
      color: "#3b82f6"
    },
    "Schiena": {
      name: "Schiena & Dorso (Back)",
      primary: "Gran Dorsale, Trapezio (Fascio Medio e Inferiore), Grande e Piccolo Romboide",
      secondary: "Bicipite Brachiale, Brachioradiale, Deltoide Posteriore, Erettori Spinali",
      tips: "Inizia ogni tirata deprimendo e adducendo le scapole prima di flettere i gomiti per non scaricare la tensione solo sulle braccia.",
      color: "#3b82f6"
    },
    "Spalle": {
      name: "Spalle & Deltoidi (Shoulders)",
      primary: "Deltoide Anteriore, Deltoide Laterale, Deltoide Posteriore",
      secondary: "Trapezio Superiore, Tricipite Brachiale, Cuffia dei Rotatori (Sovraspinato)",
      tips: "Nelle alzate laterali, mantieni il piano scapolare (circa 30° in avanti rispetto alla linea frontale pura) per evitare impingement subacromiale.",
      color: "#3b82f6"
    },
    "Gambe": {
      name: "Gambe & Glutei (Legs)",
      primary: "Quadricipiti (Retto Femorale, Vasti), Glutei, Femorali (Bicipite Femorale), Polpacci",
      secondary: "Adduttori, Abduttori, Core / Erettori Spinali",
      tips: "Spingi forte con tutta la pianta del piede concentrandoti sull'estensione contemporanea di anca e ginocchio con ginocchia stabili.",
      color: "#3b82f6"
    },
    "Bicipiti": {
      name: "Bicipiti (Biceps)",
      primary: "Bicipite Brachiale (Capo Lungo e Capo Breve), Brachiale Anteriore",
      secondary: "Brachioradiale, Pronatore Rotondo, Flessori dell'Avambraccio",
      tips: "Evita di oscillare col busto. Supina completamente il polso verso l'esterno nella fase di picco di contrazione per stimolare il capo breve.",
      color: "#3b82f6"
    },
    "Tricipiti": {
      name: "Tricipiti (Triceps)",
      primary: "Tricipite Brachiale (Capo Laterale, Capo Mediale e Capo Lungo)",
      secondary: "Anconeo, Pettorali, Deltoide Anteriore",
      tips: "Per enfatizzare il capo lungo esegui estensioni sopra la testa in massimo allungamento; per il capo laterale usa spinte verso il basso (pushdown).",
      color: "#3b82f6"
    },
    "Addome": {
      name: "Addome & Core (Abs)",
      primary: "Retto dell'Addome, Obliquo Esterno, Obliquo Interno, Trasverso",
      secondary: "Flessori dell'Anca (Ileo-Psoas), Dentato Anteriore, Diaframma",
      tips: "Espira completamente durante la massima contrazione addominale e concentrati sull'avvicinamento dello sterno al pube.",
      color: "#3b82f6"
    }
  },

  /**
   * Genera il codice SVG dell'illustrazione anatomica con evidenziazione in blu
   * @param {string} muscleGroup - "Petto" | "Schiena" | "Spalle" | "Gambe" | "Bicipiti" | "Tricipiti" | "Addome"
   * @param {number} width - larghezza
   * @param {number} height - altezza
   * @param {boolean} isInteractive - se cliccabile per aprire il modale
   */
  getSvg(muscleGroup = "Petto", width = 44, height = 44, exerciseName = "") {
    const group = this.normalizeGroup(muscleGroup, exerciseName);
    
    // Colori di evidenziazione
    const isChest = group === "Petto";
    const isBack = group === "Schiena";
    const isShoulders = group === "Spalle";
    const isLegs = group === "Gambe";
    const isBiceps = group === "Bicipiti";
    const isTriceps = group === "Tricipiti";
    const isAbs = group === "Addome";

    const baseFill = "#27272a";
    const baseStroke = "#3f3f46";
    const activeFill = "#3b82f6";
    const activeStroke = "#60a5fa";
    const activeGlow = "filter='url(#glowBlue)'";

    return `
      <svg class="anatomy-svg" viewBox="0 0 100 120" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="glowBlue" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        <!-- Sfondo Dark Card -->
        <rect width="100" height="120" rx="8" fill="#141417" stroke="#27272a" stroke-width="1.5" />

        <!-- Silhouette Corpo Umano Anatomico -->
        <g stroke-linecap="round" stroke-linejoin="round">
          
          <!-- Testa & Collo -->
          <circle cx="50" cy="14" r="7" fill="${baseFill}" stroke="${baseStroke}" stroke-width="1" />
          <path d="M47 21 L47 25 L53 25 L53 21 Z" fill="${baseFill}" stroke="${baseStroke}" stroke-width="1" />

          <!-- Trapezio & Spalle Posteriori/Superiori (attivo per Schiena o Spalle) -->
          <path d="M44 24 L34 27 L33 34 L45 32 Z" 
            fill="${isBack || isShoulders ? activeFill : baseFill}" 
            stroke="${isBack || isShoulders ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isBack || isShoulders ? activeGlow : ""} />
          <path d="M56 24 L66 27 L67 34 L55 32 Z" 
            fill="${isBack || isShoulders ? activeFill : baseFill}" 
            stroke="${isBack || isShoulders ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isBack || isShoulders ? activeGlow : ""} />

          <!-- Deltoidi Spalle (Esterni) -->
          <path d="M33 27 Q27 30 28 39 Q34 38 35 32 Z" 
            fill="${isShoulders ? activeFill : baseFill}" 
            stroke="${isShoulders ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isShoulders ? activeGlow : ""} />
          <path d="M67 27 Q73 30 72 39 Q66 38 65 32 Z" 
            fill="${isShoulders ? activeFill : baseFill}" 
            stroke="${isShoulders ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isShoulders ? activeGlow : ""} />

          <!-- Petto (Pettorali Sinistro e Destro) -->
          <path d="M36 33 Q43 32 49 34 L49 44 Q42 45 36 39 Z" 
            fill="${isChest ? activeFill : baseFill}" 
            stroke="${isChest ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isChest ? activeGlow : ""} />
          <path d="M64 33 Q57 32 51 34 L51 44 Q58 45 64 39 Z" 
            fill="${isChest ? activeFill : baseFill}" 
            stroke="${isChest ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isChest ? activeGlow : ""} />

          <!-- Dorsali / Schiena (Lats) visibili lateralmente sotto le ascelle -->
          <path d="M36 39 Q34 46 38 52 L42 50 Q40 43 42 39 Z" 
            fill="${isBack ? activeFill : baseFill}" 
            stroke="${isBack ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isBack ? activeGlow : ""} />
          <path d="M64 39 Q66 46 62 52 L58 50 Q60 43 58 39 Z" 
            fill="${isBack ? activeFill : baseFill}" 
            stroke="${isBack ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isBack ? activeGlow : ""} />

          <!-- Bicipiti (Braccia Anteriori) -->
          <path d="M27 38 Q24 45 27 52 L31 50 Q31 43 32 38 Z" 
            fill="${isBiceps ? activeFill : baseFill}" 
            stroke="${isBiceps ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isBiceps ? activeGlow : ""} />
          <path d="M73 38 Q76 45 73 52 L69 50 Q69 43 68 38 Z" 
            fill="${isBiceps ? activeFill : baseFill}" 
            stroke="${isBiceps ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isBiceps ? activeGlow : ""} />

          <!-- Tricipiti (Braccia Esterne/Posteriori) -->
          <path d="M24 36 Q21 44 24 51 L26 49 Q24 43 26 37 Z" 
            fill="${isTriceps ? activeFill : baseFill}" 
            stroke="${isTriceps ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isTriceps ? activeGlow : ""} />
          <path d="M76 36 Q79 44 76 51 L74 49 Q76 43 74 37 Z" 
            fill="${isTriceps ? activeFill : baseFill}" 
            stroke="${isTriceps ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isTriceps ? activeGlow : ""} />

          <!-- Avambracci -->
          <path d="M26 53 L23 68 L28 69 L30 52 Z" fill="${baseFill}" stroke="${baseStroke}" stroke-width="1" />
          <path d="M74 53 L77 68 L72 69 L70 52 Z" fill="${baseFill}" stroke="${baseStroke}" stroke-width="1" />

          <!-- Addome & Core (Six-pack & Obliqui) -->
          <path d="M44 46 L49 46 L49 54 L44 54 Z" 
            fill="${isAbs ? activeFill : baseFill}" 
            stroke="${isAbs ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isAbs ? activeGlow : ""} />
          <path d="M51 46 L56 46 L56 54 L51 54 Z" 
            fill="${isAbs ? activeFill : baseFill}" 
            stroke="${isAbs ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isAbs ? activeGlow : ""} />
          <path d="M44 56 L49 56 L49 64 L45 64 Z" 
            fill="${isAbs ? activeFill : baseFill}" 
            stroke="${isAbs ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isAbs ? activeGlow : ""} />
          <path d="M51 56 L56 56 L55 64 L51 64 Z" 
            fill="${isAbs ? activeFill : baseFill}" 
            stroke="${isAbs ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isAbs ? activeGlow : ""} />

          <!-- Bacino & Glutei -->
          <path d="M42 63 L58 63 L59 70 L41 70 Z" 
            fill="${isLegs ? activeFill : baseFill}" 
            stroke="${isLegs ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isLegs ? activeGlow : ""} />

          <!-- Gambe: Quadricipiti / Cosce -->
          <path d="M40 70 Q38 82 41 94 L48 93 Q49 82 48 70 Z" 
            fill="${isLegs ? activeFill : baseFill}" 
            stroke="${isLegs ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isLegs ? activeGlow : ""} />
          <path d="M60 70 Q62 82 59 94 L52 93 Q51 82 52 70 Z" 
            fill="${isLegs ? activeFill : baseFill}" 
            stroke="${isLegs ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isLegs ? activeGlow : ""} />

          <!-- Gambe: Polpacci -->
          <path d="M41 95 Q38 104 42 114 L46 114 Q48 104 46 95 Z" 
            fill="${isLegs ? activeFill : baseFill}" 
            stroke="${isLegs ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isLegs ? activeGlow : ""} />
          <path d="M59 95 Q62 104 58 114 L54 114 Q52 104 54 95 Z" 
            fill="${isLegs ? activeFill : baseFill}" 
            stroke="${isLegs ? activeStroke : baseStroke}" 
            stroke-width="1.2" ${isLegs ? activeGlow : ""} />

        </g>
      </svg>
    `;
  },

  /**
   * Normalizza il nome del gruppo muscolare garantendo compatibilità con detectMuscleGroup
   */
  normalizeGroup(muscleGroup, exerciseName = "") {
    if (muscleGroup && this.MUSCLE_INFO[muscleGroup]) {
      return muscleGroup;
    }
    if (exerciseName && typeof detectMuscleGroup === "function") {
      return detectMuscleGroup(exerciseName);
    }
    return "Petto";
  },

  /**
   * Mostra il modale anatomico di dettaglio ingrandito quando l'utente tocca l'illustrazione
   */
  openModal(exerciseName = "", muscleGroup = "") {
    const group = this.normalizeGroup(muscleGroup, exerciseName);
    const info = this.MUSCLE_INFO[group] || this.MUSCLE_INFO["Petto"];

    let modal = document.getElementById("modal-anatomy-lightbox");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "modal-anatomy-lightbox";
      modal.className = "modal-overlay";
      modal.innerHTML = `
        <div class="modal-content" style="max-width: 420px;">
          <div class="modal-header">
            <div>
              <h3 class="modal-title" id="anatomy-modal-exercise">Esercizio</h3>
              <div style="font-size: 0.8rem; color: var(--accent-blue); font-weight: 700;" id="anatomy-modal-group">Gruppo Muscolare</div>
            </div>
            <button type="button" class="icon-btn close-modal-btn">✕</button>
          </div>
          <div class="modal-body text-center">
            <div id="anatomy-modal-svg-wrap" style="display: flex; justify-content: center; margin: 12px 0 16px 0;"></div>
            
            <div class="card" style="text-align: left; background: var(--bg-card); border-color: var(--border-subtle); margin-bottom: 10px;">
              <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700; text-transform: uppercase; margin-bottom: 4px;">Muscoli Primari Bersaglio</div>
              <div id="anatomy-modal-primary" style="font-size: 0.88rem; font-weight: 600; color: #fafafa;">-</div>
            </div>

            <div class="card" style="text-align: left; background: var(--bg-card); border-color: var(--border-subtle); margin-bottom: 10px;">
              <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700; text-transform: uppercase; margin-bottom: 4px;">Muscoli Sinergici & Stabilizzatori</div>
              <div id="anatomy-modal-secondary" style="font-size: 0.85rem; color: var(--text-secondary);">-</div>
            </div>

            <div class="card" style="text-align: left; background: rgba(59, 130, 246, 0.08); border-color: rgba(59, 130, 246, 0.25);">
              <div style="font-size: 0.72rem; color: var(--accent-blue); font-weight: 700; text-transform: uppercase; margin-bottom: 4px;">💡 Consiglio di Attivazione</div>
              <div id="anatomy-modal-tips" style="font-size: 0.82rem; color: var(--text-secondary); line-height: 1.45;">-</div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary btn-block close-modal-btn">Chiudi</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.querySelectorAll(".close-modal-btn").forEach(btn => {
        btn.addEventListener("click", () => modal.classList.remove("open"));
      });
      modal.addEventListener("click", (e) => {
        if (e.target === modal) modal.classList.remove("open");
      });
    }

    // Popola contenuti
    const exTitleEl = document.getElementById("anatomy-modal-exercise");
    const groupEl = document.getElementById("anatomy-modal-group");
    const svgWrap = document.getElementById("anatomy-modal-svg-wrap");
    const primaryEl = document.getElementById("anatomy-modal-primary");
    const secondaryEl = document.getElementById("anatomy-modal-secondary");
    const tipsEl = document.getElementById("anatomy-modal-tips");

    const matchedEx = this.findExerciseMeta(exerciseName);

    const primaryText = (matchedEx && matchedEx.primaryMuscles) ? matchedEx.primaryMuscles : info.primary;
    const secondaryText = (matchedEx && Array.isArray(matchedEx.secondaryMuscles) && matchedEx.secondaryMuscles.length > 0)
      ? matchedEx.secondaryMuscles.join(", ")
      : info.secondary;

    let groupLabel = `Focus: ${info.name}`;
    if (matchedEx && matchedEx.brand) {
      const eqLabel = matchedEx.equipmentType === "plate-loaded"
        ? "Carico libero"
        : (matchedEx.equipmentType === "selectorized" ? "Pacco pesi" : "");
      const extraMeta = [matchedEx.brand, matchedEx.line, eqLabel].filter(Boolean).join(" • ");
      if (extraMeta) groupLabel = `${info.name} • ${extraMeta}`;
    }

    if (exTitleEl) exTitleEl.textContent = exerciseName || info.name;
    if (groupEl) groupEl.textContent = groupLabel;
    if (svgWrap) {
      const iconType = (matchedEx && matchedEx.iconType) || this.inferIconType(exerciseName);
      svgWrap.innerHTML = this.getSvg(group, 120, 144, exerciseName) +
        (iconType ? `<div style="display:flex;align-items:center;">${this.getMachineIcon(iconType, 120, 120, matchedEx ? matchedEx.equipmentType : "")}</div>` : "");
      svgWrap.style.gap = "14px";
    }
    if (primaryEl) primaryEl.textContent = primaryText;
    if (secondaryEl) secondaryEl.textContent = secondaryText;
    if (tipsEl) tipsEl.textContent = info.tips;

    modal.classList.add("open");
  },

  /**
   * Libreria icone SVG "movimento + macchinario" (viewBox 64×64).
   * Figura stilizzata chiara, telaio grigio, parte mobile e freccia di movimento in blu.
   * Un piccolo marcatore indica il tipo di carico: disco (carico libero) o pacco pesi.
   */
  ICON_COLORS: {
    bg: "#141417",
    border: "#27272a",
    frame: "#52525b",
    pad: "#3f3f46",
    body: "#d4d4d8",
    move: "#60a5fa",
    accent: "#3b82f6"
  },

  _iconParts() {
    const c = this.ICON_COLORS;
    const pts = (p) => p.map(([x, y]) => `${x},${y}`).join(" ");
    const head = (x, y) => `<circle cx="${x}" cy="${y}" r="4.6" fill="${c.body}"/>`;
    const body = (...p) => `<polyline points="${pts(p)}" fill="none" stroke="${c.body}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    const frame = (...p) => `<polyline points="${pts(p)}" fill="none" stroke="${c.frame}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    const pad = (x1, y1, x2, y2, w = 5) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c.pad}" stroke-width="${w}" stroke-linecap="round"/>`;
    const move = (...p) => `<polyline points="${pts(p)}" fill="none" stroke="${c.move}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    const roller = (x, y, r = 3.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c.accent}" stroke="${c.move}" stroke-width="1.2"/>`;
    const plate = (x, y, r = 6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c.move}" stroke-width="2.6"/><circle cx="${x}" cy="${y}" r="1.4" fill="${c.move}"/>`;
    const head2 = (x2, y2, ux, uy) => {
      const len = Math.hypot(ux, uy) || 1;
      const dx = ux / len, dy = uy / len;
      const bx = x2 - dx * 5.2, by = y2 - dy * 5.2;
      const nx = -dy * 3.6, ny = dx * 3.6;
      const f = (n) => Math.round(n * 10) / 10;
      return `<polygon points="${f(x2)},${f(y2)} ${f(bx + nx)},${f(by + ny)} ${f(bx - nx)},${f(by - ny)}" fill="${c.accent}"/>`;
    };
    const arrow = (x1, y1, x2, y2) => {
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const ex = x2 - (x2 - x1) / len * 4, ey = y2 - (y2 - y1) / len * 4;
      return `<line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="${c.accent}" stroke-width="2.4" stroke-linecap="round"/>` + head2(x2, y2, x2 - x1, y2 - y1);
    };
    // Freccia curva: M x1 y1 Q cx cy x2 y2 (punta orientata lungo la tangente finale)
    const curve = (x1, y1, cx, cy, x2, y2) => {
      const len = Math.hypot(x2 - cx, y2 - cy) || 1;
      const ex = x2 - (x2 - cx) / len * 4, ey = y2 - (y2 - cy) / len * 4;
      return `<path d="M${x1} ${y1} Q${cx} ${cy} ${ex} ${ey}" fill="none" stroke="${c.accent}" stroke-width="2.4" stroke-linecap="round"/>` + head2(x2, y2, x2 - cx, y2 - cy);
    };
    return { head, body, frame, pad, move, roller, plate, arrow, curve };
  },

  _iconCatalog() {
    if (this._iconCache) return this._iconCache;
    const { head, body, frame, pad, move, roller, plate, arrow, curve } = this._iconParts();

    // Figura seduta di profilo (verso destra) con schienale: riutilizzata da più icone
    const seatedSide = (x = 21) => [
      pad(x - 6, 14, x - 6, 42), pad(x - 6, 44, x + 12, 44, 4),
      frame([x, 46], [x, 56]), frame([x - 8, 56], [x + 26, 56]),
      head(x + 1, 16), body([x, 22], [x, 42], [x + 13, 42], [x + 15, 54])
    ].join("");

    // Figura frontale seduta (spalle, busto e gambe divaricate opzionali)
    const frontSeated = (legsWide = false) => [
      head(32, 12), body([32, 18], [32, 36]), body([25, 21], [39, 21]),
      legsWide
        ? body([30, 36], [20, 42], [20, 54]) + body([34, 36], [44, 42], [44, 54])
        : body([30, 36], [26, 44], [25, 54]) + body([34, 36], [38, 44], [39, 54]),
      pad(24, 38, 40, 38, 4)
    ].join("");

    const icons = {
      // Chest press orizzontale / vertical chest press
      press: {
        svg: seatedSide(20) +
          frame([52, 12], [52, 56]) +
          body([20, 27], [30, 30], [40, 28]) +
          move([40, 21], [40, 35]) +
          arrow(42, 42, 50, 42)
      },
      "incline-press": {
        svg: pad(12, 47, 24, 20, 5) + frame([10, 56], [52, 56]) + frame([22, 48], [22, 56]) +
          head(29, 17) + body([27, 23], [19, 42], [32, 44], [33, 55]) +
          body([25, 28], [33, 22], [40, 15]) + move([36, 11], [44, 19]) +
          arrow(44, 28, 53, 19)
      },
      "shoulder-press": {
        marker: "br",
        svg: frontSeated() +
          body([25, 21], [20, 15], [20, 8]) + body([39, 21], [44, 15], [44, 8]) +
          move([15, 8], [25, 8]) + move([39, 8], [49, 8]) +
          arrow(10, 24, 10, 10) + arrow(54, 24, 54, 10) +
          frame([16, 56], [48, 56])
      },
      "pec-fly": {
        svg: frontSeated() +
          body([25, 21], [16, 22], [12, 30]) + body([39, 21], [48, 22], [52, 30]) +
          move([9, 26], [9, 36]) + move([55, 26], [55, 36]) +
          curve(10, 46, 14, 52, 22, 50) + curve(54, 46, 50, 52, 42, 50)
      },
      "rear-delt": {
        svg: pad(40, 18, 40, 38, 5) + frame([46, 10], [46, 56]) + frame([24, 46], [24, 56]) + frame([14, 56], [50, 56]) +
          pad(18, 44, 32, 44, 4) +
          head(33, 15) + body([32, 21], [28, 42], [38, 46], [38, 55]) +
          body([32, 26], [22, 27], [12, 28]) + move([10, 23], [10, 33]) +
          arrow(22, 14, 9, 14)
      },
      "lateral-raise": {
        svg: frontSeated() +
          body([25, 21], [12, 21]) + body([39, 21], [52, 21]) +
          move([14, 16], [14, 26]) + move([50, 16], [50, 26]) +
          curve(7, 42, 4, 34, 7, 26) + curve(57, 42, 60, 34, 57, 26)
      },
      pulldown: {
        marker: "br",
        svg: frame([6, 4], [46, 4]) + frame([32, 4], [32, 10]) +
          move([12, 12], [32, 10], [52, 12]) +
          head(32, 20) + body([32, 26], [32, 40]) + body([25, 27], [39, 27]) +
          body([25, 27], [19, 20], [16, 12]) + body([39, 27], [45, 20], [48, 12]) +
          pad(22, 40, 42, 40, 4) + body([30, 41], [25, 47], [24, 56]) + body([34, 41], [39, 47], [40, 56]) +
          arrow(7, 22, 7, 38) + arrow(57, 22, 57, 38)
      },
      row: {
        svg: pad(12, 46, 30, 46, 4) + frame([20, 48], [20, 56]) + frame([10, 56], [56, 56]) +
          frame([52, 12], [52, 56]) + frame([44, 44], [44, 56]) +
          head(21, 17) + body([20, 23], [20, 44], [34, 44], [43, 48]) +
          body([20, 27], [12, 32], [27, 33]) + move([28, 28], [28, 38]) +
          `<line x1="28" y1="33" x2="52" y2="33" stroke="#52525b" stroke-width="1.6" stroke-dasharray="3 2"/>` +
          arrow(46, 24, 33, 24)
      },
      "high-row": {
        marker: "br",
        svg: pad(12, 46, 30, 46, 4) + frame([20, 48], [20, 56]) + frame([10, 56], [46, 56]) +
          frame([42, 12], [54, 6]) + frame([54, 6], [54, 56]) +
          head(21, 17) + body([20, 23], [20, 44], [34, 44], [36, 55]) +
          body([20, 27], [31, 21], [42, 14]) + move([39, 9], [45, 19]) +
          arrow(48, 26, 38, 34)
      },
      squat: {
        svg: pad(14, 56, 31, 10, 3) + frame([30, 56], [48, 53]) +
          head(37, 15) + body([34, 21], [27, 38], [40, 42], [38, 54]) +
          move([29, 19], [38, 23]) + body([34, 23], [40, 30]) +
          arrow(53, 46, 53, 26)
      },
      "belt-squat": {
        svg: frame([12, 56], [52, 56]) + frame([40, 50], [58, 42]) + plate(56, 44, 5) +
          head(30, 11) + body([30, 17], [30, 33], [38, 40], [36, 52]) + body([30, 33], [24, 42], [26, 52]) +
          body([30, 21], [42, 24]) + move([24, 33], [37, 33]) + frame([31, 34], [31, 47], [40, 50]) +
          arrow(10, 44, 10, 26)
      },
      "leg-press": {
        svg: pad(6, 26, 15, 49, 5) + frame([16, 50], [16, 56]) + frame([6, 56], [32, 56]) +
          frame([26, 56], [58, 24]) +
          head(12, 21) + body([14, 27], [20, 44], [28, 30], [43, 27]) +
          move([41, 21], [49, 29]) +
          arrow(46, 44, 55, 35)
      },
      "vertical-leg-press": {
        marker: "br",
        svg: pad(6, 49, 34, 49, 5) + frame([10, 52], [10, 56]) + frame([30, 52], [30, 56]) +
          frame([46, 4], [46, 56]) + frame([22, 4], [22, 10]) +
          head(10, 43) + body([15, 45], [31, 45], [28, 31], [34, 18]) +
          move([24, 16], [44, 16]) +
          arrow(53, 34, 53, 16)
      },
      "leg-extension": {
        svg: seatedSide(22).replace(/<polyline points="22,22 22,42 35,42 37,54"[^>]*\/>/, "") +
          body([22, 22], [22, 42], [35, 42], [47, 33]) + roller(48, 37) +
          body([22, 27], [27, 35], [30, 42]) +
          curve(42, 54, 54, 52, 56, 40)
      },
      "leg-curl": {
        svg: pad(8, 40, 42, 40, 5) + frame([14, 43], [14, 56]) + frame([36, 43], [36, 56]) + frame([6, 56], [48, 56]) +
          head(9, 32) + body([14, 35], [30, 35], [42, 35], [46, 21]) + roller(48, 25) +
          curve(56, 42, 58, 28, 50, 16)
      },
      "leg-curl-seated": {
        svg: pad(14, 14, 14, 42, 5) + pad(14, 44, 32, 44, 4) + frame([22, 46], [22, 56]) + frame([10, 56], [50, 56]) +
          head(21, 16) + body([20, 22], [20, 42], [36, 40], [34, 54]) + pad(26, 35, 38, 34, 4) + roller(39, 50) +
          body([20, 27], [26, 34]) +
          curve(50, 30, 54, 46, 44, 55)
      },
      "leg-curl-standing": {
        svg: frame([42, 10], [42, 56]) + pad(37, 16, 37, 32, 4) + frame([20, 56], [50, 56]) +
          head(30, 10) + body([30, 16], [30, 36], [32, 55]) + body([30, 36], [27, 46], [17, 41]) + roller(16, 45) +
          body([30, 21], [37, 26]) +
          curve(12, 56, 4, 50, 8, 38)
      },
      "hip-thrust": {
        svg: pad(4, 33, 16, 33, 6) + frame([10, 36], [10, 56]) + frame([4, 56], [58, 56]) +
          head(9, 27) + body([14, 31], [32, 29], [43, 38], [43, 55]) +
          move([25, 23], [37, 23]) + frame([37, 23], [54, 40], [54, 56]) +
          arrow(31, 17, 31, 5)
      },
      "glute-kickback": {
        svg: frame([48, 10], [48, 56]) + pad(42, 18, 42, 34, 5) + frame([20, 56], [56, 56]) +
          head(41, 13) + body([38, 20], [26, 30], [30, 55]) + body([26, 30], [15, 33], [7, 23]) + roller(7, 20) +
          body([36, 22], [44, 32]) +
          arrow(22, 16, 9, 9)
      },
      abductor: {
        svg: frontSeated(true) +
          body([25, 21], [22, 30]) + body([39, 21], [42, 30]) +
          move([15, 38], [15, 50]) + move([49, 38], [49, 50]) +
          arrow(12, 30, 3, 30) + arrow(52, 30, 61, 30)
      },
      adductor: {
        svg: frontSeated(true) +
          body([25, 21], [22, 30]) + body([39, 21], [42, 30]) +
          move([25, 42], [25, 52]) + move([39, 42], [39, 52]) +
          arrow(3, 30, 12, 30) + arrow(61, 30, 52, 30)
      },
      dip: {
        svg: seatedSide(22) +
          body([22, 26], [30, 33], [29, 42]) + move([24, 42], [36, 42]) +
          frame([36, 42], [50, 30], [50, 12]) +
          arrow(42, 14, 42, 30)
      },
      "arm-machine": {
        svg: pad(24, 30, 40, 40, 5) + frame([32, 38], [32, 56]) + frame([10, 56], [50, 56]) +
          head(17, 14) + body([17, 20], [17, 42], [28, 44], [28, 55]) +
          body([18, 25], [33, 34], [38, 20]) + move([34, 18], [43, 22]) +
          curve(50, 38, 56, 26, 46, 15)
      },
      curl: {
        svg: head(28, 10) + body([28, 16], [28, 36], [26, 55]) + body([28, 36], [33, 55]) +
          body([28, 20], [28, 32], [37, 24]) + move([37, 19], [37, 29]) +
          frame([16, 57], [46, 57]) +
          curve(47, 38, 52, 26, 45, 17)
      },
      triceps: {
        svg: frame([30, 4], [50, 4]) + frame([46, 4], [46, 8]) +
          `<line x1="46" y1="8" x2="38" y2="36" stroke="#52525b" stroke-width="1.6" stroke-dasharray="3 2"/>` +
          head(24, 10) + body([24, 16], [24, 36], [22, 55]) + body([24, 36], [29, 55]) +
          body([24, 20], [28, 30], [37, 38]) + move([33, 39], [42, 37]) +
          frame([12, 57], [42, 57]) +
          arrow(54, 20, 54, 40)
      },
      deadlift: {
        svg: frame([8, 56], [56, 56]) +
          head(42, 15) + body([38, 20], [22, 29], [27, 42], [25, 54]) + body([36, 22], [34, 42]) +
          plate(33, 45, 7) +
          arrow(51, 48, 51, 26)
      },
      core: {
        svg: frame([4, 56], [60, 56]) +
          head(16, 30) + body([30, 53], [21, 46], [17, 37]) + body([30, 53], [41, 41], [50, 53]) +
          body([19, 40], [27, 38]) +
          curve(7, 50, 5, 38, 12, 27)
      },
      calf: {
        svg: frame([22, 4], [22, 56]) + move([22, 13], [40, 13]) + pad(24, 52, 40, 52, 6) +
          head(32, 8) + body([32, 14], [32, 32], [32, 44], [36, 48]) + body([32, 18], [26, 24]) +
          arrow(50, 50, 50, 34)
      },
      generic: {
        svg: frame([10, 32], [54, 32]) + move([16, 22], [16, 42]) + move([48, 22], [48, 42]) +
          move([10, 26], [10, 38]) + move([54, 26], [54, 38])
      }
    };
    this._iconCache = icons;
    return icons;
  },

  /** Marcatore tipo di carico: disco (carico libero) o pacco pesi (selectorized) */
  _equipmentMarker(equipmentType, pos = "tr") {
    const c = this.ICON_COLORS;
    const x = pos === "br" ? 50 : 50;
    const y = pos === "br" ? 50 : 3;
    if (equipmentType === "plate-loaded") {
      return `<g><circle cx="${x + 5.5}" cy="${y + 5.5}" r="5" fill="${c.bg}" stroke="#a1a1aa" stroke-width="1.8"/><circle cx="${x + 5.5}" cy="${y + 5.5}" r="1.5" fill="#a1a1aa"/></g>`;
    }
    if (equipmentType === "selectorized") {
      return `<g fill="#a1a1aa"><rect x="${x + 1}" y="${y + 1}" width="9" height="2.4" rx="1"/><rect x="${x + 1}" y="${y + 4.6}" width="9" height="2.4" rx="1"/><rect x="${x + 1}" y="${y + 8.2}" width="9" height="2.4" rx="1"/></g>`;
    }
    return "";
  },

  /**
   * Icona macchinario/movimento (retrocompatibile con la firma precedente).
   * @param {string} iconType  tipo di movimento (press, row, pulldown, squat, leg-press, ...)
   * @param {number} width
   * @param {number} height
   * @param {string} equipmentType  "plate-loaded" | "selectorized" | undefined
   */
  getMachineIcon(iconType = "press", width = 34, height = 34, equipmentType = "") {
    const icons = this._iconCatalog();
    const icon = icons[iconType] || icons.press;
    const c = this.ICON_COLORS;
    return `<svg class="machine-svg" width="${width}" height="${height}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
      `<rect x="1" y="1" width="62" height="62" rx="11" fill="${c.bg}" stroke="${c.border}" stroke-width="2"/>` +
      icon.svg + this._equipmentMarker(equipmentType, icon.marker || "tr") +
      `</svg>`;
  },

  /** Trova i metadati di catalogo di un esercizio (nome completo, IT, EN o alias) */
  findExerciseMeta(name = "") {
    if (!name || typeof DEFAULT_EXERCISES === "undefined") return null;
    const t = String(name).trim().toLowerCase();
    return DEFAULT_EXERCISES.find(e =>
      e.name.toLowerCase() === t ||
      (e.nameIt && e.nameIt.toLowerCase() === t && !e.brand) ||
      (e.nameEn && e.nameEn.toLowerCase() === t && !e.brand) ||
      (Array.isArray(e.aliases) && e.aliases.some(a => a.toLowerCase() === t))
    ) || null;
  },

  /** Deduce il tipo di movimento dal nome (per esercizi liberi o personalizzati) */
  inferIconType(name = "") {
    const s = String(name).toLowerCase();
    const rules = [
      [/vertical leg press|leg press verticale|vertical.*leg press/, "vertical-leg-press"],
      [/leg press|pressa/, "leg-press"],
      [/belt squat/, "belt-squat"],
      [/leg ext|estension[ei] gamb|quadricip/, "leg-extension"],
      [/(standing|kneeling|in piedi).*(curl|curling)/, "leg-curl-standing"],
      [/(seated|seduto).*(leg curl|leg curling)|(leg curl|leg curling).*(seated|seduto)/, "leg-curl-seated"],
      [/leg curl|leg curling|femoral/, "leg-curl"],
      [/hip thrust|glute bridge|ponte glutei/, "hip-thrust"],
      [/abduct/, "abductor"],
      [/adduct/, "adductor"],
      [/calf|polpacc/, "calf"],
      [/\bdip/, "dip"],
      [/tricep|pushdown|french|skull|tate press|estensioni.*(testa|cavo)|kickback con manubri|dumbbell kickbacks/, "triceps"],
      [/kick ?back|gluteus|glute machine/, "glute-kickback"],
      [/pendulum|hack|squat|affond|lunge|step up|split/, "squat"],
      [/stacco|deadlift|rdl|hyperext|shrug|scrollat|good morning/, "deadlift"],
      [/curl|bicip|bicep|hammer|martello|scott|preacher/, "curl"],
      [/alzate laterali|lateral raise|alzate frontali|front raise|tirate al mento|upright/, "lateral-raise"],
      [/high row/, "high-row"],
      [/pulldown|pull-down|lat machine|lat pull|trazion|pull ?up|chin ?up|dorsy/, "pulldown"],
      [/\brow\b|rowing|rematore|pulley|t-bar/, "row"],
      [/rear|posterior|back deltoid|face pull|reverse pec|90°/, "rear-delt"],
      [/fly|croci|pec deck|pectoral|chest flight|crossover|pullover/, "pec-fly"],
      [/shoulder press|military|lento|overhead press|ohp|arnold|deltoid press/, "shoulder-press"],
      [/inclin/, "incline-press"],
      [/press|panca|bench|push ?up|flession|chest/, "press"],
      [/crunch|plank|addom|core|twist|leg raise|alzate gambe|ruota|rollout|dead bug|mountain/, "core"]
    ];
    for (const [re, type] of rules) {
      if (re.test(s)) return type;
    }
    return null;
  },

  /**
   * Icona da usare ovunque per un esercizio: icona macchinario/movimento se riconosciuto,
   * altrimenti la silhouette anatomica del gruppo muscolare.
   */
  getExerciseIcon(name = "", size = 40, muscleGroup = "") {
    const meta = this.findExerciseMeta(name);
    const iconType = (meta && meta.iconType) || this.inferIconType(name) || (meta ? this.inferIconType(meta.nameEn || meta.nameIt || "") : null);
    if (iconType) {
      return this.getMachineIcon(iconType, size, size, meta ? meta.equipmentType : "");
    }
    const group = muscleGroup || (meta && meta.muscleGroup) || "";
    return this.getSvg(group, Math.round(size * 0.84), size, name);
  },

  /** Elenco tipi di icona disponibili (debug / anteprima) */
  listIconTypes() {
    return Object.keys(this._iconCatalog());
  }
};
