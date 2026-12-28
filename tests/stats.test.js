(function () {
  const d = D.board.dart, T20 = d(20, 3), S1 = d(1, 1), D20 = d(20, 2), M = D.board.MISS;
  T.group('statistiche');
  T.eq([50, 40, 2, 41, 42, 1].map(D.stats.onDouble), [true, true, true, false, false, false], 'tiri sul doppio');
  const players = [{ id: 'anna' }, { id: 'bot2', bot: 2 }];
  // 141 con chiusura doppio: Anna fa 121, il bot 0, poi Anna chiude su D10 al secondo tiro
  const cfg = { start: 141, out: 'double', legs: 1, sets: 0, players: players };
  const m = { id: 'm1', created: 1000, cfg: cfg, done: true, turns: [
    { darts: [T20, T20, S1] },            // anna 121 → resta 20
    { darts: [M, M, M] },                 // bot
    { darts: [M, d(10, 2)] },             // anna: 2 tiri sul doppio (20), chiude al secondo
  ] };
  const s = D.stats.forPlayer([m], 'anna');
  T.eq([s.darts, s.points, s.avg], [5, 141, 84.6], 'freccette, punti, media');
  T.eq([s.dblTry, s.dblHit, s.dblPct], [2, 1, 50], 'doppi: 2 tentativi, 1 preso');
  T.eq([s.t100, s.t140, s.t180], [1, 0, 0], '121 conta come 100+');
  T.eq([s.hiOut, s.bestLeg, s.legsWon, s.matches, s.wins], [20, 5, 1, 1, 1], 'chiusura, leg più corta, vittorie');
  T.eq(s.trend, [{ at: 1000, avg: 84.6 }], 'andamento');
  const st = D.game.replay(cfg, m.turns);
  T.eq(D.stats.matchAvg(st, 0), 84.6, 'media nella partita');
  T.eq(D.stats.forPlayer([m], 'nessuno').darts, 0, 'giocatore senza partite');
  const m2 = { id: 'm2', created: 2000, cfg: Object.assign({}, cfg, { start: 501 }), done: false, turns: [{ darts: [T20, T20, T20] }] };
  const s2 = D.stats.forPlayer([m2, m], 'anna');
  T.eq([s2.t180, s2.matches, s2.trend.map((x) => x.at)], [1, 1, [1000, 2000]], 'partita in corso: conta i tiri, non la partita; ordine per data');
  // media delle prime 9 freccette di ogni leg
  const S20 = d(20, 1), m3 = { id: 'm3', created: 3000, cfg: Object.assign({}, cfg, { start: 501 }), done: false, turns: [
    { darts: [T20, T20, T20] }, { darts: [M, M, M] }, { darts: [S20, S20, S20] }, { darts: [M, M, M] },
    { darts: [S1, S1, S1] }, { darts: [M, M, M] }, { darts: [T20, T20, T20] }] };
  const s3 = D.stats.forPlayer([m3], 'anna');
  T.eq([s3.f9, s3.avg], [81, 105.8], 'prime 9: (180+60+3)/9×3 = 81; media su 12 = 105,8');
  T.eq(s.f9, 84.6, 'prime 9 con meno di 9 freccette = media di quelle tirate');

  // statistiche di una partita: totale, per set e per leg
  T.group('statistiche partita');
  const S5 = d(5, 1), D10 = d(10, 2), two = [{ id: 'anna' }, { id: 'bot2', bot: 2 }];
  const f1 = D.stats.forMatch(m);
  T.eq([f1.players[0].avg, f1.players[0].dblTry, f1.players[0].dblHit, f1.players[0].hiOut, f1.players[0].top], [84.6, 2, 1, 20, 121], 'totale: media, doppi, chiusura, turno migliore');
  T.eq([f1.players[1].avg, f1.players[1].darts, f1.players[1].top], [0, 3, 0], 'anche il bot ha le sue');
  T.eq([f1.sets.length, f1.legs.length, f1.legs[0].avgs, f1.legs[0].winner], [0, 1, [84.6, 0], 0], 'senza set: solo le leg');
  // 40 con 2 set vinti e leg singole: anna chiude in 1, poi (inizia il bot) in 3 con uno sballo del bot
  const ms = { id: 'm4', created: 1, cfg: { start: 40, out: 'double', legs: 3, sets: 3, players: two }, done: true, turns: [
    { darts: [D20] },                                                  // set 1 leg 1: anna in 1
    { darts: [d(20, 3)] }, { darts: [S20, M, D10] },                   // set 1 leg 2: il bot sballa, anna in 3
    { darts: [D20] },                                                  // set 2 leg 1 (inizia il bot): bot in 1
    { darts: [M, M, M] }, { darts: [M, M, M] }, { darts: [D20] },      // set 2 leg 2 (inizia anna): anna in 4
    { darts: [M, M, M] }, { darts: [D20] },                            // set 2 leg 3 (inizia il bot): anna in 1
  ] };
  const f4 = D.stats.forMatch(ms), an = f4.players[0], bo = f4.players[1];
  T.eq(D.game.replay(ms.cfg, ms.turns).winner, 0, 'partita di prova finita, vince anna');
  T.eq(f4.sets.map((x) => [x.set, x.winner, x.legs.length]), [[0, 0, 2], [1, 0, 3]], 'set: vincitore e leg di ognuno');
  T.eq(f4.sets[0].avgs[0], 60, 'media del set = punti/freccette (80 in 4), non media delle leg (80)');
  T.eq([an.legsWon, bo.legsWon, an.bestLeg, bo.bestLeg], [4, 1, 1, 1], 'leg vinte in tutta la partita, non solo nel set');
  T.eq([bo.busts, an.busts, bo.top], [1, 0, 40], 'sballi');
  const live = { id: 'm5', created: 1, cfg: ms.cfg, done: false, turns: ms.turns.slice(0, 3) };
  T.eq(D.stats.forMatch(live).sets.map((x) => x.winner), [0], 'in corso: set finito con vincitore, set vuoto saltato');
  T.eq(D.stats.forMatch(Object.assign({}, live, { turns: ms.turns.slice(0, 1) })).sets[0].winner, -1, 'set non finito: nessun vincitore');
  T.eq(D.stats.forMatch(Object.assign({}, live, { turns: [] })).legs.length, 0, 'partita senza tiri');
  T.eq(D.stats.forMatch(Object.assign({}, live, { turns: ms.turns.slice(0, 1) })).legs[0].avgs, [120, null], 'chi non ha tirato: media vuota');
  const fs = D.stats.forMatch({ id: 'm6', created: 1, cfg: { start: 501, out: 'single', legs: 1, sets: 0, players: [{ id: 'anna' }] }, turns: [{ darts: [S20, S20, S20] }, { darts: [S5, S5, S5] }] });
  T.eq([fs.players[0].t60, fs.players[0].t100, fs.players[0].dblTry], [1, 0, 0], '60–99; chiusura libera: niente doppi');
})();
