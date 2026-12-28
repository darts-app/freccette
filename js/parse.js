/* Dal testo riconosciuto ai tiri. Funzioni pure. */
(function (D) {
  'use strict';
  const B = D.board;
  const NUM = { zero: 0, uno: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10,
    undici: 11, dodici: 12, tredici: 13, quattordici: 14, quindici: 15, sedici: 16, diciassette: 17, diciotto: 18,
    diciannove: 19, venti: 20, venticinque: 25, cinquanta: 50 };
  // «libro», «pro» = come Safari sente «triplo»; «pool», «entro» = «bull», «centro» (prove vere sull'iPhone)
  const MULT = { triplo: 3, tripla: 3, tripli: 3, triple: 3, t: 3, libro: 3, pro: 3, doppio: 2, doppia: 2, doppi: 2, doppie: 2, d: 2,
    singolo: 1, singola: 1, singoli: 1 };
  const BULL = { centro: 1, bull: 1, bullseye: 1, bulls: 1, bul: 1, bullet: 1, pool: 1, entro: 1 };
  const MISS = { fuori: 1, niente: 1, mancato: 1, mancata: 1, miss: 1, nulla: 1 };
  const CMD = { annulla: 'undo', indietro: 'undo', correggi: 'fix', cancella: 'fix' };

  const set = (t) => t.split(' ').reduce((o, w) => { o[w] = 1; return o; }, {});
  // parole che si dicono insieme ai tiri, esclamazioni comprese: non contano come chiacchiere e non separano i numeri
  const FILL = set('per favore e ed poi allora ok okay ho ha fatto preso punti il la un a ah eh oh uh ehm mah beh boh si no ecco quindi dai vai ' +
    'che sfiga cazzo merda culo mannaggia porca miseria madonna dio peccato bene male bello bella grande bravo brava bravissimo bravissima forza ottimo perfetto');
  // un numero subito dopo queste parole fa parte del discorso («in tre», «alle nove», «mancano 81»), non è un tiro
  const TALK = set('in alle dalle le di da con tra fra ogni siamo ai agli altri altre ultimi ultime ore manca mancano resta restano rimane rimangono');
  const TALK2 = { a: 1, per: 1 };                            // «due a uno»: solo se nella frase ci sono già altre chiacchiere

  function words(text) {
    return String(text || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1 $2')
      .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  }
  const okNum = (v) => (v >= 1 && v <= 20) || v === 25 || v === 50;

  // cifre attaccate («666», «14912», «2000»): tutti i modi di dividerle in k numeri validi (anche «0» = fuori)
  // «50» in cifre è «cinque, zero» attaccato da Safari: il centro si dice «bull» o «centro» (0.6.4)
  const okPart = (a) => a === '0' || (a !== '50' && a[0] !== '0' && okNum(+a));
  function splits(x, k) {
    if (k === 1) return okPart(x) ? [[+x]] : [];
    const out = [];
    for (let i = 1; i < x.length; i++) {
      const a = x.slice(0, i);
      if (!okPart(a)) continue;
      splits(x.slice(i), k - 1).forEach((r) => out.push([+a].concat(r)));
    }
    return out;
  }

  // parole → segni: m (moltiplicatore), n (numero; «sp» = come dividerlo se Safari ha attaccato due cifre),
  // g (cifre attaccate: «op» = divisioni possibili), bull, miss, cmd, bad. out.skip = parole ignorate.
  function rawTokens(text) {
    const w = words(text), out = [];
    out.skip = 0;
    let from = 0, seen = 0;
    const mark = () => { for (; seen < out.length; seen++) out[seen].prev = w[from - 1] || ''; };   // la parola detta prima di ogni segno
    for (let i = 0; i < w.length; i++) {
      const x = w[i], nx = w[i + 1];
      mark(); from = i;
      if (CMD[x]) { out.push({ t: 'cmd', v: CMD[x] }); continue; }
      if (x === 'mezzo' && nx === 'centro') { out.push({ t: 'n', v: 25, word: 1 }); i++; continue; }
      if (MULT[x]) { out.push({ t: 'm', v: MULT[x] }); continue; }
      if (BULL[x]) { out.push({ t: 'bull' }); continue; }
      if (MISS[x]) { out.push({ t: 'miss' }); continue; }
      let v = null;
      if (x in NUM) v = NUM[x];
      else if (/^\d+$/.test(x)) v = parseInt(x, 10);
      if (v === null) { out.skip++; if (!FILL[x] && !(x === 'di' && out.length && out[out.length - 1].t === 'm')) out.push({ t: 'x' }); continue; }              // parola di contorno: si ignora
      if ((v === 2 || v === 3) && (nx === 'volte' || nx === 'per')) { out.push({ t: 'm', v: v }); i++; continue; }
      if (/^0\d+$/.test(x)) {                              // «010», «01»: lo zero davanti è un tiro fuori, non si perde
        out.push(x.length <= 3 ? { t: 'g', op: [{ v: x.split('').map(Number), p: 0 }], raw: x } : { t: 'bad' }); continue;
      }
      if (x === '50') { out.push({ t: 'g', op: [{ v: [5, 0], p: 0 }], raw: x }); continue; }   // «50» in cifre = 5 e fuori
      if (v === 0 || okNum(v)) {
        const tk = { t: 'n', v: v, word: x in NUM };
        out.push(tk); continue;
      }
      // cifre attaccate: prima in 2 numeri («2016» = 20 e 16), se no in 3 («666» = 6, 6, 6).
      // 3 cifre senza zeri («111», «123»): prima 3 tiri da una cifra, poi i 2 numeri (p = penalità: si preferisce la più bassa)
      let op = [];
      if (/^[1-9]{3}$/.test(x)) op = [{ v: [+x[0], +x[1], +x[2]], p: 0 }].concat(splits(x, 2).map((v) => ({ v: v, p: 1 })));
      else if (/^\d+$/.test(x)) op = (splits(x, 2).length ? splits(x, 2) : splits(x, 3)).map((v) => ({ v: v, p: 0 }));
      out.push(op.length ? { t: 'g', op: op, raw: x } : { t: 'bad' });
    }
    mark();
    return out;
  }

  // Isola i tiri dalle chiacchiere: la frase si taglia dove ci sono parole estranee e resta il gruppo di numeri più lungo
  // (a pari lunghezza l'ultimo). Un numero solo vale se non è attaccato a un discorso («due birre», «siamo in tre»).
  // out.noise = parole estranee, out.chat = solo chiacchiere, out.lead = chiacchiere prima dei tiri
  const isDart = (x) => x.t === 'n' || x.t === 'g' || x.t === 'bull' || x.t === 'miss';
  function tokens(text) {
    const raw = rawTokens(text), done = (list, noise, chat, lead) => { list.skip = raw.skip; list.noise = noise; list.chat = chat; list.lead = lead; return list; };
    let tk = raw.map((x, i) => {
      const nx = raw[i + 1], pv = raw[i - 1];
      if (x.t === 'm' && nx && nx.t === 'x') return { t: 'x' };                                     // «d'accordo», «un libro bello»
      if (isDart(x) && TALK[x.prev] && !(pv && pv.t === 'm')) return { t: 'x' };
      return x;
    });
    if (!tk.some((x) => x.t === 'x')) return done(tk, 0, false, false);
    tk = tk.map((x, i) => (x.t === 'bad' || (isDart(x) && TALK2[x.prev] && !(i && tk[i - 1].t === 'm')) ? { t: 'x' } : x));
    const noise = tk.filter((x) => x.t === 'x').length, darts = tk.filter(isDart).length;
    const cmd = tk.filter((x) => x.t === 'cmd');
    if (cmd.length) return noise < 2 ? done(cmd, noise, false, false) : done([], noise, true, false);
    // gruppi di segni vicini; una parola estranea sola in mezzo a più tiri («20 cinque boh 16») non li separa
    const runs = [];
    let cur = null, gap = 0;
    tk.forEach((x, i) => {
      if (x.t === 'x') { gap++; return; }
      if (!cur || gap > (noise < darts ? 1 : 0)) { cur = { tk: [], at: i, end: i }; runs.push(cur); }
      gap = 0; cur.tk.push(x); cur.end = i;
    });
    let best = null, bestN = 0;
    runs.forEach((r) => {
      const n = r.tk.filter(isDart).length;
      const d = r.tk[0], plain = r.tk.length === 1;           // un numero solo, senza doppio o triplo
      if (plain && n === 1 && d.t !== 'bull' && (d.t === 'miss' || r.end < tk.length - 1 || noise >= 3)) return;
      if ((n || r.end === tk.length - 1) && n >= bestN) { best = r; bestN = n; }
    });
    // «20 triplo»: il numero deve ancora arrivare, non sono chiacchiere
    if (!best || !bestN) return done(best && noise < 2 ? best.tk : [], noise, !(best && noise < 2), false);
    return done(best.tk, noise, false, best.at > 0);
  }

  // segni → letture possibili (liste di tiri). «25» è 25; come ripiego (penalità 1) anche 20 e 5.
  const one = (v, mu) => (v === 0 ? B.MISS : v === 50 ? B.dart(25, 2) : B.dart(v, mu || 1));
  // ogni lettura porta una penalità (lettura.pen): a parità di turno completo vince quella con la penalità più bassa
  function readings(tk) {
    let outs = [{ d: [], p: 0 }];
    const add = (opts) => {
      const n = [];
      outs.forEach((o) => opts.forEach((op) => { const q = Array.isArray(op) ? { d: op, p: 0 } : op; n.push({ d: o.d.concat(q.d), p: o.p + q.p }); }));
      outs = n.slice(0, 24);
    };
    for (let i = 0; i < tk.length; i++) {
      const x = tk[i];
      if (x.t === 'bad') return [];
      if (x.t === 'bull') { add([[B.dart(25, 2)]]); continue; }
      if (x.t === 'miss') { add([[B.MISS]]); continue; }
      if (x.t === 'g') { add(x.op.map((o) => ({ d: o.v.map((v) => one(v)), p: o.p }))); continue; }
      if (x.t === 'm') {
        const n = tk[i + 1];
        i++;
        if (!n) return [];
        if (n.t === 'bull') { if (x.v === 3) return []; add([[B.dart(25, x.v)]]); continue; }
        if (n.t === 'g') {                                   // «doppio 2016» = D20 16: il moltiplicatore va al primo pezzo
          const op = n.op.filter((o) => o.v[0] !== 0 && o.v[0] !== 50 && !(o.v[0] === 25 && x.v === 3));
          if (!op.length) return [];
          add(op.map((o) => ({ d: o.v.map((v, k) => one(v, k ? 1 : x.v)), p: o.p }))); continue;
        }
        if (n.t !== 'n' || n.v === 0 || n.v === 50) return [];
        if (n.v === 25) add(x.v === 3 ? [[B.dart(20, 3), B.dart(5, 1)]] : [[B.dart(25, x.v)], { d: [B.dart(20, x.v), B.dart(5, 1)], p: 1 }]);
        else add([[B.dart(n.v, x.v)]]);
        continue;
      }
      if (x.t === 'n') {
        if (x.v === 0) add([[B.MISS]]);
        else if (x.v === 50) add([[B.dart(25, 2)]]);
        else if (x.v === 25) add([[B.dart(25, 1)], { d: [B.dart(20, 1), B.dart(5, 1)], p: 1 }]);   // «25» = 25; 20 e 5 solo se i tempi dicono due parole (resplit) o non c'è altro
        else add([[B.dart(x.v, 1)]]);
      }
    }
    return outs.filter((o) => o.d.length).map((o) => { const d = o.d; d.pen = o.p; return d; });
  }

  function parse(text) {
    const tk = tokens(text);
    const c = tk.find((x) => x.t === 'cmd');
    if (tk.chat) return { cands: [], chat: true, skip: tk.skip };
    if (c) return { cmd: c.v, skip: tk.skip };
    return { cands: readings(tk), tk: tk, skip: tk.skip };
  }

  const key = (ds) => ds.map(B.label).join(' ');
  // alts = ipotesi del riconoscitore; ctx = { need: tiri mancanti, ends(tiri) → indice di fine turno o -1, busts(tiri) → è sballo? (facoltativo) }
  // more = testi provvisori della stessa frase (prima che Safari li «aggiusti»): «20 e 5» provvisorio, «25» finale.
  // Si usano solo se la frase finale non dà un turno completo: vince un turno completo o un turno a metà più lungo.
  // «firma» di una frase: le cifre e i segni in fila, senza spazi. «13», «tredici», «1 3» e «uno tre» hanno la stessa firma:
  // è la stessa voce raggruppata in modo diverso, e allora vale come la raggruppa Safari nella prima ipotesi.
  const sigOf = (tk) => tk.map((x) => x.t === 'n' ? String(x.v) : x.t === 'g' ? x.raw : x.t === 'm' ? 'm' + x.v : x.t === 'bull' ? 'b' : x.t === 'miss' ? 'x' : '?').join('');
  // Safari unisce due tiri detti in fretta: «venti, cinque» → «25», «uno, tre» → «13». Se nello stesso ascolto il primo pezzo
  // (20, 1) era già apparso da solo e c'è rimasto almeno HOLD_MS prima che il testo cambiasse, erano due tiri, non un numero.
  // more.hold = { testo provvisorio: ms in cui è rimasto uguale } (lo riempie voce.js). «venticinque» detto di fila passa
  // da «venti» in un attimo, quindi resta 25.
  const HOLD_MS = 200;
  const MERGED = { 20: [2, 0], 10: [1, 0], 25: [20, 5], 19: [1, 9], 18: [1, 8], 17: [1, 7], 16: [1, 6], 15: [1, 5], 14: [1, 4], 13: [1, 3], 12: [1, 2], 11: [1, 1] };
  const MTXT = { 3: 'triplo', 2: 'doppio', 1: 'singolo' };
  const toText = (tk) => tk.map((x) => x.t === 'n' ? String(x.v) : x.t === 'g' ? x.raw : x.t === 'm' ? MTXT[x.v] : x.t === 'bull' ? 'bull' : x.t === 'miss' ? 'fuori' : '').join(' ');
  function resplit(alts, more) {
    if (!alts.length || !more || !more.hold) return alts;
    const tk = tokens(alts[0]), held = {}, heldSplit = {};
    Object.keys(more.hold).forEach((t) => { if (more.hold[t] >= HOLD_MS) { held[sigOf(tokens(t))] = 1; heldSplit[toText(tokens(t))] = 1; } });
    for (let i = 0; i < tk.length; i++) {
      const sp = tk[i].t === 'n' && MERGED[tk[i].v];
      if (!sp || (i > 0 && tk[i - 1].t === 'm')) continue;       // «doppio 13» è un tiro solo
      const nt = tk.slice(0, i).concat({ t: 'n', v: sp[0] }, { t: 'n', v: sp[1] }, tk.slice(i + 1));
      // diviso se il primo pezzo («1») è rimasto fermo da solo; per 10 e 20 anche se Safari ha già scritto «1 0» staccato
      const pre = held[sigOf(tk.slice(0, i).concat({ t: 'n', v: sp[0] }))];
      const zero = sp[1] === 0 && heldSplit[toText(nt.slice(0, i + 2))];
      if (!pre && !zero) continue;
      return [toText(nt)].concat(alts);
    }
    return alts;
  }
  function choose(alts, ctx, more) {
    const sp = resplit(alts, more);
    let r = choose1(sp, ctx);
    if (sp !== alts) { if (r.kind === 'none') r = choose1(alts, ctx); else alts = sp; }   // diviso non ci sta (troppi tiri): vale il numero intero
    if (!more || !more.length || r.chat || r.kind === 'ok' || r.kind === 'cmd' || r.kind === 'ambiguous') return r;
    const sig0 = alts.length ? sigOf(tokens(alts[0])) : '', j25 = (x) => x.replace(/205/g, '25');
    let best = r;
    for (const t of more) {
      if (sigOf(tokens(t)) === sig0) continue;              // provvisorio «1 3», finale «13»: vale il finale
      // se Safari ha proprio cambiato idea («20 3 5» → «20 triplo 5») vale l'ultimo testo; il provvisorio serve solo per «20 e 5» → «25»
      if (r.kind !== 'none' && j25(sigOf(tokens(t))) !== j25(sig0)) continue;
      const r2 = choose1([t], ctx);
      if (r2.kind === 'ok' && !r2.darts.pen) return r2;
      if (r2.kind === 'partial' && (best.kind === 'none' || r2.darts.length > best.darts.length)) best = r2;
    }
    return best;
  }
  function choose1(alts, ctx) {
    let partial = null, partialTk = null, amb = null;
    const isFull = (c) => { if (c.length > ctx.need) return false; const e = ctx.ends(c); return e === c.length - 1 || (e === -1 && c.length === ctx.need); };
    // prima le ipotesi con meno parole sconosciute («Proventi…», «Vitro 20…» vanno in fondo); a parità, l'ordine di Safari
    const ps = alts.map((text, i) => ({ p: parse(text), i: i })).sort((a, b) => (a.p.skip - b.p.skip) || (a.i - b.i));
    const sig0 = ps.length && ps[0].p.tk ? sigOf(ps[0].p.tk) : null, ok0 = ps.length && ps[0].p.cands && ps[0].p.cands.length > 0;
    for (let k = 0; k < ps.length; k++) {
      const p = ps[k].p;
      // ipotesi di riserva con le stesse cifre raggruppate diversamente («13» → «1 3»): si ignora, vale la prima
      if (k > 0 && ok0 && p.tk && sigOf(p.tk) === sig0) continue;
      if (p.cmd) return { kind: 'cmd', cmd: p.cmd };
      if (k === 0 && p.chat) return { kind: 'none', chat: true };
      const complete = [], seen = {};
      p.cands.slice().sort((a, b) => a.pen - b.pen).forEach((c0) => {
        // sballo a metà turno: si dicono lo stesso tutti e 3 i tiri, valgono quelli fino allo sballo (ctx.busts dice se è sballo)
        let c = c0;
        if (p.tk.lead && c.length > ctx.need) { c = c.slice(-ctx.need); c.pen = c0.pen; }   // «siamo tre, 20 5 1»: valgono gli ultimi
        if (ctx.busts) { const e0 = ctx.ends(c); if (e0 >= 0 && e0 < c.length - 1 && ctx.busts(c.slice(0, e0 + 1))) { c = c.slice(0, e0 + 1); c.pen = c0.pen; } }
        if (c.length > ctx.need) return;
        const e = ctx.ends(c);
        if (isFull(c)) { if (!seen[key(c)]) { seen[key(c)] = 1; complete.push(c); } }
        else if (e === -1 && !partial) { partial = c; partialTk = p.tk; }
      });
      // un turno a metà letto «pulito» (penalità più bassa) vince su un turno completo letto di ripiego:
      // «25 20» resta 25 e 20 (manca un tiro), non diventa 20 5 20
      const halfPen = p.cands.filter((c) => c.length <= ctx.need && ctx.ends(c) === -1 && c.length < ctx.need).reduce((m, c) => Math.min(m, c.pen || 0), Infinity);
      let low = complete.filter((c) => (c.pen || 0) === Math.min.apply(null, complete.map((x) => x.pen || 0)));
      if (low.length && (low[0].pen || 0) > halfPen) low = [];
      if (low.length === 1) return { kind: 'ok', darts: low[0] };
      if (low.length > 1 && !amb) amb = low;       // in dubbio: prima si guarda se un'altra ipotesi è chiara («125 fuori» / «Centro25 fuori»)
    }
    if (amb) return { kind: 'ambiguous', options: amb };
    if (!partial) return { kind: 'none' };
    // (fino alla 0.5.3 qui un numero in cifre si divideva da solo: «20 13» → 20 1 3. Tolto: un numero detto resta quel numero)
    return { kind: 'partial', darts: partial };
  }
  D.parse = { words, tokens, readings, parse, choose };
})(globalThis.D = globalThis.D || {});
