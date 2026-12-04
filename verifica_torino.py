import json, requests, feedparser
UA={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) KILLA-NEWS"}
for u in json.load(open("urls.json")):
    try:
        r=requests.get(u,headers=UA,timeout=25); f=feedparser.parse(r.content)
        print("OK" if f.entries else "VUOTO", len(f.entries), u[:110], "|", f.entries[0].get("title","")[:50] if f.entries else "")
    except Exception as e: print("ERRORE", u, e)
