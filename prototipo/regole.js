// Regole dell'app guardaroba: elenchi, punti e soglie si correggono qui.
{
const REGOLE = {
  punti: {
    colori: { pieni: 45, meta: 23 },
    stile: { pieni: 35, meta: 18 },
    fantasie: { pieni: 20, meta: 10 }
  },
  stelle: [
    { stelle: 5, da: 85, testo: 'Questa combinazione funziona particolarmente bene' },
    { stelle: 4, da: 70, testo: 'Funziona bene' },
    { stelle: 3, da: 55, testo: 'Funziona, con un accostamento più audace' }
  ],
  neutri: ['bianco', 'nero', 'grigio', 'beige', 'marrone', 'blu scuro'],
  // Ordine circolare: due colori accanto sono vicini, tutti gli altri in contrasto.
  ruota: ['rosso', 'arancione', 'giallo', 'verde', 'azzurro', 'viola', 'rosa'],
  occasioni: {
    'tempo libero': ['casual'],
    'lavoro': ['elegante', 'casual'],
    'serata': ['elegante', 'casual'],
    'sport': ['sportivo']
  },
  stagioni: ['calda', 'mezza stagione', 'fredda'],
  stili: ['casual', 'elegante', 'sportivo'],
  fantasie: ['tinta unita', 'righe', 'quadri', 'stampa'],
  categorie: ['sopra', 'sotto', 'capo intero', 'strato esterno', 'scarpe', 'accessorio'],
  // Quanto "mi piace" e "non mi piace" spostano l'ordine degli outfit simili.
  gusto: { passo: 3, massimo: 10 }
};

const unici = l => [...new Set(l)];
const coloriDi = c => unici([c.colore, c.colore2].filter(Boolean));

function vicini(a, b) {
  const r = REGOLE.ruota, d = Math.abs(r.indexOf(a) - r.indexOf(b));
  return Math.min(d, r.length - d) <= 1;
}

// Restituisce { totale, stelle, ... } oppure { escluso: motivo }.
function valuta(capi) {
  const P = REGOLE.punti;
  const vivi = unici(capi.flatMap(coloriDi)).filter(c => !REGOLE.neutri.includes(c));
  const contrasti = [];
  vivi.forEach((a, i) => vivi.slice(i + 1).forEach(b => { if (!vicini(a, b)) contrasti.push([a, b]); }));
  if (contrasti.length > 1) return { escluso: 'colori' };
  const colori = contrasti.length ? P.colori.meta : P.colori.pieni;

  const comuni = REGOLE.stili.filter(s => capi.every(c => c.stili.includes(s)));
  const solo = s => capi.some(c => c.stili.length === 1 && c.stili[0] === s);
  if (!comuni.length && solo('elegante') && solo('sportivo')) return { escluso: 'stile' };
  const stile = comuni.length ? P.stile.pieni : P.stile.meta;

  const fant = capi.filter(c => c.fantasia !== 'tinta unita');
  if (fant.length > 2) return { escluso: 'fantasie' };
  if (fant.length === 2 && !coloriDi(fant[0]).some(c => coloriDi(fant[1]).includes(c))) return { escluso: 'fantasie' };
  const fantasie = fant.length === 2 ? P.fantasie.meta : P.fantasie.pieni;

  const totale = colori + stile + fantasie;
  const fascia = REGOLE.stelle.find(f => totale >= f.da);
  return {
    colori, stile, fantasie, totale,
    stelle: fascia ? fascia.stelle : 0,
    messaggio: fascia ? fascia.testo : '',
    insolito: contrasti.length > 0 || !comuni.length,
    dettagli: { vivi, contrasti, comuni, fant: fant.map(c => c.fantasia), neutri: capi.some(c => coloriDi(c).some(x => REGOLE.neutri.includes(x))) }
  };
}

const ARTICOLO = { rosso: 'il rosso', arancione: "l'arancione", giallo: 'il giallo', verde: 'il verde', azzurro: "l'azzurro", viola: 'il viola', rosa: 'il rosa' };
const maiusc = s => s[0].toUpperCase() + s.slice(1);

function spiega(capi, v) {
  const { vivi, contrasti, comuni, fant, neutri } = v.dettagli;
  let col;
  if (!vivi.length) col = 'I colori sono tutti neutri, quindi stanno bene insieme';
  else if (contrasti.length) col = maiusc(ARTICOLO[contrasti[0][0]]) + ' e ' + ARTICOLO[contrasti[0][1]] + ' creano un solo contrasto deciso';
  else if (vivi.length === 1) col = neutri ? maiusc(ARTICOLO[vivi[0]]) + ' è l\'unico colore e risalta sui neutri' : 'Tutto gioca su un solo colore, ' + ARTICOLO[vivi[0]];
  else col = maiusc(vivi.slice(0, -1).join(', ')) + ' e ' + vivi[vivi.length - 1] + ' sono toni vicini';
  const stili = unici(capi.flatMap(c => c.stili));
  const st = comuni.length ? 'lo stile è lo stesso per tutti i capi: ' + comuni[0] : 'lo stile mescola ' + stili.join(' e ');
  const fa = fant.length === 1 ? ' Una sola fantasia, il resto in tinta unita.' : fant.length === 2 ? ' Le due fantasie hanno un colore in comune.' : '';
  return col + '; ' + st + '.' + fa;
}

const chiave = capi => capi.map(c => c.id).sort().join('_');

// o: { occasione, stagione, capoId, soloInsoliti, voti:{chiave:{voto,ids}}, proposti:{chiave:n}, esclusi:Set, quanti, caso }
function proponi(tutti, o) {
  const caso = o.caso || Math.random, voti = o.voti || {}, proposti = o.proposti || {}, esclusi = o.esclusi || new Set();
  const ammessi = REGOLE.occasioni[o.occasione];
  const adatti = tutti.filter(c => c.stagioni.includes(o.stagione) && c.stili.some(s => ammessi.includes(s)));
  const di = cat => adatti.filter(c => c.categoria === cat);
  const base = o.capoId ? tutti.find(c => c.id === o.capoId) : null;
  if (base && (!adatti.includes(base) || (base.categoria === 'strato esterno' && o.stagione === 'calda')))
    return { outfit: [], motivo: 'capo', avvisi: [] };

  const sopra = di('sopra'), sotto = di('sotto'), interi = di('capo intero'), scarpe = di('scarpe'), esterni = di('strato esterno'), accessori = di('accessorio');
  const mancano = [];
  if (!interi.length) { if (!sopra.length) mancano.push('sopra'); if (!sotto.length) mancano.push('sotto'); }
  else if (base && base.categoria === 'sopra' && !sotto.length) mancano.push('sotto');
  else if (base && base.categoria === 'sotto' && !sopra.length) mancano.push('sopra');
  if (!scarpe.length) mancano.push('scarpe');
  if (mancano.length) return { outfit: [], motivo: 'mancano', mancano, avvisi: [] };

  const avvisi = [], freddo = o.stagione === 'fredda';
  if (freddo && !esterni.length) avvisi.push('Nel guardaroba non c\'è uno strato esterno adatto: aggiungi una giacca o un cappotto.');
  const corpi = [...sopra.flatMap(a => sotto.map(b => [a, b])), ...interi.map(i => [i])];
  const strati = freddo && esterni.length ? esterni.map(e => [e]) : [[]];
  const extra = base && ((base.categoria === 'accessorio') || (base.categoria === 'strato esterno' && !freddo)) ? [base] : [];

  const buoni = [];
  let totali = 0;
  for (const corpo of corpi) for (const s of scarpe) for (const e of strati) {
    const capi = [...corpo, s, ...e, ...extra];
    if (base && !capi.includes(base)) continue;
    const v = valuta(capi);
    if (v.escluso || !v.stelle || (o.soloInsoliti && !v.insolito)) continue;
    const k = chiave(capi);
    if (voti[k] && voti[k].voto < 0) continue;
    totali++;
    if (esclusi.has(k)) continue;
    let g = 0;
    for (const x of Object.values(voti)) if (x.ids.filter(id => capi.some(c => c.id === id)).length >= 2) g += x.voto * REGOLE.gusto.passo;
    g = Math.max(-REGOLE.gusto.massimo, Math.min(REGOLE.gusto.massimo, g));
    buoni.push({ capi, corpo, k, v, base: (v.totale + g) * 100 - (proposti[k] ? 20 : 0) + caso() * 5 });
  }

  const scelti = [], corpoId = x => x.corpo.map(c => c.id).join('_');
  while (scelti.length < (o.quanti || 3)) {
    let best = null, top = -Infinity;
    for (const x of buoni) {
      if (scelti.some(y => corpoId(y) === corpoId(x))) continue;
      let comuni = 0;
      for (const y of scelti) for (const c of x.capi) if (y.capi.includes(c)) comuni++;
      const p = x.base - Math.min(comuni, 4) * 12;
      if (p > top) { top = p; best = x; }
    }
    if (!best) break;
    scelti.push(best);
  }

  // Strato (mezza stagione) e accessorio facoltativi: solo se non abbassano il voto.
  const usati = new Set();
  const aggiungi = (capi, v, lista) => {
    const ok = lista.filter(c => { const n = valuta([...capi, c]); return !n.escluso && n.totale >= v.totale && n.insolito === v.insolito; });
    if (!ok.length) return null;
    const nuovi = ok.filter(c => !usati.has(c.id)), l = nuovi.length ? nuovi : ok, c = l[Math.floor(caso() * l.length)];
    usati.add(c.id);
    return c;
  };
  const outfit = scelti.map(x => {
    let capi = x.capi;
    if (o.stagione === 'mezza stagione' && !capi.some(c => c.categoria === 'strato esterno')) { const e = aggiungi(capi, x.v, esterni); if (e) capi = [...capi, e]; }
    if (!capi.some(c => c.categoria === 'accessorio')) { const a = aggiungi(capi, x.v, accessori); if (a) capi = [...capi, a]; }
    const v = valuta(capi);
    return { capi, chiave: x.k, ...v, spiegazione: spiega(capi, v) };
  }).sort((a, b) => b.totale - a.totale);
  return { outfit, avvisi, totali, motivo: outfit.length ? '' : totali ? 'finiti' : 'nessuno' };
}

globalThis.Regole = { REGOLE, valuta, spiega, proponi, chiave };
if (typeof module !== 'undefined') module.exports = globalThis.Regole;
}
