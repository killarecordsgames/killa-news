/* Spiegamelo – catalogo dei tipi di documento, consigli, "dove andare" e lettura delle informazioni importanti.
   Tutto gira nel browser. */
(function (root) {
  'use strict';

  var MAPS = function (q) { return 'https://www.google.com/maps/search/' + encodeURIComponent(q); };
  var D = {
    caf: { nome: 'CAF vicino a te (aiuto con tasse, 730, ISEE, bollette)', url: MAPS('CAF vicino a me') },
    patronato: { nome: 'Patronato vicino a te (gratis: INPS, pensioni, invalidità, disoccupazione)', url: MAPS('patronato vicino a me') },
    comune: { nome: 'Ufficio del tuo Comune (URP o anagrafe)', url: MAPS('URP Comune vicino a me') },
    consumatori: { nome: 'Associazione dei consumatori (reclami su bollette, telefono, banche)', url: MAPS('associazione consumatori vicino a me') },
    sindacato: { nome: 'Sindacato vicino a te (problemi di lavoro, buste paga, licenziamento)', url: MAPS('sindacato CGIL CISL UIL vicino a me') },
    avvocato: { nome: 'Avvocato o sportello legale gratuito vicino a te', url: MAPS('sportello legale gratuito vicino a me') },
    giudicepace: { nome: 'Giudice di pace della tua zona', url: MAPS('giudice di pace vicino a me') },
    prefettura: { nome: 'Prefettura della tua provincia', url: MAPS('prefettura vicino a me') },
    asl: { nome: 'ASL o medico di famiglia', url: MAPS('ASL vicino a me') },
    inps: { nome: 'Sede INPS vicino a te', url: MAPS('sede INPS vicino a me'), tel: 'Contact center INPS: 803 164 da telefono fisso (gratis), 06 164 164 da cellulare' },
    entrate: { nome: 'Ufficio dell\'Agenzia delle Entrate vicino a te', url: MAPS('Agenzia delle Entrate vicino a me'), tel: 'Agenzia delle Entrate: 800 90 96 96 da telefono fisso (gratis), 06 966 689 07 da cellulare' },
    riscossione: { nome: 'Agenzia delle Entrate-Riscossione', url: MAPS('Agenzia delle Entrate Riscossione vicino a me'), tel: 'Agenzia delle Entrate-Riscossione: 06 0101' },
    uici: { nome: 'Unione Italiana Ciechi della tua zona (per chi non vede o vede poco)', url: MAPS('Unione Italiana Ciechi sezione') },
    associazioni_disabili: { nome: 'Associazioni per persone con disabilità (ANMIC, UICI, ENS)', url: MAPS('ANMIC associazione invalidi civili vicino a me') },
    questura: { nome: 'Questura (ufficio immigrazione)', url: MAPS('questura ufficio immigrazione vicino a me') },
    sportello_stranieri: { nome: 'Sportello per stranieri o CIOFS / Caritas', url: MAPS('sportello immigrati vicino a me') }
  };

  var L = {
    spiegazioni: 'Chiedere spiegazioni',
    reclamo: 'Fare un reclamo',
    rateizzazione: 'Chiedere di pagare a rate',
    ricorso: 'Preparare la bozza di un ricorso',
    disdetta: 'Mandare una disdetta',
    copia: 'Chiedere una copia dei documenti',
    giustificazioni: 'Mandare le mie giustificazioni',
    rimborso: 'Chiedere un rimborso',
    correzione: 'Chiedere una correzione (errore)',
    proroga: 'Chiedere più tempo'
  };

  // id, nome, regex, minimo di parole trovate, peso (più alto = più specifico), consigli, dove, lettere
  var TIPI = [
    { id: 'invalidita', nome: 'verbale di invalidità civile o di handicap (legge 104)', min: 2, peso: 6,
      re: /(invalidit[aà] civile|commissione medic|accertamento sanitario|legge\s*104|l\.\s*104|art\.?\s*3,?\s*comma\s*[13]|riduzione permanente della capacit[aà] lavorativa|indennit[aà] di accompagnamento|handicap|verbale di accertamento|rivedibil|percentuale di invalidit|collocamento mirato|legge\s*68)/gi,
      consigli: [
        'Guarda la percentuale di invalidità: da quella dipendono gli aiuti. Di solito: dal 34% protesi e ausili gratuiti; dal 46% iscrizione alle liste del collocamento mirato (lavoro); dal 67% esenzione dal ticket sanitario; dal 74% (tra 18 e 67 anni e con reddito basso) assegno mensile; al 100% pensione di inabilità.',
        'L\'indennità di accompagnamento è separata dalla percentuale: spetta a chi non riesce a camminare da solo o a fare da solo le cose di tutti i giorni.',
        'Legge 104, articolo 3 comma 1 vuol dire handicap riconosciuto; comma 3 vuol dire handicap grave: dà diritto, per esempio, ai permessi dal lavoro (3 giorni al mese) per te o per un familiare, e ad altre agevolazioni.',
        'Se c\'è scritto "rivedibile" o una data di revisione, verrai richiamato a visita: nel frattempo i benefici di solito continuano.',
        'Se non sei d\'accordo con il verbale, puoi fare ricorso (si chiama accertamento tecnico preventivo) entro 6 mesi dalla notifica. Fatti aiutare gratis da un patronato o da un\'associazione.',
        'Per avere i soldi (assegno, pensione o accompagnamento) di solito devi poi compilare il modulo AP70 sul sito INPS o tramite patronato.'
      ], dove: ['patronato', 'associazioni_disabili', 'uici', 'inps', 'avvocato'], lettere: ['spiegazioni', 'copia', 'ricorso'] },

    { id: 'busta', nome: 'busta paga (cedolino)', min: 4, peso: 3,
      re: /(i\.?r\.?pe\.?f|imponibile|ritenut|retribu|cedolino|netto\s+(in\s+busta|a\s+pagare|del\s+mese)|t\.?f\.?r|competenze|trattenute|stipendio|paga base)/gi,
      consigli: [
        'Il netto in busta è quello che arriva sul conto. Confrontalo con l\'accredito in banca.',
        'Se una voce cambia molto rispetto al mese prima, usa il confronto qui sotto o chiedi spiegazioni all\'ufficio del personale, a un sindacato o a un patronato.'
      ], dove: ['sindacato', 'patronato', 'caf'], lettere: ['spiegazioni', 'correzione', 'copia'] },

    { id: 'pensione', nome: 'cedolino o comunicazione della pensione', min: 2, peso: 5,
      re: /(cedolino della pensione|rata di pensione|pensione di (vecchiaia|anzianit|inabilit|reversibilit)|obis\s*m|trattamento pensionistico|pensionato|quattordicesima|perequazione)/gi,
      consigli: ['Controlla l\'importo netto della rata e se ci sono trattenute nuove (per esempio conguagli o recuperi).', 'Per dubbi, il patronato controlla gratis la tua pensione.'],
      dove: ['patronato', 'inps', 'caf'], lettere: ['spiegazioni', 'correzione'] },

    { id: 'multa', nome: 'multa (verbale di contravvenzione)', min: 2, peso: 4,
      re: /(verbale di (accertamento|contestazione)|codice della strada|c\.d\.s|contravvenzion|violazione|polizia (locale|municipale|stradale)|decurtazione|punti (della\s+)?patente|art\.\s*\d+\s*(c\.?d\.?s|del codice)|sanzione amministrativa)/gi,
      consigli: [
        'Di solito puoi pagare con lo sconto del 30% se paghi entro 5 giorni dalla notifica (o dal giorno in cui ti è stata consegnata).',
        'Altrimenti si paga l\'importo normale entro 60 giorni. Dopo, l\'importo aumenta.',
        'Se pensi che sia sbagliata, puoi fare ricorso al Prefetto entro 60 giorni oppure al Giudice di pace entro 30 giorni. Se fai ricorso, non pagare prima.',
        'Se ci sono punti tolti dalla patente, potrebbe esserti chiesto chi guidava: rispondi entro il tempo scritto sul verbale (di solito 60 giorni), altrimenti arriva un\'altra multa.'
      ], dove: ['prefettura', 'giudicepace', 'consumatori'], lettere: ['ricorso', 'spiegazioni', 'copia'] },

    { id: 'cartella', nome: 'cartella di pagamento (Agenzia delle Entrate-Riscossione)', min: 2, peso: 5,
      re: /(cartella di pagamento|agenzia delle entrate[\s-]*riscossione|equitalia|intimazione di pagamento|fermo amministrativo|ipoteca|pignoramento|rottamazione|definizione agevolata|ruolo)/gi,
      consigli: [
        'Di solito la cartella va pagata entro 60 giorni dalla notifica. Dopo arrivano interessi e possibili azioni (fermo dell\'auto, pignoramento).',
        'Se non riesci a pagare tutto, puoi chiedere di pagare a rate: per importi non troppo alti basta una richiesta semplice sul sito dell\'Agenzia Riscossione.',
        'Per contestarla i tempi cambiano a seconda del tipo di debito (spesso 60 giorni per le tasse, 40 per i contributi INPS, 30 per le multe): fatti aiutare subito da un CAF o da un avvocato.',
        'Controlla se il debito è vecchio: alcuni debiti dopo anni possono essere prescritti.'
      ], dove: ['riscossione', 'caf', 'avvocato'], lettere: ['rateizzazione', 'spiegazioni', 'correzione', 'copia'] },

    { id: 'accertamento', nome: 'avviso di accertamento o comunicazione del Fisco', min: 2, peso: 4,
      re: /(avviso di accertamento|comunicazione di irregolarit|avviso bonario|controllo formale|agenzia delle entrate|direzione provinciale|maggiore imposta|sanzioni ridotte|ravvedimento)/gi,
      consigli: [
        'Leggi bene cosa ti contestano e la data entro cui devi rispondere o pagare.',
        'Per gli avvisi di accertamento di solito puoi fare ricorso entro 60 giorni. Per le comunicazioni di irregolarità ("avviso bonario") se paghi entro la data indicata le sanzioni sono più basse.',
        'Se pensi che ci sia un errore, puoi chiedere una correzione (autotutela) portando i documenti: un CAF o un commercialista ti aiuta.'
      ], dove: ['entrate', 'caf'], lettere: ['correzione', 'spiegazioni', 'rateizzazione', 'copia'] },

    { id: 'f24', nome: 'modello F24 (pagamento di tasse o contributi)', min: 2, peso: 5,
      re: /(\bf24\b|codice tributo|sezione erario|sezione inps|sezione regioni|sezione imu|anno di riferimento|saldo finale|delega irrevocabile)/gi,
      consigli: ['L\'F24 si paga in banca, in posta, con l\'home banking o con l\'app dell\'Agenzia delle Entrate entro la data di scadenza.', 'Il "saldo finale" è il totale da pagare. I codici tributo dicono quale tassa stai pagando.'],
      dove: ['caf', 'entrate'], lettere: ['spiegazioni'] },

    { id: 'pagopa', nome: 'avviso di pagamento pagoPA', min: 2, peso: 5,
      re: /(pagopa|codice avviso|codice cbill|ente creditore|avviso di pagamento|iuv)/gi,
      consigli: ['Puoi pagare l\'avviso pagoPA in banca, in posta, dal tabaccaio, con l\'home banking o con l\'app IO, usando il codice avviso.', 'Paga entro la scadenza scritta: dopo possono esserci interessi o sanzioni.'],
      dove: ['comune', 'caf'], lettere: ['spiegazioni', 'rateizzazione'] },

    { id: 'tributi', nome: 'tassa locale (TARI, IMU, bollo auto, canone)', min: 2, peso: 4,
      re: /(\btari\b|tassa (sui )?rifiuti|\bimu\b|\btasi\b|bollo auto|tassa automobilistica|canone (rai|unico)|tributi comunali|ufficio tributi)/gi,
      consigli: ['Controlla quanto pagare, le rate e le scadenze.', 'Se pensi che l\'importo sia sbagliato (per esempio metri quadri o persone in casa), chiedi all\'ufficio tributi del Comune prima della scadenza.'],
      dove: ['comune', 'caf'], lettere: ['correzione', 'rateizzazione', 'spiegazioni'] },

    { id: 'cu730', nome: 'Certificazione Unica (CU) o dichiarazione dei redditi (730)', min: 2, peso: 5,
      re: /(certificazione unica|\bcu\s*20\d\d|modello 730|730\/20\d\d|dichiarazione dei redditi|redditi da lavoro dipendente|ritenute d'acconto|prospetto di liquidazione|credito irpef|rimborso irpef)/gi,
      consigli: ['La CU riassume quanto hai guadagnato e quante tasse ti hanno già trattenuto nell\'anno: serve per fare il 730.', 'Nel 730, se il risultato è a credito ricevi un rimborso in busta paga o sulla pensione (di solito da luglio); se è a debito ti viene trattenuto.', 'Il CAF fa il 730 e controlla le spese che puoi detrarre (medicine, affitto, figli).'],
      dove: ['caf'], lettere: ['spiegazioni', 'correzione'] },

    { id: 'isee', nome: 'ISEE o DSU', min: 2, peso: 5,
      re: /(\bisee\b|\bdsu\b|dichiarazione sostitutiva unica|indicatore della situazione economica|nucleo familiare|scala di equivalenza)/gi,
      consigli: ['L\'ISEE misura la situazione economica della famiglia: serve per bonus, Assegno unico, mense, università e altre agevolazioni.', 'Scade il 31 dicembre: va rifatto ogni anno. Lo fai gratis con un CAF o sul sito INPS.'],
      dove: ['caf', 'inps'], lettere: ['correzione', 'spiegazioni'] },

    { id: 'inps', nome: 'comunicazione dell\'INPS (NASpI, Assegno unico, indebito, contributi)', min: 2, peso: 4,
      re: /(\binps\b|naspi|dis-coll|assegno unico|indennit[aà] di disoccupazione|estratto conto contributivo|indebito|recupero di somme|prestazione|domanda n\.)/gi,
      consigli: ['Controlla se ti chiedono di fare qualcosa (mandare documenti, rispondere, restituire soldi) e entro quando.', 'Se l\'INPS ti chiede di restituire soldi (indebito), spesso puoi chiedere di restituirli a rate o contestare: il patronato ti aiuta gratis.'],
      dove: ['patronato', 'inps'], lettere: ['spiegazioni', 'rateizzazione', 'correzione', 'copia'] },

    { id: 'bolletta', nome: 'bolletta (luce, gas, acqua o telefono)', min: 3, peso: 3,
      re: /(bolletta|fattura|kwh|smc|\bpod\b|\bpdr\b|fornitura|consumi|lettura (del contatore|effettiva|stimata)|servizio idrico|metri cubi|oneri di sistema|spesa per la materia|canone mensile|offerta|giga|minuti)/gi,
      consigli: ['Cerca il totale da pagare e la data di scadenza.', 'Se i consumi sono "stimati" e non "effettivi", vuol dire che il contatore non è stato letto: puoi comunicare tu la lettura per pagare il giusto.', 'Se la bolletta è molto più alta del solito, chiama il servizio clienti, chiedi spiegazioni o una rateizzazione, e se serve fai un reclamo scritto.'],
      dove: ['consumatori'], lettere: ['reclamo', 'rateizzazione', 'rimborso', 'disdetta'] },

    { id: 'affitto', nome: 'contratto d\'affitto o lettera del padrone di casa', min: 3, peso: 4,
      re: /(contratto di locazione|locatore|conduttore|canone di locazione|deposito cauzionale|immobile|registrazione del contratto|cedolare secca|4\s*\+\s*4|3\s*\+\s*2|disdetta|morosit|sfratto)/gi,
      consigli: ['Controlla durata (di solito 4+4 anni o 3+2 per il canone concordato), canone, spese e deposito (al massimo 3 mensilità).', 'Il contratto deve essere registrato: chiedi la ricevuta della registrazione.', 'Se ricevi una lettera di sfratto o di morosità, non aspettare: c\'è un\'udienza in tribunale, vai da un avvocato o da un sindacato inquilini subito.'],
      dove: ['avvocato', 'consumatori', 'caf'], lettere: ['spiegazioni', 'disdetta', 'proroga', 'reclamo'] },

    { id: 'condominio', nome: 'documento del condominio', min: 2, peso: 4,
      re: /(condominio|amministratore|assemblea condominiale|rendiconto|rate condominiali|millesimi|verbale di assemblea|preventivo di gestione)/gi,
      consigli: ['Guarda quanto devi pagare, a quale rata e entro quando.', 'Le spese si dividono in base ai millesimi: se qualcosa non torna puoi chiedere i documenti all\'amministratore.'],
      dove: ['consumatori'], lettere: ['spiegazioni', 'copia', 'reclamo'] },

    { id: 'lavoro', nome: 'lettera di lavoro (assunzione, contestazione, licenziamento)', min: 2, peso: 5,
      re: /(contestazione disciplinare|licenziament|lettera di assunzione|contratto di lavoro|periodo di prova|preavviso|dimissioni|giusta causa|giustificato motivo|ccnl|mansioni|trasferimento)/gi,
      consigli: [
        'Se è una contestazione disciplinare, hai almeno 5 giorni per mandare le tue giustificazioni scritte o chiedere di essere ascoltato, anche con un sindacalista.',
        'Se è un licenziamento che ritieni ingiusto, devi contestarlo per iscritto entro 60 giorni: vai subito da un sindacato o da un avvocato del lavoro.',
        'Se è un contratto o una lettera di assunzione, controlla livello, orario, paga, durata e periodo di prova prima di firmare.'
      ], dove: ['sindacato', 'avvocato', 'patronato'], lettere: ['giustificazioni', 'spiegazioni', 'copia'] },

    { id: 'legale', nome: 'atto legale (decreto ingiuntivo, citazione, diffida)', min: 2, peso: 5,
      re: /(decreto ingiuntivo|atto di citazione|precetto|diffida|messa in mora|tribunale|udienza|ufficiale giudiziario|avvocato|recupero crediti|ingiunzione)/gi,
      consigli: [
        'Gli atti legali hanno tempi stretti: per esempio a un decreto ingiuntivo ci si può opporre entro 40 giorni dalla notifica.',
        'Se c\'è un\'udienza, segnati la data: non presentarsi può farti perdere la causa.',
        'Vai subito da un avvocato. Se hai un reddito basso puoi avere l\'avvocato gratis (patrocinio a spese dello Stato).',
        'Attenzione alle lettere di "recupero crediti": controlla che il debito sia vero e non vecchio prima di pagare.'
      ], dove: ['avvocato', 'consumatori'], lettere: ['spiegazioni', 'rateizzazione', 'copia'] },

    { id: 'banca', nome: 'documento della banca o della finanziaria', min: 2, peso: 3,
      re: /(estratto conto|saldo contabile|saldo disponibile|\btaeg\b|\btan\b|mutuo|finanziamento|prestito personale|rata del prestito|carta di credito|bonifico|addebito sdd|commissioni)/gi,
      consigli: ['Controlla movimenti, commissioni e rate.', 'TAN è il tasso di interesse, TAEG è il costo totale del prestito con tutte le spese: per confrontare due prestiti guarda il TAEG.', 'Se vedi un addebito che non riconosci, chiama subito la banca e blocca la carta.'],
      dove: ['consumatori'], lettere: ['spiegazioni', 'reclamo', 'rimborso'] },

    { id: 'assicurazione', nome: 'documento dell\'assicurazione', min: 2, peso: 4,
      re: /(polizza|premio assicurativo|rc auto|r\.c\.a|massimale|franchigia|classe di merito|sinistro|scadenza della polizza|attestato di rischio)/gi,
      consigli: ['Guarda il premio da pagare, la scadenza e cosa copre (massimale e franchigia).', 'L\'RC auto non si rinnova da sola: c\'è un periodo di tolleranza di 15 giorni dopo la scadenza.'],
      dove: ['consumatori'], lettere: ['spiegazioni', 'reclamo', 'disdetta'] },

    { id: 'scuola', nome: 'comunicazione della scuola', min: 2, peso: 3,
      re: /(istituto comprensivo|dirigente scolastico|consiglio di classe|scrutinio|pagella|registro elettronico|circolare|uscita didattica|colloqui|iscrizion)/gi,
      consigli: ['Guarda cosa ti chiedono (firmare, pagare, venire a un colloquio) e entro quando.', 'Se non capisci, puoi chiedere un colloquio con l\'insegnante o con la segreteria.'],
      dove: ['comune'], lettere: ['spiegazioni', 'giustificazioni'] },

    { id: 'sanita', nome: 'documento sanitario (referto, ricetta, prenotazione)', min: 2, peso: 3,
      re: /(referto|esame|analisi|valori di riferimento|ricetta|impegnativa|prenotazione|cup\b|ticket|esenzione|ambulatorio|ospedale|azienda sanitaria|ulss|asl)/gi,
      consigli: ['Spiegamelo può spiegare le parole e le date (prenotazione, ticket, scadenza della ricetta), ma non può dire cosa significano i risultati per la tua salute: per quello parla con il tuo medico.', 'Se hai un\'esenzione dal ticket, controlla che il codice sia scritto sulla ricetta.'],
      dove: ['asl'], lettere: ['spiegazioni', 'copia'] },

    { id: 'soggiorno', nome: 'documento per il permesso di soggiorno o la cittadinanza', min: 2, peso: 5,
      re: /(permesso di soggiorno|questura|ufficio immigrazione|cittadinanza|ricevuta di (rinnovo|richiesta)|carta di soggiorno|nulla osta|ricongiungimento|kit postale|prefettura)/gi,
      consigli: ['Segnati bene la data dell\'appuntamento e i documenti da portare.', 'La ricevuta di rinnovo, insieme al vecchio permesso, di solito ti permette di continuare a lavorare mentre aspetti.', 'Per aiuto gratis puoi rivolgerti a un patronato o a uno sportello per stranieri del Comune.'],
      dove: ['patronato', 'sportello_stranieri', 'questura'], lettere: ['spiegazioni', 'proroga', 'copia'] },

    { id: 'raccomandata', nome: 'avviso di raccomandata o di giacenza', min: 2, peso: 4,
      re: /(avviso di giacenza|raccomandata|atto giudiziario|ritiro presso|ufficio postale|compiuta giacenza|\bcad\b|\bcan\b)/gi,
      consigli: ['Ritira la raccomandata presto: dopo un certo tempo vale come se l\'avessi ricevuta, anche se non la ritiri.', 'Il codice sul cartoncino dice spesso chi la manda (per esempio un ufficio pubblico o un tribunale).'],
      dove: ['comune'], lettere: [] },

    { id: 'contratto', nome: 'contratto', min: 3, peso: 2,
      re: /(contratto|le parti|clausol|sottoscritt|recesso|penale|durata|rinnovo automatico|condizioni generali)/gi,
      consigli: ['Prima di firmare controlla durata, costo, rinnovo automatico, come si disdice (recesso) e penali.', 'Per i contratti fatti al telefono, online o fuori dai negozi di solito hai 14 giorni per ripensarci.'],
      dove: ['consumatori'], lettere: ['disdetta', 'spiegazioni', 'reclamo'] }
  ];

  var GENERICO = { id: 'lettera', nome: 'lettera o documento', consigli: ['Cerca chi ti scrive, cosa ti chiede di fare e entro quando.', 'Se ci sono importi da pagare, controlla il totale e la scadenza.', 'Se non sei sicuro, puoi farti aiutare gratis da un CAF, da un patronato o dallo sportello del tuo Comune.'], dove: ['caf', 'patronato', 'comune'], lettere: ['spiegazioni', 'proroga', 'copia'] };

  function riconosci(testo) {
    var t = String(testo), migliore = null;
    TIPI.forEach(function (tipo) {
      var m = t.match(tipo.re), uniche = {};
      (m || []).forEach(function (x) { uniche[x.toLowerCase()] = 1; });
      var n = Object.keys(uniche).length, tot = m ? m.length : 0;
      if (n >= Math.min(tipo.min, 2) && tot >= tipo.min) {
        var punti = n * tipo.peso + tot;
        if (!migliore || punti > migliore.punti) migliore = { tipo: tipo, punti: punti };
      }
    });
    return migliore ? migliore.tipo : GENERICO;
  }

  // ---------- Informazioni generali da qualsiasi documento ----------
  var OBBLIGO = /(deve|dovr[aà]|dovete|si invita|la invitiamo|è tenut|e' tenut|siete tenut|occorre|è necessario|bisogna|entro il|entro e non oltre|pena|a pena di|dovuto|si richiede|è richiest|presentarsi|presentare|inviare|trasmettere|pagare|versare|restituire|firmare|comunicare)/i;
  function frasi(testo) {
    var out = [];
    String(testo).split(/\n\s*\n|\r?\n(?=[A-ZÀ-Ü0-9•\-])/).forEach(function (blocco) {
      blocco.replace(/\s+/g, ' ').split(/(?<=[.;!?])\s+(?=[A-ZÀ-Ü0-9"«(])/).forEach(function (s) { s = s.trim(); if (s.length > 15 && s.length < 400) out.push(s); });
    });
    return out;
  }
  function estraiGenerale(testo) {
    var t = String(testo), righe = t.split(/\r?\n/).map(function (r) { return r.trim(); }).filter(Boolean);
    var out = { mittente: null, oggetto: null, importanti: [], codici: [], date: [] };
    // mittente: prime righe con parole tipiche di enti o aziende
    for (var i = 0; i < Math.min(righe.length, 8); i++) {
      if (/(comune|agenzia|inps|ministero|prefettura|questura|polizia|tribunale|azienda|s\.?p\.?a|s\.?r\.?l|istituto|ufficio|direzione|regione|provincia|banca|poste|enel|hera|a2a|acea|iren|tim|vodafone|wind|iliad|fastweb|ulss|asl|scuola|universit|condominio|studio)/i.test(righe[i])) { out.mittente = righe[i].slice(0, 140); break; }
    }
    var mO = t.match(/oggetto\s*[:\-]\s*([^\n]{3,200})/i);
    if (mO) out.oggetto = mO[1].trim();
    var visti = {};
    frasi(t).forEach(function (f) {
      if (OBBLIGO.test(f) && !visti[f] && out.importanti.length < 8) { visti[f] = 1; out.importanti.push(f); }
    });
    var reC = /((?:cartella(?: di pagamento)?|verbale(?: d[ie] [a-zàèéìòù]+){0,3}|fattura|pratica|domanda|protocollo|contratto|avviso|codice (?:avviso|cliente|utente|fiscale ente)|numero (?:cliente|utenza))\s*(?:n\.?|nr\.?|numero|n°|°)?\s*[:.]?\s*)([A-Z0-9][A-Z0-9\/.\-]{3,39})/gi, c;
    while ((c = reC.exec(t)) && out.codici.length < 8) { if (/\d/.test(c[2])) out.codici.push({ nome: c[1].replace(/[\s:.]+$/, '').replace(/\s+(n|nr|n°|numero)$/i, '').replace(/\s+/g, ' ').trim(), valore: c[2] }); }
    var reP = /\b(POD|PDR|IUV)\s*[:.]?\s*([A-Z0-9]{8,30})/g;
    while ((c = reP.exec(t)) && out.codici.length < 10) out.codici.push({ nome: c[1], valore: c[2] });
    return out;
  }

  // ---------- Verbale di invalidità ----------
  function invalidita(testo) {
    var t = String(testo).replace(/\s+/g, ' '), r = {};
    var p = t.match(/(\d{2,3})\s*%/g);
    var pInv = t.match(/(?:capacit[aà] lavorativa|invalidit[aà])[^%]{0,80}?(\d{2,3})\s*%/i) || t.match(/(\d{2,3})\s*%[^.]{0,60}invalid/i);
    if (pInv) r.percentuale = +pInv[1]; else if (p && p.length === 1) r.percentuale = parseInt(p[0], 10);
    if (/invalido\s+totale|totale e permanente inabilit|inabile al 100|100\s*%/i.test(t)) r.percentuale = r.percentuale || 100;
    var m104 = t.match(/art(?:icolo|\.)?\s*3\s*,?\s*comma\s*([13])/i);
    if (m104) r.comma104 = +m104[1];
    if (/handicap\s+(in\s+situazione\s+di\s+)?gravit|situazione di gravit/i.test(t)) r.comma104 = 3;
    if (/non\s+(ha\s+)?diritto\s+all'?indennit[aà] di accompagnamento|accompagnamento:\s*no/i.test(t)) r.accompagnamento = false;
    else if (/(ha\s+)?diritto\s+all'?indennit[aà] di accompagnamento|impossibilit[aà] a deambulare|necessit[aà] di assistenza continua|accompagnamento:\s*s[iì]/i.test(t)) r.accompagnamento = true;
    var mRev = t.match(/(?:rivedibil\w*|revisione)[^.]{0,60}?(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+\d{4})/i);
    if (mRev) r.revisione = mRev[1]; else if (/non\s+rivedibil|permanente/i.test(t)) r.revisione = 'non rivedibile';
    if (/collocamento mirato|legge\s*68|l\.\s*68/i.test(t)) r.legge68 = true;
    var cosa = [];
    var x = r.percentuale;
    if (x != null) {
      if (x >= 34) cosa.push('protesi e ausili gratuiti (dal 34%)');
      if (x >= 46) cosa.push('iscrizione alle liste del collocamento mirato per il lavoro (dal 46%)');
      if (x >= 67) cosa.push('esenzione dal ticket sanitario (dal 67%)');
      if (x >= 74 && x < 100) cosa.push('assegno mensile se hai tra 18 e 67 anni e un reddito basso (dal 74%)');
      if (x >= 100) cosa.push('pensione di inabilità se hai tra 18 e 67 anni e un reddito basso (al 100%)');
    }
    if (r.accompagnamento) cosa.push('indennità di accompagnamento (non dipende dal reddito)');
    if (r.comma104 === 3) cosa.push('legge 104 con gravità: permessi dal lavoro (3 giorni al mese) per te o per un familiare, e altre agevolazioni');
    else if (r.comma104 === 1) cosa.push('legge 104 senza gravità: alcune agevolazioni, ma non i permessi di 3 giorni al mese');
    r.cosaSpetta = cosa;
    return r;
  }

  root.SpiegameloTipi = { TIPI: TIPI, GENERICO: GENERICO, DOVE: D, LETTERE: L, riconosci: riconosci, estraiGenerale: estraiGenerale, invalidita: invalidita };
})(typeof window !== 'undefined' ? window : this);
