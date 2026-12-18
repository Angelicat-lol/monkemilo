/* =====================================================================
   MII CREATOR
   Runs the classic Mii Editor (classicGUI.swf by senocular, 2008) with
   Ruffle, a Flash player written in JavaScript. Because the editor runs on
   monkemilo.com itself, the page can:
     - always know the Mii being edited (the editor keeps it in the browser's
       storage on every change), and announce it with a "mii-change" event
     - react to the editor's own File → Save (download it, or save it to the
       plaza), and make XML → Save download the .xml
     - load a Mii into the editor
   Used by miicreator.html (on its own) and by the plaza's My Mii tab.
   Nothing in the editor itself is changed.
   ===================================================================== */
(function () {
  'use strict';
  if (window.MiiCreator) return;

  const HERE = new URL('.', document.currentScript ? document.currentScript.src : location.href).href;  // .../miicreator/
  // EDITABLE: where things are
  const FILES = {
    editor: HERE + 'classicGUI.swf',
    ruffle: [HERE + 'ruffle/ruffle.js', 'https://unpkg.com/@ruffle-rs/ruffle@0.8.0/ruffle.js'],  // first that loads wins
    page: new URL('../miicreator.html', HERE).href,     // where Mii URLs point (the Mii Creator page)
  };
  const DEFAULT_BOY = '000000640065006600610075006c00740042006f0079404080807f5fc242899800044240318028a2088c08401448b88d008a008a25040000000000000000000000000000000000000000';
  const DEFAULT_GIRL = '400000640065006600610075006c007400470072006c404080807f73c242899800041840018028a2106c08401448b88d008a008a25040000000000000000000000000000000000000000';
  const HEX = /[0-9a-f]{148}/i;
  // Drawing mode: "webgl" (default), or try ?renderer=canvas in the address if the editor stays black.
  const RENDERER = (new URLSearchParams(location.search).get('renderer') || '').replace(/[^a-z-]/g, '') || 'webgl';

  /* ---------------- the editor's web requests, answered by this page ----------------
     The editor was made for miieditor.com, which had a few server scripts.
     The page answers them itself, so no server code is needed. */
  const realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (/MiiEditor_defaults\.xml/.test(url)) {
      return Promise.resolve(new Response(
        `<defaults><script/><baseUrl>${FILES.page}</baseUrl>` +
        `<onlineValidationScript>scripts/connected.php</onlineValidationScript>` +
        `<uploadScript>scripts/uploadfile.php</uploadScript><downloadScript>scripts/downloadfile.php</downloadScript>` +
        `<downloadTarget>_self</downloadTarget></defaults>`, { headers: { 'Content-Type': 'text/xml' } }));
    }
    // "are we online?" → yes, so File → Save / XML are switched on
    if (/scripts\/connected\.php/.test(url)) return Promise.resolve(new Response('true'));
    return realFetch(input, init);
  };
  // The Save buttons send the Mii to "downloadfile.php" as a form; handle it here instead.
  const realSubmit = HTMLFormElement.prototype.submit;
  HTMLFormElement.prototype.submit = function () {
    if (/downloadfile\.php/.test(this.action)) return handleSave(new URL(this.action, location.href));
    return realSubmit.call(this);
  };
  const realOpen = window.open;
  window.open = function (u) {
    if (u && /downloadfile\.php/.test(u)) { handleSave(new URL(u, location.href)); return null; }
    return realOpen.apply(window, arguments);
  };

  function handleSave(u) {
    const type = u.searchParams.get('type') || 'mii';
    const name = (u.searchParams.get('name') || 'mii').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'mii';
    const data = u.searchParams.get('mii') || '';
    const hex = ((data.match(HEX) || [])[0] || '').toLowerCase();
    if (type === 'xml') {
      const xml = data.slice(data.indexOf('<'));
      if (xml.startsWith('<')) download(new Blob([xml], { type: 'text/xml' }), name + '.xml');
    } else if (hex) {
      // The plaza takes over File → Save (saves to the plaza); on its own it downloads a .mii file.
      if (typeof API.onSave === 'function') API.onSave(hex);
      else download(new Blob([hexToBytes(hex)], { type: 'application/octet-stream' }), name + '.mii');
    }
  }
  function download(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const hexToBytes = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
  const bytesToHex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

  /* ---------------- the Mii being edited ----------------
     The editor saves the current Mii in the browser's storage (a Flash
     "SharedObject" called localMiis) every time anything changes. */
  function storedMii() {
    for (const k of Object.keys(localStorage)) {
      if (!/classicGUI\.swf\/localMiis$/.test(k)) continue;
      try { const m = atob(localStorage.getItem(k)).match(HEX); if (m) return m[0].toLowerCase(); } catch (e) {}
    }
    return null;
  }
  // The name inside a Mii code (10 UTF-16 letters from byte 2).
  function miiName(hex) {
    let s = '';
    for (let i = 4; i < 44; i += 4) { const c = parseInt(hex.slice(i, i + 4), 16); if (!c) break; s += String.fromCharCode(c); }
    return s.trim();
  }
  const miiUrl = (hex) => FILES.page + '?mii=' + hex;
  // Find a Mii in anything: a Mii URL, a code, or the text of an .xml file.
  const findMii = (text) => ((String(text || '').match(HEX) || [])[0] || '').toLowerCase() || null;
  // A .mii file's bytes (or an .xml file) → code
  function miiFromFile(bytes) {
    if (bytes.length >= 74 && bytes.length <= 76) return bytesToHex(bytes.slice(0, 74));
    return findMii(new TextDecoder().decode(bytes));
  }

  let current = null, watching = false;
  function watch() {
    const m = storedMii();
    if (m && m !== current) {
      current = m;
      window.dispatchEvent(new CustomEvent('mii-change', { detail: { mii: m, name: miiName(m), url: miiUrl(m) } }));
    }
  }

  /* ---------------- Ruffle and the editor ---------------- */
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('could not load ' + src));
      document.head.appendChild(s);
    });
  }
  let ruffleReady = null;
  function loadRuffle() {
    if (ruffleReady) return ruffleReady;
    window.RufflePlayer = window.RufflePlayer || {};
    window.RufflePlayer.config = Object.assign({
      autoplay: 'on', unmuteOverlay: 'hidden', splashScreen: false, letterbox: 'on',
      backgroundColor: '#000000', contextMenu: 'rightClickOnly', polyfills: false, logLevel: 'error',
      // Ruffle's newest drawing mode (WebGPU) shows a black screen in some browsers (e.g. Firefox),
      // so use WebGL; without WebGL it falls back to plain canvas drawing by itself.
      preferredRenderer: RENDERER,
    }, window.RufflePlayer.config || {});
    ruffleReady = (async () => {
      for (const src of FILES.ruffle) {
        try { await loadScript(src); if (window.RufflePlayer.newest) return; } catch (e) { /* try the next one */ }
      }
      throw new Error('The Mii editor could not be loaded (Ruffle is missing).');
    })();
    return ruffleReady;
  }

  // Get the editor's files early (before anyone opens it), so it starts quickly later.
  let preloaded = null;
  function preload() {
    if (preloaded) return preloaded;
    const get = (u) => realFetch(u, { priority: 'low' }).then((r) => r.arrayBuffer()).catch(() => {});
    preloaded = loadRuffle().then(() => Promise.all([
      get(FILES.editor), get(HERE + 'assets.swf?1.0.0.57b'), get(new URL('ruffle_web_bg.QDRSAAAZ.wasm', FILES.ruffle[0]).href),
    ])).catch(() => {});
    return preloaded;
  }

  // Put the editor into an element. mii: a code to start with (else the last one edited, else a default boy).
  async function mount(container, { mii } = {}) {
    await loadRuffle();
    let player = null;
    const editor = {
      load(hex) {
        hex = findMii(hex);
        if (!hex) return false;
        if (player) player.remove();
        player = window.RufflePlayer.newest().createPlayer();
        player.className = 'mc-player';
        player.style.cssText = 'display:block;width:100%;height:100%';
        container.appendChild(player);
        player.load({
          url: FILES.editor,
          parameters: { miibaseurl: FILES.page, mii: hex },   // the Mii URL bar points to the Mii Creator page
          allowScriptAccess: true,
          base: HERE,                                       // the editor finds assets.swf next to itself
          preferredRenderer: RENDERER,
        }).catch((e) => {
          console.error('[mii-creator]', e);
          container.insertAdjacentHTML('beforeend', '<div style="position:absolute;inset:0;display:grid;place-items:center;color:#cfe;font:16px sans-serif;text-align:center;padding:20px">The Mii editor could not start: ' + String(e && e.message || e).replace(/</g, '&lt;') + '</div>');
        });
        return true;
      },
      // pause / carry on (e.g. while its tab is hidden)
      pause() { if (player && player.suspend) player.suspend(); },
      resume() { if (player && player.resume) player.resume(); },
    };
    editor.load(findMii(mii) || storedMii() || DEFAULT_BOY);
    if (!watching) { watching = true; setInterval(watch, 400); }
    return editor;
  }

  const API = {
    mount, preload, findMii, miiFromFile, miiName, miiUrl, download, hexToBytes,
    current: () => current,
    DEFAULT_BOY, DEFAULT_GIRL,
    onSave: null,      // set to a function(hex) to take over the editor's File → Save
  };
  window.MiiCreator = API;

  /* ---------------- miicreator.html (the page on its own) ---------------- */
  function initPage() {
    const $ = (id) => document.getElementById(id);
    const box = $('mc-editor');
    if (!box) return;
    let statusT = 0;
    const status = (msg) => {
      const el = $('mc-status');
      el.textContent = msg; el.hidden = !msg;
      clearTimeout(statusT);
      if (msg) statusT = setTimeout(() => (el.hidden = true), 4000);
    };
    window.addEventListener('mii-change', (e) => { $('mc-name').textContent = e.detail.name || 'Mii'; });
    const fromUrl = findMii(new URLSearchParams(location.search).get('mii'));
    let ed = null;
    mount(box, { mii: fromUrl }).then((e) => (ed = e)).catch((e) => status(e.message));
    const load = (hex) => {
      hex = findMii(hex);
      if (!hex || !ed) return false;
      history.replaceState(null, '', '?mii=' + hex);
      return ed.load(hex);
    };
    $('mc-copy').addEventListener('click', async () => {
      if (!current) return;
      try { await navigator.clipboard.writeText(miiUrl(current)); status('Mii URL copied.'); }
      catch (e) { prompt('Copy your Mii URL:', miiUrl(current)); }
    });
    $('mc-download').addEventListener('click', () => {
      if (current) download(new Blob([hexToBytes(current)]), (miiName(current) || 'mii') + '.mii');
    });
    $('mc-open').addEventListener('click', () => $('mc-file').click());
    $('mc-file').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      status(load(miiFromFile(new Uint8Array(await f.arrayBuffer()))) ? 'Loaded ' + f.name + '.' : "That file doesn't look like a Mii.");
    });
    $('mc-paste').addEventListener('click', async () => {
      let text = '';
      try { text = await navigator.clipboard.readText(); } catch (e) { /* asked below */ }
      if (!load(text)) { text = prompt('Paste a Mii URL or Mii code:') || ''; if (text && !load(text)) status("That doesn't look like a Mii URL."); }
    });
    $('mc-new-boy').addEventListener('click', () => load(DEFAULT_BOY));
    $('mc-new-girl').addEventListener('click', () => load(DEFAULT_GIRL));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPage); else initPage();
})();
