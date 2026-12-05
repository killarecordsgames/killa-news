import requests, feedparser, time
UA={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) KILLA-NEWS"}
for u in ["https://www.torinoggi.it/rss.xml","https://www.torinoggi.it/feed/","https://www.ilcanavese.it/feed/","https://www.ilcanavese.it/rss.xml","https://primailcanavese.it/feed/","https://www.lasentinella.it/feed/"]:
    try:
        r=requests.get(u,headers=UA,timeout=25); f=feedparser.parse(r.content)
        rec=[e for e in f.entries if e.get("published_parsed") and time.mktime(e.published_parsed)>time.time()-7*86400]
        print("OK" if f.entries else "VUOTO", r.status_code, len(f.entries), "recenti:",len(rec), u, "|", f.entries[0].get("title","")[:50] if f.entries else "")
    except Exception as e: print("ERRORE",u,type(e).__name__)
