/**
 * ShareCodec - Condivisione di schede e allenamenti tramite link o codice
 * (funziona senza account e senza backend).
 *
 * Formato del codice:  "z" + base64url(deflate-raw(JSON))   (browser moderni)
 *                      "j" + base64url(JSON UTF-8)          (fallback)
 * Il link è:  <url dell'app>#share=<codice>
 * Il frammento (#...) non viene mai inviato al server: i dati restano tra te e il destinatario.
 */

const ShareCodec = {
  VERSION: 1,
  MAX_EXERCISES: 40,
  MAX_SETS: 20,

  // ---------- base64url ----------
  bytesToB64url(bytes) {
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  },

  b64urlToBytes(str) {
    let b64 = str.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  },

  async streamBytes(bytes, transform) {
    const stream = new Blob([bytes]).stream().pipeThrough(transform);
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  },

  // ---------- encode / decode ----------
  async encode(payload) {
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    if (typeof CompressionStream !== "undefined") {
      try {
        const zipped = await this.streamBytes(bytes, new CompressionStream("deflate-raw"));
        return "z" + this.bytesToB64url(zipped);
      } catch (e) {
        // fallback sotto
      }
    }
    return "j" + this.bytesToB64url(bytes);
  },

  async decode(code) {
    const clean = String(code || "").trim();
    if (clean.length < 2) throw new Error("Codice vuoto o troppo corto.");
    const kind = clean[0];
    const bytes = this.b64urlToBytes(clean.slice(1));
    let jsonBytes;
    if (kind === "z") {
      if (typeof DecompressionStream === "undefined") {
        throw new Error("Questo browser non supporta i codici compressi. Aggiorna iOS/Safari.");
      }
      jsonBytes = await this.streamBytes(bytes, new DecompressionStream("deflate-raw"));
    } else if (kind === "j") {
      jsonBytes = bytes;
    } else {
      throw new Error("Formato codice non riconosciuto.");
    }
    const obj = JSON.parse(new TextDecoder().decode(jsonBytes));
    return this.sanitize(obj);
  },

  /** Estrae il codice da un link completo, da "#share=..." o dal solo codice incollato */
  extractCode(text) {
    const t = String(text || "").trim();
    if (!t) return "";
    const m = t.match(/[#&?]share=([A-Za-z0-9_-]+)/);
    if (m) return m[1];
    const raw = t.replace(/\s+/g, "");
    return /^[zj][A-Za-z0-9_-]+$/.test(raw) ? raw : "";
  },

  buildLink(code) {
    const base = window.location.origin + window.location.pathname;
    return `${base}#share=${code}`;
  },

  // ---------- payload builders ----------
  num(v, max = 10000) {
    const n = Number(v);
    if (!isFinite(n)) return 0;
    return Math.max(0, Math.min(max, Math.round(n * 100) / 100));
  },

  str(v, max = 120) {
    return String(v == null ? "" : v).slice(0, max);
  },

  buildRoutinePayload(routine, senderName = "") {
    return {
      k: "r",
      v: this.VERSION,
      n: this.str(routine.name),
      d: this.str(routine.description || "", 200),
      by: this.str(senderName, 40),
      e: (routine.exercises || []).slice(0, this.MAX_EXERCISES).map(ex => ({
        n: this.str(ex.name, 160),
        r: this.num(ex.restSeconds || 90, 900),
        no: this.str(ex.notes || "", 200),
        s: (ex.sets || []).slice(0, this.MAX_SETS).map(s => [this.num(s.weight), this.num(s.reps, 1000)])
      }))
    };
  },

  buildWorkoutPayload(session, senderName = "") {
    return {
      k: "w",
      v: this.VERSION,
      n: this.str(session.routineName || "Allenamento"),
      by: this.str(senderName, 40),
      dt: this.str(session.date || new Date().toISOString(), 40),
      du: this.num(session.durationMinutes || 0, 1000),
      vol: this.num(session.totalVolumeKg || 0, 10000000),
      e: (session.exercises || []).slice(0, this.MAX_EXERCISES).map(ex => ({
        n: this.str(ex.name, 160),
        no: this.str(ex.notes || "", 200),
        s: (ex.sets || []).slice(0, this.MAX_SETS).map(s => [this.num(s.weight), this.num(s.reps, 1000), s.completed ? 1 : 0])
      }))
    };
  },

  /** Valida e ripulisce un payload ricevuto (può arrivare da chiunque) */
  sanitize(obj) {
    if (!obj || typeof obj !== "object" || (obj.k !== "r" && obj.k !== "w") || !Array.isArray(obj.e)) {
      throw new Error("Il codice non contiene una scheda o un allenamento valido.");
    }
    const isWorkout = obj.k === "w";
    return {
      k: obj.k,
      v: Number(obj.v) || 1,
      n: this.str(obj.n || (isWorkout ? "Allenamento condiviso" : "Scheda condivisa")),
      d: this.str(obj.d || "", 200),
      by: this.str(obj.by || "", 40),
      dt: isWorkout ? this.str(obj.dt || "", 40) : "",
      du: isWorkout ? this.num(obj.du, 1000) : 0,
      vol: isWorkout ? this.num(obj.vol, 10000000) : 0,
      e: obj.e.slice(0, this.MAX_EXERCISES).filter(ex => ex && ex.n).map(ex => ({
        n: this.str(ex.n, 160),
        r: this.num(ex.r || 0, 900),
        no: this.str(ex.no || "", 200),
        s: (Array.isArray(ex.s) ? ex.s : []).slice(0, this.MAX_SETS).map(s => (Array.isArray(s) ? [
          this.num(s[0]), this.num(s[1], 1000), s[2] ? 1 : 0
        ] : [0, 0, 0]))
      }))
    };
  },

  /** Converte un payload (scheda o allenamento) in una nuova routine locale */
  payloadToRoutine(payload) {
    const stamp = Date.now();
    const isWorkout = payload.k === "w";
    const suffix = payload.by ? ` (da ${payload.by})` : "";
    return {
      id: "routine_" + stamp,
      name: `${payload.n}${suffix}`.slice(0, 140),
      description: payload.d || (isWorkout ? "Importata da un allenamento condiviso" : "Scheda condivisa"),
      updatedAt: new Date().toISOString(),
      exercises: payload.e.map((ex, i) => {
        const meta = (typeof Anatomy !== "undefined") ? Anatomy.findExerciseMeta(ex.n) : null;
        let sets = ex.s;
        if (isWorkout) {
          const done = ex.s.filter(s => s[2]);
          sets = done.length ? done : ex.s;
        }
        if (!sets.length) sets = [[0, 10]];
        return {
          id: `ex_${stamp}_${i}`,
          name: ex.n,
          notes: ex.no || "",
          restSeconds: ex.r || (meta && meta.defaultRest) || 90,
          sets: sets.map(s => ({ weight: s[0], reps: s[1] }))
        };
      })
    };
  }
};
