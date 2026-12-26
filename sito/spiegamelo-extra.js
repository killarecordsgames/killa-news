/* Spiegamelo – minimi dei contratti, ferie/permessi/TFR e guide "Cosa fare se…".
   Tutto funziona nel browser: nessun dato viene inviato. */
(function (root) {
  'use strict';

  // Minimi mensili lordi (o orari) per livello. Valori aggiornati a dicembre 2026.
  // "cosa" spiega quali voci della busta vanno sommate per il confronto.
  var CONTRATTI = [
    { id: 'commercio', mensilita: 14, nome: 'Commercio e terziario (Confcommercio o Confesercenti)', dal: '1 novembre 2026', unita: 'mese',
      cosa: 'paga base + contingenza + EDR (senza scatti, superminimo e terzo elemento)',
      livelli: [['Quadro', 3044.98], ['1° livello', 2558.80], ['2° livello', 2280.93], ['3° livello', 2022.31], ['4° livello', 1816.68], ['5° livello', 1689.63], ['6° livello', 1568.09], ['7° livello', 1420.20], ['Operatori di vendita 1ª categoria', 1750.08], ['Operatori di vendita 2ª categoria', 1548.81]] },
    { id: 'metalmeccanici', mensilita: 13, nome: 'Metalmeccanici industria (Federmeccanica)', dal: '1 giugno 2026', unita: 'mese',
      cosa: 'minimo tabellare (paga base) del tuo livello, senza scatti e superminimo',
      livelli: [['D1 (ex 2° livello)', 1784.94], ['D2 (ex 3° livello)', 1979.37], ['C1 (ex 3° super)', 2022.12], ['C2 (ex 4° livello)', 2064.88], ['C3 (ex 5° livello)', 2211.43], ['B1 (ex 5° super)', 2370.33], ['B2 (ex 6° livello)', 2542.98], ['B3 (ex 7° livello)', 2838.99], ['A1 (ex 8° livello, quadri)', 2907.01]] },
    { id: 'pulizie', mensilita: 14, nome: 'Pulizie e multiservizi (Fise, Legacoop, Confcooperative)', dal: '1 maggio 2026 (da ottobre 2026 sono un po\' più alti)', unita: 'mese',
      cosa: 'paga base + contingenza + EDR (senza scatti e superminimo)',
      livelli: [['Quadro', 2292.29], ['7° livello', 2117.57], ['6° livello', 1898.69], ['5° livello', 1625.99], ['4° livello', 1530.93], ['3° livello', 1450.49], ['2° livello (addetto alle pulizie)', 1378.50], ['1° livello', 1306.72]] },
    { id: 'pubblici', mensilita: 14, nome: 'Bar, ristoranti, mense (Pubblici esercizi Fipe)', dal: '1 giugno 2026', unita: 'mese',
      cosa: 'paga base + contingenza (senza scatti, superminimo e terzo elemento)',
      livelli: [['Quadro A', 2462.96], ['Quadro B', 2271.62], ['1° livello', 2107.66], ['2° livello', 1916.32], ['3° livello', 1800.74], ['4° livello (es. cameriere)', 1692.69], ['5° livello (es. barista)', 1580.08], ['6° livello super', 1514.82], ['6° livello', 1491.58], ['7° livello', 1390.20]] },
    { id: 'alberghi', mensilita: 14, nome: 'Alberghi e campeggi (Turismo Federalberghi)', dal: 'maggio 2026', unita: 'mese',
      cosa: 'paga base conglobata (senza scatti, superminimo e terzo elemento)',
      livelli: [['Quadro A', 2416.82], ['Quadro B', 2237.53], ['1° livello', 2084.71], ['2° livello', 1905.40], ['3° livello', 1797.04], ['4° livello', 1695.69], ['5° livello', 1590.27], ['6° livello super', 1529.13], ['6° livello', 1507.45], ['7° livello', 1412.60]] },
    { id: 'callcenter', mensilita: 13, nome: 'Call center e centralinisti (Telecomunicazioni CRM/BPO)', dal: '1 aprile 2026', unita: 'mese',
      cosa: 'paga base + contingenza + terzo elemento (senza scatti e superminimo)',
      livelli: [['1° livello', 1345.28], ['2° livello (es. operatore telefonico)', 1496.31], ['3° livello', 1630.14], ['4° livello', 1760.82]] },
    { id: 'telco', mensilita: 13, nome: 'Telecomunicazioni (tecnici e impiegati delle aziende telefoniche)', dal: '1 gennaio 2026 (da dicembre 2026 sono un po\' più alti)', unita: 'mese',
      cosa: 'minimo conglobato TEM (minimo, contingenza, EDR ed ERS), senza scatti e superminimo',
      livelli: [['A1 (ex 1° livello)', 1399.68], ['A2 (ex 2° livello)', 1560.50], ['B1 (ex 3° livello)', 1702.98], ['B2 (ex 4° livello)', 1841.94], ['C1 (ex 5° livello)', 1988.73], ['C2 (ex 5° super)', 2056.60], ['C3 (ex 6° livello)', 2317.44], ['C4 (ex 7° livello)', 2542.92], ['D1 (quadri)', 2542.92]] },
    { id: 'sanitapubblica', mensilita: 13, nome: 'Sanità pubblica (ospedali e ASL, personale non medico)', dal: '1 gennaio 2024 (il nuovo contratto 2025-2027 non è ancora definitivo)', unita: 'mese',
      cosa: 'stipendio tabellare della prima fascia della tua area, senza indennità e fasce in più',
      livelli: [['Area del personale di supporto', 1701.59], ['Area degli operatori (es. OSS)', 1795.45], ['Area degli assistenti', 1913.48], ['Area dei professionisti della salute e dei funzionari (es. infermieri)', 2076.58], ['Area di elevata qualificazione', 2886.21]] },
    { id: 'sanitaprivata', mensilita: 13, nome: 'Sanità privata: cliniche e RSA (AIOP-ARIS, personale non medico)', dal: '1 luglio 2020 (il contratto è in attesa di rinnovo)', unita: 'mese',
      cosa: 'minimo tabellare, senza indennità professionale, scatti e maggiorazioni',
      livelli: [['A', 1467.45], ['A1', 1506.44], ['A2', 1544.35], ['A3', 1566.67], ['A4', 1592.19], ['B', 1579.86], ['B1', 1624.54], ['B2', 1669.36], ['B3', 1697.76], ['B4', 1733.54], ['C', 1803.61], ['C1', 1857.14], ['C2', 1921.25], ['C3', 1984.10], ['C4', 2076.38], ['D', 1953.87], ['D1', 2022.94], ['D2', 2084.77], ['D3', 2147.12], ['D4', 2209.98], ['DS', 2101.08], ['DS1', 2180.26], ['DS2', 2261.56], ['DS3', 2345.38], ['DS4', 2418.05], ['E', 2410.22], ['E1', 2936.33], ['E2', 3554.39]] },
    { id: 'coopsociali', mensilita: 14, nome: 'Cooperative sociali (OSS, educatori, assistenza)', dal: '1 ottobre 2025', unita: 'mese',
      cosa: 'minimo conglobato, senza scatti, indennità di turno e assegni personali',
      livelli: [['A1 (es. ausiliario)', 1359.85], ['A2', 1372.53], ['B1 (es. operatore generico)', 1436.79], ['C1 (es. OSS)', 1545.21], ['C2', 1591.06], ['C3', 1637.57], ['D1', 1637.57], ['D2 (es. educatore professionale, infermiere)', 1727.83], ['D3', 1839.15], ['E1', 1839.15], ['E2', 1985.42], ['F1', 2192.54], ['F2', 2504.09]] },
    { id: 'studi', mensilita: 13, nome: 'Studi professionali (avvocati, commercialisti, medici, architetti)', dal: '1 dicembre 2026', unita: 'mese',
      cosa: 'minimo tabellare, senza scatti e superminimo',
      livelli: [['5° livello', 1502.19], ['4° livello', 1614.12], ['4° livello super', 1674.10], ['3° livello', 1726.37], ['3° livello super', 1742.20], ['2° livello', 1878.26], ['1° livello', 2156.38], ['Quadro', 2436.76]] },
    { id: 'logistica', mensilita: 14, nome: 'Logistica, trasporto merci e magazzini (anche autisti)', dal: '1 gennaio 2026', unita: 'mese',
      cosa: 'minimo tabellare + EPA (elemento professionale d\'area), senza scatti e trasferte',
      livelli: [['6° livello', 1648.74], ['5° livello', 1761.64], ['4° livello junior', 1802.92], ['4° livello', 1850.23], ['3° livello', 1946.84], ['3° livello super', 2000.37], ['2° livello', 2218.22], ['1° livello', 2411.46], ['Quadro', 2574.98], ['Personale viaggiante G1', 1876.08], ['Personale viaggiante H1', 1885.20], ['Personale viaggiante D2', 1945.68], ['Personale viaggiante E2', 1946.91], ['Personale viaggiante F2', 1948.09], ['Personale viaggiante A3', 2002.47], ['Personale viaggiante B3', 2010.37], ['Personale viaggiante C3', 2021.61]] },
    { id: 'gpg', mensilita: 14, nome: 'Vigilanza privata: guardie giurate', dal: '1 dicembre 2026', unita: 'mese',
      cosa: 'paga base conglobata, senza scatti e indennità',
      livelli: [['6° livello', 1350.44], ['5° livello', 1450.44], ['4° livello', 1528.88], ['3° livello', 1723.31], ['2° livello', 1946.09], ['1° livello', 2086.89], ['Quadro', 2434.74]] },
    { id: 'fiduciari', mensilita: 14, nome: 'Portierato, reception e controllo accessi (servizi fiduciari)', dal: '1 dicembre 2026', unita: 'mese',
      cosa: 'paga base conglobata, senza scatti e indennità',
      livelli: [['E', 1207.14], ['D', 1300.00], ['C', 1556.29], ['B', 1849.18], ['A', 2032.24]] },
    { id: 'alimentari', mensilita: 14, nome: 'Industria alimentare (Federalimentare)', dal: '1 gennaio 2026', unita: 'mese',
      cosa: 'paga base + contingenza + EDR, senza scatti e superminimo',
      livelli: [['6° livello', 1730.38], ['5° livello', 1853.19], ['4° livello', 1975.97], ['3° livello', 2098.81], ['3° livello A', 2283.00], ['2° livello', 2528.64], ['1° livello', 2958.43], ['1° livello super', 3326.90], ['1° livello super (quadro)', 3426.90]] },
    { id: 'colfconv', mensilita: 13, nome: 'Colf e badanti che vivono con la famiglia (conviventi)', dal: '1 gennaio 2026', unita: 'mese',
      cosa: 'retribuzione minima mensile (senza vitto e alloggio)',
      livelli: [['A', 908.10], ['A super', 958.55], ['B', 983.16], ['B super', 1053.39], ['C', 1123.63], ['C super', 1193.84], ['D', 1404.51], ['D super', 1474.73]] },
    { id: 'colfore', mensilita: 13, nome: 'Colf e badanti pagati a ore (non conviventi)', dal: '1 gennaio 2026', unita: 'ora',
      cosa: 'paga oraria',
      livelli: [['A', 6.51], ['A super', 6.76], ['B', 7.01], ['B super', 7.45], ['C', 7.86], ['C super', 8.30], ['D', 9.57], ['D super', 9.97]] }
  ];

  // Dalla busta: quanto risulta di paga minima (paga base + contingenza + EDR/terzo elemento)
  function pagaMinimaBusta(a) {
    if (!a || !a.voci) return null;
    var tot = 0, trovato = false, oraria = null;
    a.voci.forEach(function (v) {
      var d = (v.descrizione || '') + ' ' + (v.nome || '');
      if (!/paga\s+base|stipendio\s+base|minimo\s+(contrattual|tabellar)|retribuzione\s+(base|ordinaria|tabellare)|contingenza|\be\.?d\.?r\b|elemento\s+distinto|terzo\s+elemento|paga\s+oraria/i.test(d)) return;
      if (v.tipo !== 'competenza') return;
      if (/paga\s+oraria/i.test(d) || (v.base && v.base < 30)) { if (v.base) oraria = v.base; return; }
      var val = v.base && v.base >= 50 ? v.base : v.importo;
      if (val > 0) { tot += val; trovato = true; }
    });
    return { mensile: trovato ? Math.round(tot * 100) / 100 : null, oraria: oraria };
  }

  // ---------- Ferie, permessi, ROL e TFR ----------
  function num(t) { var s = String(t).replace(/\./g, '').replace(',', '.'); return parseFloat(s); }
  function numeriIn(s) { return (s.match(/-?\d{1,3}(?:\.\d{3})+,\d+|-?\d+,\d+|-?\d+(?:\.\d+)?/g) || []).map(num).filter(function (n) { return !isNaN(n); }); }
  var NOMI_RATEI = [
    [/^\s*(\d+\s+)?ferie/i, 'Ferie'],
    [/^\s*(\d+\s+)?(r\.?o\.?l\.?\b|riduzione\s+(dell'?\s*)?orario)/i, 'ROL (riduzione orario)'],
    [/^\s*(\d+\s+)?(ex[\s.-]*fest|festivit[aà]\s+sopp)/i, 'Ex festività'],
    [/^\s*(\d+\s+)?banca\s+ore/i, 'Banca ore'],
    [/^\s*(\d+\s+)?perm/i, 'Permessi']
  ];
  function nomeRateo(t) { for (var i = 0; i < NOMI_RATEI.length; i++) if (NOMI_RATEI[i][0].test(t)) return NOMI_RATEI[i][1]; return null; }

  function ferieTfr(testo) {
    var righe = String(testo || '').split(/\r?\n/), ratei = [], visti = {}, tfrMese = null, tfrFondo = null;
    for (var i = 0; i < righe.length; i++) {
      var r = righe[i];
      // Intestazione di tabella: maturato / goduto / saldo
      if (/matur|spettan/i.test(r) && /godut|fruit|usufr|utilizz/i.test(r)) {
        var col = [], low = r.toLowerCase();
        [[/res(iduo|\.)?\s*(a\.?\s*p\.?|anno\s+prec|prec)|precedent/i, 'prima'], [/matur|spettan/i, 'maturate'], [/godut|fruit|usufr|utilizz/i, 'godute'], [/saldo|residu[oie](?!\s*(a\.?\s*p|anno|prec))|da\s+godere/i, 'saldo']].forEach(function (c) {
          var m = low.match(c[0]); if (m) col.push({ k: c[1], pos: m.index });
        });
        col.sort(function (x, y) { return x.pos - y.pos; });
        // se "residuo" compare due volte (anno precedente e finale), l'ultimo è il saldo
        for (var j = i + 1; j < Math.min(righe.length, i + 8); j++) {
          var nome = nomeRateo(righe[j]);
          if (!nome) continue;
          var n = numeriIn(righe[j].replace(/^\s*\d+\s+/, ''));
          if (!n.length) continue;
          var o = { nome: nome };
          var usa = n.slice(-col.length), off = col.length - usa.length;
          usa.forEach(function (val, q) { o[col[q + off].k] = val; });
          if (o.saldo == null && o.maturate != null && o.godute != null) o.saldo = Math.round(((o.prima || 0) + o.maturate - o.godute) * 100) / 100;
          if (!visti[nome]) { ratei.push(o); visti[nome] = 1; }
        }
      }
      // Forma breve: "Ferie residue 5,17" / "Saldo permessi: 12,00"
      var m1 = r.match(/(ferie|permessi|rol|ex\s*festivit[aà])[^\n\d]{0,25}(residu[eio]|saldo|da\s+godere|spettanti)\s*:?\s*(-?\d+(?:,\d+)?)/i) ||
        r.match(/(?:residu[eio]|saldo)\s+(ferie|permessi|rol|ex\s*festivit[aà])\s*:?\s*(-?\d+(?:,\d+)?)/i);
      if (m1) {
        var nm = nomeRateo(m1[1]) || 'Ferie', val1 = num(m1[m1.length - 1]);
        if (!visti[nm] && !isNaN(val1)) { ratei.push({ nome: nm, saldo: val1 }); visti[nm] = 1; }
      }
      if (/tfr|trattamento\s+di\s+fine\s+rapporto/i.test(r)) {
        var nn = numeriIn(r).filter(function (x) { return Math.abs(x) >= 1 && !(x > 1900 && x < 2100 && Math.round(x) === x); });
        if (!nn.length) continue;
        var ultimo = nn[nn.length - 1];
        if (/fondo|progressiv|accantonat|al\s+31|totale|maturato\s+al|complessiv|in\s+azienda/i.test(r) && !/mese|mensile/i.test(r)) { if (tfrFondo == null) tfrFondo = ultimo; }
        else if (/mese|mensile|quota|matur|accanton/i.test(r) && !/fondo\s+pension|previdenza|a\s+fondo/i.test(r)) { if (tfrMese == null) tfrMese = ultimo; }
      }
    }
    return { ratei: ratei, tfrMese: tfrMese, tfrFondo: tfrFondo };
  }

  // ---------- Guide "Cosa fare se…" (informazioni generali, aggiornate a dicembre 2026) ----------
  var GUIDE = [
    { id: 'multa', titolo: 'Mi è arrivata una multa', passi: [
      'Guarda la data in cui l\'hai ricevuta: da quel giorno partono tutte le scadenze.',
      'Se paghi entro 5 giorni, di solito hai uno sconto del 30 per cento (non vale per le multe più gravi, per esempio quelle con sospensione della patente).',
      'Se paghi entro 60 giorni paghi la cifra normale. Dopo, l\'importo cresce molto.',
      'Se pensi che la multa sia sbagliata puoi fare ricorso: al Prefetto entro 60 giorni (gratis) oppure al Giudice di pace entro 30 giorni (si paga un contributo). Se fai ricorso, non pagare: pagare vuol dire accettare la multa.',
      'Se la multa chiede di comunicare chi guidava, fallo entro 60 giorni: se non lo fai arriva un\'altra multa.'
    ], aiuto: 'Associazioni dei consumatori, un avvocato, oppure l\'ufficio della Polizia locale che ha fatto la multa per le informazioni.', link: [['Sito della Polizia di Stato', 'https://www.poliziadistato.it']] },
    { id: 'cartella', titolo: 'Mi è arrivata una cartella esattoriale', passi: [
      'Leggi da dove viene il debito: tasse, multe, contributi INPS, bollo auto. Cambia molto chi devi contattare.',
      'Hai 60 giorni per pagare senza interessi in più.',
      'Se non puoi pagare tutto, puoi chiedere di pagare a rate sul sito dell\'Agenzia delle Entrate-Riscossione. Per le cifre più piccole basta fare la richiesta online.',
      'Controlla se il debito è vecchio: dopo alcuni anni alcuni debiti non si possono più chiedere (si dice "prescrizione"). Per esempio il bollo auto dopo 3 anni, le multe dopo 5.',
      'Se la cartella è sbagliata (debito già pagato, non tuo, troppo vecchio) puoi chiedere di sospenderla online. Per fare ricorso i tempi cambiano: 60 giorni per le tasse, 40 per i contributi INPS, 30 per le multe.'
    ], aiuto: 'CAF, patronato o un commercialista. Per i contributi INPS anche il patronato.', link: [['Agenzia delle Entrate-Riscossione', 'https://www.agenziaentrateriscossione.gov.it']] },
    { id: 'invalidita', titolo: 'L\'invalidità è stata respinta o la percentuale è troppo bassa', passi: [
      'Leggi bene il verbale: percentuale, legge 104, accompagnamento e data di revisione.',
      'Se non sei d\'accordo puoi fare ricorso entro 6 mesi da quando hai ricevuto il verbale. Si chiama "accertamento tecnico preventivo" e si fa davanti al giudice.',
      'Serve un avvocato o un patronato: prepara il verbale, i certificati medici e gli esami più recenti.',
      'Se la tua salute è peggiorata puoi anche fare una nuova domanda (aggravamento) con un nuovo certificato del medico.'
    ], aiuto: 'Patronati (ACLI, INCA, INAS e altri) gratis, associazioni come UICI e ANMIL.', link: [['INPS – invalidità civile', 'https://www.inps.it']] },
    { id: 'stipendio', titolo: 'Non mi pagano lo stipendio', passi: [
      'Tieni tutte le buste paga, il contratto e i messaggi con il datore di lavoro.',
      'Chiedi il pagamento per iscritto, meglio con PEC o raccomandata con ricevuta di ritorno.',
      'Rivolgiti a un sindacato o a un patronato: possono scrivere loro all\'azienda.',
      'Puoi chiedere aiuto all\'Ispettorato del lavoro, che può chiamare l\'azienda per un accordo.',
      'Se non paga ancora, con un avvocato si può chiedere al giudice un ordine di pagamento. Di solito hai 5 anni di tempo per chiedere gli stipendi non pagati.',
      'Se l\'azienda chiude o fallisce, il TFR e le ultime mensilità può pagarli il Fondo di garanzia dell\'INPS.'
    ], aiuto: 'Sindacati, patronati, Ispettorato territoriale del lavoro.', link: [['Ispettorato Nazionale del Lavoro', 'https://www.ispettorato.gov.it']] },
    { id: 'licenziamento', titolo: 'Mi hanno licenziato', passi: [
      'Il licenziamento deve essere scritto e dire il motivo. Segna il giorno in cui l\'hai ricevuto.',
      'Se pensi che sia ingiusto, devi contestarlo per iscritto entro 60 giorni. Poi ci sono 180 giorni per andare dal giudice.',
      'Chiedi subito l\'ultima busta paga, il TFR e il conteggio delle ferie non godute.',
      'Fai domanda di NASpI (la disoccupazione) all\'INPS entro 68 giorni dalla fine del lavoro.'
    ], aiuto: 'Sindacato, patronato o avvocato del lavoro. La domanda NASpI si fa gratis al patronato.', link: [['INPS – NASpI', 'https://www.inps.it']] },
    { id: 'bolletta', titolo: 'La bolletta è troppo alta', passi: [
      'Controlla se i consumi sono "stimati" o "effettivi" e se c\'è un conguaglio di mesi passati.',
      'Fai una foto al contatore con la data: è la tua prova.',
      'Manda un reclamo scritto al fornitore (lo trovi in bolletta): deve risponderti entro 30 giorni.',
      'Per luce, gas e acqua di casa, i consumi più vecchi di 2 anni di solito non si devono pagare, se il ritardo non è colpa tua.',
      'Se la risposta non ti va bene puoi usare gratis il Servizio di conciliazione dell\'ARERA, online.',
      'Se non riesci a pagare, chiedi la rateizzazione e informati sul bonus sociale (dipende dall\'ISEE).'
    ], aiuto: 'Associazioni dei consumatori, sportello del Comune.', link: [['ARERA – Sportello per il consumatore', 'https://www.arera.it']] },
    { id: 'inps', titolo: 'L\'INPS mi chiede indietro dei soldi', passi: [
      'Leggi il motivo: per esempio un assegno o una pensione pagati in più.',
      'Se pensi che sia sbagliato, puoi fare ricorso all\'INPS, di solito entro 90 giorni, anche online o tramite patronato.',
      'Se è giusto ma non puoi pagare tutto insieme, puoi chiedere di restituire a rate.',
      'Non ignorare la lettera: dopo, il debito può diventare una cartella.'
    ], aiuto: 'Patronato (gratis).', link: [['INPS', 'https://www.inps.it']] },
    { id: 'accertamento', titolo: 'L\'Agenzia delle Entrate mi contesta le tasse', passi: [
      'Se è una "comunicazione" (avviso bonario), di solito si sistema pagando o mandando i documenti: se paghi entro 30 o 60 giorni le sanzioni sono più basse.',
      'Se è un "avviso di accertamento", hai 60 giorni per fare ricorso o per chiedere un incontro per un accordo (accertamento con adesione).',
      'Raccogli ricevute, scontrini e dichiarazioni degli anni indicati.'
    ], aiuto: 'CAF o commercialista.', link: [['Agenzia delle Entrate', 'https://www.agenziaentrate.gov.it']] },
    { id: 'sfratto', titolo: 'Mi è arrivato uno sfratto', passi: [
      'Guarda la data dell\'udienza in tribunale: è molto importante andarci, meglio con un avvocato.',
      'Se lo sfratto è per affitti non pagati, in udienza puoi chiedere tempo per pagare il debito (fino a 90 giorni) ed evitare lo sfratto.',
      'Se hai perso il lavoro o il reddito, chiedi al Comune del fondo per la "morosità incolpevole".',
      'Se non puoi pagare un avvocato, puoi chiedere il gratuito patrocinio (avvocato pagato dallo Stato) se hai un reddito basso.'
    ], aiuto: 'Sindacati inquilini (SUNIA, SICET, UNIAT), servizi sociali del Comune.', link: [] },
    { id: 'dimissioni', titolo: 'Voglio dare le dimissioni', passi: [
      'Le dimissioni si danno online, sul sito del Ministero del Lavoro (serve SPID o CIE), oppure gratis tramite patronato o sindacato.',
      'Controlla nel contratto quanti giorni di preavviso devi dare: se non li rispetti possono toglierti dei soldi.',
      'Se ti dimetti per "giusta causa" (per esempio stipendi non pagati) non devi dare il preavviso e puoi avere la NASpI.'
    ], aiuto: 'Patronato o sindacato.', link: [['Ministero del Lavoro', 'https://www.lavoro.gov.it']] },
    { id: 'soggiorno', titolo: 'Devo rinnovare il permesso di soggiorno', passi: [
      'Chiedi il rinnovo prima che scada: se lo chiedi più di 60 giorni dopo la scadenza può esserti rifiutato.',
      'Il modulo (kit) si prende agli uffici postali con lo Sportello Amico, oppure lo compila gratis un patronato.',
      'Tieni la ricevuta della Posta: insieme al permesso scaduto ti permette di lavorare mentre aspetti.'
    ], aiuto: 'Patronati, sportelli per stranieri del Comune, associazioni.', link: [['Portale Immigrazione', 'https://www.portaleimmigrazione.it']] }
  ];

  // ---------- Tredicesima e quattordicesima ----------
  function controlloMensilita(a, pagaMensile) {
    var out = [];
    if (!a || !a.voci) return out;
    var mese = String(a.periodo || '').split(' ')[0];
    function trova(re) { return a.voci.filter(function (v) { return re.test((v.descrizione || '') + ' ' + (v.nome || '')) && v.tipo !== 'info'; }); }
    var t13 = trova(/tredicesim|gratifica\s+natalizia|\b13\s*\^?\s*(ma|a|mensilit)/i).filter(function (v) { return !/rate[oi]/i.test(v.descrizione || ''); });
    var t14 = trova(/quattordicesim|\b14\s*\^?\s*(ma|a|mensilit)/i).filter(function (v) { return !/rate[oi]/i.test(v.descrizione || ''); });
    var ratei = trova(/rate[oi].*(13|14|tredicesim|quattordicesim)/i);
    function confronto(lista, nome) {
      var imp = lista.reduce(function (s, v) { return s + (v.importo > 0 ? v.importo : 0); }, 0);
      if (!imp) return;
      var msg = 'In questa busta c\'è la ' + nome + ': ' + imp.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' euro.';
      if (pagaMensile && imp < pagaMensile * 0.7) msg += ' È meno di una paga mensile: succede se non hai lavorato tutto l\'anno, se hai avuto assenze non pagate o un part-time. Se hai lavorato tutto l\'anno, chiedi spiegazioni.';
      else if (pagaMensile) msg += ' È circa una paga mensile, come previsto se hai lavorato tutto l\'anno.';
      out.push(msg);
    }
    confronto(t13, 'tredicesima'); confronto(t14, 'quattordicesima');
    if (ratei.length) out.push('Tredicesima o quattordicesima ti vengono pagate un po\' ogni mese (ratei): per questo a dicembre o a luglio non arriva la mensilità intera.');
    if (mese === 'dicembre' && !t13.length && !ratei.length) out.push('È la busta di dicembre ma non ho trovato la tredicesima. A volte è in una busta separata: se non l\'hai ricevuta, chiedi all\'ufficio del personale.');
    if ((mese === 'luglio' || mese === 'giugno') && !t14.length && !ratei.length) out.push('Molti contratti (commercio, bar e ristoranti, alberghi, pulizie, alimentari, logistica, cooperative sociali, vigilanza) pagano la quattordicesima a giugno o luglio. Non l\'ho trovata in questa busta: controlla se il tuo contratto la prevede.');
    return out;
  }

  // Arretrati: differenza mensile per i mesi indicati, comprese le mensilità in più
  function arretrati(diffMensile, mesi, mensilita) {
    var m = Math.min(Math.max(Math.round(mesi), 1), 60);
    var tot = diffMensile * m * ((mensilita || 13) / 12);
    return { mesi: m, totale: Math.round(tot * 100) / 100, mensilita: mensilita || 13 };
  }

  root.SpiegameloExtra = { CONTRATTI: CONTRATTI, controlloMensilita: controlloMensilita, arretrati: arretrati, pagaMinimaBusta: pagaMinimaBusta, ferieTfr: ferieTfr, GUIDE: GUIDE };
})(typeof window !== 'undefined' ? window : this);
