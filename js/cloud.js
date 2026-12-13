/**
 * Cloud - Adattatore Supabase per profili, amicizie e feed condiviso.
 * Rimane completamente inattivo (nessuna richiesta di rete) finché
 * js/cloud-config.js non contiene URL e chiave anon del progetto.
 *
 * Accesso con email + password, tutto dentro l'app: su iPhone la PWA installata
 * ha uno storage separato da Safari, quindi un "magic link" aprirebbe Safari e non l'app.
 * (Con il servizio email gratuito di Supabase i modelli email non sono modificabili,
 * quindi non si può usare il codice a 6 cifre.)
 */

const Cloud = {
  SDK_URL: "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js",
  client: null,
  user: null,
  profile: null,
  ready: false,
  listeners: [],

  config() {
    return window.HEVY_CLOUD_CONFIG || {};
  },

  isConfigured() {
    const c = this.config();
    return !!(c.supabaseUrl && c.supabaseAnonKey);
  },

  isLoggedIn() {
    return !!this.user;
  },

  onChange(fn) {
    this.listeners.push(fn);
  },

  emit() {
    this.listeners.forEach(fn => {
      try { fn(); } catch (e) { console.warn(e); }
    });
  },

  loadSdk() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = this.SDK_URL;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Impossibile caricare Supabase (sei offline?)"));
      document.head.appendChild(s);
    });
  },

  async init() {
    if (!this.isConfigured() || this.ready) return;
    try {
      await this.loadSdk();
      const c = this.config();
      this.client = window.supabase.createClient(c.supabaseUrl, c.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: "hevy_cloud_auth_v1" }
      });
      const { data } = await this.client.auth.getSession();
      this.user = data && data.session ? data.session.user : null;
      if (this.user) await this.loadProfile();
      this.client.auth.onAuthStateChange(async (_event, session) => {
        this.user = session ? session.user : null;
        this.profile = null;
        if (this.user) await this.loadProfile();
        this.emit();
      });
      this.ready = true;
      this.emit();
    } catch (e) {
      console.warn("Cloud non disponibile:", e);
      this.initError = e.message || "Server non raggiungibile";
      this.emit();
    }
  },

  check(res) {
    if (res && res.error) throw new Error(res.error.message || "Errore server");
    return res ? res.data : null;
  },

  // ---------- Autenticazione ----------
  async signIn(email, password) {
    this.check(await this.client.auth.signInWithPassword({ email, password }));
  },

  /** Crea l'account. Ritorna true se l'utente è già dentro, false se deve confermare l'email */
  async signUp(email, password) {
    if (String(password || "").length < 6) throw new Error("La password deve avere almeno 6 caratteri.");
    const data = this.check(await this.client.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin + window.location.pathname }
    }));
    return !!(data && data.session);
  },

  async signOut() {
    await this.client.auth.signOut();
    this.user = null;
    this.profile = null;
    this.emit();
  },

  // ---------- Profilo ----------
  async loadProfile() {
    const res = await this.client.from("profiles").select("id, username, display_name").eq("id", this.user.id).maybeSingle();
    this.profile = this.check(res);
    return this.profile;
  },

  async saveProfile(username, displayName) {
    const u = String(username || "").trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(u)) {
      throw new Error("Username: 3-20 caratteri, solo lettere minuscole, numeri e _");
    }
    const res = await this.client.from("profiles")
      .upsert({ id: this.user.id, username: u, display_name: String(displayName || "").slice(0, 40) })
      .select("id, username, display_name").single();
    this.profile = this.check(res);
    this.emit();
    return this.profile;
  },

  // ---------- Amicizie ----------
  async sendFriendRequest(username) {
    const u = String(username || "").trim().toLowerCase().replace(/^@/, "");
    const target = this.check(await this.client.from("profiles").select("id, username").eq("username", u).maybeSingle());
    if (!target) throw new Error(`Nessun utente "@${u}"`);
    if (target.id === this.user.id) throw new Error("Non puoi aggiungere te stesso.");
    this.check(await this.client.from("friendships").insert({ requester: this.user.id, addressee: target.id }));
    return target;
  },

  async listFriendships() {
    const res = await this.client.from("friendships")
      .select("id, status, requester, addressee, created_at, requester_profile:profiles!friendships_requester_fkey(username, display_name), addressee_profile:profiles!friendships_addressee_fkey(username, display_name)")
      .order("created_at", { ascending: false });
    const rows = this.check(res) || [];
    const me = this.user.id;
    return rows.map(r => {
      const outgoing = r.requester === me;
      const other = outgoing ? r.addressee_profile : r.requester_profile;
      return { id: r.id, status: r.status, outgoing, username: other ? other.username : "?", displayName: other ? other.display_name : "" };
    });
  },

  async acceptFriend(id) {
    this.check(await this.client.from("friendships").update({ status: "accepted" }).eq("id", id));
  },

  async removeFriendship(id) {
    this.check(await this.client.from("friendships").delete().eq("id", id));
  },

  // ---------- Feed condiviso ----------
  async publish(kind, title, payload) {
    this.check(await this.client.from("shared_items").insert({ owner: this.user.id, kind, title: String(title).slice(0, 140), payload }));
  },

  async feed(limit = 30) {
    const res = await this.client.from("shared_items")
      .select("id, kind, title, payload, created_at, owner, owner_profile:profiles!shared_items_owner_fkey(username, display_name)")
      .neq("owner", this.user.id)
      .order("created_at", { ascending: false })
      .limit(limit);
    return this.check(res) || [];
  }
};
