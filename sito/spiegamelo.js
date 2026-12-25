/* Spiegamelo – interfaccia. Il documento resta nel browser: niente viene inviato a server. */
(function () {
  'use strict';
  var S = window.Spiegamelo;
  var $ = function (id) { return document.getElementById(id); };
  var PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
  var TESSERACT = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  var WEBLLM = 'https://esm.run/@mlc-ai/web-llm@0.2.84';
  var stato = { testo: '', tipo: null, busta: null, lettera: null };

  function annuncia(msg) { $('sp-stato').textContent = msg; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------- Lettura dei file ----------
  var pdfjsLib = null;
  async function caricaPdfjs() {
    if (pdfjsLib) return pdfjsLib;
    pdfjsLib = await import(PDFJS + 'pdf.min.mjs');
    pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
    return pdfjsLib;
  }
  function caricaScript(src) {
    return new Promise(function (ok, ko) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { ko(new Error('Impossibile caricare ' + src)); }; document.head.appendChild(s); });
  }
  async function ocr(immagine) {
    if (!window.Tesseract) await caricaScript(TESSERACT);
    var r = await window.Tesseract.recognize(immagine, 'ita', {
      logger: function (m) { if (m.status === 'recognizing text') annuncia('Leggo il testo dalla foto: ' + Math.round(m.progress * 100) + ' per cento…'); }
    });
    return r.data.text || '';
  }
  async function leggiPdf(file) {
    var lib = await caricaPdfjs();
    var doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    var righe = [], caratteri = 0;
    for (var p = 1; p <= doc.numPages; p++) {
      annuncia('Leggo la pagina ' + p + ' di ' + doc.numPages + '…');
      var page = await doc.getPage(p), vp = page.getViewport({ scale: 1 });
      var tc = await page.getTextContent();
      var items = tc.items.map(function (i) { caratteri += (i.str || '').trim().length; return { str: i.str, x: i.transform[4], y: i.transform[5], w: i.width }; });
      righe = righe.concat(S.righeDaItems(items, vp.width));
    }
    if (caratteri > 40) return { righe: righe, testo: righe.map(function (r) { return r.testo; }).join('\n') };
    // PDF scansionato: lo trasformo in immagini e leggo il testo
    var testo = '';
    for (var q = 1; q <= Math.min(doc.numPages, 6); q++) {
      annuncia('Il PDF è una scansione: leggo la pagina ' + q + ' come foto…');
      var pg = await doc.getPage(q), v2 = pg.getViewport({ scale: 2 });
      var c = document.createElement('canvas'); c.width = v2.width; c.height = v2.height;
      await pg.render({ canvasContext: c.getContext('2d'), viewport: v2 }).promise;
      testo += (await ocr(c)) + '\n';
    }
    return { righe: S.righeDaTesto(testo), testo: testo };
  }

  async function daFile(file) {
    if (!file) return;
    nascondiRisultati();
    annuncia('Apro ' + file.name + '…');
    try {
      var r;
      if (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name)) r = await leggiPdf(file);
      else if (/^image\//.test(file.type)) { var t = await ocr(file); r = { righe: S.righeDaTesto(t), testo: t }; }
      else { var tt = await file.text(); r = { righe: S.righeDaTesto(tt), testo: tt }; }
      if (!r.testo || r.testo.replace(/\s/g, '').length < 20) { annuncia('Non sono riuscito a leggere testo in questo file. Prova con una foto più nitida, oppure incolla il testo.'); return; }
      analizza(r.righe, r.testo);
    } catch (e) {
      console.error(e);
      annuncia('Errore nella lettura del file: ' + e.message + '. Prova a incollare il testo.');
    }
  }

  // ---------- Analisi e risultato ----------
  var NOMI_SEZIONI = {
    competenze: 'Soldi che ti spettano (competenze)',
    contributi: 'Contributi per la pensione',
    tasse: 'Tasse sul reddito (IRPEF) e altre trattenute',
    addizionali: 'Tasse locali (addizionali regionale e comunale)',
    progressivi: "Riepiloghi dell'anno (solo informativi)",
    rate: 'Rate'
  };

  function analizza(righe, testo) {
    stato.testo = testo;
    stato.tipo = S.tipoDocumento(testo);
    stato.busta = null; stato.lettera = null;
    var out = $('sp-risultato');
    var h = '';
    if (stato.tipo.id === 'busta') {
      var a = S.analizzaBusta(righe);
      stato.busta = a;
      h += mostraBusta(a);
    } else {
      var l = S.analizzaLettera(testo, stato.tipo.id);
      stato.lettera = l;
      h += mostraLettera(l);
    }
    h += '<section class="sp-card" aria-labelledby="sp-h-domanda"><h2 id="sp-h-domanda">Fai una domanda sul documento</h2>' +
      '<p class="sp-muto">Scrivi con parole tue cosa non ti è chiaro. Per esempio: "perché questo mese ho preso meno?", "cosa succede se pago in ritardo?", "cos\'è l\'addizionale?".</p>' +
      '<p><label for="sp-domanda">La tua domanda:</label></p><textarea id="sp-domanda" rows="3" style="width:100%;border-radius:10px;border:1px solid var(--border);background:var(--background);color:var(--text);font:inherit;padding:12px"></textarea>' +
      '<div class="sp-riga"><button type="button" class="sp-btn" id="sp-domanda-vai">Chiedi all\'IA</button></div>' +
      '<div class="sp-risposta" id="sp-r-domanda" aria-live="polite" dir="auto"></div></section>';
    h += '<section class="sp-card" aria-labelledby="sp-h-letto"><h2 id="sp-h-letto">Il testo che ho letto</h2>' +
      '<details><summary>Mostra il testo letto dal documento</summary><pre class="sp-letto">' + esc(testo) + '</pre></details></section>';
    out.innerHTML = h;
    out.hidden = false; $('sp-ia').hidden = false; $('sp-azioni').hidden = false;
    $('sp-ia-out').textContent = ''; $('sp-ia-stato').textContent = ''; $('sp-consenso').hidden = true;
    annuncia('Fatto. Ho riconosciuto: ' + stato.tipo.nome + '. Il risultato è qui sotto.');
    var t = $('sp-h-cosa'); if (t) { t.setAttribute('tabindex', '-1'); t.focus(); }
  }

  function mostraBusta(a) {
    var r = a.riepilogo, h = '<section class="sp-card" aria-labelledby="sp-h-cosa"><h2 id="sp-h-cosa">Che cos\'è: una busta paga' + (a.periodo ? ' di ' + esc(a.periodo) : '') + '</h2>';
    if (r.netto != null) h += '<p>Questo mese ricevi sul conto:</p><p class="sp-netto">' + esc(S.euro(r.netto)) + '</p>';
    else h += '<p>Non sono riuscito a trovare con sicurezza il netto: controllalo in fondo al cedolino.</p>';
    h += '<ul>';
    if (r.lordo != null) h += '<li>Totale lordo (prima di tasse e contributi): <strong>' + esc(S.euro(r.lordo)) + '</strong></li>';
    if (r.trattenute != null) h += '<li>Totale tolto (tasse, contributi e altre trattenute): <strong>' + esc(S.euro(r.trattenute)) + '</strong></li>';
    if (r.lordo != null && r.trattenute != null && r.netto != null) {
      var ok = Math.abs(r.lordo - r.trattenute - r.netto) < 0.02;
      h += '<li>Controllo dei conti: ' + (ok ? 'lordo meno trattenute fa proprio il netto. I conti tornano.' : 'lordo meno trattenute non dà il netto: potrebbe esserci un errore di lettura, controlla l\'originale.') + '</li>';
    }
    if (a.iban) h += '<li>Accredito sul conto che finisce con <strong>' + esc(a.iban.replace('…', '')) + '</strong>.</li>';
    h += '</ul>';
    if (a.assenze && a.assenze.length) {
      var gg = a.assenze.reduce(function (s, x) { return s + x.giorni; }, 0);
      h += '<p>Nel cedolino c\'è anche l\'elenco delle assenze dell\'anno: ' + a.assenze.length + ' periodi, ' + gg + ' giorni in tutto. Servono come promemoria, non cambiano il netto di questo mese.</p>';
    }
    h += '</section>';

    // Voci raggruppate per sezione
    h += '<section class="sp-card" aria-labelledby="sp-h-voci"><h2 id="sp-h-voci">Le voci, una per una</h2>';
    h += '<p class="sp-muto">Per ogni voce trovi cosa vuol dire e quanto vale. In verde i soldi a tuo favore, in rosa quelli tolti.</p>';
    var ordine = ['competenze', 'contributi', 'tasse', 'addizionali', 'rate', 'progressivi'];
    ordine.forEach(function (sez) {
      var voci = a.voci.filter(function (v) { return v.sezione === sez && v.tipo !== 'netto'; });
      if (!voci.length) return;
      h += '<h3>' + esc(NOMI_SEZIONI[sez] || sez) + '</h3><ul class="sp-voci">';
      voci.forEach(function (v) {
        var f = S.fraseVoce(v), idx = a.voci.indexOf(v);
        var favore = (v.tipo === 'competenza' && v.importo > 0) || ((v.tipo === 'trattenuta') && v.importo < 0) || ((v.tipo === 'credito' || v.tipo === 'detrazione') && v.importo != null);
        var contro = (v.tipo === 'trattenuta' && v.importo > 0) || (v.tipo === 'competenza' && v.importo < 0);
        h += '<li class="sp-voce"><h4>' + esc(f.titolo) + '</h4>' +
          (f.importoFrase ? '<p class="sp-importo ' + (favore ? 'sp-piu' : contro ? 'sp-meno' : '') + '">' + esc(f.importoFrase) + '</p>' : '') +
          '<p>' + esc(f.spiega) + esc(f.calcolo) + '</p>' +
          '<p class="sp-orig">Nel cedolino: ' + esc((v.codice ? v.codice + ' ' : '') + v.descrizione) + '</p>' +
          '<button type="button" class="sp-btn sec sp-chiedi" data-voce="' + idx + '">Cosa vuol dire? Chiedilo all\'IA<span class="sr-only">: ' + esc(f.titolo) + '</span></button>' +
          '<div class="sp-risposta" id="sp-r-' + idx + '" aria-live="polite" dir="auto"></div></li>';
      });
      h += '</ul>';
    });
    h += '</section>';
    h += consigliHtml(S.CONSIGLI.busta);
    return h;
  }

  function mostraLettera(l) {
    var h = '<section class="sp-card" aria-labelledby="sp-h-cosa"><h2 id="sp-h-cosa">Che cos\'è: ' + esc(stato.tipo.nome) + '</h2>';
    var imp = l.importi.filter(function (x) { return x.importante; });
    if (imp.length) {
      h += '<p>Importo più importante che ho trovato:</p><p class="sp-netto">' + esc(S.euro(imp[0].valore)) + '</p><p class="sp-orig">Nel documento: ' + esc(imp[0].riga) + '</p>';
    }
    h += '</section>';
    h += '<section class="sp-card" aria-labelledby="sp-h-imp"><h2 id="sp-h-imp">Importi trovati</h2>';
    if (l.importi.length) {
      h += '<ul class="sp-voci">';
      l.importi.forEach(function (x) { h += '<li class="sp-voce"><h4>' + esc(S.euro(x.valore)) + (x.importante ? ' (da guardare bene)' : '') + '</h4><p class="sp-orig">Nel documento: ' + esc(x.riga) + '</p></li>'; });
      h += '</ul>';
    } else h += '<p>Non ho trovato importi in euro.</p>';
    h += '</section><section class="sp-card" aria-labelledby="sp-h-sca"><h2 id="sp-h-sca">Scadenze e date importanti</h2>';
    if (l.scadenze.length) {
      h += '<ul class="sp-voci">';
      l.scadenze.forEach(function (x) { h += '<li class="sp-voce"><h4>' + esc(x.data) + '</h4><p class="sp-orig">Nel documento: ' + esc(x.riga) + '</p></li>'; });
      h += '</ul>';
    } else h += '<p>Non ho trovato scadenze scritte in modo chiaro. Controlla comunque l\'originale.</p>';
    h += '</section>';
    h += consigliHtml(l.consigli);
    return h;
  }
  function consigliHtml(lista) {
    return '<section class="sp-card" aria-labelledby="sp-h-cons"><h2 id="sp-h-cons">Cosa fare</h2><ul>' +
      lista.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul></section>';
  }
  function nascondiRisultati() { $('sp-risultato').hidden = true; $('sp-ia').hidden = true; $('sp-azioni').hidden = true; }

  // ---------- Intelligenza artificiale nel browser ----------
  var motore = null, inCorso = false;
  async function preparaMotore() {
    if (motore) return motore;
    if (!navigator.gpu) throw new Error('Questo browser non supporta WebGPU. Prova con Chrome o Edge aggiornati su un computer.');
    var adapter = await navigator.gpu.requestAdapter();
    if (!adapter) throw new Error('Il dispositivo non ha una scheda grafica compatibile.');
    var f16 = adapter.features && adapter.features.has('shader-f16'), q = f16 ? 'q4f16_1' : 'q4f32_1';
    var webllm = await import(WEBLLM);
    var disp = new Set(webllm.prebuiltAppConfig.model_list.map(function (m) { return m.model_id; }));
    // Prima il modello usato anche da Killa AI (già scaricato), poi modelli più leggeri per computer meno potenti
    var lista = ['Qwen2.5-1.5B-Instruct-' + q + '-MLC', 'Llama-3.2-1B-Instruct-' + q + '-MLC', 'Qwen2.5-0.5B-Instruct-' + q + '-MLC']
      .filter(function (id) { return disp.has(id); });
    var ultimoErrore = null;
    for (var i = 0; i < lista.length; i++) {
      try {
        if (i > 0) $('sp-ia-stato').textContent = 'Il primo modello non è partito su questo computer: provo con uno più leggero…';
        var m = await webllm.CreateMLCEngine(lista[i], {
          initProgressCallback: function (p) {
            $('sp-ia-stato').textContent = 'Preparo l\'intelligenza artificiale: ' + Math.round((p.progress || 0) * 100) + ' per cento…';
          }
        });
        // prova veloce: se il modello non è davvero caricato, passa al successivo
        await m.chat.completions.create({ messages: [{ role: 'user', content: 'ok' }], max_tokens: 1 });
        motore = m;
        return motore;
      } catch (e) {
        console.error(e); ultimoErrore = e;
        try { if (m) await m.unload(); } catch (x) {}
        m = null;
      }
    }
    throw new Error((ultimoErrore && /memory|device|lost|OOM/i.test(String(ultimoErrore.message)) ? 'la scheda grafica non ha abbastanza memoria. ' : '') +
      'Su questo dispositivo l\'intelligenza artificiale non riesce a partire. Le spiegazioni qui sopra restano valide.');
  }
  function contestoPerIA() {
    if (stato.busta) {
      var a = stato.busta, r = a.riepilogo, righe = [];
      righe.push('Tipo: busta paga' + (a.periodo ? ' di ' + a.periodo : ''));
      if (r.lordo != null) righe.push('Totale lordo: ' + S.euro(r.lordo));
      if (r.trattenute != null) righe.push('Totale trattenute: ' + S.euro(r.trattenute));
      if (r.netto != null) righe.push('Netto: ' + S.euro(r.netto));
      righe.push('Voci (codice, descrizione, sezione, importo):');
      a.voci.slice(0, 70).forEach(function (v) {
        righe.push('- ' + (v.codice || '') + ' ' + v.descrizione + ' [' + v.sezione + '] ' + (v.importo != null ? S.euro(v.importo) : (v.valoreInfo != null ? 'valore ' + v.valoreInfo : '')) + (v.nome ? ' — significato: ' + v.nome : ''));
      });
      return righe.join('\n');
    }
    var l = stato.lettera, t = stato.testo.replace(/[ \t]{2,}/g, ' ').slice(0, 3500);
    return 'Tipo riconosciuto: ' + stato.tipo.nome + '\nImporti trovati: ' + l.importi.slice(0, 6).map(function (x) { return S.euro(x.valore); }).join('; ') +
      '\nScadenze trovate: ' + l.scadenze.slice(0, 5).map(function (x) { return x.data; }).join('; ') + '\n\nTesto del documento:\n' + t;
  }
  function anonimizza(t) {
    return String(t)
      .replace(/\bIT\s?\d{2}\s?[A-Z](?:\s?[0-9A-Z]){22}\b/g, '[conto nascosto]')
      .replace(/\b[A-Z]{6}\s?\d{2}[A-Z]\d{2}\s?[A-Z]\d{3}[A-Z]\b/gi, '[codice fiscale nascosto]')
      .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email nascosta]')
      .replace(/(\+39\s?)?\b3\d{2}[\s.-]?\d{3}[\s.-]?\d{3,4}\b/g, '[telefono nascosto]')
      .replace(/\b0\d{1,3}[\s.-]?\d{5,8}\b/g, '[telefono nascosto]')
      .replace(/\b[A-Z]{2}\s?\d{3}\s?[A-Z]{2}\b/g, '[targa nascosta]')
      .replace(/((?:dipendente|nome|cognome|intestatario|intestato a|destinatario|cliente|titolare|nominativo)\s*:\s*)([^\n,;\d]{2,60})/gi, '$1[nome nascosto]')
      .replace(/((?:[Ss]ig\.r?a?|[Ss]ignor[ae]?|[Ss]pett\.?le|[Gg]entile|[Ee]gregio|[Gg]ent\.m[oa]|SIG\.R?A?|GENTILE|SPETT\.?LE)\s+)([A-ZÀ-Ü][^\n,;\d]{1,50})/g, '$1[nome nascosto]')
      .replace(/\b(via|viale|piazza|corso|vicolo|strada|largo)\s+[^\n,]{2,40}(,?\s*\d+\w?)?/gi, '[indirizzo nascosto]');
  }
  async function spiegaOnline() {
    var lingua = $('sp-lingua').value, out = $('sp-ia-out');
    $('sp-consenso').hidden = true;
    $('sp-ia-stato').textContent = 'Chiedo la spiegazione online…';
    var url = (window.KILLA_SUPABASE_URL || 'https://srkepkkkwrmutzcecrdw.supabase.co') + '/functions/v1/spiegamelo';
    var r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'apikey': window.KILLA_SUPABASE_KEY || '' },
      body: JSON.stringify({ testo: anonimizza(contestoPerIA()), lingua: lingua, tipo: stato.tipo ? stato.tipo.nome : 'documento' })
    });
    var j = {}; try { j = await r.json(); } catch (e) {}
    if (!r.ok || !j.testo) throw new Error(j.errore || 'il servizio non ha risposto');
    out.textContent = j.testo;
    $('sp-ia-stato').textContent = 'Spiegazione pronta, qui sotto.';
    out.setAttribute('tabindex', '-1'); out.focus();
  }
  var localeImpossibile = false;
  async function spiegaConIA() {
    if (localeImpossibile) { $('sp-consenso').hidden = false; $('sp-ia-stato').textContent = 'L\'intelligenza artificiale locale non funziona su questo dispositivo.'; $('sp-online-si').focus(); return; }
    if (inCorso) return;
    inCorso = true;
    var lingua = $('sp-lingua').value, out = $('sp-ia-out');
    out.textContent = '';
    try {
      var m = await preparaMotore();
      $('sp-ia-stato').textContent = 'Sto scrivendo la spiegazione…';
      var sistema = 'Sei Spiegamelo, un assistente che spiega documenti italiani (buste paga, bollette, multe, lettere) a persone comuni. ' +
        'Rispondi SOLO in ' + lingua + ', con frasi brevi e parole semplici, senza tabelle. ' +
        'Usa solo i dati forniti: non inventare importi, date o nomi. Se un dato manca, dillo. ' +
        'Struttura: 1) cos\'è il documento, 2) le cose più importanti con gli importi, 3) cosa deve fare la persona e entro quando. ' +
        'Non dare consigli legali definitivi: per i dubbi suggerisci un CAF, un patronato o lo sportello del Comune.';
      var stream = await m.chat.completions.create({
        messages: [{ role: 'system', content: sistema }, { role: 'user', content: 'Spiegami questo documento.\n\n' + contestoPerIA() }],
        stream: true, temperature: 0.3, max_tokens: 900
      });
      for await (var pezzo of stream) {
        var d = pezzo.choices && pezzo.choices[0] && pezzo.choices[0].delta && pezzo.choices[0].delta.content;
        if (d) out.textContent += d;
      }
      $('sp-ia-stato').textContent = 'Spiegazione pronta, qui sotto.';
      out.setAttribute('tabindex', '-1'); out.focus();
    } catch (e) {
      console.error(e);
      motore = null; localeImpossibile = true;
      $('sp-ia-stato').textContent = 'L\'intelligenza artificiale locale non funziona su questo dispositivo.';
      $('sp-consenso').hidden = false; $('sp-online-si').focus();
    } finally { inCorso = false; }
  }

  // ---------- Domande all'IA (una voce o una domanda libera) ----------
  var onlineOk = false;
  function contestoVoce(v) {
    var r = stato.busta ? stato.busta.riepilogo : {}, f = S.fraseVoce(v);
    return (v.spiega ? 'SIGNIFICATO CORRETTO DELLA VOCE (basati su questo, non contraddirlo e non inventare altri significati): ' + v.nome + '. ' + v.spiega + '\n' : 'Questa voce non è nel nostro dizionario: se non conosci con sicurezza il suo significato, dillo chiaramente.\n') +
      'Come la leggiamo noi: ' + f.importoFrase + '\n' +
      'Voce: ' + (v.codice ? v.codice + ' ' : '') + v.descrizione + '\nSezione: ' + v.sezione +
      '\nImporto: ' + (v.importo != null ? S.euro(v.importo) : (v.valoreInfo != null ? String(v.valoreInfo) : 'non indicato')) +
      (v.base ? '\nBase: ' + S.euro(v.base) : '') + (v.perc ? '\nPercentuale: ' + v.perc : '') + (v.quantita ? '\nQuantità: ' + v.quantita : '') +
      (r.netto != null ? '\nNetto del mese: ' + S.euro(r.netto) : '') + (r.lordo != null ? '\nLordo del mese: ' + S.euro(r.lordo) : '');
  }
  async function chiediLocale(domanda, contesto, out) {
    var lingua = $('sp-lingua').value;
    var stream = await motore.chat.completions.create({
      messages: [
        { role: 'system', content: 'Sei Spiegamelo. Rispondi SOLO in ' + lingua + ', in massimo 120 parole, con parole semplicissime, a una persona che non conosce buste paga, tasse e bollette. Spiega cosa vuol dire, perché c\'è, se sono soldi in più o in meno, con un piccolo esempio se aiuta. Non inventare importi. Se non sei sicuro, suggerisci un CAF o un patronato.' },
        { role: 'user', content: 'Dati del documento:\n' + contesto + '\n\nDomanda: ' + domanda }
      ], stream: true, temperature: 0.3, max_tokens: 400
    });
    out.textContent = '';
    for await (var pezzo of stream) { var d = pezzo.choices && pezzo.choices[0] && pezzo.choices[0].delta && pezzo.choices[0].delta.content; if (d) out.textContent += d; }
  }
  async function chiediOnline(domanda, contesto, out) {
    var url = (window.KILLA_SUPABASE_URL || 'https://srkepkkkwrmutzcecrdw.supabase.co') + '/functions/v1/spiegamelo';
    var r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'apikey': window.KILLA_SUPABASE_KEY || '' },
      body: JSON.stringify({ testo: anonimizza(contesto), domanda: anonimizza(domanda), lingua: $('sp-lingua').value, tipo: stato.tipo ? stato.tipo.nome : 'documento' }) });
    var j = {}; try { j = await r.json(); } catch (e) {}
    if (!r.ok || !j.testo) throw new Error(j.errore || 'il servizio non ha risposto');
    out.textContent = j.testo;
  }
  async function chiedi(domanda, contesto, out) {
    if (motore) { out.textContent = 'Ci penso…'; try { await chiediLocale(domanda, contesto, out); return; } catch (e) { console.error(e); motore = null; localeImpossibile = true; } }
    if (onlineOk) { out.textContent = 'Ci penso…'; try { await chiediOnline(domanda, contesto, out); } catch (e) { out.textContent = 'Non sono riuscito a rispondere: ' + e.message; } return; }
    // chiedo il permesso una sola volta
    out.innerHTML = '<p>Per rispondere uso l\'intelligenza artificiale online. Mando solo la domanda e i dati di questa voce, <strong>senza i tuoi dati personali</strong>, e non salviamo niente.</p>' +
      '<div class="sp-riga"><button type="button" class="sp-btn sp-ok-online">Va bene, chiedi online</button>' +
      (navigator.gpu && !localeImpossibile ? '<button type="button" class="sp-btn sec sp-ok-locale">Usa l\'IA sul mio dispositivo (scarica circa 1 GB)</button>' : '') + '</div>';
    var b = out.querySelector('.sp-ok-online'); b.focus();
    b.addEventListener('click', function () { onlineOk = true; chiedi(domanda, contesto, out); });
    var bl = out.querySelector('.sp-ok-locale');
    if (bl) bl.addEventListener('click', async function () {
      out.textContent = 'Preparo l\'intelligenza artificiale sul dispositivo…';
      try { await preparaMotore(); chiedi(domanda, contesto, out); }
      catch (e) { localeImpossibile = true; chiedi(domanda, contesto, out); }
    });
  }
  $('sp-risultato').addEventListener('click', function (e) {
    var b = e.target.closest('.sp-chiedi');
    if (b && stato.busta) {
      var v = stato.busta.voci[+b.getAttribute('data-voce')];
      chiedi('Cosa vuol dire la voce "' + v.descrizione + '" nella mia busta paga? Spiegamelo in modo semplice.', contestoVoce(v), $('sp-r-' + b.getAttribute('data-voce')));
      return;
    }
    if (e.target.id === 'sp-domanda-vai') {
      var q = $('sp-domanda').value.trim();
      if (q.length < 3) { $('sp-r-domanda').textContent = 'Scrivi prima la tua domanda.'; $('sp-domanda').focus(); return; }
      chiedi(q, contestoPerIA(), $('sp-r-domanda'));
    }
  });

  // ---------- Lettura ad alta voce ----------
  function leggi() {
    if (!('speechSynthesis' in window)) { annuncia('Il browser non supporta la lettura ad alta voce.'); return; }
    speechSynthesis.cancel();
    var testo = $('sp-risultato').innerText.replace(/Mostra il testo letto dal documento[\s\S]*$/, '');
    if ($('sp-ia-out').textContent) testo += '\n' + $('sp-ia-out').textContent;
    var pezzi = testo.match(/[^.\n]+[.\n]?/g) || [];
    var voce = speechSynthesis.getVoices().filter(function (v) { return /^it/i.test(v.lang); })[0];
    pezzi.forEach(function (p) { if (!p.trim()) return; var u = new SpeechSynthesisUtterance(p.trim()); u.lang = 'it-IT'; if (voce) u.voice = voce; speechSynthesis.speak(u); });
  }

  // ---------- Esempio inventato ----------
  var ESEMPIO = [
    'CEDOLINO PAGA - ESEMPIO INVENTATO                         NOVEMBRE 2026',
    'Azienda: Pasticceria Dolce Arena srl (esempio)       Dipendente: ROSSI MARIO (esempio)',
    '',
    'Cod.  Descrizione                                   Base        Quantità        Competenze     Trattenute',
    '0010  Paga base                                      1.650,00000   26,00          1.650,00',
    '0020  Contingenza                                      524,00000   26,00            524,00',
    '0030  Scatti di anzianità                               20,66000   26,00             20,66',
    '0150  Straordinario 25%                                 15,32000    6,00             91,92',
    '0300  Buoni pasto                                        8,00000   20,00            160,00',
    '       ---------- Contributi previdenziali ----------',
    '1000  Contributi INPS IVS                             2.286,58000    9,19                            210,14',
    '1010  Contributo CIGS                                 2.286,58000    0,30                              6,86',
    '       ---------- I.R.PE.F. ----------',
    '2000  Imponibile fiscale                              2.069,58000',
    '2010  IRPEF lorda                                                                                    510,01',
    '2020  Detrazioni lavoro dipendente                                                    -138,40',
    '2030  IRPEF netta                                                                                    371,61',
    '2100  Addizionale regionale                                                                           22,80',
    '2110  Addizionale comunale                                                                             9,10',
    '2120  Acconto addizionale comunale                                                                     3,15',
    '3000  Quota sindacale                                                                                 12,00',
    '4000  TFR maturato nel mese                           2.286,58000                    169,38',
    '                                                    Totale competenze   Totale trattenute    Netto in busta',
    '                                                        2.446,58             635,66              1.810,92',
    'IBAN accredito: IT60 X054 2811 1010 0000 0123 456 (esempio)'
  ].join('\n');

  // ---------- Eventi ----------
  $('sp-file').addEventListener('change', function (e) { daFile(e.target.files[0]); });
  $('sp-vai-testo').addEventListener('click', function () {
    var t = $('sp-testo').value;
    if (t.replace(/\s/g, '').length < 20) { annuncia('Incolla prima il testo del documento.'); $('sp-testo').focus(); return; }
    analizza(S.righeDaTesto(t), t);
  });
  $('sp-esempio').addEventListener('click', function () { $('sp-testo').value = ESEMPIO; analizza(S.righeDaTesto(ESEMPIO), ESEMPIO); });
  $('sp-ia-vai').addEventListener('click', spiegaConIA);
  $('sp-online-si').addEventListener('click', async function () {
    if (inCorso) return; inCorso = true; onlineOk = true;
    try { await spiegaOnline(); } catch (e) { $('sp-ia-stato').textContent = 'Spiegazione online non riuscita: ' + e.message; }
    finally { inCorso = false; }
  });
  $('sp-leggi').addEventListener('click', leggi);
  $('sp-ferma').addEventListener('click', function () { if ('speechSynthesis' in window) speechSynthesis.cancel(); });
  $('sp-nuovo').addEventListener('click', function () {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    nascondiRisultati(); $('sp-file').value = ''; $('sp-testo').value = ''; annuncia(''); $('sp-titolo').focus();
  });
})();
