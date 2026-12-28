(() => {
  const { createClient } = window.supabase;
  const client = createClient(window.KILLA_SUPABASE_URL, window.KILLA_SUPABASE_KEY);
  const $ = (id) => document.getElementById(id);
  const message = (text) => { $('message').textContent = text; };
  let currentUser = null;
  let existingImage = null;

  // Casella «Leggi in radio»: decide se il giornale parlato legge la notizia in apertura
  const radio = document.createElement('input'); radio.type = 'checkbox'; radio.id = 'leggiInRadio'; radio.checked = true; radio.defaultChecked = true;
  radio.style.cssText = 'width:auto;min-width:1.4rem;height:1.4rem;margin:0 .6rem 0 0;vertical-align:middle';
  const radioLabel = document.createElement('label'); radioLabel.htmlFor = 'leggiInRadio'; radioLabel.style.display = 'inline'; radioLabel.textContent = 'Leggi in radio (nel giornale parlato, per due giorni)';
  const radioRow = document.createElement('p'); radioRow.append(radio, radioLabel);
  const buttonsRow = $('publishButton').parentElement;
  if (buttonsRow === $('newsForm')) buttonsRow.insertBefore(radioRow, $('publishButton')); else buttonsRow.before(radioRow);

  function showLoggedIn(on) {
    $('loginPanel').hidden = on;
    $('editorPanel').hidden = !on;
    $('postsPanel').hidden = !on;
  }
  async function checkAdmin(user) {
    if (!user) return false;
    const { data, error } = await client.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    return !!data;
  }
  async function loadPosts() {
    const { data, error } = await client.from('news').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    const list = $('postsList'); list.replaceChildren();
    if (!data.length) { list.textContent = 'Non ci sono ancora notizie. Crea la prima usando il modulo qui sopra.'; return; }
    data.forEach(post => {
      const article = document.createElement('article'); article.className = 'post-row';
      const h = document.createElement('h3'); h.textContent = post.title;
      const info = document.createElement('p'); info.className = 'muted'; info.textContent = `${post.category} · ${post.status === 'published' ? 'Pubblicata' : 'Bozza'}`;
      const actions = document.createElement('div'); actions.className = 'admin-actions';
      const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'admin-button secondary'; edit.textContent = 'Modifica';
      edit.addEventListener('click', () => fillForm(post));
      const toggle = document.createElement('button'); toggle.type = 'button'; toggle.className = 'admin-button secondary'; toggle.textContent = post.status === 'published' ? 'Rimetti in bozza' : 'Pubblica';
      toggle.addEventListener('click', async () => {
        const status = post.status === 'published' ? 'draft' : 'published';
        const { error } = await client.from('news').update({ status, published_at: status === 'published' ? new Date().toISOString() : null }).eq('id', post.id);
        if (error) message(`Errore: ${error.message}`); else { message('Stato aggiornato.'); await loadPosts(); }
      });
      const del = document.createElement('button'); del.type = 'button'; del.className = 'admin-button secondary'; del.textContent = 'Elimina';
      del.addEventListener('click', async () => {
        if (!window.confirm(`Vuoi eliminare la notizia “${post.title}”?`)) return;
        const { error } = await client.from('news').delete().eq('id', post.id);
        if (error) message(`Errore: ${error.message}`); else { message('Notizia eliminata.'); await loadPosts(); }
      });
      actions.append(edit, toggle, del); article.append(h, info, actions); list.append(article);
    });
  }
  function fillForm(post) {
    $('postId').value = post.id; $('title').value = post.title; $('category').value = post.category;
    $('body').value = post.body; $('summary').value = post.summary || ''; $('imageAlt').value = post.image_alt || ''; existingImage = post.image_url || null; radio.checked = post.leggi_in_radio !== false;
    $('publishButton').textContent = 'Aggiorna e pubblica';
    $('title').focus(); message(`Stai modificando: ${post.title}.`);
  }
  function clearForm() {
    $('newsForm').reset(); $('postId').value = ''; existingImage = null; $('publishButton').textContent = 'Pubblica notizia';
    $('title').focus();
  }
  async function save(status) {
    const title = $('title').value.trim(), body = $('body').value.trim(), category = $('category').value;
    const summary = $('summary').value.trim() || null, image_alt = $('imageAlt').value.trim() || null;
    if (!title || !body) { message('Inserisci un titolo e il testo della notizia.'); return; }
    const file = $('image').files[0]; let image_url = existingImage;
    if (file) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) { message('Immagine non valida: usa JPG, PNG o WebP fino a 5 MB.'); return; }
      const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
      const path = `${currentUser.id}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await client.storage.from('news-images').upload(path, file, { upsert: false, contentType: file.type });
      if (uploadError) { message(`Errore caricamento immagine: ${uploadError.message}`); return; }
      image_url = client.storage.from('news-images').getPublicUrl(path).data.publicUrl;
    }
    const payload = { title, body, category, summary, image_alt, image_url, status, leggi_in_radio: radio.checked, published_at: status === 'published' ? new Date().toISOString() : null, updated_at: new Date().toISOString() };
    const id = $('postId').value;
    const result = id ? await client.from('news').update(payload).eq('id', id) : await client.from('news').insert({ ...payload, created_at: new Date().toISOString() });
    if (result.error) { message(`Errore salvataggio: ${result.error.message}`); return; }
    message(status === 'published' ? 'Notizia pubblicata.' : 'Bozza salvata.'); clearForm(); await loadPosts();
  }

  $('loginForm').addEventListener('submit', async (event) => {
    event.preventDefault(); message('Accesso in corso…');
    const { data, error } = await client.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
    if (error) { message(`Accesso non riuscito: ${error.message}`); return; }
    try {
      if (!(await checkAdmin(data.user))) { await client.auth.signOut(); message('Questo account non è autorizzato come amministratore.'); return; }
      currentUser = data.user; showLoggedIn(true); message('Accesso effettuato.'); await loadPosts();
    } catch (e) { message(`Errore di verifica: ${e.message}`); }
  });
  $('newsForm').addEventListener('submit', (event) => { event.preventDefault(); save('published'); });
  $('draftButton').addEventListener('click', () => save('draft'));
  $('clearButton').addEventListener('click', clearForm);
  $('logoutButton').addEventListener('click', async () => { await client.auth.signOut(); currentUser = null; showLoggedIn(false); message('Sei uscito dall’area redazione.'); $('email').focus(); });

  client.auth.getSession().then(async ({ data, error }) => {
    if (error) { message(`Errore di connessione: ${error.message}`); return; }
    if (data.session) {
      try {
        if (await checkAdmin(data.session.user)) { currentUser = data.session.user; showLoggedIn(true); message('Sessione amministratore ripristinata.'); await loadPosts(); }
        else { await client.auth.signOut(); showLoggedIn(false); message('Accedi con l’account amministratore.'); }
      } catch (e) { message(`Errore: ${e.message}`); }
    } else message('Inserisci le credenziali dell’amministratore per accedere.');
  });
})();
