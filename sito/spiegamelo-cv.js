/* Spiegamelo Lavoro – crea il curriculum (Killa Records). Tutto resta nel browser; l'IA è facoltativa. */
(function () {
  'use strict';
  var URL_FN = (window.KILLA_SUPABASE_URL || 'https://srkepkkkwrmutzcecrdw.supabase.co') + '/functions/v1/spiegamelo';
  var CHIAVE = 'spiegamelo-cv';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function annuncia(t) { var a = $('lv-stato'); a.textContent = ''; setTimeout(function () { a.textContent = t; }, 50); }

  var CAMPI = ['nome', 'titolo', 'citta', 'telefono', 'email', 'nascita', 'nazionalita', 'patente', 'link', 'profilo', 'competenze', 'disponibilita', 'comp_com', 'comp_org', 'comp_pro', 'comp_dig'];
  var ID = { nome: 'cv-nome', titolo: 'cv-titolo-prof', citta: 'cv-citta', telefono: 'cv-tel', email: 'cv-email', nascita: 'cv-nascita', nazionalita: 'cv-nazionalita', patente: 'cv-patente', link: 'cv-link', profilo: 'cv-profilo', competenze: 'cv-competenze', disponibilita: 'cv-disponibilita', comp_com: 'cv-comp-com', comp_org: 'cv-comp-org', comp_pro: 'cv-comp-pro', comp_dig: 'cv-comp-dig' };
  var dati = { esperienze: [], studi: [], lingue: [], lingua: 'it', gdpr: true, stile: 'semplice' };

  // ---------- Testi del curriculum nelle varie lingue ----------
  var T = {
    it: { profilo: 'Profilo', esperienze: 'Esperienze di lavoro', studi: 'Istruzione e formazione', lingue: 'Lingue', competenze: 'Competenze', altro: 'Altre informazioni', disponibilita: 'Disponibilità', patente: 'Patente', nascita: 'Data di nascita', nazionalita: 'Nazionalità', oggi: 'oggi', cv: 'Curriculum vitae',
      gdpr: 'Autorizzo il trattamento dei miei dati personali presenti nel curriculum vitae ai sensi del Regolamento UE 2016/679 (GDPR) e del D.Lgs. 196/2003.',
      livelli: { madre: 'Madrelingua', A1: 'A1 – Base', A2: 'A2 – Elementare', B1: 'B1 – Intermedio', B2: 'B2 – Intermedio superiore', C1: 'C1 – Avanzato', C2: 'C2 – Padronanza' } },
    en: { profilo: 'Profile', esperienze: 'Work experience', studi: 'Education and training', lingue: 'Languages', competenze: 'Skills', altro: 'Additional information', disponibilita: 'Availability', patente: 'Driving licence', nascita: 'Date of birth', nazionalita: 'Nationality', oggi: 'present', cv: 'Curriculum vitae',
      gdpr: 'I authorise the processing of the personal data contained in my CV in accordance with Regulation (EU) 2016/679 (GDPR).',
      livelli: { madre: 'Native speaker', A1: 'A1 – Beginner', A2: 'A2 – Elementary', B1: 'B1 – Intermediate', B2: 'B2 – Upper intermediate', C1: 'C1 – Advanced', C2: 'C2 – Proficient' } },
    fr: { profilo: 'Profil', esperienze: 'Expérience professionnelle', studi: 'Formation', lingue: 'Langues', competenze: 'Compétences', altro: 'Informations complémentaires', disponibilita: 'Disponibilité', patente: 'Permis de conduire', nascita: 'Date de naissance', nazionalita: 'Nationalité', oggi: "aujourd'hui", cv: 'Curriculum vitae',
      gdpr: "J'autorise le traitement des données personnelles contenues dans mon CV conformément au Règlement (UE) 2016/679 (RGPD).",
      livelli: { madre: 'Langue maternelle', A1: 'A1 – Débutant', A2: 'A2 – Élémentaire', B1: 'B1 – Intermédiaire', B2: 'B2 – Intermédiaire avancé', C1: 'C1 – Avancé', C2: 'C2 – Maîtrise' } },
    es: { profilo: 'Perfil', esperienze: 'Experiencia laboral', studi: 'Educación y formación', lingue: 'Idiomas', competenze: 'Habilidades', altro: 'Información adicional', disponibilita: 'Disponibilidad', patente: 'Permiso de conducir', nascita: 'Fecha de nacimiento', nazionalita: 'Nacionalidad', oggi: 'actualidad', cv: 'Currículum vítae',
      gdpr: 'Autorizo el tratamiento de los datos personales contenidos en mi currículum conforme al Reglamento (UE) 2016/679 (RGPD).',
      livelli: { madre: 'Lengua materna', A1: 'A1 – Principiante', A2: 'A2 – Elemental', B1: 'B1 – Intermedio', B2: 'B2 – Intermedio alto', C1: 'C1 – Avanzado', C2: 'C2 – Dominio' } },
    ro: { profilo: 'Profil', esperienze: 'Experiență profesională', studi: 'Educație și formare', lingue: 'Limbi străine', competenze: 'Competențe', altro: 'Alte informații', disponibilita: 'Disponibilitate', patente: 'Permis de conducere', nascita: 'Data nașterii', nazionalita: 'Naționalitate', oggi: 'prezent', cv: 'Curriculum vitae',
      gdpr: 'Autorizez prelucrarea datelor personale din CV-ul meu conform Regulamentului (UE) 2016/679 (GDPR).',
      livelli: { madre: 'Limba maternă', A1: 'A1 – Începător', A2: 'A2 – Elementar', B1: 'B1 – Intermediar', B2: 'B2 – Intermediar avansat', C1: 'C1 – Avansat', C2: 'C2 – Experimentat' } },
    ar: { profilo: 'نبذة شخصية', esperienze: 'الخبرة المهنية', studi: 'التعليم والتدريب', lingue: 'اللغات', competenze: 'المهارات', altro: 'معلومات إضافية', disponibilita: 'التوفر', patente: 'رخصة القيادة', nascita: 'تاريخ الميلاد', nazionalita: 'الجنسية', oggi: 'حتى الآن', cv: 'السيرة الذاتية',
      gdpr: 'أوافق على معالجة بياناتي الشخصية الواردة في السيرة الذاتية وفقًا للائحة الاتحاد الأوروبي 2016/679 (GDPR).',
      livelli: { madre: 'اللغة الأم', A1: 'A1 – مبتدئ', A2: 'A2 – أساسي', B1: 'B1 – متوسط', B2: 'B2 – فوق المتوسط', C1: 'C1 – متقدم', C2: 'C2 – إتقان' } }
  };

  var EU = {
    it: { pers: 'Informazioni personali', pos: 'Occupazione desiderata', pres: 'Presentazione', esp: 'Esperienza professionale', istr: 'Istruzione e formazione', comp: 'Competenze personali', madre: 'Lingua madre', altre: 'Altre lingue', compr: 'Comprensione', parl: 'Parlato', scr: 'Produzione scritta', asc: 'Ascolto', let: 'Lettura', inter: 'Interazione', prod: 'Produzione orale', legenda: 'Livelli: A1 e A2: utente base; B1 e B2: utente autonomo; C1 e C2: utente avanzato. Quadro comune europeo di riferimento delle lingue.', com: 'Competenze comunicative', org: 'Competenze organizzative e gestionali', pro: 'Competenze professionali', dig: 'Competenze digitali', pat: 'Patente di guida', ult: 'Ulteriori informazioni', tel: 'Telefono', mail: 'Email', citta: 'Residenza', sito: 'Sito web', tit: 'Formato europeo per il curriculum vitae' },
    en: { pers: 'Personal information', pos: 'Job applied for', pres: 'Personal statement', esp: 'Work experience', istr: 'Education and training', comp: 'Personal skills', madre: 'Mother tongue(s)', altre: 'Other language(s)', compr: 'Understanding', parl: 'Speaking', scr: 'Writing', asc: 'Listening', let: 'Reading', inter: 'Spoken interaction', prod: 'Spoken production', legenda: 'Levels: A1 and A2: basic user; B1 and B2: independent user; C1 and C2: proficient user. Common European Framework of Reference for Languages.', com: 'Communication skills', org: 'Organisational and managerial skills', pro: 'Job-related skills', dig: 'Digital skills', pat: 'Driving licence', ult: 'Additional information', tel: 'Telephone', mail: 'Email', citta: 'Address', sito: 'Website', tit: 'European curriculum vitae format' },
    fr: { pers: 'Informations personnelles', pos: 'Emploi recherché', pres: 'Présentation', esp: 'Expérience professionnelle', istr: 'Éducation et formation', comp: 'Compétences personnelles', madre: 'Langue(s) maternelle(s)', altre: 'Autre(s) langue(s)', compr: 'Comprendre', parl: 'Parler', scr: 'Écrire', asc: 'Écouter', let: 'Lire', inter: 'Prendre part à une conversation', prod: "S'exprimer oralement en continu", legenda: 'Niveaux : A1 et A2 : utilisateur élémentaire ; B1 et B2 : utilisateur indépendant ; C1 et C2 : utilisateur expérimenté. Cadre européen commun de référence pour les langues.', com: 'Compétences en communication', org: 'Compétences organisationnelles et managériales', pro: 'Compétences professionnelles', dig: 'Compétences numériques', pat: 'Permis de conduire', ult: 'Informations complémentaires', tel: 'Téléphone', mail: 'E-mail', citta: 'Adresse', sito: 'Site web', tit: 'Format européen de curriculum vitae' },
    es: { pers: 'Información personal', pos: 'Empleo deseado', pres: 'Presentación', esp: 'Experiencia profesional', istr: 'Educación y formación', comp: 'Competencias personales', madre: 'Lengua(s) materna(s)', altre: 'Otro(s) idioma(s)', compr: 'Comprender', parl: 'Hablar', scr: 'Expresión escrita', asc: 'Comprensión auditiva', let: 'Comprensión de lectura', inter: 'Interacción oral', prod: 'Expresión oral', legenda: 'Niveles: A1 y A2: usuario básico; B1 y B2: usuario independiente; C1 y C2: usuario competente. Marco común europeo de referencia para las lenguas.', com: 'Competencias comunicativas', org: 'Competencias de organización y gestión', pro: 'Competencias profesionales', dig: 'Competencias digitales', pat: 'Permiso de conducir', ult: 'Información adicional', tel: 'Teléfono', mail: 'Correo electrónico', citta: 'Dirección', sito: 'Sitio web', tit: 'Formato europeo de currículum vítae' },
    ro: { pers: 'Informații personale', pos: 'Locul de muncă dorit', pres: 'Prezentare', esp: 'Experiență profesională', istr: 'Educație și formare', comp: 'Competențe personale', madre: 'Limba(i) maternă(e)', altre: 'Alte limbi', compr: 'Înțelegere', parl: 'Vorbire', scr: 'Scriere', asc: 'Ascultare', let: 'Citire', inter: 'Participare la conversație', prod: 'Discurs oral', legenda: 'Niveluri: A1 și A2: utilizator elementar; B1 și B2: utilizator independent; C1 și C2: utilizator experimentat. Cadrul european comun de referință pentru limbi.', com: 'Competențe de comunicare', org: 'Competențe organizaționale și manageriale', pro: 'Competențe dobândite la locul de muncă', dig: 'Competențe digitale', pat: 'Permis de conducere', ult: 'Informații suplimentare', tel: 'Telefon', mail: 'E-mail', citta: 'Adresa', sito: 'Site web', tit: 'Format european de curriculum vitae' },
    ar: { pers: 'المعلومات الشخصية', pos: 'الوظيفة المطلوبة', pres: 'نبذة شخصية', esp: 'الخبرة المهنية', istr: 'التعليم والتدريب', comp: 'المهارات الشخصية', madre: 'اللغة الأم', altre: 'لغات أخرى', compr: 'الفهم', parl: 'التحدث', scr: 'الكتابة', asc: 'الاستماع', let: 'القراءة', inter: 'المحادثة', prod: 'التعبير الشفهي', legenda: 'المستويات: A1 وA2: مستخدم مبتدئ؛ B1 وB2: مستخدم مستقل؛ C1 وC2: مستخدم متمكن. الإطار الأوروبي المرجعي المشترك للغات.', com: 'مهارات التواصل', org: 'المهارات التنظيمية والإدارية', pro: 'المهارات المهنية', dig: 'المهارات الرقمية', pat: 'رخصة القيادة', ult: 'معلومات إضافية', tel: 'الهاتف', mail: 'البريد الإلكتروني', citta: 'العنوان', sito: 'الموقع الإلكتروني', tit: 'النموذج الأوروبي للسيرة الذاتية' }
  };
  var ABILITA = [['asc', 'Ascolto (capire chi parla)'], ['let', 'Lettura'], ['inter', 'Conversazione (parlare con altri)'], ['prod', 'Parlare da solo (raccontare, spiegare)'], ['scr', 'Scrittura']];
  var LINGUA_IA = { it: 'italiano', en: 'inglese', fr: 'francese', es: 'spagnolo', ro: 'rumeno', ar: 'arabo' };
  var LIVELLI_UI = [['madre', 'Madrelingua (la tua lingua)'], ['A1', 'A1 – Base: capisco e dico poche parole'], ['A2', 'A2 – Elementare: frasi semplici di tutti i giorni'], ['B1', 'B1 – Intermedio: mi faccio capire al lavoro'], ['B2', 'B2 – Intermedio superiore: parlo bene'], ['C1', 'C1 – Avanzato: parlo e scrivo molto bene'], ['C2', 'C2 – Padronanza: come un madrelingua']];

  // ---------- Salvataggio nel browser ----------
  function salva() { try { localStorage.setItem(CHIAVE, JSON.stringify(dati)); } catch (e) {} }
  function carica() { try { var x = JSON.parse(localStorage.getItem(CHIAVE) || 'null'); if (x && typeof x === 'object') dati = Object.assign(dati, x); } catch (e) {} }

  // ---------- Sezioni ripetibili ----------
  var MODELLI = {
    esperienze: { box: 'cv-esperienze', nome: 'Esperienza', vuoto: { ruolo: '', azienda: '', citta: '', da: '', a: '', incorso: false, attivita: '' },
      campi: [['ruolo', 'Lavoro o ruolo', 'per esempio: Barista'], ['azienda', 'Azienda o datore di lavoro', ''], ['citta', 'Città', ''], ['da', 'Dal (mese e anno)', 'per esempio: 03/2022'], ['a', 'Al (mese e anno)', 'per esempio: 09/2024']] },
    studi: { box: 'cv-studi', nome: 'Studio o corso', vuoto: { titolo: '', scuola: '', citta: '', da: '', a: '' },
      campi: [['titolo', 'Diploma, laurea o corso', 'per esempio: Diploma alberghiero, Corso HACCP'], ['scuola', 'Scuola o ente', ''], ['citta', 'Città o Paese', ''], ['da', 'Dal (anno)', ''], ['a', 'Al (anno)', '']] },
    lingue: { box: 'cv-lingue', nome: 'Lingua', vuoto: { lingua: '', livello: 'B1' }, campi: [['lingua', 'Lingua', 'per esempio: Italiano, Arabo, Inglese']] }
  };
  function disegna(tipo, fuoco) {
    var M = MODELLI[tipo], box = $(M.box), lista = dati[tipo];
    box.innerHTML = '';
    lista.forEach(function (it, k) {
      var n = k + 1, fs = document.createElement('fieldset'); fs.className = 'cv-blocco';
      var etichetta = M.nome + ' ' + n + (it[M.campi[0][0]] ? ': ' + it[M.campi[0][0]] : '');
      var h = '<legend>' + esc(etichetta) + '</legend><div class="cv-riga">';
      M.campi.forEach(function (c) {
        var id = 'cv-' + tipo + '-' + k + '-' + c[0];
        h += '<p><label for="' + id + '">' + esc(c[1]) + ':</label><br><input id="' + id + '" class="lv-campo" data-tipo="' + tipo + '" data-k="' + k + '" data-c="' + c[0] + '" value="' + esc(it[c[0]]) + '"' + (c[2] ? ' placeholder="' + esc(c[2]) + '"' : '') + '></p>';
      });
      h += '</div>';
      if (tipo === 'esperienze') {
        var idc = 'cv-esp-' + k + '-incorso', ida = 'cv-esp-' + k + '-att';
        h += '<p><label><input type="checkbox" id="' + idc + '" data-tipo="esperienze" data-k="' + k + '" data-c="incorso"' + (it.incorso ? ' checked' : '') + '> Ci lavoro ancora</label></p>' +
          '<p><label for="' + ida + '">Cosa facevi (una cosa per riga):</label></p><textarea id="' + ida + '" class="lv-campo" rows="3" data-tipo="esperienze" data-k="' + k + '" data-c="attivita">' + esc(it.attivita) + '</textarea>' +
          '<p><button type="button" class="sp-btn sec" data-ia="attivita" data-campo="' + ida + '" data-k="' + k + '">Migliora le attività con l\'IA<span class="sr-only">: esperienza ' + n + '</span></button></p>';
      }
      if (tipo === 'lingue') {
        var idl = 'cv-lin-' + k + '-liv';
        h += '<p><label for="' + idl + '">Livello:</label><br><select id="' + idl + '" class="lv-campo" data-tipo="lingue" data-k="' + k + '" data-c="livello">' +
          LIVELLI_UI.map(function (l) { return '<option value="' + l[0] + '"' + (it.livello === l[0] ? ' selected' : '') + '>' + esc(l[1]) + '</option>'; }).join('') + '</select></p>';
        if (it.livello !== 'madre') {
          var idd = 'cv-lin-' + k + '-dett';
          h += '<p><label><input type="checkbox" id="' + idd + '" data-tipo="lingue" data-k="' + k + '" data-c="dettaglio" data-ridisegna="1"' + (it.dettaglio ? ' checked' : '') + '> Livelli diversi per ascolto, lettura, parlato e scrittura (formato europeo)</label></p>';
          if (it.dettaglio) {
            h += '<div class="cv-riga">' + ABILITA.map(function (a) {
              var ida = 'cv-lin-' + k + '-' + a[0], v = it[a[0]] || it.livello;
              return '<p><label for="' + ida + '">' + esc(a[1]) + ':</label><br><select id="' + ida + '" class="lv-campo" data-tipo="lingue" data-k="' + k + '" data-c="' + a[0] + '">' +
                ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map(function (x) { return '<option' + (v === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></p>';
            }).join('') + '</div>';
          }
        }
      }
      h += '<p><button type="button" class="sp-btn sec" data-togli="' + tipo + '" data-k="' + k + '">Togli ' + esc(M.nome.toLowerCase()) + ' ' + n + '</button>' +
        (k > 0 ? ' <button type="button" class="sp-btn sec" data-su="' + tipo + '" data-k="' + k + '">Sposta ' + esc(M.nome.toLowerCase()) + ' ' + n + ' più in alto</button>' : '') + '</p>';
      fs.innerHTML = h;
      box.appendChild(fs);
    });
    if (fuoco != null) { var f = box.querySelectorAll('fieldset')[fuoco]; if (f) { var inp = f.querySelector('input,select,textarea'); if (inp) inp.focus(); } }
  }
  function aggiungi(tipo) {
    dati[tipo].push(Object.assign({}, MODELLI[tipo].vuoto));
    salva(); disegna(tipo, dati[tipo].length - 1);
    annuncia(MODELLI[tipo].nome + ' ' + dati[tipo].length + ' aggiunta. Compila i campi.');
  }

  // ---------- Dal modulo ai dati ----------
  function leggiCampi() { CAMPI.forEach(function (c) { var e = $(ID[c]); if (e) dati[c] = e.value; }); dati.lingua = $('cv-lingua').value; dati.gdpr = $('cv-gdpr').checked; dati.stile = $('cv-stile').value; }
  function scriviCampi() { CAMPI.forEach(function (c) { var e = $(ID[c]); if (e && dati[c] != null) e.value = dati[c]; }); $('cv-lingua').value = dati.lingua || 'it'; $('cv-gdpr').checked = dati.gdpr !== false; $('cv-stile').value = dati.stile || 'semplice'; }

  function righe(t) { return String(t || '').split(/\n+/).map(function (x) { return x.replace(/^[\s•\-–*·]+/, '').trim(); }).filter(Boolean); }
  function periodo(da, a, incorso, L) { da = (da || '').trim(); a = incorso ? L.oggi : (a || '').trim(); return da && a ? da + ' – ' + a : (da || a); }

  function modello() {
    leggiCampi();
    var L = T[dati.lingua] || T.it, sez = [];
    if ((dati.profilo || '').trim()) sez.push({ titolo: L.profilo, testo: dati.profilo.trim() });
    var esp = dati.esperienze.filter(function (e) { return e.ruolo || e.azienda; });
    if (esp.length) sez.push({ titolo: L.esperienze, voci: esp.map(function (e) { return { quando: periodo(e.da, e.a, e.incorso, L), cosa: e.ruolo, dove: [e.azienda, e.citta].filter(Boolean).join(', '), punti: righe(e.attivita) }; }) });
    var stu = dati.studi.filter(function (s) { return s.titolo || s.scuola; });
    if (stu.length) sez.push({ titolo: L.studi, voci: stu.map(function (s) { return { quando: periodo(s.da, s.a, false, L), cosa: s.titolo, dove: [s.scuola, s.citta].filter(Boolean).join(', '), punti: [] }; }) });
    var lin = dati.lingue.filter(function (l) { return l.lingua; });
    if (lin.length) sez.push({ titolo: L.lingue, elenco: lin.map(function (l) { return l.lingua + ': ' + (L.livelli[l.livello] || l.livello); }) });
    var comp = String(dati.competenze || '').split(/[,\n;]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (comp.length) sez.push({ titolo: L.competenze, testo: comp.join(' · ') });
    var altro = [];
    if ((dati.patente || '').trim()) altro.push(L.patente + ': ' + dati.patente.trim());
    if ((dati.disponibilita || '').trim()) altro.push(L.disponibilita + ': ' + dati.disponibilita.trim());
    if (altro.length) sez.push({ titolo: L.altro, elenco: altro });
    var contatti = [dati.citta, dati.telefono, dati.email, dati.link].map(function (x) { return (x || '').trim(); }).filter(Boolean);
    var pers = [];
    if ((dati.nascita || '').trim()) pers.push(L.nascita + ': ' + dati.nascita.trim());
    if ((dati.nazionalita || '').trim()) pers.push(L.nazionalita + ': ' + dati.nazionalita.trim());
    return { L: L, rtl: dati.lingua === 'ar', nome: (dati.nome || '').trim() || '—', titolo: (dati.titolo || '').trim(), contatti: contatti, personali: pers, sezioni: sez, gdpr: dati.gdpr ? L.gdpr : '' };
  }

  function modelloEuropeo() {
    leggiCampi();
    var L = T[dati.lingua] || T.it, E = EU[dati.lingua] || EU.it, blocchi = [];
    function lista(t) { return String(t || '').split(/[,\n;]+/).map(function (x) { return x.trim(); }).filter(Boolean).join(', '); }
    var pers = [];
    if ((dati.citta || '').trim()) pers.push([E.citta, dati.citta.trim()]);
    if ((dati.telefono || '').trim()) pers.push([E.tel, dati.telefono.trim()]);
    if ((dati.email || '').trim()) pers.push([E.mail, dati.email.trim()]);
    if ((dati.link || '').trim()) pers.push([E.sito, dati.link.trim()]);
    if ((dati.nascita || '').trim()) pers.push([L.nascita, dati.nascita.trim()]);
    if ((dati.nazionalita || '').trim()) pers.push([L.nazionalita, dati.nazionalita.trim()]);
    blocchi.push({ titolo: E.pers, righe: [{ et: '', nome: (dati.nome || '').trim() || '—' }].concat(pers.map(function (p) { return { et: p[0], testo: p[1] }; })) });
    if ((dati.titolo || '').trim()) blocchi.push({ titolo: E.pos, righe: [{ et: '', forte: dati.titolo.trim() }] });
    if ((dati.profilo || '').trim()) blocchi.push({ titolo: E.pres, righe: [{ et: '', testo: dati.profilo.trim() }] });
    var esp = dati.esperienze.filter(function (e) { return e.ruolo || e.azienda; });
    if (esp.length) blocchi.push({ titolo: E.esp, righe: esp.map(function (e) { return { et: periodo(e.da, e.a, e.incorso, L), forte: e.ruolo, testo: [e.azienda, e.citta].filter(Boolean).join(', '), punti: righe(e.attivita) }; }) });
    var stu = dati.studi.filter(function (x) { return x.titolo || x.scuola; });
    if (stu.length) blocchi.push({ titolo: E.istr, righe: stu.map(function (x) { return { et: periodo(x.da, x.a, false, L), forte: x.titolo, testo: [x.scuola, x.citta].filter(Boolean).join(', ') }; }) });
    var cr = [], lin = dati.lingue.filter(function (l) { return l.lingua; });
    var madri = lin.filter(function (l) { return l.livello === 'madre'; }).map(function (l) { return l.lingua; });
    if (madri.length) cr.push({ et: E.madre, testo: madri.join(', ') });
    var altre = lin.filter(function (l) { return l.livello !== 'madre'; });
    if (altre.length) cr.push({ et: E.altre, tabella: { E: E, righe: altre.map(function (l) { return [l.lingua].concat(['asc', 'let', 'inter', 'prod', 'scr'].map(function (a) { return l.dettaglio ? (l[a] || l.livello) : l.livello; })); }) } });
    var pro = lista(dati.comp_pro) || lista(dati.competenze);
    [[E.com, lista(dati.comp_com)], [E.org, lista(dati.comp_org)], [E.pro, pro], [E.dig, lista(dati.comp_dig)], [E.pat, (dati.patente || '').trim()]].forEach(function (c) { if (c[1]) cr.push({ et: c[0], testo: c[1] }); });
    if (cr.length) blocchi.push({ titolo: E.comp, righe: cr });
    if ((dati.disponibilita || '').trim()) blocchi.push({ titolo: E.ult, righe: [{ et: L.disponibilita, testo: dati.disponibilita.trim() }] });
    return { europeo: true, L: L, E: E, rtl: dati.lingua === 'ar', nome: (dati.nome || '').trim() || '—', blocchi: blocchi, gdpr: dati.gdpr ? L.gdpr : '' };
  }
  function htmlEuropeo(m) {
    var E = m.E, h = '<p style="font-size:.85em;color:#555;margin:0 0 6px">' + esc(E.tit) + '</p><table style="width:100%;border-collapse:collapse">';
    var tdE = 'style="width:30%;vertical-align:top;text-align:' + (m.rtl ? 'left' : 'right') + ';padding:3px 12px;color:#4c1d95;font-size:.9em"', tdC = 'style="vertical-align:top;padding:3px 12px;border-' + (m.rtl ? 'right' : 'left') + ':2px solid #c4b5fd"';
    m.blocchi.forEach(function (b) {
      h += '<tr><td ' + tdE + '><strong style="text-transform:uppercase;font-size:1em">' + esc(b.titolo) + '</strong></td><td ' + tdC + '></td></tr>';
      b.righe.forEach(function (r) {
        var c = '';
        if (r.nome) c += '<span style="font-size:1.5em;font-weight:bold">' + esc(r.nome) + '</span>';
        if (r.forte) c += '<strong>' + esc(r.forte) + '</strong>' + (r.testo ? '<br>' : '');
        if (r.testo) c += esc(r.testo).replace(/\n/g, '<br>');
        if (r.punti && r.punti.length) c += '<ul style="margin:.2em 0 .2em 1.2em">' + r.punti.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>';
        if (r.tabella) {
          var t = r.tabella;
          c += '<table style="border-collapse:collapse;font-size:.9em;margin:2px 0"><thead><tr><th scope="col"></th><th scope="colgroup" colspan="2" style="border:1px solid #c4b5fd;padding:2px 6px">' + esc(E.compr) + '</th><th scope="colgroup" colspan="2" style="border:1px solid #c4b5fd;padding:2px 6px">' + esc(E.parl) + '</th><th scope="col" rowspan="2" style="border:1px solid #c4b5fd;padding:2px 6px">' + esc(E.scr) + '</th></tr>' +
            '<tr><th scope="col"></th>' + [E.asc, E.let, E.inter, E.prod].map(function (x) { return '<th scope="col" style="border:1px solid #c4b5fd;padding:2px 6px;font-weight:normal">' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
            t.righe.map(function (rr) { return '<tr><th scope="row" style="text-align:' + (m.rtl ? 'right' : 'left') + ';padding:2px 6px">' + esc(rr[0]) + '</th>' + rr.slice(1).map(function (v) { return '<td style="border:1px solid #c4b5fd;padding:2px 6px;text-align:center">' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') +
            '</tbody></table><span style="font-size:.8em;color:#555">' + esc(E.legenda) + '</span>';
        }
        h += '<tr><td ' + tdE + '>' + esc(r.et || '') + '</td><td ' + tdC + '>' + c + '</td></tr>';
      });
      h += '<tr><td colspan="2" style="height:10px"></td></tr>';
    });
    h += '</table>';
    if (m.gdpr) h += '<p style="font-size:.85em;margin-top:20px">' + esc(m.gdpr) + '</p>';
    return h;
  }
  function scegli() { leggiCampi(); return dati.stile === 'europeo' ? modelloEuropeo() : modello(); }
  function scegliHtml(m) { return m.europeo ? htmlEuropeo(m) : html(m); }

  // ---------- Anteprima e Word (HTML) ----------
  function html(m) {
    var h = '<p class="cv-nome">' + esc(m.nome) + '</p>';
    if (m.titolo) h += '<p><strong>' + esc(m.titolo) + '</strong></p>';
    if (m.contatti.length) h += '<p>' + m.contatti.map(esc).join(' · ') + '</p>';
    if (m.personali.length) h += '<p>' + m.personali.map(esc).join(' · ') + '</p>';
    m.sezioni.forEach(function (s) {
      h += '<h3>' + esc(s.titolo) + '</h3>';
      if (s.testo) h += '<p>' + esc(s.testo).replace(/\n/g, '<br>') + '</p>';
      if (s.elenco) h += '<ul>' + s.elenco.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
      if (s.voci) s.voci.forEach(function (v) {
        h += '<p><strong>' + esc(v.cosa || '') + '</strong>' + (v.dove ? ' – ' + esc(v.dove) : '') + (v.quando ? '<br>' + esc(v.quando) : '') + '</p>';
        if (v.punti.length) h += '<ul>' + v.punti.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
      });
    });
    if (m.gdpr) h += '<p style="font-size:.85em;margin-top:24px">' + esc(m.gdpr) + '</p>';
    return h;
  }
  function nomeFile(est) { var n = ((dati.nome || 'curriculum').trim().replace(/[^\p{L}\p{N}]+/gu, '_') || 'curriculum'); return 'CV_' + n + '.' + est; }
  function scarica(blob, nome) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
  function controlla() { leggiCampi(); if (!(dati.nome || '').trim()) { annuncia('Scrivi prima il tuo nome e cognome.'); $('cv-nome').focus(); return false; } if (!(dati.telefono || '').trim() && !(dati.email || '').trim()) { annuncia('Scrivi almeno un telefono o un\'email, così ti possono chiamare.'); $('cv-tel').focus(); return false; } return true; }

  function word() {
    if (!controlla()) return;
    var m = scegli();
    var titoloDoc = m.europeo ? m.nome : m.nome;
    var doc = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="' + dati.lingua + '"' + (m.rtl ? ' dir="rtl"' : '') + '><head><meta charset="utf-8"><title>' + esc(m.L.cv + ' – ' + m.nome) + '</title>' +
      '<style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.35}h3{color:#4c1d95;border-bottom:1.5pt solid #c4b5fd;font-size:12pt;text-transform:uppercase;margin:14pt 0 4pt}.cv-nome{font-size:22pt;font-weight:bold;margin:0}</style></head><body>' + html(m) + '</body></html>';
    scarica(new Blob(['\ufeff', doc], { type: 'application/msword' }), nomeFile('doc'));
    annuncia('Ho scaricato il curriculum in formato Word. Lo trovi nella cartella dei download.');
  }

  // ---------- PDF ----------
  var fontCache = null;
  async function font() {
    if (fontCache) return fontCache;
    function b64(buf) { var s = '', b = new Uint8Array(buf); for (var i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
    var r = await Promise.all(['/DejaVuSans.ttf', '/DejaVuSans-Bold.ttf'].map(function (u) { return fetch(u).then(function (x) { if (!x.ok) throw new Error('font'); return x.arrayBuffer(); }); }));
    fontCache = [b64(r[0]), b64(r[1])];
    return fontCache;
  }
  async function pdf() {
    if (!controlla()) return;
    if (!window.jspdf) { annuncia('Il PDF non si è caricato. Controlla la connessione e riprova, oppure scarica in Word.'); return; }
    annuncia('Preparo il PDF…');
    var m = scegli(), f;
    try { f = await font(); } catch (e) { annuncia('Non riesco a preparare il PDF adesso. Prova a scaricarlo in Word.'); return; }
    var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    doc.addFileToVFS('DejaVuSans.ttf', f[0]); doc.addFont('DejaVuSans.ttf', 'DejaVu', 'normal');
    doc.addFileToVFS('DejaVuSans-Bold.ttf', f[1]); doc.addFont('DejaVuSans-Bold.ttf', 'DejaVu', 'bold');
    doc.setProperties({ title: m.L.cv + ' – ' + m.nome, author: m.nome, subject: m.L.cv, creator: 'Spiegamelo Lavoro – Killa Records' });
    if (doc.setLanguage) doc.setLanguage(({ it: 'it-IT', en: 'en-GB', fr: 'fr-FR', es: 'es-ES', ro: 'ro-RO', ar: 'ar' })[dati.lingua]);
    if (m.europeo) { pdfEuropeo(doc, m); doc.save(nomeFile('pdf')); annuncia('Ho scaricato il curriculum in formato europeo (PDF). Lo trovi nella cartella dei download.'); return; }
    var X = 18, W = 174, y = 20, rtl = m.rtl, xT = rtl ? X + W : X, al = rtl ? 'right' : 'left';
    function spazio(h) { if (y + h > 282) { doc.addPage(); y = 18; } }
    function testo(t, size, stile, colore, dopo) {
      doc.setFont('DejaVu', stile || 'normal'); doc.setFontSize(size); doc.setTextColor.apply(doc, colore || [20, 20, 20]);
      var lin = doc.splitTextToSize(String(t), W), h = size * 0.42;
      lin.forEach(function (l) { spazio(h); doc.text(l, xT, y, { align: al }); y += h; });
      y += dopo == null ? 1.5 : dopo;
    }
    testo(m.nome, 22, 'bold', [17, 17, 17], 2);
    if (m.titolo) testo(m.titolo, 12.5, 'bold', [76, 29, 149], 1.5);
    if (m.contatti.length) testo(m.contatti.join('   ·   '), 10, 'normal', [55, 55, 55], 0.5);
    if (m.personali.length) testo(m.personali.join('   ·   '), 10, 'normal', [55, 55, 55], 0.5);
    m.sezioni.forEach(function (s) {
      y += 4; spazio(12);
      testo(rtl ? s.titolo : s.titolo.toUpperCase(), 11.5, 'bold', [76, 29, 149], 0);
      doc.setDrawColor(196, 181, 253); doc.setLineWidth(0.5); doc.line(X, y, X + W, y); y += 4.5;
      if (s.testo) testo(s.testo, 10.5);
      if (s.elenco) s.elenco.forEach(function (x) { testo('• ' + x, 10.5, 'normal', null, 0.6); });
      if (s.voci) s.voci.forEach(function (v) {
        spazio(10);
        testo((v.cosa || '') + (v.dove ? ' – ' + v.dove : ''), 10.5, 'bold', null, 0.3);
        if (v.quando) testo(v.quando, 9.5, 'normal', [90, 90, 90], 0.8);
        v.punti.forEach(function (p) { testo('• ' + p, 10.5, 'normal', null, 0.5); });
        y += 2;
      });
    });
    if (m.gdpr) { y += 6; testo(m.gdpr, 8.5, 'normal', [90, 90, 90], 0); }
    doc.save(nomeFile('pdf'));
    annuncia('Ho scaricato il curriculum in PDF. Lo trovi nella cartella dei download.');
  }

  function pdfEuropeo(doc, m) {
    var E = m.E, rtl = m.rtl, y = 16, LBL = 52, X0 = 14, XC = X0 + LBL + 5, WC = 196 - XC;
    // in arabo: etichette a destra, contenuto a sinistra
    var xEt = rtl ? 196 : X0 + LBL, alEt = rtl ? 'right' : 'right', xC = rtl ? 196 - LBL - 5 : XC, alC = rtl ? 'right' : 'left';
    if (rtl) { xEt = 196; xC = 196 - LBL - 5; }
    function spazio(h) { if (y + h > 284) { doc.addPage(); y = 16; } }
    function linea() { doc.setDrawColor(196, 181, 253); doc.setLineWidth(0.6); var lx = rtl ? 196 - LBL - 2.5 : X0 + LBL + 2.5; return lx; }
    function set(size, stile, col) { doc.setFont('DejaVu', stile || 'normal'); doc.setFontSize(size); doc.setTextColor.apply(doc, col || [25, 25, 25]); }
    function scrivi(t, size, stile, col, larg) {
      set(size, stile, col); var lin = doc.splitTextToSize(String(t), larg || WC), h = size * 0.42, y0 = y;
      lin.forEach(function (l) { spazio(h); doc.text(l, xC, y, { align: alC }); y += h; });
      return y - y0;
    }
    set(8.5, 'normal', [90, 90, 90]); doc.text(E.tit, rtl ? 196 : X0, y, { align: rtl ? 'right' : 'left' }); y += 7;
    m.blocchi.forEach(function (b) {
      spazio(14);
      set(10, 'bold', [76, 29, 149]);
      var tl = doc.splitTextToSize(rtl ? b.titolo : b.titolo.toUpperCase(), LBL);
      tl.forEach(function (l, i) { doc.text(l, xEt, y + i * 4.4, { align: rtl ? 'right' : 'right' }); });
      var lx = linea(); doc.line(lx, y - 3.5, lx, y + Math.max(1, tl.length) * 4.4 - 2);
      y += Math.max(tl.length * 4.4, 5) + 1;
      b.righe.forEach(function (r) {
        spazio(8); var yIni = y;
        if (r.et) { set(9, 'normal', [76, 29, 149]); doc.splitTextToSize(r.et, LBL).forEach(function (l, i) { doc.text(l, xEt, y + i * 3.9, { align: 'right' }); }); }
        if (r.nome) scrivi(r.nome, 15, 'bold', [17, 17, 17]);
        if (r.forte) scrivi(r.forte, 10.5, 'bold');
        if (r.testo) scrivi(r.testo, 10);
        if (r.punti) r.punti.forEach(function (p) { scrivi('• ' + p, 10); });
        if (r.tabella) {
          var cols = [E.asc, E.let, E.inter, E.prod, E.scr], cw = (WC - 26) / 5, x0 = rtl ? 196 - LBL - 5 - WC : XC;
          set(7.5, 'bold', [76, 29, 149]);
          var hh = 0; cols.forEach(function (c) { hh = Math.max(hh, doc.splitTextToSize(c, cw - 1.5).length); });
          var hRow = hh * 3.2 + 2; spazio(hRow + 6 * (r.tabella.righe.length + 1));
          doc.setDrawColor(196, 181, 253); doc.setLineWidth(0.3);
          cols.forEach(function (c, i) { var cx = x0 + 26 + i * cw; doc.rect(cx, y - 3, cw, hRow); doc.splitTextToSize(c, cw - 1.5).forEach(function (l, j) { doc.text(l, cx + cw / 2, y + j * 3.2, { align: 'center' }); }); });
          y += hRow;
          r.tabella.righe.forEach(function (rr) {
            set(9, 'bold'); doc.text(String(rr[0]), x0 + (rtl ? 25 : 0), y + 1, { align: rtl ? 'right' : 'left', maxWidth: 25 });
            set(9, 'normal');
            rr.slice(1).forEach(function (v, i) { var cx = x0 + 26 + i * cw; doc.rect(cx, y - 3, cw, 6); doc.text(String(v), cx + cw / 2, y + 1, { align: 'center' }); });
            y += 6;
          });
          y += 2; scrivi(E.legenda, 7.5, 'normal', [90, 90, 90]);
        }
        y = Math.max(y, yIni + 4.5) + 1.8;
      });
      y += 3;
    });
    if (m.gdpr) { y += 3; set(8, 'normal', [90, 90, 90]); doc.splitTextToSize(m.gdpr, 182).forEach(function (l) { spazio(4); doc.text(l, rtl ? 196 : X0, y, { align: rtl ? 'right' : 'left' }); y += 3.6; }); }
  }

  function anteprima() {
    var m = scegli(), a = $('cv-anteprima');
    a.innerHTML = scegliHtml(m); a.setAttribute('lang', dati.lingua); if (m.rtl) a.setAttribute('dir', 'rtl'); else a.removeAttribute('dir');
    $('cv-anteprima-box').hidden = false; $('cv-h-ant').focus();
  }

  // ---------- Aiuto dell'IA (facoltativo) ----------
  var iaOk = false;
  try { iaOk = sessionStorage.getItem('spiegamelo-cv-ia') === 'si'; } catch (e) {}
  async function migliora(btn) {
    var campo = $(btn.getAttribute('data-campo')), tipo = btn.getAttribute('data-ia');
    if (!campo || campo.value.replace(/\s/g, '').length < 5) { annuncia('Scrivi prima qualcosa nel campo, anche in modo semplice.'); if (campo) campo.focus(); return; }
    if (!iaOk) {
      var ok = window.confirm('Per migliorare il testo lo mando all\'intelligenza artificiale (Groq o Google Gemini) tramite la nostra funzione. Mando solo il testo di questo campo e il nome del lavoro, non il tuo nome né i tuoi contatti. Non lo salviamo. Vuoi continuare?');
      if (!ok) return;
      iaOk = true; try { sessionStorage.setItem('spiegamelo-cv-ia', 'si'); } catch (e) {}
    }
    var contesto = $('cv-titolo-prof').value;
    if (tipo === 'attivita') { var k = +btn.getAttribute('data-k'), e = dati.esperienze[k]; if (e) contesto = [e.ruolo, e.azienda].filter(Boolean).join(' presso '); }
    var vecchio = campo.value; btn.disabled = true; annuncia('Sto migliorando il testo…');
    try {
      var r = await fetch(URL_FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ compito: 'cv', tipo: tipo, testo: vecchio.slice(0, 2500), domanda: String(contesto || '').slice(0, 200), lingua: LINGUA_IA[$('cv-lingua').value] || 'italiano' }) });
      var d = await r.json();
      if (!r.ok || !d.testo) throw new Error(d.errore || 'errore');
      campo.value = d.testo.trim();
      campo.dispatchEvent(new Event('input', { bubbles: true }));
      ultimoAnnulla = { campo: campo, testo: vecchio };
      annuncia('Testo migliorato. Ecco il nuovo testo: ' + campo.value + '. Se non ti piace, premi "Rimetti il mio testo".');
      mostraAnnulla(btn);
      campo.focus();
    } catch (x) { annuncia('Non sono riuscito a migliorare il testo: ' + x.message + '. Il tuo testo è rimasto com\'era.'); }
    btn.disabled = false;
  }
  var ultimoAnnulla = null;
  function mostraAnnulla(btn) {
    var b = document.getElementById('cv-annulla'); if (b) b.remove();
    b = document.createElement('button'); b.type = 'button'; b.id = 'cv-annulla'; b.className = 'sp-btn sec'; b.textContent = 'Rimetti il mio testo';
    btn.insertAdjacentElement('afterend', b);
    b.addEventListener('click', function () { if (!ultimoAnnulla) return; ultimoAnnulla.campo.value = ultimoAnnulla.testo; ultimoAnnulla.campo.dispatchEvent(new Event('input', { bubbles: true })); ultimoAnnulla.campo.focus(); b.remove(); annuncia('Ho rimesso il tuo testo.'); });
  }

  // ---------- Avvio ----------
  function avvia() {
    carica();
    if (!dati.esperienze.length) dati.esperienze.push(Object.assign({}, MODELLI.esperienze.vuoto));
    if (!dati.studi.length) dati.studi.push(Object.assign({}, MODELLI.studi.vuoto));
    if (!dati.lingue.length) dati.lingue.push({ lingua: 'Italiano', livello: 'B1' });
    scriviCampi(); disegna('esperienze'); disegna('studi'); disegna('lingue');
    var form = $('cv-form');
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    form.addEventListener('input', function (e) {
      var t = e.target, tipo = t.getAttribute('data-tipo');
      if (tipo) { var k = +t.getAttribute('data-k'), c = t.getAttribute('data-c'); if (dati[tipo][k]) dati[tipo][k][c] = t.type === 'checkbox' ? t.checked : t.value; }
      else leggiCampi();
      salva();
    });
    form.addEventListener('change', function (e) {
      var t = e.target, tipo = t.getAttribute('data-tipo');
      if (tipo) { var k = +t.getAttribute('data-k'); if (dati[tipo][k]) dati[tipo][k][t.getAttribute('data-c')] = t.type === 'checkbox' ? t.checked : t.value; }
      else leggiCampi();
      salva();
      if (tipo === 'lingue' && (t.hasAttribute('data-ridisegna') || t.getAttribute('data-c') === 'livello')) { var id = t.id; disegna('lingue'); var e2 = document.getElementById(id); if (e2) e2.focus(); if (t.hasAttribute('data-ridisegna') && t.checked) annuncia('Ora puoi scegliere il livello per ascolto, lettura, conversazione, parlare da solo e scrittura.'); }
    });
    form.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-ia')) return migliora(b);
      var tipo = b.getAttribute('data-togli') || b.getAttribute('data-su'), k = +b.getAttribute('data-k');
      if (b.hasAttribute('data-togli')) { dati[tipo].splice(k, 1); salva(); disegna(tipo, Math.max(0, k - 1)); annuncia(MODELLI[tipo].nome + ' tolta.'); }
      if (b.hasAttribute('data-su')) { var x = dati[tipo][k]; dati[tipo][k] = dati[tipo][k - 1]; dati[tipo][k - 1] = x; salva(); disegna(tipo, k - 1); annuncia(MODELLI[tipo].nome + ' spostata al numero ' + k + '.'); }
    });
    $('cv-add-esp').addEventListener('click', function () { aggiungi('esperienze'); });
    $('cv-add-stu').addEventListener('click', function () { aggiungi('studi'); });
    $('cv-add-lin').addEventListener('click', function () { aggiungi('lingue'); });
    $('cv-pdf').addEventListener('click', pdf);
    $('cv-word').addEventListener('click', word);
    $('cv-vedi').addEventListener('click', anteprima);
    $('cv-stampa').addEventListener('click', function () { if (!controlla()) return; anteprima(); setTimeout(function () { window.print(); }, 200); });
    $('cv-cancella').addEventListener('click', function () {
      if (!window.confirm('Vuoi cancellare tutto il curriculum da questo dispositivo?')) return;
      try { localStorage.removeItem(CHIAVE); } catch (e) {}
      dati = { esperienze: [Object.assign({}, MODELLI.esperienze.vuoto)], studi: [Object.assign({}, MODELLI.studi.vuoto)], lingue: [{ lingua: 'Italiano', livello: 'B1' }], lingua: 'it', gdpr: true, stile: 'semplice' };
      CAMPI.forEach(function (c) { var e = $(ID[c]); if (e) e.value = ''; });
      scriviCampi(); disegna('esperienze'); disegna('studi'); disegna('lingue'); $('cv-anteprima-box').hidden = true;
      $('cv-nome').focus(); annuncia('Ho cancellato tutto. Puoi ricominciare.');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia); else avvia();
  window.SpiegameloCV = { modello: modello, html: html, modelloEuropeo: modelloEuropeo, htmlEuropeo: htmlEuropeo };
})();
