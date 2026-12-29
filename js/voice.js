/* Voce (Safari: webkitSpeechRecognition) e bip. È l'unica parte legata alle funzioni del browser. */
(function (D) {
  'use strict';
  const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  let rec = null, want = false, mode = 'tap', h = {}, denied = false, startedAt = 0, cue = false, quick = 0;
  // Risposta veloce: Safari manda il testo anche mentre parli (risultati «provvisori»). Dalla 0.7.1 ogni testo nuovo si
  // segna subito: h.fast(alts, key, provvisori) rilegge la frase da capo e sostituisce i suoi tiri, quindi si corregge da sola.
  // Il microfono di «Un tocco» invece si ferma solo se il turno è pieno e il testo resta uguale per FAST_MS.
  const FAST_MS = 350, IDLE_MS = 8000, STALL_MS = 2500, QUIET_MS = 45000;                     // IDLE_MS: «Un tocco» si spegne dopo 8 s senza sentire niente
  // STALL_MS: testo fermo da cui non si è capito nessun tiro = Safari è incantato: si legge com'è e si riparte con una frase nuova (0.9.0)
  // QUIET_MS: «Sempre» senza sentire niente da un po': si riaccende da solo, Safari a volte smette senza dirlo
  let sess = 0, stallT = 0, quietT = 0, fastT = 0, idleT = 0, fastKey = '', fastText = '', hist = {}, tl = {};
  // tl[key] = come è andata la frase: [testo provvisorio, ms in cui è rimasto uguale]; serve a capire se «20 e 5» era un numero o due tiri
  const LOGMAX = 120;
  const emit = (s) => { if (h.onState) h.onState(s); };
  function supported() { return !!SR; }
  function make() {
    const r = new SR(), id = ++sess;
    r.lang = 'it-IT'; r.interimResults = !!h.fast; r.maxAlternatives = 5; r.continuous = true;   // anche con «Un tocco»: una pausa tra due numeri non chiude l'ascolto
    r.onresult = (e) => {
      if (rec !== r) return;                                 // risultato di un ascolto già chiuso
      idle();
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i], key = id + ':' + i;
        const alts = [];
        for (let j = 0; j < res.length; j++) alts.push(res[j].transcript);
        if (!res.isFinal) { if (h.fast) interim(alts, key); if (rec !== r) return; continue; }
        if (fastKey === key) { clearTimeout(fastT); clearTimeout(stallT); fastKey = ''; }
        const more = moreOf(key, true);
        note(alts, key);
        delete hist[key]; delete tl[key];
        if (h.onResult && h.onResult(alts, key, more) === 'full' && mode === 'tap') { stop(); return; }
        if (rec !== r) return;
      }
    };
    // suono di avvio: solo quando il microfono è davvero acceso, e non quando l'ascolto riparte da solo
    r.onstart = () => { if (rec === r && cue) { cue = false; chime('mic'); } };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { want = false; denied = true; }
      if (h.onError) h.onError(e.error);
    };
    r.onend = () => {
      if (rec && rec !== r) return;                          // fine di un ascolto vecchio: si ignora
      rec = null;
      if (want) {                                            // riparte da solo («Un tocco»: finché non è spento da turno pieno, tocco o silenzio)
        // si chiude subito: tre altri tentativi, poi pausa (niente giri a vuoto)
        if (Date.now() - startedAt >= 1000) quick = 0;
        else if (++quick > 3) { want = false; emit('paused'); return; }
        if (quick) setTimeout(again, 400); else again();
        return;
      }
      want = false; emit(denied ? 'denied' : 'idle');
    };
    return r;
  }
  function again() {
    if (!want || rec) return;
    hist = {}; tl = {};                                      // le frasi dell'ascolto finito non servono più
    try { rec = make(); rec.start(); startedAt = Date.now(); idle(); emit('listening'); } catch (err) { rec = null; want = false; emit('paused'); }
  }
  // chiude la frase in corso e riparte con una nuova; i tiri già segnati restano. snd = con il suono di avvio
  function renew(snd) {
    if (!want) return false;
    const r = rec;
    clearTimeout(fastT); clearTimeout(stallT); fastKey = ''; fastText = ''; hist = {}; tl = {};
    rec = null; startedAt = 0; quick = 0; cue = !!snd;       // startedAt 0: la fine voluta non conta come «si chiude subito»
    if (r) { try { r.abort(); } catch (e) { /* già fermo */ } }
    setTimeout(again, r ? 700 : 0);                          // di solito riparte prima, da onend
    return true;
  }
  // turno registrato o cambiato a mano mentre la frase è ancora aperta: Safari ci attaccherebbe i tiri dopo, che andrebbero persi
  function fresh() { if (rec && mode === 'always' && Object.keys(hist).length) renew(false); }
  function idle() {
    clearTimeout(quietT);
    if (mode === 'always') quietT = setTimeout(() => { if (rec && mode === 'always' && !Object.keys(hist).length) renew(false); }, QUIET_MS);
    clearTimeout(idleT); if (mode === 'tap') idleT = setTimeout(() => { if (rec && mode === 'tap') stop(); }, IDLE_MS);
  }
  // provvisori della frase + quanto è rimasto fermo ciascuno (more.hold); end = la frase è finita adesso
  function moreOf(key, end) {
    const hk = (hist[key] || []).slice(), t = tl[key] || [], hold = {};
    if (end && t.length) t[t.length - 1][1] = Date.now() - t[t.length - 1][2];
    t.forEach((x) => { hold[x[0]] = Math.max(hold[x[0]] || 0, x[1]); });
    hk.hold = hold;
    return hk;
  }
  // registro delle ultime frasi (si copia dalle Impostazioni): serve a capire come Safari divide e unisce i numeri
  function note(alts, key) {
    try {
      const t = (tl[key] || []).map((x) => x[0] + ' [' + x[1] + 'ms]').join(' > ');
      const L = JSON.parse(localStorage.getItem('freccette.voicelog') || '[]');
      L.push({ at: new Date().toISOString().slice(11, 19), final: alts, interim: t });
      localStorage.setItem('freccette.voicelog', JSON.stringify(L.slice(-LOGMAX)));
    } catch (e) { /* senza registro si gioca lo stesso */ }
  }
  function interim(alts, key) {
    const text = (alts[0] || '').trim();
    if (!text || (key === fastKey && text === fastText)) return;
    const hk = hist[key] || (hist[key] = []);
    if (hk.indexOf(text) < 0) hk.push(text);
    const now = Date.now(), tk = tl[key] || (tl[key] = []);
    if (tk.length) tk[tk.length - 1][1] = now - tk[tk.length - 1][2];
    tk.push([text, 0, now]);
    clearTimeout(fastT); fastKey = key; fastText = text;
    clearTimeout(stallT);
    const r = rec, got = h.fast(alts, key, moreOf(key, false));   // subito
    if (rec !== r) return;                                   // ha già fatto ripartire l'ascolto
    if (!got) stallT = setTimeout(() => {
      if (rec !== r || fastKey !== key || fastText !== text) return;
      const more = moreOf(key, true);
      note(['(fermo) ' + text].concat(alts.slice(1)), key);
      const full = h.onResult && h.onResult(alts, key, more) === 'full';
      if (rec !== r) return;
      if (full && mode === 'tap') stop(); else renew(false);
    }, STALL_MS);
    fastT = setTimeout(() => {
      if (fastKey !== key || fastText !== text || !h.fast) return;
      if (h.fast(alts, key, moreOf(key, false)) === 'full') { fastKey = ''; if (mode === 'tap') stop(); }   // un tocco: il microfono si libera
    }, FAST_MS);
  }
  // opts = { mode: 'tap'|'always', onResult(alts, key, provvisori) e fast(alts, key, provvisori) → 'full' se il turno è pieno (fast facoltativo), onState(s), onError(code) }
  function start(opts) {
    h = opts; mode = opts.mode || 'tap';
    if (!SR) { emit('unsupported'); return false; }
    want = true; denied = false; quick = 0;
    if (rec) return true;
    cue = !!opts.cue;
    try { rec = make(); rec.start(); startedAt = Date.now(); idle(); emit('listening'); return true; } catch (e) { rec = null; emit('paused'); return false; }
  }
  function stop() {
    // «Un tocco» chiude prima della frase finale: nel registro ci va lo stesso, con quello che si era sentito
    if (rec) Object.keys(tl).forEach((k) => { const t = tl[k], l = t[t.length - 1]; l[1] = Date.now() - l[2]; note(['(chiuso) ' + l[0]], k); });
    want = false; clearTimeout(fastT); clearTimeout(idleT); clearTimeout(stallT); clearTimeout(quietT); fastKey = ''; hist = {}; tl = {};
    if (rec) { const r = rec; rec = null; try { r.abort(); } catch (e) { /* già fermo */ } }
    emit('idle');
  }
  // tornando all'app dopo averla lasciata, Safari può aver spento il microfono senza dirlo
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && want && mode === 'always') renew(false); });
  // bip: il contesto audio si sblocca al primo tocco (regola di iOS)
  let ac = null;
  function unlock() {
    const C = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!C) return;
    if (!ac) { try { ac = new C(); } catch (e) { ac = null; return; } }
    if (ac.state !== 'running') ac.resume();
  }
  function beep(ok) {
    if (!ac) return;
    if (ok) { tone(784, ac.currentTime, 0.16, 'sine', 0.24); return; }   // tiro segnato: nota morbida (0.8.0; prima 1320 Hz, acuta)
    tone(300, ac.currentTime, 0.28, 'square', 0.15);
  }
  // bip speciali (solo suoni, niente voce): 'mic' microfono acceso (due note morbide in salita), '180' tre note in salita, 'win' chiusura, 'bust' due note in discesa
  function tone(f, t, dur, type, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function chime(kind) {
    if (!ac || !kind) return;
    const t = ac.currentTime + 0.05;
    if (kind === 'mic') [523.25, 783.99].forEach((f, i) => { tone(f, t + i * 0.12, 0.38, 'sine', 0.2); tone(f * 2, t + i * 0.12, 0.2, 'sine', 0.04); });
    else if (kind === '180') [880, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.11, 0.14, 'sine', 0.3));
    else if (kind === 'win') [988, 1319, 1976].forEach((f, i) => tone(f, t + i * 0.13, i === 2 ? 0.45 : 0.15, 'sine', 0.3));
    else if (kind === 'bust') [330, 220].forEach((f, i) => tone(f, t + i * 0.17, 0.22, 'square', 0.12));
  }
  D.voice = { supported, start, stop, renew, fresh, unlock, beep, chime };
})(globalThis.D = globalThis.D || {});
