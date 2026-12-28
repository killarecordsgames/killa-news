"""Killa Radio – lo speaker.
Tre appuntamenti al giorno, a orario fisso, che diventano "programmi" del palinsesto:
  08:00  Buongiorno: meteo di oggi città per città, novità di Killa Records, poi il giornale del mattino
  19:00  Buonasera: meteo di domani città per città, novità, poi il giornale della sera
  00:00  Buonanotte: saluto della notte e meteo di domani a Verona
Lo script prepara gli appuntamenti che iniziano nelle prossime ore e non sono ancora nel palinsesto.
Meteo: Open-Meteo (gratuito, senza chiave). Voce: Piper, "paola".
Uso: python3 tools/radio_speaker.py CARTELLA_GH_PAGES"""
import datetime as dt
import json, os, random, re, subprocess, sys, urllib.parse, urllib.request
from zoneinfo import ZoneInfo

ROMA = ZoneInfo("Europe/Rome")
SITO = "https://www.killarecordsgames.com"
UA = {"User-Agent": "KillaRadio/1.0 (killarecordsgames.com)"}
GIORNI = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"]
MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre",
        "ottobre", "novembre", "dicembre"]
APPUNTAMENTI = [("mattina", 8, 0), ("sera", 19, 0), ("notte", 0, 0)]
TENERE_GIORNI = 2

# regione, città, latitudine, longitudine
CITTA = [
    ("in Valle d'Aosta", "Aosta", 45.737, 7.315), ("in Piemonte", "Torino", 45.070, 7.687),
    ("in Liguria", "Genova", 44.405, 8.946), ("in Lombardia", "Milano", 45.464, 9.190),
    ("in Trentino-Alto Adige", "Trento", 46.067, 11.121), ("in Veneto", "Venezia", 45.440, 12.316),
    ("in Friuli-Venezia Giulia", "Trieste", 45.650, 13.777), ("in Emilia-Romagna", "Bologna", 44.494, 11.343),
    ("in Toscana", "Firenze", 43.770, 11.256), ("in Umbria", "Perugia", 43.111, 12.389),
    ("nelle Marche", "Ancona", 43.616, 13.519), ("nel Lazio", "Roma", 41.903, 12.496),
    ("in Abruzzo", "L'Aquila", 42.350, 13.400), ("in Molise", "Campobasso", 41.561, 14.668),
    ("in Campania", "Napoli", 40.852, 14.268), ("in Puglia", "Bari", 41.117, 16.872),
    ("in Basilicata", "Potenza", 40.640, 15.806), ("in Calabria", "Catanzaro", 38.910, 16.587),
    ("in Sicilia", "Palermo", 38.116, 13.361), ("in Sardegna", "Cagliari", 39.224, 9.122),
]
VERONA = ("a Verona", "Verona", 45.438, 10.993)

# codici meteo WMO -> descrizione
def descrivi(codice, pioggia):
    c = int(codice)
    if c == 0: d = "cielo sereno"
    elif c in (1, 2): d = "poco nuvoloso"
    elif c == 3: d = "nuvoloso"
    elif c in (45, 48): d = "nebbia"
    elif c in (51, 53, 55, 56, 57): d = "pioviggine"
    elif c in (61, 63, 80, 81): d = "pioggia"
    elif c in (65, 82): d = "pioggia forte"
    elif c in (66, 67): d = "pioggia gelata"
    elif c in (71, 73, 75, 77, 85, 86): d = "neve"
    elif c in (95, 96, 99): d = "temporali"
    else: d = "tempo variabile"
    if d in ("poco nuvoloso", "nuvoloso") and pioggia is not None and pioggia >= 50:
        d += ", con possibili piogge"
    return d


def gradi(t):
    n = round(t)
    if n == 0: return "zero"
    return ("meno " + str(-n)) if n < 0 else str(n)


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read().decode("utf-8")


def meteo(citta, giorno):  # giorno: 0 = oggi, 1 = domani
    q = urllib.parse.urlencode({
        "latitude": ",".join(str(c[2]) for c in citta), "longitude": ",".join(str(c[3]) for c in citta),
        "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
        "timezone": "Europe/Rome", "forecast_days": 2})
    dati = json.loads(get("https://api.open-meteo.com/v1/forecast?" + q))
    if isinstance(dati, dict):
        dati = [dati]
    frasi = []
    for (regione, nome, _, _), d in zip(citta, dati):
        g = d["daily"]
        frasi.append((regione, nome, descrivi(g["weather_code"][giorno], (g.get("precipitation_probability_max") or [None, None])[giorno]),
                      gradi(g["temperature_2m_min"][giorno]), gradi(g["temperature_2m_max"][giorno])))
    return frasi


def bollettino(giorno):
    righe = []
    for regione, nome, cielo, tmin, tmax in meteo(CITTA, giorno):
        prep = "ad" if nome[0] in "AEIOU" else "a"
        righe.append(f"{regione[0].upper() + regione[1:]}, {prep} {nome}, {cielo}, temperature tra {tmin} e {tmax} gradi.")
    _, _, cielo, tmin, tmax = meteo([VERONA], giorno)[0]
    righe.append(f"E qui da noi a Verona, {cielo}, con temperature tra {tmin} e {tmax} gradi.")
    return righe


def configurazione():
    js = get(SITO + "/supabase-config.js")
    url = re.search(r"KILLA_SUPABASE_URL\s*=\s*['\"]([^'\"]+)", js).group(1).rstrip("/")
    chiave = re.search(r"KILLA_SUPABASE_KEY\s*=\s*['\"]([^'\"]+)", js).group(1)
    return url, chiave


def novita():
    """Titolo dell'ultima notizia pubblicata negli ultimi 3 giorni, se c'è."""
    try:
        url, chiave = configurazione()
        q = "select=title,published_at&status=eq.published&leggi_in_radio=is.true&order=published_at.desc&limit=1"
        req = urllib.request.Request(f"{url}/rest/v1/news?{q}", headers=dict(UA, apikey=chiave, Authorization="Bearer " + chiave))
        r = json.loads(urllib.request.urlopen(req, timeout=30).read())
        if r:
            quando = dt.datetime.fromisoformat(r[0]["published_at"].replace("Z", "+00:00"))
            if dt.datetime.now(dt.timezone.utc) - quando < dt.timedelta(days=3):
                return r[0]["title"].strip().rstrip(".")
    except Exception as e:
        print("Novità non disponibili:", e)
    return None


def ora_letta(h, m):
    nomi = {0: "mezzanotte", 8: "le otto", 19: "le diciannove"}
    base = nomi.get(h, f"le {h}")
    return base + (" e trenta" if m == 30 else "")


def data_letta(g):
    return f"{GIORNI[g.weekday()]} {g.day} {MESI[g.month - 1]}"


def testo(tipo, quando, notizia):
    giorno = quando.date()
    pezzi = []
    if tipo == "mattina":
        pezzi.append(random.choice([
            f"Buongiorno Killa Family! Sono {ora_letta(8, 0)} di {data_letta(giorno)}, e questa è Killa Radio.",
            f"Buongiorno a tutti e benvenuti su Killa Radio! Oggi è {data_letta(giorno)}, sono {ora_letta(8, 0)}.",
        ]))
        pezzi.append("Vediamo che tempo farà oggi in Italia, regione per regione.")
        pezzi += bollettino(0)
    elif tipo == "sera":
        pezzi.append(random.choice([
            f"Buonasera Killa Family! Sono {ora_letta(19, 0)} di {data_letta(giorno)}, siete su Killa Radio.",
            f"Buonasera e bentornati su Killa Radio! Sono {ora_letta(19, 0)}, e anche oggi siete in buona compagnia.",
        ]))
        pezzi.append("Ecco il meteo di domani in Italia, regione per regione.")
        pezzi += bollettino(1)
    else:
        pezzi.append(random.choice([
            "È mezzanotte su Killa Radio. Un'altra giornata è finita, e noi siamo ancora qui con voi.",
            "Mezzanotte in punto su Killa Radio. Che giornata, eh? Ora è il momento di rallentare.",
        ]))
        _, _, cielo, tmin, tmax = meteo([VERONA], 0)[0]
        pezzi.append(f"Per oggi, {data_letta(giorno)}, a Verona è previsto {cielo}, con temperature tra {tmin} e {tmax} gradi.")
        pezzi.append(random.choice([
            "Grazie per averci tenuto compagnia anche oggi. Spegnete le luci, ma non la radio: la musica di Killa Radio vi accompagna tutta la notte.",
            "Chi va a dormire, sogni d'oro. Chi resta sveglio, resti con noi: Killa Radio non si ferma mai.",
        ]))
        pezzi.append("Buonanotte dalla Killa Family.")
        return " ".join(pezzi)
    if notizia:
        pezzi.append(f"Le novità di Killa Records: {notizia}. Trovate tutto su killarecordsgames punto com, nella sezione notizie.")
    dow = giorno.weekday()
    if dow == 0 and tipo == "mattina":
        pezzi.append("E non dimenticate: oggi è lunedì, e stasera dalle diciassette e trenta c'è il lunedì delle dediche!")
    elif 1 <= dow <= 5:
        pezzi.append("Ricordate che fino a sabato potete mandare la vostra dedica per il lunedì delle dediche: la trovate nel Vault.")
    pezzi.append("E ora il giornale parlato di Killa News, con le notizie " + ("del mattino." if tipo == "mattina" else "della sera."))
    return " ".join(pezzi)


def durata(path):
    return round(float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                                      capture_output=True, text=True).stdout.strip()), 1)


def voce(frase, mp3):
    wav = mp3[:-4] + ".wav"
    subprocess.run(["piper", "-m", os.environ.get("PIPER_MODELLO", "paola.onnx"), "--sentence_silence", "0.35",
                    "--output_file", wav], input=frase.encode("utf-8"), check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-af", "apad=pad_dur=1,loudnorm=I=-14:TP=-1:LRA=11",
                    "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3], check=True)
    os.remove(wav)
    return durata(mp3)


def prossimi(ora):
    """Appuntamenti che iniziano tra 3 minuti e 4 ore (la buonanotte anche 7 ore prima)."""
    out = []
    for giorni in (0, 1):
        g = (ora + dt.timedelta(days=giorni)).date()
        for tipo, h, m in APPUNTAMENTI:
            inizio = dt.datetime(g.year, g.month, g.day, h, m, tzinfo=ROMA)
            if dt.timedelta(minutes=3) <= inizio - ora <= dt.timedelta(hours=7 if tipo == "notte" else 4):
                out.append((tipo, inizio))
    return out


def giornale_pronto(radice, tipo, inizio):
    """Il giornale da mandare dopo lo speaker: deve essere l'edizione giusta di oggi."""
    p = os.path.join(radice, "podcast", "ultima.json")
    if not os.path.exists(p):
        return None
    g = json.load(open(p, encoding="utf-8"))
    edizione = g.get("edizione", "mattina")
    if g.get("data") == inizio.date().isoformat() and edizione == tipo:
        return g
    return None


def main(radice):
    ora = dt.datetime.now(ROMA)
    file_pal = os.path.join(radice, "radio", "palinsesto.json")
    pal = json.load(open(file_pal, encoding="utf-8"))
    progr = pal.setdefault("programmi", [])
    # gli spot con una scadenza ("fino") spariscono da soli
    if pal.get("spot"):
        pal["spot"] = [x for x in pal["spot"] if x.get("fino", "9999") >= ora.date().isoformat()]
    # via i vecchi appuntamenti dello speaker
    limite = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=TENERE_GIORNI)
    progr[:] = [p for p in progr if p.get("tipo") != "speaker" or dt.datetime.fromisoformat(p["inizio"]) > limite]
    cartella = os.path.join(radice, "radio", "speaker")
    os.makedirs(cartella, exist_ok=True)
    tenuti = {v["file"].split("/")[-1] for p in progr if p.get("tipo") == "speaker"
              for v in p["voci"] if v["file"].startswith("speaker/")}
    for nome in os.listdir(cartella):
        if nome not in tenuti:
            os.remove(os.path.join(cartella, nome))

    cambiato = False
    jingle = pal["jingle"][0]
    notizia = None
    for tipo, inizio in prossimi(ora):
        chiave = f"{tipo}-{inizio.date().isoformat()}"
        if tipo == "sera" and inizio.weekday() == 0:
            continue  # il lunedì sera c'è il lunedì delle dediche
        if any(p.get("tipo") == "speaker" and p.get("chiave") == chiave for p in progr):
            continue
        voci = [{"titolo": jingle["titolo"], "file": jingle["file"], "durata": jingle["durata"]}]
        if tipo != "notte":
            g = giornale_pronto(radice, tipo, inizio)
            if not g and inizio - ora > dt.timedelta(minutes=45):
                print("Aspetto il giornale", tipo, "per", chiave)
                continue
            if notizia is None:
                notizia = novita() or ""
        # se il giornale che segue si apre con le novità della redazione, lo speaker non le anticipa
        nel_giornale = tipo != "notte" and g and any(s[0] == "Le novità della redazione" for s in g.get("scaletta", []))
        frase = testo(tipo, inizio, "" if nel_giornale else notizia)
        print("TESTO", chiave, ":", frase)
        nome = f"{chiave}.mp3"
        titolo = {"mattina": "Buongiorno da Killa Radio", "sera": "Buonasera da Killa Radio", "notte": "Buonanotte da Killa Radio"}[tipo]
        voci.append({"titolo": titolo, "file": f"speaker/{nome}", "durata": voce(frase, os.path.join(cartella, nome))})
        if tipo != "notte" and g:
            voci.append({"titolo": g["titolo"], "file": "../podcast/" + g["file"], "durata": g["durata"]})
        progr.append({"titolo": titolo, "tipo": "speaker", "chiave": chiave,
                      "inizio": inizio.astimezone(dt.timezone.utc).isoformat(), "voci": voci})
        cambiato = True
    progr.sort(key=lambda p: p["inizio"])
    json.dump(pal, open(file_pal, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return cambiato


if __name__ == "__main__":
    c = main(sys.argv[1] if len(sys.argv) > 1 else ".")
    print("Cambiato:", c)
    with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a") as f:
        f.write(f"cambiato={'si' if c else 'no'}\n")
