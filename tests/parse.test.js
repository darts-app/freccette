(function () {
  const B = D.board;
  // fine turno con chiusura doppio, come nel gioco (copia semplice per non dipendere da game.js)
  const endsFor = (rem) => (ds) => { let s = rem; for (let i = 0; i < ds.length; i++) { s -= B.score(ds[i]); if (s <= 1) return i; } return -1; };
  const bustsFor = (rem) => (ds) => { let s = rem; for (const d of ds) s -= B.score(d); return s < 0 || s === 1 || (s === 0 && !B.isDouble(ds[ds.length - 1])); };
  const ctx = (need, rem) => ({ need: need, ends: endsFor(rem || 501), busts: bustsFor(rem || 501) });
  const S = (ds) => ds.map(B.label).join(' ');
  function P(alts, c) {
    const r = D.parse.choose(Array.isArray(alts) ? alts : [alts], c || ctx(3));
    return r.kind + (r.darts ? ':' + S(r.darts) : '') + (r.options ? ':' + r.options.map(S).join('|') : '') + (r.cmd ? ':' + r.cmd : '');
  }
  T.group('lettura voce');
  const cases = [
    ['triplo venti, cinque, doppio sedici', 'ok:T20 5 D16'],
    ['Triplo 20 5 doppio 16', 'ok:T20 5 D16'],
    ['tripla 20 5 doppia 16', 'ok:T20 5 D16'],
    ['T20 5 D16', 'ok:T20 5 D16'],
    ['venti venti venti', 'ok:20 20 20'],
    ['20 20 20', 'ok:20 20 20'],
    ['triplo 20 triplo 20 triplo 20', 'ok:T20 T20 T20'],
    ['tre volte venti, uno, cinque', 'ok:T20 1 5'],
    ['centro, 25, fuori', 'ok:Bull 25 0'],
    ['bull 20 1', 'ok:Bull 20 1'],
    ['mezzo centro 20 20', 'ok:25 20 20'],
    ['venticinque cinque', 'partial:25 5'],                // «25» vale 25 (prima era 20 e 5)
    ['25', 'partial:25'],
    ['venticinque', 'partial:25'],
    ['fuori fuori fuori', 'ok:0 0 0'],
    ['zero, zero, venti', 'ok:0 0 20'],
    ['sei sei sei', 'ok:6 6 6'],
    ['annulla', 'cmd:undo'],
    ['per favore annulla', 'cmd:undo'],
    ['correggi', 'cmd:fix'],
    ['ho fatto triplo diciannove, sette e doppio otto', 'ok:T19 7 D8'],
    ['diciannove diciannove diciotto', 'ok:19 19 18'],
    ['triplo 25', 'partial:T20 5'],
    ['doppio centro', 'partial:Bull'],
    ['sessanta', 'none'],
    ['', 'none'],
    ['triplo', 'none'],
    ['60 20 1', 'none'],
    ['2016 5', 'ok:20 16 5'],
    ['Doppio 16, doppio 8', 'partial:D16 D8'],
    ['19 tripla 19 19', 'ok:19 T19 19'],
    ['singolo venti, triplo venti, venti', 'ok:20 T20 20'],
    ['uno uno uno', 'ok:1 1 1'],
    ['venti e venti e triplo uno', 'ok:20 20 T1'],
    ['diciassette diciassette diciassette', 'ok:17 17 17'],
    ['quattordici, nove, dodici', 'ok:14 9 12'],
    ['Triplo Diciotto Fuori Bull', 'ok:T18 0 Bull'],
    ['tre 3 tre', 'ok:3 3 3'],
    ['doppia tre', 'partial:D3'],
    ['due volte sedici', 'partial:D16'],
    ['cinquanta venti venti', 'ok:Bull 20 20'],
    ['quattro, tredici, sei', 'ok:4 13 6'],
    ['undici quindici dieci', 'ok:11 15 10'],
    ['triplo venti triplo diciannove triplo diciotto', 'ok:T20 T19 T18'],
  ];
  cases.forEach((c) => T.eq(P(c[0]), c[1], '«' + c[0] + '»'));
  // con il punteggio: chiusure, sballi, ambiguità
  T.eq(P('doppio sedici', ctx(3, 32)), 'ok:D16', '32: «doppio sedici» chiude');
  T.eq(P('cinque', ctx(3, 32)), 'partial:5', '32: «cinque» = turno a metà');
  T.eq(P('triplo venti', ctx(3, 40)), 'ok:T20', '40: «triplo venti» sballa con 1 freccetta');
  T.eq(P('triplo venti cinque cinque', ctx(3, 40)), 'ok:T20', '40: si dicono tutti e 3 i tiri ma sballa al primo = sballo');
  T.eq(P('venti venti venti', ctx(3, 30)), 'ok:20 20', '30: «venti venti venti» sballa al secondo');
  T.eq(P('diciannove venti uno', ctx(3, 40)), 'ok:19 20', '40: 19 e 20 lasciano 1 = sballo');
  T.eq(P('doppio sedici venti', ctx(3, 32)), 'none', '32: dopo la chiusura non si tira: non valido');
  T.eq(P('venticinque doppio dieci', ctx(3, 45)), 'ok:25 D10', '45: «venticinque doppio dieci» = 25 e D10, chiude');
  T.eq(P('venti', ctx(1)), 'ok:20', 'manca 1 tiro: «venti»');
  T.eq(P('25', ctx(1)), 'ok:25', 'manca 1 tiro: «25» = 25');
  T.eq(P(['tripla venti cinque doppio', 'triplo venti cinque doppio sedici']), 'ok:T20 5 D16', 'seconda ipotesi se la prima non va');
  T.eq(P(['triplo venti', 'triplo venti cinque doppio sedici']), 'ok:T20 5 D16', 'ipotesi completa prima di quella a metà');

  // prova vera sull'iPhone (Safari iOS 18, 2026-11-19): testi esatti del riconoscitore
  T.group('voce vera iPhone');
  const real = [
    [['Libro 20 cinque doppio 16', 'Triplo 20 cinque doppio 16', 'Proventi cinque doppio 16', 'Pro 20 cinque doppio 16'], 'ok:T20 5 D16'],
    [['Proventi cinque doppio 16', 'Triplo 20 cinque doppio 16'], 'ok:T20 5 D16'],
    [['Vitro 20 cinque doppio 16', 'Triplo 20 cinque doppio 16'], 'ok:T20 5 D16'],   // vince l'ipotesi senza parole strane
    ['Libro 19 sette doppio otto', 'ok:T19 7 D8'],
    ['Pro 20 cinque doppio 16', 'ok:T20 5 D16'],
    ['20 20 20', 'ok:20 20 20'],
    ['Centro 25 fuori', 'ok:Bull 25 0'],
    ['Doppio 10', 'partial:D10'],
    ['666', 'ok:6 6 6'],
    ['Triplo 20 triplo 20 triplo 20', 'ok:T20 T20 T20'],
    ['18 14', 'partial:18 14'],                         // 0.5.4: un numero detto non si divide più
    ['Triplo 17 tre doppia 12', 'ok:T17 3 D12'],
    ['Mezzo centro 20 uno', 'ok:25 20 1'],
    ['14912', 'ok:14 9 12'],
    ['Doppio 16 doppio otto', 'partial:D16 D8'],
    ['11 15 10', 'ok:11 15 10'],
    ['Fuori fuori 20', 'ok:0 0 20'],
    ['Triplo 13 16 doppio quattro', 'ok:T13 16 D4'],
    ['Annulla', 'cmd:undo'],
    ['25 55', 'ok:25 5 5'],
    ['21913', 'ok:2 19 13'],
    ['Triplo 18 otto doppio 20', 'ok:T18 8 D20'],
    [['Pool', 'Bull'], 'partial:Bull'],
    ['Pool', 'partial:Bull'],
  ];
  real.forEach((c) => T.eq(P(c[0]), c[1], '«' + [].concat(c[0]).join(' | ') + '»'));
  // cifre attaccate e numeri a due cifre: niente sorprese
  T.eq(P('2016'), 'partial:20 16', '«2016» = 20 e 16 (prima in 2 pezzi)');
  T.eq(P('doppio 2016 5'), 'ok:D20 16 5', '«doppio 2016 5»: il doppio va al primo pezzo');
  T.eq(P('11920'), 'ambiguous:1 19 20|11 9 20', '«11920»: due divisioni possibili = chiede');
  T.eq(P('20 18'), 'partial:20 18', '«20 18» = 20 e 18 (non si divide più)');
  T.eq(P('venti diciotto'), 'partial:20 18', 'detto a parole: non si divide');
  T.eq(P('18 14', ctx(2)), 'ok:18 14', 'mancano 2 tiri: «18 14» = 18 e 14');
  T.eq(P('14', ctx(1)), 'ok:14', 'manca 1 tiro: «14» = 14');
  T.eq(P('doppio 14 3'), 'partial:D14 3', 'dopo «doppio» il numero non si divide');

  // seconda prova sull'iPhone (Safari, «Sempre in ascolto», 2026-11-19)
  T.group('voce vera iPhone 2');
  const real2 = [
    [['Proventi cinque doppio 16', 'Riprovanti cinque doppio 16', 'Pro 20 cinque doppio 16'], 'ok:T20 5 D16'],
    [['125 fuori', 'Centro25 fuori', 'Entro25 fuori'], 'ok:Bull 25 0'],   // vince l'ipotesi chiara, non quella in dubbio
    ['Entro25 fuori', 'ok:Bull 25 0'],
    ['125 fuori', 'ambiguous:1 25 0|12 5 0'],
    [['Doppio 10', 'Do doppio 10'], 'partial:D10'],
    [['11 15 10', '11:15 10', '11 15:10', '11 e 15:10'], 'ok:11 15 10'],
    [['21913', 'Due1913', '219:13'], 'ok:2 19 13'],
    ['Due1913', 'ok:2 19 13'],
    ['219:13', 'ok:2 19 13'],
    [['Libro 18 otto doppio 20', '18 otto doppio 20'], 'ok:T18 8 D20'],
    [['Triplo 20 cinque doppio 16', 'Triplo 20 25 doppio 16'], 'ok:T20 5 D16'],
    ['Tripla 17 tre doppia 12', 'ok:T17 3 D12'],
  ];
  real2.forEach((c) => T.eq(P(c[0]), c[1], '«' + [].concat(c[0]).join(' | ') + '»'));
  // come si parla di solito: «zero» o «0» = fuori, «bull» = 50, «25» = 25
  T.eq(P('20 0 0'), 'ok:20 0 0', '«20 0 0»');
  T.eq(P('2000'), 'ok:20 0 0', '«2000» = 20, 0, 0 (zeri attaccati)');
  T.eq(P('200 20'), 'ok:20 0 20', '«200 20» = 20, 0, 20');
  T.eq(P('0 bull 25'), 'ok:0 Bull 25', '«0 bull 25»');
  T.eq(P('bull bull bull'), 'ok:Bull Bull Bull', '«bull bull bull»');
  T.eq(P('zero zero zero'), 'ok:0 0 0', '«zero zero zero»');
  // «25» = 25: mai più 20 e 5 se il 25 ha senso (anche a metà frase, con la risposta veloce)
  T.eq(P('25 20'), 'partial:25 20', '«25 20» = 25 e 20, manca il terzo (non 20 5 20)');
  T.eq(P('venticinque venti venti'), 'ok:25 20 20', '«venticinque venti venti»');
  T.eq(P('20 25'), 'partial:20 25', '«20 25» = 20 e 25');
  T.eq(P('doppio 25 venti'), 'partial:Bull 20', '«doppio 25» = bull');
  T.eq(P('triplo 25'), 'partial:T20 5', '«triplo 25» resta T20 e 5 (il T25 non esiste)');
  T.eq(P('25 25 25'), 'ok:25 25 25', '«25 25 25»');
  // «uno uno uno» scritto «111»: 3 cifre attaccate = 3 tiri da una cifra (prima di 1·11 o 11·1)
  T.eq(P('111'), 'ok:1 1 1', '«111» = 1, 1, 1');
  T.eq(P('111', ctx(3, 3)), 'ok:1 1', 'manca 3: «111» = 1, 1 → sballo');
  T.eq(P('123'), 'ok:1 2 3', '«123» = 1, 2, 3');
  T.eq(P('555'), 'ok:5 5 5', '«555» = 5, 5, 5');
  // terza prova vera (2026-11-19): «13» con 2 tiri da fare diventava 1 e 3; «20 e 5» diventava 25
  T.group('voce vera iPhone 3');
  T.eq(P('13', ctx(2)), 'partial:13', 'mancano 2 tiri: «13» resta 13');
  T.eq(P('18', ctx(2)), 'partial:18', 'mancano 2 tiri: «18» resta 18');
  T.eq(P('13', ctx(3)), 'partial:13', 'mancano 3 tiri: «13» resta 13');
  T.eq(P('18 14'), 'partial:18 14', '«18 14» = 18 e 14');
  T.eq(P('20 13'), 'partial:20 13', '«20 13» = 20 e 13, non 20 1 3');
  T.eq(P(['13', '1 3'], ctx(2)), 'partial:13', 'prima ipotesi «13», riserva «1 3»: vale 13');
  T.eq(P(['13', 'Uno tre'], ctx(2)), 'ok:1 3', 'prima ipotesi «13», riserva a parole «uno tre»: 1 e 3 (0.7.3)');
  T.eq(P(['20 13', '20 1 3']), 'partial:20 13', '«20 13» | «20 1 3»: vale 20 13');
  T.eq(P(['Tredici', '1 3'], ctx(2)), 'partial:13', '«tredici» | «1 3»: vale 13');
  const Q = (alts, more, c) => { const r = D.parse.choose(alts, c || ctx(3), more); return r.kind + (r.darts ? ':' + S(r.darts) : ''); };
  T.eq(Q(['25'], ['20', '20 e 5'], ctx(2)), 'ok:20 5', 'finale «25», provvisorio «20 e 5», mancano 2 = 20 e 5');
  T.eq(Q(['25'], ['20', '20 e 5']), 'partial:20 5', 'finale «25», provvisorio «20 e 5», mancano 3 = 20 e 5');
  T.eq(Q(['25'], ['venti', '25']), 'partial:25', '«venticinque» detto di fila resta 25');
  T.eq(Q(['25'], []), 'partial:25', 'senza provvisori: 25');
  T.eq(Q(['13'], ['1', '1 3'], ctx(2)), 'partial:13', 'finale «13», provvisorio «1 3»: vale 13');
  T.eq(Q(['triplo 20 5 doppio 16'], ['triplo 20']), 'ok:T20 5 D16', 'il finale completo vince sempre');
  // quarta prova: Safari unisce «venti, cinque» → «25», «uno, tre» → «13»; il primo pezzo fermo ≥ 200 ms = erano due tiri
  const H = (alts, hold, c) => { const m = Object.keys(hold); m.hold = hold; const r = D.parse.choose(alts, c || ctx(3), m); return r.kind + (r.darts ? ':' + S(r.darts) : ''); };
  T.group('voce unita da Safari');
  T.eq(H(['25'], { '20': 400, '25': 100 }), 'partial:20 5', '«venti» fermo 400 ms poi «25» = 20 e 5');
  T.eq(H(['25'], { '20': 80, '25': 100 }), 'partial:25', '«venti» solo 80 ms = «venticinque» di fila = 25');
  T.eq(H(['25'], { '25': 300 }), 'partial:25', 'senza «20» prima = 25');
  T.eq(H(['13'], { '1': 350, '13': 50 }, ctx(2)), 'ok:1 3', '«1» fermo poi «13» = 1 e 3');
  T.eq(H(['13'], { '3': 350, '13': 50 }, ctx(2)), 'partial:13', 'prima «3» (non «1») = 13');
  T.eq(H(['triplo 20 25'], { 'triplo 20': 500, 'triplo 20 25': 50 }), 'partial:T20 25', '«triplo 20» poi «25»: il 25 non si divide (primo pezzo = 20 ma non «triplo 20 20»)');
  T.eq(H(['20 13'], { '20 1': 300, '20 13': 50 }), 'ok:20 1 3', 'a metà frase: «20 1» fermo poi «13» = 1 e 3');
  // 5ª prova (2026-11-23): «uno, zero» → «10», «due, zero» → «20»; «20 5 1» → provvisorio «20 25», finale «20 51»
  T.eq(H(['10'], { '1': 250, '10': 100 }), 'partial:1 0', '«uno» fermo poi «10» = 1 e 0');
  T.eq(H(['20'], { '2': 300, '20': 100 }), 'partial:2 0', '«due» fermo poi «20» = 2 e 0');
  T.eq(H(['20'], { '20': 100 }), 'partial:20', '«20» subito = 20');
  T.eq(Q(['20 51']), 'ok:20 5 1', 'finale «20 51» = 20 5 1');
  T.eq(P('010'), 'ok:0 1 0', '«010» = 0 1 0 (lo zero davanti non si perde)');
  T.eq(P('01'), 'partial:0 1', '«01» = 0 1');
  T.eq(H(['doppio 13'], { 'doppio 1': 500 }), 'partial:D1 3', '«doppio uno» fermo, poi «doppio 13» = D1 e 3 (0.7.3)');
  T.eq(P('doppio 13'), 'partial:D13', '«doppio 13» detto di fila è un tiro solo');
  // 0.6.4 (2026-11-27): «cinque, zero» Safari lo scrive «50» = era centro. Ora 50 in cifre = 5 e fuori, centro = «bull»
  T.eq(P('50'), 'partial:5 0', '«50» in cifre = 5 e fuori');
  T.eq(P('20 50'), 'ok:20 5 0', '«20 50» = 20 5 0');
  T.eq(P('2050'), 'ok:20 5 0', '«2050» = 20 5 0');
  T.eq(P('cinquanta'), 'partial:Bull', '«cinquanta» a parole resta centro');
  T.eq(P('bull'), 'partial:Bull', '«bull» = centro');
  T.eq(P('20 20 fuori'), 'ok:20 20 0', '«fuori» non si attacca');
  // Safari scrive prima «1 0» staccato e poi unisce in «10»: se lo staccato è rimasto fermo, sono due tiri
  T.eq(H(['10'], { '1 0': 300, '10': 100 }), 'partial:1 0', 'provvisorio «1 0» fermo poi «10» = 1 e 0');
  T.eq(H(['20 20'], { '20 2 0': 300, '20 20': 50 }), 'ok:20 2 0', 'provvisorio «20 2 0» fermo poi «20 20» = 20 2 0');
  T.eq(H(['20 20'], { '20 2 0': 80, '20 20': 50 }), 'ok:20 2 0', '«2 0» staccato, anche solo 80 ms = 2 e 0 (0.8.0)');
  T.eq(H(['13'], { '1 3': 400, '13': 50 }, ctx(2)), 'partial:13', '«1 3» staccato non divide il 13 (solo 10 e 20)');
  // 0.7.1: se dividere darebbe troppi tiri («20 1 1 8»), vale il numero intero
  T.eq(H(['triplo 20 1 18'], { 'triplo 20 1': 200, 'triplo 20 1 1': 250 }), 'ok:T20 1 18', '«1» poi «18» al terzo tiro = 18');
  T.eq(H(['19'], { '1': 300 }, ctx(1)), 'ok:19', 'manca 1 tiro: «1» poi «19» = 19');
  T.group('chiacchiere e ripensamenti');
  T.eq(P('ho preso due birre fresche'), 'none', 'chiacchiere: niente tiri');
  T.eq(P('annulla la prenotazione del ristorante'), 'none', '«annulla» dentro un discorso non è un comando');
  T.eq(P('annulla'), 'cmd:undo', '«annulla» da solo');
  T.eq(P('allora ho fatto venti e poi cinque'), 'partial:20 5', 'parole di contorno: i tiri valgono');
  T.eq(Q(['ho due birre fresche'], ['due', 'ho due']), 'none', 'il provvisorio «due» non resta se erano chiacchiere');
  T.eq(Q(['20 triplo 5'], ['20', '20 3', '20 3 5']), 'partial:20 T5', 'Safari cambia «3» in «triplo»: vale l\'ultimo testo');
  T.group('numeri in mezzo alle chiacchiere');
  [['ma guarda che serata stasera ragazzi venti cinque uno', 'ok:20 5 1'], ['siamo in tre venti cinque uno', 'ok:20 5 1'],
    ['mi mancano 81 triplo venti cinque uno', 'ok:T20 5 1'], ['siamo due a uno venti venti cinque', 'ok:20 20 5'],
    ['venti cinque uno adesso vado a prendere da bere', 'ok:20 5 1'], ['che sfiga venti', 'partial:20'],
    ['venti cazzo cinque uno', 'ok:20 5 1'], ['aspetta un attimo triplo diciannove', 'partial:T19'],
    ["d'accordo tocca a me venti cinque", 'partial:20 5'], ['ci vediamo alle nove', 'none'], ['siamo in tre', 'none'],
    ['due birre', 'none'], ['due birre tre panini', 'none'], ['vado fuori', 'none'], ['andiamo in centro', 'none'],
    ['che bel libro', 'none'], ['ah fuori', 'partial:0'], ['triplo di venti', 'partial:T20'], ['ha fatto 140 ieri sera', 'none'],
    ['20 triplo', 'none'], ['venti cinque doppio sedici bravissimo', 'ok:20 5 D16'],
  ].forEach((c) => T.eq(P(c[0]), c[1], '«' + c[0] + '»'));
  T.eq(D.parse.choose(['siamo in tre'], ctx(3)).chat, true, 'chiacchiere riconosciute: niente bip di errore');
  T.group('numeri uniti e triplo storpiato (0.7.3)');
  T.eq(H(['11'], { 'uno': 10 }), 'partial:1 1', '«uno» poi «11» = 1 e 1');
  T.eq(H(['11'], { 'un': 90 }), 'partial:11', '«undici» detto di fila resta 11');
  T.eq(H(['14'], { 'uno': 20 }), 'partial:1 4', '«uno» per un attimo poi «14» = 1 e 4');
  T.eq(H(['14'], { 'quattro': 90 }), 'partial:14', '«quattordici» passa da «quattro», resta 14');
  T.eq(H(['20 11'], { '20': 200, '20 uno': 100 }), 'ok:20 1 1', '«20 uno uno» = 20 1 1');
  T.eq(H(['11 5'], { 'uno': 100, '11': 200 }), 'ok:1 1 5', 'resta diviso anche quando la frase continua');
  T.eq(P(['14', 'uno quattro']), 'partial:1 4', 'riserva scritta a parole «uno quattro» = 1 e 4');
  T.eq(P('undici'), 'partial:11', '«undici» a parole = 11');
  T.eq(H(['undici'], { 'uno': 300 }), 'partial:11', '«undici» a parole non si divide mai');
  [['tipo 20 cinque uno', 'ok:T20 5 1'], ['dopo 16', 'partial:D16'], ['20 cinque dopo 16', 'ok:20 5 D16'], ['Vitro 20 cinque', 'partial:T20 5'],
    ['Proventi cinque uno', 'ok:T20 5 1'], ['trip lo venti', 'partial:T20'], ['doppi o 16', 'partial:D16'], ['triplo vendi', 'partial:T20'],
    ['Do doppio 10', 'partial:D10'], ['troppo 19', 'partial:T19'], ['coppia 8', 'partial:D8'], ['doppiosedici', 'partial:D16'], ['14 dopo', 'partial:14'],
    ['ci vediamo dopo', 'none'], ['dopo venti minuti', 'none'], ['un tipo strano', 'none'], ['che bel libro', 'none'],
  ].forEach((c) => T.eq(P(c[0]), c[1], '«' + c[0] + '»'));
  T.eq(P(['20 cinque', 'Triplo 20 cinque']), 'partial:T20 5', 'il «triplo» sentito solo nella riserva non si perde');
  T.eq(Q(['20 cinque uno'], ['triplo 20', 'triplo 20 cinque']), 'ok:T20 5 1', 'il «triplo» sentito prima non si perde alla fine');
  T.eq(P(['20', 'Triplo 20'], ctx(3, 40)), 'ok:T20', 'triplo recuperato che fa sballare');
  T.eq(P('111', ctx(2)), 'ambiguous:1 11|11 1', 'mancano 2 tiri: «111» chiede');
  T.eq(P(['111', '1 1 1']), 'ok:1 1 1', '«111 | 1 1 1»');
  T.group('numeri singoli mai uniti (0.8.0)');
  T.eq(P('Triplo 200'), 'ok:T2 0 0', '«triplo 2, 0, 0» scritto «Triplo 200»');
  T.eq(H(['Triplo 200'], { 'Triplo 2': 300, 'Triplo 20': 200 }), 'ok:T2 0 0', '«2» visto da solo, poi «20», poi «200»');
  T.eq(H(['Triplo 200'], { 'Triplo due': 300 }), 'ok:T2 0 0', '«due» a parole');
  T.eq(H(['Triplo 20 0'], { 'Triplo 2': 30 }), 'ok:T2 0 0', '«2» visto per un attimo: chi dice venti non passa da due');
  T.eq(P(['Triplo 20 0', 'Triplo 2 0 0']), 'ok:T2 0 0', 'riserva con le cifre staccate');
  [['200', '2 0 0'], ['100', '1 0 0'], ['110', '1 1 0'], ['120', '1 2 0'], ['105', '1 0 5'], ['205', '2 0 5'], ['210', '2 1 0'], ['130', '1 3 0'], ['250', '2 5 0']]
    .forEach((c) => T.eq(P(c[0]), 'ok:' + c[1], '«' + c[0] + '» = ' + c[1]));
  T.eq(P(['10', '1 0']), 'partial:1 0', 'riserva «1 0» = 1 e 0');
  T.eq(P(['20 10', '20 1 0']), 'ok:20 1 0', 'riserva «20 1 0»');
  T.eq(P(['10 10', '10 1 0']), 'ok:10 1 0', 'si divide solo il secondo 10');
  T.eq(H(['10'], { '1': 20 }), 'partial:1 0', '«1» per un attimo poi «10» = 1 e 0');
  T.eq(P('10'), 'partial:10', '«dieci» resta 10');
  T.eq(P('Triplo 20'), 'partial:T20', '«triplo venti» resta T20');
  T.eq(P('Triplo 20 0'), 'partial:T20 0', '«triplo venti, zero» resta T20 e 0');
  T.eq(P('200', ctx(2)), 'ok:20 0', 'mancano 2 tiri: «200» = 20 e 0');
  T.eq(H(['200'], { '20': 400 }), 'ambiguous', '«20» visto e «2» mai: dubbio, si chiede');
  T.eq(H(['Triplo 200'], { 'Triplo venti': 400 }), 'partial:T20 0', '«venti» a parole = 20 e 0');
  const Dn = (() => { const m = ['20']; m.hold = { '20': 400 }; return D.parse.choose(['200'], ctx(3), m); })();
  T.eq(Dn.options.map(S), ['2 0 0', '20 0'], 'le due scelte proposte');
  T.group('solo numeri delle freccette (0.10.0)');
  ['ne ho bevute due', 'ne ho bevuti tre', 'sei bravo', 'sei un grande', 'dammi il cinque', 'prendi la numero otto', 'il treno delle dieci e venti',
    'che centro', 'un centro perfetto', 'ho visto venti persone', 'costa venti euro'].forEach((t) => T.eq(P(t), 'none', '«' + t + '»: chiacchiere'));
  [['sei', 'partial:6'], ['sei sei sei', 'ok:6 6 6'], ['triplo sei', 'partial:T6'], ['sei un cinque', 'partial:6 5'], ['ho fatto centro', 'partial:Bull'], ['no aspetta diciannove', 'partial:19'],
    ['bella triplo venti', 'partial:T20'], ['Marco dai triplo venti', 'partial:T20'], [['boh 20', 'Triplo 20'], 'partial:T20']].forEach((c) => T.eq(P(c[0]), c[1], '«' + c[0] + '»: tiri'));
  T.eq(['dai Marco triplo venti', 'ne ho bevute due', '20 0', 'triplo', 'che bella serata'].map(D.parse.clean), ['triplo 20', '', '20 0', 'triplo', ''], 'sullo schermo solo i tiri');
})();
