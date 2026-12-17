"""Prova dal vivo della radio: scarica le notizie vere, prepara il notiziario e controlla meteo e voci di Windows."""
import os
import sys
import tempfile
import time

os.environ["KILLANEWS_DATA_DIR"] = tempfile.mkdtemp()
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.stdout.reconfigure(encoding="utf-8")
from killanews import meteo  # noqa: E402
from killanews.core import Core  # noqa: E402
from killanews.ui import radio_view  # noqa: E402

core = Core()
city = meteo.search_city("Verona")[0]
print("CITTÀ", city)
core.settings.set("radio_city", city)
weather = meteo.describe(city, meteo.forecast(city), 4)
core.create_updater().run_once(manual=True)
t = time.time()
from killanews import treni  # noqa: E402
from killanews.ui import trains_view  # noqa: E402
up, no = treni.load()
print("TRENI", len(up), "aggiornamenti,", len(no), "modifiche")
for r in ("Veneto", "Piemonte", "Puglia", ""):
    print("TRENI", r or "Italia", "|", treni.spoken(up, no, r))
for riga, _ in trains_view.rows(up, no, "Veneto", ["Verona"]):
    print("RIGA |", riga)
for x in up + no:
    print("TITOLO |", x.open, "|", x.title, "|", "/".join(x.regions))
items = core.radio.build(weather=weather, trains=treni.spoken(up, no, "Veneto"))
print(f"PREPARATA in {time.time() - t:.2f} s, articoli {core.db.query_one('SELECT COUNT(*) FROM articles')[0]}")
for i in items:
    print("VOCE 2 |" if i.second else "VOCE 1 |", i.text)
assert sum(i.kind == "notizia" for i in items) >= 10
for w in ("Italia", "governo", "Milano"):
    core.alerts.add(w)
print("AVVISI", [(k, a.title) for k, a in core.alerts.new_since("2000", "2000")][:6])
core.radio.mark_heard([i.article_id for i in items if i.article_id])
print("SOLO NOVITÀ", sum(i.kind == "notizia" for i in core.radio.build(only_new=True)))
if sys.platform == "win32":
    import win32com.client
    from killanews.speech_manager import SapiBackend
    b = SapiBackend()
    print("VOCI", b.voices())
    b.set_voice(b.voices()[0].id)
    b.set_second_voice("")
    sizes = []
    for n, fn in enumerate((b.speak, b.speak_second)):
        f = win32com.client.Dispatch("SAPI.SpFileStream")
        name = os.path.join(tempfile.gettempdir(), f"v{n}.wav")
        f.Open(name, 3)
        b.voice.AudioOutputStream = f
        fn("Prova di voce: rock & roll, 3 < 4.")
        b.voice.WaitUntilDone(20000)
        f.Close()
        sizes.append(os.path.getsize(name))
    print("AUDIO", sizes)
    assert min(sizes) > 10000
    print("SIGLA ms", radio_view.play_jingle())
core.shutdown()

# ---- sincronizzazione con il server vero: si crea un codice, si collega un secondo programma, si cancella tutto
from killanews import sync  # noqa: E402
os.environ["KILLANEWS_DATA_DIR"] = tempfile.mkdtemp()
uno, due = Core(os.path.join(tempfile.mkdtemp(), "a.db")), Core(os.path.join(tempfile.mkdtemp(), "b.db"))
uno.alerts.add("Hellas Verona")
r = sync.call({"azione": "crea", "dati": uno.sync.snapshot()})
try:
    uno.sync.linked(r["codice"], r["dati"])
    due.alerts.add("Roma")
    due.sync.linked(r["codice"], sync.call({"azione": "sincronizza", "codice": r["codice"], "dati": due.sync.snapshot()})["dati"])
    uno.sync.apply(sync.call({"azione": "sincronizza", "codice": r["codice"], "dati": uno.sync.snapshot()})["dati"])
    print("SINCRO", uno.alerts.all(), due.alerts.all())
    assert set(uno.alerts.all()) == set(due.alerts.all()) == {"Hellas Verona", "Roma"}
finally:
    sync.call({"azione": "cancella", "codice": r["codice"]})
print("SINCRO finita")
