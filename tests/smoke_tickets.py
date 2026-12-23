"""Prova automatica delle finestre dei ticket (2.4.0), senza rete e senza aprirle in modo modale.
Uso:  python tests/smoke_tickets.py   (su Windows, oppure su Linux con xvfb-run -a)"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

import wx  # noqa: E402

from killanews import tickets  # noqa: E402
from killanews.ui import tickets_ui  # noqa: E402


class FakeSettings:
    def __init__(self):
        self.data = {}

    def get(self, key, default=None):
        return self.data.get(key, default)

    def set(self, key, value, notify=True):
        self.data[key] = value


TICKET = {"numero": 12, "nome": "Prova", "dove": "Treni", "stato": "risposto", "versione": "2.4.0",
          "creato_il": "2026-12-23T10:00:00+00:00", "aggiornato_il": "2026-12-23T11:00:00+00:00",
          "info_tecniche": "Programma: KILLA NEWS 2.4.0",
          "messaggi": [{"autore": "utente", "testo": "Non va", "creato_il": "2026-12-23T10:00:00+00:00"},
                       {"autore": "assistenza", "testo": "Risolto", "creato_il": "2026-12-23T11:00:00+00:00"}]}


def main():
    app = wx.App(False)
    frame = wx.Frame(None)
    s = FakeSettings()
    # nessuna rete: le liste restituiscono dati finti
    errors = []
    tickets_ui.common.error = lambda parent, msg, *a, **k: errors.append(msg)   # niente finestre modali
    tickets_ui.common.info = lambda *a, **k: None
    tickets.mine = lambda settings, session=None: [TICKET]
    tickets.admin_list = lambda settings, flt="da_rispondere", session=None: [TICKET]

    w = tickets_ui.ReportWizard(frame, s, lambda: "info")
    assert w.step == 0
    w.go(1)                       # senza nome non si va avanti
    assert w.step == 0 and errors, "il nome è obbligatorio"
    w.name.SetValue("Abdu")
    w.go(1)
    assert w.step == 1
    w.place.SetSelection(4)
    w.go(2)
    w.text.SetValue("La radio non legge il titolo")
    w.go(3)
    assert w.step == 3
    summary = w.summary.GetValue()
    assert "Nome: Abdu" in summary and "Dove: Treni" in summary and "La radio" in summary, summary
    assert w.send.IsShown() and not w.next.IsShown()
    w.go(2)
    assert w.next.IsShown()
    w.Destroy()

    for admin in (False, True):
        tickets.remember(s, 12, "b" * 32)
        d = tickets_ui.TicketDialog(frame, s, dict(TICKET), admin=admin)
        text = d.conv.GetValue()
        assert tickets.SUPPORT_NAME in text, text
        assert ("Prova," in text) == admin, text
        d.Destroy()

    m = tickets_ui.MyTicketsDialog(frame, s, lambda: "info")
    m.items = [TICKET]
    m.list.Set([tickets.list_label(TICKET)])
    m.Destroy()
    a = tickets_ui.AdminTicketsDialog(frame, s)
    assert a.filter.GetCount() == len(tickets.ADMIN_FILTERS)
    a.Destroy()
    frame.Destroy()
    app.ExitMainLoop()
    print("ok: finestre dei ticket")


if __name__ == "__main__":
    main()
