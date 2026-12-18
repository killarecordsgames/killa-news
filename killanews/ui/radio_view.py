"""Finestre della radio personale: ascolto, scelta delle sezioni e della città, avvisi."""
import logging
import os
import time
import wave
from concurrent.futures import ThreadPoolExecutor

import wx

from .. import config, meteo, treni
from ..accessibility import announce
from ..alerts import MAX_ALERTS
from ..radio import SECTIONS
from ..speech_manager import NVDA_VOICE_ID, STATE_PAUSED, STATE_SPEAKING, STATE_STOPPED
from . import common

log = logging.getLogger(__name__)


# ====================================================================== sigla
def _jingle_file():
    return config.asset_file("sigla_radio.wav")


def play_jingle(volume=100):
    """Suona la sigla senza bloccare il programma; restituisce la durata in millisecondi (0 = non suona)."""
    if volume <= 0:
        return 0
    try:
        with wave.open(_jingle_file()) as w:
            ms = int(w.getnframes() * 1000 / w.getframerate())
        import winsound
        winsound.PlaySound(_jingle_file(), winsound.SND_FILENAME | winsound.SND_ASYNC | winsound.SND_NODEFAULT)
        return ms
    except (ImportError, OSError, RuntimeError, wave.Error):
        return 0


def stop_jingle():
    try:
        import winsound
        winsound.PlaySound(None, 0)
    except (ImportError, RuntimeError):
        pass


# ====================================================================== scelta della città
def choose_city(parent, current=""):
    """Chiede la città e la cerca. Restituisce il dizionario della città o None."""
    name = common.ask_text(parent, "Scrivi la tua città o il tuo paese. Serve per il meteo e per le notizie della tua "
                                   "zona.\nIl nome viene inviato al servizio meteo Open-Meteo.",
                           "La tua città - " + config.APP_NAME, current)
    if not name or not name.strip():
        return None
    found, exc, cancelled = common.run_with_wait(parent, "Cerco la città...", lambda: meteo.search_city(name))
    if cancelled:
        return None
    if exc:
        common.error(parent, str(exc))
        return None
    if not found:
        common.info(parent, f"Non ho trovato «{name}». Controlla come è scritto o prova con il comune più vicino.")
        return None
    city = found[0]
    if len(found) > 1:
        dlg = wx.SingleChoiceDialog(parent, "Quale città intendi?", "La tua città - " + config.APP_NAME,
                                    [c["label"] for c in found])
        try:
            if dlg.ShowModal() != wx.ID_OK:
                return None
            city = found[dlg.GetSelection()]
        finally:
            dlg.Destroy()
    return {k: city[k] for k in ("name", "region", "lat", "lon")}


# ====================================================================== impostazioni della radio
class RadioSettingsDialog(wx.Dialog):
    def __init__(self, parent, core):
        super().__init__(parent, title="Scegli cosa ascoltare - La tua radio",
                         style=wx.DEFAULT_DIALOG_STYLE | wx.RESIZE_BORDER)
        self.core = core
        s = core.settings
        self.city = s.get("radio_city") or {}
        sz = wx.BoxSizer(wx.VERTICAL)
        self.b_city = wx.Button(self, label="")
        self.b_city.Bind(wx.EVT_BUTTON, self.on_city)
        sz.Add(self.b_city, 0, wx.ALL, 6)
        box = wx.StaticBoxSizer(wx.VERTICAL, self, "Sezioni da leggere")
        chosen = s.get("radio_sections") or []
        self.checks = {}
        for key, label, _ in SECTIONS:
            if key in ("cultura", "salute") and key not in chosen and not core.radio._candidates(key):
                continue          # nessuna testata attiva ha notizie di questa sezione
            c = wx.CheckBox(box.GetStaticBox(), label=label)
            c.SetValue(key in chosen)
            box.Add(c, 0, wx.ALL, 4)
            self.checks[key] = c
        sz.Add(box, 0, wx.EXPAND | wx.ALL, 6)
        self.trains = wx.CheckBox(self, label="Dopo il meteo leggi la situazione dei t&reni")
        self.trains.SetValue(bool(s.get("radio_trains", True)))
        sz.Add(self.trains, 0, wx.ALL, 6)
        self.count = common.labeled(self, sz, "&Notizie per ogni sezione (da 1 a 10):",
                                    lambda: wx.SpinCtrl(self, min=1, max=10, initial=int(s.get("radio_per_section", 4))),
                                    expand=False)
        self.summaries = wx.CheckBox(self, label="Dopo il &titolo leggi anche il sommario")
        self.summaries.SetValue(bool(s.get("radio_summaries", True)))
        sz.Add(self.summaries, 0, wx.ALL, 6)
        self.jingle = wx.CheckBox(self, label="Fai partire la si&gla all'inizio")
        self.jingle.SetValue(bool(s.get("radio_jingle", True)))
        sz.Add(self.jingle, 0, wx.ALL, 6)
        self.voices = [v for v in core.speech.voices() if v.id != NVDA_VOICE_ID]
        self.voice = common.labeled(self, sz, "&Seconda voce (si alterna con quella scelta nelle Impostazioni):",
                                    lambda: wx.Choice(self, choices=["Automatica", "Nessuna: una voce sola"]
                                                      + [v.name for v in self.voices]))
        current = s.get("radio_second_voice", "")
        ids = ["", "no"] + [v.id for v in self.voices]
        self.voice.SetSelection(ids.index(current) if current in ids else 0)
        self._voice_ids = ids
        sz.Add(wx.StaticText(self, label=meteo.CREDIT + " Licenza CC BY 4.0, open-meteo.com.\nTreni: " + treni.CREDIT), 0, wx.ALL, 6)
        buttons = self.CreateButtonSizer(wx.OK | wx.CANCEL)
        sz.Add(buttons, 0, wx.ALL | wx.ALIGN_RIGHT, 6)
        self._city_label()
        self.SetSizerAndFit(sz)
        self.CentreOnParent()
        self.Bind(wx.EVT_BUTTON, self.on_ok, id=wx.ID_OK)
        self.b_city.SetFocus()

    def _city_label(self):
        self.b_city.SetLabel(f"La tua &città: {self.city['name']}. Cambia..." if self.city.get("name")
                             else "Scegli la tua &città...")

    def on_city(self, event):
        city = choose_city(self, self.city.get("name", ""))
        if city:
            self.city = city
            self._city_label()
            self.Layout()
            announce(f"Città scelta: {city['name']}")
        self.b_city.SetFocus()

    def on_ok(self, event):
        chosen = [k for k, c in self.checks.items() if c.GetValue()]
        if not chosen:
            common.error(self, "Scegli almeno una sezione da ascoltare.")
            next(iter(self.checks.values())).SetFocus()
            return
        self.core.settings.update({
            "radio_city": self.city, "radio_sections": chosen, "radio_per_section": self.count.GetValue(),
            "radio_summaries": self.summaries.GetValue(), "radio_jingle": self.jingle.GetValue(), "radio_trains": self.trains.GetValue(),
            "radio_second_voice": self._voice_ids[self.voice.GetSelection()]})
        self.core.apply_speech_settings()
        self.EndModal(wx.ID_OK)


# ====================================================================== ascolto
class RadioDialog(wx.Dialog):
    """Riproduce la scaletta. L'elenco delle notizie non si sposta da solo, così NVDA non parla sopra la radio."""

    def __init__(self, parent, core, items, open_article):
        super().__init__(parent, title="La tua radio - " + config.APP_NAME,
                         style=wx.DEFAULT_DIALOG_STYLE | wx.RESIZE_BORDER)
        self.core = core
        self.items = items
        self.open_article = open_article
        self.position = 0                 # ultima voce della scaletta letta
        self.heard = []
        self.finished = False
        self._pending = None              # partenza dopo la sigla
        self._prev_cb = core.speech.on_state_change
        self._prev_finished = core.speech.on_finished
        core.speech.on_state_change = self._on_state
        core.speech.on_finished = self._on_finished

        sz = wx.BoxSizer(wx.VERTICAL)
        self.rows = [i for i, it in enumerate(items) if it.title]
        self.list = common.labeled(self, sz, "&Scaletta (Invio: ascolta da qui, Spazio: pausa):",
                                   lambda: wx.ListBox(self, choices=[self._row(items[i]) for i in self.rows],
                                                      style=wx.LB_SINGLE), proportion=1)
        if self.rows:
            self.list.SetSelection(0)
        self.status = wx.StaticText(self, label="Pronta")
        sz.Add(self.status, 0, wx.ALL, 6)
        row = wx.WrapSizer(wx.HORIZONTAL)
        self.b_pause = None
        for label, fn in (("&Pausa o riprendi (Spazio)", self.toggle), ("Notizia s&uccessiva (Alt+Freccia giù)", self.next),
                          ("Notizia p&recedente (Alt+Freccia su)", self.previous),
                          ("&Apri la notizia in onda (Ctrl+O)", self.open_current),
                          ("Sal&va la notizia in onda (Ctrl+S)", self.save_current)):
            b = wx.Button(self, label=label)
            b.Bind(wx.EVT_BUTTON, lambda e, fn=fn: fn())
            self.b_pause = self.b_pause or b
            row.Add(b, 0, wx.ALL, 4)
        row.Add(wx.Button(self, wx.ID_CANCEL, "&Chiudi la radio (Esc)"), 0, wx.ALL, 4)
        sz.Add(row, 0, wx.EXPAND | wx.ALL, 4)
        self.SetSizer(sz)
        self.SetSize(self.FromDIP(wx.Size(760, 520)))
        self.CentreOnParent()
        self.Bind(wx.EVT_CHAR_HOOK, self._on_key)
        (self.list if self.rows else self.b_pause).SetFocus()

    @staticmethod
    def _row(item):
        return item.title

    # ------------------------------------------------------------------ riproduzione
    def start(self):
        ms = play_jingle(self.core.settings.get("speech_volume", 100)) if self.core.settings.get("radio_jingle", True) else 0
        self.status.SetLabel("Sigla" if ms else "In onda")
        self._later(max(ms, 1200), lambda: self.play_from(0))

    def _later(self, ms, fn):
        self._cancel_pending()
        self._pending = wx.CallLater(ms, fn)

    def _cancel_pending(self):
        if self._pending is not None:
            if self._pending.IsRunning():
                self._pending.Stop()
                stop_jingle()
            self._pending = None

    def play_from(self, index):
        self._cancel_pending()
        self.finished = False
        self.position = index
        sp = self.core.speech
        sp.load([i.text for i in self.items], index, second=[i.second for i in self.items])
        sp.start()

    def _on_state(self, state, index, total):
        if not self:
            return
        if state == STATE_SPEAKING:
            self.position = index
            item = self.items[index]
            if item.article_id and item.article_id not in self.heard:
                self.heard.append(item.article_id)
            self.status.SetLabel("In onda: " + (item.title or item.text[:80]))
        elif state == STATE_PAUSED:
            self.status.SetLabel("In pausa")
        else:
            self.status.SetLabel("Ferma")

    def _on_finished(self):
        if self:
            self.finished = True
            self.status.SetLabel("Notiziario finito")

    def toggle(self):
        sp = self.core.speech
        if self._pending is not None and self._pending.IsRunning():
            self.play_from(0)              # durante la sigla: salta la sigla
        elif sp.state == STATE_STOPPED:
            self.play_from(0 if self.finished else self.position)
        else:
            sp.toggle_pause()

    def _jump(self, step):
        rows = [i for i in self.rows if (i > self.position if step > 0 else i < self.position)]
        if rows:
            self.play_from(rows[0] if step > 0 else rows[-1])
        elif step > 0:
            self.play_from(len(self.items) - 1)
        else:
            self.play_from(0)

    def next(self):
        self._jump(1)

    def previous(self):
        self._jump(-1)

    # ------------------------------------------------------------------ notizia in onda
    def _current_article(self):
        item = self.items[self.position]
        if not item.article_id:
            announce("In questo momento non c'è una notizia in onda")
            return 0
        return item.article_id

    def open_current(self):
        aid = self._current_article()
        if not aid:
            return
        self.core.speech.stop()
        self.open_article(self, aid, [i.article_id for i in self.items if i.article_id])
        # il lettore usa la stessa voce: riprendiamo il controllo
        self.core.speech.on_state_change = self._on_state
        self.core.speech.on_finished = self._on_finished
        announce("Radio in pausa. Premi Spazio nella scaletta per riprendere.")
        self.list.SetFocus()

    def save_current(self):
        aid = self._current_article()
        if not aid:
            return
        was_speaking = self.core.speech.state == STATE_SPEAKING
        article = self.core.news.get_article(aid)
        if article is None:
            return
        if not article.saved:
            self.core.favorites.toggle(aid)
        self.status.SetLabel("Notizia salvata tra i preferiti")
        if was_speaking:
            wx.Bell()                      # conferma breve, senza parlare sopra la radio
        else:
            announce("Notizia salvata tra i preferiti")

    # ------------------------------------------------------------------ tastiera e chiusura
    def _on_key(self, event):
        key, focus = event.GetKeyCode(), wx.Window.FindFocus()
        on_list = focus is self.list
        if key == wx.WXK_ESCAPE:
            self.close()
        elif key == wx.WXK_SPACE and on_list:
            self.toggle()
        elif key in (wx.WXK_RETURN, wx.WXK_NUMPAD_ENTER) and on_list and not event.HasAnyModifiers():
            if self.list.GetSelection() != wx.NOT_FOUND:
                self.play_from(self.rows[self.list.GetSelection()])
        elif key == wx.WXK_DOWN and event.AltDown():
            self.next()
        elif key == wx.WXK_UP and event.AltDown():
            self.previous()
        elif key == ord("O") and event.ControlDown():
            self.open_current()
        elif key == ord("S") and event.ControlDown():
            self.save_current()
        elif key == ord("K") and event.ControlDown():
            self._cancel_pending()
            self.core.speech.stop()
        else:
            event.Skip()

    def close(self):
        self._cancel_pending()
        self.core.speech.stop()
        self.core.speech.on_state_change = self._prev_cb
        self.core.speech.on_finished = self._prev_finished
        if self.heard:
            self.core.radio.mark_heard(self.heard)
        if self.IsModal():
            self.EndModal(wx.ID_CANCEL)


def _weather_text(core, days=2):
    city = core.settings.get("radio_city") or {}
    return meteo.describe(city, meteo.forecast(city), days) if city.get("name") else ""


def listen(parent, core, open_article, only_new=False):
    """Prepara e apre la radio."""
    if not core.speech.available:
        common.error(parent, core.speech.backend.error or "Nessuna voce disponibile.")
        return
    core.speech.stop()
    weather = trains = ""
    has_city, has_trains = bool((core.settings.get("radio_city") or {}).get("name")), core.settings.get("radio_trains", True)
    if has_city or has_trains:
        def prepare():
            with ThreadPoolExecutor(2) as pool:      # meteo e treni insieme: si aspetta di meno
                jobs = [pool.submit(_weather_text, core) if has_city else None,
                        pool.submit(_trains_text, core) if has_trains else None]
                out = []
                for job, missing in zip(jobs, ("Il meteo", "La situazione dei treni")):
                    try:
                        out.append(job.result() if job else "")
                    except (meteo.MeteoError, treni.TreniError):
                        out.append(missing + " in questo momento non è disponibile.")
                return out
        found, exc, cancelled = common.run_with_wait(parent, "Preparo la tua radio...", prepare)
        if cancelled:
            return
        if exc:
            log.error("Radio: meteo e treni non disponibili: %s", exc)
        weather, trains = found or ("", "")
    t = time.monotonic()
    items = core.radio.build(weather=weather or "", only_new=only_new, trains=trains or "")
    log.info("Radio: %d voci preparate in %.1f secondi", len(items), time.monotonic() - t)
    dlg = RadioDialog(parent, core, items, open_article)
    dlg.start()
    dlg.ShowModal()
    dlg.Destroy()


def _trains_text(core):
    return treni.spoken(*treni.load(), region=(core.settings.get("radio_city") or {}).get("region", ""))


def show_weather(parent, core):
    city = core.settings.get("radio_city") or {}
    if not city.get("name"):
        city = choose_city(parent)
        if not city:
            return
        core.settings.set("radio_city", city)
    text, exc, cancelled = common.run_with_wait(parent, "Scarico il meteo...", lambda: _weather_text(core, 4))
    if cancelled:
        return
    if exc:
        common.error(parent, str(exc))
        return
    from .dialogs import TextDialog
    for day in ("Oggi:", "Domani:", "Lunedì:", "Martedì:", "Mercoledì:", "Giovedì:", "Venerdì:", "Sabato:", "Domenica:"):
        text = text.replace(" " + day, "\n" + day)
    dlg = TextDialog(parent, f"Meteo di {city['name']} - {config.APP_NAME}", text + "\n\n" + meteo.CREDIT
                     + "\nPer cambiare città: La tua radio, Scegli cosa ascoltare.", "&Meteo (usa le frecce):")
    dlg.ShowModal()
    dlg.Destroy()


# ====================================================================== avvisi
class AlertsDialog(wx.Dialog):
    def __init__(self, parent, core):
        super().__init__(parent, title="Gestisci gli avvisi - " + config.APP_NAME,
                         style=wx.DEFAULT_DIALOG_STYLE | wx.RESIZE_BORDER)
        self.core = core
        self.changed = False
        sz = wx.BoxSizer(wx.VERTICAL)
        sz.Add(wx.StaticText(self, label="Quando arriva una notizia che contiene una di queste parole, KILLA NEWS ti avvisa. "
                                         "KILLA NEWS deve essere aperto.\nPer i treni scrivi una stazione o la tua linea, per esempio: "
                                         "Verona, oppure Milano Verona."), 0, wx.ALL, 6)
        self.list = common.labeled(self, sz, f"I tuoi a&vvisi (al massimo {MAX_ALERTS}):",
                                   lambda: wx.ListBox(self, style=wx.LB_SINGLE, size=self.FromDIP(wx.Size(420, 180))),
                                   proportion=1)
        self.windows = wx.CheckBox(self, label="Mostra una &notifica di Windows se sto usando un altro programma")
        self.windows.SetValue(bool(core.settings.get("alerts_windows", True)))
        self.windows.Bind(wx.EVT_CHECKBOX, lambda e: core.settings.set("alerts_windows", self.windows.GetValue()))
        sz.Add(self.windows, 0, wx.ALL, 6)
        self.trains = wx.CheckBox(self, label="Avvisami anche dei problemi sui &treni")
        self.trains.SetValue(bool(core.settings.get("trains_alerts", True)))
        self.trains.Bind(wx.EVT_CHECKBOX, lambda e: core.settings.set("trains_alerts", self.trains.GetValue()))
        sz.Add(self.trains, 0, wx.ALL, 6)
        row = wx.BoxSizer(wx.HORIZONTAL)
        self.b_add = wx.Button(self, label="&Aggiungi...")
        self.b_add.Bind(wx.EVT_BUTTON, lambda e: self.on_add())
        self.b_del = wx.Button(self, label="&Elimina (Canc)")
        self.b_del.Bind(wx.EVT_BUTTON, lambda e: self.on_delete())
        for b in (self.b_add, self.b_del, wx.Button(self, wx.ID_CANCEL, "&Chiudi")):
            row.Add(b, 0, wx.ALL, 4)
        sz.Add(row, 0, wx.ALL, 4)
        self.SetSizerAndFit(sz)
        self.CentreOnParent()
        self.Bind(wx.EVT_CHAR_HOOK, self._on_key)
        self.reload()
        (self.list if core.alerts.all() else self.b_add).SetFocus()

    def reload(self, select=0):
        items = self.core.alerts.all()
        self.list.Set(items)
        if items:
            self.list.SetSelection(max(0, min(select, len(items) - 1)))
        self.b_del.Enable(bool(items))

    def _on_key(self, event):
        if event.GetKeyCode() == wx.WXK_DELETE and wx.Window.FindFocus() is self.list:
            self.on_delete()
        else:
            event.Skip()

    def on_add(self):
        text = common.ask_text(self, "Scrivi le parole da tenere d'occhio, per esempio: Hellas Verona.\n"
                                     "Se scrivi più parole, la notizia deve contenerle tutte.\n"
                                     "Ti avviso per le notizie che arrivano da adesso; quelle già arrivate le trovi con Ctrl+4.",
                               "Nuovo avviso - " + config.APP_NAME)
        if not text:
            return
        try:
            text = self.core.alerts.add(text)
        except ValueError as exc:
            common.error(self, str(exc))
            return
        self.changed = True
        self.reload(select=MAX_ALERTS)
        try:
            extra = " " + self.core.alerts.summary(text)
        except Exception:
            extra = ""
        announce(f"Avviso aggiunto: {text}.{extra}")
        self.list.SetFocus()

    def on_delete(self):
        i = self.list.GetSelection()
        if i == wx.NOT_FOUND:
            return
        text = self.list.GetString(i)
        self.core.alerts.remove(text)
        self.changed = True
        self.reload(select=i)
        announce(f"Avviso eliminato: {text}")
        (self.list if self.core.alerts.all() else self.b_add).SetFocus()
