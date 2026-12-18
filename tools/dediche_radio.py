"""Killa Radio – il lunedì delle dediche.
Il lunedì dopo mezzogiorno legge dal server le dediche approvate (con il loro orario), crea con la voce
della radio (Piper, voce "paola") l'annuncio di ogni dedica e aggiunge al palinsesto un programma per
ognuna: jingle, voce che legge la dedica, canzone scelta.
Uso: python3 tools/dediche_radio.py CARTELLA_GH_PAGES
Variabile PIPER_MODELLO: percorso del modello della voce."""
import datetime, json, os, subprocess, sys, time, urllib.request

FUNZIONE = "https://srkepkkkwrmutzcecrdw.supabase.co/functions/v1/killa-dediche"
# Chiave pubblica (publishable) di Supabase, la stessa del sito in supabase-config.js: non è segreta.
CHIAVE_PUBBLICA = "sb_publishable_ClseWP9hO4pS3DvRl1nC8g_hV0VYMrw"
UA = {"User-Agent": "KillaRadio/1.0 (killarecordsgames.com)"}
TENERE_GIORNI = 14


def get(url, dati=None, intestazioni=None):
    h = dict(UA, **(intestazioni or {}))
    corpo = None
    if dati is not None:
        corpo = json.dumps(dati).encode()
        h["Content-Type"] = "application/json"
    with urllib.request.urlopen(urllib.request.Request(url, data=corpo, headers=h), timeout=60) as r:
        return r.read().decode("utf-8")


def chiama(azione, tentativi=3):
    """Parla direttamente con Supabase, senza passare dal sito: Tophost a volte non risponde ai server di GitHub.
    Le azioni "scaletta" e "promemoria" sono di servizio: basta la chiave pubblica."""
    for n in range(1, tentativi + 1):
        try:
            return json.loads(get(FUNZIONE, {"azione": azione},
                                  {"apikey": CHIAVE_PUBBLICA, "Authorization": "Bearer " + CHIAVE_PUBBLICA}))
        except OSError as e:
            print(f"Tentativo {n} di {tentativi} non riuscito: {e}")
            if n == tentativi:
                raise
            time.sleep(15)


def durata(path):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                                capture_output=True, text=True).stdout.strip())


def voce(testo, mp3):
    wav = mp3[:-4] + ".wav"
    subprocess.run(["piper", "-m", os.environ.get("PIPER_MODELLO", "paola.onnx"), "--sentence_silence", "0.3",
                    "--output_file", wav], input=testo.encode("utf-8"), check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-af", "apad=pad_dur=1,loudnorm=I=-14:TP=-1:LRA=11",
                    "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3], check=True)
    os.remove(wav)
    return round(durata(mp3), 1)


def pulisci_vecchi(pal, radice):
    oggi = datetime.datetime.now(datetime.timezone.utc)
    tenuti = []
    for p in pal.get("programmi", []):
        if p.get("tipo") == "dedica":
            inizio = datetime.datetime.fromisoformat(p["inizio"].replace("Z", "+00:00"))
            if (oggi - inizio).days > TENERE_GIORNI:
                continue
        tenuti.append(p)
    pal["programmi"] = tenuti
    cartella = os.path.join(radice, "radio", "dediche")
    if os.path.isdir(cartella):
        for nome in os.listdir(cartella):
            try:
                giorno = datetime.datetime.strptime(nome, "%Y-%m-%d").replace(tzinfo=datetime.timezone.utc)
            except ValueError:
                continue
            if (oggi - giorno).days > TENERE_GIORNI:
                subprocess.run(["rm", "-rf", os.path.join(cartella, nome)], check=True)


def main(radice):
    s = chiama("scaletta")
    print("Settimana", s.get("settimana"), "chiusa:", s.get("chiusa"), "dediche:", len(s.get("dediche", [])))
    if not s.get("chiusa"):
        print("Le dediche non sono ancora chiuse: riprovo più tardi.")
        return False
    lunedi = s["settimana"]
    file_pal = os.path.join(radice, "radio", "palinsesto.json")
    pal = json.load(open(file_pal, encoding="utf-8"))
    if any(p.get("tipo") == "dedica" and p.get("settimana") == lunedi for p in pal.get("programmi", [])):
        print("Il programma delle dediche di", lunedi, "è già nel palinsesto.")
        return False
    pulisci_vecchi(pal, radice)
    brani = {b["file"]: b for b in pal.get("brani", [])}
    jingle = pal["jingle"][0]
    cartella = os.path.join(radice, "radio", "dediche", lunedi)
    os.makedirs(cartella, exist_ok=True)
    dediche = s.get("dediche", [])
    for n, d in enumerate(dediche, start=1):
        b = brani.get(d["brano_file"], {"titolo": d["brano_titolo"], "artista": d["brano_artista"], "durata": d["brano_durata"]})
        canzone = b["titolo"] + (", di " + b["artista"] if b.get("artista") else "")
        apertura = "Buonasera e benvenuti al lunedì delle dediche di Killa Radio! " if n == 1 else "Killa Radio, il lunedì delle dediche. "
        testo = (f"{apertura}Questa dedica arriva da {d['nickname']}. {d['testo'].rstrip('.!? ')}. "
                 f"E ora, per te, {canzone}.")
        nome = f"d{n:02d}.mp3"
        dur_voce = voce(testo, os.path.join(cartella, nome))
        pal.setdefault("programmi", []).append({
            "titolo": "Il lunedì delle dediche", "tipo": "dedica", "settimana": lunedi, "inizio": d["orario"],
            "voci": [
                {"titolo": jingle["titolo"], "file": jingle["file"], "durata": jingle["durata"]},
                {"titolo": "La dedica di " + d["nickname"], "file": f"dediche/{lunedi}/{nome}", "durata": dur_voce},
                {"titolo": b["titolo"] + ", " + b.get("artista", ""), "file": d["brano_file"], "durata": float(b["durata"])},
            ],
        })
        print("OK", n, d["orario"], d["nickname"], "->", canzone)
    json.dump(pal, open(file_pal, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("Dediche messe in onda:", len(dediche))
    return True


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--promemoria":
        print(chiama("promemoria"))
    else:
        cambiato = main(sys.argv[1] if len(sys.argv) > 1 else ".")
        with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a") as f:
            f.write(f"cambiato={'si' if cambiato else 'no'}\n")
