import requests, feedparser, re, time
from urllib.parse import quote
UA={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) KILLA-NEWS-verifica"}
def g(q): return "https://news.google.com/rss/search?q="+quote(q)+"&hl=it&gl=IT&ceid=IT:it"
def prova(u):
    try:
        r=requests.get(u,headers=UA,timeout=20); f=feedparser.parse(r.content)
        rec=[e for e in f.entries if e.get("published_parsed") and time.mktime(e.published_parsed)>time.time()-14*86400]
        print("OK" if f.entries else "NO", r.status_code, u, len(f.entries), "recenti14g:",len(rec), (f.entries[0].get("title","")[:60] if f.entries else ""))
    except Exception as e: print("ERR",u,type(e).__name__)
for u in ["https://primasettimo.it/feed/","https://primachivasso.it/feed/",
 "https://www.leggo.it/rss/torino.xml","https://torino.leggo.it/rss","https://www.leggo.it/torino/rss.xml",
 g("site:leggo.it Torino when:7d"), g("site:leggo.it/italia/torino"),
 g("site:lunanuova.it when:30d"), g("\"Luna Nuova\" Avigliana when:30d"),
 "https://www.lunanuova.it/feed/","https://www.lunanuova.it/rss.xml","https://www.lunanuova.it/news/rss",
 g("site:primachivasso.it when:7d")]: prova(u)
r=requests.get("https://www.lunanuova.it",headers=UA,timeout=20)
print(sorted(set(re.findall(r'href="(https?://www\.lunanuova\.it/[^"]{10,80})"',r.text)))[:25])
print(re.findall(r'<link[^>]+>',r.text)[:15])
r=requests.get("https://www.leggo.it",headers=UA,timeout=20)
print(sorted(set(re.findall(r'href="([^"]*rss[^"]*)"',r.text))))
