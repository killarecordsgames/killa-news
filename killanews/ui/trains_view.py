"""Finestra «Treni: la situazione adesso»."""
import time
import webbrowser

import wx

from .. import config, treni
from ..accessibility import announce
from ..models import GIORNI, MESI
from . import common

DAY = 86400


def _when(ts, hours=True):
    t = time.localtime(ts)
    today, day = time.strftime("%j%Y"), time.strftime("%j%Y", t)
    name = "oggi" if day == today else "ieri" if day == time.strftime("%j%Y", time.localtime(time.time() - DAY)) \
        else "domani" if day == time.strftime("%j%Y", time.localtime(time.time() + DAY)) \
        else f"{GIORNI[t.tm_wday]} {t.tm_mday} {MESI[t.tm_mon - 1]}"
    return f"{name} alle {t.tm_hour}:{t.tm_min:02d}" if hours else name


def rows(updates, notices, region="", alerts=()):
    """[(testo della riga, treno)]: in corso (prima le proprie linee e la regione), risolti da poco, programmati."""
    now = time.time()

    def rank(t):
        return 0 if treni.watched(t, alerts) else 1 if region and treni.in_region(t, region) else 2
    out = []
    for t in sorted((t for t in updates if t.open), key=rank):
        label = ("Tua linea. ", "Tua regione. ", "")[rank(t)]
        out.append((f"In corso. {label}{t.title}. Da {_when(t.start)}.", t))
    for t in sorted((t for t in updates if not t.open and now - t.start < DAY), key=rank):
        out.append((f"Risolto. {t.title}. Era cominciato {_when(t.start)}.", t))
    coming = [n for n in treni.upcoming(notices, now)
              if "sciopero" in n.title.lower() or not region or treni.in_region(n, region) or treni.watched(n, alerts)]
    for n in coming:
        where = f" Regioni: {', '.join(n.regions)}." if n.regions and len(n.regions) <= 4 and not region else ""
        start = _when(n.start, False)
        text = f"{n.title}, da {start}." if "sciopero" in n.title.lower() else f"Modifica programmata, da {start}. {n.title}."
        out.append((text + where, n))
    return out


class TrainsDialog(wx.Dialog):
    def __init__(self, parent, core, data):
        super().__init__(parent, title="Treni - " + config.APP_NAME, style=wx.DEFAULT_DIALOG_STYLE | wx.RESIZE_BORDER)
        self.core = core
        sz = wx.BoxSizer(wx.VERTICAL)
        self.summary = wx.StaticText(self, label="")
        sz.Add(self.summary, 0, wx.ALL, 6)
        self.list = common.labeled(self, sz, "&Situazione (Invio: apri i dettagli sul sito delle Ferrovie):",
                                   lambda: wx.ListBox(self, style=wx.LB_SINGLE | wx.LB_HSCROLL), proportion=1)
        row = wx.WrapSizer(wx.HORIZONTAL)
        self.b_open = wx.Button(self, label="&Apri i dettagli")
        self.b_alert = wx.Button(self, label="A&vvisami per una stazione o una linea...")
        self.b_refresh = wx.Button(self, label="A&ggiorna (F5)")
        for b, fn in ((self.b_open, self.on_open), (self.b_alert, self.on_alert), (self.b_refresh, self.on_refresh)):
            b.Bind(wx.EVT_BUTTON, lambda e, fn=fn: fn())
            row.Add(b, 0, wx.ALL, 4)
        row.Add(wx.Button(self, wx.ID_CANCEL, "&Chiudi (Esc)"), 0, wx.ALL, 4)
        sz.Add(row, 0, wx.ALL, 4)
        sz.Add(wx.StaticText(self, label=treni.CREDIT), 0, wx.ALL, 6)
        self.SetSizer(sz)
        self.SetSize(self.FromDIP(wx.Size(760, 460)))
        self.CentreOnParent()
        self.Bind(wx.EVT_CHAR_HOOK, self._on_key)
        self.list.Bind(wx.EVT_LISTBOX_DCLICK, lambda e: self.on_open())
        self.fill(data)
        self.list.SetFocus()

    def fill(self, data):
        city = self.core.settings.get("radio_city") or {}
        region = city.get("region", "")
        self.rows = rows(*data, region=region, alerts=self.core.alerts.all())
        n = sum(1 for t in data[0] if t.open)
        here = sum(1 for t in data[0] if t.open and treni.in_region(t, region)) if region else 0
        text = "Le Ferrovie non segnalano problemi in corso." if not n else \
            "C'è un problema in corso in Italia" if n == 1 else f"Ci sono {n} problemi in corso in Italia"
        if n:
            text += (f", {'nessuno' if not here else here} {treni.place(region)}." if region else ".")
        self.text = text
        self.summary.SetLabel(text)
        self.list.Set([text] + [r for r, _ in self.rows])
        self.list.SetSelection(0)

    def _on_key(self, event):
        key = event.GetKeyCode()
        if key == wx.WXK_F5:
            self.on_refresh()
        elif key in (wx.WXK_RETURN, wx.WXK_NUMPAD_ENTER) and wx.Window.FindFocus() is self.list:
            self.on_open()
        else:
            event.Skip()

    def on_open(self):
        i = self.list.GetSelection() - 1
        if i < 0:
            announce("Scegli con le frecce una riga dell'elenco, poi premi Invio")
            return
        webbrowser.open(self.rows[i][1].link)

    def on_refresh(self):
        data, exc, cancelled = common.run_with_wait(self, "Chiedo alle Ferrovie...", lambda: treni.load(force=True))
        if cancelled:
            return
        if exc:
            common.error(self, str(exc))
            return
        self.fill(data)
        self.list.SetFocus()
        announce("Aggiornato. " + self.text)

    def on_alert(self):
        text = common.ask_text(self, "Scrivi una stazione, per esempio Verona, oppure i due capi della linea, per esempio "
                                     "Milano Verona.\nTi avvisiamo quando c'è un problema e quando è risolto. KILLA NEWS deve "
                                     "essere aperto.\nCon la stessa parola ti arrivano anche gli avvisi sulle notizie.",
                               "Avviso per i treni - " + config.APP_NAME)
        if not text:
            return
        try:
            text = self.core.alerts.add(text)
        except ValueError as exc:
            common.error(self, str(exc))
            return
        self.core.settings.set("trains_alerts", True)
        announce(f"Avviso aggiunto: {text}")
        self.list.SetFocus()


def show_trains(parent, core):
    data, exc, cancelled = common.run_with_wait(parent, "Chiedo alle Ferrovie...", treni.load)
    if cancelled:
        return
    if exc:
        common.error(parent, str(exc))
        return
    dlg = TrainsDialog(parent, core, data)
    dlg.ShowModal()
    dlg.Destroy()
