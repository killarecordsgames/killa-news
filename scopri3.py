import requests, feedparser, time
from urllib.parse import quote
UA={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) KILLA-NEWS-verifica"}
def g(q): return "https://news.google.com/rss/search?q="+quote(q)+"&hl=it&gl=IT&ceid=IT:it"
for u in ["https://www.lunanuova.it/sezioni/112/rss","http://www.lunanuova.it/sezioni/112/rss", g("site:leggo.it intitle:Torino when:14d"), g("site:leggo.it torino when:7d")]:
    r=requests.get(u,headers=UA,timeout=20); f=feedparser.parse(r.content)
    print(r.status_code,u,len(f.entries)); [print("   ",e.get("published","?")[:16],e.get("title","")[:70]) for e in f.entries[:6]]
