/*!
 * Mii Plaza
 * ---------
 * Visitors save the Mii they make in the Mii Editor, and everyone's Miis walk
 * around a shared plaza together.
 *
 * HOW IT WORKS
 *   The My Mii tab runs the classic Mii Editor right here (miicreator/creator.js,
 *   the same editor as miicreator.html). The page always knows the Mii being
 *   edited, so visitors just press Save. A Mii is a long code; we save the code,
 *   and a free Mii picture service draws the Mii from it.
 *
 * WHAT'S IN THIS FILE (top to bottom)
 *   1. Settings and the things Miis say
 *   2. Small helpers
 *   3. Reading Mii codes (birthday, colors, name...)   <- you shouldn't need to touch this
 *   4. Loading Mii pictures
 *   5. Saving Miis (online with Supabase, or offline in this browser)
 *   6. Miis in the plaza: walking, turning, blinking, saying hi, dancing
 *   7. The page itself: tabs, the My Mii tab, the plaza, profile cards
 *
 * DISCUSSION BOARD
 *   Posts from the Cbox board are stored in the "board_lines" table (see
 *   cbox-webhook.ts and admin.html). A Mii whose name matches a post's speaker
 *   (ignoring capitals, spaces and symbols) says that post in a speech bubble.
 *   Moderate, hide, reorder or reassign lines on admin.html.
 *
 * DANCING
 *   Miis sometimes break into a dance on their own, and every so often the
 *   whole plaza has a dance party. Miis do Milo's dances: the same moves as
 *   milodance.html, loaded from milodance/js/moves.js and combos.js. A Mii
 *   picture can't bend its arms, so they come across as Milo's bounce, sway,
 *   lean, slide and spin. If those files can't load, Miis use the simpler
 *   dances in MII_DANCES below (CSS animations in avatar-lobby.css).
 *
 * 3D MIIS AND MILO
 *   Every Mii gets a 3D body built on a copy of Milo's skeleton, so they dance
 *   every Milo move, combo and animation clip, arms and legs included. Their
 *   own Mii picture is the head (so blinks and smiles still show). Milo himself
 *   drops into the plaza too. All of it is drawn by milodance/js/plaza-3d.js on
 *   one see-through 3D layer; lobby.html needs its "importmap" script for this.
 *   miis3d: false in config.js brings back the flat Mii pictures; miloInPlaza:
 *   false leaves Milo out. Without 3D graphics the plaza uses the pictures.
 *
 * LIKE THE MII CHANNEL
 *   Point at a Mii and it turns to look at you and shows its name. Grab a Mii
 *   and drag it somewhere (it dangles, then drops with a bounce). "Line up"
 *   sorts everyone into rows by favorite color, gender, birthday, name, height
 *   or build; "Mingle" lets them wander again. Zoom in and out with − / +.
 *
 * EASY THINGS TO CHANGE: search this file for "EASY TO CHANGE".
 * Keys, title and links go in config.js, and colors in avatar-lobby.css.
 */
(function () {
  'use strict';

  /* ======================= 1. SETTINGS ======================= */
  // Default settings. Don't edit them here: anything in config.js overrides these.
  const CFG = Object.assign({
    supabaseUrl: '',
    supabaseAnonKey: '',
    table: 'miis',
    maxInLobby: 40,
    title: 'Plaza',
    creatorFile: '/miicreator/creator.js',   // the Mii editor (from the Mii Creator page)
    renderUrl: 'https://mii-unsecure.ariankordi.net/miis/image.png',
    clickSound: '/assets/audios/click.wav',   // played when hovering buttons, like the rest of the site
    boardTable: 'board_lines',
    // EASY TO CHANGE: how chatty Miis are with board posts (0 = never, 1 = every time they stop).
    boardChance: 0.3,
    // EASY TO CHANGE: dancing.
    danceChance: 0.12,        // chance a Mii starts dancing when it stops to think (0 = never)
    danceSeconds: [4, 9],     // how long a solo dance lasts (random in this range)
    partyEvery: [70, 160],    // seconds between plaza-wide dance parties ([0, 0] = no parties)
    partySeconds: 12,         // how long a party lasts
    partyButton: true,        // show a "Dance!" button that starts a party
    // Milo's dances (from the Dance Milo Dance page). Paths are from the site root.
    miloMovesFile: '/milodance/js/moves.js',
    miloCombosFile: '/milodance/js/combos.js',
    miloShare: 0.75,          // share of dances that are Milo's (the rest are the simple CSS ones)
    miloSkip: ['idle', 'run', 'around'],  // Milo moves Miis never do
    danceBpm: [96, 128],      // tempo range for Mii dances (beats per minute)
    firstPartyAfter: 25,      // seconds after opening the plaza until the first party (0 = use partyEvery)
    // Milo in the plaza (the 3D dancing dog)
    miloInPlaza: true,
    miloName: 'Milo',
    stageFile: '/milodance/js/plaza-3d.js',
    miis3d: false,            // true = 3D Mii bodies that dance like Milo; false = the Mii pictures
    scene: 'clouds',          // the plaza's look: 'clouds' (your cloud picture + white Wii floor) or 'sky' (the older drawn sky and tiles)
    skyImage: '/assets/images/sky.jpg',
    floor: 'grass',           // scene 'clouds' floor: 'grass', 'checker', 'tiles', 'glass' or 'platform'
    floorImage: '/assets/images/grass.jpg',   // the picture used for the 'grass' floor   // the picture behind the plaza (scene 'clouds')
    namesOnHover: true,       // true = like the Mii Channel, names only show when you point at a Mii (yours always shows)
    musicUrl: '',             // optional background music: a sound file on your site, e.g. '/assets/audios/plaza.mp3'
    zoomLevels: [1, 1.35, 1.75],
    // EASY TO CHANGE: the camera, like the Wii's Mii Channel (looking down at the plaza from above).
    horizon: 0.36,            // how much of the plaza is sky (smaller = less sky, camera looking down more)
    heldScale: 1.9,           // how much bigger a Mii gets when you pick it up (it comes up close to you)
    sleepAfter: 75,           // seconds with nobody touching the plaza before Miis start dozing off (0 = never)
    headSize: 62,             // size of the Mii head picture on a 3D body, in pixels
    headType: 'face_only',    // head picture without the collar ('face' = with the collar)
    headResolution: 256,      // sharpness of the head picture (pixels per angle)
    miloDanceChance: 0.45,    // chance Milo dances when he stops (he's a dancer)
    miloSays: ['woof!', 'arf!', '♪', 'let\'s dance!', '*wags tail*'],
  }, window.AVATAR_LOBBY_CONFIG || {});

  // The 12 Wii favorite colors, in the order Mii data stores them.
  const FAV = ['#D21E14', '#FF6E19', '#FFD820', '#78D220', '#007830', '#0A48B4', '#3CAADE', '#F55A7D', '#7328AD', '#483818', '#E0E0E0', '#181814'];
  // EASY TO CHANGE: what Miis say. EMOTES are random thoughts; GREETS and REPLIES
  // are used when two Miis meet. Add or remove any words.
  const EMOTES = ['♪', 'hehe', 'lol', '…', '!?', '♡', 'zzz', 'la la ♪', 'hmm', '!'];
  const GREETS = ['hi!', 'hey!', 'hello!', 'yo!', 'hiya!', 'howdy!'];
  const REPLIES = ['hi!!', 'hey there', 'hello!', 'sup', 'hiya!', 'oh, hi!'];

  // EASY TO CHANGE: the dances Miis do. To add one, copy a line and change it.
  //   css    the CSS animation for the body (see "MII DANCES" in avatar-lobby.css)
  //   beat   seconds per beat (smaller = faster)
  //   turn   how the Mii turns while dancing:
  //            'front' faces you · 'spin' turns all the way round · 'look' looks left and right
  //            'sides' turns from side to side · 'glide' faces one way and slides the other (moonwalk)
  //   party  false = never used for dance parties
  const MII_DANCES = [
    { name: 'bounce',   css: 'al-dance-bounce', beat: 0.42, turn: 'front' },
    { name: 'sway',     css: 'al-dance-sway',   beat: 0.6,  turn: 'look' },
    { name: 'spin',     css: 'al-dance-bounce', beat: 0.38, turn: 'spin' },
    { name: 'twist',    css: 'al-dance-twist',  beat: 0.34, turn: 'sides' },
    { name: 'jump',     css: 'al-dance-jump',   beat: 0.48, turn: 'front' },
    { name: 'wobble',   css: 'al-dance-wobble', beat: 0.5,  turn: 'front' },
    { name: 'moonwalk', css: 'al-dance-glide',  beat: 0.5,  turn: 'glide', party: false },
  ];
  const DANCE_SAYS = ['♪', '♪♪', 'la la ♪', 'woo!', 'dance!', '♫'];

  /* ---- Milo's dances ----
     Loaded from the Dance Milo Dance files so both pages share one set of moves.
     Each move gives a pose for the current beat; miloTransform() turns the parts a
     flat Mii picture can show (hips up/down and sideways, leaning, knee bends,
     turning, spinning) into a CSS transform. */
  const MILO = { moves: null, rest: null, makeCombo: null, names: [] };
  async function loadMilo() {
    try {
      const abs = (f) => new URL(f, location.href).href;
      const m = await import(abs(CFG.miloMovesFile));
      MILO.moves = m.MOVES; MILO.rest = m.REST_POSE;
      MILO.names = Object.keys(m.MOVES).filter((n) => !CFG.miloSkip.includes(n) && m.MOVES[n].length);
      console.info(`[mii-plaza] Milo's dances loaded (${MILO.names.length} moves)`);
      try { MILO.makeCombo = (await import(abs(CFG.miloCombosFile))).makeCombo; } catch (e) { /* combos are optional */ }
    } catch (err) {
      console.warn('[mii-plaza] Milo dances unavailable, using the simple ones:', err.message || err);
    }
  }
  const COMBO_GENRES = ['pop', 'electronic', 'hiphop', 'latin', 'funk', 'rock', 'rnb'];
  // A random Milo dance: { name, fn, bpm }, or null if Milo's moves didn't load.
  function miloDance() {
    if (!MILO.names.length) return null;
    const [lo, hi] = CFG.danceBpm, bpm = lo + Math.random() * (hi - lo);
    if (MILO.makeCombo && Math.random() < 0.3) {
      const c = MILO.makeCombo(pick(COMBO_GENRES), 1 + Math.random() * 2);
      return { name: c.name, fn: c.fn, bpm };
    }
    const name = pick(MILO.names);
    return { name, fn: MILO.moves[name], bpm, mirror: Math.random() < 0.5 };
  }
  // EASY TO CHANGE: how big Milo's moves look on a Mii (pixels per unit, and limits).
  const MILO_PX = 34, MILO_MAX_LEAN = 28, MILO_GROOVE = 6;
  // p = Milo's pose, R = his rest pose, ph = beat phase. Only the parts a flat picture can show are used.
  function miloTransform(p, R, mirror, ph) {
    const d = (k) => (p[k] ?? R[k]) - R[k], m = mirror ? -1 : 1;
    const hy = d('hy'), onBeat = Math.max(0, Math.sin(ph));
    const x = clamp(d('hx') * MILO_PX * m, -30, 30);
    const y = (hy > 0 ? -hy * MILO_PX : 0) - onBeat * MILO_GROOVE;          // jumps go up, plus a groove bounce
    let sy = hy < 0 ? 1 + Math.max(-0.22, hy * 0.16) : 1;                   // crouches squash
    sy *= 1 - Math.min(1.5, Math.max(0, (d('kR') + d('kL')) / 2)) * 0.06;   // knee bends
    sy *= 1 - clamp(d('srx'), -0.3, 0.5) * 0.2;                             // bending forward
    sy *= 1 + clamp((d('aRu') + d('aLu')) / 2, -0.5, 2) * 0.03;             // arms up: reach
    sy *= 1 - onBeat * 0.02;
    const sx = 1 + (1 - sy) * 0.7;
    const lean = clamp((d('hrz') + d('srz') * 0.8 + d('hdz') * 0.4) * 120 * m + (d('aRu') - d('aLu')) * 5 * m, -MILO_MAX_LEAN, MILO_MAX_LEAN);
    const skew = clamp(d('sry') * 22 * m, -12, 12);
    return `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${lean.toFixed(1)}deg) skewX(${skew.toFixed(1)}deg) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
  }


  /* ======================= 2. SMALL HELPERS ======================= */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  // Restart a one-shot CSS animation class.
  const replay = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  // Find the Mii code (148 letters/numbers) inside whatever was pasted, usually the
  // full Mii URL, and fix any impossible values in it.
  function parseMii(text) {
    const m = String(text || '').match(/[0-9a-fA-F]{148}/);
    return m ? repairMii(m[0].toLowerCase()) : null;
  }

  /* ---- Wii sounds ----
     Hovering a button plays the site's click.wav (same as the homepage and
     the Mii page); clicking plays a soft "select" blip; tapping a Mii plays a
     little two-note pop. Browsers only allow sound after the first click. */
  const Sfx = (() => {
    let ctx = null, unlocked = false, clickOk = !!CFG.clickSound;
    const click = CFG.clickSound ? new Audio(CFG.clickSound) : null;
    if (click) { click.preload = 'auto'; click.addEventListener('error', () => { clickOk = false; }); }
    addEventListener('pointerdown', () => { unlocked = true; }, { capture: true });
    function tone(f1, f2, dur, vol, delay) {
      if (!unlocked) return;
      try {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        const t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
      } catch (e) { /* no sound, no problem */ }
    }
    return {
      hover() {
        if (clickOk && click.readyState >= 2) { click.currentTime = 0; click.play().catch(() => {}); }
        else tone(1500, 1900, 0.04, 0.04);
      },
      select() { tone(620, 930, 0.09, 0.07); },
      pop() { tone(700, 900, 0.07, 0.06); tone(1050, 1350, 0.08, 0.05, 0.07); },
      party() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f * 1.01, 0.12, 0.05, i * 0.09)); },
      drop() { tone(1400, 380, 0.55, 0.05); tone(160, 90, 0.18, 0.09, 0.55); },
    };
  })();

  // Names are matched loosely: "Milo", "milo " and "MILO!" all count as the same Mii.
  const normName = (n) => String(n || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const cleanLine = (t) => String(t || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);

  /* ======================= 3. READING MII CODES ======================= */
  // You shouldn't need to touch this section. It reads and fixes the Mii data.
  /*
   * Wii Mii data is 74 bytes; each field is a run of bits, most significant first.
   * The Mii Editor's randomizer can produce values a real Mii can't have (a mole
   * size of 15, February 30th...) and the renderer rejects those, so repairMii
   * clamps every field into its valid range: [startBit, width, min, max].
   */
  const MII_FIELDS = [
    [11, 4, 0, 11], [176, 8, 0, 127], [184, 8, 0, 127],                                  // favorite color, height, weight
    [259, 3, 0, 5], [262, 4, 0, 11], [272, 7, 0, 71],                                    // skin, face features, hair
    [288, 5, 0, 23], [294, 4, 0, 11], [307, 4, 0, 8], [311, 5, 3, 18], [316, 4, 0, 12],  // eyebrows
    [320, 6, 0, 47], [328, 3, 0, 7], [331, 5, 0, 18], [336, 3, 0, 5], [340, 3, 0, 7], [343, 4, 0, 12], // eyes
    [352, 4, 0, 11], [356, 4, 0, 8], [360, 5, 0, 18],                                    // nose
    [368, 5, 0, 23], [373, 2, 0, 2], [375, 4, 0, 8], [379, 5, 0, 18],                    // mouth
    [384, 4, 0, 8], [388, 3, 0, 5], [392, 3, 0, 7], [395, 5, 0, 20],                     // glasses
    [407, 4, 0, 8], [411, 5, 0, 16], [417, 4, 0, 8], [421, 5, 0, 30], [426, 5, 0, 16],   // mustache, mole
  ];
  const DAYS = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const toBytes = (hex) => hex.match(/../g).map((h) => parseInt(h, 16));
  const getBits = (b, start, w) => {
    let v = 0;
    for (let i = start; i < start + w; i++) v = (v << 1) | ((b[i >> 3] >> (7 - (i & 7))) & 1);
    return v;
  };
  const setBits = (b, start, w, v) => {
    for (let i = start + w - 1; i >= start; i--, v >>= 1) {
      const mask = 1 << (7 - (i & 7));
      b[i >> 3] = v & 1 ? b[i >> 3] | mask : b[i >> 3] & ~mask;
    }
  };
  // Names are 10 UTF-16 characters: the nickname at byte 2, the creator at byte 54.
  const readName = (b, from) => {
    let s = '';
    for (let i = from; i < from + 20; i += 2) {
      const c = (b[i] << 8) | b[i + 1];
      if (!c) break;
      s += String.fromCharCode(c);
    }
    return cleanName(s);
  };

  function repairMii(hex) {
    const b = toBytes(hex);
    for (const [start, w, min, max] of MII_FIELDS) {
      const v = getBits(b, start, w);
      if (v < min || v > max) setBits(b, start, w, clamp(v, min, max));
    }
    // Birthday (month bits 2-5, day bits 6-10): either both unset or a real date.
    const month = getBits(b, 2, 4), day = getBits(b, 6, 5);
    if (!((!month && !day) || (month >= 1 && month <= 12 && day >= 1 && day <= DAYS[month]))) {
      setBits(b, 2, 4, 0); setBits(b, 6, 5, 0);
    }
    return b.map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  const isMii = (hex) => typeof hex === 'string' && /^[0-9a-f]{148}$/.test(hex);
  const miiName = (hex) => readName(toBytes(hex), 2);

  // Profile info stored inside the Mii data itself.
  // Names shown on the profile card for each favorite color.
  const COLOR_NAMES = ['Red', 'Orange', 'Yellow', 'Lime', 'Green', 'Blue', 'Light blue', 'Pink', 'Purple', 'Brown', 'White', 'Black'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function miiInfo(hex) {
    const b = toBytes(hex);
    const month = getBits(b, 2, 4), day = getBits(b, 6, 5), color = getBits(b, 11, 4) % 12;
    return {
      gender: getBits(b, 1, 1) ? 'Female' : 'Male',
      birthday: month >= 1 && month <= 12 && day ? `${MONTHS[month - 1]} ${day}` : '',
      color: FAV[color],
      colorName: COLOR_NAMES[color],
      height: getBits(b, 176, 8) / 127,
      weight: getBits(b, 184, 8) / 127,
      creator: readName(b, 54),
      skin: getBits(b, 259, 3),
    };
  }
  // "just now", "5 min ago", "2 days ago": used for "Last in plaza".
  function timeAgo(iso) {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (!isFinite(s)) return '';
    if (s < 90) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' hours ago';
    const d = Math.round(s / 86400);
    return d === 1 ? 'yesterday' : d + ' days ago';
  }

  // Clean up names and bios before showing them: remove hidden characters and
  // extra spaces, and cut them to length.
  // EASY TO CHANGE: BIO_MAX is the longest a bio can be. If you change it, also
  // change maxlength="80" in the page HTML below and the limit in supabase-setup.sql.
  const BIO_MAX = 80;
  function cleanBio(t) {
    return String(t || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, BIO_MAX);
  }
  function cleanName(n) {
    return String(n || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 16);
  }
  const faceUrl = (hex) => `${CFG.renderUrl}?data=${hex}&type=face&width=270`;

  /* ======================= 4. LOADING MII PICTURES ======================= */
  // The Mii picture service is sometimes slow or briefly down, so retry an image
  // a few times before giving up.
  function loadWithRetry(img, url, onFail) {
    let tries = 0;
    img.onerror = () => {
      if (img.dataset.url !== url) return;  // a newer image replaced this one
      if (++tries <= 3) setTimeout(() => { if (img.dataset.url === url) img.src = url + '&retry=' + tries; }, 1200 * tries);
      else if (onFail) onFail();
    };
    img.dataset.url = url;
    img.src = url;
  }

  /* ======================= 5. SAVING MIIS ======================= */
  // Two ways to save, with the same functions (loadMine, loadAll, save, subscribe):
  //   supabaseStore: online, shared with every visitor (needs the keys in config.js)
  //   localStore:    offline demo, saved only in this browser
  // Loads the Supabase library from the internet only when it's needed.
  function loadScript(src) {
    return new Promise((res, rej) => {
      const el = document.createElement('script');
      el.src = src; el.async = true;
      el.onload = res; el.onerror = () => rej(new Error('Could not load ' + src));
      document.head.appendChild(el);
    });
  }

  // Online saving. Each browser gets an anonymous login. A browser controls its
  // own Mii, or (after typing in a link code) the Mii from another device, so one
  // person keeps one Mii everywhere. See "ONE MII ON ALL YOUR DEVICES" in the SQL.
  async function supabaseStore() {
    if (!window.supabase) await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
    const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey);
    let { data: { session } } = await sb.auth.getSession();
    if (!session) {
      const r = await sb.auth.signInAnonymously();
      if (r.error) throw r.error;
      session = r.data.session;
    }
    const uid = session.user.id, T = CFG.table, COLS = 'id,name,mii,bio,updated_at';
    // Which Mii this browser controls (its own, or a linked one).
    let myMii = uid, canLink = false;
    try {
      const r = await sb.rpc('my_mii_id');
      if (!r.error && r.data) { myMii = r.data; canLink = true; }
    } catch (e) { /* older database setup: no linking */ }
    const store = {
      mode: 'online',
      myId: myMii,
      canLink,
      async loadMine() {
        const { data, error } = await sb.from(T).select(COLS).eq('id', store.myId).maybeSingle();
        if (error) throw error;
        return data;
      },
      async loadAll() {
        const { data, error } = await sb.from(T).select(COLS)
          .order('updated_at', { ascending: false }).limit(CFG.maxInLobby);
        if (error) throw error;
        return data || [];
      },
      async save(name, mii, bio) {
        const row = { name, mii, bio: bio || '', updated_at: new Date().toISOString() };
        // Update the Mii if it exists, otherwise create it.
        const up = await sb.from(T).update(row).eq('id', store.myId).select('id');
        if (up.error) throw up.error;
        if (!up.data || !up.data.length) {
          const { error } = await sb.from(T).insert({ id: store.myId, ...row });
          if (error) throw error;
        }
      },
      // On the device that has the Mii: a code for the other device (good for 15 minutes).
      async makeLinkCode() {
        const { data, error } = await sb.rpc('make_link_code');
        if (error) throw error;
        return data;
      },
      // On the other device: use the Mii that the code belongs to.
      async useLinkCode(code) {
        const { data, error } = await sb.rpc('use_link_code', { c: code });
        if (error) throw error;
        store.myId = data;
        return data;
      },
      // Board posts (only the ones not hidden by the admin), in the admin's order.
      async loadBoard() {
        const { data, error } = await sb.from(CFG.boardTable).select('speaker,text,position')
          .eq('hidden', false).order('position', { ascending: true }).limit(2000);
        if (error) throw error;
        return data || [];
      },
      subscribe(cb) {
        sb.channel('al-' + T)
          .on('postgres_changes', { event: '*', schema: 'public', table: T }, () => cb())
          .on('postgres_changes', { event: '*', schema: 'public', table: CFG.boardTable }, () => cb())
          .subscribe();
        setInterval(cb, 30000);
      },
    };
    return store;
  }

  // Offline saving in this browser (used when there are no Supabase keys).
  function localStore() {
    const K = 'al_local_miis', KID = 'al_local_id';
    let id = localStorage.getItem(KID);
    if (!id) {
      id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'u' + Math.random().toString(36).slice(2);
      localStorage.setItem(KID, id);
    }
    const read = () => { try { return JSON.parse(localStorage.getItem(K) || '[]'); } catch (e) { return []; } };
    const write = (a) => localStorage.setItem(K, JSON.stringify(a));
    return {
      mode: 'local',
      myId: id,
      async loadMine() { return read().find((r) => r.id === id) || null; },
      async loadAll() {
        return read().sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || '')).slice(0, CFG.maxInLobby);
      },
      async save(name, mii, bio) {
        const all = read().filter((r) => r.id !== id);
        all.push({ id, name, mii, bio: bio || '', updated_at: new Date().toISOString() });
        write(all);
      },
      async loadBoard() {
        let rows = [];
        try { rows = JSON.parse(localStorage.getItem('al_local_board') || '[]'); } catch (e) {}
        return rows.filter((r) => r && !r.hidden).sort((a, b) => a.position - b.position);
      },
      subscribe(cb) { window.addEventListener('storage', (e) => { if (e.key === K || e.key === 'al_local_board') cb(); }); },
    };
  }

  /* ======================= 6. MIIS IN THE PLAZA ======================= */
  // Each Mii in the plaza is an "Actor". Positions are stored as fractions
  // (nx, ny from 0 to 1) so the plaza works at any size: ny 0 is the horizon,
  // ny 1 is the front edge. update() runs about 60 times a second.
  // Each Mii is drawn as a vertical strip of 8 views, turning 45° per frame:
  // 0 front, 2 facing right, 4 back, 6 facing left.
  const SPRITE_W = 80, SPRITE_H = 136, FRAMES = 8;
  const stripUrl = (hex, expr, width) =>
    `${CFG.renderUrl}?data=${hex}&type=all_body&width=${width || 200}&instanceCount=${FRAMES}&instanceRotationMode=model` +
    (expr ? `&expression=${expr}` : '');
  // Just the head, from the same 8 angles (used on the 3D bodies). "face_only" is the head
  // without the shirt collar that the portrait picture has, so it sits cleanly on the 3D body.
  const headStripUrl = (hex, expr, type) =>
    `${CFG.renderUrl}?data=${hex}&type=${type || CFG.headType}&width=${CFG.headResolution}&instanceCount=${FRAMES}&instanceRotationMode=model` +
    (expr ? `&expression=${expr}` : '');
  // How big a Mii looks: smaller far away (ny 0), bigger up close (ny 1).
  const depthScale = (ny) => 0.42 + 0.83 * ny;

  // On the round platform (scene 'clouds') everyone stays inside its circle.
  const spot = (nx, ny) => {
    nx = clamp(nx, 0, 1); ny = clamp(ny, 0, 1);
    if (CFG.scene !== 'clouds' || CFG.floor !== 'platform') return [nx, ny];
    const dx = nx - 0.5, dy = ny - 0.5, r = Math.hypot(dx, dy) / 0.5;
    return r <= 1 ? [nx, ny] : [0.5 + dx / r, 0.5 + dy / r];
  };

  // Screen direction -> frame. dy > 0 means walking toward the viewer.
  function frameFor(dx, dy) {
    const deg = Math.atan2(dx, dy) * 180 / Math.PI;
    return ((Math.round(deg / 45) % FRAMES) + FRAMES) % FRAMES;
  }

  class Actor {
    constructor(app, rec, isMe) {
      this.app = app; this.id = rec.id; this.isMe = isMe;
      [this.nx, this.ny] = isMe ? [0.5, 0.82] : spot(Math.random(), Math.random());
      this.state = 'idle'; this.t = 0.5 + Math.random() * 2.5;
      // EASY TO CHANGE: walking speed in pixels per second (each Mii gets a bit of randomness).
      this.speed = 55 + Math.random() * 25; this.manualUntil = 0;
      this.frame = 0; this.target = 0; this.turnT = 0;
      this.blinkT = 2 + Math.random() * 4; this.exprUntil = 0;
      const el = document.createElement('div');
      el.className = 'al-actor' + (isMe ? ' al-me' : '');
      el.dataset.id = rec.id;
      el.innerHTML = '<div class="al-shadow"></div><div class="al-sprite"><div class="al-body"></div></div><div class="al-tag"></div><div class="al-bubble"></div>';
      this.el = el;
      this.sprite = el.querySelector('.al-sprite');
      this.body = el.querySelector('.al-body');
      this.tag = el.querySelector('.al-tag');
      this.bubble = el.querySelector('.al-bubble');
      this.setRecord(rec);
    }
    setRecord(rec) {
      if (!isMii(rec.mii)) return;
      const name = cleanName(rec.name) || miiName(rec.mii) || 'Mii';
      const bio = cleanBio(rec.bio);
      const key = rec.mii + '|' + name + '|' + bio;
      if (key === this.key) return;
      this.key = key;
      const hex = repairMii(rec.mii);
      this.rec = { name, hex, bio, updatedAt: rec.updated_at };
      // Normal look loads right away; smile and blink load a bit later.
      const make = (expr) => {
        const img = new Image();
        img.alt = ''; img.draggable = false; img.decoding = 'async';
        img.className = 'al-face-' + (expr || 'normal');
        return img;
      };
      const normal = make(), smile = make('smile'), blink = make('blink'), surprise = make('surprise');
      this.imgs = { normal, smile, blink, surprise };
      this.ready = { smile: false, blink: false, surprise: false };
      this.hiRes = false;
      this.body.replaceChildren(normal, smile, blink, surprise);
      loadWithRetry(normal, stripUrl(hex));
      setTimeout(() => {
        for (const e of ['smile', 'blink', 'surprise']) {
          const img = this.imgs[e];
          img.onload = () => { if (this.imgs[e] === img) this.ready[e] = true; };
          img.src = stripUrl(hex, e);
        }
      }, 1500 + Math.random() * 6000);
      this.showExpr('normal');
      this.tag.textContent = (this.isMe ? '★ ' : '') + name;
      this.tag.style.borderColor = miiInfo(hex).color;
      if (this.c3) { this.drop3D(); this.enable3D(this.app.stage); }   // the Mii changed: new body and head
    }
    /* ---- 3D body (see plaza-3d.js) ---- */
    enable3D(stage) {
      if (!stage || this.c3 || !this.rec || !this.rec.hex) return;
      const info = miiInfo(this.rec.hex);
      this.c3 = stage.addMii({ color: info.color, skin: info.skin, female: info.gender === 'Female', heightScale: 0.88 + 0.24 * info.height, build: 0.85 + 0.4 * info.weight });
      this.facing = (this.frame * Math.PI) / 4;
      this.el.classList.add('al-3d');
      // the Mii's own head, from 8 angles, in normal / smile / blink
      const head = document.createElement('div');
      head.className = 'al-head3d';
      head.style.setProperty('--hs', CFG.headSize + 'px');
      this.headReady = { smile: false, blink: false };
      this.headFrames = FRAMES;
      for (const e of ['normal', 'smile', 'blink']) {
        const img = new Image();
        img.alt = ''; img.draggable = false; img.decoding = 'async';
        img.className = 'al-face-' + e;
        img.onload = () => {
          if (e !== 'normal') this.headReady[e] = true;
          else if (img.naturalHeight < img.naturalWidth * 4) { this.headFrames = 1; head.classList.add('al-head-single'); }   // only one angle came back
        };
        // if the service doesn't know "face_only", use the normal portrait instead
        if (e === 'normal') loadWithRetry(img, headStripUrl(this.rec.hex), () => {
          if (CFG.headType === 'face') return;
          CFG.headType = 'face';
          loadWithRetry(img, headStripUrl(this.rec.hex));
          for (const x of head.querySelectorAll('.al-face-smile, .al-face-blink')) x.src = headStripUrl(this.rec.hex, x.className.slice(8));
        });
        else img.src = headStripUrl(this.rec.hex, e);
        head.appendChild(img);
      }
      head.dataset.expr = this.body.dataset.expr || 'normal';
      this.head = head;
      this.el.insertBefore(head, this.tag);
      if (this.state === 'walk') this.c3.play('walk');
    }
    drop3D() {
      if (!this.c3) return;
      this.c3.remove(); this.c3 = null;
      if (this.head) { this.head.remove(); this.head = null; }
      this.el.classList.remove('al-3d');
    }
    // After the 3D layer has posed everyone: put the head picture on the body's neck.
    placeHead() {
      if (!this.c3 || !this.head) return;
      const h = this.c3.head(), hs = CFG.headSize;
      this.head.style.transform = `translate(${(SPRITE_W / 2 + h.x - hs / 2).toFixed(1)}px,${(SPRITE_H - h.y - hs / 2).toFixed(1)}px) rotate(${h.tilt.toFixed(1)}deg)`;
      const f = this.headFrames > 1 ? h.frame : 0;
      if (f !== this.headF) { this.headF = f; this.head.style.setProperty('--hf', f); }
    }
    showExpr(e) {
      if (this.head) this.head.dataset.expr = e === 'normal' || (this.headReady && this.headReady[e]) ? e : 'normal';
      if (e !== 'normal' && !(this.ready && this.ready[e])) e = 'normal';
      this.body.dataset.expr = e;
    }
    smile(ms) {
      this.showExpr('smile');
      this.exprUntil = performance.now() + (ms || 1800);
    }
    face(k) { this.target = k; }
    faceToward(o) {
      const g = this.app.geo;
      this.face(frameFor((o.nx - this.nx) * g.fw, (o.ny - this.ny) * g.fh));
    }
    walkTo(nx, ny) {
      this.stopDance();
      [this.tx, this.ty] = spot(nx, ny);
      const g = this.app.geo;
      this.face(frameFor((this.tx - this.nx) * g.fw, (this.ty - this.ny) * g.fh));
      this.state = 'walk';
      this.sprite.classList.add('al-walking');
      if (this.c3) this.c3.play('walk');
    }
    idle(t) {
      this.stopDance();
      this.state = 'idle'; this.t = t;
      this.sprite.classList.remove('al-walking');
      if (this.c3) this.c3.play('idle');
    }
    // Picked up with the pointer, and let go.
    // Like the Mii Channel: the Mii comes up close to you (big), looks surprised and kicks its legs.
    grab() {
      this.stopDance();
      this.state = 'held'; this.swing = 0; this.dragVx = 0; this.stay = false;
      this.bigTo = CFG.heldScale; this.shake = 0; this.lastDir = 0; this.thrown = 0;
      this.sprite.classList.remove('al-walking');
      this.el.classList.remove('al-dizzy');
      this.el.classList.add('al-held');
      if (this.c3) this.c3.play('idle');
      this.face(0);
      this.showExpr(this.ready && this.ready.surprise ? 'surprise' : 'smile'); this.exprUntil = performance.now() + 60000;
      this.say(pick(['whoa!', '!!', 'wheee!', 'hey!', 'up we go!']), 1200);
      this.sharpen();
      this.app.onlook && this.app.onlook(this);
    }
    // Up close the picture is shown bigger, so swap in a sharper one (once).
    sharpen() {
      if (this.hiRes || !this.rec || !this.rec.hex || this.c3) return;
      this.hiRes = true;
      for (const e of ['normal', 'smile', 'surprise']) {
        const img = this.imgs[e], url = stripUrl(this.rec.hex, e === 'normal' ? '' : e, 400), pre = new Image();
        pre.onload = () => { if (this.imgs[e] === img) { img.src = url; if (e !== 'normal') this.ready[e] = true; } };
        pre.src = url;
      }
    }
    // nx: across, ny: where the feet will land, lift: pixels above the floor, vx/vy: pointer speed
    carry(nx, ny, lift, vx, vy) {
      [nx, ny] = spot(nx, ny);
      this.nx = nx; this.ny = ny; this.dropY = -lift; this.dragVx = vx;
      this.throwVx = (this.throwVx || 0) * 0.6 + (vx || 0) * 0.4;
      this.throwVy = (this.throwVy || 0) * 0.6 + (vy || 0) * 0.4;
      // shaking it back and forth makes it dizzy
      const dir = Math.abs(vx) > 6 ? Math.sign(vx) : 0, now = performance.now();
      if (dir && this.lastDir && dir !== this.lastDir) this.shake = (now - (this.shakeT || 0) < 450 ? this.shake : 0) + 1, this.shakeT = now;
      if (dir) this.lastDir = dir;
    }
    // Let go: it falls back down (and flies a little if you threw it).
    release() {
      this.state = 'fall'; this.bigTo = 1;
      const g = this.app.geo;
      this.vx = clamp((this.throwVx || 0) * 40, -1400, 1400) / g.fw;   // plaza widths per second
      this.vy = clamp((this.throwVy || 0) * 40, -900, 0);
      this.throwVx = this.throwVy = 0;
      this.dizzy = this.shake >= 5;
      this.highDrop = this.dropY < -160 || this.vy < -300;
    }
    // Lands after being dropped.
    land() {
      this.vy = 0; this.vx = 0; this.sprite.style.transform = ''; this.el.classList.remove('al-held');
      this.idle(1.5 + Math.random()); this.face(0);
      if (this.dizzy) {
        this.dizzy = false;
        this.el.classList.add('al-dizzy');
        this.showExpr('blink'); this.exprUntil = performance.now() + 3600;
        this.say(pick(['so dizzy...', 'whoa...', 'the room is spinning', '@_@']), 2600);
        this.t = 4;
        setTimeout(() => { this.el.classList.remove('al-dizzy'); if (this.state === 'idle') { this.smile(1200); this.wiggle(); } }, 3800);
      } else if (this.highDrop) {
        this.showExpr(this.ready && this.ready.surprise ? 'surprise' : 'normal'); this.exprUntil = performance.now() + 900;
        this.say(pick(['oof!', 'ouch!', 'what a drop!', 'again!']), 1500); this.hop();
      } else {
        this.wiggle(); this.smile(1500);
        this.say(pick(['whoa!', 'wheee!', 'hehe', '!', 'phew']), 1500);
      }
      this.app.onland && this.app.onland(this);
    }
    // Dozing off when nobody has touched the plaza for a while.
    sleep() {
      this.stopDance();
      this.state = 'sleep'; this.t = 999;
      this.sprite.classList.remove('al-walking');
      this.el.classList.add('al-sleep');
      this.face(0); this.frame = 0; this.body.style.setProperty('--f', 0);
      this.showExpr('blink'); this.exprUntil = 0;
    }
    wake() {
      if (this.state !== 'sleep') return;
      this.el.classList.remove('al-sleep');
      this.state = 'idle'; this.t = 1.2 + Math.random();
      this.showExpr('normal'); this.hop();
      if (Math.random() < 0.5) this.say(pick(['huh?', 'I\'m up!', '*yawn*', 'was I asleep?']), 1500);
    }
    say(text, ms) {
      this.bubble.textContent = text;
      this.bubble.classList.toggle('al-long', text.length > 18);
      this.bubble.classList.add('al-show');
      this.talking = true;
      clearTimeout(this.bt);
      this.bt = setTimeout(() => { this.bubble.classList.remove('al-show'); this.talking = false; }, ms || 2200);
    }
    // This Mii's board posts: every line whose speaker has the same name.
    lines() { return (this.rec && this.app.board.get(normName(this.rec.name))) || []; }
    // Say the next board post (in the admin's order, looping). Returns how long it shows, or 0.
    sayLine() {
      const L = this.lines();
      if (!L.length) return 0;
      this.lineIdx = ((this.lineIdx ?? -1) + 1) % L.length;
      const text = L[this.lineIdx], ms = clamp(1800 + text.length * 55, 2500, 9000);
      this.say(text, ms);
      return ms;
    }
    wiggle() { if (this.state === 'walk') return; if (this.c3) this.c3.accent('wiggle'); else replay(this.sprite, 'al-wiggle'); }
    hop() { if (this.c3) this.c3.accent('hop'); else if (this.state !== 'dance') replay(this.sprite, 'al-hop'); }
    // Start dancing (a random dance if none is given) for `secs` seconds.
    // Everyone's beat lines up with the same clock, so a party dances in sync.
    dance(d, secs) {
      if (this.state === 'sleep') this.el.classList.remove('al-sleep');
      if (this.c3) {                    // 3D: the real Milo dance (party dances stay in sync)
        const pd = d && (d.fn || (d.name && !d.css && this.app.stage.has(d.name))) ? d : this.app.stage.randomDance();
        const cur = this.c3.play(pd);
        this.sprite.classList.remove('al-walking');
        this.state = 'dance'; this.dancing = pd; this.t = secs; this.face(0);
        this.smile(secs * 1000);
        if (Math.random() < 0.6) this.say(cur.name.length < 18 ? cur.name + '!' : pick(DANCE_SAYS), 1800);
        return;
      }
      d = d || (Math.random() < CFG.miloShare && miloDance()) || pick(MII_DANCES);
      this.stopDance();
      this.sprite.classList.remove('al-walking', 'al-hop', 'al-wiggle');
      this.state = 'dance'; this.dancing = d; this.t = secs;
      this.glideDir = Math.random() < 0.5 ? 1 : -1;
      if (d.fn) {                      // one of Milo's dances: posed every frame in danceStep()
        this.yaw = 0;
        this.sprite.classList.add('al-milo-dancing');
        this.smile(secs * 1000);
        if (Math.random() < 0.5) this.say(Math.random() < 0.5 && d.name.length < 16 ? d.name + '!' : pick(DANCE_SAYS), 1600);
        return;
      }
      this.body.style.setProperty('--dance', d.css);
      this.body.style.setProperty('--beat', d.beat + 's');
      this.body.style.animationDelay = (-((performance.now() / 1000) % (d.beat * 2))).toFixed(3) + 's';
      this.sprite.classList.add('al-dancing');
      this.smile(secs * 1000);
      if (Math.random() < 0.5) this.say(pick(DANCE_SAYS), 1600);
    }
    stopDance() {
      if (this.state === 'sleep') this.el.classList.remove('al-sleep');
      if (!this.dancing) return;
      this.dancing = null;
      this.sprite.classList.remove('al-dancing', 'al-milo-dancing');
      this.body.style.animationDelay = '';
      this.body.style.transform = '';
    }
    // Which way a dancing Mii faces right now (frames: 0 front, 2 right, 4 back, 6 left).
    danceStep(dt) {
      const d = this.dancing;
      if (this.c3) { this.face(0); return; }
      if (d.fn) {
        // Milo's dance: beat from a shared clock, so a party stays in sync
        const beats = performance.now() / 1000 * d.bpm / 60, f = beats % 1;
        let p;
        try { p = d.fn({ ph: beats * Math.PI * 2, t: performance.now() / 1000, kick: Math.exp(-f * 6), en: 1, bpm: d.bpm }); }
        catch (e) { this.t = 0; return; }
        this.body.style.transform = miloTransform(p, MILO.rest, d.mirror, beats * Math.PI * 2);
        // turning: spins keep going round; hip turns look left/right
        this.yaw += (p.spin || 0) * dt;
        const turn = this.yaw + (p.hry || 0) * 1.3 * (d.mirror ? -1 : 1);
        const fr = ((Math.round(-turn / (Math.PI / 4)) % FRAMES) + FRAMES) % FRAMES;
        if (fr !== this.frame) { this.frame = this.target = fr; this.body.style.setProperty('--f', fr); }
        return;
      }
      const beat = Math.floor(performance.now() / 1000 / d.beat);
      if (d.turn === 'spin') this.face(beat % FRAMES);
      else if (d.turn === 'look') this.face([7, 0, 1, 0][beat % 4]);
      else if (d.turn === 'sides') this.face([1, 7][beat % 2]);
      else if (d.turn === 'glide') {
        // face one way, slide the other; turn round at the edges
        if (this.nx < 0.05) this.glideDir = 1; else if (this.nx > 0.95) this.glideDir = -1;
        this.face(this.glideDir > 0 ? 6 : 2);
        this.nx = clamp(this.nx + this.glideDir * 22 * dt / this.app.geo.fw, 0, 1);
      } else this.face(0);
    }
    // The Mii's "brain": what to do next when it's standing still. The numbers
    // are chances: below 0.55 = walk (55%), up to 0.68 = look around (13%), and so on.
    // EASY TO CHANGE: tweak them to make Miis walk more or chat more.
    decide() {
      // Nobody's been around for a while: yawn and doze off.
      if (CFG.sleepAfter && performance.now() - (this.app.lastTouch || 0) > CFG.sleepAfter * 1000 && Math.random() < 0.35) {
        if (Math.random() < 0.5) this.say('*yawn*', 1400);
        this.sleep();
        return;
      }
      // Miis with board posts stop now and then to say one.
      if (this.lines().length && Math.random() < CFG.boardChance) {
        this.face(0); this.smile(1500);
        this.idle(this.sayLine() / 1000 + 0.6);
        return;
      }
      // Sometimes just start dancing.
      if (Math.random() < CFG.danceChance) {
        const [a, b] = CFG.danceSeconds;
        this.dance(null, a + Math.random() * (b - a));
        return;
      }
      const r = Math.random();
      if (r < 0.55) this.walkTo(this.nx + (Math.random() - 0.5) * 0.7, this.ny + (Math.random() - 0.5) * 0.7);
      else if (r < 0.68) { this.face(pick([7, 0, 1, 2, 6])); this.idle(1.5 + Math.random() * 2); }  // look around
      else if (r < 0.76) { this.face(0); this.smile(); this.wiggle(); this.idle(2 + Math.random() * 2); }
      else if (r < 0.83) { this.face(0); this.hop(); this.idle(1.5 + Math.random() * 2); }
      else if (r < 0.92) { this.say(pick(EMOTES)); this.idle(2 + Math.random() * 2); }
      else { this.face(0); this.idle(1.5 + Math.random() * 3); }
    }
    // Called when a Mii reaches where it was walking. Sometimes it greets the
    // closest Mii nearby: both turn to each other, smile and say hi.
    arrive() {
      this.idle(1 + Math.random() * 3.5);
      if (this.stay) { this.face(0); return; }    // lined up: stand still and face front
      if (Math.random() < 0.5) this.face(0);
      if (Math.random() < 0.45) {
        const g = this.app.geo;
        let best = null, bd = 110;
        for (const o of this.app.actors.values()) {
          if (o === this || o.state !== 'idle') continue;
          const dist = Math.hypot((o.nx - this.nx) * g.fw, (o.ny - this.ny) * g.fh);
          if (dist < bd) { bd = dist; best = o; }
        }
        if (best) {
          // Turn to each other, smile, and say hi.
          this.faceToward(best); this.smile(2200); this.hop(); this.say(pick(GREETS)); this.t = 2.8;
          setTimeout(() => {
            if (best.state === 'idle' && this.app.actors.has(best.id)) {
              best.faceToward(this); best.smile(2000); best.wiggle(); best.say(pick(REPLIES));
              best.t = Math.max(best.t, 2.5);
            }
          }, 700);
        }
      }
    }
    // Runs every frame: move, turn a step, handle smiles and blinks, redraw.
    update(dt) {
      const g = this.app.geo, now = performance.now();
      // grow when picked up, shrink back when let go
      const bt = this.bigTo || 1;
      if (Math.abs((this.big || 1) - bt) > 0.002) this.big = (this.big || 1) + (bt - (this.big || 1)) * (1 - Math.exp(-dt * 10));
      else this.big = bt;
      if (this.state === 'sleep') { this.place(); return; }   // dozing: eyes closed, Zzz
      if (this.state === 'walk') {
        const dx = (this.tx - this.nx) * g.fw, dy = (this.ty - this.ny) * g.fh;
        // Farther away looks slower on screen.
        const dist = Math.hypot(dx, dy), step = this.speed * depthScale(this.ny) * dt;
        if (dist <= step || dist < 0.5) { this.nx = this.tx; this.ny = this.ty; this.arrive(); }
        else { this.nx += (dx / dist) * step / g.fw; this.ny += (dy / dist) * step / g.fh; }
      } else if (this.state === 'held') {
        this.place();                          // follows the pointer (set while dragging)
        this.swing += (-(this.dragVx || 0) * 0.08 - this.swing) * (1 - Math.exp(-dt * 8));
        this.dragVx = (this.dragVx || 0) * Math.exp(-dt * 6);
        this.sprite.style.transform = `rotate(${clamp(this.swing, -35, 35).toFixed(1)}deg)`;
        return;
      } else if (this.state === 'fall') {      // dropped: fall back to the floor with a little bounce
        this.vy += 2600 * dt; this.dropY += this.vy * dt;
        if (this.vx) {                         // thrown: fly sideways, bounce off the edges
          this.nx += this.vx * dt; this.vx *= Math.exp(-dt * 1.5);
          const [sx, sy] = spot(this.nx, this.ny);
          if (sx !== this.nx || sy !== this.ny) { this.nx = sx; this.ny = sy; this.vx *= -0.5; }   // bounce off the edge
          this.swing += this.vx * dt * 900;
        } else this.swing *= Math.exp(-dt * 10);
        this.sprite.style.transform = this.swing ? `rotate(${(this.swing % 360).toFixed(1)}deg)` : '';
        if (this.dropY >= 0) {
          this.dropY = 0; this.swing = 0;
          if (this.vy > 380) { this.vy *= -0.3; this.vx *= 0.5; Sfx.pop(); }
          else this.land();
        }
        this.place();
        return;
      } else if (this.state === 'dance') {
        this.danceStep(dt);
        this.t -= dt;
        if (this.t <= 0) { this.idle(1 + Math.random() * 2); this.face(0); }
      } else {
        this.t -= dt;
        if (this.t <= 0) {
          if ((this.isMe && now < this.manualUntil) || this.stay) { this.t = 1; if (this.stay && !this.dancing) this.face(0); }
          else this.decide();
        }
      }
      // Turn one 45° step at a time, the short way round.
      if (this.frame !== this.target) {
        this.turnT -= dt;
        if (this.turnT <= 0) {
          const diff = (this.target - this.frame + FRAMES) % FRAMES;
          this.frame = (this.frame + (diff <= FRAMES / 2 ? 1 : FRAMES - 1)) % FRAMES;
          this.turnT = 0.06;
          this.body.style.setProperty('--f', this.frame);
        }
      }
      // 3D bodies turn smoothly toward the same direction (frame 2 = facing right).
      if (this.c3) {
        let diff = (this.target * Math.PI) / 4 - this.facing;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        this.facing += diff * (1 - Math.exp(-dt * 10));
      }
      // Expressions: go back to normal after a smile, blink now and then.
      if (this.exprUntil && now > this.exprUntil) { this.exprUntil = 0; this.showExpr('normal'); }
      this.blinkT -= dt;
      if (this.blinkT <= 0) {
        this.blinkT = 2.5 + Math.random() * 4;  // EASY TO CHANGE: seconds between blinks
        if (!this.exprUntil && this.ready && this.ready.blink) {
          this.showExpr('blink');
          this.exprUntil = now + 140;
        }
      }
      this.place();
    }
    // Put the Mii on screen at its position, scaled for distance.
    place() {
      const g = this.app.geo;
      const px = g.x0 + this.nx * g.fw, py = g.y0 + this.ny * g.fh;
      const d = depthScale(this.ny), big = this.big || 1, sc = d * big;
      // picked up: it grows toward you from the head down, so the head stays under the pointer
      const lift = (this.dropY || 0) + (big - 1) * SPRITE_H * 0.82 * d;
      this.el.style.transform = `translate(${(px - SPRITE_W / 2).toFixed(1)}px,${(py - SPRITE_H + lift).toFixed(1)}px) scale(${sc.toFixed(3)})`;
      if (this.c3) this.c3.place(px, py + lift, sc, this.facing || 0);
      const up = this.state === 'held' || this.state === 'fall';
      this.el.style.zIndex = up ? '9000' : String(Math.round(py) + (this.talking ? 2000 : 0));  // talkers in front
      // its shadow stays on the floor where it will land (smaller the higher it is)
      if (up || this.shadowOff) {
        this.shadowOff = up;
        const sh = this.el.firstElementChild, s2 = clamp(1 + (this.dropY || 0) / 420, 0.45, 1) / big;
        sh.style.transform = up ? `translateY(${(-lift / sc).toFixed(1)}px) scale(${s2.toFixed(3)})` : '';
      }
      // keep speech bubbles about the same size near and far
      this.el.style.setProperty('--al-inv', Math.min(1.5, 0.85 / sc).toFixed(3));
      // Distant Miis fade slightly into the haze.
      this.el.style.filter = this.ny < 0.35 ? `saturate(${(0.75 + this.ny * 0.7).toFixed(2)}) brightness(${(1.06 - this.ny * 0.17).toFixed(2)})` : '';
    }
  }

  /* ---- Milo, the 3D dancing dog ----
     He moves around the plaza like a Mii (same walking, greeting and board
     posts), but he's drawn by plaza-milo.js and dances with his real moves. */
  class MiloActor extends Actor {
    constructor(app, stage) {
      super(app, { id: 'milo', name: CFG.miloName, mii: '' }, false);
      this.isMilo = true;
      this.rec = { name: CFG.miloName, hex: '', bio: '', updatedAt: '' };
      this.c3 = stage.addMilo();
      this.el.classList.add('al-milo', 'al-3d');
      this.tag.textContent = CFG.miloName;
      [this.nx, this.ny] = [0.35 + Math.random() * 0.3, 0.45 + Math.random() * 0.25];
      this.state = 'drop'; this.dropY = -620; this.vy = 0; this.facing = 0;
    }
    setRecord() {}                 // not a Mii
    enable3D() {}
    showExpr() {}
    smile() {}
    decide() {
      if (this.lines().length && Math.random() < CFG.boardChance) { this.face(0); this.idle(this.sayLine() / 1000 + 0.6); return; }
      const r = Math.random();
      if (r < CFG.miloDanceChance) this.dance(null, 5 + Math.random() * 6);
      else if (r < 0.85) this.walkTo(this.nx + (Math.random() - 0.5) * 0.7, this.ny + (Math.random() - 0.5) * 0.6);
      else { this.face(0); this.say(pick(CFG.miloSays)); this.idle(2 + Math.random() * 2); }
    }
    update(dt) {
      if (this.state === 'held' || this.state === 'fall') return super.update(dt);
      if (this.state === 'drop') {                         // falling in from the sky, with a bounce
        this.vy += 2400 * dt; this.dropY += this.vy * dt;
        if (this.dropY >= 0) {
          this.dropY = 0;
          if (this.vy > 420) { this.vy *= -0.33; this.hop(); }
          else { this.vy = 0; this.state = 'idle'; this.t = 0.4; this.say(pick(CFG.miloSays)); this.dance(null, 6); }
        }
        this.place();
        return;
      }
      super.update(dt);
    }
  }

  /* ======================= 7. THE PAGE ======================= */
  // EASY TO CHANGE: the HTML below holds all the text on the page (tab names,
  // instructions, button labels, profile card labels). Edit the words freely.
  const TEMPLATE = `
    <div class="al-head">
      <div class="al-title"><span class="al-title-text"></span><span class="al-count"></span></div>
      <div class="al-nav">
        <button type="button" data-view="lobby">Plaza</button>
        <button type="button" data-view="mine">My Mii</button>
      </div>
    </div>
    <div class="al-banner" hidden></div>
    <div class="al-loading">Loading…</div>
    <div class="al-view al-lobby" data-v="lobby" hidden>
      <div class="al-world">
        <div class="al-sky"><div class="al-cloud al-c1"></div><div class="al-cloud al-c2"></div><div class="al-cloud al-c3"></div></div>
        <div class="al-photo"></div>
        <div class="al-floor"></div>
        <div class="al-stage-wrap"><div class="al-stage-shadow"></div><div class="al-stage-edge"></div><div class="al-stage"><div class="al-grid"></div></div></div>
        <div class="al-sparkles"><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="al-actors"></div>
      </div>
      <div class="al-hint">Click the ground to walk · click a Mii for their profile · drag a Mii to pick it up</div>
      <div class="al-dock">
        <div class="al-dock-group">
          <button type="button" class="al-dock-btn" data-act="lineup" title="Line everyone up" aria-label="Line up"><span class="al-svg"><svg viewBox="0 0 24 24"><circle cx="5" cy="7" r="2.2"/><circle cx="12" cy="7" r="2.2"/><circle cx="19" cy="7" r="2.2"/><circle cx="5" cy="16" r="2.2"/><circle cx="12" cy="16" r="2.2"/><circle cx="19" cy="16" r="2.2"/></svg></span><span class="al-ico al-ico-lineup"></span><em>Line up</em></button>
          <div class="al-menu" hidden>
            <button type="button" data-sort="color"><span class="al-mi al-mi-color"></span>Favorite color</button>
            <button type="button" data-sort="gender"><span class="al-mi">♂♀</span>Gender</button>
            <button type="button" data-sort="birthday"><span class="al-mi al-mi-cake"></span>Birthday</button>
            <button type="button" data-sort="name"><span class="al-mi">Aa</span>Name</button>
            <button type="button" data-sort="height"><span class="al-mi al-mi-height"></span>Height</button>
            <button type="button" data-sort="weight"><span class="al-mi al-mi-weight"></span>Build</button>
          </div>
        </div>
        <button type="button" class="al-dock-btn" data-act="mingle" title="Let everyone wander again" aria-label="Mingle" hidden><span class="al-svg"><svg viewBox="0 0 24 24"><circle cx="6" cy="8" r="2.2"/><circle cx="17" cy="6" r="2.2"/><circle cx="11" cy="14" r="2.2"/><circle cx="19" cy="17" r="2.2"/><circle cx="5" cy="18" r="2.2"/></svg></span><span class="al-ico al-ico-mingle"></span><em>Mingle</em></button>
        <button type="button" class="al-dock-btn" data-act="gather" title="Call everyone over" aria-label="Gather"><span class="al-svg"><svg viewBox="0 0 24 24"><path d="M12 3c.9 0 1.6.7 1.6 1.6v6h1V6.2a1.5 1.5 0 0 1 3 0v4.4h.8V8.4a1.4 1.4 0 0 1 2.8 0V14c0 4-2.9 7-6.9 7h-1.6c-2.2 0-3.7-1-4.9-2.7l-3-4.3a1.4 1.4 0 0 1 2.2-1.7l1.8 2V4.6C9.4 3.7 10.1 3 11 3h1z"/></svg></span><em>Gather</em></button>
        <span class="al-dock-sep"></span>
        <button type="button" class="al-dock-btn al-round" data-act="zoom-out" title="Zoom out" aria-label="Zoom out"><span class="al-svg"><svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="3" rx="1.5"/></svg></span><span class="al-ico">−</span></button>
        <button type="button" class="al-dock-btn al-round" data-act="zoom-in" title="Zoom in" aria-label="Zoom in"><span class="al-svg"><svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="3" rx="1.5"/><rect x="10.5" y="5" width="3" height="14" rx="1.5"/></svg></span><span class="al-ico">+</span></button>
        <span class="al-dock-sep"></span>
        <button type="button" class="al-dock-btn" data-act="party" title="Everyone dances" aria-label="Dance"><span class="al-svg"><svg viewBox="0 0 24 24"><path d="M9 4.5 19 3v11.2a3 3 0 1 1-2-2.8V7.1l-6 .9v8.2a3 3 0 1 1-2-2.8z"/></svg></span><span class="al-ico al-ico-dance"></span><em>Dance!</em></button>
        <button type="button" class="al-dock-btn al-round" data-act="music" title="Music" aria-label="Music" hidden><span class="al-svg"><svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M4 9h4l5-4v14l-5-4H4z"/></svg></span><span class="al-ico">♪</span></button>
      </div>
      <div class="al-card" hidden>
        <button type="button" class="al-card-close" aria-label="Close">×</button>
        <div class="al-card-top">
          <div class="al-card-face"><img alt=""></div>
          <div><div class="al-card-name"></div><div class="al-card-you" hidden>★ That's you!</div></div>
        </div>
        <p class="al-card-bio" hidden></p>
        <dl class="al-card-rows">
          <div data-row="birthday"><dt>Birthday</dt><dd class="al-v-birthday"></dd></div>
          <div><dt>Favorite color</dt><dd><span class="al-swatch-sm"></span><span class="al-v-color"></span></dd></div>
          <div><dt>Gender</dt><dd class="al-v-gender"></dd></div>
          <div><dt>Height</dt><dd><span class="al-bar"><i class="al-v-height"></i></span></dd></div>
          <div><dt>Build</dt><dd><span class="al-bar"><i class="al-v-weight"></i></span></dd></div>
          <div data-row="creator"><dt>Made by</dt><dd class="al-v-creator"></dd></div>
          <div data-row="seen"><dt>Last in plaza</dt><dd class="al-v-seen"></dd></div>
          <div data-row="posts"><dt>Board posts</dt><dd class="al-v-posts"></dd></div>
        </dl>
      </div>
    </div>
    <div class="al-view al-mine" data-v="mine" hidden>
      <div class="al-editor"><div class="al-editor-loading">Loading the Mii editor…<br><small>(the first time takes a few seconds)</small></div></div>
      <div class="al-save">
        <h3>Save your Mii</h3>
        <ol>
          <li>Make your Mii in the editor.</li>
          <li>Add a short bio if you like, then press <b>Save</b> below (the editor's <b>File → Save</b> works too).</li>
        </ol>
        <div class="al-check">
          <div class="al-face"><img alt="" hidden></div>
          <div class="al-check-text">Your Mii will show up here.</div>
        </div>
        <label class="al-bio">
          <span>Short bio <em>(optional)</em></span>
          <textarea rows="2" maxlength="80" placeholder="e.g. loves pizza and mario kart"></textarea>
          <small class="al-bio-count">0 / 80</small>
        </label>
        <button type="button" class="al-btn al-primary" data-act="save" disabled>Save &amp; enter plaza</button>
        <details class="al-more">
          <summary>Have a Mii URL or a .mii file?</summary>
          <div class="al-more-row">
            <input class="al-code" type="text" placeholder="Paste a Mii URL" autocomplete="off" spellcheck="false">
            <button type="button" class="al-btn al-small" data-act="open-file">Open file</button>
          </div>
          <input type="file" class="al-file" accept=".mii,.xml,.miigx,.rcd,.bin" hidden>
        </details>
        <div class="al-link" hidden>
          <h3>Your Mii on other devices</h3>
          <div class="al-link-give" hidden>
            <p>Want this Mii on your phone or another computer? Get a code here, then type it in there (Plaza → My Mii).</p>
            <button type="button" class="al-btn al-small" data-act="make-code">Get a link code</button>
            <div class="al-link-code" hidden></div>
          </div>
          <div class="al-link-take">
            <p class="al-link-take-text"></p>
            <div class="al-link-row">
              <input class="al-link-input" type="text" placeholder="Link code" autocomplete="off" spellcheck="false" maxlength="14">
              <button type="button" class="al-btn al-small" data-act="use-code">Link</button>
            </div>
          </div>
          <p class="al-link-msg"></p>
        </div>
      </div>
    </div>`;

  // Builds one plaza inside the given element and wires up everything.
  function mount(root) {
    if (root.__alMounted) return;
    root.__alMounted = true;
    root.classList.add('al-root', 'al-scene-' + CFG.scene, 'al-floor-' + CFG.floor);
    if (CFG.namesOnHover) root.classList.add('al-names-hover');
    if (CFG.floorImage) root.style.setProperty('--al-floor-img', `url("${new URL(CFG.floorImage, location.href).href}")`);
    if (CFG.skyImage) root.style.setProperty('--al-sky-img', `url("${new URL(CFG.skyImage, location.href).href}")`);
    root.innerHTML = TEMPLATE;
    const $ = (s) => root.querySelector(s);
    const lobbyEl = $('.al-lobby'), actorsEl = $('.al-actors'), countEl = $('.al-count');
    const codeEl = $('.al-code'), saveBtn = $('[data-act="save"]'), editorBox = $('.al-editor');
    const faceImg = $('.al-face img'), checkText = $('.al-check-text'), bannerEl = $('.al-banner');
    const bioEl = $('.al-bio textarea'), bioCount = $('.al-bio-count');
    $('.al-title-text').textContent = CFG.title;

    // Wii sounds on every button in the plaza
    root.addEventListener('pointerover', (e) => {
      const b = e.target.closest && e.target.closest('button');
      if (b && !b.disabled && !(e.relatedTarget && b.contains(e.relatedTarget))) Sfx.hover();
    });
    root.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('button');
      if (b && !b.disabled) Sfx.select();
    });

    const app = { store: null, me: null, pending: null, view: null, actors: new Map(), records: [], board: new Map(), geo: { x0: 0, fw: 1, y0: 0, fh: 1 } };
    const banner = (msg) => { bannerEl.textContent = msg; bannerEl.hidden = !msg; };

    // Work out the plaza's size on screen (runs again whenever it's resized).
    function measure() {
      const W = lobbyEl.clientWidth, H = lobbyEl.clientHeight;
      if (!W || !H) return;
      const y0 = H * (CFG.horizon + 0.04);
      lobbyEl.style.setProperty('--al-horizon', (CFG.horizon * 100).toFixed(1) + '%');
      app.geo = { x0: 34, fw: Math.max(1, W - 68), y0, fh: Math.max(1, H - 14 - y0) };
      if (CFG.scene === 'clouds' && CFG.floor === 'platform') {          // the round platform: where Miis can stand, with room for its edge
        const top = H * 0.36;               // EASY TO CHANGE: how far down the platform's back edge sits
        const g = app.geo = { x0: W * 0.1, fw: W * 0.8, y0: top, fh: Math.max(1, H * 0.86 - top) };
        const st = lobbyEl.querySelector('.al-stage-wrap');
        if (st) Object.assign(st.style, {
          left: (g.x0 - g.fw * 0.07) + 'px', width: (g.fw * 1.14) + 'px',
          top: (g.y0 - g.fh * 0.16) + 'px', height: (g.fh * 1.26) + 'px',
        });
      }
      app.actors.forEach((a) => a.place());
    }

    // Switch between the two tabs: 'lobby' (the plaza) and 'mine' (My Mii).
    function setView(v) {
      app.view = v;
      root.querySelectorAll('.al-view').forEach((el) => { el.hidden = el.dataset.v !== v; });
      root.querySelectorAll('.al-nav button').forEach((b) => {
        b.classList.toggle('al-on', b.dataset.view === v);
      });
      updateHint();
      if (app.syncMusic) app.syncMusic();
      if (v !== 'mine' && editor) editor.pause();
      if (v === 'mine') warmEditor();       // the editor rests while you're in the plaza
      if (v === 'lobby') measure();
      else {
        // Start the editor the first time (with your saved Mii if you have one).
        openEditor();
        if (editor) editor.resume();
        bioEl.value = app.me ? app.me.bio || '' : bioEl.value;
        showPending();
        saveBtn.textContent = app.me ? 'Save changes' : 'Save & enter plaza';
        updateLinkBox();
      }
    }
    // Visitors without a Mii can watch; the hint tells them how to join.
    const hintEl = $('.al-hint');
    function updateHint() {
      hintEl.textContent = app.me
        ? 'Click the ground to walk · click a Mii for their profile · drag a Mii to pick it up'
        : "You're watching · make your Mii in My Mii to join (or link the one from your other device)";
    }

    /* ---- Linking: one Mii on all your devices ---- */
    const linkBox = $('.al-link'), linkMsg = $('.al-link-msg'), linkInput = $('.al-link-input'), linkCodeEl = $('.al-link-code');
    function updateLinkBox() {
      linkBox.hidden = !(app.store && app.store.canLink);
      $('.al-link-give').hidden = !app.me;
      $('.al-link-take-text').textContent = app.me
        ? 'Want the Mii from another device here instead? Get a code there and type it here. (This replaces the Mii on this device.)'
        : 'Made your Mii on another device? Get a link code there (My Mii → Get a link code) and type it here.';
    }
    const niceErr = (err) => String((err && err.message) || err || 'Something went wrong.');
    $('[data-act="make-code"]').addEventListener('click', async () => {
      linkMsg.textContent = '';
      try {
        const code = await app.store.makeLinkCode();
        linkCodeEl.textContent = code.slice(0, 5) + '-' + code.slice(5);
        linkCodeEl.hidden = false;
        linkMsg.textContent = 'Type this code on your other device within 15 minutes.';
      } catch (err) { linkMsg.textContent = niceErr(err); }
    });
    $('[data-act="use-code"]').addEventListener('click', async () => {
      const code = linkInput.value.replace(/[^a-z0-9]/gi, '');
      if (code.length < 6) { linkMsg.textContent = 'Type the code from your other device.'; return; }
      if (app.me && !confirm('Use the Mii from your other device? The Mii on this device will be replaced.')) return;
      linkMsg.textContent = 'Linking…';
      try {
        await app.store.useLinkCode(code);
        linkMsg.textContent = 'Linked! Loading your Mii…';
        setTimeout(() => location.reload(), 700);
      } catch (err) { linkMsg.textContent = niceErr(err); }
    });
    root.querySelector('.al-nav').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-view]');
      if (b && !b.disabled) setView(b.dataset.view);
    });

    /* ---- My Mii tab: pasting, the bio box and the save button ---- */
    // Save is allowed for a newly pasted Mii, or (once you have a Mii) a changed bio.
    function updateSaveBtn() {
      const bioChanged = app.me && cleanBio(bioEl.value) !== (app.me.bio || '');
      saveBtn.disabled = !(app.pending || bioChanged);
      bioCount.textContent = bioEl.value.length + ' / ' + BIO_MAX;
    }
    bioEl.addEventListener('input', updateSaveBtn);

    /* ---- The Mii editor (miicreator/creator.js) ----
       It reports the Mii being edited on every change ("mii-change"), so the
       Save button always saves exactly what's in the editor. */
    let editor = null, editorLoading = false, editorWarm = false;
    // Fetch the editor's files in the background so My Mii opens quickly.
    function warmEditor() {
      if (editorWarm) return;
      editorWarm = true;
      (window.MiiCreator ? Promise.resolve() : loadScript(new URL(CFG.creatorFile, location.href).href))
        .then(() => window.MiiCreator.preload()).catch(() => {});
    }
    async function openEditor() {
      if (editor || editorLoading) return;
      editorLoading = true;
      try {
        if (!window.MiiCreator) await loadScript(new URL(CFG.creatorFile, location.href).href);
        // the editor's own File → Save saves to the plaza here
        window.MiiCreator.onSave = () => {
          if (app.view !== 'mine') return;
          if (!saveBtn.disabled) saveBtn.click();
          else checkText.textContent = 'Nothing new to save yet. Change your Mii or your bio first.';
        };
        editor = await window.MiiCreator.mount(editorBox, { mii: app.me && app.me.mii });
        const l = editorBox.querySelector('.al-editor-loading');
        if (l) l.remove();
        if (app.view !== 'mine') editor.pause();
      } catch (err) {
        console.error('[mii-plaza]', err);
        const l = editorBox.querySelector('.al-editor-loading');
        if (l) l.textContent = "The Mii editor couldn't load. Please reload the page.";
      } finally { editorLoading = false; }
    }
    let editorMii = null, faceTimer = 0;
    window.addEventListener('mii-change', (e) => {
      editorMii = e.detail.mii;
      showPending();
    });
    // What Save would save: the Mii in the editor, if it's different from the one you have.
    function showPending() {
      const hex = editorMii && isMii(editorMii) ? repairMii(editorMii) : null;
      app.pending = hex && !(app.me && hex === app.me.mii) ? hex : null;
      updateSaveBtn();
      if (!hex) {
        faceImg.hidden = true;
        checkText.textContent = 'Your Mii will show up here.';
        return;
      }
      checkText.textContent = app.pending
        ? (app.me ? 'Ready to save your changes, ' : 'Hi, ') + (miiName(hex) || 'Mii') + '!'
        : 'This is the Mii you saved. Change it in the editor, or just edit your bio.';
      // the face picture: wait until the editing pauses for a moment
      clearTimeout(faceTimer);
      faceTimer = setTimeout(() => {
        faceImg.dataset.url = '';
        faceImg.hidden = false;
        loadWithRetry(faceImg, faceUrl(hex), () => { faceImg.hidden = true; });
      }, 700);
    }
    // Bring a Mii into the editor from a Mii URL or a file.
    function loadIntoEditor(hex, from) {
      if (!hex || !editor) { checkText.textContent = "That doesn't look like a Mii " + (from || 'URL') + '.'; return; }
      editor.load(hex);
      checkText.textContent = 'Loaded into the editor.';
    }
    codeEl.addEventListener('input', () => {
      const hex = parseMii(codeEl.value);
      if (hex) { loadIntoEditor(hex); codeEl.value = ''; }
    });
    $('[data-act="open-file"]').addEventListener('click', () => $('.al-file').click());
    $('.al-file').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (f && window.MiiCreator) loadIntoEditor(window.MiiCreator.miiFromFile(new Uint8Array(await f.arrayBuffer())), 'file');
    });
    // Ctrl+V of a Mii URL anywhere on the My Mii tab loads it too.
    document.addEventListener('paste', (e) => {
      if (app.view !== 'mine' || e.target === codeEl) return;
      const hex = parseMii((e.clipboardData || window.clipboardData).getData('text'));
      if (hex) { e.preventDefault(); loadIntoEditor(hex); }
    });

    saveBtn.addEventListener('click', async () => {
      const hex = app.pending || (app.me && app.me.mii);
      if (!hex) return;
      const name = miiName(hex) || 'Mii', bio = cleanBio(bioEl.value);
      saveBtn.disabled = true; saveBtn.textContent = 'Saving…';
      try {
        await app.store.save(name, hex, bio);
        app.me = { id: app.store.myId, name, mii: hex, bio, updated_at: new Date().toISOString() };
        bioEl.value = bio; showPending();
        setView('lobby');
        await refresh();
        const a = app.actors.get(app.me.id);
        if (a) { a.hop(); a.say('hi everyone!'); }
      } catch (err) {
        console.error('[mii-plaza]', err);
        banner('Could not save your Mii. Please try again.');
      } finally {
        updateSaveBtn();
        saveBtn.textContent = app.me ? 'Save changes' : 'Save & enter plaza';
      }
    });

    /* ---- The plaza: loading everyone's Miis ---- */
    async function refresh() {
      try { app.records = await app.store.loadAll(); }
      catch (err) { console.error('[mii-plaza]', err); return; }
      // Board posts are optional: if the table isn't set up yet, the plaza still works.
      try { buildBoard(await app.store.loadBoard()); }
      catch (err) { console.warn('[mii-plaza] board posts unavailable:', err.message || err); }
      syncActors();
    }
    // Group board posts by speaker name, keeping the admin's order.
    function buildBoard(rows) {
      const m = new Map();
      for (const r of rows || []) {
        const k = normName(r.speaker), t = cleanLine(r.text);
        if (!k || !t) continue;
        if (!m.has(k)) m.set(k, []);
        m.get(k).push(t);
      }
      app.board = m;
    }
    let refreshTimer = 0;
    const refreshSoon = () => { clearTimeout(refreshTimer); refreshTimer = setTimeout(refresh, 400); };

    // Make the plaza match the saved Miis: add new ones, update changed ones,
    // and remove ones that are gone.
    function syncActors() {
      let recs = app.records.filter((r) => r && r.id && isMii(r.mii));
      if (app.me) recs = recs.filter((r) => r.id !== app.me.id).concat([app.me]);
      const seen = new Set();
      for (const r of recs) {
        seen.add(r.id);
        let a = app.actors.get(r.id);
        if (!a) {
          a = new Actor(app, r, r.id === app.store.myId);
          if (app.stage && CFG.miis3d) a.enable3D(app.stage);
          app.actors.set(r.id, a);
          actorsEl.appendChild(a.el);
          a.place();
        } else a.setRecord(r);
      }
      for (const [id, a] of app.actors) {
        if (!seen.has(id) && !a.isMilo) {
          a.drop3D(); a.el.remove(); app.actors.delete(id);
          if (app.cardId === id) hideCard();
        }
      }
      countEl.textContent = app.actors.size + ' here';
    }

    /* ---- Profile card (shown when you click a Mii) ---- */
    const card = $('.al-card');
    const cardFace = card.querySelector('.al-card-face img');
    const q = (sel) => card.querySelector(sel);
    // Fill a value; rows marked data-row hide themselves when the value is empty.
    const fill = (key, text) => {
      q('.al-v-' + key).textContent = text;
      const row = q(`[data-row="${key}"]`);
      if (row) row.hidden = !text;
    };
    function showCard(a) {
      if (!a.rec) return;
      const info = miiInfo(a.rec.hex);
      app.cardId = a.id;
      loadWithRetry(cardFace, faceUrl(a.rec.hex));
      q('.al-card-name').textContent = a.rec.name;
      q('.al-card-you').hidden = !a.isMe;
      q('.al-card-bio').textContent = a.rec.bio; q('.al-card-bio').hidden = !a.rec.bio;
      card.style.setProperty('--fav', info.color);
      q('.al-swatch-sm').style.background = info.color;
      q('.al-v-height').style.width = Math.round(info.height * 100) + '%';
      q('.al-v-weight').style.width = Math.round(info.weight * 100) + '%';
      fill('birthday', info.birthday);
      fill('color', info.colorName);
      fill('gender', info.gender);
      fill('creator', info.creator);
      fill('seen', a.isMe ? 'right now' : timeAgo(a.rec.updatedAt));
      const n = a.lines().length;
      fill('posts', n ? String(n) : '');
      card.hidden = false;
      replay(card, 'al-pop');
    }
    function hideCard() { card.hidden = true; app.cardId = null; }
    card.querySelector('.al-card-close').addEventListener('click', hideCard);

    /* ---- Pointing, clicking, grabbing (like the Mii Channel) ----
       Point at a Mii: it looks at you and shows its name.
       Click a Mii: it reacts and its profile card opens.
       Hold and drag a Mii: you pick it up; let go to drop it.
       Click the ground: your own Mii walks there. */
    const world = $('.al-world');
    // pointer → plaza coordinates (undoing the zoom)
    function toPlaza(e) {
      const r = world.getBoundingClientRect(), z = app.zoom || 1;
      return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z };
    }
    let press = null, held = null, hovered = null, lastLook = 0;
    // Someone's here: remember when, and wake up anyone who dozed off.
    app.lastTouch = performance.now();
    function touched() {
      const now = performance.now();
      if (now - app.lastTouch < 300) return;
      app.lastTouch = now;
      app.actors.forEach((a) => { if (a.state === 'sleep') setTimeout(() => a.wake(), 150 + Math.random() * 900); });
    }
    lobbyEl.addEventListener('pointermove', touched);
    lobbyEl.addEventListener('pointerdown', (e) => {
      touched();
      if (e.target.closest('.al-card, .al-dock')) return;
      const hit = e.target.closest('.al-actor');
      press = { x: e.clientX, y: e.clientY, actor: hit ? app.actors.get(hit.dataset.id) : null, e };
      if (press.actor) lobbyEl.setPointerCapture(e.pointerId);
    });
    lobbyEl.addEventListener('pointermove', (e) => {
      if (press && press.actor && !held && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 7) {
        const a = press.actor;
        if (a.state !== 'drop') { held = a; a.grab(); hideCard(); Sfx.pop(); lobbyEl.classList.add('al-grabbing'); }
      }
      if (held) {
        const p = toPlaza(e), g = app.geo, sc = depthScale(held.ny);
        // the Mii hangs from the pointer by its head; its feet land straight below
        const lift = 34;
        const feetY = p.y + SPRITE_H * sc * 0.82 + lift;
        const nx = clamp((p.x - g.x0) / g.fw, 0, 1), ny = clamp((feetY - g.y0) / g.fh, 0, 1);
        const floorY = g.y0 + ny * g.fh;
        held.carry(nx, ny, Math.max(lift, floorY - (p.y + SPRITE_H * sc * 0.82)), e.movementX || 0, e.movementY || 0);
        return;
      }
      // pointing at a Mii: it turns to look at you and its name shows
      const hit = !press && e.target.closest && e.target.closest('.al-actor');
      const a = hit ? app.actors.get(hit.dataset.id) : null;
      if (a !== hovered) {
        if (hovered) hovered.el.classList.remove('al-hover');
        hovered = a;
        if (a) {
          a.el.classList.add('al-hover');
          if ((a.state === 'idle' || a.state === 'walk') && performance.now() - lastLook > 400) {
            lastLook = performance.now();
            if (a.state === 'walk') a.idle(2.5);
            a.face(0); a.smile(900); a.t = Math.max(a.t, 2);
          }
        }
      }
    });
    lobbyEl.addEventListener('pointerleave', () => { if (hovered) hovered.el.classList.remove('al-hover'); hovered = null; app.pointer = null; });
    lobbyEl.addEventListener('pointermove', (e) => { app.pointer = toPlaza(e); app.pointerAt = performance.now(); });
    // Like the Mii Channel: Miis standing near your pointer turn to look at it,
    // and now and then one gives a little hop or wiggle when it comes close.
    let lastWatch = 0;
    app.watchPointer = (now) => {
      if (now - lastWatch < 250 || !app.pointer || now - (app.pointerAt || 0) > 4000 || held) return;
      lastWatch = now;
      const g = app.geo, p = app.pointer;
      for (const a of app.actors.values()) {
        if (a.state !== 'idle' || a === hovered || a.isMilo) continue;
        const ax = g.x0 + a.nx * g.fw, ay = g.y0 + a.ny * g.fh - 60 * depthScale(a.ny);
        const dx = p.x - ax, dy = p.y - ay, d = Math.hypot(dx, dy);
        if (d > 240) { a.noticed = false; continue; }
        a.face(frameFor(dx, Math.max(dy, 40)));     // look toward the pointer (never all the way round)
        a.t = Math.max(a.t, 0.8);
        if (!a.noticed) { a.noticed = true; if (Math.random() < 0.35) (Math.random() < 0.5 ? a.hop() : a.wiggle()); }
      }
    };
    const endPress = (e) => {
      const pr = press; press = null;
      if (held) {                                         // let go: drop it here
        held.release(); held = null;
        lobbyEl.classList.remove('al-grabbing');
        return;
      }
      if (!pr || e.type === 'pointercancel') return;
      if (pr.actor) return clickMii(pr.actor);
      clickGround(pr.e);
    };
    lobbyEl.addEventListener('pointerup', endPress);
    lobbyEl.addEventListener('pointercancel', endPress);

    function clickMii(a) {
      if (a.isMilo) {                              // Milo: says a board post, or busts a move
        Sfx.pop(); a.hop();
        const ms = a.state === 'drop' ? 0 : a.sayLine();
        if (ms) { if (a.state !== 'walk') a.t = Math.max(a.t, ms / 1000); }
        else if (a.state !== 'drop') a.dance(null, 6);
        return;
      }
      Sfx.pop();
      if (a.state === 'sleep') a.wake();
      a.hop(); a.face(0); a.smile(2500);
      if (a.state !== 'walk') a.t = Math.max(a.t, 3);
      const ms = a.sayLine();
      if (ms) { if (a.state !== 'walk') a.t = Math.max(a.t, ms / 1000); }
      else a.say(a.isMe ? pick(['that\'s me!', '♪', 'hi!']) : pick(['!', 'hehe', 'hi!', '?']));
      showCard(a);
    }
    function clickGround(e) {
      hideCard(); closeMenu();
      const me = app.actors.get(app.store && app.store.myId);
      if (!me) {                                  // watching without a Mii: point at My Mii
        const mineBtn = root.querySelector('[data-view="mine"]');
        if (mineBtn) replay(mineBtn, 'al-nudge');
        return;
      }
      const p = toPlaza(e), g = app.geo;
      const nx = clamp((p.x - g.x0) / g.fw, 0, 1);
      const ny = clamp((p.y - g.y0) / g.fh, 0, 1);
      const ping = document.createElement('div');
      ping.className = 'al-ping';
      ping.style.left = (g.x0 + nx * g.fw) + 'px';
      ping.style.top = (g.y0 + ny * g.fh) + 'px';
      world.appendChild(ping);
      setTimeout(() => ping.remove(), 700);
      me.manualUntil = performance.now() + 15000;
      me.stay = false;
      me.walkTo(nx, ny);
      lobbyEl.classList.add('al-touched');
    }

    /* ---- Everyone else watches a Mii that's picked up, and checks on it when it lands ---- */
    const near = (a, b, r) => Math.hypot((a.nx - b.nx) * app.geo.fw, (a.ny - b.ny) * app.geo.fh) < r;
    app.onlook = (held) => {
      let said = false;
      for (const o of app.actors.values()) {
        if (o === held || (o.state !== 'idle' && o.state !== 'walk') || Math.random() < 0.25) continue;
        setTimeout(() => {
          if (held.state !== 'held' || (o.state !== 'idle' && o.state !== 'walk')) return;
          if (o.state === 'walk') o.idle(2.5);
          o.faceToward(held); o.t = Math.max(o.t, 2.5);
          if (!said && Math.random() < 0.4) { said = true; o.say(pick(['look!', 'up there!', 'my turn next!', 'whoa!', 'where are they going?'])); }
        }, 150 + Math.random() * 600);
      }
    };
    app.onland = (a) => {
      for (const o of app.actors.values()) {
        if (o === a || o.state !== 'idle' || !near(o, a, 150)) continue;
        o.faceToward(a); o.t = Math.max(o.t, 2);
        if (Math.random() < 0.5) setTimeout(() => o.hop(), 200 + Math.random() * 300);
      }
      const helper = [...app.actors.values()].find((o) => o !== a && o.state === 'idle' && near(o, a, 150));
      if (helper && Math.random() < 0.6) setTimeout(() => helper.say(pick(['you ok?', 'nice landing!', 'welcome back!', 'hehe'])), 700);
    };

    // "Gather": everyone stops what they're doing and comes to the front to say hi.
    function gather() {
      closeMenu(); hideCard();
      app.lineup = null; mingleBtn.hidden = true;
      const list = [...app.actors.values()].filter((a) => a.state !== 'held' && a.state !== 'fall' && a.state !== 'drop');
      list.forEach((a, i) => {
        if (a.state === 'sleep') a.wake();
        a.stay = true; a.manualUntil = 0;
        // a little crowd in front of you: rows of up to 7, front row first, slightly curved
        const row = Math.floor(i / 7), inRow = Math.min(7, list.length - row * 7), col = i % 7 - (inRow - 1) / 2;
        a.walkTo(0.5 + col * 0.11 + (row % 2) * 0.05 + (Math.random() - 0.5) * 0.02,
                 0.86 - row * 0.16 - Math.abs(col) * 0.025);
        setTimeout(() => {
          if (!a.stay || a.state === 'held') return;
          a.face(0); a.smile(2200); a.hop();
          if (Math.random() < 0.55) a.say(pick(['hi!', 'hello!', 'you called?', 'here!', 'hiya!']), 1800);
          setTimeout(() => { if (a.stay && !app.lineup) { a.stay = false; a.t = Math.random() * 2; } }, 3500 + Math.random() * 2000);
        }, 2600 + Math.random() * 900);
      });
      Sfx.party();
    }
    $('[data-act="gather"]').addEventListener('click', gather);

    /* ---- Line up (sort) and Mingle ---- */
    const menu = $('.al-menu'), lineBtn = $('[data-act="lineup"]'), mingleBtn = $('[data-act="mingle"]');
    function closeMenu() { menu.hidden = true; lineBtn.classList.remove('al-on'); }
    lineBtn.addEventListener('click', () => { menu.hidden = !menu.hidden; lineBtn.classList.toggle('al-on', !menu.hidden); });
    // what each sort compares (smaller comes first, front row left)
    const SORTS = {
      color: (i) => FAV.indexOf(i.color),
      gender: (i) => (i.gender === 'Male' ? 0 : 1),
      birthday: (i) => (i.month ? i.month * 40 + i.day : 9999),
      name: null,
      height: (i) => -i.height,
      weight: (i) => -i.weight,
    };
    function lineUp(key) {
      closeMenu();
      const list = [...app.actors.values()].filter((a) => !a.isMilo && a.rec && a.rec.hex);
      const info = new Map(list.map((a) => {
        const b = toBytes(a.rec.hex);
        return [a, Object.assign(miiInfo(a.rec.hex), { month: getBits(b, 2, 4), day: getBits(b, 6, 5) })];
      }));
      list.sort((A, B) => (key === 'name' ? A.rec.name.localeCompare(B.rec.name, undefined, { sensitivity: 'base' })
        : SORTS[key](info.get(A)) - SORTS[key](info.get(B))) || A.rec.name.localeCompare(B.rec.name));
      // rows from the back to the front, filled left to right
      const perRow = Math.max(4, Math.ceil(Math.sqrt(list.length * 2.4)));
      const rows = Math.ceil(list.length / perRow);
      list.forEach((a, i) => {
        const row = Math.floor(i / perRow), col = i % perRow;
        const inRow = Math.min(perRow, list.length - row * perRow);
        const nx = 0.5 + (col - (inRow - 1) / 2) * Math.min(0.8 / Math.max(1, perRow - 1), 0.14);
        const ny = rows === 1 ? 0.55 : 0.28 + (row / (rows - 1)) * 0.55;
        if (a.state === 'held') return;
        a.stay = true; a.manualUntil = 0;
        a.walkTo(nx, ny);
      });
      const milo = app.actors.get('milo');
      if (milo && milo.state !== 'drop') { milo.stay = true; milo.walkTo(0.06, 0.92); }   // Milo watches from the side
      app.lineup = key;
      mingleBtn.hidden = false;
      Sfx.party();
    }
    function mingle() {
      app.lineup = null;
      mingleBtn.hidden = true;
      app.actors.forEach((a) => { a.stay = false; if (a.state === 'idle') a.t = Math.random() * 1.5; });
    }
    menu.addEventListener('click', (e) => { const b = e.target.closest('[data-sort]'); if (b) lineUp(b.dataset.sort); });
    mingleBtn.addEventListener('click', mingle);

    /* ---- Zoom ---- */
    app.zoom = 1;
    function setZoom(z) {
      app.zoom = z;
      world.style.transform = z === 1 ? '' : `scale(${z})`;
      root.querySelector('[data-act="zoom-in"]').disabled = z >= CFG.zoomLevels[CFG.zoomLevels.length - 1];
      root.querySelector('[data-act="zoom-out"]').disabled = z <= CFG.zoomLevels[0];
    }
    const zoomStep = (dir) => {
      const L = CFG.zoomLevels, i = L.indexOf(app.zoom);
      setZoom(L[clamp((i < 0 ? 0 : i) + dir, 0, L.length - 1)]);
    };
    $('[data-act="zoom-in"]').addEventListener('click', () => zoomStep(1));
    $('[data-act="zoom-out"]').addEventListener('click', () => zoomStep(-1));
    setZoom(1);

    /* ---- Music (optional: your own file in musicUrl) ---- */
    const musicBtn = $('[data-act="music"]');
    if (CFG.musicUrl) {
      const music = new Audio(CFG.musicUrl);
      music.loop = true; music.volume = 0.35;
      musicBtn.hidden = false;
      let on = localStorage.getItem('al_music') !== 'off';
      const sync = () => { musicBtn.classList.toggle('al-on', on); if (on && app.view === 'lobby') music.play().catch(() => {}); else music.pause(); };
      musicBtn.addEventListener('click', () => { on = !on; localStorage.setItem('al_music', on ? 'on' : 'off'); sync(); });
      addEventListener('pointerdown', () => { if (on && music.paused && app.view === 'lobby') music.play().catch(() => {}); }, { once: true });
      app.syncMusic = sync;
    }

    /* ---- Dance parties: everyone in the plaza dances the same dance together ---- */
    const partyBtn = $('[data-act="party"]');
    const nextPartyIn = () => { const [a, b] = CFG.partyEvery; return b > 0 ? (a + Math.random() * (b - a)) * 1000 : Infinity; };
    let partyAt = performance.now() + (CFG.firstPartyAfter > 0 ? CFG.firstPartyAfter * 1000 : nextPartyIn()), partyUntil = 0;
    function startParty() {
      const now = performance.now();
      const d = (app.stage && CFG.miis3d && app.stage.randomDance())
        || (Math.random() < CFG.miloShare && miloDance()) || pick(MII_DANCES.filter((x) => x.party !== false));
      for (const a of app.actors.values()) {
        if ((a.isMe && now < a.manualUntil) || a.state === 'held' || a.state === 'fall' || a.state === 'drop') continue;   // busy: excused
        a.dance(d, CFG.partySeconds + Math.random() * 1.5);
      }
      Sfx.party();
      partyUntil = now + CFG.partySeconds * 1000;
      partyAt = partyUntil + nextPartyIn();
    }
    partyBtn.hidden = !CFG.partyButton;
    partyBtn.addEventListener('click', () => { if (app.view !== 'lobby') setView('lobby'); startParty(); });
    app.party = startParty;

    // The 3D layer (plaza-3d.js): 3D Mii bodies, and Milo dropping in.
    async function setup3D() {
      if (!CFG.miis3d && !CFG.miloInPlaza) return;
      try {
        const mod = await import(new URL(CFG.stageFile, location.href).href);
        app.stage = await mod.createStage(lobbyEl);
      } catch (err) {
        console.warn('[mii-plaza] 3D plaza unavailable, using the Mii pictures:', err.message || err);
        return;
      }
      if (CFG.miis3d) app.actors.forEach((a) => a.enable3D(app.stage));
      spawnMilo();
    }
    function spawnMilo() {
      if (!CFG.miloInPlaza || !app.stage || app.actors.has('milo')) return;
      const a = new MiloActor(app, app.stage);
      app.actors.set('milo', a);
      actorsEl.appendChild(a.el);
      a.place();
      countEl.textContent = app.actors.size + ' here';
      Sfx.drop();
    }
    app.spawnMilo = spawnMilo;

    let last = performance.now();
    // The animation loop: updates every Mii about 60 times a second, but only
    // while the plaza tab is showing and the browser tab is visible.
    function tick(t) {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (app.view === 'lobby' && !document.hidden) {
        app.actors.forEach((a) => a.update(dt));
        if (app.watchPointer) app.watchPointer(t);
        if (app.stage) {                               // pose and draw the 3D bodies, then put the heads on
          app.stage.render(dt);
          app.actors.forEach((a) => a.placeHead());
        }
        if (t > partyAt && app.actors.size > 1) startParty();
        if (partyUntil && t > partyUntil) partyUntil = 0;
      }
      requestAnimationFrame(tick);
    }

    // Start-up: connect to the database (or fall back to offline mode), load
    // your saved Mii, open the right tab, then load everyone else.
    (async function init() {
      if (CFG.supabaseUrl && CFG.supabaseAnonKey) {
        try { app.store = await supabaseStore(); }
        catch (err) {
          console.error('[mii-plaza]', err);
          banner('Could not reach the online plaza, so this is offline demo mode.');
        }
      }
      if (!app.store) {
        app.store = localStore();
        if (!CFG.supabaseUrl) banner('Offline demo mode: only you can see this plaza. Add Supabase keys in config.js to go online.');
      }
      try {
        const mine = await app.store.loadMine();
        if (mine && isMii(mine.mii)) app.me = { id: mine.id, name: cleanName(mine.name) || miiName(mine.mii), mii: mine.mii, bio: cleanBio(mine.bio), updated_at: mine.updated_at };
      } catch (err) { console.error('[mii-plaza]', err); }
      loadMilo().then(setup3D);                       // in the background; Mii pictures until it's ready
      // Get the Mii editor ready: soon for visitors without a Mii, otherwise when they point at My Mii.
      const mineBtn = root.querySelector('[data-view="mine"]');
      ['pointerenter', 'focus', 'touchstart'].forEach((ev) => mineBtn.addEventListener(ev, warmEditor, { once: true, passive: true }));
      if (!app.me) setTimeout(warmEditor, 3000);
      $('.al-loading').remove();
      setView('lobby');                               // everyone can watch, Mii or not
      if (app.me) app.store.save(app.me.name, app.me.mii, app.me.bio).catch(() => {});
      await refresh();
      app.store.subscribe(refreshSoon);
      requestAnimationFrame(tick);
    })();
  }

  window.AvatarLobby = { mount, parseMii, miiName, repairMii, dances: MII_DANCES };
  const auto = () => document.querySelectorAll('[data-avatar-lobby]').forEach(mount);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
  else auto();
})();
