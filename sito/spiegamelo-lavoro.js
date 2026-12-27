/* Spiegamelo Lavoro – controllo degli annunci, ricerca di lavoro e annunci delle aziende (Killa Records). */
(function () {
  'use strict';
  var X = window.SpiegameloExtra, Lg = window.SpiegameloLingue;
  var URL_FN = (window.KILLA_SUPABASE_URL || 'https://srkepkkkwrmutzcecrdw.supabase.co') + '/functions/v1/spiegamelo';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function euro(n) { return (Math.round(n * 100) / 100).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' euro'; }
  function numIt(t) { var s = String(t).replace(/\s/g, ''); if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) || /,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); return parseFloat(s); }
  function annuncia(t) { var a = $('lv-stato'); if (a) { a.textContent = ''; setTimeout(function () { a.textContent = tr(t); }, 50); } }
  var SB = null; try { if (window.supabase && window.KILLA_SUPABASE_KEY) SB = window.supabase.createClient(window.KILLA_SUPABASE_URL, window.KILLA_SUPABASE_KEY); } catch (e) {}
  async function sessione() { try { return SB ? (await SB.auth.getSession()).data.session : null; } catch (e) { return null; } }
  async function chiama(corpo) {
    var s = await sessione(), hd = { 'Content-Type': 'application/json' };
    if (s) hd.Authorization = 'Bearer ' + s.access_token;
    var r = await fetch(URL_FN, { method: 'POST', headers: hd, body: JSON.stringify(corpo) });
    var d = {}; try { d = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error(d.errore || ('errore ' + r.status));
    return d;
  }

  // ---------- Riconoscere il settore ----------
  var SETTORI = [
    [/camerier[aie](\/[aei])?\s+ai\s+piani|portiere\s+di\s+notte|governante/i, 'alberghi'],
    [/camerier|barist|barman|bartender|barkeeper|caffetteria|banco\s+bar|cuoc|chef|pizzaiol|lavapiatti|lavaggio\s+stoviglie|ristorant|\bbar\b|pub\b|sala\b/i, 'pubblici'],
    [/hotel|albergo|resort|receptionist/i, 'alberghi'],
    [/pulizi|addett[oa]\s+alle\s+pulizie|sanificazion|multiservizi/i, 'pulizie'],
    [/magazzin|mulettist|carrellist|autist|corriere|driver|logistic|picking|facchin/i, 'logistica'],
    [/commess|cassier|scaffalist|addett[oa]\s+vendit|negozio|supermercat|banconist/i, 'commercio'],
    [/saldator|tornitor|metalmeccanic|operai[oa]\s+(generico|di\s+produzione|meccanic)|manutentor|elettromeccanic|montator|carpentier[ei]\s+metallic/i, 'metalmeccanici'],
    [/\boss\b|operatore\s+socio|educator|assistenza\s+(anziani|disabili)|\brsa\b|cooperativa\s+sociale/i, 'coopsociali'],
    [/badant|colf|baby\s*sitter|collaborat(rice|ore)\s+domestic/i, 'colfore'],
    [/call\s*center|operat(ore|rice)\s+telefonic|centralinist|telemarketing|customer\s+care|inbound|outbound/i, 'callcenter'],
    [/guardia\s+giurata|vigilanza\s+armata|\bgpg\b/i, 'gpg'],
    [/portierat|steward|controllo\s+accessi|addett[oa]\s+alla\s+sicurezza|reception\s+aziendale/i, 'fiduciari'],
    [/studio\s+(legale|commercialist|notarile|medico|dentistico)|segretari[ao]\s+di\s+studio|praticant/i, 'studi'],
    [/infermier/i, 'sanitaprivata'],
    [/alimentar|panific|caseific|salumific|confezionament[oi]\s+aliment/i, 'alimentari']
  ];
  function indovinaSettore(t) { for (var i = 0; i < SETTORI.length; i++) if (SETTORI[i][0].test(t)) return SETTORI[i][1]; return ''; }
  function contratto(id) { return X.CONTRATTI.filter(function (c) { return c.id === id; })[0]; }

  // ---------- Trovare la paga nell'annuncio ----------
  function trovaPaga(t) {
    var re = /(?:€|\beur(?:o)?\b)\s*(\d[\d.,]{0,8})|(\d[\d.,]{0,8})\s*(?:€|\beur(?:o)?\b)/gi, m, trovate = [];
    while ((m = re.exec(t))) {
      var v = numIt(m[1] || m[2]); if (!(v > 0)) continue;
      var range = t.slice(Math.max(0, m.index - 20), m.index).match(/(\d[\d.,]{0,8})\s*[-–]\s*$/);
      var vMax = null;
      if (range && numIt(range[1]) > 0 && numIt(range[1]) < v) { vMax = v; v = numIt(range[1]); }
      var dopo = t.slice(m.index, m.index + m[0].length + 45).toLowerCase(), prima = t.slice(Math.max(0, m.index - 45), m.index).toLowerCase();
      function per(x, conSettimana) {
        x = x.replace(/\bore\s+settimanali|\d+\s*h\s*settimanali/g, '');
        return /(\ball'ora|\bl'ora|\borari[ao]|\/\s*h\b|\/\s*ora\b|\bper ora\b)/.test(x) ? 'ora'
          : /(\bral\b|\bannu[oi]|\ball'anno|\bl'anno|\/\s*anno)/.test(x) ? 'anno'
          : /(\bal giorno|\bgiornalier|\/\s*giorno|\ba giornata)/.test(x) ? 'giorno'
          : /(\bal mese|\bmensil|\/\s*mese)/.test(x) ? 'mese'
          : conSettimana && /(\ba settimana|\/\s*settimana|\bsettimanal)/.test(x) ? 'settimana' : '';
      }
      var vicino = prima + ' ' + dopo;
      var periodo = per(dopo.slice(m[0].length, m[0].length + 25), true) || per(prima.slice(-20)) || per(prima);
      if (!periodo) periodo = v < 40 ? 'ora' : v < 250 ? 'giorno' : v < 6000 ? 'mese' : 'anno';
      trovate.push({ valore: v, massimo: vMax, periodo: periodo, netto: /\bnett[oi]\b/.test(vicino), testo: m[0] });
    }
    return trovate;
  }
  function trovaOre(t) {
    var m = t.match(/(\d{1,2})\s*(?:ore|h)\s*(?:settimanali|a\s*settimana|\/\s*settimana|alla\s*settimana)/i) || t.match(/part[\s-]*time\s*(?:di\s*)?(\d{1,2})\s*(?:ore|h)/i);
    if (m) return +m[1];
    if (/full[\s-]*time|tempo\s+pieno/i.test(t)) return 40;
    return null;
  }

  // ---------- Analisi dell'annuncio ----------
  function analizza(t, settoreScelto, livelloScelto) {
    var motivi = [], colore = 'verde', info = {};
    function r(m) { motivi.push({ c: 'rosso', t: m }); colore = 'rosso'; }
    function g(m) { motivi.push({ c: 'giallo', t: m }); if (colore === 'verde') colore = 'giallo'; }
    function v(m) { motivi.push({ c: 'verde', t: m }); }
    var tl = t.toLowerCase();
    // Truffe e richieste di soldi
    if (/(quota|costo|contributo)\s+(d['i]\s*)?(iscrizione|adesione|ingresso)|pagare\s+(un|il)\s+(corso|kit)|acquist(are|o)\s+(il\s+)?kit|corso\s+a\s+pagamento|anticip(o|are)\s+(di\s+)?(spese|soldi|euro)|investimento\s+iniziale/i.test(t)) r('Ti chiedono soldi (iscrizione, corso, kit o anticipo): un lavoro vero non si paga. Molto probabilmente è una truffa.');
    if (/(carta\s+d['i]\s*identit[aà]|codice\s+fiscale|iban|documenti|selfie)[^.]{0,60}(subito|prima\s+del\s+colloquio|via\s+whatsapp|via\s+telegram|in\s+chat)/i.test(t)) r('Ti chiedono documenti o dati bancari subito, prima del colloquio o in chat: rischio di furto d\'identità.');
    if (/(guadagn[ia]|fino\s+a)\s*(fino\s+a\s*)?[\d.]{3,6}\s*(€|euro)[^.]{0,40}(settiman|giorno|da\s+casa)|da\s+casa[^.]{0,60}(guadagn|[\d.]{4}\s*(€|euro))|soldi\s+facili|nessuna\s+esperienza[^.]{0,40}[3-9]\.?\d{3}\s*(€|euro)/i.test(t)) r('Promettono guadagni molto alti e facili, spesso "da casa": è il segnale tipico delle truffe.');
    if (/porta(re)?\s+(nuov[ie]|amici|persone)|costruisci\s+(la\s+)?tua\s+(rete|squadra)|network\s+marketing|marketing\s+multilivello|reclut/i.test(t)) g('Sembra un sistema in cui guadagni portando altre persone (vendita piramidale o multilivello): spesso non è un vero lavoro pagato.');
    if (/(solo|unicamente)\s+(su|via|tramite)?\s*(whatsapp|telegram)|contatt\w*\s+(solo\s+)?(su|via)\s+(whatsapp|telegram)/i.test(t)) g('Il contatto è solo su WhatsApp o Telegram, senza nome dell\'azienda o sito: verifica bene chi c\'è dietro.');
    if (/\+(44|1|234|233|92|63|62|7)\s?\d/.test(t) && /whatsapp|telegram/i.test(t)) r('C\'è un numero straniero su WhatsApp o Telegram: è molto comune nelle truffe di lavoro.');
    if (/criptovalut|bitcoin|trading|ricarica\s+(postepay|carta)|buoni\s+regalo|gift\s*card/i.test(t)) r('Si parla di criptovalute, ricariche o buoni regalo: con un lavoro normale non c\'entrano. Attenzione.');
    // Contratto
    var tipo = /indeterminat/i.test(t) ? 'indeterminato' : /determinat|a\s+termine|sostituzione\s+maternit/i.test(t) ? 'determinato' : /apprendist/i.test(t) ? 'apprendistato' : /tirocini|stage\b|stagista/i.test(t) ? 'tirocinio' : /partita\s+iva|p\.?\s?iva|libero\s+professionist|freelance/i.test(t) ? 'partitaiva' : /co\.?co\.?co|collaborazione\s+coordinata|prestazione\s+occasionale|ritenuta\s+d['i]\s*acconto/i.test(t) ? 'autonomo' : /somministrazion|agenzia\s+per\s+il\s+lavoro|interinal/i.test(t) ? 'somministrazione' : '';
    info.tipo = tipo;
    if (/in\s+nero|senza\s+contratto|fuori\s+busta|pagamento\s+in\s+contanti|no\s+contratto|non\s+in\s+regola/i.test(t)) r('L\'annuncio parla di lavoro senza contratto o pagato fuori busta: è lavoro in nero, vietato. Non hai contributi, malattia, ferie né tutele.');
    if (tipo === 'partitaiva' && /orari\w*\s+(fiss|da\s+rispettare)|dalle\s+\d|turni|presso\s+(la\s+)?(nostra\s+)?sede|tempo\s+pieno|full[\s-]*time/i.test(t)) r('Chiedono la partita IVA ma con orari fissi o in sede: è un lavoro da dipendente travestito (falsa partita IVA). Perdi ferie, malattia, TFR e contributi pagati dall\'azienda.');
    else if (tipo === 'partitaiva') g('Chiedono la partita IVA: sei tu a pagare tasse e contributi. Va bene solo se sei davvero libero di organizzarti.');
    if (tipo === 'autonomo') g('È una collaborazione o prestazione occasionale, non un contratto da dipendente: meno tutele. Chiedi per iscritto cosa fai, quanto e quando vieni pagato.');
    if (tipo === 'tirocinio' && /esperienza\s+(di\s+almeno|minima|pregressa|richiesta)|autonomia|full[\s-]*time|turni\s+(serali|notturni|nel\s+weekend)|sostituzione/i.test(t)) g('È uno stage o tirocinio, ma chiedono esperienza, autonomia o turni pieni: rischio che sia un lavoro vero pagato come stage. Il tirocinio serve a imparare e ha un rimborso minimo fissato dalla tua regione.');
    else if (tipo === 'tirocinio') g('È un tirocinio: non è un contratto di lavoro. Ha diritto a un rimborso mensile minimo che dipende dalla regione: controlla che ci sia.');
    if (!tipo) g('L\'annuncio non dice che contratto offre. Chiedilo prima di iniziare e fattelo dare per iscritto.');
    else if (tipo === 'indeterminato' || tipo === 'determinato' || tipo === 'apprendistato' || tipo === 'somministrazione') v('Il tipo di contratto è indicato.\n' + ({ indeterminato: 'tempo indeterminato', determinato: 'tempo determinato', apprendistato: 'apprendistato', somministrazione: 'somministrazione tramite agenzia' }[tipo]));
    if (/prova\s+(gratuita|non\s+retribuit|gratis)|giorn\w*\s+di\s+prova\s+(gratis|non\s+pagat)|periodo\s+di\s+prova\s+gratuit/i.test(t)) r('Parlano di prova gratuita: anche i giorni di prova vanno pagati. Lavorare gratis "per prova" non è legale.');
    // Orari
    var ore = trovaOre(t); info.ore = ore;
    if (ore && ore > 48) r('Le ore indicate superano le 48 a settimana, il massimo permesso dalla legge in media (straordinari compresi).');
    if (/7\s*giorni\s*su\s*7|sette\s+giorni\s+su\s+sette|h\s*24|disponibilit[aà]\s+(totale|h24|24\s*ore)|senza\s+giorno\s+di\s+riposo/i.test(t)) r('Chiedono di lavorare tutti i giorni o disponibilità totale: hai diritto a un giorno di riposo a settimana e a 11 ore di riposo tra un turno e l\'altro.');
    if (/turni\s+(di|da)\s+1[2-6]\s*ore/i.test(t)) g('Turni di 12 ore o più: sono pesanti. Controlla che vengano rispettati i riposi e pagati gli straordinari.');
    // Discriminazioni vietate
    if (/solo\s+(cittadini\s+)?italian|no\s+stranier|nazionalit[aà]\s+italiana|solo\s+comunitar/i.test(t)) r('Chiedono una certa nazionalità: è una discriminazione vietata dalla legge (salvo pochi lavori pubblici).');
    if (/(et[aà]\s+(massima|compresa\s+tra|tra\s+i)|max\.?\s*\d{2}\s*anni|non\s+oltre\s+i\s+\d{2}\s*anni|under\s*\d{2}|dai\s+\d{2}\s+ai\s+\d{2}\s+anni)/i.test(t)) { if (tipo === 'apprendistato') g('C\'è un limite di età: per l\'apprendistato la legge lo permette (di solito fino a 29 anni). Per gli altri contratti sarebbe vietato.'); else r('C\'è un limite di età: negli annunci è una discriminazione vietata (si può fare solo per l\'apprendistato e pochi altri casi).'); }
    if (/(solo|cerchiamo|cercasi)\s+(donne|uomini|ragazze|ragazzi|signore|signori)\b|\bsesso\s+(maschile|femminile)\b/i.test(t)) g('L\'annuncio cerca solo uomini o solo donne: è vietato, salvo casi particolari (per esempio alcuni lavori di spettacolo o di moda).');
    if (/bella\s+presenza|fisico\s+(asciutto|atletico|curato)|aspetto\s+(gradevole|curato)|altezza\s+minima|taglia\s+\d/i.test(t)) g('Chiedono "bella presenza" o caratteristiche fisiche: se non servono davvero per il lavoro, sono requisiti discriminatori.');
    if (/no\s+mamme|senza\s+figli|nubile|celibe|non\s+sposat|in\s+gravidanza|libera\s+da\s+impegni\s+familiari/i.test(t)) r('Fanno domande o mettono condizioni su figli, matrimonio o gravidanza: è vietato dalla legge.');
    if (/religion|orientamento\s+sessuale|iscritt\w*\s+(al\s+)?sindacat|opinioni\s+politiche/i.test(t)) r('Parlano di religione, orientamento sessuale, sindacato o politica come requisito: è vietato.');
    // Trasparenza
    if (/importante\s+(azienda|societ[aà])|nota\s+azienda|azienda\s+leader|per\s+(conto\s+di\s+)?(un[ao]?\s+)?(nostr[oa]\s+)?client[ei]/i.test(t) && !/s\.?r\.?l|s\.?p\.?a|s\.?n\.?c|s\.?a\.?s|agenzia\s+per\s+il\s+lavoro/i.test(t)) g('Non si capisce il nome dell\'azienda. Al colloquio chiedi sempre chi è il datore di lavoro.');
    // Paga
    var paghe = trovaPaga(t); info.paghe = paghe;
    var sett = settoreScelto || indovinaSettore(t); info.settore = sett;
    var c = sett ? contratto(sett) : null; info.contratto = c;
    if (!paghe.length) g('La paga non è scritta. Chiedila prima del colloquio: hai diritto a sapere quanto prendi e con quale contratto.');
    else if (c) {
      var liv = livelloScelto != null && livelloScelto !== '' ? c.livelli[+livelloScelto] : c.livelli.slice().sort(function (a, b) { return a[1] - b[1]; })[0];
      var p = paghe[0], oreSett = ore || 40, mensileLordo = null, oraria = null;
      var partSenzaOre = !ore && /part[\s-]*time|tempo\s+parziale/i.test(t);
      var fatt = p.netto ? 1.3 : 1;
      if (c.unita === 'ora') { oraria = p.periodo === 'ora' ? p.valore * fatt : null; }
      else if (p.periodo === 'mese') mensileLordo = p.valore * fatt;
      else if (p.periodo === 'anno') mensileLordo = p.valore / (c.mensilita || 13);
      else if (p.periodo === 'ora') mensileLordo = p.valore * fatt * oreSett * 52 / 12;
      else if (p.periodo === 'giorno') mensileLordo = p.valore * fatt * 26 * oreSett / 40;
      else if (p.periodo === 'settimana') mensileLordo = p.valore * fatt * 52 / 12;
      var minimo = c.unita === 'ora' ? liv[1] : liv[1] * Math.min(oreSett, 40) / 40;
      info.confronto = { contratto: c.nome, livello: liv[0], minimo: minimo, unita: c.unita, valore: c.unita === 'ora' ? oraria : mensileLordo, netto: p.netto, periodo: p.periodo };
      var val = c.unita === 'ora' ? oraria : mensileLordo;
      var unitaTxt = c.unita === 'ora' ? 'euro all\'ora' : 'euro lordi al mese';
      var righe = val == null ? '' : '\nPaga dell\'annuncio: circa ' + euro(val).replace(' euro', '') + ' ' + unitaTxt + '. Minimo: ' + euro(minimo).replace(' euro', '') + ' ' + unitaTxt + '.' +
        '\nContratto usato per il confronto: ' + c.nome + ' – livello: ' + liv[0] + (ore && ore < 40 ? ' – ' + ore + ' ore a settimana' : '') + '.';
      var valMax = (val != null && p.massimo) ? val * p.massimo / p.valore : null;
      if (valMax != null && val + 1 < minimo && valMax + 1 >= minimo) g('La paga va da un minimo a un massimo: la cifra più bassa è sotto il minimo del contratto, quella più alta no. Chiedi quale ti spetta e per quante ore.' + righe);
      else if (!ore && c.unita !== 'ora' && val != null && val + 1 < minimo && p.periodo !== 'ora') g('La paga è sotto il minimo di un tempo pieno, ma l\'annuncio non dice quante ore sono: forse è un part-time. Chiedi le ore a settimana: con quella paga, il minimo si rispetta solo fino a circa ' + Math.floor(40 * val / (minimo * 40 / Math.min(oreSett, 40)) ) + ' ore.' + righe);
      else if (partSenzaOre && val != null && val + 1 < minimo) g('È un part-time ma non dice quante ore: non posso confrontare bene la paga con il minimo. Chiedi le ore a settimana e la paga lorda.');
      else if (val == null) g('Non riesco a confrontare la paga con il minimo: è scritta in un modo diverso da quello del contratto.');
      else if (val + 1 < minimo) r('La paga sembra sotto il minimo del contratto.' + righe + (p.netto ? '\nLa paga era scritta netta: l\'ho trasformata in lorda in modo approssimativo.' : ''));
      else v('La paga sembra rispettare il minimo del contratto.' + righe + (p.netto ? '\nLa paga era scritta netta: l\'ho trasformata in lorda in modo approssimativo.' : '') + (livelloScelto === '' || livelloScelto == null ? '\nHo usato il livello più basso: se il lavoro è di un livello più alto, il minimo è più alto.' : ''));
    } else g('Non ho capito il settore, quindi non posso confrontare la paga con il minimo. Scegli il settore qui sopra e riprova.');
    if (!motivi.some(function (m) { return m.c !== 'verde'; }) && motivi.length) v('Non ho trovato segnali di rischio nel testo dell\'annuncio.');
    return { colore: colore, motivi: motivi, info: info };
  }
  var NOMI_COLORE = { verde: 'VERDE: sembra in regola', giallo: 'GIALLO: ci sono cose da chiarire', rosso: 'ROSSO: attenzione' };
  var DOMANDE = ['Che contratto mi fate e di che livello?', 'Quanto è la paga lorda al mese e quante ore a settimana?', 'Quando mi pagate e come (bonifico, busta paga)?', 'Quali sono gli orari, i turni e i giorni di riposo?', 'Il periodo di prova è pagato e quanto dura?'];
  function semaforoHtml(a, conDomande) {
    var simbolo = { verde: '●', giallo: '▲', rosso: '■' };
    var h = '<p class="lv-sem lv-' + a.colore + '"><span aria-hidden="true">' + simbolo[a.colore] + '</span> <strong>' + esc(NOMI_COLORE[a.colore]) + '</strong></p><ul class="lv-motivi">';
    a.motivi.forEach(function (m) { h += '<li class="lv-' + m.c + '"><span class="sr-only">' + ({ verde: 'Bene: ', giallo: 'Da chiarire: ', rosso: 'Attenzione: ' }[m.c]) + '</span>' + m.t.split('\n').map(function (x, k) { return (k ? '<br>' : '') + '<span>' + esc(x) + '</span>'; }).join('') + '</li>'; });
    h += '</ul>';
    if (conDomande) h += '<h3>Domande da fare al colloquio</h3><ul>' + DOMANDE.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul>';
    return h;
  }

  // ---------- 1. Controlla un annuncio ----------
  function prepControllo() {
    var sel = $('lv-settore');
    sel.innerHTML = '<option value="">Riconoscilo da solo</option>' + X.CONTRATTI.map(function (c) { return '<option value="' + c.id + '">' + esc(c.nome) + '</option>'; }).join('');
    sel.addEventListener('change', function () {
      var c = contratto(sel.value), l = $('lv-livello');
      l.innerHTML = '<option value="">Il più basso (se non lo sai)</option>' + (c ? c.livelli.map(function (x, k) { return '<option value="' + k + '">' + esc(x[0]) + '</option>'; }).join('') : '');
    });
    $('lv-controlla').addEventListener('click', function () {
      var t = $('lv-annuncio').value;
      if (t.replace(/\s/g, '').length < 30) { annuncia('Incolla prima il testo dell\'annuncio.'); $('lv-annuncio').focus(); return; }
      var a = analizza(t, sel.value, $('lv-livello').value);
      var out = $('lv-risultato');
      out.innerHTML = '<h2 id="lv-h-ris" tabindex="-1">Risultato del controllo</h2>' + semaforoHtml(a, true) +
        '<p class="sp-muto">È un controllo automatico del testo: non può sapere tutto. Se hai dubbi, chiedi gratis a un sindacato o a un patronato. Puoi anche far analizzare l\'annuncio dall\'intelligenza artificiale.</p>' +
        '<button type="button" class="sp-btn sec" id="lv-ia">Analisi più approfondita con l\'IA</button><div id="lv-ia-out" class="sp-risposta" aria-live="polite" dir="auto"></div>';
      out.hidden = false; $('lv-h-ris').focus();
      annuncia(NOMI_COLORE[a.colore]);
    });
    $('lv-risultato').addEventListener('click', async function (e) {
      if (e.target.id !== 'lv-ia' && e.target.id !== 'lv-ia-si') return;
      var out = $('lv-ia-out');
      if (e.target.id === 'lv-ia' && !iaOk) {
        out.innerHTML = '<p>' + esc(tr('Per l\'analisi con l\'IA mando il testo dell\'annuncio (non i tuoi dati) alla nostra funzione, che lo passa a un servizio di intelligenza artificiale (Groq o Google Gemini). Gli annunci di solito non contengono dati personali: se il tuo li contiene, toglili prima.')) + '</p><button type="button" class="sp-btn" id="lv-ia-si">' + esc(tr('Va bene, analizza')) + '</button>';
        $('lv-ia-si').focus(); return;
      }
      iaOk = true; out.textContent = tr('Analizzo l\'annuncio…');
      try { var d = await chiama({ compito: 'annuncio', testo: $('lv-annuncio').value.slice(0, 8000), lingua: LINGUA_IA[linguaPagina] || 'italiano' }); out.textContent = d.testo; }
      catch (x) { out.textContent = tr('Non sono riuscito ad analizzare l\'annuncio: ') + x.message; }
    });
  }
  var iaOk = false;

  // ---------- 2. Cerca lavoro ----------
  var ultimi = [], mostrati = [], paginaCorrente = 1, bollini = {};
  function prepCerca() {
    $('lv-cerca-form').addEventListener('submit', function (e) { e.preventDefault(); paginaCorrente = 1; cerca(); });
    $('lv-solo-verdi').addEventListener('change', mostraRisultati);
    $('lv-annunci').addEventListener('click', function (e) {
      if (e.target.id === 'lv-altri') { paginaCorrente++; cerca(true); }
      var bi = e.target.closest('[data-intero]');
      if (bi) {
        var an = mostrati[+bi.getAttribute('data-intero')];
        if (an) {
          var ta = $('lv-annuncio');
          ta.value = [an.titolo, an.azienda, an.luogo, an.paga_testo, an.descrizione].filter(Boolean).join('\n') + '\n\n';
          var st = indovinaSettore(an.titolo || ''); if (st) { $('lv-settore').value = st; $('lv-settore').dispatchEvent(new Event('change')); }
          if (an.url) window.open(an.url, '_blank', 'noopener');
          ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
          annuncia('Ho aperto l\'annuncio originale in una nuova scheda e messo quello che so nel controllo qui sopra. Copia il testo completo dall\'originale, incollalo in fondo al riquadro "Testo dell\'annuncio" e premi "Controlla l\'annuncio".');
        }
        return;
      }
      var bt = e.target.closest('[data-trovato]');
      if (bt) { trovato(bt); return; }
      var bs = e.target.closest('[data-scrivi]');
      if (bs) { scriviAzienda(bs); return; }
      var b = e.target.closest('[data-dett]'); if (b) { var d = $('lv-d-' + b.getAttribute('data-dett')); d.hidden = !d.hidden; b.setAttribute('aria-expanded', String(!d.hidden)); }
    });
  }
  async function trovato(bt) {
    var id = bt.getAttribute('data-trovato'), out = $('lv-tr-' + id.replace(/[^a-z0-9]/gi, ''));
    var s = await sessione();
    if (!s) { out.innerHTML = esc(tr('Per aggiungere questo lavoro al tuo profilo, prima entra o crea il profilo:')) + ' <a href="/spiegamelo-profilo">' + esc(tr('Il mio profilo')) + '</a>'; return; }
    out.textContent = tr('Invio la richiesta…');
    try { var d = await chiama({ compito: 'esp_richiedi', annuncio: id }); out.textContent = tr(d.messaggio); bt.disabled = true; }
    catch (x) { out.textContent = tr(x.message); }
  }
  async function scriviAzienda(bt) {
    var out = $('lv-tr-' + bt.getAttribute('data-key'));
    var s = await sessione();
    if (!s) { out.innerHTML = esc(tr('Per scrivere all\'azienda accedi o crea il tuo profilo:')) + ' <a href="/spiegamelo-profilo">' + esc(tr('Il mio profilo')) + '</a>'; return; }
    out.textContent = tr('Invio…');
    var r = await SB.rpc('sl_chat_apri_persona', { p_azienda: +bt.getAttribute('data-scrivi'), p_annuncio: +bt.getAttribute('data-ann') || null });
    if (r.error) { out.textContent = r.error.message ? tr(r.error.message) : tr('Errore, riprova.'); return; }
    location.href = '/spiegamelo-profilo?chat=' + r.data;
  }
  function prepAvvisi() {
    var f = $('lv-avviso-form'); if (!f) return;
    f.addEventListener('submit', async function (e) {
      e.preventDefault(); var out = $('lv-av-out');
      if (!$('lv-av-ok').checked) { out.textContent = tr('Serve il consenso per mandarti le email.'); return; }
      out.textContent = tr('Invio…');
      try { var d = await chiama({ compito: 'avviso_iscrivi', email: $('lv-av-email').value, cosa: $('lv-av-cosa').value, dove: $('lv-av-dove').value, lingua: linguaPagina, accetto: true }); out.textContent = tr(d.messaggio); f.reset(); }
      catch (x) { out.textContent = tr(x.message); }
    });
  }
  async function cerca(aggiungi) {
    var out = $('lv-annunci');
    if (!aggiungi) out.innerHTML = '<p>' + esc(tr('Cerco gli annunci…')) + '</p>';
    try {
      var d = await chiama({ compito: 'lavoro_cerca', cosa: $('lv-cosa').value, dove: $('lv-dove').value, pagina: paginaCorrente });
      var nuovi = (d.risultati || []).map(function (a) {
        var testo = [a.titolo, a.descrizione, a.paga_testo, a.contratto ? 'contratto a tempo ' + a.contratto : '', a.orario].filter(Boolean).join('. ');
        if (a.paga_min && a.periodo === 'anno') testo += '. RAL ' + Math.round(a.paga_min) + ' euro all\'anno';
        if (a.fonte === 'spiegamelo') testo += '. ' + Math.round(a.paga_min) + ' euro lordi al mese. Contratto a tempo ' + a.contratto;
        a.analisi = analizza((a.azienda ? a.azienda + '. ' : '') + testo, indovinaSettore(a.titolo || ''), '');
        if (a.fonte === 'spiegamelo') { a.analisi.colore = 'verde'; a.analisi.motivi.unshift({ c: 'verde', t: 'Annuncio controllato da Spiegamelo: paga sopra il minimo del contratto e contratto regolare.' }); a.analisi.motivi = a.analisi.motivi.filter(function (m) { return m.c === 'verde'; }); }
        return a;
      });
      ultimi = aggiungi ? ultimi.concat(nuovi) : nuovi;
      var ids = nuovi.filter(function (a) { return a.azienda_id && !(a.azienda_id in bollini); }).map(function (a) { return a.azienda_id; });
      if (ids.length && SB) { try { var rb = await SB.rpc('sl_bollini', { p_ids: ids }); (rb.data || []).forEach(function (x) { bollini[x.azienda_id] = x.bollino; }); } catch (e) {} }
      mostraRisultati(d);
      if (d.adzuna === 'assente') $('lv-fonte').textContent = tr('Per ora vedi solo gli annunci pubblicati dalle aziende su Spiegamelo: gli annunci da altri siti arriveranno presto.');
      else $('lv-fonte').innerHTML = esc(tr('Annunci dalle aziende su Spiegamelo e da')) + ' <a href="https://it.jooble.org" target="_blank" rel="noopener">Jooble<span class="sr-only"> ' + esc(tr('(si apre in una nuova scheda)')) + '</span></a>.';
    } catch (x) { out.innerHTML = '<p>' + esc(tr('Non sono riuscito a cercare gli annunci: ') + x.message) + '</p>'; }
  }
  function mostraRisultati() {
    var out = $('lv-annunci'), solo = $('lv-solo-verdi').checked;
    var lista = ultimi.filter(function (a) { return !solo || a.analisi.colore === 'verde'; });
    mostrati = lista;
    if (!ultimi.length) { out.innerHTML = '<p>' + esc(tr('Nessun annuncio trovato. Prova con parole diverse o un\'altra città.')) + '</p>'; return; }
    var h = '<p id="lv-n-ris" tabindex="-1">' + esc(tr('Annunci trovati:')) + ' ' + lista.length + (solo ? ' ' + esc(tr('(solo verdi)')) : '') + '</p><ul class="lv-lista">';
    lista.forEach(function (a, i) {
      var key = a.id.replace(/[^a-z0-9]/gi, '');
      var paga = a.paga_testo ? a.paga_testo : a.paga_min ? (a.periodo === 'anno' || a.periodo === 'stimato' ? euro(a.paga_min) + (a.paga_max && a.paga_max !== a.paga_min ? ' – ' + euro(a.paga_max) : '') + ' ' + tr('all\'anno') + (a.periodo === 'stimato' ? ' ' + tr('(stima del sito, non scritta dall\'azienda)') : '') : euro(a.paga_min) + ' ' + tr('lordi al mese')) : tr('paga non indicata');
      h += '<li class="sp-card lv-ann"><h3 translate="no">' + esc(a.titolo) + '</h3>' +
        '<p><span translate="no">' + esc(a.azienda || '') + (a.luogo ? ' – ' + esc(a.luogo) : '') + '</span>' + (a.fonte === 'spiegamelo' ? ' <strong class="lv-verde">' + esc(tr('Annuncio controllato da Spiegamelo')) + '</strong>' : '') + (a.azienda_id && bollini[a.azienda_id] ? ' <strong class="lv-bollino">★ ' + esc(tr('Azienda corretta')) + '</strong>' : '') + '</p>' +
        '<p>' + esc(paga) + (a.contratto ? ' · ' + esc(tr(a.contratto === 'indeterminato' ? 'tempo indeterminato' : a.contratto === 'determinato' ? 'tempo determinato' : a.contratto)) : '') + (a.orario ? ' · <span translate="no">' + esc(a.orario) + '</span>' : '') + '</p>' +
        semaforoHtml(a.analisi, false) +
        '<button type="button" class="sp-btn sec sp-chiedi" data-dett="' + key + '" aria-expanded="false" aria-controls="lv-d-' + key + '">' + esc(tr('Mostra descrizione e contatti')) + '<span class="sr-only">: ' + esc(a.titolo) + '</span></button>' +
        '<div id="lv-d-' + key + '" hidden><p translate="no" class="lv-descr">' + esc(a.descrizione) + '</p>' +
        (a.fonte === 'spiegamelo' ? '<p>' + esc(tr('Contatti dell\'azienda:')) + ' <span translate="no">' + (a.email ? '<a href="mailto:' + esc(a.email) + '">' + esc(a.email) + '</a>' : '') + (a.telefono ? ' · <a href="tel:' + esc(a.telefono.replace(/\s/g, '')) + '">' + esc(a.telefono) + '</a>' : '') + '</span></p>' +
            (a.azienda_id ? '<p><a href="/spiegamelo-profilo?azienda=' + a.azienda_id + '">' + esc(tr('Scheda dell\'azienda')) + '<span class="sr-only">: ' + esc(a.azienda) + '</span></a></p>' : '') +
            (a.azienda_id ? '<p><button type="button" class="sp-btn" data-scrivi="' + a.azienda_id + '" data-ann="' + esc(String(a.id).replace(/^s/, '')) + '" data-key="' + key + '">' + esc(tr('Scrivi all\'azienda')) + '<span class="sr-only">: ' + esc(a.azienda) + '</span></button></p>' : '') +
            '<p><button type="button" class="sp-btn sec" data-trovato="' + esc(a.id) + '">' + esc(tr('Ho trovato lavoro qui')) + '<span class="sr-only">: ' + esc(a.titolo) + '</span></button></p><p id="lv-tr-' + key + '" aria-live="polite"></p>'
          : '<p><a href="' + esc(a.url) + '" target="_blank" rel="noopener nofollow">' + esc(tr('Apri l\'annuncio originale e candidati')) + '<span class="sr-only"> ' + esc(tr('(si apre in una nuova scheda)')) + '</span></a></p>' +
            '<p class="sp-muto">' + esc(tr('Qui vedi solo un pezzo dell\'annuncio. Per un controllo completo: apri l\'originale, copia tutto il testo e incollalo nel controllo qui sopra.')) + '</p>' +
            '<button type="button" class="sp-btn sec" data-intero="' + i + '">' + esc(tr('Controlla l\'annuncio completo')) + '<span class="sr-only">: ' + esc(a.titolo) + '</span></button>') +
        '</div></li>';
    });
    h += '</ul>';
    if (ultimi.some(function (a) { return a.fonte !== 'spiegamelo'; }) && paginaCorrente < 10) h += '<button type="button" class="sp-btn sec" id="lv-altri">' + esc(tr('Mostra altri annunci')) + '</button>';
    out.innerHTML = h;
    var n = $('lv-n-ris'); if (n) n.focus();
  }

  // ---------- 3. Per le aziende ----------
  function prepAziende() {
    var sel = $('az-ccnl');
    sel.innerHTML = '<option value="">Scegli il contratto…</option>' + X.CONTRATTI.filter(function (c) { return c.unita === 'mese'; }).map(function (c) { return '<option value="' + c.id + '">' + esc(c.nome) + '</option>'; }).join('');
    function aggiorna() {
      var c = contratto(sel.value), l = $('az-liv');
      l.innerHTML = '<option value="">Scegli il livello…</option>' + (c ? c.livelli.map(function (x, k) { return '<option value="' + k + '">' + esc(x[0]) + '</option>'; }).join('') : '');
      minimoAz();
    }
    sel.addEventListener('change', aggiorna);
    ['az-liv', 'az-ore'].forEach(function (id) { $(id).addEventListener('change', minimoAz); $(id).addEventListener('input', minimoAz); });
    $('az-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var out = $('az-out'), c = contratto(sel.value), k = $('az-liv').value;
      if (!c || k === '') { out.textContent = tr('Scegli contratto e livello.'); return; }
      if (!$('az-ok').checked) { out.textContent = tr('Devi confermare le condizioni per pubblicare.'); return; }
      var corpo = { compito: 'annuncio_pubblica', azienda: $('az-nome').value, piva: $('az-piva').value, email: $('az-email').value, telefono: $('az-tel').value, citta: $('az-citta').value, titolo: $('az-titolo').value, descrizione: $('az-descr').value, contratto_id: c.id, livello: c.livelli[+k][0], tipo: $('az-tipo').value, ore: parseFloat(String($('az-ore').value).replace(',', '.')), paga: numIt($('az-paga').value), sito_web: $('az-hp').value };
      // controllo anche qui, prima di inviare
      var prova = analizza(corpo.titolo + '. ' + corpo.descrizione, c.id, k);
      var vietati = prova.motivi.filter(function (m) { return m.c === 'rosso' && !/paga/i.test(m.t); });
      if (vietati.length) { out.innerHTML = '<p class="lv-rosso">' + esc(tr('L\'annuncio ha problemi da correggere prima di pubblicarlo:')) + '</p><ul>' + vietati.map(function (m) { return '<li>' + esc(m.t) + '</li>'; }).join('') + '</ul>'; return; }
      out.textContent = tr('Invio l\'annuncio…');
      try { await chiama(corpo); out.innerHTML = '<p class="lv-verde"><strong>' + esc(tr('Annuncio ricevuto!')) + '</strong> ' + esc(tr('Lo controlliamo e, se è tutto in regola, lo pubblichiamo entro 1-2 giorni lavorativi. Resta online 60 giorni.')) + '</p>'; $('az-form').reset(); aggiorna(); }
      catch (x) { out.textContent = x.message; }
    });
  }
  function minimoAz() {
    var c = contratto($('az-ccnl').value), k = $('az-liv').value, ore = parseFloat(String($('az-ore').value).replace(',', '.')) || 40, out = $('az-minimo');
    if (!c || k === '') { out.textContent = ''; return; }
    var m = c.livelli[+k][1] * Math.min(ore, 40) / 40;
    out.textContent = tr('Paga minima per questo livello e orario: ' + euro(m) + ' lordi al mese.');
  }

  // ---------- Lingua della pagina (stesso dizionario di Spiegamelo) ----------
  var linguaPagina = 'it', mappa = {};
  var LINGUA_IA = { it: 'italiano', en: 'inglese', ar: 'arabo', fr: 'francese', ro: 'rumeno' };
  var MESI_IT = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  function mesi(x) { return linguaPagina === 'it' ? x : String(x).replace(/\b(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\b/gi, function (m) { return Lg.MESI[linguaPagina][MESI_IT.indexOf(m.toLowerCase())]; }); }
  function tr(x) {
    if (linguaPagina === 'it' || !x || !Lg) return x;
    if (mappa[x] != null) return mappa[x];
    for (var i = 0; i < Lg.MODELLI.length; i++) {
      var m = x.match(Lg.MODELLI[i][0]);
      if (m) return Lg.MODELLI[i][1][linguaPagina].replace(/\{(t|m)?(\d)\}/g, function (q, k, n) { var g = m[+n] || ''; return k === 't' ? tr(g) : (k === 'm' ? mesi(g) : g); });
    }
    return x;
  }
  function saltare(el) { return !el || !!el.closest('[translate="no"], script, style, textarea, input, #lv-lingua'); }
  function traduciTesto(n) {
    if (n.__tr === undefined || n.nodeValue !== n.__tr) n.__it = n.nodeValue;
    var it = n.__it, t = it.trim(); if (!t) return;
    var out = linguaPagina === 'it' ? it : it.replace(t, tr(t));
    n.__tr = out; if (out !== n.nodeValue) n.nodeValue = out;
  }
  function traduciAlbero(radice) {
    if (!radice) return;
    if (radice.nodeType === 3) { if (!saltare(radice.parentNode)) traduciTesto(radice); return; }
    if (radice.nodeType !== 1 || saltare(radice)) return;
    var w = document.createTreeWalker(radice, NodeFilter.SHOW_TEXT), n, lista = [];
    while ((n = w.nextNode())) if (!saltare(n.parentNode)) lista.push(n);
    lista.forEach(traduciTesto);
    Array.prototype.forEach.call(radice.querySelectorAll ? radice.querySelectorAll('[placeholder], [aria-label]') : [], function (e) {
      ['placeholder', 'aria-label'].forEach(function (a) {
        if (!e.hasAttribute(a)) return;
        var ch = 'data-it-' + a;
        if (!e.hasAttribute(ch) || e.getAttribute(a) !== e.__trAttr) e.setAttribute(ch, e.getAttribute(a));
        var v = linguaPagina === 'it' ? e.getAttribute(ch) : tr(e.getAttribute(ch)); e.__trAttr = v; e.setAttribute(a, v);
      });
    });
  }
  function impostaLingua(lg) {
    linguaPagina = (Lg && Lg.TR[lg]) ? lg : 'it'; mappa = {};
    if (linguaPagina !== 'it') Lg.IT.forEach(function (k, i) { mappa[k] = Lg.TR[linguaPagina][i]; });
    var box = $('lv'); box.setAttribute('lang', linguaPagina);
    if (linguaPagina === 'ar') box.setAttribute('dir', 'rtl'); else box.removeAttribute('dir');
    $('lv-lingua').value = linguaPagina;
    try { localStorage.setItem('spiegamelo-lingua', linguaPagina); } catch (e) {}
    traduciAlbero($('contenuto'));
  }
  if (window.MutationObserver) new MutationObserver(function (lista) {
    if (linguaPagina === 'it') return;
    lista.forEach(function (m) { if (m.type === 'characterData') { var t = m.target; if (t.nodeValue !== t.__tr && !saltare(t.parentNode)) traduciTesto(t); } else Array.prototype.forEach.call(m.addedNodes, traduciAlbero); });
  }).observe(document.getElementById('contenuto'), { childList: true, subtree: true, characterData: true });

  function avvia() {
    prepControllo(); prepCerca(); prepAziende(); prepAvvisi();
    // ricerca dal link di un avviso o di una scheda azienda
    var qp = new URLSearchParams(location.search);
    if (qp.get('cosa') || qp.get('dove')) { $('lv-cosa').value = qp.get('cosa') || ''; $('lv-dove').value = qp.get('dove') || ''; setTimeout(function () { cerca(); }, 300); }
    // contratti aggiornati dal server
    chiama({ compito: 'contratti' }).then(function (d) { if (Array.isArray(d) && d.length && d[0].dati) { X.CONTRATTI = d.map(function (x) { return x.dati; }); } }).catch(function () {});
    $('lv-lingua').addEventListener('change', function (e) { impostaLingua(e.target.value); });
    var salvata = null; try { salvata = localStorage.getItem('spiegamelo-lingua'); } catch (e) {}
    var nav = (navigator.language || 'it').slice(0, 2), iniziale = salvata || (Lg && Lg.TR[nav] ? nav : 'it');
    if (iniziale !== 'it') impostaLingua(iniziale);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia); else avvia();
  window.SpiegameloLavoro = { analizza: analizza, trovaPaga: trovaPaga };
})();
