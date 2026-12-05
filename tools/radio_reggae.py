"""Cerca su Internet Archive brani reggae cantati con licenza libera (Creative Commons BY,
BY-SA, CC0 o dominio pubblico) e li prepara per la Killa Radio.

Accetta anche le licenze "NC" (non commerciale), visto che la radio e' gratuita;
per le "ND" il brano viene solo convertito in mp3 senza normalizzare il volume. Esclude i dub, gli strumentali, i mix e i podcast. Al massimo 2 brani per artista.
Uso: python3 tools/radio_reggae.py CARTELLA_USCITA [numero_brani]"""
import json, os, re, subprocess, sys, urllib.parse, urllib.request

UA = {"User-Agent": "KillaRadio/1.0 (killarecordsgames.com)"}
# BY, BY-SA, CC0 e dominio pubblico; anche le versioni NC (non commerciale): la Killa Radio
# e' gratuita e senza pubblicita'. Con ND (nessuna modifica) il brano viene solo convertito, senza ritocchi.
LICENZE_OK = re.compile(r"creativecommons\.org/(licenses/(by|by-sa|by-nc|by-nc-sa|by-nc-nd|by-nd)/|publicdomain/)", re.I)
ESCLUDI = re.compile(r"dub|instrumental|strumental|riddim|version|mix|podcast|live|radio|show|"
                     r"intro|outro|skit|interlude|remix|acapella|a cappella|sound ?system|session", re.I)


def get(url, binario=False):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r:
        dati = r.read()
    return dati if binario else dati.decode("utf-8", "replace")


def cerca():
    q = "(subject:reggae OR subject:ska OR subject:rocksteady) AND mediatype:audio AND licenseurl:[* TO *]"
    url = "https://archive.org/advancedsearch.php?" + urllib.parse.urlencode({
        "q": q, "fl[]": ["identifier", "title", "creator", "licenseurl", "downloads"],
        "sort[]": "downloads desc", "rows": 300, "output": "json"}, doseq=True)
    return json.loads(get(url))["response"]["docs"]


def testo(x):
    return ", ".join(x) if isinstance(x, list) else (x or "")


def secondi(v):
    """'215.3', '3:35' o '00:03:35' -> secondi"""
    try:
        parti = [float(x) for x in str(v or "0").split(":")]
    except ValueError:
        return 0.0
    tot = 0.0
    for x in parti:
        tot = tot * 60 + x
    return tot


def durata(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
                         capture_output=True, text=True).stdout.strip()
    try:
        return float(out)
    except ValueError:
        return 0.0


def main(out, quanti=15):
    os.makedirs(out, exist_ok=True)
    risultati, per_artista = [], {}
    docs = cerca()
    print("Risultati della ricerca:", len(docs))
    for d in docs[:40]:
        print("  ", d.get("identifier"), "|", testo(d.get("licenseurl")), "|", testo(d.get("title"))[:60])
    for d in docs:
        if len(risultati) >= quanti:
            break
        lic = testo(d.get("licenseurl"))
        if not LICENZE_OK.search(lic) or ESCLUDI.search(testo(d.get("title"))):
            continue
        ident = d["identifier"]
        try:
            meta = json.loads(get(f"https://archive.org/metadata/{ident}"))
        except Exception as exc:
            print("ERRORE metadati", ident, exc); continue
        m = meta.get("metadata", {})
        lic = testo(m.get("licenseurl")) or lic
        if not LICENZE_OK.search(lic):
            continue
        album_artista = testo(m.get("creator")) or testo(d.get("creator"))
        for f in meta.get("files", []):
            if len(risultati) >= quanti:
                break
            nome = f.get("name", "")
            if not nome.lower().endswith(".mp3") or f.get("source") != "original":
                continue
            titolo = (f.get("title") or os.path.splitext(os.path.basename(nome))[0]).strip()
            titolo = re.sub(r"^\d+[\s._-]+", "", titolo).replace("_", " ").strip()
            artista = (f.get("artist") or f.get("creator") or album_artista or "Artista sconosciuto").strip()
            lunghezza = secondi(f.get("length"))
            if ESCLUDI.search(titolo) or ESCLUDI.search(nome) or not (140 <= lunghezza <= 330):
                continue
            chiave = artista.lower()
            if per_artista.get(chiave, 0) >= 2:
                continue
            n = len(risultati) + 1
            src = os.path.join(out, f"raw{n:02d}.mp3")
            dst = os.path.join(out, f"reggae{n:02d}.mp3")
            try:
                open(src, "wb").write(get(f"https://archive.org/download/{ident}/{urllib.parse.quote(nome)}", True))
                filtro = [] if "-nd/" in lic else ["-af", "loudnorm=I=-14:TP=-1:LRA=11"]
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-map_metadata", "-1", *filtro,
                                "-ar", "44100", "-ac", "2", "-b:a", "128k", dst], check=True)
            except Exception as exc:
                print("ERRORE scaricamento", ident, nome, exc); continue
            finally:
                if os.path.exists(src):
                    os.remove(src)
            dur = durata(dst)
            if dur < 60:
                os.remove(dst); continue
            per_artista[chiave] = per_artista.get(chiave, 0) + 1
            r = {"titolo": titolo, "artista": artista, "file": "reggae/" + os.path.basename(dst),
                 "durata": round(dur, 1), "genere": "reggae", "licenza": lic,
                 "fonte": f"https://archive.org/details/{ident}"}
            risultati.append(r)
            print("OK", json.dumps(r, ensure_ascii=False))
    json.dump(risultati, open(os.path.join(out, "reggae.json"), "w"), ensure_ascii=False, indent=1)
    print("Brani preparati:", len(risultati))


def aggiungi_al_palinsesto(palinsesto, elenco):
    """Aggiunge i brani reggae ai brani della radio, senza doppioni."""
    p = json.load(open(palinsesto))
    nuovi = json.load(open(elenco))
    p["brani"] = [b for b in p["brani"] if not b.get("file", "").startswith("reggae/")] + nuovi
    json.dump(p, open(palinsesto, "w"), ensure_ascii=False, indent=1)
    print("Palinsesto: ora", len(p["brani"]), "brani")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--palinsesto":
        aggiungi_al_palinsesto(sys.argv[2], sys.argv[3])
    else:
        main(sys.argv[1] if len(sys.argv) > 1 else "reggae", int(sys.argv[2]) if len(sys.argv) > 2 else 15)
