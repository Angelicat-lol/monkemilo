/*!
 * Plaza Admin
 * -----------
 * Moderate what the Miis say: hide, delete, reorder or reassign board lines,
 * add lines by hand, import pasted Cbox posts, and clear bios or remove Miis.
 * Online it uses the same Supabase project as the plaza (admins only, enforced
 * by the database rules in supabase-setup.sql). Without keys in config.js it
 * edits the offline demo plaza saved in this browser.
 */
(function () {
  'use strict';

  const CFG = Object.assign({
    supabaseUrl: '', supabaseAnonKey: '', table: 'miis', boardTable: 'board_lines',
  }, window.AVATAR_LOBBY_CONFIG || {});

  const $ = (s) => document.querySelector(s);
  const normName = (n) => String(n || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const clean = (t, max) => String(t || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  const el = (tag, props, ...kids) => {
    const e = Object.assign(document.createElement(tag), props || {});
    for (const k of kids) if (k != null) e.append(k);
    return e;
  };

  function status(msg, bad) {
    const s = $('#status');
    s.textContent = msg || ''; s.hidden = !msg; s.classList.toggle('bad', !!bad);
  }
  const fail = (err) => { console.error('[plaza-admin]', err); status('Something went wrong: ' + (err.message || err), true); };

  /* ---------------- data: online (Supabase) or offline (this browser) ---------------- */
  function onlineApi(sb) {
    const B = CFG.boardTable, M = CFG.table;
    const ok = ({ data, error }) => { if (error) throw error; return data; };
    return {
      mode: 'online',
      async lines() { return ok(await sb.from(B).select('id,cbox_name,speaker,text,position,hidden,posted_at').order('position', { ascending: true })) || []; },
      async add(rows) { ok(await sb.from(B).insert(rows)); },
      async update(id, patch) { ok(await sb.from(B).update(patch).eq('id', id)); },
      async remove(id) { ok(await sb.from(B).delete().eq('id', id)); },
      async miis() { return ok(await sb.from(M).select('id,name,bio,updated_at').order('updated_at', { ascending: false })) || []; },
      async clearBio(id) { ok(await sb.from(M).update({ bio: '' }).eq('id', id)); },
      async removeMii(id) { ok(await sb.from(M).delete().eq('id', id)); },
    };
  }

  function localApi() {
    const KB = 'al_local_board', KM = 'al_local_miis';
    const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } };
    const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    return {
      mode: 'local',
      async lines() { return read(KB).sort((a, b) => a.position - b.position); },
      async add(rows) {
        const all = read(KB);
        let id = all.reduce((m, r) => Math.max(m, r.id || 0), 0);
        for (const r of rows) all.push(Object.assign({ id: ++id, hidden: false, cbox_name: '', posted_at: new Date().toISOString() }, r));
        write(KB, all);
      },
      async update(id, patch) { write(KB, read(KB).map((r) => (r.id === id ? Object.assign({}, r, patch) : r))); },
      async remove(id) { write(KB, read(KB).filter((r) => r.id !== id)); },
      async miis() { return read(KM).sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || '')); },
      async clearBio(id) { write(KM, read(KM).map((r) => (r.id === id ? Object.assign({}, r, { bio: '' }) : r))); },
      async removeMii(id) { write(KM, read(KM).filter((r) => r.id !== id)); },
    };
  }

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src));
      document.head.appendChild(s);
    });
  }

  /* ---------------- state + rendering ---------------- */
  let api = null, lines = [], miis = [];

  async function reload() {
    try {
      [lines, miis] = await Promise.all([api.lines(), api.miis()]);
      renderLines(); renderMiis();
    } catch (err) { fail(err); }
  }

  // Run a change, then refresh the lists.
  async function act(fn) {
    try { await fn(); status(''); } catch (err) { fail(err); }
    await reload();
  }

  function renderLines() {
    const box = $('#lines');
    const q = $('#filter').value.trim().toLowerCase();
    const names = new Map(miis.map((m) => [normName(m.name), m.name]));
    const shown = q ? lines.filter((l) => (l.speaker + ' ' + l.text + ' ' + l.cbox_name).toLowerCase().includes(q)) : lines;
    box.replaceChildren();
    if (!shown.length) { box.append(el('div', { className: 'empty', textContent: q ? 'No lines match.' : 'No board lines yet.' })); return; }

    shown.forEach((l, i) => {
      // reorder: swap places with the line above/below in this list
      const move = (dir) => act(async () => {
        const other = shown[i + dir];
        let a = l.position, b = other.position;
        if (a === b) b = a + dir * 0.001;
        await api.update(l.id, { position: b });
        await api.update(other.id, { position: a });
      });
      const up = el('button', { type: 'button', textContent: '↑', title: 'Say earlier', disabled: i === 0, onclick: () => move(-1) });
      const down = el('button', { type: 'button', textContent: '↓', title: 'Say later', disabled: i === shown.length - 1, onclick: () => move(1) });

      const who = el('input', { value: l.speaker, maxLength: 40, title: 'Which Mii says this' });
      who.addEventListener('change', () => {
        const v = clean(who.value, 40);
        if (!v) { who.value = l.speaker; return; }
        act(() => api.update(l.id, { speaker: v }));
      });
      const hit = names.get(normName(l.speaker));
      const match = el('span', { className: 'match' + (hit ? ' yes' : ''), textContent: hit ? 'Said by Mii "' + hit + '"' : 'No Mii with this name yet' });
      const from = l.cbox_name && normName(l.cbox_name) !== normName(l.speaker) ? el('small', { textContent: 'Posted on the board as "' + l.cbox_name + '"' }) : null;

      const txt = el('textarea', { value: l.text, rows: 2, maxLength: 200 });
      txt.addEventListener('change', () => {
        const v = clean(txt.value, 200);
        if (!v) { txt.value = l.text; return; }
        act(() => api.update(l.id, { text: v }));
      });

      const hide = el('button', { type: 'button', className: 'btn small', textContent: l.hidden ? 'Show' : 'Hide',
        title: l.hidden ? 'Let the Mii say this' : 'Stop the Mii saying this', onclick: () => act(() => api.update(l.id, { hidden: !l.hidden })) });
      const del = el('button', { type: 'button', className: 'btn small danger', textContent: 'Delete',
        onclick: () => { if (confirm('Delete this line for good?')) act(() => api.remove(l.id)); } });

      box.append(el('div', { className: 'line' + (l.hidden ? ' is-hidden' : '') },
        el('div', { className: 'order' }, up, down),
        el('div', { className: 'who' }, who, match, from),
        el('div', { className: 'txt' }, txt),
        el('div', { className: 'acts' }, hide, del)));
    });
  }

  function renderMiis() {
    const box = $('#miis');
    box.replaceChildren();
    if (!miis.length) { box.append(el('div', { className: 'empty', textContent: 'No Miis yet.' })); return; }
    for (const m of miis) {
      const said = lines.filter((l) => normName(l.speaker) === normName(m.name)).length;
      box.append(el('div', { className: 'mii' },
        el('div', null, el('div', { textContent: m.name }), el('small', { className: 'match', textContent: said ? said + ' board line' + (said > 1 ? 's' : '') : 'no board lines' })),
        el('div', { className: 'bio', textContent: m.bio ? '“' + m.bio + '”' : '(no bio)' }),
        el('div', { className: 'acts' },
          el('button', { type: 'button', className: 'btn small', textContent: 'Clear bio', disabled: !m.bio,
            onclick: () => act(() => api.clearBio(m.id)) }),
          el('button', { type: 'button', className: 'btn small danger', textContent: 'Remove Mii',
            onclick: () => { if (confirm('Remove ' + m.name + ' from the plaza?')) act(() => api.removeMii(m.id)); } }))));
    }
  }

  /* ---------------- controls ---------------- */
  $('#filter').addEventListener('input', renderLines);

  document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b));
    document.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== b.dataset.tab; });
  }));

  // new lines go to the end of the order
  const nextPos = (k) => Math.max(Date.now() / 1000, ...lines.map((l) => l.position + 1)) + k * 0.001;

  $('#add-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const who = clean($('#add-who').value, 40), text = clean($('#add-text').value, 200);
    if (!who || !text) return;
    act(async () => {
      await api.add([{ speaker: who, cbox_name: '', text, position: nextPos(0) }]);
      $('#add-text').value = '';
    });
  });

  $('#import-btn').addEventListener('click', () => {
    const rows = [];
    for (const raw of $('#import-text').value.split(/\r?\n/)) {
      const m = raw.match(/^\s*([^:]{1,40}?)\s*:\s*(.+)$/);
      if (!m) continue;
      const who = clean(m[1], 40), text = clean(m[2], 200);
      if (who && text) rows.push({ speaker: who, cbox_name: who, text, position: nextPos(rows.length) });
    }
    if (!rows.length) { $('#import-msg').textContent = 'Nothing to import: use one "Name: message" per line.'; return; }
    act(async () => {
      await api.add(rows);
      $('#import-text').value = '';
      $('#import-msg').textContent = 'Imported ' + rows.length + ' line' + (rows.length > 1 ? 's' : '') + '.';
    });
  });

  /* ---------------- start ---------------- */
  function showAdmin() {
    $('#login').hidden = true; $('#admin').hidden = false;
    reload();
  }

  (async function init() {
    if (!(CFG.supabaseUrl && CFG.supabaseAnonKey)) {
      api = localApi();
      status('Offline demo mode: editing the test plaza saved in this browser. Add Supabase keys in config.js to moderate the real plaza.');
      showAdmin();
      return;
    }
    try {
      if (!window.supabase) await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
      // A separate login slot, so signing in here never replaces your own Mii on the plaza page.
      const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { storageKey: 'plaza-admin-auth' } });
      api = onlineApi(sb);
      $('#webhook-url').textContent = CFG.supabaseUrl.replace(/\/$/, '') + '/functions/v1/cbox-webhook?key=YOUR-SECRET';
      $('#webhook-info').hidden = false;

      const enter = async () => {
        const { data, error } = await sb.rpc('is_plaza_admin');
        if (error) throw error;
        if (!data) {
          status('Signed in, but this account isn\'t an admin yet. Run the "make yourself admin" line in supabase-setup.sql.', true);
          $('#signout').hidden = false; $('#admin').hidden = true; $('#login').hidden = true;
          return;
        }
        status(''); $('#signout').hidden = false; showAdmin();
      };
      $('#signout').addEventListener('click', async () => { await sb.auth.signOut(); location.reload(); });

      const { data: { session } } = await sb.auth.getSession();
      if (session && !session.user.is_anonymous) await enter();
      else {
        $('#login').hidden = false;
        $('#login-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const { error } = await sb.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#password').value });
          if (error) { status('Sign in failed: ' + error.message, true); return; }
          try { await enter(); } catch (err) { fail(err); }
        });
      }
      // keep the list fresh while new board posts arrive
      sb.channel('admin-board').on('postgres_changes', { event: '*', schema: 'public', table: CFG.boardTable }, () => { if (!$('#admin').hidden) reload(); }).subscribe();
    } catch (err) { fail(err); }
  })();
})();
