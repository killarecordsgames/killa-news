/* Spiegamelo – strumenti: "Ultima busta paga" (fine del lavoro) e "Colf e badanti" (per le famiglie).
   Tutti i calcoli avvengono nel browser. */
(function () {
  'use strict';
  var X = window.SpiegameloExtra;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function euro(n) { return (Math.round(n * 100) / 100).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' euro'; }
  function num(v) { var n = parseFloat(String(v || '').replace(/\./g, '').replace(',', '.')); return isNaN(n) ? NaN : n; }
  function n2(x) { return String(Math.round(x * 100) / 100).replace('.', ','); }
  function stato() { return window.SpiegameloStato || {}; }
  function scarica(nome, testo) {
    var b = new Blob([testo], { type: 'text/plain;charset=utf-8' }), u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
  }
  function copia(testo, out) {
    try { navigator.clipboard.writeText(testo); out.textContent = 'Copiato.'; } catch (e) { out.textContent = 'Non sono riuscito a copiare: seleziona il testo e copialo a mano.'; }
  }
  function opzioniContratti(sel, soloMese) {
    sel.innerHTML = '<option value="">Scegli il contratto…</option>' + X.CONTRATTI.map(function (c, i) {
      return (soloMese && c.unita !== 'mese') ? '' : '<option value="' + i + '">' + esc(c.nome) + '</option>';
    }).join('');
  }
  // Mesi lavorati in un intervallo: conta il mese se ci sono almeno 15 giorni di lavoro
  function mesiNelPeriodo(da, a) {
    if (!(a >= da)) return 0;
    var n = 0, d = new Date(da.getFullYear(), da.getMonth(), 1);
    while (d <= a) {
      var inizioMese = new Date(d.getFullYear(), d.getMonth(), 1), fineMese = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      var i = da > inizioMese ? da : inizioMese, f = a < fineMese ? a : fineMese;
      var giorni = Math.round((f - i) / 86400000) + 1;
      if (giorni >= 15) n++;
      d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    }
    return n;
  }

  // =============== 6. Ultima busta paga ===============
  function prepFine() {
    if (!$('sp-fine')) return;
    opzioniContratti($('sp-fine-ccnl'), true);
    $('sp-fine-prefill').addEventListener('click', prefill);
    $('sp-fine-vai').addEventListener('click', calcolaFine);
    $('sp-fine').addEventListener('click', function (e) {
      if (e.target.id === 'sp-fine-copia') copia(window.__spFineLettera || '', $('sp-fine-msg'));
      if (e.target.id === 'sp-fine-scarica') scarica('lettera-ultima-busta.txt', window.__spFineLettera || '');
    });
  }
  function prefill() {
    var st = stato(), msg = $('sp-fine-msg');
    if (!st.busta) { msg.textContent = 'Prima apri una busta paga qui sopra, poi premi di nuovo.'; return; }
    var p = X.pagaMinimaBusta(st.busta);
    if (p && p.mensile) $('sp-fine-paga').value = n2(p.mensile);
    var f = X.ferieTfr(st.testo || '');
    var fe = f.ratei.filter(function (x) { return x.nome === 'Ferie' && x.saldo != null; })[0];
    var pe = f.ratei.filter(function (x) { return x.nome !== 'Ferie' && x.saldo != null; }).reduce(function (s, x) { return s + x.saldo; }, 0);
    if (fe) $('sp-fine-ferie').value = n2(fe.saldo);
    if (pe) $('sp-fine-perm').value = n2(pe);
    msg.textContent = 'Ho preso dalla busta paga quello che ho trovato: controlla i campi e completa quelli vuoti.';
  }
  function vociBusta(re) {
    var st = stato(); if (!st.busta) return null;
    return st.busta.voci.filter(function (v) { return re.test((v.descrizione || '') + ' ' + (v.nome || '')); });
  }
  function calcolaFine() {
    var out = $('sp-fine-out');
    var ci = $('sp-fine-ccnl').value, c = ci !== '' ? X.CONTRATTI[+ci] : null;
    var mens = c ? c.mensilita : parseInt($('sp-fine-mens').value, 10);
    var paga = num($('sp-fine-paga').value);
    var da = new Date($('sp-fine-inizio').value), a = new Date($('sp-fine-fine').value);
    var ferie = num($('sp-fine-ferie').value), perm = num($('sp-fine-perm').value);
    var motivo = $('sp-fine-motivo').value, preavviso = $('sp-fine-preavviso').value, tfrDove = $('sp-fine-tfr').value;
    if (!(paga > 0)) { out.textContent = 'Scrivi la paga mensile lorda.'; return; }
    if (isNaN(da) || isNaN(a) || a < da) { out.textContent = 'Scrivi la data di inizio e la data di fine del lavoro (la fine dopo l\'inizio).'; return; }
    if (!mens) mens = 13;
    var annoFine = new Date(a.getFullYear(), 0, 1);
    var m13 = mesiNelPeriodo(da > annoFine ? da : annoFine, a);
    var r13 = paga / 12 * m13;
    var r14 = 0, m14 = 0;
    if (mens >= 14) {
      var luglio = new Date(a.getMonth() >= 6 ? a.getFullYear() : a.getFullYear() - 1, 6, 1);
      m14 = mesiNelPeriodo(da > luglio ? da : luglio, a); r14 = paga / 12 * m14;
    }
    var gFerie = ferie > 0 ? ferie : 0, oPerm = perm > 0 ? perm : 0;
    var vFerie = gFerie * paga / 26, vPerm = oPerm * paga / 173;
    var anni = (a - da) / (365.25 * 86400000);
    var tfr = paga * mens / 13.5 * anni;
    var righe = [];
    function riga(nome, valore, spiega, re) {
      var trovate = re ? vociBusta(re) : null, stato = '';
      if (trovate) stato = trovate.length ? ' <strong class="sp-piu">Trovato nella busta.</strong>' : ' <strong class="sp-meno">Non l\'ho trovato nella busta caricata.</strong>';
      righe.push({ nome: nome, valore: valore, trovato: trovate ? trovate.length > 0 : null });
      return '<li><strong>' + esc(nome) + '</strong>: <span>' + (valore != null ? 'circa ' + esc(euro(valore)) : '') + '</span>' + stato + ' <span class="sp-muto">' + esc(spiega) + '</span></li>';
    }
    var h = '<h3>Cosa dovresti trovare nell\'ultima busta paga</h3><ul>';
    h += riga('Rateo di tredicesima', r13, 'Mesi contati nell\'anno: ' + m13 + '.', /tredicesim|13\s*\^?\s*(ma|a|mensilit)|gratifica/i);
    if (mens >= 14) h += riga('Rateo di quattordicesima', r14, 'Mesi contati da luglio: ' + m14 + '.', /quattordicesim|14\s*\^?\s*(ma|a|mensilit)/i);
    if (gFerie) h += riga('Ferie non godute', vFerie, 'Giorni: ' + n2(gFerie) + ', pagati circa un ventiseiesimo della paga mensile ciascuno.', /ferie\s+(non\s+godut|liquidat|residue\s+liquid)|indennit[aà]\s+(per\s+)?ferie|liquidazione\s+ferie/i);
    if (oPerm) h += riga('Permessi e ROL non goduti', vPerm, 'Ore: ' + n2(oPerm) + '.', /(permess|r\.?o\.?l\b|ex[\s.-]*fest)[^\n]*(non\s+godut|liquidat)|liquidazione\s+(permess|r\.?o\.?l)/i);
    if (tfrDove === 'azienda' || tfrDove === 'nonso') h += riga('TFR (liquidazione)', tfr, 'Anni di lavoro: ' + n2(Math.round(anni * 10) / 10) + '. È il massimo calcolato con la paga di oggi: se negli anni passati la paga era più bassa, sarà meno. Dal TFR poi si tolgono le tasse.', /(tfr|fine\s+rapporto)[^\n]*(liquidat|corrispost|erogat|pagat|lordo|netto)|liquidazione\s+(tfr|fine)|indennit[aà]\s+di\s+fine\s+rapporto/i);
    h += '</ul>';
    if (tfrDove === 'fondo') h += '<p>Il tuo TFR va al fondo pensione: non lo trovi in busta. Puoi chiederlo al fondo, che ti dirà cosa puoi ritirare.</p>';
    if (tfrDove === 'nonso') h += '<p>Se nelle buste paga c\'è una voce come "TFR a fondo" o "previdenza complementare", il tuo TFR va a un fondo pensione e non lo trovi in busta: in quel caso chiedilo al fondo.</p>';
    // preavviso
    if (motivo === 'licenziamento' && preavviso === 'no') h += '<p><strong>Preavviso:</strong> se ti hanno licenziato senza farti lavorare il preavviso (e non per giusta causa), devono pagarti l\'indennità sostitutiva del preavviso. Quanti giorni dipende dal contratto e dagli anni di lavoro.</p>';
    if (motivo === 'dimissioni' && preavviso === 'no') h += '<p><strong>Preavviso:</strong> se ti sei dimesso senza dare il preavviso, l\'azienda può toglierti dall\'ultima busta una somma pari ai giorni di preavviso mancanti. Non vale se ti sei dimesso per giusta causa.</p>';
    if (motivo === 'giustacausa') h += '<p><strong>Preavviso:</strong> con le dimissioni per giusta causa non devi il preavviso, anzi l\'azienda deve pagarti l\'indennità sostitutiva.</p>';
    // NASpI
    if (motivo === 'licenziamento' || motivo === 'termine' || motivo === 'giustacausa') h += '<p><strong>Disoccupazione (NASpI):</strong> probabilmente ti spetta. Fai domanda all\'INPS entro 68 giorni dalla fine del lavoro, anche gratis tramite un patronato.</p>';
    if (motivo === 'dimissioni') h += '<p><strong>Disoccupazione (NASpI):</strong> con le dimissioni normali di solito non spetta. Spetta invece se ti sei dimesso per giusta causa.</p>';
    h += '<p class="sp-muto">Sono stime lorde: il calcolo esatto dipende dal contratto, dalle assenze e dagli accordi aziendali. Il TFR di solito viene pagato con l\'ultima busta o poco dopo, secondo il contratto. Ricordati di chiedere anche la Certificazione Unica (CU).</p>';
    var mancanti = righe.filter(function (r) { return r.trovato === false; });
    if (mancanti.length) {
      var t = '[Nome e cognome]\n[Indirizzo]\n[Codice fiscale]\n\nSpett.le [Nome dell\'azienda]\n[Indirizzo dell\'azienda]\n\nOggetto: richiesta delle competenze di fine rapporto\n\n' +
        'Il/La sottoscritto/a [Nome e cognome], dipendente di codesta azienda dal ' + da.toLocaleDateString('it-IT') + ' al ' + a.toLocaleDateString('it-IT') + ', esaminata l\'ultima busta paga, non vi ha trovato le seguenti voci di fine rapporto:\n' +
        mancanti.map(function (r) { return '- ' + r.nome + (r.valore != null ? ' (stimato in circa ' + euro(r.valore) + ' lordi)' : ''); }).join('\n') +
        '\n\nSi chiede pertanto il pagamento di quanto dovuto, oppure una spiegazione scritta, entro 15 giorni dal ricevimento della presente.\n\nDistinti saluti.\n\n[Luogo e data]\n[Firma]';
      window.__spFineLettera = t;
      h += '<h3>Lettera per chiedere quello che manca</h3><div class="sp-risposta" translate="no" lang="it" style="border:1px solid currentColor;padding:.6em">' + esc(t) + '</div>' +
        '<div class="sp-riga"><button type="button" class="sp-btn sec" id="sp-fine-copia">Copia la lettera</button><button type="button" class="sp-btn sec" id="sp-fine-scarica">Scarica la lettera</button></div>' +
        '<p class="sp-muto">Sostituisci le parti tra parentesi quadre con i tuoi dati. Mandala con PEC o raccomandata con ricevuta di ritorno. Prima di mandarla, fai controllare i conti a un sindacato o a un patronato: è gratis.</p>';
    } else if (!stato().busta) h += '<p>Se carichi qui sopra l\'ultima busta paga e ripeti il calcolo, controllo anche quali voci ci sono e quali mancano.</p>';
    out.innerHTML = h;
    var t3 = out.querySelector('h3'); if (t3) { t3.setAttribute('tabindex', '-1'); t3.focus(); }
  }

  // =============== 7. Colf e badanti (per chi assume) ===============
  // Contributi INPS 2026 (circolare n. 9 del 3 febbraio 2026), euro all'ora: [fino a paga oraria, con CUAF, quota lavoratore]
  var FASCE_2026 = [[9.61, 1.70, 0.43], [11.70, 1.92, 0.48], [Infinity, 2.34, 0.59]];
  var OLTRE24 = [1.24, 0.31];
  function contributoOrario(pagaOra, oreSett, cuaf) {
    var c;
    if (oreSett > 24) c = OLTRE24.slice();
    else { var f = FASCE_2026.filter(function (x) { return pagaOra <= x[0]; })[0]; c = [f[1], f[2]]; }
    if (!cuaf) c[0] = Math.round((c[0] + 0.01) * 100) / 100;
    return { totale: c[0], lavoratore: c[1] };
  }
  function prossimaScadenza(oggi) {
    var y = oggi.getFullYear(), m = oggi.getMonth(), d = oggi.getDate();
    if (m === 0 && d <= 10) return { trimestre: 'ottobre-dicembre ' + (y - 1), dal: new Date(y, 0, 1), al: new Date(y, 0, 10) };
    var date = [[3, 'gennaio-marzo', y], [6, 'aprile-giugno', y], [9, 'luglio-settembre', y], [12, 'ottobre-dicembre', y]];
    // la scadenza è dal 1 al 10 del mese dopo il trimestre
    for (var i = 0; i < 4; i++) {
      var mese = date[i][0] % 12, anno = date[i][0] === 12 ? y + 1 : y;
      var lim = new Date(anno, mese, 10);
      if (lim >= new Date(y, m, d)) return { trimestre: date[i][1] + ' ' + (date[i][0] === 12 ? y : y), dal: new Date(anno, mese, 1), al: lim };
    }
    return null;
  }
  function prepColf() {
    if (!$('sp-colf')) return;
    var colf = X.CONTRATTI.filter(function (c) { return /^colf/.test(c.id); });
    $('sp-colf-tipo').addEventListener('change', aggiornaLivColf);
    $('sp-colf-liv').addEventListener('change', function () { var c = contrattoColf(), k = $('sp-colf-liv').value; if (c && k !== '') $('sp-colf-paga').value = n2(c.livelli[+k][1]); });
    $('sp-colf-vai').addEventListener('click', calcolaColf);
    $('sp-colf').addEventListener('click', function (e) {
      if (e.target.id === 'sp-colf-copia') copia(window.__spColfBusta || '', $('sp-colf-msg'));
      if (e.target.id === 'sp-colf-scarica') scarica('busta-paga-colf.txt', window.__spColfBusta || '');
    });
    aggiornaLivColf();
    return colf;
  }
  function contrattoColf() { var t = $('sp-colf-tipo').value; return X.CONTRATTI.filter(function (c) { return c.id === (t === 'convivente' ? 'colfconv' : 'colfore'); })[0]; }
  function aggiornaLivColf() {
    var c = contrattoColf(), conv = $('sp-colf-tipo').value === 'convivente';
    $('sp-colf-liv').innerHTML = '<option value="">Scegli il livello…</option>' + c.livelli.map(function (l, k) { return '<option value="' + k + '">' + esc(l[0]) + '</option>'; }).join('');
    $('sp-colf-paga-lab').textContent = conv ? 'Paga mensile lorda (euro al mese):' : 'Paga oraria lorda (euro all\'ora):';
    $('sp-colf-ore').value = conv ? '54' : '20';
    $('sp-colf-paga').value = '';
  }
  function calcolaColf() {
    var out = $('sp-colf-out'), c = contrattoColf(), conv = $('sp-colf-tipo').value === 'convivente';
    var k = $('sp-colf-liv').value, paga = num($('sp-colf-paga').value), ore = num($('sp-colf-ore').value);
    var cuaf = $('sp-colf-cuaf').value !== 'no', determinato = $('sp-colf-det').value === 'si';
    if (k === '') { out.textContent = 'Scegli il livello.'; return; }
    if (!(paga > 0)) { out.textContent = 'Scrivi la paga.'; return; }
    if (!(ore > 0 && ore <= 60)) { out.textContent = 'Scrivi le ore di lavoro a settimana (al massimo 54 per chi vive in casa).'; return; }
    var minimo = c.livelli[+k][1];
    var oreMese = ore * 52 / 12;
    var mensile = conv ? paga : paga * oreMese;
    var pagaOra = conv ? paga / oreMese : paga;
    var co = contributoOrario(pagaOra, ore, cuaf);
    var oreTrim = ore * 13;
    var contrTrim = co.totale * oreTrim, lavTrim = co.lavoratore * oreTrim;
    if (determinato) { var conv2 = ore > 24 ? 6.20 : (pagaOra <= 9.61 ? 8.52 : pagaOra <= 11.70 ? 9.61 : 11.70); contrTrim += conv2 * 0.014 * oreTrim; }
    var tredicesima = mensile, tfrAnno = (mensile * 13) / 13.5;
    var costoAnno = mensile * 13 + contrTrim * 4 - lavTrim * 4 + tfrAnno;
    var h = '';
    if (paga + 0.001 < minimo) h += '<p class="sp-meno"><strong>Attenzione: la paga è sotto il minimo del contratto per questo livello (' + esc(euro(minimo)) + (conv ? ' al mese' : ' all\'ora') + ').</strong></p>';
    else h += '<p class="sp-piu">La paga rispetta il minimo del contratto per questo livello.</p>';
    h += '<ul>' +
      '<li><span>Paga mensile lorda:</span> <strong>' + esc(euro(mensile)) + '</strong>' + (conv ? '' : ' <span class="sp-muto">(circa ' + n2(Math.round(oreMese * 10) / 10) + ' ore al mese)</span>') + '</li>' +
      '<li><span>Contributi INPS ogni tre mesi:</span> <strong>' + esc(euro(contrTrim)) + '</strong> <span class="sp-muto">(' + co.totale.toFixed(2).replace('.', ',') + ' euro per ogni ora pagata; ' + n2(oreTrim) + ' ore)</span></li>' +
      '<li><span>Di questi, la parte del lavoratore:</span> <strong>' + esc(euro(lavTrim)) + '</strong> <span class="sp-muto">(puoi trattenerla dalla paga)</span></li>' +
      '<li><span>Tredicesima a dicembre:</span> <strong>' + esc(euro(tredicesima)) + '</strong></li>' +
      '<li><span>TFR da mettere da parte ogni anno:</span> <strong>' + esc(euro(tfrAnno)) + '</strong></li>' +
      '<li><span>Ferie:</span> <strong>26 giorni lavorativi all\'anno</strong>, pagati normalmente</li>' +
      '<li><span>Costo totale per la famiglia in un anno (paga, tredicesima, contributi e TFR):</span> <strong>' + esc(euro(costoAnno)) + '</strong></li></ul>';
    var sc = prossimaScadenza(new Date());
    if (sc) h += '<p><strong>Prossimo pagamento dei contributi:</strong> trimestre ' + esc(sc.trimestre) + ', dal ' + sc.dal.toLocaleDateString('it-IT') + ' al ' + sc.al.toLocaleDateString('it-IT') + ', con l\'avviso pagoPA che manda l\'INPS.</p>';
    if (conv) h += '<p class="sp-muto">Chi vive in casa ha diritto anche a vitto e alloggio. Nella tredicesima e nel TFR si aggiunge il loro valore stabilito dal contratto: qui non è calcolato.</p>';
    h += '<p class="sp-muto">Le famiglie non devono trattenere le tasse (IRPEF): il lavoratore domestico le paga da solo con la dichiarazione dei redditi, se deve. Contributi 2026 dalla circolare INPS n. 9 del 3 febbraio 2026. Non è compreso il piccolo contributo per l\'assistenza contrattuale (Cassa Colf), se lo versi.</p>';
    // busta paga semplice del mese
    var oggi = new Date(), meseNome = oggi.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
    var trattMese = lavTrim / 3;
    var t = 'BUSTA PAGA – LAVORO DOMESTICO\nMese: ' + meseNome + '\n\nDatore di lavoro: [Nome e cognome]\nLavoratore: [Nome e cognome]\nContratto: CCNL lavoro domestico, livello ' + c.livelli[+k][0] + (conv ? ', convivente' : ', non convivente') + '\nOre settimanali: ' + n2(ore) + '\n\n' +
      (conv ? 'Retribuzione mensile: ' + euro(mensile) : 'Ore lavorate nel mese: ' + n2(Math.round(oreMese * 10) / 10) + '\nPaga oraria: ' + euro(paga) + '\nRetribuzione del mese: ' + euro(mensile)) +
      '\nTrattenuta contributi INPS a carico del lavoratore: ' + euro(trattMese) + '\n\nNETTO DA PAGARE: ' + euro(mensile - trattMese) + '\n\nFirma del datore di lavoro: ____________\nFirma del lavoratore per ricevuta: ____________';
    window.__spColfBusta = t;
    h += '<h3>Busta paga semplice del mese</h3><div class="sp-risposta" translate="no" lang="it" style="border:1px solid currentColor;padding:.6em">' + esc(t) + '</div>' +
      '<div class="sp-riga"><button type="button" class="sp-btn sec" id="sp-colf-copia">Copia la busta paga</button><button type="button" class="sp-btn sec" id="sp-colf-scarica">Scarica la busta paga</button></div>' +
      '<p class="sp-muto">Le ore del mese sono una media: se in un mese ha lavorato più o meno ore, correggi il numero. Ogni mese il lavoratore deve ricevere la busta paga firmata.</p>';
    out.innerHTML = h;
  }

  function avvia() { prepFine(); prepColf(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia); else avvia();
  window.SpiegameloStrumenti = { contributoOrario: contributoOrario, mesiNelPeriodo: mesiNelPeriodo };
})();
