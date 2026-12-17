"""Finestra «Avvisi e preferiti anche sul telefono»."""
import wx

from .. import config
from ..accessibility import announce
from ..sync import PHONE_PAGE, SyncError, call, clean_code
from . import common

TITLE = "Avvisi e preferiti anche sul telefono"


class SyncDialog(wx.Dialog):
    def __init__(self, parent, core):
        super().__init__(parent, title=f"{TITLE} - {config.APP_NAME}", style=wx.DEFAULT_DIALOG_STYLE | wx.RESIZE_BORDER)
        self.core, self.sync, self.changed = core, core.sync, False
        sz = wx.BoxSizer(wx.VERTICAL)
        self.text = common.labeled(self, sz, "&Come funziona:", lambda: wx.TextCtrl(
            self, style=wx.TE_MULTILINE | wx.TE_READONLY, size=self.FromDIP(wx.Size(520, 130))), proportion=1)
        self.code_label = wx.StaticText(self, label="Il tuo c&odice:")
        self.code = wx.TextCtrl(self, style=wx.TE_READONLY)
        sz.Add(self.code_label, 0, wx.LEFT | wx.TOP, 6)
        sz.Add(self.code, 0, wx.EXPAND | wx.ALL, 6)
        row = wx.WrapSizer(wx.HORIZONTAL)
        self.without, self.with_code = [], []
        for group, label, fn in (
                (self.without, "C&rea il mio codice", self.on_create), (self.without, "&Ho già un codice...", self.on_link),
                (self.with_code, "Co&pia il codice", self.on_copy), (self.with_code, "&Sincronizza adesso", self.on_sync),
                (self.with_code, "Scollega &questo PC", self.on_unlink),
                (self.with_code, "&Cancella i dati dal server...", self.on_erase)):
            b = wx.Button(self, label=label)
            b.Bind(wx.EVT_BUTTON, lambda e, fn=fn: fn())
            group.append(b)
            row.Add(b, 0, wx.ALL, 4)
        row.Add(wx.Button(self, wx.ID_CANCEL, "Chiu&di"), 0, wx.ALL, 4)
        sz.Add(row, 0, wx.EXPAND | wx.ALL, 4)
        self.SetSizer(sz)
        self.refresh()
        self.SetSize(self.FromDIP(wx.Size(600, 340)))
        self.CentreOnParent()

    def refresh(self):
        code = self.sync.code
        for w in self.with_code + [self.code_label, self.code]:
            w.Show(bool(code))
        for w in self.without:
            w.Show(not code)
        self.code.SetValue(code)
        when = f"\nUltima sincronizzazione: {self.sync.last_text}." if self.sync.last_text else ""
        self.text.SetValue(
            "Questo PC è collegato. Avvisi e articoli salvati restano uguali su tutti i dispositivi con lo stesso codice." + when +
            "\nChi ha il codice vede i tuoi avvisi e gli articoli salvati: non darlo ad altri." if code else
            "Con un codice personale ritrovi gli stessi avvisi e gli stessi articoli salvati sul telefono e sugli altri PC. "
            "Non servono nome, mail o password.\n"
            f"Sul telefono apri {PHONE_PAGE}, vai su Scelte e scrivi il codice.\n"
            "Avvisi e articoli salvati vengono custoditi sul server di Killa Records, senza il tuo nome. Puoi cancellarli "
            "quando vuoi, e si cancellano da soli dopo un anno senza uso.")
        self.Layout()
        (self.code if code else self.text).SetFocus()

    def _ask(self, message, body):
        """Parla con il server: restituisce la risposta o None dopo aver spiegato l'errore."""
        res, exc, cancelled = common.run_with_wait(self, message, lambda: call(body))
        if cancelled:
            return None
        if exc:
            if isinstance(exc, SyncError) and exc.unknown_code and self.sync.code:
                self.sync.unlink()
                common.info(self, "Questo codice non esiste più: i dati sono stati cancellati dal server. "
                                  "Su questo PC c'è ancora tutto.")
                self.refresh()
            else:
                common.error(self, str(exc))
            return None
        return res

    def on_create(self):
        self.sync.reset()
        res = self._ask("Creo il tuo codice...", {"azione": "crea", "dati": self.sync.snapshot()})
        if res:
            self.changed = bool(self.sync.linked(res["codice"], res["dati"])) or self.changed
            self.refresh()
            announce("Codice creato")

    def on_link(self):
        text = common.ask_text(self, "Scrivi il codice che hai creato sul telefono o su un altro PC.\n"
                                     "Comincia con KN e ha dodici lettere e numeri.", "Collega questo PC - " + config.APP_NAME)
        if not text:
            return
        code = clean_code(text)
        if not code:
            common.error(self, "Il codice deve avere dodici lettere e numeri dopo KN. Controlla e riprova.")
            return
        self.sync.reset()
        res = self._ask("Collego questo PC...", {"azione": "sincronizza", "codice": code, "dati": self.sync.snapshot()})
        if res:
            self.changed = bool(self.sync.linked(code, res["dati"])) or self.changed
            self.refresh()
            announce("PC collegato. Avvisi e articoli salvati sono uniti.")

    def on_copy(self):
        common.copy_to_clipboard(self.sync.code)
        announce("Codice copiato")

    def on_sync(self):
        res = self._ask("Sincronizzo...", {"azione": "sincronizza", "codice": self.sync.code, "dati": self.sync.snapshot()})
        if res:
            self.changed = bool(self.sync.apply(res["dati"])) or self.changed
            self.refresh()
            announce("Sincronizzazione completata")

    def on_unlink(self):
        self.sync.unlink()
        self.refresh()
        announce("PC scollegato. Qui resta tutto, e anche sugli altri dispositivi.")

    def on_erase(self):
        if not common.confirm(self, "Vuoi cancellare avvisi e articoli salvati dal server? Gli altri dispositivi non si "
                                    "sincronizzeranno più. Su ognuno resta quello che c'è."):
            return
        if self._ask("Cancello...", {"azione": "cancella", "codice": self.sync.code}):
            self.sync.unlink()
            self.refresh()
            announce("Dati cancellati dal server")
