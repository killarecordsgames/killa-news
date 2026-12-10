"""Killa Radio – segnale orario.
Allo scoccare di ogni ora: tre "pip" e lo speaker (Paola) dice
"Su Killa Radio sono le ore 15. L'orario è offerto da Killa Radio."
I 24 annunci (radio/orario/ora_00.mp3 ... ora_23.mp3) si creano una volta sola;
ogni giorno lo script aggiunge al palinsesto i segnali delle prossime 36 ore
e toglie quelli passati. Salta le ore in cui c'è già un altro programma
(speaker, Killa Talk, dediche, anteprime...).
Uso: python3 tools/segnale_orario.py CARTELLA_GH_PAGES"""
import datetime as dt
import json, os, subprocess, sys
from zoneinfo import ZoneInfo

ROMA = ZoneInfo("Europe/Rome")
UTC = dt.timezone.utc
ORE_AVANTI = 36
SALTA_SEMPRE = {0, 8, 19}            # buonanotte, buongiorno, buonasera dello speaker
SALTA_LUNEDI = {18, 19, 20, 21, 22}  # lunedì delle dediche (17:30-22:30)
NUMERI = ["", "una", "due", "tre", "quattro", "cinque", "sei", "sette", "otto", "nove", "dieci", "undici", "dodici",
          "tredici", "quattordici", "quindici", "sedici", "diciassette", "diciotto", "diciannove", "venti",
          "ventuno", "ventidue", "ventitré"]


def frase(h):
    if h == 0:
        ora = "Su Killa Radio è mezzanotte."
    elif h == 12:
        ora = "Su Killa Radio è mezzogiorno."
    elif h == 1:
        ora = "Su Killa Radio è l'una."
    else:
        ora = f"Su Killa Radio sono le ore {NUMERI[h]}."
    return ora + " L'orario è offerto da Killa Radio."


def durata(path):
    return round(float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                                      capture_output=True, text=True, check=True).stdout.strip()), 1)


def crea_annuncio(h, mp3):
    wav = mp3[:-4] + ".wav"
    subprocess.run(["piper", "-m", os.environ.get("PIPER_MODELLO", "paola.onnx"), "--sentence_silence", "0.3",
                    "--output_file", wav], input=frase(h).encode("utf-8"), check=True)
    # tre pip (0,12 s, 1000 Hz) con 0,4 s di pausa, poi la voce
    filtro = ("sine=f=1000:d=0.12[a];sine=f=1000:d=0.12[b];sine=f=1000:d=0.12[c];"
              "anullsrc=r=22050:cl=mono:d=0.4[s1];anullsrc=r=22050:cl=mono:d=0.4[s2];anullsrc=r=22050:cl=mono:d=0.5[s3];"
              "[a]aresample=22050,volume=0.35[a2];[b]aresample=22050,volume=0.35[b2];[c]aresample=22050,volume=0.35[c2];"
              "[1:a]aresample=22050[v];"
              "[a2][s1][b2][s2][c2][s3][v]concat=n=7:v=0:a=1,apad=pad_dur=0.8,loudnorm=I=-14:TP=-1:LRA=11[out]")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=d=0.1", "-i", wav,
                    "-filter_complex", filtro, "-map", "[out]", "-ar", "44100", "-ac", "2", "-b:a", "128k", mp3], check=True)
    os.remove(wav)


def main(radice):
    cartella = os.path.join(radice, "radio", "orario")
    os.makedirs(cartella, exist_ok=True)
    durate = {}
    for h in range(24):
        mp3 = os.path.join(cartella, f"ora_{h:02d}.mp3")
        if not os.path.exists(mp3):
            crea_annuncio(h, mp3)
        durate[h] = durata(mp3)

    file_pal = os.path.join(radice, "radio", "palinsesto.json")
    pal = json.load(open(file_pal, encoding="utf-8"))
    adesso = dt.datetime.now(UTC)
    altri = [p for p in pal.get("programmi", []) if p.get("tipo") != "orario"]
    vecchi = [p for p in pal.get("programmi", []) if p.get("tipo") == "orario"
              and dt.datetime.fromisoformat(p["inizio"].replace("Z", "+00:00")) > adesso - dt.timedelta(hours=1)]

    def occupato(inizio, fine):
        for p in altri:
            s = dt.datetime.fromisoformat(p["inizio"].replace("Z", "+00:00"))
            e = s + dt.timedelta(seconds=sum(v["durata"] for v in p["voci"]))
            if s < fine and inizio < e:
                return True
        return False

    nuovi = []
    primo = adesso.astimezone(ROMA).replace(minute=0, second=0, microsecond=0) + dt.timedelta(hours=1)
    for i in range(ORE_AVANTI):
        locale = primo + dt.timedelta(hours=i)
        locale = locale.astimezone(ROMA)
        h = locale.hour
        if h in SALTA_SEMPRE or (locale.weekday() == 0 and h in SALTA_LUNEDI):
            continue
        inizio = locale.astimezone(UTC)
        if occupato(inizio, inizio + dt.timedelta(seconds=durate[h])):
            continue
        nuovi.append({"tipo": "orario", "titolo": "Segnale orario",
                      "inizio": inizio.strftime("%Y-%m-%dT%H:%M:%SZ"),
                      "voci": [{"titolo": "Segnale orario di Killa Radio", "file": f"orario/ora_{h:02d}.mp3", "durata": durate[h]}]})

    tenuti = {p["inizio"] for p in nuovi}
    tutti = altri + [p for p in vecchi if p["inizio"] not in tenuti and p["inizio"] < primo.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")] + nuovi
    tutti.sort(key=lambda p: p["inizio"])
    prima = json.dumps(pal.get("programmi", []), sort_keys=True)
    pal["programmi"] = tutti
    cambiato = json.dumps(tutti, sort_keys=True) != prima
    if cambiato:
        json.dump(pal, open(file_pal, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("Segnali orari in programma:", [p["inizio"] for p in nuovi])
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            f.write(f"cambiato={'si' if cambiato else 'no'}\n")


if __name__ == "__main__":
    main(sys.argv[1])
