"""Finestre dei ticket di assistenza (dalla versione 2.4.0).

Per tutti: la segnalazione a passaggi (nome, dove, descrizione, riepilogo), «Le mie segnalazioni»
e la finestra del singolo ticket con la conversazione e la risposta.
Solo sul PC dell'assistenza: l'elenco dei ticket di tutti gli utenti e la risposta come
«Assistenza Killa Records»."""
import webbrowser

import wx

from .. import config, tickets
from ..accessibility import announce
from . import common


def _wait(parent, message, work):
    """Esegue work() con la finestra di attesa. Restituisce (risultato, ok)."""
    res, err, cancelled = common.run_with_wait(parent, message, work)
    if cancelled:
        return None, False
    if err is not None:
        msg = str(err) if isinstance(err, tickets.TicketError) else "Si è verificato un errore."
        common.error(parent, msg)
        return None, False
    return res, True


# ====================================================================== segnalazione a passaggi
class ReportWizard(wx.Dialog):
    """Segnala un problema in 4 passaggi: nome, dove, descrizione, riepilogo e invio."""

    STEPS = 4

    def __init__(self, parent, settings, technical_info):
        super().__init__(parent, title="Segnala un problema - " + config.APP_NAME,
                         style=wx.DEFAULT_DIALOG_STYLE | wx.RESIZE_BORDER)
        self.settings = settings
        self.technical_info = technical_info
        self.number = 0
        self.step = 0
        sizer = wx.BoxSizer(wx.VERTICAL)
        self.step_label = wx.StaticText(self, label="")
        sizer.Add(self.step_label, 0, wx.ALL, 8)

        self.pages = []
        # 1. Nome
        p = wx.Panel(self)
        ps = wx.BoxSizer(wx.VERTICAL)
        ps.Add(wx.StaticText(p, label="La segnalazione arriva direttamente all'assistenza di Killa Records, senza "
                                      "usare la tua email. La risposta arriverà qui in KILLA NEWS."), 0, wx.ALL, 4)
        self.name = common.labeled(p, ps, "&Come ti chiami? (nome o soprannome):",
                                   lambda: wx.TextCtrl(p, value=settings.get("ticket_name", "") or ""))
        self.name.SetMaxLength(tickets.MAX_NAME)
        p.SetSizer(ps)
        self.pages.append((p, self.name))
        # 2. Dove
        p = wx.Panel(self)
        ps = wx.BoxSizer(wx.VERTICAL)
        self.place = common.labeled(p, ps, "&Dove hai riscontrato il problema?",
                                    lambda: wx.ListBox(p, choices=tickets.PLACES, size=p.FromDIP(wx.Size(460, 260))),
                                    proportion=1)
        self.place.SetSelection(0)
        p.SetSizer(ps)
        self.pages.append((p, self.place))
        # 3. Descrizione
        p = wx.Panel(self)
        ps = wx.BoxSizer(wx.VERTICAL)
        self.text = common.labeled(p, ps, "D&escrivi il problema (cosa stavi facendo e cosa è successo):",
                                   lambda: wx.TextCtrl(p, style=wx.TE_MULTILINE, size=p.FromDIP(wx.Size(560, 200))),
                                   proportion=1)
        self.tech = wx.CheckBox(p, label="Allega le &informazioni tecniche (versione, Windows e ultime righe del "
                                         "registro degli errori, senza dati personali)")
        self.tech.SetValue(True)
        ps.Add(self.tech, 0, wx.ALL, 6)
        p.SetSizer(ps)
        self.pages.append((p, self.text))
        # 4. Riepilogo
        p = wx.Panel(self)
        ps = wx.BoxSizer(wx.VERTICAL)
        self.summary = common.labeled(p, ps, "&Riepilogo (controlla prima di inviare):",
                                      lambda: wx.TextCtrl(p, style=wx.TE_MULTILINE | wx.TE_READONLY,
                                                          size=p.FromDIP(wx.Size(560, 220))), proportion=1)
        p.SetSizer(ps)
        self.pages.append((p, self.summary))

        for page, _ in self.pages:
            sizer.Add(page, 1, wx.EXPAND | wx.ALL, 4)
        row = wx.BoxSizer(wx.HORIZONTAL)
        self.back = wx.Button(self, label="&Indietro")
        self.next = wx.Button(self, label="&Avanti")
        self.send = wx.Button(self, label="I&nvia segnalazione")
        row.Add(self.back, 0, wx.ALL, 4)
        row.Add(self.next, 0, wx.ALL, 4)
        row.Add(self.send, 0, wx.ALL, 4)
        row.Add(wx.Button(self, wx.ID_CANCEL, "Ann&ulla"), 0, wx.ALL, 4)
        sizer.Add(row, 0, wx.ALL, 4)
        self.SetSizer(sizer)
        self.back.Bind(wx.EVT_BUTTON, lambda e: self.go(self.step - 1))
        self.next.Bind(wx.EVT_BUTTON, lambda e: self.go(self.step + 1))
        self.send.Bind(wx.EVT_BUTTON, self.on_send)
        self.go(0, speak=False)
        self.SetSize(self.FromDIP(wx.Size(640, 480)))
        self.CentreOnParent()

    def _valid(self, step):
        if step == 0 and not self.name.GetValue().strip():
            common.error(self, "Scrivi il tuo nome o un soprannome.")
            return False
        if step == 1 and self.place.GetSelection() == wx.NOT_FOUND:
            common.error(self, "Scegli dove hai riscontrato il problema.")
            return False
        if step == 2 and len(self.text.GetValue().strip()) < 3:
            common.error(self, "Scrivi una breve descrizione del problema.")
            return False
        return True

    def go(self, step, speak=True):
        step = max(0, min(self.STEPS - 1, step))
        if step > self.step and not self._valid(self.step):
            self.pages[self.step][1].SetFocus()
            return
        self.step = step
        for i, (page, _) in enumerate(self.pages):
            page.Show(i == step)
        titles = ["il tuo nome", "dove hai riscontrato il problema", "descrivi il problema", "riepilogo e invio"]
        label = f"Passaggio {step + 1} di {self.STEPS}: {titles[step]}"
        self.step_label.SetLabel(label)
        if step == self.STEPS - 1:
            self.summary.SetValue(self.summary_text())
        self.back.Enable(step > 0)
        self.next.Show(step < self.STEPS - 1)
        self.send.Show(step == self.STEPS - 1)
        (self.send if step == self.STEPS - 1 else self.next).SetDefault()
        self.Layout()
        self.pages[step][1].SetFocus()
        if speak:
            announce(label)

    def place_text(self):
        return tickets.PLACES[self.place.GetSelection()]

    def summary_text(self):
        return (f"Nome: {self.name.GetValue().strip()}\n"
                f"Dove: {self.place_text()}\n"
                f"Descrizione: {self.text.GetValue().strip()}\n"
                f"Informazioni tecniche allegate: {'sì' if self.tech.GetValue() else 'no'}")

    def on_send(self, event):
        for i in range(3):
            if not self._valid(i):
                self.go(i, speak=True)
                return
        name, place, text = self.name.GetValue().strip(), self.place_text(), self.text.GetValue()
        tech = self.technical_info() if self.tech.GetValue() else ""
        res, err, cancelled = common.run_with_wait(self, "Invio della segnalazione a Killa Records...",
                                                   lambda: tickets.create(name, place, text, tech))
        if cancelled:
            return
        if err is not None:
            reason = str(err) if isinstance(err, tickets.TicketError) else "Si è verificato un errore."
            if common.confirm(self, f"La segnalazione non è stata inviata. {reason}\n\n"
                                    "Vuoi mandarla con il programma di posta?"):
                self.send_by_mail(name, place, text, tech)
            return
        number, secret = res
        tickets.remember(self.settings, number, secret, name)
        self.number = number
        common.info(self, f"Ticket n. {number} aperto. Grazie!\n\nQuando l'assistenza risponde, KILLA NEWS ti avvisa. "
                          "Trovi i tuoi ticket nel menu Killa Records, «Le mie segnalazioni».")
        self.EndModal(wx.ID_OK)

    def send_by_mail(self, name, place, text, tech):
        import urllib.parse
        body = f"Nome: {name}\nDove: {place}\n\n{text.strip()}"
        if tech:
            body += "\n\n-----\n" + tech
        if len(body) > 1800:  # limite pratico degli indirizzi mailto
            body = body[:1800] + "\n[testo accorciato]"
        subject = f"{config.APP_NAME} {config.APP_VERSION} - {place}"
        webbrowser.open(f"mailto:{config.CONTACT_EMAIL}?subject={urllib.parse.quote(subject)}"
                        f"&body={urllib.parse.quote(body)}")
        common.info(self, "Si è aperto il programma di posta con la segnalazione già scritta: controlla e premi "
                          f"Invia. Se non si apre nulla, scrivi a {config.CONTACT_EMAIL}.")
        self.EndModal(wx.ID_OK)


# ====================================================================== un ticket
class TicketDialog(wx.Dialog):
    """Conversazione di un ticket con il campo per rispondere.
    admin=True: risponde l'assistenza (solo sul PC di Killa Records)."""

    def __init__(self, parent, settings, ticket, admin=False):
        super().__init__(parent, title=f"Ticket {ticket.get('numero')} - {config.APP_NAME}",
                         style=wx.DEFAULT_DIALOG_STYLE | wx.RESIZE_BORDER)
        self.settings = settings
        self.ticket = ticket
        self.admin = admin
        self.changed = False
        sizer = wx.BoxSizer(wx.VERTICAL)
        self.conv = common.labeled(self, sizer, "&Conversazione (usa le frecce per leggerla):",
                                   lambda: wx.TextCtrl(self, style=wx.TE_MULTILINE | wx.TE_READONLY | wx.TE_RICH2,
                                                       size=self.FromDIP(wx.Size(640, 260))), proportion=1)
        label = "&Risposta dell'assistenza:" if admin else "&Scrivi una risposta:"
        self.reply = common.labeled(self, sizer, label,
                                    lambda: wx.TextCtrl(self, style=wx.TE_MULTILINE, size=self.FromDIP(wx.Size(640, 110))))
        row = wx.BoxSizer(wx.HORIZONTAL)
        send = wx.Button(self, label="&Invia risposta")
        row.Add(send, 0, wx.ALL, 4)
        send.Bind(wx.EVT_BUTTON, lambda e: self.on_send(close_after=False))
        if admin:
            send_close = wx.Button(self, label="Invia e chiudi il &ticket")
            send_close.Bind(wx.EVT_BUTTON, lambda e: self.on_send(close_after=True))
            row.Add(send_close, 0, wx.ALL, 4)
            self.state_btn = wx.Button(self, label="")
            self.state_btn.Bind(wx.EVT_BUTTON, self.on_toggle_state)
            row.Add(self.state_btn, 0, wx.ALL, 4)
        else:
            self.state_btn = wx.Button(self, label="Chiudi il &ticket")
            self.state_btn.Bind(wx.EVT_BUTTON, self.on_close_ticket)
            row.Add(self.state_btn, 0, wx.ALL, 4)
        row.Add(wx.Button(self, wx.ID_CANCEL, "Chiudi &finestra"), 0, wx.ALL, 4)
        sizer.Add(row, 0, wx.ALL, 4)
        self.SetSizer(sizer)
        self.SetSize(self.FromDIP(wx.Size(720, 560)))
        self.CentreOnParent()
        self.refresh_view()
        self.conv.SetFocus()

    def refresh_view(self):
        self.conv.SetValue(tickets.conversation(self.ticket, admin=self.admin))
        self.conv.SetInsertionPoint(0)
        closed = self.ticket.get("stato") == "chiuso"
        if self.admin:
            self.state_btn.SetLabel("Ria&pri il ticket" if closed else "Chiudi il ticket &senza rispondere")
        else:
            self.state_btn.Enable(not closed)
            if closed:
                self.reply.SetHint("Il ticket è chiuso: se scrivi una risposta, si riapre.")
        if not self.admin:
            tickets.mark_seen(self.settings, self.ticket)

    def _reload(self):
        if self.admin:
            work = lambda: tickets.admin_open(self.settings, self.ticket["numero"])
        else:
            number = self.ticket["numero"]
            work = lambda: next((t for t in tickets.mine(self.settings) if t.get("numero") == number), self.ticket)
        res, ok = _wait(self, "Aggiornamento del ticket...", work)
        if ok and res:
            self.ticket = res
            self.refresh_view()

    def on_send(self, close_after):
        text = self.reply.GetValue().strip()
        if not text:
            common.error(self, "Scrivi prima la risposta.")
            self.reply.SetFocus()
            return
        number = self.ticket["numero"]
        if self.admin:
            work = lambda: tickets.admin_reply(self.settings, number, text, close_after)
        else:
            work = lambda: tickets.reply(self.settings, number, text)
        _, ok = _wait(self, "Invio della risposta...", work)
        if not ok:
            return
        self.changed = True
        self.reply.SetValue("")
        announce("Risposta inviata" + (" e ticket chiuso" if close_after else ""))
        self._reload()
        self.conv.SetFocus()

    def on_close_ticket(self, event):
        if not common.confirm(self, "Vuoi chiudere questo ticket? Puoi riaprirlo scrivendo una nuova risposta."):
            return
        number = self.ticket["numero"]
        _, ok = _wait(self, "Chiusura del ticket...", lambda: tickets.close(self.settings, number))
        if ok:
            self.changed = True
            announce("Ticket chiuso")
            self._reload()

    def on_toggle_state(self, event):
        number = self.ticket["numero"]
        state = "nuovo" if self.ticket.get("stato") == "chiuso" else "chiuso"
        _, ok = _wait(self, "Aggiornamento del ticket...", lambda: tickets.admin_set_state(self.settings, number, state))
        if ok:
            self.changed = True
            announce("Ticket riaperto" if state == "nuovo" else "Ticket chiuso")
            self._reload()


# ====================================================================== elenchi
class _TicketListDialog(wx.Dialog):
    admin = False

    def __init__(self, parent, settings, title, intro):
        super().__init__(parent, title=f"{title} - {config.APP_NAME}", style=wx.DEFAULT_DIALOG_STYLE | wx.RESIZE_BORDER)
        self.settings = settings
        self.items = []
        self.sizer = wx.BoxSizer(wx.VERTICAL)
        if intro:
            self.sizer.Add(wx.StaticText(self, label=intro), 0, wx.ALL, 6)
        self.add_top_controls()
        self.list = common.labeled(self, self.sizer, "&Ticket:",
                                   lambda: wx.ListBox(self, size=self.FromDIP(wx.Size(640, 300))), proportion=1)
        self.row = wx.BoxSizer(wx.HORIZONTAL)
        open_btn = wx.Button(self, label="&Apri")
        open_btn.Bind(wx.EVT_BUTTON, lambda e: self.open_selected())
        self.row.Add(open_btn, 0, wx.ALL, 4)
        refresh = wx.Button(self, label="A&ggiorna")
        refresh.Bind(wx.EVT_BUTTON, lambda e: self.load())
        self.row.Add(refresh, 0, wx.ALL, 4)
        self.add_buttons()
        self.row.Add(wx.Button(self, wx.ID_CANCEL, "&Chiudi"), 0, wx.ALL, 4)
        self.sizer.Add(self.row, 0, wx.ALL, 4)
        self.SetSizer(self.sizer)
        self.SetSize(self.FromDIP(wx.Size(720, 520)))
        self.CentreOnParent()
        self.list.Bind(wx.EVT_LISTBOX_DCLICK, lambda e: self.open_selected())
        self.list.Bind(wx.EVT_KEY_DOWN, self.on_key)
        wx.CallAfter(self.load)

    def add_top_controls(self):
        pass

    def add_buttons(self):
        pass

    def fetch(self):
        raise NotImplementedError

    def empty_text(self):
        return "Nessun ticket."

    def on_key(self, event):
        if event.GetKeyCode() in (wx.WXK_RETURN, wx.WXK_NUMPAD_ENTER):
            self.open_selected()
        else:
            event.Skip()

    def load(self, keep=None):
        res, ok = _wait(self, "Caricamento dei ticket...", self.fetch)
        if not ok:
            return False
        self.items = res or []
        self.list.Set([tickets.list_label(t, admin=self.admin) for t in self.items] or [self.empty_text()])
        idx = 0
        if keep is not None:
            idx = next((i for i, t in enumerate(self.items) if t.get("numero") == keep), 0)
        self.list.SetSelection(idx)
        self.list.SetFocus()
        return True

    def open_selected(self):
        i = self.list.GetSelection()
        if i == wx.NOT_FOUND or i >= len(self.items):
            return
        ticket = self.items[i]
        dlg = TicketDialog(self, self.settings, ticket, admin=self.admin)
        dlg.ShowModal()
        changed = dlg.changed
        dlg.Destroy()
        if changed or not self.admin:
            self.load(keep=ticket.get("numero"))


class MyTicketsDialog(_TicketListDialog):
    """Le mie segnalazioni: i ticket aperti da questo PC."""

    def __init__(self, parent, settings, technical_info, on_admin_change=None):
        self.technical_info = technical_info
        self.on_admin_change = on_admin_change
        super().__init__(parent, settings, "Le mie segnalazioni",
                         "I ticket che hai aperto da questo PC. Premi Invio per leggere la conversazione e rispondere.")

    def add_buttons(self):
        new = wx.Button(self, label="&Nuova segnalazione...")
        new.Bind(wx.EVT_BUTTON, self.on_new)
        self.row.Add(new, 0, wx.ALL, 4)
        access = wx.Button(self, label="Accesso a&ssistenza...")
        access.Bind(wx.EVT_BUTTON, self.on_access)
        self.row.Add(access, 0, wx.ALL, 4)

    def fetch(self):
        return tickets.mine(self.settings)

    def empty_text(self):
        return "Non hai ancora aperto nessun ticket. Usa «Nuova segnalazione»."

    def on_new(self, event):
        dlg = ReportWizard(self, self.settings, self.technical_info)
        dlg.ShowModal()
        number = dlg.number
        dlg.Destroy()
        if number:
            self.load(keep=number)

    def on_access(self, event):
        if tickets.is_admin(self.settings):
            if common.confirm(self, "L'accesso dell'assistenza è già attivo su questo PC. Vuoi disattivarlo?"):
                tickets.admin_logout(self.settings)
                common.info(self, "Accesso dell'assistenza disattivato su questo PC.")
                if self.on_admin_change:
                    self.on_admin_change()
            return
        dlg = wx.PasswordEntryDialog(self, "Riservato all'assistenza di Killa Records. Scrivi il codice dell'assistenza:",
                                     "Accesso assistenza - " + config.APP_NAME)
        code = dlg.GetValue() if dlg.ShowModal() == wx.ID_OK else ""
        dlg.Destroy()
        if not code.strip():
            return
        res, ok = _wait(self, "Controllo del codice...", lambda: tickets.admin_verify(code))
        if not ok:
            return
        tickets.admin_save(self.settings, res)
        common.info(self, "Accesso dell'assistenza attivo su questo PC. Nel menu Killa Records trovi "
                          "«Assistenza: ticket degli utenti», e KILLA NEWS ti avvisa quando arriva un ticket nuovo.")
        if self.on_admin_change:
            self.on_admin_change()


class AdminTicketsDialog(_TicketListDialog):
    """Assistenza: i ticket di tutti gli utenti (solo con il codice dell'assistenza)."""
    admin = True

    def __init__(self, parent, settings):
        super().__init__(parent, settings, "Assistenza: ticket degli utenti",
                         f"Le tue risposte arrivano agli utenti firmate «{tickets.SUPPORT_NAME}».")

    def add_top_controls(self):
        self.filter = common.labeled(self, self.sizer, "&Mostra:",
                                     lambda: wx.Choice(self, choices=[label for _, label in tickets.ADMIN_FILTERS]),
                                     expand=False)
        self.filter.SetSelection(0)
        self.filter.Bind(wx.EVT_CHOICE, lambda e: self.load())

    def fetch(self):
        flt = tickets.ADMIN_FILTERS[self.filter.GetSelection()][0]
        return tickets.admin_list(self.settings, flt)

    def empty_text(self):
        return "Nessun ticket in questo elenco."
