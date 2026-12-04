"""Cerca e verifica i feed dei giornali locali della provincia di Torino."""
import re, time, requests, feedparser
from urllib.parse import urljoin, quote
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) KILLA-NEWS-verifica"}
SITI = {
 "La Nuova Periferia": ["https://www.lanuovaperiferia.it", "https://lanuovaperiferia.it", "https://www.nuovaperiferia.it"],
 "Il Risveglio": ["https://www.ilrisveglio-online.it"],
 "L'Eco del Chisone": ["https://www.ecodelchisone.it"],
 "La Valsusa": ["https://www.lavalsusa.it", "https://lavalsusa.it"],
 "Piazza Pinerolese": ["https://www.piazzapinerolese.it", "https://piazzapinerolese.it"],
 "Voce Pinerolese": ["https://vocepinerolese.it"],
 "Pinerolo News": ["https://www.pinerolonews.it", "https://pinerolonews.it", "https://www.pinerolo.news"],
 "Leggo Torino": ["https://www.leggo.it"],
 "TorinoToday": ["https://www.torinotoday.it"],
 "Luna Nuova": ["https://www.lunanuova.it", "https://lunanuova.it"],
}
PERCORSI = ["/feed/", "/rss", "/rss.xml", "/feed", "/rss/", "/?feed=rss2", "/index.xml", "/feed.xml", "/news/rss.xml", "/rss/home.xml"]
def prova_feed(u):
    try:
        r = requests.get(u, headers=UA, timeout=20)
        if r.status_code != 200: return None
        f = feedparser.parse(r.content)
        if not f.entries: return None
        d = f.entries[0].get("published") or f.entries[0].get("updated") or "?"
        return (len(f.entries), d, f.entries[0].get("title", "")[:70])
    except Exception as e:
        return None
for nome, siti in SITI.items():
    print("\n=====", nome)
    trovati = []
    for s in siti:
        try:
            r = requests.get(s, headers=UA, timeout=20)
            print("  sito", s, r.status_code, r.url)
            if r.status_code != 200: continue
            for m in re.finditer(r'<link[^>]+type=["\']application/(?:rss|atom)\+xml["\'][^>]*>', r.text, re.I):
                h = re.search(r'href=["\']([^"\']+)', m.group(0))
                if h: trovati.append(urljoin(r.url, h.group(1)))
            for p in PERCORSI: trovati.append(urljoin(r.url, p))
            if "leggo" in s: trovati += ["https://www.leggo.it/rss/italia.xml", "https://www.leggo.it/rss/home.xml"]
            break
        except Exception as e:
            print("  sito", s, "ERRORE", type(e).__name__)
    visti = set()
    for u in trovati:
        if u in visti: continue
        visti.add(u)
        ris = prova_feed(u)
        if ris: print("  FEED OK", u, ris)
    dom = re.sub(r"https?://(www\.)?", "", siti[0]).split("/")[0]
    g = "https://news.google.com/rss/search?q=" + quote("site:" + dom) + "&hl=it&gl=IT&ceid=IT:it"
    print("  GNEWS", g, prova_feed(g))
