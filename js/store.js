/* Dati sul telefono (localStorage) e backup. ls = localStorage (nei test: finto). */
(function (D) {
  'use strict';
  const KEY = 'freccette.data.v1';
  function fresh() {
    return { v: 1, players: [], matches: [], trainings: [], backupAt: 0,
      settings: { listen: 'tap', start: 501, in: 'straight', out: 'double', legs: 3, legsMode: 'best', sets: 0, setsMode: 'best', lineup: [], pad: false, trainP: '', fast: 'on', statHide: [], statEmpty: 'hide' } };
  }
  function load(ls) {
    try {
      const d = JSON.parse(ls.getItem(KEY));
      if (d && d.v === 1) return Object.assign(fresh(), d, { settings: Object.assign(fresh().settings, d.settings) });
    } catch (e) {                                            // dati rovinati: si riparte, ma se ne tiene una copia
      try { ls.setItem(KEY + '.rotto', ls.getItem(KEY)); } catch (e2) { /* niente */ }
    }
    return fresh();
  }
  function save(ls, data) { try { ls.setItem(KEY, JSON.stringify(data)); return true; } catch (e) { return false; } }
  function uid(prefix) { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function exportJSON(data, now) { return JSON.stringify({ app: 'freccette', v: 1, at: now, players: data.players, matches: data.matches, trainings: data.trainings || [] }); }
  // unisce senza doppioni (per id); ritorna quanti nuovi
  function importJSON(data, text) {
    let f = null;
    try { f = JSON.parse(text); } catch (e) { f = null; }
    if (!f || f.app !== 'freccette' || !Array.isArray(f.players) || !Array.isArray(f.matches)) throw new Error('file');
    let np = 0, nm = 0;
    f.players.forEach((p) => { if (p && p.id && !data.players.some((q) => q.id === p.id)) { data.players.push(p); np++; } });
    f.matches.forEach((m) => { if (m && m.id && m.cfg && !data.matches.some((q) => q.id === m.id)) { data.matches.push(m); nm++; } });
    data.matches.sort((a, b) => a.created - b.created);
    let nt = 0;                                              // allenamenti (dalla 0.3.0; i backup vecchi non li hanno)
    if (!Array.isArray(data.trainings)) data.trainings = [];
    (Array.isArray(f.trainings) ? f.trainings : []).forEach((t) => { if (t && t.id && t.drill && !data.trainings.some((q) => q.id === t.id)) { data.trainings.push(t); nt++; } });
    data.trainings.sort((a, b) => a.created - b.created);
    return { players: np, matches: nm, trainings: nt };
  }
  // partita da riprendere: non finita e non chiusa
  const isOpen = (m) => !m.done && !m.closed;
  function current(data) { for (let i = data.matches.length - 1; i >= 0; i--) if (isOpen(data.matches[i])) return data.matches[i]; return null; }
  // una partita alla volta (0.8.0): quando ne inizia una, quelle lasciate a metà si chiudono (restano nello storico, i tiri contano nelle medie)
  function closeOpen(data) { let n = 0; data.matches.forEach((m) => { if (isOpen(m)) { m.closed = true; n++; } }); return n; }
  // all'avvio e dopo un ripristino: segna finite quelle che dai tiri risultano finite e chiude quelle superate da una più nuova
  function tidy(data) {
    let n = 0;
    data.matches.forEach((m, i) => {
      if (!isOpen(m)) return;
      try { const st = D.game.replay(m.cfg, m.turns); if (st.done) { m.done = true; m.winner = st.winner; n++; return; } } catch (e) { /* partita illeggibile: si chiude o resta com'è */ }
      if (i < data.matches.length - 1) { m.closed = true; n++; }
    });
    return n;
  }
  D.store = { KEY, fresh, load, save, uid, exportJSON, importJSON, current, isOpen, closeOpen, tidy };
})(globalThis.D = globalThis.D || {});
