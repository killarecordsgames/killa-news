"""Feed RSS delle notizie di Killa Records, per KILLA NEWS e per qualunque lettore di feed.

Legge le notizie pubblicate dall'area admin del sito (le stesse che vedono tutti) e scrive
notizie/feed.xml nel ramo gh-pages. Le notizie senza la casella «Leggi in radio» hanno
radio=no nel link: la radio di KILLA NEWS le salta.
Uso: python3 tools/notizie_feed.py CARTELLA"""
import datetime as dt
import email.utils
import json
import os
import re
import sys
import time
import urllib.request
from xml.sax.saxutils import escape

SITO = "https://www.killarecordsgames.com"
# indirizzo e chiave pubblici, gli stessi del sito (supabase-config.js): danno solo le notizie pubblicate
BASE = "https://srkepkkkwrmutzcecrdw.supabase.co"
CHIAVE = "sb_publishable_ClseWP9hO4pS3DvRl1nC8g_hV0VYMrw"
URL_FEED = "https://killarecordsgames.github.io/killa-news/notizie/feed.xml"


def get(url, **testate):
    req = urllib.request.Request(url, headers={"User-Agent": "KillaNews-Feed/1.0", **testate})
    for prova in range(4):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read().decode("utf-8")
        except OSError as exc:
            if prova == 3:
                raise
            print("riprovo:", exc)
            time.sleep(10 * (prova + 1))


def notizie(quante=30):
    return json.loads(get(f"{BASE}/rest/v1/news?select=id,title,summary,body,category,published_at,leggi_in_radio"
                          f"&status=eq.published&published_at=not.is.null&order=published_at.desc&limit={quante}", apikey=CHIAVE))


def x(testo):
    return escape(re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", testo or ""))


def feed(righe):
    voci = []
    for n in righe:
        link = f"{SITO}/articolo?id={n['id']}" + ("" if n.get("leggi_in_radio", True) else "&radio=no")
        corto = re.sub(r"\s+", " ", n.get("summary") or n.get("body") or "").strip()
        if len(corto) > 400:
            corto = corto[:400].rsplit(" ", 1)[0] + "…"
        corpo = "".join(f"<p>{x(p.strip()).replace(chr(10), '<br>')}</p>" for p in re.split(r"\n{2,}", n.get("body") or ""))
        quando = dt.datetime.fromisoformat(n["published_at"].replace("Z", "+00:00"))
        voci.append(f"""<item>
<title>{x(n['title'].strip())}</title>
<link>{x(link)}</link>
<guid isPermaLink="false">killarecords-{x(str(n['id']))}</guid>
<pubDate>{email.utils.format_datetime(quando)}</pubDate>
<category>{x(n.get('category'))}</category>
<description>{x(corto)}</description>
<content:encoded>{escape(corpo)}</content:encoded>
</item>""")
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel>
<title>Killa Records</title>
<link>{SITO}/news</link>
<atom:link href="{URL_FEED}" rel="self" type="application/rss+xml"/>
<description>Le novità dalla redazione di Killa Records: musica, app, giochi accessibili e comunicati.</description>
<language>it</language>
{chr(10).join(voci)}
</channel>
</rss>
"""


def main(cartella):
    testo = feed(notizie())
    percorso = os.path.join(cartella, "notizie", "feed.xml")
    os.makedirs(os.path.dirname(percorso), exist_ok=True)
    prima = open(percorso, encoding="utf-8").read() if os.path.exists(percorso) else ""
    with open(percorso, "w", encoding="utf-8") as f:
        f.write(testo)
    print("notizie nel feed:", testo.count("<item>"), "- cambiato:", testo != prima)


if __name__ == "__main__":
    main(sys.argv[1])
