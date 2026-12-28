"""KILLA NEWS per telefono: prepara notizie, radio e meteo per la pagina killarecordsgames.com/killa-news-telefono.

Gira su GitHub Actions ogni ora. Usa lo stesso motore del programma per Windows (stesse fonti,
stesse regole della radio) e scrive in una cartella:
  indice.json            notizie, città con il meteo, scaletta della radio con la posizione di ogni audio
  audio/<ora>/*.mp3      pacchetti: ogni voce della scaletta è un mp3 completo, accodato agli altri; la
                         pagina ne prende i byte che servono e li unisce in un solo audio
Solo titolo, breve sommario dei feed e link al giornale: l'articolo intero si legge sul sito del giornale.
Uso: python telefono/prepara.py CARTELLA [--senza-audio]"""
import datetime as dt
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import unicodedata
from zoneinfo import ZoneInfo

import numpy as np
import requests

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.dirname(QUI)
sys.path.insert(0, RADICE)
os.environ.setdefault("KILLANEWS_DATA_DIR", tempfile.mkdtemp())
os.environ["TZ"] = "Europe/Rome"      # «oggi» e «domani» dei treni sono quelli italiani
if hasattr(time, "tzset"):
    time.tzset()
from killanews import meteo, treni  # noqa: E402
from killanews.core import Core  # noqa: E402
from killanews import updater as aggiornatore  # noqa: E402
from killanews.database import Database  # noqa: E402
from killanews.catalog import Catalog  # noqa: E402
from killanews.radio import _IT, REDAZIONE, REDAZIONE_ANNUNCIO, SECTIONS, _source_and_title, clean, spoken_source  # noqa: E402

SR = 22050
BYTE_AL_SECONDO = 48000 // 8
# Testate di cui il catalogo permette di leggere l'articolo intero: le stesse della funzione killa-news-telefono
INTERI = ("ansa.it agi.it adnkronos.com rainews.it ilgiornale.it avvenire.it iltempo.it ilpost.it corrieredellosport.it "
          "tuttosport.com sport.sky.it eurosport.it hwupgrade.it hdblog.it wired.it veronasera.it rsi.ch vaticannews.va "
          "it.euronews.com").split()
SEZIONI = [(k, n, d) for k, n, d in SECTIONS if k not in ("topics", "locale")]
ROMA = ZoneInfo("Europe/Rome")
MAX_NOTIZIE = 3000


def slug(t):
    t = unicodedata.normalize("NFD", t.lower())
    return re.sub(r"[^a-z]+", "-", "".join(c for c in t if not unicodedata.combining(c))).strip("-")


# ------------------------------------------------------------------ notizie
def secondi(iso):
    try:
        return int(dt.datetime.fromisoformat(iso).timestamp())
    except (TypeError, ValueError):
        return int(time.time())


def accorcia(testo, n=300):
    testo = clean(testo)
    return testo if len(testo) <= n else testo[:n].rsplit(" ", 1)[0].rstrip(" ,;:") + "…"


def intero(link):
    sito = re.sub(r"^https?://([^/:]+).*$", r"\1", link).lower()
    return any(sito == s or sito.endswith("." + s) for s in INTERI)


def cerca_feed(core, cartella):
    """Trova i feed delle testate italiane che nel catalogo non ne hanno. Il risultato vale tre giorni."""
    percorso, ora = os.path.join(cartella, "feed.json"), time.time()
    try:
        salvati = json.load(open(percorso, encoding="utf-8"))
    except (OSError, ValueError):
        salvati = {"ora": 0, "feed": []}
    db = Database(core.db_path) if hasattr(core, "db_path") else core.db
    db.execute("UPDATE sources SET enabled = 0 WHERE language NOT IN ('', 'it')")   # i giornali stranieri non servono qui
    db.commit()
    catalogo = Catalog(db)
    if ora - salvati["ora"] > 3 * 86400:
        trovati = aggiornatore.discover_missing_feeds(db, catalogo, max_sources=200, workers=8)
        salvati = {"ora": int(ora), "feed": [[n, u] for n, u, _ in trovati]}
        with open(percorso, "w", encoding="utf-8") as f:
            json.dump(salvati, f, ensure_ascii=False)
    else:
        per_nome = {s["name"]: s for s in catalogo.sources(include_disabled=False)}
        for nome, url in salvati["feed"]:
            if nome in per_nome:
                catalogo.add_feed(per_nome[nome]["id"], url, "italia/cronaca_locale" if per_nome[nome]["region"] else "generale",
                                  "trovato automaticamente sul sito della testata")
    db.commit()
    print("feed trovati sui siti:", salvati["feed"])


def esporta(core, regioni):
    radio, per_id = core.radio, {}

    def aggiungi(articoli, sezione="", regione=""):
        for a in articoli:
            if not (a.link or "").startswith("http"):
                continue
            n = per_id.get(a.id)
            if n is None:
                fonte, titolo = _source_and_title(a, "news.google." in a.link)
                if len(titolo) < 12:
                    continue
                n = per_id[a.id] = {"i": a.id, "t": titolo, "f": spoken_source(fonte or a.source_name), "l": a.link,
                                    "q": min(secondi(a.published), int(time.time())), "s": []}
                d = "" if "news.google." in a.link else accorcia(a.description or a.subtitle)
                if d and d.lower().rstrip(".…") != titolo.lower().rstrip("."):
                    n["d"] = d
                if intero(a.link):
                    n["x"] = 1
            if sezione and sezione not in n["s"]:
                n["s"].append(sezione)
            if regione:
                n["r"] = regione
    for chiave, _, _ in SEZIONI:
        aggiungi(radio._candidates(chiave), sezione=chiave)
    # le notizie di Killa Records restano in prima pagina una settimana
    aggiungi(radio.news._run(["s.key = ?", "a.published >= ?"], [REDAZIONE, aggiornatore.datetime.datetime.fromtimestamp(
        time.time() - 7 * 86400, aggiornatore.datetime.timezone.utc).replace(microsecond=0).isoformat()], limit=10), sezione="home")
    for r in regioni:
        core.settings.set("radio_city", {"name": r, "region": r})
        aggiungi(radio._candidates("locale"), regione=r)
    aggiungi(radio.news._run(["a.published >= ?", _IT], [aggiornatore.datetime.datetime.fromtimestamp(
        time.time() - 30 * 3600, aggiornatore.datetime.timezone.utc).replace(microsecond=0).isoformat()], limit=6000))
    notizie = sorted(per_id.values(), key=lambda n: -n["q"])[:MAX_NOTIZIE]
    for pos, n in enumerate(notizie):      # gli id del database cambiano a ogni ora: serve uno stabile
        n["i"] = format(abs(hash_stabile(n["l"])), "x")
    return notizie, {k: v["l"] for k, v in per_id.items()}


def hash_stabile(testo):
    h = 2166136261
    for b in testo.encode():
        h = ((h ^ b) * 16777619) & 0xFFFFFFFFFFFF
    return h


# ------------------------------------------------------------------ voci
class Voce:
    def __init__(self, modello):
        from piper import PiperVoice
        self.v = PiperVoice.load(modello)

    def __call__(self, testo):
        import io
        import wave
        buf = io.BytesIO()
        with wave.open(buf, "wb") as w:
            if hasattr(self.v, "synthesize_wav"):
                self.v.synthesize_wav(testo, w)
            else:
                self.v.synthesize(testo, w)
        buf.seek(0)
        with wave.open(buf) as w:
            sr = w.getframerate()
            a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        if sr != SR:
            a = np.interp(np.arange(0, len(a), sr / SR), np.arange(len(a)), a).astype(np.float32)
        return livella(a)


def livella(a, rms=0.15):
    forte = a[np.abs(a) > 0.02]
    if len(forte):
        a = a * (rms / (np.sqrt(np.mean(forte ** 2)) + 1e-9))
    return np.tanh(a * 1.05) / 1.05


def mp3(a, pausa=0.45):
    """Un mp3 a bitrate fisso, senza intestazioni: si può accodare ad altri uguali."""
    a = np.concatenate([a, np.zeros(int(SR * pausa), np.float32)])
    r = subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                        "-c:a", "libmp3lame", "-b:a", "48k", "-write_xing", "0", "-id3v2_version", "0", "-f", "mp3", "-"],
                       input=a.astype("<f4").tobytes(), capture_output=True, check=True)
    return r.stdout


class Pacchetto:
    def __init__(self, cartella, nome):
        self.percorso, self.nome, self.dati = os.path.join(cartella, nome), nome, bytearray()

    def aggiungi(self, suono):
        inizio = len(self.dati)
        self.dati += suono
        return [inizio, len(self.dati)]

    def salva(self):
        with open(self.percorso, "wb") as f:
            f.write(self.dati)


def sigla():
    import wave
    with wave.open(os.path.join(RADICE, "assets", "sigla_radio.wav")) as w:
        sr = w.getframerate()
        a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    return np.interp(np.arange(0, len(a), sr / SR), np.arange(len(a)), a).astype(np.float32) * .6


# ------------------------------------------------------------------ meteo
def previsioni(citta):
    """{slug: (nome, testo)} per tutti i capoluoghi, con poche richieste."""
    tutte = [(n, r, c) for r, cc in citta.items() for n, c in cc.items()]
    out = {}
    for i in range(0, len(tutte), 40):
        blocco = tutte[i:i + 40]
        try:
            r = requests.get(meteo.FORECAST, timeout=30, params={
                "latitude": ",".join(str(c[0]) for _, _, c in blocco), "longitude": ",".join(str(c[1]) for _, _, c in blocco),
                "timezone": "Europe/Rome", "forecast_days": 4,
                "current": "temperature_2m,apparent_temperature,weather_code,wind_speed_10m",
                "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"})
            r.raise_for_status()
            for (nome, _, _), dati in zip(blocco, r.json()):
                out[slug(nome)] = (meteo.describe({"name": nome}, dati, 2), meteo.describe({"name": nome}, dati, 4))
        except Exception as exc:
            print("meteo non disponibile:", exc)
    return out


# ------------------------------------------------------------------ treni
def situazione_treni():
    """(dati per la pagina, {slug regione: testo da leggere}); vuoti se le Ferrovie non rispondono."""
    try:
        ora, modifiche = treni.load()
    except treni.TreniError as exc:
        print("treni non disponibili:", exc)
        return None, {}

    def voce(t):
        return {"t": t.title, "l": t.link, "q": int(t.start), "r": t.regions}
    adesso = time.time()
    dati = {"ora": int(adesso), "a": [voce(t) for t in ora if t.open],
            "f": [voce(t) for t in ora if not t.open and adesso - t.start < 86400],
            "p": [voce(t) for t in treni.upcoming(modifiche)]}
    testi = {slug(r): treni.spoken(ora, modifiche, r) for r in treni.REGIONS}
    testi["italia"] = treni.spoken(ora, modifiche)
    return dati, testi


# ------------------------------------------------------------------ tutto insieme
def main():
    cartella = sys.argv[1]
    con_audio = "--senza-audio" not in sys.argv
    t0 = time.time()
    ora = dt.datetime.now(ROMA)
    citta = json.load(open(os.path.join(QUI, "citta.json"), encoding="utf-8"))
    core = Core()
    os.makedirs(cartella, exist_ok=True)
    cerca_feed(core, cartella)
    esito = core.create_updater().run_once(manual=True)
    print("feed non letti:", [(f[0], str(f[2])[:60]) for f in esito.failed])
    print(f"notizie scaricate in {time.time() - t0:.0f} s")
    core.settings.update({"radio_per_section": 5, "radio_summaries": True})
    regioni = [r["region"] for r in core.db.query(
        "SELECT DISTINCT region FROM sources WHERE region <> '' AND enabled = 1 ORDER BY region")]
    regioni = [r for r in regioni if r in citta]
    notizie, link = esporta(core, regioni)
    if len(notizie) < 100:
        sys.exit(f"Troppe poche notizie ({len(notizie)}): tengo la versione di prima")
    stamp = ora.strftime("%Y%m%d%H%M")
    previs = previsioni(citta)
    indice = {"v": 1, "pv": 5, "ora": int(time.time()), "audio": f"audio/{stamp}/",
              "sezioni": [[k, n] for k, n, _ in SEZIONI], "regioni": regioni,
              "citta": {r: [[n, slug(n)] for n in cc] for r, cc in citta.items()},
              "meteo": {k: {"t": v[1]} for k, v in previs.items()}, "radio": {}, "notizie": notizie}

    indice["treni"], testi_treni = situazione_treni()
    core.settings.set("radio_sections", [k for k, _, _ in SEZIONI])
    annunci = {d: k for k, _, d in SEZIONI}
    scaletta = core.radio.build(now=ora.replace(tzinfo=None))
    locali = {}
    core.settings.set("radio_sections", ["locale"])
    for r in regioni:
        core.settings.set("radio_city", {"name": r, "region": r})
        nostre = {a.id for a in core.radio.redazione()}
        locali[r] = [i for i in core.radio.build() if i.kind == "notizia" and i.article_id not in nostre][:4]

    if con_audio:
        dest = os.path.join(cartella, "audio", stamp)
        os.makedirs(dest, exist_ok=True)
        voci = [Voce(os.environ.get("VOCE_1", "paola.onnx")), Voce(os.environ.get("VOCE_2", "riccardo.onnx"))]
        base = Pacchetto(dest, "radio.mp3")
        R = indice["radio"]
        R["sigla"] = base.aggiungi(mp3(sigla(), .2))
        h = f"alle {ora.hour}" if ora.hour not in (0, 1) else ("a mezzanotte" if ora.hour == 0 else "all'una")
        for k, saluto in (("g", "Buongiorno"), ("p", "Buon pomeriggio"), ("s", "Buonasera")):
            R["saluto_" + k] = base.aggiungi(mp3(voci[0](
                f"{saluto}! Questa è la tua radio, su Killa News. Notizie aggiornate {h} e {ora.minute}." if ora.minute else
                f"{saluto}! Questa è la tua radio, su Killa News. Notizie aggiornate {h}.")))
        R["fine"] = base.aggiungi(mp3(voci[0]("È tutto. Grazie per l'ascolto, a presto su Killa News.")))
        R["vuoto"] = base.aggiungi(mp3(voci[0]("Dall'ultimo ascolto non ci sono altre notizie. Torna più tardi.")))

        def notizia(pacco, item):
            url = link.get(item.article_id, "")
            return {"i": format(hash_stabile(url), "x"), "t": item.title, "a": pacco.aggiungi(mp3(voci[int(item.second)](item.text)))}
        R["sezioni"], corrente = {}, None
        for item in scaletta:
            if item.kind == "sezione":
                corrente = {"a": base.aggiungi(mp3(voci[int(item.second)](item.text))), "n": []}
                if item.text == REDAZIONE_ANNUNCIO:
                    R["redazione"] = corrente
                else:
                    R["sezioni"][annunci[item.text]] = corrente
            elif item.kind == "notizia":
                corrente["n"].append(notizia(base, item))
        base.salva()
        R["zone"] = {}
        for r, items in locali.items():
            if not items:
                continue
            pacco = Pacchetto(dest, f"zona-{slug(r)}.mp3")
            R["zone"][r] = {"file": pacco.nome, "a": pacco.aggiungi(mp3(voci[1]("Dalla tua zona."))),
                            "n": [notizia(pacco, i) for i in items]}
            pacco.salva()
        for k, (breve, _) in previs.items():
            with open(os.path.join(dest, f"meteo-{k}.mp3"), "wb") as f:
                f.write(mp3(voci[1](breve)))
            indice["meteo"][k]["a"] = 1
        if testi_treni:
            for k, testo in testi_treni.items():
                with open(os.path.join(dest, f"treni-{k}.mp3"), "wb") as f:
                    f.write(mp3(voci[0](testo)))
            indice["treni"]["audio"] = 1
        # si tiene anche la preparazione di prima, per chi ha la pagina già aperta
        vecchie = sorted(os.listdir(os.path.join(cartella, "audio")))[:-2]
        for v in vecchie:
            shutil.rmtree(os.path.join(cartella, "audio", v))
    os.makedirs(cartella, exist_ok=True)
    with open(os.path.join(cartella, "indice.json"), "w", encoding="utf-8") as f:
        json.dump(indice, f, ensure_ascii=False, separators=(",", ":"))
    core.shutdown()
    print(f"FATTO in {time.time() - t0:.0f} s: {len(notizie)} notizie, {len(previs)} città, regioni {regioni}, "
          f"indice {os.path.getsize(os.path.join(cartella, 'indice.json')) // 1024} KB")
    for k, _, _ in SEZIONI:
        print(k, sum(k in n["s"] for n in notizie), "notizie,", len(indice["radio"].get("sezioni", {}).get(k, {"n": []})["n"]), "alla radio")


if __name__ == "__main__":
    main()
