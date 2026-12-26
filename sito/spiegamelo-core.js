/* Spiegamelo – motore di analisi (funziona nel browser e in Node per i test).
   Tutto il lavoro avviene sul dispositivo dell'utente: nessun documento viene inviato a server. */
(function (root) {
  'use strict';

  // ---------- Numeri all'italiana ----------
  var RE_NUM = /^[-+]?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?-?$/;
  function eNumero(t) { return RE_NUM.test(t) && /\d/.test(t); }
  function numIt(t) {
    if (t == null) return NaN;
    var s = String(t).trim(), neg = false;
    if (/-$/.test(s)) { neg = true; s = s.slice(0, -1); }
    if (/^-/.test(s)) { neg = true; s = s.slice(1); }
    s = s.replace(/^\+/, '').replace(/\./g, '').replace(',', '.');
    var n = parseFloat(s);
    return neg ? -n : n;
  }
  function decimali(t) { var m = String(t).match(/,(\d+)-?$/); return m ? m[1].length : 0; }
  function euro(n) {
    if (n == null || isNaN(n)) return '';
    var neg = n < 0, a = Math.abs(n);
    var p = a.toFixed(2).split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? 'meno ' : '') + p[0] + ',' + p[1] + ' euro';
  }

  // ---------- Righe dal PDF (pdf.js) ----------
  // items: [{str, x, y, w}] di una pagina; restituisce righe [{testo, token:[{t,x,xf}], y}]
  function righeDaItems(items, larghezzaPagina) {
    var pezzi = items.filter(function (i) { return i.str && i.str.trim(); })
      .map(function (i) { return { s: i.str, x: i.x, y: i.y, w: i.w || 0 }; });
    pezzi.sort(function (a, b) { return b.y - a.y || a.x - b.x; });
    var righe = [];
    pezzi.forEach(function (p) {
      var r = righe.length ? righe[righe.length - 1] : null;
      if (r && Math.abs(r.y - p.y) < 3) r.pezzi.push(p); else righe.push({ y: p.y, pezzi: [p] });
    });
    return righe.map(function (r) {
      r.pezzi.sort(function (a, b) { return a.x - b.x; });
      var token = [], testo = '', fineX = null;
      r.pezzi.forEach(function (p) {
        var spazio = fineX == null ? '' : (p.x - fineX > 8 ? '   ' : (p.x - fineX > 1 ? ' ' : ''));
        testo += spazio + p.s;
        // token: separa per spazi conservando le x stimate
        var parti = p.s.split(/(\s+)/), cx = p.x, perChar = p.s.length ? p.w / p.s.length : 0;
        parti.forEach(function (q) {
          if (q.trim()) token.push({ t: q, x: cx, xf: cx + q.length * perChar });
          cx += q.length * perChar;
        });
        fineX = p.x + p.w;
      });
      return { testo: testo.replace(/\s+$/, ''), token: token, y: r.y, larghezza: larghezzaPagina || 600 };
    });
  }
  // Righe da testo semplice (testo incollato o OCR): x stimata dalla posizione del carattere
  function righeDaTesto(testo) {
    return String(testo).split(/\r?\n/).map(function (l) {
      var token = [], re = /\S+/g, m;
      while ((m = re.exec(l))) token.push({ t: m[0], x: m.index * 6, xf: (m.index + m[0].length) * 6 });
      return { testo: l.replace(/\s+$/, ''), token: token, y: 0, larghezza: Math.max(600, l.length * 6) };
    });
  }

  // ---------- Tipo di documento ----------
  var TIPI = [
    { id: 'busta', nome: 'busta paga (cedolino)', re: /(i\.?r\.?pe\.?f|imponibile|ritenut|retribu|cedolino|netto\s+(in\s+busta|a\s+pagare|del\s+mese)|t\.?f\.?r|contribut|competenze|trattenute|stipendio)/gi, min: 4 },
    { id: 'multa', nome: 'multa (verbale di contravvenzione)', re: /(verbale|codice della strada|c\.d\.s|contravvenzion|violazione|polizia (locale|municipale|stradale)|decurtazione|punti patente|art\.\s*\d+\s*(c\.?d\.?s|del codice))/gi, min: 2 },
    { id: 'bolletta', nome: 'bolletta (luce, gas o acqua)', re: /(bolletta|fattura|kwh|smc|\bpod\b|\bpdr\b|fornitura|consumi|lettura del contatore|servizio idrico|metri cubi|oneri di sistema|spesa per la materia)/gi, min: 3 },
    { id: 'fisco', nome: "comunicazione del Fisco (Agenzia delle Entrate o Riscossione)", re: /(agenzia delle entrate|riscossione|cartella di pagamento|avviso di accertamento|tribut|\bf24\b|codice tributo|imu|tari|tasi|bollo auto)/gi, min: 2 },
    { id: 'inps', nome: "comunicazione dell'INPS", re: /(\binps\b|naspi|assegno unico|indennit[aà] di disoccupazione|contributi previdenziali|estratto conto contributivo)/gi, min: 2 },
    { id: 'contratto', nome: 'contratto', re: /(contratto|le parti|il conduttore|il locatore|canone|recesso|clausol|sottoscritt)/gi, min: 3 }
  ];
  function tipoDocumento(testo) {
    var migliore = { id: 'lettera', nome: 'lettera o documento', punti: 0 };
    TIPI.forEach(function (t) {
      var m = String(testo).match(t.re), n = m ? m.length : 0;
      if (n >= t.min && n > migliore.punti) migliore = { id: t.id, nome: t.nome, punti: n };
    });
    return migliore;
  }

  // ---------- Dizionario delle voci della busta paga ----------
  // tipo: competenza (soldi che ti spettano), trattenuta (soldi tolti), detrazione (sconto sulle tasse),
  //       info (dato informativo, non soldi in più o in meno), credito (soldi restituiti)
  var VOCI = [
    [/giorn\w*\s+(retribuit|lavorat)|gg\.?\s*retrib/i, 'info', 'Giorni pagati', 'Quanti giorni del mese ti vengono pagati. Non sono soldi: è un conteggio.'],
    [/ore\s+(lavorat|ordinari)/i, 'info', 'Ore lavorate', 'Quante ore hai lavorato nel mese. È un conteggio, non un importo.'],
    [/(rimborso|credito)\s*(irpef\s*)?(da\s*)?730|730\s*(a\s*)?credito/i, 'credito', 'Rimborso del 730', 'Soldi che ti vengono restituiti perché, dalla dichiarazione dei redditi (730), risulta che avevi pagato troppe tasse.'],
    [/(trattenuta|debito|saldo|acconto)\s*(irpef\s*)?(da\s*)?730|730\s*(a\s*)?debito/i, 'trattenuta', 'Tasse da pagare dal 730', 'Tasse che devi ancora pagare in base alla dichiarazione dei redditi (730). Vengono tolte dallo stipendio, a volte a rate.'],
    [/retribuzione\s+(ordinaria|mensile|base|lorda)|retrib\.?\s+ord/i, 'competenza', 'Stipendio base', 'È la parte principale della paga per le ore o i giorni lavorati.'],
    [/ratei?\s*(di\s*)?(13|tredicesim)|13\s*m[ae]\b|rateo\s*13/i, 'competenza', 'Rateo di tredicesima', 'Una parte della tredicesima pagata mese per mese invece che tutta a dicembre.'],
    [/ratei?\s*(di\s*)?(14|quattordicesim)|14\s*m[ae]\b/i, 'competenza', 'Rateo di quattordicesima', 'Una parte della quattordicesima pagata mese per mese.'],
    [/^festivit|festivit[aà]\s*$|festivit[aà]\s+(retribuit|soppress|cadent)/i, 'competenza', 'Festività', 'Pagamento dei giorni festivi (per esempio Natale o il 25 aprile) compresi nel mese.'],
    [/una\s*tantum|arretrat/i, 'competenza', 'Arretrati o una tantum', 'Soldi in più pagati una volta sola, per esempio aumenti del contratto che ti spettavano dai mesi passati.'],
    [/mancato\s+preavviso/i, 'competenza', 'Indennità di mancato preavviso', 'Soldi che ti spettano se il rapporto di lavoro finisce senza il periodo di preavviso previsto.'],
    [/fondo\s+est|\bebt\b|ente\s+bilateral|assistenza\s+sanitaria|fondo\s+sanitari|cassa\s+(edile|sanitaria)|f\.?do\s+est/i, 'trattenuta', 'Fondo sanitario o ente bilaterale', 'Un piccolo contributo previsto dal contratto per l\'assistenza sanitaria integrativa o per l\'ente bilaterale del tuo settore.'],
    [/quota\s+tfr\s+(a|al)\s+fondo|tfr\s+(a|al)\s+(fondo|previdenza)/i, 'info', 'TFR versato al fondo pensione', 'La parte del TFR che va al tuo fondo pensione invece di restare in azienda. Non cambia il netto del mese.'],
    [/\bbonus\b(?!\s*(100|irpef|renzi))|premio\s+(una\s+tantum|natalizio|presenza)/i, 'competenza', 'Bonus o premio', 'Una somma in più data dall\'azienda o prevista da una legge.'],
    [/fringe|benefit|welfare|auto\s+aziendale/i, 'info', 'Benefit aziendale', 'Il valore di un benefit (per esempio auto aziendale o buoni welfare). Spesso serve solo per calcolare le tasse e non sono soldi in più sul conto.'],
    [/inquadramento|livello\s+di\s+inquadr/i, 'info', 'Inquadramento', 'Indica il tuo livello nel contratto. Il numero accanto è la paga mensile di riferimento per il tuo livello, non un importo che ricevi in più.'],
    [/stipendio\s+(base|tabellare)|paga\s+base|minimo\s+(contrattual|tabellar)|retribuzione\s+base/i, 'competenza', 'Stipendio base', 'È la parte principale della paga, fissata dal contratto per il tuo livello.'],
    [/vacanza\s+contrattuale|\bi\.?v\.?c\b/i, 'competenza', 'Indennità di vacanza contrattuale', 'Un piccolo aumento che ti spetta mentre il contratto di lavoro è scaduto e si aspetta il rinnovo.'],
    [/contingenza/i, 'competenza', 'Contingenza', 'Una parte fissa della paga nata per adeguare gli stipendi al costo della vita. Oggi è una voce fissa del contratto.'],
    [/\be\.?d\.?r\b|elemento\s+distinto/i, 'competenza', 'Elemento distinto della retribuzione', 'Una piccola somma fissa prevista da alcuni contratti, in aggiunta alla paga base.'],
    [/scatt\w*\s+(di\s+)?anzianit|anzianit[aà]/i, 'competenza', 'Scatti di anzianità', 'Aumenti che arrivano automaticamente dopo un certo numero di anni nella stessa azienda.'],
    [/superminimo/i, 'competenza', 'Superminimo', "Una parte di stipendio in più rispetto al minimo del contratto, decisa dall'azienda."],
    [/(differenz|diff\.?)\s*(stipend|retrib)|livello\s+diff/i, 'competenza', 'Differenza di stipendio', 'Una quota di paga in più legata alla tua fascia o al tuo livello economico.'],
    [/indennit\w*\s+(parte\s+)?comune|ind\.?\s+comune/i, 'competenza', 'Indennità comune', 'Una somma fissa che il contratto dà a tutti i lavoratori del tuo settore.'],
    [/(ind\.?|indennit\w*)\s+profession/i, 'competenza', 'Indennità professionale', 'Una somma in più legata al tipo di lavoro o alla qualifica che hai.'],
    [/central\w*\.?\s*non\s*ved|centralinist/i, 'competenza', 'Indennità per centralinisti non vedenti', 'Una somma in più prevista dalla legge per i centralinisti non vedenti, calcolata sui giorni di servizio.'],
    [/(ind\.?|indennit\w*)\s+(di\s+)?(turno|turn)/i, 'competenza', 'Indennità di turno', 'Soldi in più per aver lavorato a turni.'],
    [/(ind\.?|indennit\w*)\s+(di\s+)?(rischio|disagio|reperibil)/i, 'competenza', 'Indennità di rischio, disagio o reperibilità', 'Soldi in più per lavori pesanti, rischiosi o per essere stato reperibile.'],
    [/(ind\.?|indennit\w*)\s+(di\s+)?(funzione|posizione|coordinamento|responsabil)/i, 'competenza', 'Indennità di funzione o responsabilità', 'Soldi in più per un incarico o una responsabilità particolare.'],
    [/(performance|produttivit|premio\s+(di\s+)?(risultato|produz)|risultato)/i, 'competenza', 'Premio di risultato', 'Un premio legato ai risultati raggiunti da te o dal tuo ufficio. Spesso arriva una o due volte l\'anno.'],
    [/straordinar/i, 'competenza', 'Straordinario', 'Ore lavorate in più rispetto al normale orario, pagate di più.'],
    [/nottur/i, 'competenza', 'Lavoro notturno', 'Soldi in più per le ore lavorate di notte.'],
    [/festiv\w*\s+(lavorat|godut|non\s+godut)|lavoro\s+festivo/i, 'competenza', 'Festività', 'Pagamento legato ai giorni festivi: lavorati, oppure non goduti perché caduti di domenica.'],
    [/maggioraz/i, 'competenza', 'Maggiorazione', 'Una percentuale in più sulla paga oraria, per esempio per notte, festivi o straordinari.'],
    [/tredicesima|13[ªa^]?\s*mensilit|gratifica\s+natalizia/i, 'competenza', 'Tredicesima', 'Uno stipendio in più che arriva di solito a dicembre.'],
    [/quattordicesima|14[ªa^]?\s*mensilit/i, 'competenza', 'Quattordicesima', 'Uno stipendio in più che alcuni contratti pagano di solito a giugno o luglio.'],
    [/ferie\s+(godut|non\s+godut|residu)|ferie/i, 'competenza', 'Ferie', 'Giorni di ferie: quelli presi sono pagati normalmente; quelli non presi a volte vengono pagati a parte.'],
    [/\brol\b|riduzione\s+orario|permess\w*\s+retrib|ex\s*fest/i, 'competenza', 'Permessi', 'Ore di permesso retribuito previste dal contratto.'],
    [/malatti/i, 'competenza', 'Malattia', 'Giorni di assenza per malattia. Indica quanto ti viene pagato per quei giorni (a volte dall\'INPS, a volte dal datore di lavoro).'],
    [/maternit|paternit|congedo\s+parentale/i, 'competenza', 'Maternità, paternità o congedo', 'Soldi per i giorni di congedo per la nascita o la cura dei figli.'],
    [/buon\w*\s+pasto|ticket\s+restaurant|mensa/i, 'competenza', 'Buoni pasto', 'Il valore dei buoni pasto del mese. Spesso non sono tassati fino a un certo importo.'],
    [/rimbors\w*\s+spes|trasfert|indennit\w*\s+di\s+viaggio|km/i, 'competenza', 'Rimborsi e trasferte', 'Soldi che ti ridanno per spese di lavoro o viaggi.'],
    [/assegn\w*\s+(nucleo|familiar)|\banf\b/i, 'competenza', 'Assegni familiari', 'Soldi per la famiglia. Per i figli oggi c\'è l\'Assegno unico, pagato dall\'INPS a parte.'],
    [/trattamento\s+integrativo|bonus\s+(100|irpef|renzi)/i, 'competenza', 'Trattamento integrativo', 'Un bonus fino a 100 euro al mese per chi ha redditi bassi. Non è tassato.'],
    [/rid\w*\.?\s*cuneo|cuneo\s+fiscale|art\.?\s*1\s*c\.?\s*4/i, 'credito', 'Riduzione del cuneo fiscale', 'Un aiuto dello Stato per chi ha redditi bassi o medi: una somma esente da tasse che aumenta il netto. Qui compare come importo a tuo favore.'],
    [/abbattimento\s+lordo\s+per\s+tfr|contributo\s+figurativo\s+tfr/i, 'competenza', 'Riduzione per il TFR (dipendenti pubblici)', 'Per i dipendenti pubblici una piccola parte dello stipendio lordo viene tolta qui e accantonata per il TFR. Lo Stato la compensa, quindi in pratica non ci perdi.'],
    [/rettifica\s+imponibile/i, 'info', 'Correzione dell\'imponibile', 'Una correzione della base su cui si calcolano le tasse, per esempio per sistemare un mese precedente. Non è un importo pagato o tolto.'],
    [/tfr\s+(in\s+busta|liquidat|anticip)|liquidazione/i, 'competenza', 'TFR pagato in busta', 'Una parte del TFR (la liquidazione) che ti viene pagata subito.'],
    [/tfr|trattamento\s+di\s+fine\s+rapporto/i, 'info', 'TFR (liquidazione)', 'Soldi che si accumulano ogni mese e ricevi quando finisce il lavoro. Di solito non cambiano il netto del mese.'],
    [/totale\s+ritenute\s+previd|totale\s+contribut/i, 'trattenuta', 'Totale contributi', 'La somma di tutti i contributi per la pensione tolti questo mese.'],
    [/cpdel|inpdap|ex\s*inpdap|cassa\s+pension/i, 'trattenuta', 'Contributo per la pensione (dipendenti pubblici)', 'Soldi tolti per la tua futura pensione, versati alla cassa dei dipendenti pubblici (oggi gestita dall\'INPS).'],
    [/cassa\s+credit|fondo\s+credit|gestione\s+(unitaria\s+)?credit/i, 'trattenuta', 'Fondo credito INPS', 'Un piccolo contributo che ti permette di chiedere all\'INPS prestiti agevolati e altri aiuti.'],
    [/(contribut\w*|ritenut\w*)\s+(inps|ivs|previdenz)|\bivs\b|inps\s+(a\s+carico|dipendente)/i, 'trattenuta', 'Contributi per la pensione', 'Soldi tolti dallo stipendio per la tua futura pensione, versati all\'INPS.'],
    [/cigs|cassa\s+integraz|\bfis\b|fondo\s+(di\s+)?integrazione/i, 'trattenuta', 'Contributo cassa integrazione', 'Un piccolo contributo che serve a pagare la cassa integrazione quando serve.'],
    [/fondo\s+pension|previdenza\s+complementar|fondo\s+(perseo|espero|cometa|fonchim|fondapi)/i, 'trattenuta', 'Fondo pensione', 'Soldi che metti da parte in un fondo pensione privato, oltre alla pensione normale.'],
    [/sindacal|quota\s+(associativa|sindac)/i, 'trattenuta', 'Quota sindacale', 'La quota per l\'iscrizione al sindacato.'],
    [/cession\w*\s+(del\s+)?quinto|prestito|finanziament|delegazione\s+di\s+pagamento/i, 'trattenuta', 'Rata di un prestito', 'La rata di un prestito che viene pagata direttamente dallo stipendio.'],
    [/pignorament/i, 'trattenuta', 'Pignoramento', 'Una parte dello stipendio trattenuta per ordine di un giudice per pagare un debito.'],
    [/imposta\s+(fiscale\s+)?(ord\w*\.?\s*)?lorda|irpef\s+lorda/i, 'calcolo', 'IRPEF lorda', 'Le tasse sul reddito del mese calcolate prima degli sconti (detrazioni). Non è quello che paghi davvero: quello è l\'IRPEF netta, più sotto.'],
    [/imposta\s+sost/i, 'trattenuta', 'Imposta sostitutiva', 'Una tassa agevolata (più bassa) su alcune somme, per esempio premi o lavoro straordinario, notturno o festivo.'],
    [/acconto\s+detraz/i, 'correzione', 'Recupero di un anticipo sulle detrazioni', 'Una correzione: a inizio anno ti avevano dato uno sconto sulle tasse in anticipo, e qui viene sistemato.'],
    [/ulteriore\s+detraz/i, 'detrazione', 'Ulteriore detrazione', 'Uno sconto extra sulle tasse introdotto dalle ultime leggi di bilancio per i redditi medi.'],
    [/detraz\w*\s+(per\s+)?lavoro\s+dipend|detraz\w*\s+lav/i, 'detrazione', 'Detrazione per lavoro dipendente', 'Uno sconto sulle tasse che spetta a tutti i lavoratori dipendenti: più il reddito è basso, più è alto.'],
    [/detraz\w*\s+(per\s+)?(familiar|coniuge|figli|carico)/i, 'detrazione', 'Detrazione per familiari', 'Uno sconto sulle tasse per i familiari a carico.'],
    [/totale\s+detraz/i, 'detrazione', 'Totale detrazioni', 'La somma di tutti gli sconti sulle tasse di questo mese.'],
    [/detraz/i, 'detrazione', 'Detrazione', 'Uno sconto sulle tasse.'],
    [/conguaglio\s+(i\.?r\.?pe\.?f|fiscal|annual)|conguaglio/i, 'credito', 'Conguaglio', 'Il ricalcolo delle tasse: se durante l\'anno ne hai pagate troppe ti vengono restituite (importo a tuo favore), se poche ti vengono tolte.'],
    [/imposta\s+netta|irpef\s+netta|ritenuta\s+irpef/i, 'trattenuta', 'IRPEF netta', 'Le tasse sul reddito che paghi davvero questo mese, dopo gli sconti.'],
    [/imponibile\s+fiscale\s+annuo|imponibile\s+fiscale|imponibile\s+irpef/i, 'info', 'Imponibile fiscale', 'La parte della paga su cui si calcolano le tasse. Non è un importo che ricevi.'],
    [/imponibile\s+(previd|inps|contribut)/i, 'info', 'Imponibile previdenziale', 'La parte della paga su cui si calcolano i contributi per la pensione.'],
    [/imposta\s+pagata/i, 'info', 'Tasse pagate finora', 'Quante tasse hai già pagato dall\'inizio dell\'anno. Serve per il riepilogo.'],
    [/sospensione\s+addiz/i, 'credito', 'Addizionale sospesa', 'Questo mese la trattenuta dell\'addizionale non viene fatta (di solito perché le rate dell\'anno sono finite o vanno ricalcolate). L\'importo torna a tuo favore.'],
    [/addiz\w*\s+(i\.?r\.?pe\.?f\.?\s+)?comunal\w*.*(acc|acconto)|acconto\s+addiz\w*\s+comun/i, 'trattenuta', 'Acconto addizionale comunale', 'Un anticipo sulla tassa comunale dell\'anno prossimo, diviso in rate.'],
    [/rimb\w*\.?\s*acc|rimborso\s+acconto/i, 'credito', 'Rimborso di un acconto', 'Soldi che ti vengono restituiti perché avevi pagato in anticipo più del dovuto.'],
    [/addiz\w*\s+(i\.?r\.?pe\.?f\.?\s+)?comunal/i, 'trattenuta', 'Addizionale comunale', 'Una piccola tassa sul reddito che va al tuo Comune. Si paga a rate durante l\'anno.'],
    [/addiz\w*\s+(i\.?r\.?pe\.?f\.?\s+)?regional|addiz\w*\s+reg/i, 'trattenuta', 'Addizionale regionale', 'Una piccola tassa sul reddito che va alla tua Regione. Si paga a rate durante l\'anno.'],
    [/addiz\w*\s+i\.?r\.?pe\.?f/i, 'trattenuta', 'Addizionale IRPEF', 'Una piccola tassa sul reddito che va alla Regione o al Comune. Si paga a rate.'],
    [/arrotondament/i, 'info', 'Arrotondamento', 'Pochi centesimi aggiunti o tolti per arrotondare il netto.'],
    [/netto\s+(in\s+busta|a\s+pagare|del\s+mese|da\s+pagare)|netto/i, 'netto', 'Netto in busta', 'I soldi che ricevi davvero sul conto questo mese.'],
    [/totale\s+competenze|lordo|totale\s+lordo/i, 'totale', 'Totale lordo', 'Tutti i soldi che ti spettano prima di togliere tasse e contributi.'],
    [/totale\s+trattenute|totale\s+ritenute/i, 'totale', 'Totale trattenute', 'Tutti i soldi tolti: tasse e contributi.']
  ];
  function cercaVoce(descr) {
    for (var i = 0; i < VOCI.length; i++) if (VOCI[i][0].test(descr)) return { tipo: VOCI[i][1], nome: VOCI[i][2], spiega: VOCI[i][3] };
    return null;
  }

  var SEZIONI = [
    [/previdenz|contribut\w*\s+(previd|sociali)|inps/i, 'contributi'],
    [/i\.?r\.?pe\.?f|fiscal/i, 'tasse'],
    [/addizional/i, 'addizionali'],
    [/progressiv/i, 'progressivi'],
    [/congedi|assenze|aspettativ/i, 'assenze'],
    [/ritenute\s+rateizzate/i, 'rate']
  ];

  // ---------- Analisi della busta paga ----------
  function analizzaBusta(righe) {
    var voci = [], sezione = 'competenze', riepilogo = {}, iban = null, periodo = null, assenze = [];
    var maxXf = 0;
    righe.forEach(function (r) { r.token.forEach(function (k) { if (eNumero(k.t) && k.xf > maxXf) maxXf = k.xf; }); });
    var sogliaColonnaImporti = maxXf * 0.86;

    // Colonne "Competenze" e "Trattenute" (programmi come Zucchetti, TeamSystem, INAZ non hanno sezioni)
    var colComp = null, colTratt = null;
    for (var ri = 0; ri < righe.length && colComp == null; ri++) {
      var c1 = null, c2 = null;
      righe[ri].token.forEach(function (k) { if (/^competenz/i.test(k.t)) c1 = (k.x + k.xf) / 2; if (/^(trattenut|ritenut)/i.test(k.t)) c2 = (k.x + k.xf) / 2; });
      if (c1 != null && c2 != null) { colComp = c1; colTratt = c2; }
    }
    var conta = {};
    righe.forEach(function (r) { var k = r.testo.trim(); conta[k] = (conta[k] || 0) + 1; });
    var iniziato = false;
    righe.forEach(function (r, idx) {
      var t = r.testo.trim();
      if (!t) return;
      if (/^pagina\s*\d*$|^pag\.?\s*\d+$/i.test(t)) return;
      var ripetuta = conta[t] >= 2 && !/\d,\d{2}\s*$/.test(t.replace(/\s+\S+$/, '')) ;
      var mIban = t.replace(/\s+/g, '').match(/IT\d{2}[A-Z]\d{10}[0-9A-Z]{12}/);
      if (mIban && !iban) iban = '…' + mIban[0].slice(-4);
      var mPer = t.match(/\b(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+(20\d\d)\b/i);
      if (mPer && !periodo) periodo = mPer[1].toLowerCase() + ' ' + mPer[2];

      // Cambio di sezione (righe di intestazione)
      if (/^[\s*\-=_>]*[*\-]{2,}/.test(t) || /\*{3,}|-{4,}/.test(t)) {
        SEZIONI.forEach(function (s) { if (s[0].test(t)) sezione = s[1]; });
        return;
      }
      if (sezione === 'assenze') {
        var mA = t.match(/(\d{2}\/\d{2}\/\d{4})\s+(\d{2}\/\d{2}\/\d{4})\s+(\d+)\s+\S+\s+(.+)/);
        if (mA) assenze.push({ dal: mA[1], al: mA[2], giorni: +mA[3], motivo: mA[4].trim() });
        if (/ritenute\s+rateizzate/i.test(t)) sezione = 'rate';
        return;
      }
      if (/congedi|aspettative\s*\/?\s*assenze/i.test(t)) { sezione = 'assenze'; return; }

      var tok = r.token;
      if (!tok.length) return;
      var numeri = tok.filter(function (k) { return eNumero(k.t); });

      // Riga dei totali finali: tre importi dove il primo meno il secondo fa il terzo
      var dueDec = numeri.filter(function (k) { return decimali(k.t) === 2; });
      if (dueDec.length >= 3) {
        var a = numIt(dueDec[dueDec.length - 3].t), b = numIt(dueDec[dueDec.length - 2].t), c = numIt(dueDec[dueDec.length - 1].t);
        if (Math.abs(a - b - c) < 0.02 && c > 0 && a > 100) { riepilogo.lordo = a; riepilogo.trattenute = b; riepilogo.netto = c; return; }
      }

      // Codice voce all'inizio (es. "8104")
      var i0 = 0, codice = '';
      if (/^\d{1,5}$/.test(tok[0].t) && tok.length > 1 && !eNumero(tok[1].t)) { codice = tok[0].t; i0 = 1; }
      // descrizione = token fino al primo numero "da colonna" (dopo almeno una parola)
      var descr = [], j = i0;
      for (; j < tok.length; j++) {
        var k = tok[j];
        var numeroDaColonna = eNumero(k.t) && (decimali(k.t) >= 2 || k.x > maxXf * 0.45) && descr.length > 0;
        if (numeroDaColonna) break;
        descr.push(k.t);
      }
      var descrizione = descr.join(' ').replace(/[>]{2,}/g, '').replace(/\s+/g, ' ').trim();
      if (!descrizione || descrizione.length < 3 || !/[a-z]/i.test(descrizione)) return;
      var resto = tok.slice(j).filter(function (k) { return eNumero(k.t); });
      if (/salvo\s+conguaglio/i.test(descrizione)) return;

      var voce = cercaVoce(descrizione);
      if (!iniziato) { if (codice || voce) iniziato = true; else return; }
      if (ripetuta && !voce) return;
      // importo: ultimo numero con 2 decimali nella colonna di destra
      var importo = null, valori = [];
      resto.forEach(function (k) { valori.push({ v: numIt(k.t), dec: decimali(k.t), x: k.xf, xi: k.x, t: k.t }); });
      var candidati = valori.filter(function (v) { return v.dec === 2; });
      if (candidati.length) {
        var ultimo = candidati[candidati.length - 1];
        if (ultimo.x >= sogliaColonnaImporti || (voce && voce.tipo !== 'info') || righe[idx].larghezza > 0 && sezione !== 'competenze') importo = ultimo.v;
        else importo = ultimo.v;
      }
      // quantità e base (per spiegare il calcolo)
      var base = null, quantita = null, perc = null;
      var ultimoCand = candidati.length ? candidati[candidati.length - 1] : null;
      var altriVal = valori.filter(function (v) { return v !== ultimoCand; });
      var conDec = altriVal.filter(function (v) { return v.dec >= 3; });
      if (conDec.length) base = conDec[0].v;
      else if (altriVal.length >= 2 && altriVal[0].v > 100) base = altriVal[0].v;
      else if (altriVal.length === 1 && altriVal[0].v > 100 && valori.length >= 2) base = altriVal[0].v;
      altriVal.forEach(function (v) {
        if (v.v === base || v.dec !== 2) return;
        if (sezione === 'competenze' && !perc && v.v > 0 && v.v <= 744 && quantita == null && !/contribut|ritenut|irpef/i.test(descrizione)) quantita = v.v;
        else if (v.v > 0 && v.v < 60 && perc == null) perc = v.v;
      });
      if (importo === null && !valori.length) return;

      var colonna = null;
      if (colComp != null && importo != null && candidati.length) {
        var ux = candidati[candidati.length - 1], cx = (ux.xi + ux.x) / 2;
        colonna = Math.abs(cx - colTratt) < Math.abs(cx - colComp) ? 'trattenuta' : 'competenza';
      }
      var tipo = voce ? voce.tipo : (colonna || (sezione === 'competenze' ? 'competenza' : (sezione === 'progressivi' ? 'info' : 'trattenuta')));
      if (voce && colonna && voce.tipo === 'competenza' && colonna === 'trattenuta') tipo = 'trattenuta';
      var sezVoce = sezione;
      if (sezione === 'competenze' && colComp != null && /trattenuta|detrazione|credito|correzione|calcolo/.test(tipo)) {
        var testoNome = (voce ? voce.nome + ' ' : '') + descrizione;
        sezVoce = /addizional/i.test(testoNome) ? 'addizionali' : (/pension|contribut|integraz|fondo|bilateral|\bivs\b|\bfis\b|inps/i.test(testoNome) ? 'contributi' : 'tasse');
      }
      if (sezione === 'progressivi') tipo = 'info';
      if (/imponibile|progressiv/i.test(descrizione) && (!voce || voce.tipo !== 'credito')) tipo = 'info';
      if (tipo === 'netto') { if (importo != null) riepilogo.netto = importo; }
      if (tipo === 'totale') {
        if (/lordo|competenze/i.test(descrizione) && importo != null) riepilogo.lordo = importo;
        if (/trattenute|ritenute/i.test(descrizione) && importo != null && !/previd/i.test(descrizione)) riepilogo.trattenute = importo;
      }
      // Voce informativa senza importo a 2 decimali: mostra il valore
      if (importo === null && valori.length) { tipo = voce && voce.tipo !== 'info' ? voce.tipo : 'info'; }

      voci.push({
        codice: codice, descrizione: descrizione, sezione: sezVoce, tipo: tipo,
        nome: voce ? voce.nome : null, spiega: voce ? voce.spiega : null,
        importo: importo, base: base, quantita: quantita, perc: perc,
        valoreInfo: importo === null && valori.length ? valori[valori.length - 1].v : null
      });
    });
    return { voci: voci, riepilogo: riepilogo, iban: iban, periodo: periodo, assenze: assenze };
  }

  function fraseVoce(v) {
    var nome = v.nome || v.descrizione;
    var s = '';
    if (v.importo != null) {
      var assoluto = euro(Math.abs(v.importo));
      if (v.tipo === 'competenza') s = v.importo < 0 ? 'Ti vengono tolti ' + assoluto + '.' : 'Ti spettano ' + assoluto + '.';
      else if (v.tipo === 'trattenuta') s = v.importo < 0 ? 'Ti vengono restituiti ' + assoluto + '.' : 'Ti vengono tolti ' + assoluto + '.';
      else if (v.tipo === 'detrazione') s = 'Sconto sulle tasse di ' + assoluto + '.';
      else if (v.tipo === 'credito') s = v.importo < 0 ? 'A tuo favore: ' + assoluto + '.' : 'Importo: ' + assoluto + ' (nel cedolino non ha il segno meno: controlla se è a tuo favore o a tuo carico).';
      else if (v.tipo === 'calcolo') s = 'Prima degli sconti: ' + assoluto + '.';
      else if (v.tipo === 'correzione') s = 'Importo indicato: ' + euro(v.importo) + '.';
      else if (v.tipo === 'netto') s = 'Ricevi ' + assoluto + '.';
      else s = 'Valore: ' + (/giorn|ore\b/i.test(nome) ? assoluto.replace(' euro', '') : assoluto) + '.';
    } else if (v.valoreInfo != null) {
      s = 'Valore indicato: ' + euro(v.valoreInfo).replace(' euro', '') + '.';
    }
    var calcolo = '';
    if (v.quantita && v.base && v.tipo === 'competenza') calcolo = ' Nel cedolino la base è ' + euro(v.base) + ' e la quantità (giorni o ore) è ' + String(v.quantita).replace('.', ',') + '.';
    if (v.perc && v.base && v.tipo === 'trattenuta') calcolo = ' Calcolo: ' + String(v.perc).replace('.', ',') + ' per cento di ' + euro(v.base) + '.';
    return { titolo: nome, importoFrase: s, calcolo: calcolo, spiega: v.spiega || 'Voce non riconosciuta automaticamente: puoi chiedere la spiegazione all\'intelligenza artificiale qui sotto, oppure all\'ufficio del personale.' };
  }

  // ---------- Lettere, bollette, multe ----------
  var MESI = 'gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre';
  function analizzaLettera(testo, tipo) {
    var t = String(testo).replace(/\u00a0/g, ' ');
    var righe = t.split(/\r?\n/);
    var importi = [], scadenze = [], visti = {};
    righe.forEach(function (riga, i) {
      var contesto = (righe[i - 1] || '') + ' ' + riga;
      var re = /(?:€|eur(?:o)?)\s*([-]?\d{1,3}(?:\.\d{3})*(?:,\d{2}))|([-]?\d{1,3}(?:\.\d{3})*,\d{2})\s*(?:€|eur(?:o)?\b)/gi, m;
      while ((m = re.exec(riga))) {
        var v = numIt(m[1] || m[2]);
        var chiave = v + '|' + riga.trim().slice(0, 40);
        if (visti[chiave]) continue; visti[chiave] = 1;
        var importante = /(totale|da\s+pagare|importo\s+(dovuto|da\s+pagare|a\s+pagare|ridotto)|entro|pagare|saldo|scadenza)/i.test(contesto);
        importi.push({ valore: v, riga: riga.trim().replace(/\s{2,}/g, ' '), importante: importante });
      }
      var reD = new RegExp('(\\d{1,2}[\\/.\\-]\\d{1,2}[\\/.\\-]\\d{2,4}|\\d{1,2}\\s+(?:' + MESI + ')\\s+\\d{4})', 'gi'), d;
      while ((d = reD.exec(riga))) {
        if (/(scaden|entro|scade|termine|pagare|pagamento|ricorso|giorni)/i.test(contesto)) scadenze.push({ data: d[1], riga: riga.trim().replace(/\s{2,}/g, ' ') });
      }
      var reG = /entro\s+(\d{1,3})\s+giorni/gi, gg;
      while ((gg = reG.exec(riga))) scadenze.push({ data: gg[1] + ' giorni', riga: riga.trim().replace(/\s{2,}/g, ' ') });
    });
    importi.sort(function (a, b) { return (b.importante - a.importante) || (b.valore - a.valore); });
    var consigli = CONSIGLI[tipo] || CONSIGLI.lettera;
    return { importi: importi.slice(0, 12), scadenze: scadenze.slice(0, 10), consigli: consigli };
  }
  var CONSIGLI = {
    multa: [
      'Di solito una multa si può pagare con uno sconto del 30 per cento se paghi entro 5 giorni dalla notifica (o dal giorno in cui ti è stata data). Controlla se sul verbale c\'è l\'importo ridotto.',
      'Altrimenti si paga l\'importo normale entro 60 giorni. Dopo, l\'importo aumenta.',
      'Se pensi che la multa sia sbagliata, puoi fare ricorso al Prefetto entro 60 giorni oppure al Giudice di pace entro 30 giorni. In quel caso non pagare prima di aver deciso.',
      'Se ci sono punti tolti dalla patente, potrebbe esserti chiesto chi guidava: rispondi entro il tempo scritto sul verbale.'
    ],
    bolletta: [
      'Cerca il totale da pagare e la data di scadenza: sono le due cose più importanti.',
      'Se i consumi sono "stimati" e non "effettivi", vuol dire che il contatore non è stato letto: puoi comunicare tu la lettura per pagare il giusto.',
      'Se la bolletta è molto più alta del solito, chiama il servizio clienti del fornitore e chiedi spiegazioni o una rateizzazione.'
    ],
    fisco: [
      'Controlla bene la data di scadenza e cosa ti viene chiesto: pagare, mandare documenti o presentarti.',
      'Se l\'importo è alto, spesso si può chiedere di pagarlo a rate.',
      'Se pensi che sia un errore, puoi chiedere una correzione (si chiama "autotutela") o farti aiutare da un CAF o da un commercialista prima della scadenza.'
    ],
    inps: [
      'Controlla se ti chiedono di fare qualcosa (mandare documenti, rispondere) e entro quando.',
      'Per dubbi puoi rivolgerti a un patronato: è gratuito.'
    ],
    contratto: [
      'Prima di firmare, controlla durata, costo, cosa succede se vuoi disdire (recesso) e eventuali penali.',
      'Se qualcosa non è chiaro, chiedi una spiegazione scritta prima di firmare.'
    ],
    busta: [
      'Il netto in busta è quello che arriva sul conto. Confrontalo con l\'accredito in banca.',
      'Se una voce cambia molto rispetto al mese prima, chiedi spiegazioni all\'ufficio del personale o a un CAF o patronato.'
    ],
    lettera: [
      'Cerca chi ti scrive, cosa ti chiede di fare e entro quando.',
      'Se ci sono importi da pagare, controlla il totale e la scadenza.',
      'Se non sei sicuro, puoi farti aiutare gratis da un CAF, da un patronato o dallo sportello del tuo Comune.'
    ]
  };

  // ---------- Controlli automatici sulla busta paga ----------
  function controlliBusta(a) {
    var avvisi = [], r = a.riepilogo, voci = a.voci;
    var trova = function (re) { return voci.filter(function (v) { return re.test((v.nome || '') + ' ' + v.descrizione); }); };
    if (r.lordo != null && r.trattenute != null && r.netto != null && Math.abs(r.lordo - r.trattenute - r.netto) >= 0.02)
      avvisi.push('Lordo meno trattenute non fa il netto: forse ho letto male una cifra, oppure ci sono voci che non ho capito. Controlla l\'originale.');
    var pens = trova(/contributi per la pensione|contributo per la pensione/i).filter(function (v) { return v.perc; });
    pens.forEach(function (v) {
      if (v.perc < 5.5 || v.perc > 11) avvisi.push('Il contributo per la pensione è al ' + String(v.perc).replace('.', ',') + ' per cento: di solito è circa il 9 per cento (meno per gli apprendisti). Se ti sembra strano chiedi all\'ufficio del personale.');
    });
    if (r.lordo != null && r.trattenute != null && r.lordo > 0 && r.trattenute / r.lordo > 0.45)
      avvisi.push('Le trattenute sono quasi la metà del lordo (' + Math.round(r.trattenute / r.lordo * 100) + ' per cento). Può succedere con conguagli, prestiti o pignoramenti: controlla che le voci tolte siano giuste.');
    var lordoMese = r.lordo;
    if (lordoMese != null && lordoMese > 300 && lordoMese * 13 < 20000) {
      var aiuti = trova(/trattamento integrativo|cuneo|bonus\s*100/i);
      if (!aiuti.length) avvisi.push('Con uno stipendio come questo di solito spettano aiuti in busta paga (trattamento integrativo o riduzione del cuneo fiscale), ma non li ho trovati. Potrebbero essere scritti con un nome diverso: chiedi all\'ufficio del personale o a un CAF.');
    }
    var sconosciute = voci.filter(function (v) { return !v.nome && v.importo != null; });
    if (sconosciute.length) avvisi.push(sconosciute.length === 1 ? 'Una voce non l\'ho riconosciuta: puoi chiedere all\'IA cosa vuol dire con il pulsante sotto la voce.' : sconosciute.length + ' voci non le ho riconosciute: puoi chiedere all\'IA cosa vogliono dire con il pulsante sotto ogni voce.');
    return avvisi;
  }
  // Giorni che mancano a una data (gg/mm/aaaa)
  function giorniA(data, oggi) {
    var m = String(data).match(/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
    if (!m) return null;
    var y = +m[3]; if (y < 100) y += 2000;
    var d = new Date(y, +m[2] - 1, +m[1]), o = oggi || new Date();
    o = new Date(o.getFullYear(), o.getMonth(), o.getDate());
    return Math.round((d - o) / 86400000);
  }

  var api = {
    numIt: numIt, euro: euro, eNumero: eNumero, righeDaItems: righeDaItems, righeDaTesto: righeDaTesto,
    tipoDocumento: tipoDocumento, analizzaBusta: analizzaBusta, fraseVoce: fraseVoce,
    analizzaLettera: analizzaLettera, CONSIGLI: CONSIGLI, controlliBusta: controlliBusta, giorniA: giorniA
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Spiegamelo = api;
})(typeof window !== 'undefined' ? window : this);
