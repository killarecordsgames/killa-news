/* Spiegamelo Lavoro – profili di persone e aziende. Nessun voto sulle persone. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var client = window.supabase.createClient(window.KILLA_SUPABASE_URL, window.KILLA_SUPABASE_KEY);
  var FN = window.KILLA_SUPABASE_URL + '/functions/v1/spiegamelo';
  var Q = new URLSearchParams(location.search);
  var S = { utente: null, persona: null, azienda: null, filiali: [], esperienze: [], paga: {} };

  // ---------- Testi in 5 lingue ----------
  var T = {
    it: {
      linguaL: 'Lingua della pagina:', titolo: 'Il mio profilo – Spiegamelo Lavoro', intro: 'Per chi cerca lavoro: curriculum ed esperienze confermate dalle aziende. Per le aziende: una scheda verificata con filiali, annunci e il bollino «Azienda corretta». Gratis. Scegli tu se sei disponibile subito, da una certa data o non ancora. Il profilo si può creare dai 15 anni.',
      torna: 'Torna a Spiegamelo Lavoro', nota: 'Spiegamelo non dà voti alle persone: sui profili compaiono solo esperienze confermate dalle aziende o scritte dalla persona. Il bollino «Azienda corretta» si basa sugli annunci controllati e sulle risposte anonime dei lavoratori. Puoi cancellare il tuo profilo quando vuoi.', privacy: 'Privacy',
      caricamento: 'Caricamento…', errore: 'Qualcosa non ha funzionato, riprova.', salvato: 'Salvato.', attendi: 'Attendi…',
      entraT: 'Entra nel tuo profilo', email: 'Email:', password: 'Password:', entra: 'Entra', dimenticata: 'Ho dimenticato la password', resetInviato: 'Se l\'email è registrata, ti abbiamo mandato un link per cambiare la password.', sbagliate: 'Email o password sbagliate, oppure email non ancora confermata.',
      creaT: 'Non hai un profilo? Crealo gratis', pass10: 'Password (almeno 10 caratteri):', accettoAcc: 'Ho letto la privacy e accetto che Spiegamelo conservi i dati del mio profilo finché non lo cancello.', crea: 'Crea il profilo', creato: 'Ti abbiamo mandato un\'email: apri il link per confermare, poi torna qui ed entra.', passCorta: 'La password deve avere almeno 10 caratteri.', serveAccetto: 'Per creare il profilo devi accettare la privacy.',
      nuovaPassT: 'Scegli una nuova password', salvaPass: 'Salva la password', passSalvata: 'Password cambiata.',
      ciao: 'Sei entrato come', esci: 'Esci',
      sceltaT: 'Che profilo vuoi creare?', sceltaP: 'Puoi avere un solo tipo di profilo per account.', sonoPersona: 'Cerco lavoro', sonoAzienda: 'Sono un\'azienda',
      msgBtn: 'Messaggi', msgT: 'I tuoi messaggi', msgNessuna: 'Non hai ancora conversazioni.', msgCome: 'Per iniziare: chi cerca lavoro preme «Scrivi all\'azienda» in un annuncio controllato o nella scheda di un\'azienda. Le aziende verificate premono «Scrivi un messaggio» nella ricerca dei candidati.', nonLetti: 'da leggere', tornaProf: 'Torna al profilo', tornaMsg: 'Torna ai messaggi', convCon: 'Conversazione con', perAnn: 'annuncio:', avvisoTruffe: 'Attenzione: un\'azienda seria non ti chiede mai soldi, documenti o dati della banca per un colloquio. Non dare il tuo numero o la tua email se non ti fidi.', tu: 'Tu', scrivi: 'Scrivi un messaggio:', invioAiuto: 'Invio per mandare, Maiuscolo più Invio per andare a capo.', invia: 'Invia', inviato: 'Messaggio inviato.', nuovoDa: 'Nuovo messaggio da', blocca: 'Blocca la conversazione', sblocca: 'Sblocca la conversazione', bloccataTu: 'Hai bloccato questa conversazione: nessuno dei due può scrivere finché non la sblocchi.', bloccataAltro: 'Questa conversazione è stata bloccata: non si possono mandare messaggi.', segnala: 'Segnala la conversazione', motivo: 'Perché la segnali? Per esempio: richiesta di soldi, offese, truffa.', inviaSegn: 'Invia la segnalazione', segnalaInfo: 'Leggeremo i messaggi di questa conversazione solo per controllare la segnalazione.', nessunMsg: 'Nessun messaggio ancora: scrivi tu il primo.', notT: 'Notifiche su questo dispositivo', notP: 'Ti avvisiamo quando ricevi un messaggio o quando un\'azienda conferma un tuo lavoro, anche con il sito chiuso. Se hai già attivato le notifiche dell\'app Killa Records su questo dispositivo, le usiamo anche per i messaggi.', notAttiva: 'Attiva le notifiche', notDisattiva: 'Disattiva le notifiche', notSi: 'Le notifiche sono attive su questo dispositivo.', notNo: 'Le notifiche non sono attive su questo dispositivo.', notNonSupp: 'Questo browser non supporta le notifiche.', notIos: 'Su iPhone e iPad: apri il sito con Safari, premi Condividi e poi «Aggiungi alla schermata Home». Poi apri Killa Records dalla schermata Home e attiva qui le notifiche.', notNegate: 'Hai bloccato le notifiche per questo sito: puoi riattivarle dalle impostazioni del browser.', notOk: 'Fatto: le notifiche sono attive.', notVia: 'Notifiche disattivate su questo dispositivo.', scriviAz: 'Scrivi all\'azienda', scriviCand: 'Scrivi un messaggio', accediScrivi: 'Per scrivere all\'azienda accedi o crea il tuo profilo da questa pagina.', contattiT: 'Come ti possono contattare le aziende?', mostraContatti: 'Mostra il mio telefono e la mia email alle aziende verificate. Se non la spunti, ti possono scrivere solo con i messaggi di Spiegamelo.', accettaMsg: 'Le aziende verificate mi possono scrivere con i messaggi di Spiegamelo.', soloMsg: 'Contattabile solo con i messaggi di Spiegamelo.', noMsg: 'Non riceve messaggi dalle aziende.', msgLista: 'Elenco delle conversazioni', aziendaNonVer: 'L\'azienda non è più verificata.',
      nascT: 'Data di nascita:', nascAiuto: 'Serve per sapere se hai l\'età per lavorare. Le aziende non la vedono: vedono solo se sei minorenne.', nascErr: 'Scrivi la tua data di nascita.', etaErr: 'Per creare il profilo devi avere almeno 15 anni.', eta15: 'Hai 15 anni: puoi preparare il profilo, ma per ora lo vedi solo tu. Potrai mostrarlo alle aziende quando compi 16 anni, l\'età minima per lavorare in Italia.', etaMin: 'Sei minorenne: il profilo lo possono vedere solo le aziende verificate, non chi ha il link.', bMin: 'Minorenne',
      dispT: 'Sei disponibile a lavorare?', dispSubito: 'Sì, subito', dispDal: 'Sì, da una certa data', dispNo: 'Non ancora: per ora creo solo il profilo', dispData: 'Disponibile dal (data):', dispErr: 'Scrivi da che data sei disponibile.', bSubito: 'Disponibile subito', bDal: 'Disponibile dal', bNo: 'Non disponibile per ora', candTutti: 'Mostra anche chi non è disponibile per ora',
      personaT: 'Il mio profilo da lavoratore', nome: 'Nome:', cognome: 'Cognome:', citta: 'Città dove vivi o cerchi lavoro:', cerca: 'Che lavoro cerchi?', telefono: 'Telefono (facoltativo):', presentazione: 'Due righe su di te (facoltativo):',
      visibilita: 'Chi può vedere il tuo profilo?', visPriv: 'Solo io', visAz: 'Le aziende verificate di Spiegamelo', visTutti: 'Le aziende verificate e chi ha il link', salva: 'Salva il profilo',
      cvT: 'Curriculum', cvSi: 'Curriculum collegato al profilo.', cvNo: 'Nessun curriculum collegato.', cvImporta: 'Importa il curriculum da questo dispositivo', cvCrea: 'Crea il curriculum', cvNiente: 'Su questo dispositivo non ho trovato un curriculum fatto con Spiegamelo.', cvImportato: 'Curriculum importato e salvato nel profilo.', cvTogli: 'Togli il curriculum dal profilo',
      espT: 'Le mie esperienze di lavoro', espP: 'Confermata: l\'azienda ha confermato che hai lavorato lì (succede quando trovi lavoro con un annuncio di Spiegamelo e premi «Ho trovato lavoro qui»). Dichiarata: l\'hai scritta tu.', espNessuna: 'Nessuna esperienza ancora.',
      stConf: 'Confermata dall\'azienda', stDich: 'Dichiarata da te', stAtt: 'In attesa di conferma', stRif: 'Non confermata dall\'azienda',
      dal: 'Dal', al: 'al', oggi: 'oggi', aOggi: 'a oggi', elimina: 'Elimina', eliminata: 'Eliminata.', confElimina: 'Vuoi davvero eliminarla?',
      aggT: 'Aggiungi un lavoro trovato da solo o con un altro sito', azNome: 'Azienda:', ruolo: 'Lavoro svolto:', dalL: 'Dal (data):', alL: 'Al (data, vuoto se lavori ancora lì):', aggiungi: 'Aggiungi l\'esperienza', compila: 'Compila azienda e lavoro svolto.',
      pagaD: 'L\'azienda ti ha pagato quanto prometteva l\'annuncio?', pagaSi: 'Sì', pagaMeno: 'No, meno', pagaNonSo: 'Non lo so', pagaAiuto: 'Non sai leggere la busta paga? Fatti aiutare da Spiegamelo', pagaGrazie: 'Grazie: la tua risposta è anonima e conta solo nei numeri complessivi dell\'azienda.', pagaTua: 'La tua risposta:',
      cancellaT: 'Cancella il profilo', cancellaP: 'Cancella profilo, curriculum ed esperienze. Non si può annullare.', cancella: 'Cancella tutto', confCancella: 'Sei sicuro? Il profilo verrà cancellato per sempre.', cancellato: 'Profilo cancellato.',
      aziendaT: 'Il profilo della mia azienda', azNomeL: 'Nome dell\'azienda:', settore: 'Settore:', piva: 'Partita IVA (11 cifre):', sito: 'Sito internet (facoltativo):', azEmail: 'Email pubblica:', azTel: 'Telefono pubblico (facoltativo):', descr: 'Chi siete e cosa fate (facoltativo):',
      verificata: 'Azienda verificata', daVerificare: 'In attesa di verifica: controlliamo la partita IVA, di solito entro 1-2 giorni lavorativi. Finché non è verificata, la scheda non è pubblica.', pivaErr: 'La partita IVA deve avere 11 cifre.', nomeErr: 'Scrivi il nome dell\'azienda.', pivaUsata: 'Questa partita IVA ha già un profilo. Se è la tua azienda, scrivici a info@killarecordsgames.com.',
      filialiT: 'Filiali e sedi', filNessuna: 'Nessuna sede aggiunta.', indirizzo: 'Indirizzo:', provincia: 'Provincia (sigla):', aggFil: 'Aggiungi la sede', cittaErr: 'Scrivi la città della sede.',
      schedaT: 'La tua scheda pubblica', apriScheda: 'Apri la scheda pubblica', pubblica: 'Pubblica un annuncio', pubblicaP: 'Quando pubblichi un annuncio da Spiegamelo Lavoro restando entrato con questo account e con la stessa partita IVA, l\'annuncio compare nella tua scheda.',
      candT: 'Cerca candidati', candP: 'Persone che hanno scelto di farsi vedere dalle aziende verificate. Contattale solo per offerte di lavoro vere.', candSolo: 'La ricerca dei candidati si apre quando l\'azienda è verificata.', cerca2: 'Cerca', candNessuno: 'Nessun candidato trovato.', candCosa: 'Lavoro:', candDove: 'Città:',
      bollino: 'Azienda corretta', bollinoP: 'Bollino «Azienda corretta»: annunci controllati da Spiegamelo con paga almeno al minimo del contratto, e la maggior parte dei lavoratori dice di aver ricevuto la paga promessa.', pagaNum: 'lavoratori su', pagaNum2: 'dicono di aver ricevuto la paga promessa.', pagaPochi: 'Ancora poche risposte dei lavoratori sulla paga.',
      annAttivi: 'Annunci attivi', annNessuno: 'Nessun annuncio attivo in questo momento.', vediAnn: 'Vedi su Spiegamelo Lavoro', sedi: 'Sedi', contatti: 'Contatti', schedaNo: 'Scheda non trovata o azienda non ancora verificata.',
      confT: 'Conferma di un lavoro', confP1: 'dice di aver trovato lavoro da voi come', confP2: 'Se è vero, confermatelo: sul suo profilo comparirà l\'esperienza «confermata dall\'azienda». Non vi chiediamo nessun giudizio sulla persona.', confSi: 'Sì, lavora (o ha lavorato) da noi', confNo: 'No, non è vero', giaDeciso: 'Questa richiesta è già stata decisa.',
      avvisoT: 'Avvisi per email', ore: 'ore a settimana', lordi: 'euro lordi al mese', settori: ['Bar, ristoranti e turismo', 'Commercio e negozi', 'Pulizie e servizi', 'Industria e artigianato', 'Edilizia', 'Logistica e trasporti', 'Sanità e assistenza', 'Agricoltura', 'Uffici e servizi', 'Altro']
    },
    en: {
      linguaL: 'Page language:', titolo: 'My profile – Spiegamelo Work', intro: 'For job seekers: CV and work experience confirmed by companies. For companies: a verified page with branches, job ads and the "Fair company" badge. Free. You choose if you are available now, from a certain date or not yet. You can create a profile from age 15.',
      torna: 'Back to Spiegamelo Work', nota: 'Spiegamelo does not rate people: profiles only show work experience confirmed by companies or written by the person. The "Fair company" badge is based on checked job ads and anonymous answers from workers. You can delete your profile at any time.', privacy: 'Privacy',
      caricamento: 'Loading…', errore: 'Something went wrong, please try again.', salvato: 'Saved.', attendi: 'Please wait…',
      entraT: 'Sign in to your profile', email: 'Email:', password: 'Password:', entra: 'Sign in', dimenticata: 'I forgot my password', resetInviato: 'If the email is registered, we sent you a link to change the password.', sbagliate: 'Wrong email or password, or email not confirmed yet.',
      creaT: 'No profile yet? Create one for free', pass10: 'Password (at least 10 characters):', accettoAcc: 'I have read the privacy notice and I agree that Spiegamelo keeps my profile data until I delete it.', crea: 'Create the profile', creato: 'We sent you an email: open the link to confirm, then come back here and sign in.', passCorta: 'The password must have at least 10 characters.', serveAccetto: 'You must accept the privacy notice to create a profile.',
      nuovaPassT: 'Choose a new password', salvaPass: 'Save the password', passSalvata: 'Password changed.',
      ciao: 'Signed in as', esci: 'Sign out',
      sceltaT: 'Which profile do you want to create?', sceltaP: 'You can have only one type of profile per account.', sonoPersona: 'I am looking for a job', sonoAzienda: 'I am a company',
      msgBtn: 'Messages', msgT: 'Your messages', msgNessuna: 'You have no conversations yet.', msgCome: 'To start: job seekers press "Write to the company" on a checked job ad or on a company page. Verified companies press "Write a message" in the candidate search.', nonLetti: 'unread', tornaProf: 'Back to profile', tornaMsg: 'Back to messages', convCon: 'Conversation with', perAnn: 'job ad:', avvisoTruffe: 'Warning: a serious company never asks you for money, documents or bank details for an interview. Don\'t give your number or email if you don\'t trust them.', tu: 'You', scrivi: 'Write a message:', invioAiuto: 'Enter to send, Shift plus Enter for a new line.', invia: 'Send', inviato: 'Message sent.', nuovoDa: 'New message from', blocca: 'Block the conversation', sblocca: 'Unblock the conversation', bloccataTu: 'You blocked this conversation: nobody can write until you unblock it.', bloccataAltro: 'This conversation has been blocked: messages can\'t be sent.', segnala: 'Report the conversation', motivo: 'Why are you reporting it? For example: asking for money, insults, scam.', inviaSegn: 'Send the report', segnalaInfo: 'We will read the messages of this conversation only to check the report.', nessunMsg: 'No messages yet: write the first one.', notT: 'Notifications on this device', notP: 'We notify you when you get a message or when a company confirms your job, even with the site closed.', notAttiva: 'Turn on notifications', notDisattiva: 'Turn off notifications', notSi: 'Notifications are on for this device.', notNo: 'Notifications are off for this device.', notNonSupp: 'This browser doesn\'t support notifications.', notIos: 'On iPhone and iPad: open the site in Safari, tap Share and then "Add to Home Screen". Then open Killa Records from the Home Screen and turn on notifications here.', notNegate: 'You blocked notifications for this site: you can turn them back on in the browser settings.', notOk: 'Done: notifications are on.', notVia: 'Notifications turned off on this device.', scriviAz: 'Write to the company', scriviCand: 'Write a message', accediScrivi: 'To write to the company, sign in or create your profile on this page.', contattiT: 'How can companies contact you?', mostraContatti: 'Show my phone and email to verified companies. If you don\'t tick this, they can only write to you with Spiegamelo messages.', accettaMsg: 'Verified companies can write to me with Spiegamelo messages.', soloMsg: 'Can be contacted only with Spiegamelo messages.', noMsg: 'Does not accept messages from companies.', msgLista: 'List of conversations', aziendaNonVer: 'The company is no longer verified.',
      nascT: 'Date of birth:', nascAiuto: 'We need it to know if you are old enough to work. Companies do not see it: they only see if you are under 18.', nascErr: 'Write your date of birth.', etaErr: 'You must be at least 15 to create a profile.', eta15: 'You are 15: you can prepare your profile, but for now only you can see it. You can show it to companies when you turn 16, the minimum working age in Italy.', etaMin: 'You are under 18: only verified companies can see your profile, not people with the link.', bMin: 'Under 18',
      dispT: 'Are you available to work?', dispSubito: 'Yes, right away', dispDal: 'Yes, from a certain date', dispNo: 'Not yet: for now I only create the profile', dispData: 'Available from (date):', dispErr: 'Write the date you are available from.', bSubito: 'Available now', bDal: 'Available from', bNo: 'Not available for now', candTutti: 'Also show people not available for now',
      personaT: 'My worker profile', nome: 'First name:', cognome: 'Last name:', citta: 'City where you live or look for work:', cerca: 'What job are you looking for?', telefono: 'Phone (optional):', presentazione: 'A few words about you (optional):',
      visibilita: 'Who can see your profile?', visPriv: 'Only me', visAz: 'Verified companies on Spiegamelo', visTutti: 'Verified companies and anyone with the link', salva: 'Save the profile',
      cvT: 'CV', cvSi: 'CV linked to the profile.', cvNo: 'No CV linked.', cvImporta: 'Import the CV from this device', cvCrea: 'Create the CV', cvNiente: 'I found no CV made with Spiegamelo on this device.', cvImportato: 'CV imported and saved in the profile.', cvTogli: 'Remove the CV from the profile',
      espT: 'My work experience', espP: 'Confirmed: the company confirmed you worked there (this happens when you find a job through a Spiegamelo ad and press "I got this job"). Declared: you wrote it yourself.', espNessuna: 'No experience yet.',
      stConf: 'Confirmed by the company', stDich: 'Declared by you', stAtt: 'Waiting for confirmation', stRif: 'Not confirmed by the company',
      dal: 'From', al: 'to', oggi: 'today', aOggi: 'to today', elimina: 'Delete', eliminata: 'Deleted.', confElimina: 'Do you really want to delete it?',
      aggT: 'Add a job you found yourself or through another website', azNome: 'Company:', ruolo: 'Job done:', dalL: 'From (date):', alL: 'To (date, empty if you still work there):', aggiungi: 'Add the experience', compila: 'Fill in the company and the job done.',
      pagaD: 'Did the company pay you what the ad promised?', pagaSi: 'Yes', pagaMeno: 'No, less', pagaNonSo: 'I don\'t know', pagaAiuto: 'Can\'t read your payslip? Let Spiegamelo help you', pagaGrazie: 'Thank you: your answer is anonymous and only counts in the company\'s overall numbers.', pagaTua: 'Your answer:',
      cancellaT: 'Delete the profile', cancellaP: 'Delete profile, CV and experience. This cannot be undone.', cancella: 'Delete everything', confCancella: 'Are you sure? The profile will be deleted forever.', cancellato: 'Profile deleted.',
      aziendaT: 'My company profile', azNomeL: 'Company name:', settore: 'Sector:', piva: 'VAT number (11 digits):', sito: 'Website (optional):', azEmail: 'Public email:', azTel: 'Public phone (optional):', descr: 'Who you are and what you do (optional):',
      verificata: 'Verified company', daVerificare: 'Waiting for verification: we check the VAT number, usually within 1-2 working days. Until it is verified, the page is not public.', pivaErr: 'The VAT number must have 11 digits.', nomeErr: 'Write the company name.', pivaUsata: 'This VAT number already has a profile. If it is your company, write to info@killarecordsgames.com.',
      filialiT: 'Branches and sites', filNessuna: 'No sites added.', indirizzo: 'Address:', provincia: 'Province (code):', aggFil: 'Add the site', cittaErr: 'Write the city of the site.',
      schedaT: 'Your public page', apriScheda: 'Open the public page', pubblica: 'Publish a job ad', pubblicaP: 'When you publish an ad on Spiegamelo Work while signed in with this account and with the same VAT number, the ad appears on your page.',
      candT: 'Find candidates', candP: 'People who chose to be visible to verified companies. Contact them only for real job offers.', candSolo: 'Candidate search opens when the company is verified.', cerca2: 'Search', candNessuno: 'No candidates found.', candCosa: 'Job:', candDove: 'City:',
      bollino: 'Fair company', bollinoP: '"Fair company" badge: job ads checked by Spiegamelo with pay at least at the contract minimum, and most workers say they received the promised pay.', pagaNum: 'workers out of', pagaNum2: 'say they received the promised pay.', pagaPochi: 'Few answers from workers about pay so far.',
      annAttivi: 'Active job ads', annNessuno: 'No active job ads right now.', vediAnn: 'See on Spiegamelo Work', sedi: 'Sites', contatti: 'Contacts', schedaNo: 'Page not found or company not verified yet.',
      confT: 'Confirm a job', confP1: 'says they found a job with you as', confP2: 'If it is true, confirm it: the experience "confirmed by the company" will appear on their profile. We do not ask you to judge the person.', confSi: 'Yes, they work (or worked) with us', confNo: 'No, it is not true', giaDeciso: 'This request has already been decided.',
      avvisoT: 'Email alerts', ore: 'hours per week', lordi: 'euro gross per month', settori: ['Bars, restaurants and tourism', 'Retail and shops', 'Cleaning and services', 'Industry and crafts', 'Construction', 'Logistics and transport', 'Health and care', 'Agriculture', 'Offices and services', 'Other']
    },
    ar: {
      linguaL: 'لغة الصفحة:', titolo: 'ملفي الشخصي – Spiegamelo العمل', intro: 'للباحثين عن عمل: سيرة ذاتية وخبرات عمل تؤكدها الشركات. للشركات: صفحة موثقة مع الفروع والإعلانات وشارة «شركة نزيهة». مجاناً. أنت تختار إن كنت متاحاً فوراً أو من تاريخ معين أو ليس بعد. يمكن إنشاء الملف من سن 15.',
      torna: 'العودة إلى Spiegamelo العمل', nota: 'لا يقيّم Spiegamelo الأشخاص: تظهر في الملفات فقط خبرات أكدتها الشركات أو كتبها الشخص نفسه. شارة «شركة نزيهة» تعتمد على الإعلانات المراقبة وعلى إجابات مجهولة من العمال. يمكنك حذف ملفك متى شئت.', privacy: 'الخصوصية',
      caricamento: 'جارٍ التحميل…', errore: 'حدث خطأ، حاول مرة أخرى.', salvato: 'تم الحفظ.', attendi: 'انتظر…',
      entraT: 'ادخل إلى ملفك', email: 'البريد الإلكتروني:', password: 'كلمة المرور:', entra: 'دخول', dimenticata: 'نسيت كلمة المرور', resetInviato: 'إذا كان البريد مسجلاً، أرسلنا لك رابطاً لتغيير كلمة المرور.', sbagliate: 'البريد أو كلمة المرور خاطئة، أو البريد لم يُؤكَّد بعد.',
      creaT: 'ليس لديك ملف؟ أنشئه مجاناً', pass10: 'كلمة المرور (10 أحرف على الأقل):', accettoAcc: 'قرأت سياسة الخصوصية وأوافق على أن يحتفظ Spiegamelo ببيانات ملفي حتى أحذفه.', crea: 'إنشاء الملف', creato: 'أرسلنا لك رسالة: افتح الرابط للتأكيد، ثم عد إلى هنا وادخل.', passCorta: 'يجب أن تتكون كلمة المرور من 10 أحرف على الأقل.', serveAccetto: 'لإنشاء الملف يجب قبول سياسة الخصوصية.',
      nuovaPassT: 'اختر كلمة مرور جديدة', salvaPass: 'احفظ كلمة المرور', passSalvata: 'تم تغيير كلمة المرور.',
      ciao: 'دخلت باسم', esci: 'خروج',
      sceltaT: 'أي ملف تريد إنشاءه؟', sceltaP: 'يمكنك امتلاك نوع واحد فقط من الملفات لكل حساب.', sonoPersona: 'أبحث عن عمل', sonoAzienda: 'أنا شركة',
      msgBtn: 'الرسائل', msgT: 'رسائلك', msgNessuna: 'ليست لديك محادثات بعد.', msgCome: 'للبدء: الباحث عن عمل يضغط «راسل الشركة» في إعلان تم التحقق منه أو في صفحة شركة. الشركات الموثقة تضغط «اكتب رسالة» في البحث عن المرشحين.', nonLetti: 'غير مقروءة', tornaProf: 'العودة إلى الملف', tornaMsg: 'العودة إلى الرسائل', convCon: 'محادثة مع', perAnn: 'الإعلان:', avvisoTruffe: 'تنبيه: الشركة الجادة لا تطلب منك أبداً مالاً أو وثائق أو بيانات بنكية من أجل مقابلة. لا تعطِ رقمك أو بريدك إن لم تكن واثقاً.', tu: 'أنت', scrivi: 'اكتب رسالة:', invioAiuto: 'Enter للإرسال، Shift مع Enter لسطر جديد.', invia: 'أرسل', inviato: 'تم إرسال الرسالة.', nuovoDa: 'رسالة جديدة من', blocca: 'احظر المحادثة', sblocca: 'ألغِ حظر المحادثة', bloccataTu: 'لقد حظرت هذه المحادثة: لا يمكن لأحد الكتابة حتى تلغي الحظر.', bloccataAltro: 'تم حظر هذه المحادثة: لا يمكن إرسال رسائل.', segnala: 'أبلغ عن المحادثة', motivo: 'لماذا تبلغ عنها؟ مثلاً: طلب مال، إهانات، احتيال.', inviaSegn: 'أرسل البلاغ', segnalaInfo: 'سنقرأ رسائل هذه المحادثة فقط للتحقق من البلاغ.', nessunMsg: 'لا رسائل بعد: اكتب أنت الأولى.', notT: 'الإشعارات على هذا الجهاز', notP: 'ننبهك عند وصول رسالة أو عندما تؤكد شركة عملك، حتى والموقع مغلق.', notAttiva: 'فعّل الإشعارات', notDisattiva: 'أوقف الإشعارات', notSi: 'الإشعارات مفعلة على هذا الجهاز.', notNo: 'الإشعارات غير مفعلة على هذا الجهاز.', notNonSupp: 'هذا المتصفح لا يدعم الإشعارات.', notIos: 'على iPhone وiPad: افتح الموقع في Safari، اضغط مشاركة ثم «إضافة إلى الشاشة الرئيسية». ثم افتح Killa Records من الشاشة الرئيسية وفعّل الإشعارات هنا.', notNegate: 'لقد حظرت الإشعارات لهذا الموقع: يمكنك إعادة تفعيلها من إعدادات المتصفح.', notOk: 'تم: الإشعارات مفعلة.', notVia: 'تم إيقاف الإشعارات على هذا الجهاز.', scriviAz: 'راسل الشركة', scriviCand: 'اكتب رسالة', accediScrivi: 'لمراسلة الشركة ادخل أو أنشئ ملفك من هذه الصفحة.', contattiT: 'كيف يمكن للشركات التواصل معك؟', mostraContatti: 'أظهر هاتفي وبريدي للشركات الموثقة. إن لم تختر هذا، يمكنها مراسلتك فقط برسائل Spiegamelo.', accettaMsg: 'يمكن للشركات الموثقة مراسلتي برسائل Spiegamelo.', soloMsg: 'التواصل فقط برسائل Spiegamelo.', noMsg: 'لا يقبل رسائل من الشركات.', msgLista: 'قائمة المحادثات', aziendaNonVer: 'الشركة لم تعد موثقة.',
      nascT: 'تاريخ الميلاد:', nascAiuto: 'نحتاجه لمعرفة إن كان عمرك يسمح بالعمل. الشركات لا تراه: ترى فقط إن كنت قاصراً.', nascErr: 'اكتب تاريخ ميلادك.', etaErr: 'لإنشاء الملف يجب أن يكون عمرك 15 سنة على الأقل.', eta15: 'عمرك 15 سنة: يمكنك تحضير ملفك، لكن الآن تراه أنت فقط. يمكنك إظهاره للشركات عندما تبلغ 16 سنة، وهو الحد الأدنى لسن العمل في إيطاليا.', etaMin: 'أنت قاصر: يمكن للشركات الموثقة فقط رؤية ملفك، وليس من لديه الرابط.', bMin: 'قاصر',
      dispT: 'هل أنت متاح للعمل؟', dispSubito: 'نعم، فوراً', dispDal: 'نعم، من تاريخ معين', dispNo: 'ليس بعد: الآن أنشئ الملف فقط', dispData: 'متاح من (تاريخ):', dispErr: 'اكتب التاريخ الذي تصبح فيه متاحاً.', bSubito: 'متاح فوراً', bDal: 'متاح من', bNo: 'غير متاح حالياً', candTutti: 'أظهر أيضاً غير المتاحين حالياً',
      personaT: 'ملفي كعامل', nome: 'الاسم:', cognome: 'اللقب:', citta: 'المدينة التي تعيش أو تبحث عن عمل فيها:', cerca: 'ما العمل الذي تبحث عنه؟', telefono: 'الهاتف (اختياري):', presentazione: 'سطران عنك (اختياري):',
      visibilita: 'من يمكنه رؤية ملفك؟', visPriv: 'أنا فقط', visAz: 'الشركات الموثقة في Spiegamelo', visTutti: 'الشركات الموثقة ومن لديه الرابط', salva: 'احفظ الملف',
      cvT: 'السيرة الذاتية', cvSi: 'السيرة الذاتية مرتبطة بالملف.', cvNo: 'لا توجد سيرة ذاتية مرتبطة.', cvImporta: 'استورد السيرة الذاتية من هذا الجهاز', cvCrea: 'أنشئ السيرة الذاتية', cvNiente: 'لم أجد على هذا الجهاز سيرة ذاتية أُنشئت بـ Spiegamelo.', cvImportato: 'تم استيراد السيرة الذاتية وحفظها في الملف.', cvTogli: 'أزل السيرة الذاتية من الملف',
      espT: 'خبرات عملي', espP: 'مؤكدة: أكدت الشركة أنك عملت لديها (يحدث هذا عندما تجد عملاً بإعلان من Spiegamelo وتضغط «وجدت عملاً هنا»). مُصرَّح بها: كتبتها أنت.', espNessuna: 'لا توجد خبرات بعد.',
      stConf: 'مؤكدة من الشركة', stDich: 'مُصرَّح بها منك', stAtt: 'في انتظار التأكيد', stRif: 'لم تؤكدها الشركة',
      dal: 'من', al: 'إلى', oggi: 'اليوم', aOggi: 'حتى اليوم', elimina: 'احذف', eliminata: 'تم الحذف.', confElimina: 'هل تريد حذفها فعلاً؟',
      aggT: 'أضف عملاً وجدته بنفسك أو عبر موقع آخر', azNome: 'الشركة:', ruolo: 'العمل الذي قمت به:', dalL: 'من (تاريخ):', alL: 'إلى (تاريخ، اتركه فارغاً إذا كنت ما زلت تعمل هناك):', aggiungi: 'أضف الخبرة', compila: 'املأ الشركة والعمل الذي قمت به.',
      pagaD: 'هل دفعت لك الشركة ما وعد به الإعلان؟', pagaSi: 'نعم', pagaMeno: 'لا، أقل', pagaNonSo: 'لا أعرف', pagaAiuto: 'لا تعرف قراءة كشف الراتب؟ دع Spiegamelo يساعدك', pagaGrazie: 'شكراً: إجابتك مجهولة وتُحسب فقط في الأرقام الإجمالية للشركة.', pagaTua: 'إجابتك:',
      cancellaT: 'احذف الملف', cancellaP: 'احذف الملف والسيرة الذاتية والخبرات. لا يمكن التراجع.', cancella: 'احذف كل شيء', confCancella: 'هل أنت متأكد؟ سيُحذف الملف نهائياً.', cancellato: 'تم حذف الملف.',
      aziendaT: 'ملف شركتي', azNomeL: 'اسم الشركة:', settore: 'القطاع:', piva: 'الرقم الضريبي (11 رقماً):', sito: 'الموقع الإلكتروني (اختياري):', azEmail: 'البريد العام:', azTel: 'الهاتف العام (اختياري):', descr: 'من أنتم وماذا تفعلون (اختياري):',
      verificata: 'شركة موثقة', daVerificare: 'في انتظار التوثيق: نتحقق من الرقم الضريبي، عادة خلال 1-2 يوم عمل. حتى يتم التوثيق، الصفحة ليست عامة.', pivaErr: 'يجب أن يتكون الرقم الضريبي من 11 رقماً.', nomeErr: 'اكتب اسم الشركة.', pivaUsata: 'هذا الرقم الضريبي له ملف بالفعل. إذا كانت شركتك، راسلنا على info@killarecordsgames.com.',
      filialiT: 'الفروع والمقرات', filNessuna: 'لم تُضف أي مقرات.', indirizzo: 'العنوان:', provincia: 'المقاطعة (الرمز):', aggFil: 'أضف المقر', cittaErr: 'اكتب مدينة المقر.',
      schedaT: 'صفحتك العامة', apriScheda: 'افتح الصفحة العامة', pubblica: 'انشر إعلان عمل', pubblicaP: 'عندما تنشر إعلاناً في Spiegamelo العمل وأنت داخل بهذا الحساب وبنفس الرقم الضريبي، يظهر الإعلان في صفحتك.',
      candT: 'ابحث عن مرشحين', candP: 'أشخاص اختاروا أن تراهم الشركات الموثقة. تواصل معهم فقط لعروض عمل حقيقية.', candSolo: 'يُفتح البحث عن المرشحين عندما تُوثَّق الشركة.', cerca2: 'ابحث', candNessuno: 'لم يُعثر على مرشحين.', candCosa: 'العمل:', candDove: 'المدينة:',
      bollino: 'شركة نزيهة', bollinoP: 'شارة «شركة نزيهة»: إعلانات راقبها Spiegamelo بأجر لا يقل عن الحد الأدنى للعقد، ومعظم العمال يقولون إنهم تلقوا الأجر الموعود.', pagaNum: 'عمال من أصل', pagaNum2: 'يقولون إنهم تلقوا الأجر الموعود.', pagaPochi: 'ما زالت إجابات العمال عن الأجر قليلة.',
      annAttivi: 'إعلانات نشطة', annNessuno: 'لا توجد إعلانات نشطة الآن.', vediAnn: 'شاهد في Spiegamelo العمل', sedi: 'المقرات', contatti: 'التواصل', schedaNo: 'الصفحة غير موجودة أو الشركة غير موثقة بعد.',
      confT: 'تأكيد عمل', confP1: 'يقول إنه وجد عملاً لديكم بصفة', confP2: 'إذا كان ذلك صحيحاً، أكدوه: ستظهر في ملفه الخبرة «مؤكدة من الشركة». لا نطلب منكم أي حكم على الشخص.', confSi: 'نعم، يعمل (أو عمل) لدينا', confNo: 'لا، هذا غير صحيح', giaDeciso: 'تم البت في هذا الطلب بالفعل.',
      avvisoT: 'تنبيهات بالبريد', ore: 'ساعة في الأسبوع', lordi: 'يورو إجمالي في الشهر', settori: ['المقاهي والمطاعم والسياحة', 'التجارة والمحلات', 'التنظيف والخدمات', 'الصناعة والحرف', 'البناء', 'اللوجستيات والنقل', 'الصحة والرعاية', 'الزراعة', 'المكاتب والخدمات', 'أخرى']
    },
    fr: {
      linguaL: 'Langue de la page :', titolo: 'Mon profil – Spiegamelo Travail', intro: 'Pour ceux qui cherchent un emploi : CV et expériences confirmées par les entreprises. Pour les entreprises : une fiche vérifiée avec établissements, offres et le badge « Entreprise correcte ». Gratuit. Vous choisissez si vous êtes disponible tout de suite, à partir d\'une date ou pas encore. Le profil peut être créé dès 15 ans.',
      torna: 'Retour à Spiegamelo Travail', nota: 'Spiegamelo ne note pas les personnes : les profils montrent seulement des expériences confirmées par les entreprises ou écrites par la personne. Le badge « Entreprise correcte » se base sur les offres vérifiées et sur les réponses anonymes des travailleurs. Vous pouvez supprimer votre profil à tout moment.', privacy: 'Confidentialité',
      caricamento: 'Chargement…', errore: 'Un problème est survenu, réessayez.', salvato: 'Enregistré.', attendi: 'Patientez…',
      entraT: 'Connectez-vous à votre profil', email: 'E-mail :', password: 'Mot de passe :', entra: 'Se connecter', dimenticata: 'J\'ai oublié le mot de passe', resetInviato: 'Si l\'e-mail est enregistré, nous vous avons envoyé un lien pour changer le mot de passe.', sbagliate: 'E-mail ou mot de passe incorrect, ou e-mail pas encore confirmé.',
      creaT: 'Pas encore de profil ? Créez-le gratuitement', pass10: 'Mot de passe (au moins 10 caractères) :', accettoAcc: 'J\'ai lu la politique de confidentialité et j\'accepte que Spiegamelo conserve les données de mon profil jusqu\'à ce que je le supprime.', crea: 'Créer le profil', creato: 'Nous vous avons envoyé un e-mail : ouvrez le lien pour confirmer, puis revenez ici et connectez-vous.', passCorta: 'Le mot de passe doit avoir au moins 10 caractères.', serveAccetto: 'Pour créer le profil, vous devez accepter la politique de confidentialité.',
      nuovaPassT: 'Choisissez un nouveau mot de passe', salvaPass: 'Enregistrer le mot de passe', passSalvata: 'Mot de passe modifié.',
      ciao: 'Connecté en tant que', esci: 'Se déconnecter',
      sceltaT: 'Quel profil voulez-vous créer ?', sceltaP: 'Vous ne pouvez avoir qu\'un seul type de profil par compte.', sonoPersona: 'Je cherche un emploi', sonoAzienda: 'Je suis une entreprise',
      msgBtn: 'Messages', msgT: 'Vos messages', msgNessuna: 'Vous n\'avez pas encore de conversations.', msgCome: 'Pour commencer : la personne qui cherche un emploi appuie sur « Écrire à l\'entreprise » dans une offre vérifiée ou sur la fiche d\'une entreprise. Les entreprises vérifiées appuient sur « Écrire un message » dans la recherche de candidats.', nonLetti: 'à lire', tornaProf: 'Retour au profil', tornaMsg: 'Retour aux messages', convCon: 'Conversation avec', perAnn: 'offre :', avvisoTruffe: 'Attention : une entreprise sérieuse ne vous demande jamais d\'argent, de documents ou de coordonnées bancaires pour un entretien. Ne donnez pas votre numéro ou votre e-mail si vous n\'avez pas confiance.', tu: 'Vous', scrivi: 'Écrivez un message :', invioAiuto: 'Entrée pour envoyer, Maj plus Entrée pour aller à la ligne.', invia: 'Envoyer', inviato: 'Message envoyé.', nuovoDa: 'Nouveau message de', blocca: 'Bloquer la conversation', sblocca: 'Débloquer la conversation', bloccataTu: 'Vous avez bloqué cette conversation : personne ne peut écrire tant que vous ne la débloquez pas.', bloccataAltro: 'Cette conversation a été bloquée : on ne peut pas envoyer de messages.', segnala: 'Signaler la conversation', motivo: 'Pourquoi la signalez-vous ? Par exemple : demande d\'argent, insultes, arnaque.', inviaSegn: 'Envoyer le signalement', segnalaInfo: 'Nous lirons les messages de cette conversation uniquement pour vérifier le signalement.', nessunMsg: 'Pas encore de messages : écrivez le premier.', notT: 'Notifications sur cet appareil', notP: 'Nous vous prévenons quand vous recevez un message ou quand une entreprise confirme votre emploi, même avec le site fermé.', notAttiva: 'Activer les notifications', notDisattiva: 'Désactiver les notifications', notSi: 'Les notifications sont activées sur cet appareil.', notNo: 'Les notifications ne sont pas activées sur cet appareil.', notNonSupp: 'Ce navigateur ne prend pas en charge les notifications.', notIos: 'Sur iPhone et iPad : ouvrez le site avec Safari, touchez Partager puis « Sur l\'écran d\'accueil ». Ouvrez ensuite Killa Records depuis l\'écran d\'accueil et activez ici les notifications.', notNegate: 'Vous avez bloqué les notifications pour ce site : vous pouvez les réactiver dans les réglages du navigateur.', notOk: 'C\'est fait : les notifications sont activées.', notVia: 'Notifications désactivées sur cet appareil.', scriviAz: 'Écrire à l\'entreprise', scriviCand: 'Écrire un message', accediScrivi: 'Pour écrire à l\'entreprise, connectez-vous ou créez votre profil sur cette page.', contattiT: 'Comment les entreprises peuvent-elles vous contacter ?', mostraContatti: 'Montrer mon téléphone et mon e-mail aux entreprises vérifiées. Sinon, elles peuvent vous écrire seulement avec les messages de Spiegamelo.', accettaMsg: 'Les entreprises vérifiées peuvent m\'écrire avec les messages de Spiegamelo.', soloMsg: 'Joignable seulement par les messages de Spiegamelo.', noMsg: 'N\'accepte pas de messages des entreprises.', msgLista: 'Liste des conversations', aziendaNonVer: 'L\'entreprise n\'est plus vérifiée.',
      nascT: 'Date de naissance :', nascAiuto: 'Elle sert à savoir si vous avez l\'âge de travailler. Les entreprises ne la voient pas : elles voient seulement si vous êtes mineur.', nascErr: 'Écrivez votre date de naissance.', etaErr: 'Il faut avoir au moins 15 ans pour créer un profil.', eta15: 'Vous avez 15 ans : vous pouvez préparer votre profil, mais pour l\'instant vous seul le voyez. Vous pourrez le montrer aux entreprises à 16 ans, l\'âge minimum pour travailler en Italie.', etaMin: 'Vous êtes mineur : seules les entreprises vérifiées peuvent voir votre profil, pas les personnes ayant le lien.', bMin: 'Mineur',
      dispT: 'Êtes-vous disponible pour travailler ?', dispSubito: 'Oui, tout de suite', dispDal: 'Oui, à partir d\'une date', dispNo: 'Pas encore : pour l\'instant je crée seulement le profil', dispData: 'Disponible à partir du (date) :', dispErr: 'Écrivez la date à partir de laquelle vous êtes disponible.', bSubito: 'Disponible tout de suite', bDal: 'Disponible à partir du', bNo: 'Pas disponible pour l\'instant', candTutti: 'Afficher aussi les personnes pas disponibles pour l\'instant',
      personaT: 'Mon profil de travailleur', nome: 'Prénom :', cognome: 'Nom :', citta: 'Ville où vous vivez ou cherchez un emploi :', cerca: 'Quel emploi cherchez-vous ?', telefono: 'Téléphone (facultatif) :', presentazione: 'Quelques mots sur vous (facultatif) :',
      visibilita: 'Qui peut voir votre profil ?', visPriv: 'Moi seulement', visAz: 'Les entreprises vérifiées de Spiegamelo', visTutti: 'Les entreprises vérifiées et toute personne ayant le lien', salva: 'Enregistrer le profil',
      cvT: 'CV', cvSi: 'CV lié au profil.', cvNo: 'Aucun CV lié.', cvImporta: 'Importer le CV depuis cet appareil', cvCrea: 'Créer le CV', cvNiente: 'Je n\'ai pas trouvé de CV fait avec Spiegamelo sur cet appareil.', cvImportato: 'CV importé et enregistré dans le profil.', cvTogli: 'Retirer le CV du profil',
      espT: 'Mes expériences professionnelles', espP: 'Confirmée : l\'entreprise a confirmé que vous y avez travaillé (cela arrive quand vous trouvez un emploi avec une offre de Spiegamelo et appuyez sur « J\'ai trouvé un emploi ici »). Déclarée : vous l\'avez écrite vous-même.', espNessuna: 'Aucune expérience pour l\'instant.',
      stConf: 'Confirmée par l\'entreprise', stDich: 'Déclarée par vous', stAtt: 'En attente de confirmation', stRif: 'Non confirmée par l\'entreprise',
      dal: 'Du', al: 'au', oggi: 'aujourd\'hui', aOggi: 'jusqu\'à aujourd\'hui', elimina: 'Supprimer', eliminata: 'Supprimée.', confElimina: 'Voulez-vous vraiment la supprimer ?',
      aggT: 'Ajoutez un emploi trouvé seul ou via un autre site', azNome: 'Entreprise :', ruolo: 'Poste occupé :', dalL: 'Du (date) :', alL: 'Au (date, vide si vous y travaillez encore) :', aggiungi: 'Ajouter l\'expérience', compila: 'Remplissez l\'entreprise et le poste occupé.',
      pagaD: 'L\'entreprise vous a-t-elle payé ce que l\'offre promettait ?', pagaSi: 'Oui', pagaMeno: 'Non, moins', pagaNonSo: 'Je ne sais pas', pagaAiuto: 'Vous ne savez pas lire la fiche de paie ? Spiegamelo vous aide', pagaGrazie: 'Merci : votre réponse est anonyme et compte seulement dans les chiffres globaux de l\'entreprise.', pagaTua: 'Votre réponse :',
      cancellaT: 'Supprimer le profil', cancellaP: 'Supprimer profil, CV et expériences. Impossible d\'annuler.', cancella: 'Tout supprimer', confCancella: 'Êtes-vous sûr ? Le profil sera supprimé pour toujours.', cancellato: 'Profil supprimé.',
      aziendaT: 'Le profil de mon entreprise', azNomeL: 'Nom de l\'entreprise :', settore: 'Secteur :', piva: 'Numéro de TVA (11 chiffres) :', sito: 'Site internet (facultatif) :', azEmail: 'E-mail public :', azTel: 'Téléphone public (facultatif) :', descr: 'Qui vous êtes et ce que vous faites (facultatif) :',
      verificata: 'Entreprise vérifiée', daVerificare: 'En attente de vérification : nous contrôlons le numéro de TVA, en général sous 1-2 jours ouvrables. Tant qu\'elle n\'est pas vérifiée, la fiche n\'est pas publique.', pivaErr: 'Le numéro de TVA doit avoir 11 chiffres.', nomeErr: 'Écrivez le nom de l\'entreprise.', pivaUsata: 'Ce numéro de TVA a déjà un profil. Si c\'est votre entreprise, écrivez-nous à info@killarecordsgames.com.',
      filialiT: 'Établissements et sièges', filNessuna: 'Aucun site ajouté.', indirizzo: 'Adresse :', provincia: 'Province (sigle) :', aggFil: 'Ajouter le site', cittaErr: 'Écrivez la ville du site.',
      schedaT: 'Votre fiche publique', apriScheda: 'Ouvrir la fiche publique', pubblica: 'Publier une offre', pubblicaP: 'Quand vous publiez une offre sur Spiegamelo Travail en restant connecté avec ce compte et le même numéro de TVA, l\'offre apparaît sur votre fiche.',
      candT: 'Chercher des candidats', candP: 'Des personnes qui ont choisi d\'être visibles par les entreprises vérifiées. Contactez-les seulement pour de vraies offres.', candSolo: 'La recherche de candidats s\'ouvre quand l\'entreprise est vérifiée.', cerca2: 'Chercher', candNessuno: 'Aucun candidat trouvé.', candCosa: 'Emploi :', candDove: 'Ville :',
      bollino: 'Entreprise correcte', bollinoP: 'Badge « Entreprise correcte » : offres vérifiées par Spiegamelo avec un salaire au moins égal au minimum de la convention, et la plupart des travailleurs disent avoir reçu le salaire promis.', pagaNum: 'travailleurs sur', pagaNum2: 'disent avoir reçu le salaire promis.', pagaPochi: 'Encore peu de réponses des travailleurs sur le salaire.',
      annAttivi: 'Offres actives', annNessuno: 'Aucune offre active en ce moment.', vediAnn: 'Voir sur Spiegamelo Travail', sedi: 'Sites', contatti: 'Contacts', schedaNo: 'Fiche introuvable ou entreprise pas encore vérifiée.',
      confT: 'Confirmation d\'un emploi', confP1: 'dit avoir trouvé un emploi chez vous comme', confP2: 'Si c\'est vrai, confirmez-le : l\'expérience « confirmée par l\'entreprise » apparaîtra sur son profil. Nous ne vous demandons aucun jugement sur la personne.', confSi: 'Oui, travaille (ou a travaillé) chez nous', confNo: 'Non, ce n\'est pas vrai', giaDeciso: 'Cette demande a déjà été traitée.',
      avvisoT: 'Alertes par e-mail', ore: 'heures par semaine', lordi: 'euros bruts par mois', settori: ['Bars, restaurants et tourisme', 'Commerce et magasins', 'Nettoyage et services', 'Industrie et artisanat', 'Bâtiment', 'Logistique et transport', 'Santé et aide', 'Agriculture', 'Bureaux et services', 'Autre']
    },
    ro: {
      linguaL: 'Limba paginii:', titolo: 'Profilul meu – Spiegamelo Muncă', intro: 'Pentru cine caută de lucru: CV și experiențe confirmate de firme. Pentru firme: o fișă verificată cu filiale, anunțuri și insigna „Firmă corectă”. Gratuit. Alegi tu dacă ești disponibil imediat, de la o anumită dată sau încă nu. Profilul se poate crea de la 15 ani.',
      torna: 'Înapoi la Spiegamelo Muncă', nota: 'Spiegamelo nu dă note oamenilor: pe profiluri apar doar experiențe confirmate de firme sau scrise de persoană. Insigna „Firmă corectă” se bazează pe anunțurile verificate și pe răspunsurile anonime ale lucrătorilor. Îți poți șterge profilul oricând.', privacy: 'Confidențialitate',
      caricamento: 'Se încarcă…', errore: 'Ceva nu a mers, încearcă din nou.', salvato: 'Salvat.', attendi: 'Așteaptă…',
      entraT: 'Intră în profilul tău', email: 'E-mail:', password: 'Parolă:', entra: 'Intră', dimenticata: 'Am uitat parola', resetInviato: 'Dacă e-mailul este înregistrat, ți-am trimis un link pentru a schimba parola.', sbagliate: 'E-mail sau parolă greșită, sau e-mail încă neconfirmat.',
      creaT: 'Nu ai profil? Creează-l gratuit', pass10: 'Parolă (cel puțin 10 caractere):', accettoAcc: 'Am citit politica de confidențialitate și accept ca Spiegamelo să păstreze datele profilului meu până îl șterg.', crea: 'Creează profilul', creato: 'Ți-am trimis un e-mail: deschide linkul pentru confirmare, apoi revino aici și intră.', passCorta: 'Parola trebuie să aibă cel puțin 10 caractere.', serveAccetto: 'Pentru a crea profilul trebuie să accepți politica de confidențialitate.',
      nuovaPassT: 'Alege o parolă nouă', salvaPass: 'Salvează parola', passSalvata: 'Parola a fost schimbată.',
      ciao: 'Ai intrat ca', esci: 'Ieși',
      sceltaT: 'Ce profil vrei să creezi?', sceltaP: 'Poți avea un singur tip de profil pe cont.', sonoPersona: 'Caut de lucru', sonoAzienda: 'Sunt o firmă',
      msgBtn: 'Mesaje', msgT: 'Mesajele tale', msgNessuna: 'Încă nu ai conversații.', msgCome: 'Pentru a începe: cine caută de lucru apasă „Scrie firmei” într-un anunț verificat sau pe fișa unei firme. Firmele verificate apasă „Scrie un mesaj” în căutarea candidaților.', nonLetti: 'necitite', tornaProf: 'Înapoi la profil', tornaMsg: 'Înapoi la mesaje', convCon: 'Conversație cu', perAnn: 'anunț:', avvisoTruffe: 'Atenție: o firmă serioasă nu îți cere niciodată bani, documente sau date bancare pentru un interviu. Nu da numărul sau e-mailul dacă nu ai încredere.', tu: 'Tu', scrivi: 'Scrie un mesaj:', invioAiuto: 'Enter pentru a trimite, Shift plus Enter pentru rând nou.', invia: 'Trimite', inviato: 'Mesaj trimis.', nuovoDa: 'Mesaj nou de la', blocca: 'Blochează conversația', sblocca: 'Deblochează conversația', bloccataTu: 'Ai blocat această conversație: nimeni nu poate scrie până nu o deblochezi.', bloccataAltro: 'Această conversație a fost blocată: nu se pot trimite mesaje.', segnala: 'Raportează conversația', motivo: 'De ce o raportezi? De exemplu: cerere de bani, insulte, țeapă.', inviaSegn: 'Trimite raportarea', segnalaInfo: 'Vom citi mesajele acestei conversații doar pentru a verifica raportarea.', nessunMsg: 'Încă nu sunt mesaje: scrie tu primul.', notT: 'Notificări pe acest dispozitiv', notP: 'Te anunțăm când primești un mesaj sau când o firmă îți confirmă locul de muncă, chiar și cu site-ul închis.', notAttiva: 'Activează notificările', notDisattiva: 'Dezactivează notificările', notSi: 'Notificările sunt active pe acest dispozitiv.', notNo: 'Notificările nu sunt active pe acest dispozitiv.', notNonSupp: 'Acest browser nu suportă notificările.', notIos: 'Pe iPhone și iPad: deschide site-ul cu Safari, apasă Partajează și apoi „Adaugă pe ecranul principal”. Apoi deschide Killa Records de pe ecranul principal și activează aici notificările.', notNegate: 'Ai blocat notificările pentru acest site: le poți reactiva din setările browserului.', notOk: 'Gata: notificările sunt active.', notVia: 'Notificări dezactivate pe acest dispozitiv.', scriviAz: 'Scrie firmei', scriviCand: 'Scrie un mesaj', accediScrivi: 'Ca să scrii firmei, intră sau creează-ți profilul pe această pagină.', contattiT: 'Cum te pot contacta firmele?', mostraContatti: 'Arată telefonul și e-mailul meu firmelor verificate. Dacă nu bifezi, îți pot scrie doar cu mesajele Spiegamelo.', accettaMsg: 'Firmele verificate îmi pot scrie cu mesajele Spiegamelo.', soloMsg: 'Poate fi contactat doar cu mesajele Spiegamelo.', noMsg: 'Nu primește mesaje de la firme.', msgLista: 'Lista conversațiilor', aziendaNonVer: 'Firma nu mai este verificată.',
      nascT: 'Data nașterii:', nascAiuto: 'Ne trebuie ca să știm dacă ai vârsta pentru a lucra. Firmele nu o văd: văd doar dacă ești minor.', nascErr: 'Scrie data nașterii.', etaErr: 'Pentru a crea profilul trebuie să ai cel puțin 15 ani.', eta15: 'Ai 15 ani: îți poți pregăti profilul, dar deocamdată îl vezi doar tu. Îl vei putea arăta firmelor când împlinești 16 ani, vârsta minimă de muncă în Italia.', etaMin: 'Ești minor: profilul îl pot vedea doar firmele verificate, nu cei care au linkul.', bMin: 'Minor',
      dispT: 'Ești disponibil să lucrezi?', dispSubito: 'Da, imediat', dispDal: 'Da, de la o anumită dată', dispNo: 'Încă nu: deocamdată doar creez profilul', dispData: 'Disponibil de la (data):', dispErr: 'Scrie de la ce dată ești disponibil.', bSubito: 'Disponibil imediat', bDal: 'Disponibil de la', bNo: 'Indisponibil deocamdată', candTutti: 'Arată și persoanele indisponibile deocamdată',
      personaT: 'Profilul meu de lucrător', nome: 'Prenume:', cognome: 'Nume:', citta: 'Orașul unde locuiești sau cauți de lucru:', cerca: 'Ce loc de muncă cauți?', telefono: 'Telefon (opțional):', presentazione: 'Câteva rânduri despre tine (opțional):',
      visibilita: 'Cine îți poate vedea profilul?', visPriv: 'Doar eu', visAz: 'Firmele verificate de pe Spiegamelo', visTutti: 'Firmele verificate și oricine are linkul', salva: 'Salvează profilul',
      cvT: 'CV', cvSi: 'CV legat de profil.', cvNo: 'Niciun CV legat.', cvImporta: 'Importă CV-ul de pe acest dispozitiv', cvCrea: 'Creează CV-ul', cvNiente: 'Nu am găsit pe acest dispozitiv un CV făcut cu Spiegamelo.', cvImportato: 'CV importat și salvat în profil.', cvTogli: 'Scoate CV-ul din profil',
      espT: 'Experiențele mele de muncă', espP: 'Confirmată: firma a confirmat că ai lucrat acolo (se întâmplă când găsești de lucru cu un anunț Spiegamelo și apeși „Am găsit de lucru aici”). Declarată: ai scris-o tu.', espNessuna: 'Nicio experiență încă.',
      stConf: 'Confirmată de firmă', stDich: 'Declarată de tine', stAtt: 'În așteptarea confirmării', stRif: 'Neconfirmată de firmă',
      dal: 'De la', al: 'până la', oggi: 'azi', aOggi: 'până azi', elimina: 'Șterge', eliminata: 'Ștearsă.', confElimina: 'Chiar vrei să o ștergi?',
      aggT: 'Adaugă un loc de muncă găsit singur sau cu alt site', azNome: 'Firma:', ruolo: 'Munca făcută:', dalL: 'De la (data):', alL: 'Până la (data, gol dacă încă lucrezi acolo):', aggiungi: 'Adaugă experiența', compila: 'Completează firma și munca făcută.',
      pagaD: 'Firma te-a plătit cât promitea anunțul?', pagaSi: 'Da', pagaMeno: 'Nu, mai puțin', pagaNonSo: 'Nu știu', pagaAiuto: 'Nu știi să citești fluturașul de salariu? Te ajută Spiegamelo', pagaGrazie: 'Mulțumim: răspunsul tău este anonim și contează doar în cifrele totale ale firmei.', pagaTua: 'Răspunsul tău:',
      cancellaT: 'Șterge profilul', cancellaP: 'Șterge profilul, CV-ul și experiențele. Nu se poate anula.', cancella: 'Șterge tot', confCancella: 'Ești sigur? Profilul va fi șters pentru totdeauna.', cancellato: 'Profil șters.',
      aziendaT: 'Profilul firmei mele', azNomeL: 'Numele firmei:', settore: 'Sector:', piva: 'Cod fiscal / TVA (11 cifre):', sito: 'Site (opțional):', azEmail: 'E-mail public:', azTel: 'Telefon public (opțional):', descr: 'Cine sunteți și ce faceți (opțional):',
      verificata: 'Firmă verificată', daVerificare: 'În așteptarea verificării: controlăm codul TVA, de obicei în 1-2 zile lucrătoare. Până la verificare, fișa nu este publică.', pivaErr: 'Codul TVA trebuie să aibă 11 cifre.', nomeErr: 'Scrie numele firmei.', pivaUsata: 'Acest cod TVA are deja un profil. Dacă este firma ta, scrie-ne la info@killarecordsgames.com.',
      filialiT: 'Filiale și sedii', filNessuna: 'Niciun sediu adăugat.', indirizzo: 'Adresa:', provincia: 'Provincia (sigla):', aggFil: 'Adaugă sediul', cittaErr: 'Scrie orașul sediului.',
      schedaT: 'Fișa ta publică', apriScheda: 'Deschide fișa publică', pubblica: 'Publică un anunț', pubblicaP: 'Când publici un anunț pe Spiegamelo Muncă rămânând conectat cu acest cont și cu același cod TVA, anunțul apare în fișa ta.',
      candT: 'Caută candidați', candP: 'Persoane care au ales să fie văzute de firmele verificate. Contactează-le doar pentru oferte de muncă reale.', candSolo: 'Căutarea candidaților se deschide când firma este verificată.', cerca2: 'Caută', candNessuno: 'Niciun candidat găsit.', candCosa: 'Munca:', candDove: 'Orașul:',
      bollino: 'Firmă corectă', bollinoP: 'Insigna „Firmă corectă”: anunțuri verificate de Spiegamelo cu salariu cel puțin la minimul contractului, iar majoritatea lucrătorilor spun că au primit salariul promis.', pagaNum: 'lucrători din', pagaNum2: 'spun că au primit salariul promis.', pagaPochi: 'Încă puține răspunsuri ale lucrătorilor despre salariu.',
      annAttivi: 'Anunțuri active', annNessuno: 'Niciun anunț activ acum.', vediAnn: 'Vezi pe Spiegamelo Muncă', sedi: 'Sedii', contatti: 'Contact', schedaNo: 'Fișă negăsită sau firmă încă neverificată.',
      confT: 'Confirmarea unui loc de muncă', confP1: 'spune că a găsit de lucru la voi ca', confP2: 'Dacă este adevărat, confirmați: pe profilul său va apărea experiența „confirmată de firmă”. Nu vă cerem nicio părere despre persoană.', confSi: 'Da, lucrează (sau a lucrat) la noi', confNo: 'Nu, nu este adevărat', giaDeciso: 'Această cerere a fost deja decisă.',
      avvisoT: 'Alerte pe e-mail', ore: 'ore pe săptămână', lordi: 'euro brut pe lună', settori: ['Baruri, restaurante și turism', 'Comerț și magazine', 'Curățenie și servicii', 'Industrie și meșteșuguri', 'Construcții', 'Logistică și transport', 'Sănătate și îngrijire', 'Agricultură', 'Birouri și servicii', 'Altele']
    }
  };
  var LANG = 'it';
  try { var sv = localStorage.getItem('spiegamelo-lingua'); if (T[sv]) LANG = sv; } catch (e) {}
  if (T[Q.get('lingua')]) LANG = Q.get('lingua');
  function t(k) { return (T[LANG] && T[LANG][k] != null) ? T[LANG][k] : T.it[k]; }
  function data(d) { if (!d) return t('oggi'); try { return new Date(d + 'T12:00:00').toLocaleDateString({ it: 'it-IT', en: 'en-GB', ar: 'ar', fr: 'fr-FR', ro: 'ro-RO' }[LANG], { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return d; } }
  function euro(n) { return Number(n).toFixed(2).replace('.', ','); }
  function stato(m, ok) { var s = $('pf-stato'); s.textContent = ''; setTimeout(function () { s.textContent = m || ''; s.className = ok === false ? 'lv-rosso' : 'sp-muto'; }, 50); }
  function testiFissi() {
    document.documentElement.lang = LANG; document.documentElement.dir = LANG === 'ar' ? 'rtl' : 'ltr';
    $('pf-lingua-l').textContent = t('linguaL'); $('pf-titolo').textContent = t('titolo'); $('pf-intro').textContent = t('intro'); $('pf-torna').textContent = t('torna');
    $('pf-nota').innerHTML = esc(t('nota')) + ' <a href="/privacy#spiegamelo-profili">' + esc(t('privacy')) + '</a>.';
    document.title = t('titolo') + ' | Killa Records';
    $('pf-lingua').value = LANG;
  }
  async function fn(corpo) {
    var s = (await client.auth.getSession()).data.session;
    var r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (s ? s.access_token : window.KILLA_SUPABASE_KEY) }, body: JSON.stringify(corpo) });
    var d = {}; try { d = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error(d.errore || t('errore'));
    return d;
  }
  function campo(id, label, val, extra) { return '<p><label for="' + id + '">' + esc(label) + '</label><br><input id="' + id + '" class="lv-campo" value="' + esc(val || '') + '" ' + (extra || 'type="text"') + '></p>'; }
  function area(id, label, val) { return '<p><label for="' + id + '">' + esc(label) + '</label><br><textarea id="' + id + '" class="lv-campo" maxlength="800">' + esc(val || '') + '</textarea></p>'; }
  var app = function () { return $('pf-app'); };
  function focusH(id) { var h = $(id); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); } }

  // ---------- Viste senza accesso: conferma azienda, avvisi, scheda pubblica ----------
  async function vistaConferma(tok) {
    app().innerHTML = '<section class="sp-card" aria-labelledby="cf-h"><h2 id="cf-h">' + esc(t('confT')) + '</h2><div id="cf-c">' + esc(t('caricamento')) + '</div></section>';
    try {
      var d = await fn({ compito: 'esp_vedi', token: tok });
      var c = $('cf-c');
      if (d.stato !== 'in_attesa') { c.innerHTML = '<p>' + esc(t('giaDeciso')) + '</p>'; return; }
      c.innerHTML = '<p><strong translate="no">' + esc(d.persona) + '</strong> ' + esc(t('confP1')) + ' <strong translate="no">' + esc(d.ruolo) + '</strong> (' + esc(d.azienda) + (d.citta ? ', ' + esc(d.citta) : '') + ') – ' + esc(t('dal')) + ' ' + esc(data(d.dal)) + '.</p><p>' + esc(t('confP2')) + '</p>' +
        '<div class="sp-riga"><button type="button" class="sp-btn" id="cf-si">' + esc(t('confSi')) + '</button><button type="button" class="sp-btn sec" id="cf-no">' + esc(t('confNo')) + '</button></div><p id="cf-out" aria-live="polite"></p>';
      ['si', 'no'].forEach(function (k) {
        $('cf-' + k).addEventListener('click', async function () {
          try { var r = await fn({ compito: 'esp_conferma', token: tok, esito: k }); $('cf-out').textContent = r.messaggio; $('cf-si').disabled = $('cf-no').disabled = true; }
          catch (e) { $('cf-out').textContent = e.message; }
        });
      });
      focusH('cf-h');
    } catch (e) { $('cf-c').textContent = e.message; }
  }
  async function vistaAvviso(tok, conferma) {
    app().innerHTML = '<section class="sp-card" aria-labelledby="av-h"><h2 id="av-h">' + esc(t('avvisoT')) + '</h2><p id="av-c">' + esc(t('caricamento')) + '</p><p><a href="/spiegamelo-lavoro#lv-h-cerca">' + esc(t('torna')) + '</a></p></section>';
    try { var d = await fn({ compito: conferma ? 'avviso_conferma' : 'avviso_cancella', token: tok }); $('av-c').textContent = d.messaggio; } catch (e) { $('av-c').textContent = e.message; }
    focusH('av-h');
  }
  async function vistaScheda(id) {
    app().innerHTML = '<p class="sp-card">' + esc(t('caricamento')) + '</p>';
    var r = await client.rpc('sl_scheda_azienda', { p_id: +id });
    var a = r.data;
    if (r.error || !a) { app().innerHTML = '<section class="sp-card"><h2 id="sc-h">' + esc(t('schedaNo')) + '</h2></section>'; focusH('sc-h'); return; }
    var tot = a.paga_si + a.paga_meno;
    var h = '<section class="sp-card" aria-labelledby="sc-h"><h2 id="sc-h" translate="no">' + esc(a.nome) + '</h2>' +
      '<p><span class="pf-badge pf-ok">✔ ' + esc(t('verificata')) + '</span>' + (a.bollino ? '<span class="pf-badge pf-bollino">★ ' + esc(t('bollino')) + '</span>' : '') + '</p>' +
      (a.settore ? '<p>' + esc(t('settore')) + ' ' + esc(a.settore) + '</p>' : '') + (a.descrizione ? '<p translate="no">' + esc(a.descrizione) + '</p>' : '') +
      (a.bollino ? '<p class="sp-muto">' + esc(t('bollinoP')) + '</p>' : '') +
      '<p>' + (tot >= 3 ? a.paga_si + ' ' + esc(t('pagaNum')) + ' ' + tot + ' ' + esc(t('pagaNum2')) : esc(t('pagaPochi'))) + '</p>' +
      ((a.sito || a.email || a.telefono) ? '<h3>' + esc(t('contatti')) + '</h3>' : '') + '<ul>' + (a.sito ? '<li><a href="' + esc(/^https?:/.test(a.sito) ? a.sito : 'https://' + a.sito) + '" target="_blank" rel="noopener nofollow">' + esc(a.sito) + '</a></li>' : '') +
      (a.email ? '<li><a href="mailto:' + esc(a.email) + '">' + esc(a.email) + '</a></li>' : '') + (a.telefono ? '<li><a href="tel:' + esc(a.telefono.replace(/\s/g, '')) + '">' + esc(a.telefono) + '</a></li>' : '') + '</ul>' +
      '<p><button type="button" class="sp-btn" id="b-scrivi-az">' + esc(t('scriviAz')) + '</button></p><p id="st-scrivi" aria-live="polite"></p>' +
      '<h3>' + esc(t('sedi')) + '</h3>' + (a.filiali.length ? '<ul translate="no">' + a.filiali.map(function (f) { return '<li>' + esc([f.indirizzo, f.citta, f.provincia ? '(' + f.provincia + ')' : ''].filter(Boolean).join(', ').replace(', (', ' (')) + '</li>'; }).join('') + '</ul>' : '<p>' + esc(t('filNessuna')) + '</p>') +
      '<h3>' + esc(t('annAttivi')) + '</h3>' + (a.annunci.length ? '<ul>' + a.annunci.map(function (x) { return '<li><strong translate="no">' + esc(x.titolo) + '</strong> – ' + esc(x.citta) + ' · ' + x.ore + ' ' + esc(t('ore')) + ' · ' + euro(x.paga) + ' ' + esc(t('lordi')) + ' · <a href="/spiegamelo-lavoro?cosa=' + encodeURIComponent(x.titolo) + '&dove=' + encodeURIComponent(x.citta) + '#lv-h-cerca">' + esc(t('vediAnn')) + '</a></li>'; }).join('') + '</ul>' : '<p>' + esc(t('annNessuno')) + '</p>') +
      '</section>';
    app().innerHTML = h; focusH('sc-h');
    $('b-scrivi-az').addEventListener('click', async function () {
      var se = (await client.auth.getSession()).data.session;
      if (!se) { $('st-scrivi').innerHTML = esc(t('accediScrivi')) + ' <a href="/spiegamelo-profilo">' + esc(t('titolo')) + '</a>'; return; }
      S.utente = se.user; await carica();
      await apriChat('sl_chat_apri_persona', { p_azienda: +id, p_annuncio: null }, $('st-scrivi'));
    });
  }

  // ---------- Accesso ----------
  function vistaAccesso() {
    app().innerHTML =
      '<section class="sp-card" aria-labelledby="ac-h1"><h2 id="ac-h1">' + esc(t('entraT')) + '</h2><form id="f-entra">' + campo('e-mail', t('email'), '', 'type="email" autocomplete="email" required') + campo('e-pass', t('password'), '', 'type="password" autocomplete="current-password" required') +
      '<div class="sp-riga"><button type="submit" class="sp-btn">' + esc(t('entra')) + '</button><button type="button" class="sp-btn sec" id="b-dim">' + esc(t('dimenticata')) + '</button></div><p id="st-e" aria-live="polite"></p></form></section>' +
      '<section class="sp-card" aria-labelledby="ac-h2"><h2 id="ac-h2">' + esc(t('creaT')) + '</h2><form id="f-crea">' + campo('c-mail', t('email'), '', 'type="email" autocomplete="email" required') + campo('c-pass', t('pass10'), '', 'type="password" autocomplete="new-password" minlength="10" required') +
      '<p><label><input type="checkbox" id="c-acc"> ' + esc(t('accettoAcc')) + ' <a href="/privacy#spiegamelo-profili">' + esc(t('privacy')) + '</a></label></p><button type="submit" class="sp-btn">' + esc(t('crea')) + '</button><p id="st-c" aria-live="polite"></p></form></section>';
    $('f-entra').addEventListener('submit', async function (e) {
      e.preventDefault(); $('st-e').textContent = t('attendi');
      var r = await client.auth.signInWithPassword({ email: $('e-mail').value.trim(), password: $('e-pass').value });
      if (r.error) { $('st-e').textContent = t('sbagliate'); return; }
      await avvia();
    });
    $('b-dim').addEventListener('click', async function () {
      var m = $('e-mail').value.trim(); if (!m) { $('e-mail').focus(); return; }
      await client.auth.resetPasswordForEmail(m, { redirectTo: location.origin + '/spiegamelo-profilo' });
      $('st-e').textContent = t('resetInviato');
    });
    $('f-crea').addEventListener('submit', async function (e) {
      e.preventDefault(); var st = $('st-c');
      if ($('c-pass').value.length < 10) { st.textContent = t('passCorta'); return; }
      if (!$('c-acc').checked) { st.textContent = t('serveAccetto'); return; }
      st.textContent = t('attendi');
      var r = await client.auth.signUp({ email: $('c-mail').value.trim(), password: $('c-pass').value, options: { emailRedirectTo: location.origin + '/spiegamelo-profilo' } });
      st.textContent = r.error ? (r.error.message || t('errore')) : t('creato');
    });
  }
  function vistaNuovaPassword() {
    app().innerHTML = '<section class="sp-card" aria-labelledby="np-h"><h2 id="np-h">' + esc(t('nuovaPassT')) + '</h2><form id="f-np">' + campo('np-pass', t('pass10'), '', 'type="password" autocomplete="new-password" minlength="10" required') + '<button type="submit" class="sp-btn">' + esc(t('salvaPass')) + '</button><p id="st-np" aria-live="polite"></p></form></section>';
    $('f-np').addEventListener('submit', async function (e) {
      e.preventDefault(); if ($('np-pass').value.length < 10) { $('st-np').textContent = t('passCorta'); return; }
      var r = await client.auth.updateUser({ password: $('np-pass').value });
      $('st-np').textContent = r.error ? t('errore') : t('passSalvata');
      if (!r.error) setTimeout(avvia, 1500);
    });
    focusH('np-h');
  }

  // ---------- Dati dell'utente ----------
  async function carica() {
    var u = S.utente.id;
    var [p, a, e, pg] = await Promise.all([
      client.from('sl_persone').select('*').eq('user_id', u).maybeSingle(),
      client.from('sl_aziende').select('*').eq('user_id', u).maybeSingle(),
      client.from('sl_esperienze').select('id, azienda_nome, ruolo, citta, dal, al, stato, annuncio_id').eq('user_id', u).order('dal', { ascending: false, nullsFirst: false }),
      client.rpc('sl_mie_risposte_paga')
    ]);
    await caricaChat();
    S.persona = p.data; S.azienda = a.data; S.esperienze = e.data || []; S.paga = {};
    (pg.data || []).forEach(function (x) { S.paga[x.esperienza_id] = x.esito; });
    S.filiali = [];
    if (S.azienda) { var f = await client.from('sl_filiali').select('*').eq('azienda_id', S.azienda.id).order('citta'); S.filiali = f.data || []; }
  }
  function nonLetti() { return (S.chat || []).reduce(function (n, c) { return n + (c.non_letti || 0); }, 0); }
  function testaUtente() { var n = nonLetti(); return '<p class="sp-card">' + esc(t('ciao')) + ' <strong>' + esc(S.utente.email) + '</strong> · <button type="button" class="sp-btn" id="b-msg">' + esc(t('msgBtn')) + (n ? ' (' + n + ' ' + esc(t('nonLetti')) + ')' : '') + '</button> <button type="button" class="sp-btn sec" id="b-esci">' + esc(t('esci')) + '</button></p>'; }
  function collegaEsci() { $('b-esci').addEventListener('click', async function () { chiudiChat(); await client.auth.signOut(); S.utente = null; vistaAccesso(); stato(''); }); var bm = $('b-msg'); if (bm) bm.addEventListener('click', function () { vistaMessaggi(); }); }
  function vistaProfilo() { chiudiChat(); if (S.persona) vistaPersona(); else if (S.azienda) vistaAzienda(); else vistaScelta(); }

  // ---------- Messaggi ----------
  var CH = { id: null, canale: null, timer: null, ultimo: 0, conv: null };
  function chiudiChat() { if (CH.canale) { try { client.removeChannel(CH.canale); } catch (e) {} } if (CH.timer) clearInterval(CH.timer); CH.id = null; CH.canale = null; CH.timer = null; }
  async function caricaChat() { var r = await client.rpc('sl_chat_lista'); S.chat = r.data || []; }
  function ora(d) { var x = new Date(d), oggi = new Date(); var o = x.toLocaleTimeString({ it: 'it-IT', en: 'en-GB', ar: 'ar', fr: 'fr-FR', ro: 'ro-RO' }[LANG], { hour: '2-digit', minute: '2-digit' }); return x.toDateString() === oggi.toDateString() ? o : x.toLocaleDateString({ it: 'it-IT', en: 'en-GB', ar: 'ar', fr: 'fr-FR', ro: 'ro-RO' }[LANG], { day: 'numeric', month: 'short' }) + ' ' + o; }
  function b64u(s) { var p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  async function regSW() { return navigator.serviceWorker.getRegistration('/').then(function (r) { return r || navigator.serviceWorker.register('/sw.js'); }); }
  async function statoNotifiche() {
    var box = $('nt-stato'), b1 = $('nt-on'), b2 = $('nt-off'); if (!box) return;
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) { box.textContent = ios && !standalone ? t('notIos') : t('notNonSupp'); b1.hidden = b2.hidden = true; return; }
    var attive = false;
    try { var reg = await regSW(), sub = await reg.pushManager.getSubscription(); if (sub && Notification.permission === 'granted') { var r = await client.rpc('sl_push_attiva', { p_endpoint: sub.endpoint }); attive = !!r.data; } } catch (e) {}
    box.textContent = attive ? t('notSi') : (Notification.permission === 'denied' ? t('notNegate') : t('notNo'));
    b1.hidden = attive || Notification.permission === 'denied'; b2.hidden = !attive;
  }
  async function attivaNotifiche() {
    try {
      var perm = await Notification.requestPermission();
      if (perm !== 'granted') { $('nt-stato').textContent = t('notNegate'); return; }
      var reg = await regSW(); await navigator.serviceWorker.ready;
      var sub = await reg.pushManager.getSubscription();
      if (!sub) {
        var rk = await fetch(window.KILLA_SUPABASE_URL + '/functions/v1/killa-push', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + window.KILLA_SUPABASE_KEY }, body: JSON.stringify({ azione: 'chiave' }) });
        var k = (await rk.json()).chiave; if (!k) throw new Error('chiave');
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(k) });
      }
      var j = sub.toJSON();
      var r = await client.rpc('sl_push_salva', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
      if (r.error) throw r.error;
      try { localStorage.removeItem('spiegamelo-push-no'); } catch (e) {}
      await statoNotifiche(); stato(t('notOk')); $('nt-off').focus();
    } catch (e) { $('nt-stato').textContent = t('errore'); }
  }
  async function disattivaNotifiche() {
    try { localStorage.setItem('spiegamelo-push-no', '1'); } catch (e) {}
    try { var reg = await regSW(), sub = await reg.pushManager.getSubscription(); if (sub) await client.rpc('sl_push_togli', { p_endpoint: sub.endpoint }); } catch (e) {}
    await statoNotifiche(); stato(t('notVia')); $('nt-on').focus();
  }
  // Se su questo dispositivo le notifiche di Killa Records sono già attive, le usiamo anche per i messaggi (tranne se la persona le ha disattivate qui)
  async function collegaNotificheApp() {
    try {
      if (localStorage.getItem('spiegamelo-push-no') === '1') return;
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || Notification.permission !== 'granted') return;
      var reg = await navigator.serviceWorker.getRegistration('/'); if (!reg) return;
      var sub = await reg.pushManager.getSubscription(); if (!sub) return;
      var a = await client.rpc('sl_push_attiva', { p_endpoint: sub.endpoint }); if (a.data) return;
      var j = sub.toJSON(); await client.rpc('sl_push_salva', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
    } catch (e) {}
  }
  async function vistaMessaggi() {
    chiudiChat(); app().onclick = null;
    await caricaChat();
    var h = testaUtente() + '<section class="sp-card" aria-labelledby="ms-h"><h2 id="ms-h">' + esc(t('msgT')) + '</h2>' +
      (S.chat.length ? '<ul class="pf-lista" aria-label="' + esc(t('msgLista')) + '">' + S.chat.map(function (c) {
        return '<li><button type="button" class="sp-btn sec" data-conv="' + c.id + '"><span translate="no">' + esc(c.altro) + '</span>' + (c.non_letti ? ' – ' + c.non_letti + ' ' + esc(t('nonLetti')) : '') + '</button>' +
          '<p class="sp-muto">' + (c.annuncio ? esc(t('perAnn')) + ' <span translate="no">' + esc(c.annuncio) + '</span> · ' : '') + esc(ora(c.ultimo)) + (c.anteprima ? ' · <span translate="no">' + esc(c.anteprima) + '</span>' : '') + '</p></li>';
      }).join('') + '</ul>' : '<p>' + esc(t('msgNessuna')) + '</p>') +
      '<p class="sp-muto">' + esc(t('msgCome')) + '</p><p><button type="button" class="sp-btn sec" id="b-prof">' + esc(t('tornaProf')) + '</button></p></section>' +
      '<section class="sp-card" aria-labelledby="nt-h"><h2 id="nt-h">' + esc(t('notT')) + '</h2><p class="sp-muto">' + esc(t('notP')) + '</p><p id="nt-stato" aria-live="polite"></p>' +
      '<div class="sp-riga"><button type="button" class="sp-btn" id="nt-on" hidden>' + esc(t('notAttiva')) + '</button><button type="button" class="sp-btn sec" id="nt-off" hidden>' + esc(t('notDisattiva')) + '</button></div></section>';
    app().innerHTML = h; collegaEsci();
    $('b-prof').addEventListener('click', vistaProfilo);
    $('nt-on').addEventListener('click', attivaNotifiche); $('nt-off').addEventListener('click', disattivaNotifiche);
    app().onclick = function (e) { var b = e.target.closest('[data-conv]'); if (b) vistaChat(+b.getAttribute('data-conv')); };
    statoNotifiche();
    focusH('ms-h');
  }
  function liMsg(m, altro) {
    return '<li data-mid="' + m.id + '"><strong>' + esc(m.autore === CH.conv.ruolo ? t('tu') : altro) + '</strong>, <time datetime="' + esc(m.creato) + '">' + esc(ora(m.creato)) + '</time>: <span class="ch-testo" translate="no">' + esc(m.testo) + '</span></li>';
  }
  function aggiungiMsg(m, annuncia) {
    if (!CH.conv || m.conversazione_id && m.conversazione_id !== CH.id) return;
    if (document.querySelector('#ch-lista [data-mid="' + m.id + '"]')) return;
    var l = $('ch-lista'); if (!l) return;
    var vuoto = $('ch-vuoto'); if (vuoto) vuoto.remove();
    l.insertAdjacentHTML('beforeend', liMsg(m, CH.conv.altro));
    CH.ultimo = Math.max(CH.ultimo, m.id);
    if (m.autore !== CH.conv.ruolo) {
      if (annuncia) { var lv = $('ch-live'); lv.textContent = ''; setTimeout(function () { lv.textContent = t('nuovoDa') + ' ' + CH.conv.altro + ': ' + m.testo; }, 50); }
      client.rpc('sl_chat_letto', { p_conv: CH.id });
    }
  }
  async function nuoviMsg() {
    if (!CH.id) return;
    var r = await client.from('sl_messaggi').select('id, autore, testo, creato').eq('conversazione_id', CH.id).gt('id', CH.ultimo).order('id').limit(50);
    (r.data || []).forEach(function (m) { aggiungiMsg(m, true); });
  }
  async function vistaChat(id) {
    chiudiChat(); app().onclick = null;
    await caricaChat();
    var c = S.chat.filter(function (x) { return x.id === id; })[0];
    if (!c) { vistaMessaggi(); stato(t('errore'), false); return; }
    CH.id = id; CH.conv = c; CH.ultimo = 0; c.non_letti = 0;
    var r = await client.from('sl_messaggi').select('id, autore, testo, creato').eq('conversazione_id', id).order('id', { ascending: false }).limit(200);
    var msgs = (r.data || []).reverse();
    var bloc = c.bloccata ? (c.bloccata === c.ruolo ? t('bloccataTu') : t('bloccataAltro')) : (c.ruolo === 'persona' && !c.verificata ? t('aziendaNonVer') : '');
    var h = testaUtente() + '<section class="sp-card" aria-labelledby="ch-h"><h2 id="ch-h">' + esc(t('convCon')) + ' <span translate="no">' + esc(c.altro) + '</span></h2>' +
      (c.annuncio ? '<p>' + esc(t('perAnn')) + ' <span translate="no">' + esc(c.annuncio) + '</span></p>' : '') +
      (c.ruolo === 'persona' ? '<p><a href="/spiegamelo-profilo?azienda=' + c.azienda_id + '">' + esc(t('apriScheda')) + '</a></p>' : '') +
      '<p class="sp-avviso">' + esc(t('avvisoTruffe')) + '</p>' +
      '<ol id="ch-lista" class="ch-lista" aria-label="' + esc(t('msgT')) + '">' + msgs.map(function (m) { CH.ultimo = Math.max(CH.ultimo, m.id); return liMsg(m, c.altro); }).join('') + '</ol>' +
      (msgs.length ? '' : '<p id="ch-vuoto">' + esc(t('nessunMsg')) + '</p>') +
      '<div id="ch-live" class="sr-only" aria-live="polite"></div>' +
      (bloc ? '<p class="sp-avviso" id="ch-bloc">' + esc(bloc) + '</p>' :
        '<form id="f-ch"><p><label for="ch-testo">' + esc(t('scrivi')) + '</label><br><textarea id="ch-testo" class="lv-campo" maxlength="2000" rows="3" aria-describedby="ch-aiuto"></textarea></p><p id="ch-aiuto" class="sp-muto">' + esc(t('invioAiuto')) + '</p><button type="submit" class="sp-btn">' + esc(t('invia')) + '</button><p id="st-ch" aria-live="polite"></p></form>') +
      '<div class="sp-riga"><button type="button" class="sp-btn sec" id="b-msgs">' + esc(t('tornaMsg')) + '</button>' +
      (!c.bloccata || c.bloccata === c.ruolo ? '<button type="button" class="sp-btn sec" id="b-blocca">' + esc(c.bloccata ? t('sblocca') : t('blocca')) + '</button>' : '') +
      '<button type="button" class="sp-btn sec" id="b-segn" aria-expanded="false" aria-controls="f-segn">' + esc(t('segnala')) + '</button></div>' +
      '<form id="f-segn" hidden><p><label for="sg-motivo">' + esc(t('motivo')) + '</label><br><textarea id="sg-motivo" class="lv-campo" maxlength="1000" rows="3"></textarea></p><p class="sp-muto">' + esc(t('segnalaInfo')) + '</p><button type="submit" class="sp-btn">' + esc(t('inviaSegn')) + '</button><p id="st-sg" aria-live="polite"></p></form></section>';
    app().innerHTML = h; collegaEsci();
    client.rpc('sl_chat_letto', { p_conv: id });
    $('b-msgs').addEventListener('click', vistaMessaggi);
    if ($('b-blocca')) $('b-blocca').addEventListener('click', async function () { await client.rpc('sl_chat_blocca', { p_conv: id, p_blocca: !c.bloccata }); await vistaChat(id); focusH('ch-h'); });
    $('b-segn').addEventListener('click', function () { var f = $('f-segn'); f.hidden = !f.hidden; this.setAttribute('aria-expanded', String(!f.hidden)); if (!f.hidden) $('sg-motivo').focus(); });
    $('f-segn').addEventListener('submit', async function (e) {
      e.preventDefault(); var st = $('st-sg'), m = $('sg-motivo').value.trim(); if (!m) { st.textContent = t('motivo'); return; }
      try { var d = await fn({ compito: 'chat_segnala', conversazione: id, motivo: m }); st.textContent = d.messaggio; $('sg-motivo').value = ''; } catch (x) { st.textContent = x.message; }
    });
    if ($('f-ch')) {
      var ta = $('ch-testo');
      ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('f-ch').requestSubmit(); } });
      $('f-ch').addEventListener('submit', async function (e) {
        e.preventDefault(); var st = $('st-ch'), v = ta.value.trim(); if (!v) return;
        var bt = this.querySelector('button[type=submit]'); bt.disabled = true;
        var rr = await client.rpc('sl_chat_invia', { p_conv: id, p_testo: v });
        bt.disabled = false;
        if (rr.error) { st.textContent = rr.error.message || t('errore'); return; }
        ta.value = ''; aggiungiMsg(rr.data, false); st.textContent = ''; setTimeout(function () { st.textContent = t('inviato'); }, 50); ta.focus();
        fn({ compito: 'chat_avvisa', conversazione: id }).catch(function () {});
      });
    }
    try {
      CH.canale = client.channel('chat-' + id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'sl_messaggi', filter: 'conversazione_id=eq.' + id }, function (p) { aggiungiMsg(p.new, true); }).subscribe();
    } catch (e) {}
    CH.timer = setInterval(nuoviMsg, 15000);
    focusH('ch-h');
  }
  async function apriChat(rpc, args, out) {
    var r = await client.rpc(rpc, args);
    if (r.error) { if (out) out.textContent = r.error.message || t('errore'); else stato(r.error.message || t('errore'), false); return; }
    history.replaceState(null, '', '/spiegamelo-profilo?chat=' + r.data);
    await vistaChat(r.data);
  }

  function vistaScelta() {
    app().onclick = null;
    app().innerHTML = testaUtente() + '<section class="sp-card" aria-labelledby="sc-h"><h2 id="sc-h">' + esc(t('sceltaT')) + '</h2><p class="sp-muto">' + esc(t('sceltaP')) + '</p><div class="sp-riga"><button type="button" class="sp-btn" id="b-pers">' + esc(t('sonoPersona')) + '</button><button type="button" class="sp-btn" id="b-az">' + esc(t('sonoAzienda')) + '</button></div></section>';
    collegaEsci();
    $('b-pers').addEventListener('click', function () { S.persona = { nome: '', cognome: '', citta: '', cerca: '', telefono: '', presentazione: '', visibilita: 'aziende', cv: null, _nuova: true }; vistaPersona(); });
    $('b-az').addEventListener('click', function () { S.azienda = { nome: '', settore: '', piva: '', sito: '', telefono: '', email: S.utente.email, descrizione: '', verificata: false, _nuova: true }; vistaAzienda(); });
    focusH('sc-h');
  }

  // ---------- Persona ----------
  function eta(d) { if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return null; var n = new Date(d + 'T00:00:00'), o = new Date(); if (isNaN(n) || n > o) return null; var a = o.getFullYear() - n.getFullYear(); if (o.getMonth() < n.getMonth() || (o.getMonth() === n.getMonth() && o.getDate() < n.getDate())) a--; return a; }
  function badgeDisp(p) { var d = p.disponibilita || 'subito'; return d === 'subito' ? '<span class="pf-badge pf-ok">' + esc(t('bSubito')) + '</span>' : d === 'dal' ? '<span class="pf-badge pf-att">' + esc(t('bDal')) + ' ' + esc(data(p.disponibile_dal)) + '</span>' : '<span class="pf-badge pf-dich">' + esc(t('bNo')) + '</span>'; }
  function badge(st) { return { confermata: '<span class="pf-badge pf-ok">✔ ' + esc(t('stConf')) + '</span>', dichiarata: '<span class="pf-badge pf-dich">✎ ' + esc(t('stDich')) + '</span>', in_attesa: '<span class="pf-badge pf-att">⏳ ' + esc(t('stAtt')) + '</span>', rifiutata: '<span class="pf-badge pf-no">✖ ' + esc(t('stRif')) + '</span>' }[st] || ''; }
  function vistaPersona() {
    var p = S.persona;
    var h = testaUtente() + '<section class="sp-card" aria-labelledby="pe-h"><h2 id="pe-h">' + esc(t('personaT')) + '</h2><form id="f-pe"><div class="pf-riga">' +
      campo('pe-nome', t('nome'), p.nome, 'type="text" autocomplete="given-name" required') + campo('pe-cogn', t('cognome'), p.cognome, 'type="text" autocomplete="family-name" required') + '</div><div class="pf-riga">' +
      campo('pe-citta', t('citta'), p.citta, 'type="text" autocomplete="address-level2"') + campo('pe-cerca', t('cerca'), p.cerca) + '</div>' +
      '<p><label for="pe-nasc">' + esc(t('nascT')) + '</label><br><input id="pe-nasc" class="lv-campo" type="date" required aria-describedby="pe-nasc-aiuto pe-eta" autocomplete="bday" value="' + esc(p.nascita || '') + '"></p><p id="pe-nasc-aiuto" class="sp-muto">' + esc(t('nascAiuto')) + '</p><p id="pe-eta" class="sp-avviso" hidden></p>' +
      campo('pe-tel', t('telefono'), p.telefono, 'type="tel" autocomplete="tel"') + area('pe-pres', t('presentazione'), p.presentazione) +
      '<fieldset class="pf"><legend>' + esc(t('dispT')) + '</legend>' + [['subito', 'dispSubito'], ['dal', 'dispDal'], ['no', 'dispNo']].map(function (v) { return '<p><label><input type="radio" name="pe-disp" value="' + v[0] + '"' + ((p.disponibilita || 'subito') === v[0] ? ' checked' : '') + '> ' + esc(t(v[1])) + '</label></p>'; }).join('') +
        '<p id="pe-dal-box"' + (p.disponibilita === 'dal' ? '' : ' hidden') + '><label for="pe-dal">' + esc(t('dispData')) + '</label><br><input id="pe-dal" class="lv-campo" type="date" value="' + esc(p.disponibile_dal || '') + '"></p></fieldset>' +
      '<fieldset class="pf"><legend>' + esc(t('contattiT')) + '</legend><p><label><input type="checkbox" id="pe-msg"' + (p.accetta_messaggi !== false ? ' checked' : '') + '> ' + esc(t('accettaMsg')) + '</label></p><p><label><input type="checkbox" id="pe-mostra"' + (p.mostra_contatti ? ' checked' : '') + '> ' + esc(t('mostraContatti')) + '</label></p></fieldset>' +
      '<fieldset class="pf"><legend>' + esc(t('visibilita')) + '</legend>' + [['privato', 'visPriv'], ['aziende', 'visAz'], ['tutti', 'visTutti']].map(function (v) { return '<p><label><input type="radio" name="pe-vis" value="' + v[0] + '"' + (p.visibilita === v[0] ? ' checked' : '') + '> ' + esc(t(v[1])) + '</label></p>'; }).join('') + '</fieldset>' +
      '<button type="submit" class="sp-btn">' + esc(t('salva')) + '</button><p id="st-pe" aria-live="polite"></p></form></section>';
    if (!p._nuova) {
      h += '<section class="sp-card" aria-labelledby="cv-h"><h2 id="cv-h">' + esc(t('cvT')) + '</h2><p>' + esc(p.cv ? t('cvSi') : t('cvNo')) + '</p><div class="sp-riga"><button type="button" class="sp-btn sec" id="b-cv">' + esc(t('cvImporta')) + '</button>' + (p.cv ? '<button type="button" class="sp-btn sec" id="b-cv-via">' + esc(t('cvTogli')) + '</button>' : '') + '<a class="sp-btn sec" href="/spiegamelo-cv">' + esc(t('cvCrea')) + '</a></div><p id="st-cv" aria-live="polite"></p></section>';
      h += '<section class="sp-card" aria-labelledby="es-h"><h2 id="es-h">' + esc(t('espT')) + '</h2><p class="sp-muto">' + esc(t('espP')) + '</p>' +
        (S.esperienze.length ? '<ul class="pf-lista">' + S.esperienze.map(function (e) {
          var pg = '';
          if (e.stato === 'confermata' && e.annuncio_id) {
            var r = S.paga[e.id];
            pg = '<fieldset class="pf"><legend>' + esc(t('pagaD')) + '</legend>' + (r ? '<p>' + esc(t('pagaTua')) + ' <strong>' + esc(t({ si: 'pagaSi', meno: 'pagaMeno', non_so: 'pagaNonSo' }[r])) + '</strong></p>' : '') +
              '<div class="sp-riga">' + [['si', 'pagaSi'], ['meno', 'pagaMeno'], ['non_so', 'pagaNonSo']].map(function (x) { return '<button type="button" class="sp-btn sec" data-paga="' + e.id + '" data-esito="' + x[0] + '" aria-pressed="' + (r === x[0]) + '">' + esc(t(x[1])) + '</button>'; }).join('') + '</div>' +
              '<p><a href="/spiegamelo">' + esc(t('pagaAiuto')) + '</a></p></fieldset>';
          }
          return '<li><h3 translate="no">' + esc(e.ruolo) + ' – ' + esc(e.azienda_nome) + '</h3><p>' + badge(e.stato) + '</p><p>' + (e.citta ? '<span translate="no">' + esc(e.citta) + '</span> · ' : '') + esc(t('dal')) + ' ' + esc(data(e.dal)) + ' ' + (e.al ? esc(t('al')) + ' ' + esc(data(e.al)) : esc(t('aOggi'))) + '</p>' + pg +
            '<button type="button" class="sp-btn sec" data-elimina="' + e.id + '">' + esc(t('elimina')) + '<span class="sr-only">: ' + esc(e.ruolo) + ' – ' + esc(e.azienda_nome) + '</span></button></li>';
        }).join('') + '</ul>' : '<p>' + esc(t('espNessuna')) + '</p>') +
        '<form id="f-es"><fieldset class="pf"><legend>' + esc(t('aggT')) + '</legend><div class="pf-riga">' + campo('es-az', t('azNome'), '') + campo('es-ru', t('ruolo'), '') + '</div><div class="pf-riga">' + campo('es-ci', t('citta'), '') + campo('es-dal', t('dalL'), '', 'type="date"') + campo('es-al', t('alL'), '', 'type="date"') + '</div>' +
        '<button type="submit" class="sp-btn">' + esc(t('aggiungi')) + '</button><p id="st-es" aria-live="polite"></p></fieldset></form></section>';
      h += sezCancella();
    }
    app().innerHTML = h; collegaEsci();
    $('f-pe').addEventListener('submit', async function (e) {
      e.preventDefault(); var st = $('st-pe');
      var v = document.querySelector('input[name=pe-vis]:checked');
      var dv = document.querySelector('input[name=pe-disp]:checked'), disp = dv ? dv.value : 'subito';
      if (disp === 'dal' && !$('pe-dal').value) { st.textContent = t('dispErr'); $('pe-dal').focus(); return; }
      var rec = { disponibilita: disp, disponibile_dal: disp === 'dal' ? $('pe-dal').value : null, user_id: S.utente.id, nome: $('pe-nome').value.trim().slice(0, 60), cognome: $('pe-cogn').value.trim().slice(0, 60), citta: $('pe-citta').value.trim().slice(0, 80), cerca: $('pe-cerca').value.trim().slice(0, 120), telefono: $('pe-tel').value.trim().slice(0, 30), presentazione: $('pe-pres').value.trim().slice(0, 800), visibilita: v ? v.value : 'aziende', lingua: LANG, aggiornato: new Date().toISOString() };
      var et = eta($('pe-nasc').value);
      if (et == null) { st.textContent = t('nascErr'); $('pe-nasc').focus(); return; }
      if (et < 15) { st.textContent = t('etaErr'); $('pe-nasc').focus(); return; }
      rec.nascita = $('pe-nasc').value; rec.accetta_messaggi = $('pe-msg').checked; rec.mostra_contatti = $('pe-mostra').checked;
      if (et < 16) rec.visibilita = 'privato'; else if (et < 18 && rec.visibilita === 'tutti') rec.visibilita = 'aziende';
      if (!rec.nome || !rec.cognome) { st.textContent = t('nome') + ' ' + t('cognome'); return; }
      var r = await client.from('sl_persone').upsert(rec);
      if (r.error) { st.textContent = t('errore'); return; }
      var nuova = S.persona._nuova; await carica();
      if (nuova) { vistaPersona(); stato(t('salvato')); focusH('cv-h'); } else st.textContent = t('salvato');
    });
    function aggEta() {
      var et = eta($('pe-nasc').value), box = $('pe-eta');
      document.querySelectorAll('input[name=pe-vis]').forEach(function (r) {
        var no = et != null && ((et < 16 && r.value !== 'privato') || (et < 18 && r.value === 'tutti'));
        r.disabled = no; if (no && r.checked) { r.checked = false; var alt = document.querySelector('input[name=pe-vis][value=' + (et < 16 ? 'privato' : 'aziende') + ']'); if (alt) alt.checked = true; }
      });
      var msg = et == null ? '' : et < 15 ? t('etaErr') : et < 16 ? t('eta15') : et < 18 ? t('etaMin') : '';
      box.textContent = msg; box.hidden = !msg;
    }
    $('pe-nasc').addEventListener('change', aggEta); aggEta();
    document.querySelectorAll('input[name=pe-disp]').forEach(function (r) { r.addEventListener('change', function () { $('pe-dal-box').hidden = r.value !== 'dal' || !r.checked; }); });
    if (p._nuova) { focusH('pe-h'); return; }
    $('b-cv').addEventListener('click', async function () {
      var cv = null; try { cv = JSON.parse(localStorage.getItem('spiegamelo-cv') || 'null'); } catch (e) {}
      if (!cv || !(cv.nome || cv.cognome || (cv.esperienze || []).length)) { $('st-cv').textContent = t('cvNiente'); return; }
      var r = await client.from('sl_persone').update({ cv: cv, aggiornato: new Date().toISOString() }).eq('user_id', S.utente.id);
      if (r.error) { $('st-cv').textContent = t('errore'); return; }
      await carica(); vistaPersona(); stato(t('cvImportato')); focusH('cv-h');
    });
    if ($('b-cv-via')) $('b-cv-via').addEventListener('click', async function () { await client.from('sl_persone').update({ cv: null }).eq('user_id', S.utente.id); await carica(); vistaPersona(); stato(t('salvato')); focusH('cv-h'); });
    $('f-es').addEventListener('submit', async function (e) {
      e.preventDefault(); var st = $('st-es');
      var rec = { user_id: S.utente.id, azienda_nome: $('es-az').value.trim().slice(0, 120), ruolo: $('es-ru').value.trim().slice(0, 120), citta: $('es-ci').value.trim().slice(0, 80), dal: $('es-dal').value || null, al: $('es-al').value || null, stato: 'dichiarata' };
      if (!rec.azienda_nome || !rec.ruolo) { st.textContent = t('compila'); return; }
      var r = await client.from('sl_esperienze').insert(rec);
      if (r.error) { st.textContent = t('errore'); return; }
      await carica(); vistaPersona(); stato(t('salvato')); focusH('es-h');
    });
    app().onclick = clicPersona;
    collegaCancella();
  }
  async function clicPersona(e) {
    var b = e.target.closest('[data-elimina]');
    if (b) {
      if (!confirm(t('confElimina'))) return;
      await client.from('sl_esperienze').delete().eq('id', +b.getAttribute('data-elimina')).eq('user_id', S.utente.id);
      await carica(); vistaPersona(); stato(t('eliminata')); focusH('es-h'); return;
    }
    var pg = e.target.closest('[data-paga]');
    if (pg) {
      var r = await client.rpc('sl_paga_rispondi', { p_esperienza: +pg.getAttribute('data-paga'), p_esito: pg.getAttribute('data-esito') });
      if (r.error || r.data !== 'ok') { stato(t('errore'), false); return; }
      await carica(); vistaPersona(); stato(t('pagaGrazie')); focusH('es-h');
    }
  }
  function sezCancella() { return '<section class="sp-card" aria-labelledby="ca-h"><h2 id="ca-h">' + esc(t('cancellaT')) + '</h2><p>' + esc(t('cancellaP')) + '</p><button type="button" class="sp-btn sec" id="b-canc">' + esc(t('cancella')) + '</button></section>'; }
  function collegaCancella() {
    $('b-canc').addEventListener('click', async function () {
      if (!confirm(t('confCancella'))) return;
      if (S.persona && !S.persona._nuova) { await client.from('sl_esperienze').delete().eq('user_id', S.utente.id); await client.from('sl_persone').delete().eq('user_id', S.utente.id); }
      if (S.azienda && !S.azienda._nuova) await client.from('sl_aziende').delete().eq('user_id', S.utente.id);
      await carica(); stato(t('cancellato')); vistaScelta();
    });
  }

  // ---------- Azienda ----------
  function vistaAzienda() {
    var a = S.azienda, sett = t('settori');
    var h = testaUtente() + '<section class="sp-card" aria-labelledby="az-h"><h2 id="az-h">' + esc(t('aziendaT')) + '</h2>' +
      (!a._nuova ? '<p>' + (a.verificata ? '<span class="pf-badge pf-ok">✔ ' + esc(t('verificata')) + '</span>' : '<span class="pf-badge pf-att">⏳ ' + esc(t('daVerificare')) + '</span>') + '</p>' : '') +
      '<form id="f-az"><div class="pf-riga">' + campo('az-n', t('azNomeL'), a.nome, 'type="text" autocomplete="organization" required') + campo('az-p', t('piva'), a.piva, 'type="text" inputmode="numeric" maxlength="13" required') + '</div>' +
      '<p><label for="az-s">' + esc(t('settore')) + '</label><br><select id="az-s" class="lv-campo">' + T.it.settori.map(function (s, i) { return '<option value="' + esc(s) + '"' + (a.settore === s ? ' selected' : '') + '>' + esc(sett[i]) + '</option>'; }).join('') + '</select></p>' +
      '<div class="pf-riga">' + campo('az-e', t('azEmail'), a.email, 'type="email" autocomplete="email"') + campo('az-t', t('azTel'), a.telefono, 'type="tel" autocomplete="tel"') + '</div>' + campo('az-w', t('sito'), a.sito, 'type="url" autocomplete="url"') + area('az-d', t('descr'), a.descrizione) +
      '<button type="submit" class="sp-btn">' + esc(t('salva')) + '</button><p id="st-az" aria-live="polite"></p></form></section>';
    if (!a._nuova) {
      h += '<section class="sp-card" aria-labelledby="fi-h"><h2 id="fi-h">' + esc(t('filialiT')) + '</h2>' +
        (S.filiali.length ? '<ul class="pf-lista">' + S.filiali.map(function (f) { return '<li translate="no">' + esc([f.indirizzo, f.citta].filter(Boolean).join(', ')) + (f.provincia ? ' (' + esc(f.provincia) + ')' : '') + ' <button type="button" class="sp-btn sec" data-elfil="' + f.id + '">' + esc(t('elimina')) + '<span class="sr-only">: ' + esc(f.citta) + '</span></button></li>'; }).join('') + '</ul>' : '<p>' + esc(t('filNessuna')) + '</p>') +
        '<form id="f-fi"><div class="pf-riga">' + campo('fi-i', t('indirizzo'), '', 'type="text" autocomplete="street-address"') + campo('fi-c', t('citta'), '', 'type="text" autocomplete="address-level2"') + campo('fi-p', t('provincia'), '', 'type="text" maxlength="2"') + '</div><button type="submit" class="sp-btn">' + esc(t('aggFil')) + '</button><p id="st-fi" aria-live="polite"></p></form></section>';
      h += '<section class="sp-card" aria-labelledby="pu-h"><h2 id="pu-h">' + esc(t('schedaT')) + '</h2>' + (a.verificata ? '<p><a href="/spiegamelo-profilo?azienda=' + a.id + '">' + esc(t('apriScheda')) + '</a></p>' : '<p class="sp-muto">' + esc(t('daVerificare')) + '</p>') +
        '<p class="sp-muto">' + esc(t('pubblicaP')) + '</p><p><a class="sp-btn" href="/spiegamelo-lavoro#lv-h-aziende">' + esc(t('pubblica')) + '</a></p></section>';
      h += '<section class="sp-card" aria-labelledby="cd-h"><h2 id="cd-h">' + esc(t('candT')) + '</h2>' + (a.verificata ? '<p class="sp-muto">' + esc(t('candP')) + '</p><form id="f-cd"><div class="pf-riga">' + campo('cd-c', t('candCosa'), '') + campo('cd-d', t('candDove'), '') + '</div><p><label><input type="checkbox" id="cd-tutti"> ' + esc(t('candTutti')) + '</label></p><button type="submit" class="sp-btn">' + esc(t('cerca2')) + '</button></form><div id="cd-out" aria-live="polite"></div>' : '<p>' + esc(t('candSolo')) + '</p>') + '</section>';
      h += sezCancella();
    }
    app().innerHTML = h; collegaEsci();
    $('f-az').addEventListener('submit', async function (e) {
      e.preventDefault(); var st = $('st-az');
      var rec = { user_id: S.utente.id, nome: $('az-n').value.trim().slice(0, 120), piva: $('az-p').value.replace(/\D/g, ''), settore: $('az-s').value, email: $('az-e').value.trim().slice(0, 120), telefono: $('az-t').value.trim().slice(0, 30), sito: $('az-w').value.trim().slice(0, 160), descrizione: $('az-d').value.trim().slice(0, 800) };
      if (!rec.nome) { st.textContent = t('nomeErr'); return; }
      if (!/^\d{11}$/.test(rec.piva)) { st.textContent = t('pivaErr'); return; }
      var r = S.azienda._nuova ? await client.from('sl_aziende').insert(rec) : await client.from('sl_aziende').update(rec).eq('user_id', S.utente.id);
      if (r.error) { st.textContent = /duplicate|unique/i.test(r.error.message) ? t('pivaUsata') : t('errore'); return; }
      if (S.azienda._nuova) { try { await fn({ compito: 'avviso_nuova_azienda' }); } catch (x) {} }
      var nuova = S.azienda._nuova; await carica(); vistaAzienda(); stato(t('salvato')); focusH(nuova ? 'fi-h' : 'az-h');
    });
    if (a._nuova) { focusH('az-h'); return; }
    $('f-fi').addEventListener('submit', async function (e) {
      e.preventDefault(); var c = $('fi-c').value.trim();
      if (!c) { $('st-fi').textContent = t('cittaErr'); return; }
      var r = await client.from('sl_filiali').insert({ azienda_id: S.azienda.id, indirizzo: $('fi-i').value.trim().slice(0, 160), citta: c.slice(0, 80), provincia: $('fi-p').value.trim().toUpperCase().slice(0, 2) });
      if (r.error) { $('st-fi').textContent = t('errore'); return; }
      await carica(); vistaAzienda(); stato(t('salvato')); focusH('fi-h');
    });
    app().onclick = async function (e) {
      var bc = e.target.closest('[data-cand]'); if (bc) { await apriChat('sl_chat_apri_azienda', { p_persona: bc.getAttribute('data-cand') }); return; }
      var b = e.target.closest('[data-elfil]'); if (!b) return;
      if (!confirm(t('confElimina'))) return;
      await client.from('sl_filiali').delete().eq('id', +b.getAttribute('data-elfil'));
      await carica(); vistaAzienda(); stato(t('eliminata')); focusH('fi-h');
    };
    if ($('f-cd')) $('f-cd').addEventListener('submit', async function (e) {
      e.preventDefault(); var out = $('cd-out'); out.textContent = t('attendi');
      var r = await client.rpc('sl_cerca_persone', { p_cosa: $('cd-c').value.trim(), p_dove: $('cd-d').value.trim(), p_tutti: $('cd-tutti').checked });
      var d = r.data || {};
      if (r.error || d.errore) { out.textContent = d.errore || t('errore'); return; }
      if (!d.persone.length) { out.textContent = t('candNessuno'); return; }
      out.innerHTML = '<ul class="pf-lista">' + d.persone.map(function (p) {
        return '<li><h3 translate="no">' + esc(p.nome + ' ' + p.cognome) + '</h3><p>' + badgeDisp(p) + (p.minorenne ? ' <span class="pf-badge pf-att">' + esc(t('bMin')) + '</span>' : '') + '</p><p translate="no">' + esc([p.cerca, p.citta].filter(Boolean).join(' – ')) + '</p>' + (p.presentazione ? '<p translate="no">' + esc(p.presentazione) + '</p>' : '') +
          (p.esperienze.length ? '<ul>' + p.esperienze.map(function (x) { return '<li translate="no">' + esc(x.ruolo + ' – ' + x.azienda) + ' ' + badge(x.stato) + '</li>'; }).join('') + '</ul>' : '') +
          ((p.email || p.telefono) ? '<p>' + (p.email ? '<a href="mailto:' + esc(p.email) + '">' + esc(p.email) + '</a>' : '') + (p.telefono ? ' · <a href="tel:' + esc(p.telefono.replace(/\s/g, '')) + '">' + esc(p.telefono) + '</a>' : '') + '</p>' : (p.messaggi ? '<p class="sp-muto">' + esc(t('soloMsg')) + '</p>' : '')) +
          (p.messaggi ? '<p><button type="button" class="sp-btn" data-cand="' + esc(p.id) + '">' + esc(t('scriviCand')) + '<span class="sr-only">: ' + esc(p.nome + ' ' + p.cognome) + '</span></button></p>' : '<p class="sp-muto">' + esc(t('noMsg')) + '</p>') + '</li>';
      }).join('') + '</ul>';
    });
    collegaCancella();
  }

  // ---------- Avvio ----------
  async function avvia() {
    var s = (await client.auth.getSession()).data.session;
    S.utente = s ? s.user : null;
    if (!S.utente) { vistaAccesso(); return; }
    app().innerHTML = '<p class="sp-card">' + esc(t('caricamento')) + '</p>';
    await carica();
    collegaNotificheApp();
    var qc = Q.get('chat');
    if (qc === 'lista') return vistaMessaggi();
    if (qc && /^\d+$/.test(qc)) return vistaChat(+qc);
    vistaProfilo();
  }
  var recupero = false;
  client.auth.onAuthStateChange(function (ev) { if (ev === 'PASSWORD_RECOVERY') { recupero = true; vistaNuovaPassword(); } });
  async function start() {
    testiFissi();
    $('pf-lingua').addEventListener('change', function () { LANG = this.value; try { localStorage.setItem('spiegamelo-lingua', LANG); } catch (e) {} testiFissi(); start2(); });
    await start2();
  }
  async function start2() {
    try {
      if (Q.get('conferma')) return vistaConferma(Q.get('conferma'));
      if (Q.get('avviso_ok')) return vistaAvviso(Q.get('avviso_ok'), true);
      if (Q.get('avviso_via')) return vistaAvviso(Q.get('avviso_via'), false);
      if (Q.get('azienda')) return vistaScheda(Q.get('azienda'));
      if (recupero) return vistaNuovaPassword();
      await avvia();
    } catch (e) { app().innerHTML = '<p class="sp-card">' + esc(t('errore')) + '</p>'; }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
