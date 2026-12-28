"""Test automatici del nucleo di KILLA NEWS (senza interfaccia grafica).

Esecuzione:  python -m unittest discover -s tests -v
Usano un server HTTP locale con feed di prova: non serve Internet."""
import datetime
import http.server
import json
import os
import shutil
import sqlite3
import sys
import tempfile
import threading
import time
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

TMP = tempfile.mkdtemp(prefix="killanews_test_")
os.environ["KILLANEWS_DATA_DIR"] = TMP

from killanews import catalog as catalog_module
from killanews import article_reader, config, database, feed_manager  # noqa: E402
from killanews.core import Core  # noqa: E402
from killanews.keyboard_manager import KeyboardManager, ShortcutError, normalize  # noqa: E402
from killanews.news_manager import parse_italian_date  # noqa: E402
from killanews.speech_manager import FakeBackend, SpeechManager, STATE_PAUSED, STATE_SPEAKING, STATE_STOPPED  # noqa: E402


def rfc822(dt):
    return dt.strftime("%a, %d %b %Y %H:%M:%S +0000")


NOW = datetime.datetime.now(datetime.timezone.utc)

RSS = f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel>
<title>Giornale di Prova</title><link>http://localhost/</link><description>prova</description>
<item><title>Verona, nuovo parcheggio in centro</title><link>http://localhost/a1?utm_source=rss</link>
<guid>a1</guid><pubDate>{rfc822(NOW - datetime.timedelta(minutes=30))}</pubDate>
<description>&lt;p&gt;Il consiglio comunale di Verona ha approvato il progetto.&lt;/p&gt;</description></item>
<item><title>La Juventus vince in Champions League</title><link>http://localhost/a2</link>
<guid>a2</guid><pubDate>{rfc822(NOW - datetime.timedelta(hours=2))}</pubDate>
<description>Partita decisa nel secondo tempo.</description></item>
<item><title>Articolo con testo completo nel feed</title><link>http://localhost/a3</link>
<guid>a3</guid><pubDate>{rfc822(NOW - datetime.timedelta(hours=5))}</pubDate>
<description>Breve sommario.</description>
<content:encoded><![CDATA[{"<p>" + "Paragrafo di prova completo. " * 30 + "</p>" + "<p>" + "Secondo paragrafo. " * 40 + "</p>"}]]></content:encoded></item>
<item><title>Notizia vecchia</title><link>http://localhost/old</link><guid>old</guid>
<pubDate>{rfc822(NOW - datetime.timedelta(days=90))}</pubDate><description>vecchia</description></item>
</channel></rss>"""

RSS_DUP = RSS.replace("<guid>a1</guid>", "<guid>a1-bis</guid>").replace("?utm_source=rss", "?utm_medium=x")

ATOM = f"""<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom"><title>Atom di prova</title>
<entry><title>Borsa di Milano in rialzo</title><link href="http://localhost/b1"/><id>b1</id>
<updated>{NOW.strftime('%Y-%m-%dT%H:%M:%SZ')}</updated><summary>Piazza Affari chiude positiva.</summary>
<author><name>Mario Rossi</name></author></entry></feed>"""

LONG_BODY = " ".join(["Questo è il testo integrale dell'articolo pubblicato sulla pagina."] * 25)
ARTICLE_PAGE = f"""<html><head><title>Articolo</title>
<meta property="og:description" content="Sottotitolo dalla pagina">
<script type="application/ld+json">{json.dumps({"@context": "https://schema.org", "@type": "NewsArticle",
 "headline": "Verona", "articleBody": LONG_BODY, "author": {"@type": "Person", "name": "Giulia Bianchi"},
 "isAccessibleForFree": True})}</script></head><body><article><p>{LONG_BODY}</p></article></body></html>"""

PAYWALL_PAGE = """<html><head><script type="application/ld+json">{"@type":"NewsArticle","isAccessibleForFree":false,
"articleBody":"segreto"}</script></head><body><p>Abbonati per leggere.</p></body></html>"""

SITE_PAGE = """<html><head><link rel="alternate" type="application/rss+xml" title="Feed ufficiale" href="/rss.xml">
<link rel="alternate" type="application/rss+xml" title="Rotto" href="/rotto.xml"></head><body>Sito</body></html>"""


class Handler(http.server.BaseHTTPRequestHandler):
    routes = {}

    def log_message(self, *args):
        pass

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/rss.xml" and self.headers.get("If-None-Match") == '"v1"':
            self.send_response(304)
            self.end_headers()
            return
        if path not in self.routes:
            self.send_response(404)
            self.end_headers()
            return
        body, ctype = self.routes[path]
        data = body.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        if path == "/rss.xml":
            self.send_header("ETag", '"v1"')
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


class ServerMixin:
    @classmethod
    def start_server(cls):
        Handler.routes = {
            "/rss.xml": (RSS, "application/rss+xml"),
            "/dup.xml": (RSS_DUP, "application/rss+xml"),
            "/atom.xml": (ATOM, "application/atom+xml"),
            # i collegamenti dei feed puntano a "http://localhost": sostituiti con l'indirizzo reale qui sotto
            "/a1": (ARTICLE_PAGE, "text/html; charset=utf-8"),
            "/paywall": (PAYWALL_PAGE, "text/html; charset=utf-8"),
            "/sito": (SITE_PAGE, "text/html; charset=utf-8"),
            "/nonfeed.xml": ("<html>non sono un feed</html>", "text/html"),
        }
        cls.httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        cls.port = cls.httpd.server_address[1]
        cls.base = f"http://127.0.0.1:{cls.port}"
        for key, (body, ctype) in list(Handler.routes.items()):
            Handler.routes[key] = (body.replace("http://localhost", cls.base), ctype)
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def stop_server(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()


def new_core(name):
    path = os.path.join(TMP, name + ".db")
    for suffix in ("", "-wal", "-shm"):
        if os.path.exists(path + suffix):
            os.remove(path + suffix)
    return Core(db_path=path, speech_backend=FakeBackend())


def add_local_source(core, base, feeds, name="Giornale di Prova", region="Veneto", city="Verona"):
    for s in core.catalog.sources():
        core.catalog.set_source_enabled(s["id"], False)
    return core.catalog.save_source(
        {"name": name, "country": "Italia", "region": region, "province": "Verona", "city": city,
         "group_name": "Locali", "site_url": base + "/sito", "fulltext_allowed": True},
        feeds=[{"url": base + path, "category_id": cat, "is_main": True} for path, cat in feeds])


METEO = {"current": {"temperature_2m": 0.6, "apparent_temperature": -3.4, "weather_code": 45, "wind_speed_10m": 5.0},
         "daily": {"time": ["2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"], "weather_code": [45, 61, 3, 0],
                   "temperature_2m_max": [6.2, 7.8, 9.0, 8.1], "temperature_2m_min": [-1.2, 0.2, 1.4, 2.0],
                   "precipitation_probability_max": [0, 80, 10, None]}}


class TestRadio(unittest.TestCase):
    def setUp(self):
        self.core = new_core("radio_" + self._testMethodName)
        self.core.db.execute("DELETE FROM articles")
        self.n = 0

    def source(self, name, region="", group="Nazionali"):
        return self.core.catalog.save_source({"name": name, "country": "Italia", "region": region, "group_name": group,
                                              "site_url": "http://x.it"}, feeds=[])

    def article(self, source_id, title, category="italia", main=1, hours=1, description=""):
        self.n += 1
        when = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=hours)).replace(
            microsecond=0).isoformat()
        cols = {r["name"] for r in self.core.db.query("PRAGMA table_info(articles)")}
        data = {"source_id": source_id, "uid": f"u{self.n}", "title": title, "description": description, "link": "",
                "published": when, "fetched": when, "category_id": category, "is_main": main}
        data = {k: v for k, v in data.items() if k in cols}
        self.core.db.execute(f"INSERT INTO articles ({','.join(data)}) VALUES ({','.join('?' * len(data))})",
                             list(data.values()))
        aid = self.core.db.query_one("SELECT MAX(id) FROM articles")[0]
        self.core.db.execute("INSERT OR IGNORE INTO article_categories (article_id, category_id) VALUES (?, ?)",
                             (aid, category))
        self.core.db.fts_index(aid)
        self.core.db.commit()
        return aid

    def news(self, items):
        return [i for i in items if i.kind == "notizia"]

    def test_same_story_once_and_important_first(self):
        a, b, c = self.source("Alfa"), self.source("Beta"), self.source("Gamma")
        self.article(a, "Il gatto del sindaco ritrovato sul campanile", hours=1)
        first = self.article(a, "Terremoto in Calabria, paura nella notte a Cosenza", hours=3)
        self.article(b, "Paura a Cosenza per il terremoto in Calabria", hours=4)
        self.article(c, "Calabria, forte terremoto avvertito a Cosenza", hours=5)
        self.core.settings.set("radio_sections", ["home", "italia"])
        news = self.news(self.core.radio.build())
        self.assertEqual(len(news), 2, [n.title for n in news])
        self.assertIn("Cosenza", news[0].title)
        self.assertIn("ne parlano anche", news[0].text)
        self.assertNotEqual(news[0].second, news[1].second)
        self.core.radio.mark_heard([n.article_id for n in news])
        only = self.core.radio.build(only_new=True)
        self.assertEqual(self.news(only), [])
        self.assertIn("ultimo ascolto", only[-1].text)
        self.assertTrue(first)

    def test_killa_records_news_open_the_radio(self):
        kr = self.core.db.query_one("SELECT id FROM sources WHERE key = 'killarecords'")["id"]
        a = self.source("Alfa")
        self.article(a, "Il gatto del sindaco ritrovato sul campanile")
        ours = self.article(kr, "Nuova puntata di Killa Talk mercoledì sera", "generale", main=0, hours=30)
        hidden = self.article(kr, "Una notizia da non leggere alla radio", "generale", main=0, hours=2)
        self.core.db.execute("UPDATE articles SET link = 'https://x.it/articolo?id=1&radio=no' WHERE id = ?", (hidden,))
        self.article(kr, "Una notizia di quattro giorni fa, ormai vecchia", "generale", main=0, hours=96)
        self.core.settings.set("radio_sections", ["home"])
        items = self.core.radio.build(weather="Il meteo.")
        self.assertEqual([i.kind for i in items], ["apertura", "sezione", "notizia", "meteo", "sezione", "notizia", "chiusura"])
        self.assertIn("redazione di Killa Records", items[1].text)
        self.assertEqual(items[2].article_id, ours)
        self.assertIn("2 notizie", items[-1].text)
        self.core.radio.mark_heard([ours])
        self.assertNotIn("sezione", [i.kind for i in self.core.radio.build(only_new=True)[1:2] if "redazione" in i.text])
        self.core.db.execute("UPDATE sources SET enabled = 0 WHERE id = ?", (kr,))
        self.assertEqual(self.core.radio.redazione(), [])

    def test_sections_topics_and_zone(self):
        ve, pu = self.source("Arena", "Veneto", "Locali"), self.source("Bari Oggi", "Puglia", "Locali")
        top = self.source("Dinamo Sassari", group=catalog_module.TOPICS_GROUP)
        self.article(ve, "Verona riapre il ponte pedonale sull'Adige", "italia/cronaca_locale", main=0)
        self.article(pu, "Bari, inaugurata la nuova piazza del porto", "italia/cronaca_locale", main=0)
        self.article(top, "Dinamo Sassari batte Trento in trasferta - La Nuova Sardegna", "generale", main=0)
        self.core.settings.update({"radio_sections": ["topics", "locale"],
                                   "radio_city": {"name": "Verona", "region": "Veneto", "lat": 1, "lon": 1}})
        items = self.core.radio.build(now=datetime.datetime(2026, 12, 17, 8, 5), weather="Il meteo.")
        self.assertTrue(items[0].text.startswith("Buongiorno, sono le 8 e 5 di giovedì 17 dicembre."), items[0].text)
        self.assertEqual(items[1].title, "Meteo")
        texts = [n.text for n in self.news(items)]
        self.assertEqual(len(texts), 2, texts)
        self.assertEqual(texts[0], "Dinamo Sassari: Dinamo Sassari batte Trento in trasferta. Lo scrive La Nuova Sardegna.")
        self.assertIn("ponte pedonale", texts[1])

    def test_summary(self):
        a = self.source("Alfa")
        self.article(a, "Approvata la manovra di bilancio al Senato", description="<p>Via libera definitivo con 102 "
                     "voti favorevoli. Previsti fondi per sanit&agrave;, scuola e trasporti. Leggi tutto qui</p>")
        self.core.settings.set("radio_sections", ["home"])
        text = self.news(self.core.radio.build())[0].text
        self.assertIn("Via libera definitivo", text)
        self.assertIn("sanità", text)
        self.assertNotIn("Leggi tutto", text)
        self.core.settings.set("radio_summaries", False)
        self.assertNotIn("Via libera", self.news(self.core.radio.build())[0].text)

    def test_words_and_truncated(self):
        from killanews import radio
        a = radio.words("Israele colpisce base Onu in Siria, 3 morti, \"un errore\"")
        b = radio.words("Attacco israeliano contro postazione ONU in Siria: morti 4 Caschi blu")
        self.assertTrue(radio.same_story(a, b))
        self.assertFalse(radio.same_story(a, radio.words("Maltempo in Liguria, scuole chiuse a Genova")))
        s = self.source("Alfa")
        self.article(s, "Zelensky parla al vertice: \"Serve aiuto\"", description="(Adnkronos) - Il leader ha chiesto nuove "
                     "armi e fondi ai paesi europei riuniti. Il presidente ucraino ...")
        self.core.settings.set("radio_sections", ["home"])
        text = self.news(self.core.radio.build())[0].text
        self.assertEqual(text, "Zelensky parla al vertice: \"Serve aiuto\". Lo scrive Alfa. Il leader ha chiesto nuove "
                               "armi e fondi ai paesi europei riuniti.")

    def test_empty(self):
        items = self.core.radio.build()
        self.assertEqual([i.kind for i in items], ["apertura", "chiusura"])

    def test_alerts(self):
        a = self.source("Alfa")
        self.article(a, "Un romano vince alla lotteria", main=0)
        hit = self.article(a, "Sciopero dei treni a Roma, caos a Termini", main=0)
        al = self.core.alerts
        al.add("roma")
        self.assertRaises(ValueError, al.add, "Romà")
        self.assertRaises(ValueError, al.add, " ! ")
        self.assertEqual([x.id for x in al.articles("2000")], [hit])
        self.assertEqual([(k, x.id) for k, x in al.new_since("2000", "2000")], [("roma", hit)])
        self.assertEqual(al.count("roma", "2000"), 1)
        self.assertIn("c'è già una notizia su «roma»", al.summary("roma"))
        self.assertIn("Controlla di averlo scritto giusto", al.summary("torine"))
        al.remove("roma")
        self.assertEqual(al.articles("2000"), [])

    def test_weather_text(self):
        from killanews import meteo
        text = meteo.describe({"name": "Verona"}, METEO, 3)
        self.assertEqual(text, "Il meteo di Verona. Adesso 1 grado, nebbia, se ne percepiscono meno 3 gradi. "
                               "Oggi: nebbia, minima meno 1 grado, massima 6 gradi. Domani: pioggia leggera, minima zero "
                               "gradi, massima 8 gradi, probabilità di pioggia 80 per cento. Sabato: cielo "
                               "coperto, minima 1 grado, massima 9 gradi.")

    def test_trains(self):
        from killanews import treni
        now = time.mktime((2026, 12, 17, 22, 0, 0, 0, 0, -1))

        def feed(items):
            body = "".join(f"<item><title>{t}</title><link>https://www.rfi.it/x/{i}.html</link><pubDate>{d} 2026 08:00:00 "
                           f"+0100</pubDate><rfi:region>{reg}</rfi:region></item>" for i, (t, d, reg) in enumerate(items))
            return f"<rss xmlns:rfi='/x' version='2.0'><channel><title>RFI</title>{body}</channel></rss>".encode()
        up = treni.parse(feed([
            ("Linea Taranto - Brindisi dalle ore 13:30 circolazione ferroviaria permane sospesa per il furto dei cavi", "Thu, 17 Dec", "Puglia"),
            ("Linea Verona – Milano: dalle ore 19:00 circolazione ferroviaria tornata regolare in prossimità di Sommacampagna", "Wed, 16 Dec", "Lombardia, Veneto"),
            ("Linea La Spezia - Pisa: circolazione  in graduale ripresa dopo un guasto", "Thu, 17 Dec", "Toscana"),
            ("Linea Milano – Bologna AV: circolazione rallentata", "Thu, 17 Dec", "Emilia Romagna")]))
        no = treni.parse(feed([("SCIOPERO DEL PERSONALE DI ITALO", "Fri, 18 Dec", "Veneto, Lazio"),
                               ("LINEA VENEZIA S.L. - TRIESTE C.LE", "Wed, 23 Dec", "Veneto"),
                               ("LINEA VERONA-VENEZIA", "Mon, 14 Dec", "Veneto")]), planned=True)
        self.assertEqual([t.open for t in up], [True, False, True, True])
        self.assertEqual(up[0].title, "Linea Taranto - Brindisi: dalle 13 e 30 circolazione permane sospesa per il furto dei cavi")
        self.assertEqual(up[3].title, "Linea Milano - Bologna Alta Velocità: circolazione rallentata")
        self.assertEqual([n.title for n in treni.upcoming(no, now)],
                         ["Sciopero del Personale di Italo", "Linea Venezia Santa Lucia - Trieste Centrale"])
        self.assertTrue(treni.in_region(up[3], "Emilia-Romagna"))
        text = treni.spoken(up, no, "Veneto", now)
        self.assertTrue(text.startswith("I treni. In Veneto le Ferrovie non segnalano problemi in corso. Nel resto d'Italia. "
                                        "Linea Taranto, Brindisi: dalle 13 e 30"), text)
        self.assertTrue(text.endswith("Sciopero del Personale di Italo, da domani."), text)
        self.assertNotIn("Italo", treni.spoken(up, no, "Puglia", now))
        self.assertIn("In Puglia. Linea Taranto", treni.spoken(up, no, "Puglia", now))
        self.assertEqual(treni.spoken([], [], "", now), "I treni. Le Ferrovie non segnalano problemi in corso.")
        news, seen = treni.changes(up, ["hellas verona", "milano verona", "bologna milano", "sospesa"], {})
        self.assertEqual([(a, t.title[:21]) for a, t in news], [("bologna milano", "Linea Milano - Bologn")])
        self.assertEqual(treni.changes(up, ["bologna"], seen)[0], [])
        up[3].title, up[3].open = "Linea Milano - Bologna Alta Velocità: circolazione tornata regolare", False
        self.assertEqual(len(treni.changes(up, ["bologna"], seen)[0]), 1)
        self.assertRaises(treni.TreniError, treni.parse, b"<html>")
        items = self.core.radio.build(weather="Il meteo.", trains="I treni.")
        self.assertEqual([i.kind for i in items[:3]], ["apertura", "meteo", "treni"])

    def test_two_voices(self):
        class Two(FakeBackend):
            def __init__(self):
                super().__init__(0.01)
                self.log = []

            def speak(self, text):
                super().speak(text)
                self.log.append(("1", text))

            def speak_second(self, text):
                super().speak(text)
                self.log.append(("2", text))
        sp = SpeechManager(Two())
        sp.load(["a", "", "b", "c"], second=[False, True, True, False])
        sp.start()
        for _ in range(3):
            time.sleep(.17)
            sp.tick()
        self.assertEqual(sp.backend.log, [("1", "a"), ("2", "b"), ("1", "c")])


class TestSync(unittest.TestCase):
    """Due PC con lo stesso codice, uniti da un finto server che segue le regole di quello vero."""
    def setUp(self):
        from killanews import sync
        self.sync = sync
        self.server = {"a": {}, "s": {}}
        self.a, self.b = new_core("sync_a_" + self._testMethodName), new_core("sync_b_" + self._testMethodName)

    def merge(self, data):
        for kind in self.server:
            for k, v in data[kind].items():
                if k not in self.server[kind] or v["t"] >= self.server[kind][k]["t"]:
                    self.server[kind][k] = v
        return json.loads(json.dumps(self.server))

    def go(self, core):
        time.sleep(.003)
        return core.sync.apply(self.merge(core.sync.snapshot()))

    def article(self, core, link, title, source="ANSA"):
        sid = core.db.query_one("SELECT id FROM sources WHERE name = ?", (source,))[0]
        now = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat()
        cur = core.db.execute("INSERT INTO articles(uid, source_id, title, link, norm_link, published, fetched) "
                              "VALUES (?,?,?,?,?,?,?)", (link, sid, title, link, link, now, now))
        core.db.commit()
        return cur.lastrowid

    def links(self, core):
        return {r[0] for r in core.db.query("SELECT a.link FROM favorites f JOIN articles a ON a.id = f.article_id")}

    def test_both_ways(self):
        a, b = self.a, self.b
        a.alerts.add("Hellas Verona")
        b.alerts.add("Juventus")
        one = self.article(a, "https://www.ansa.it/1", "Prima notizia salvata sul primo computer")
        a.favorites.save(one)
        self.go(a), self.go(b), self.go(a)
        self.assertEqual(set(a.alerts.all()), {"Hellas Verona", "Juventus"})
        self.assertEqual(set(b.alerts.all()), {"Hellas Verona", "Juventus"})
        self.assertEqual(self.links(b), {"https://www.ansa.it/1"})
        self.assertEqual(self.go(a), 0)
        b.alerts.remove("Hellas Verona")
        b.favorites.remove(b.db.query_one("SELECT article_id FROM favorites")[0])
        self.go(b), self.go(a)
        self.assertEqual(a.alerts.all(), ["Juventus"])
        self.assertEqual(self.links(a), set())
        a.alerts.add("Hellas Verona")
        self.go(a), self.go(b)
        self.assertIn("Hellas Verona", b.alerts.all())

    def test_nothing_is_lost(self):
        a = self.a
        a.alerts.add("Roma")
        one = self.article(a, "https://www.ansa.it/2", "Una notizia che il server non conosce ancora")
        a.favorites.save(one)
        self.assertEqual(a.sync.apply({"a": {}, "s": {}}), 0)   # il server non la conosce: qui resta
        self.assertEqual((a.alerts.all(), self.links(a)), (["Roma"], {"https://www.ansa.it/2"}))
        # testata sconosciuta: non si può salvare qui, ma non va tolta dagli altri dispositivi
        self.server["s"]["https://x.it/9"] = {"t": 5, "v": {"t": "Titolo", "f": "Giornale Inesistente", "q": 1, "d": ""}}
        self.go(a), self.go(a)
        self.assertNotIn("x", self.server["s"]["https://x.it/9"])

    def test_code(self):
        self.assertEqual(self.sync.clean_code(" kn abcd-2345 efgh"), "KN-ABCD-2345-EFGH")
        self.assertEqual(self.sync.clean_code("abcd"), "")


class TestDatabaseCatalog(unittest.TestCase):
    def test_schema_and_catalog(self):
        core = new_core("schema")
        self.assertEqual(core.db.schema_version(), config.DB_SCHEMA_VERSION)
        for table in ("sources", "categories", "articles", "favorites", "history", "folders",
                      "settings", "downloads", "feeds"):
            self.assertTrue(core.db._has_table(table), table)
        with open(config.data_file("sources.json"), encoding="utf-8") as fh:
            catalog = json.load(fh)
        self.assertEqual(len(core.catalog.sources()), len(catalog["fonti"]))
        n_feeds = sum(len(s["feed"]) for s in catalog["fonti"])
        self.assertEqual(len(core.catalog.feeds()), n_feeds)
        for f in core.catalog.feeds():
            self.assertTrue(f["url"].startswith("http"))
            self.assertIn(f["verification"], ("feeder", "feedspot", "github-actions 22/11/2026", "github-actions 04/12/2026", "google-news", "killa-records"))
            self.assertIsNotNone(core.db.query_one("SELECT 1 FROM categories WHERE id = ?", (f["category_id"],)),
                                 f"categoria inesistente {f['category_id']}")
        tree = core.catalog.categories_tree()
        self.assertEqual([t["name"] for t, _ in tree][:2], ["Italia", "Notizie dal mondo"])
        self.assertIn("Veneto", core.catalog.local_tree())
        # nuova apertura: il catalogo non viene duplicato
        core.db.close()
        core2 = Core(db_path=core.db.path, speech_backend=FakeBackend())
        self.assertEqual(len(core2.catalog.sources()), len(catalog["fonti"]))
        core2.db.close()

    def test_add_remove_sources(self):
        core = new_core("sources")
        before = len(core.catalog.sources())
        sid = core.catalog.save_source({"name": "Testata Nuova", "region": "Sicilia", "province": "Palermo",
                                        "city": "Palermo", "site_url": "https://example.org"},
                                       feeds=[{"url": "https://example.org/rss", "category_id": "cronaca"}])
        self.assertEqual(len(core.catalog.sources()), before + 1)
        self.assertIn("Sicilia", core.catalog.local_tree())
        with self.assertRaises(Exception):
            core.catalog.save_source({"name": ""})
        with self.assertRaises(Exception):
            core.catalog.save_source({"name": "x"}, feeds=[{"url": "ftp://bad"}])
        core.catalog.delete_source(sid)
        self.assertEqual(len(core.catalog.sources()), before)
        ansa = core.db.query_one("SELECT id FROM sources WHERE key = 'ansa'")["id"]
        core.catalog.delete_source(ansa)   # fonte del catalogo: nascosta, non reinserita
        core.catalog.load_sources()
        self.assertEqual(len(core.catalog.sources()), before - 1)
        core.catalog.restore_catalog()
        self.assertEqual(len(core.catalog.sources()), before)

    def test_follow_topic(self):
        core = new_core("topic")
        before = len(core.catalog.sources())
        sid, created = core.catalog.follow_topic("Dinamo Sassari", "sport/basket")
        self.assertTrue(created)
        self.assertEqual(len(core.catalog.sources()), before + 1)
        feeds = core.catalog.feeds(sid)
        self.assertEqual(len(feeds), 1)
        self.assertIn("news.google.com/rss/search?q=%22Dinamo+Sassari%22", feeds[0]["url"])
        self.assertEqual(feeds[0]["category_id"], "sport/basket")
        self.assertEqual(core.catalog.source(sid)["group_name"], catalog_module.TOPICS_GROUP)
        self.assertEqual(core.catalog.follow_topic("dinamo sassari"), (sid, False))
        with self.assertRaises(Exception):
            core.catalog.follow_topic(" ")
        sarde = core.db.query_one("SELECT id FROM sources WHERE key = 'lanuovasardegna'")
        self.assertIsNotNone(sarde)
        self.assertIn("Sardegna", core.catalog.local_tree())

    def test_backup(self):
        core = new_core("backup")
        path = database.backup_database(core.db)
        self.assertTrue(os.path.exists(path))
        conn = sqlite3.connect(path)
        self.assertGreater(conn.execute("SELECT COUNT(*) FROM sources").fetchone()[0], 10)
        conn.close()
        self.assertIn(path, database.list_backups())

    def test_classify(self):
        core = new_core("classify")
        cats = core.catalog.classify("sport", "La Juventus vince in Champions League", "")
        self.assertIn("sport/champions", cats)
        self.assertIn("sport/serie_a", cats)
        self.assertNotIn("esteri/europa", cats)
        self.assertEqual(core.catalog.classify("generale", "Francia", ""), {"generale"})


class TestFeedsAndArticles(ServerMixin, unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.start_server()

    @classmethod
    def tearDownClass(cls):
        cls.stop_server()

    def test_fetch_store_dedup(self):
        core = new_core("fetch")
        sid = add_local_source(core, self.base, [("/rss.xml", "italia"), ("/dup.xml", "sport"),
                                                 ("/atom.xml", "economia")])
        feeds = core.catalog.feeds(sid)
        total = 0
        for f in feeds:
            result = feed_manager.fetch_feed(f)
            self.assertTrue(result.ok, result.error)
            total += feed_manager.store_result(core.db, core.catalog, result)
        # 4 dal primo feed + 1 Atom; il secondo feed contiene gli stessi articoli (link normalizzati)
        self.assertEqual(total, 5)
        self.assertEqual(core.db.query_one("SELECT COUNT(*) FROM articles")[0], 5)
        # secondo giro: nessun duplicato; il feed principale risponde 304
        again = 0
        for f in core.catalog.feeds(sid):
            r = feed_manager.fetch_feed(f)
            if f["url"].endswith("/rss.xml"):
                self.assertTrue(r.not_modified)
            again += feed_manager.store_result(core.db, core.catalog, r)
        self.assertEqual(again, 0)
        art = core.db.query_one("SELECT * FROM articles WHERE title LIKE 'Articolo con testo completo%'")
        self.assertEqual(art["content_status"], "completo")
        atom = core.db.query_one("SELECT * FROM articles WHERE title LIKE 'Borsa%'")
        self.assertEqual(atom["author"], "Mario Rossi")
        # categorie multiple: articolo sulla Juventus anche in sport/champions (feed sport)
        juve = core.db.query_one("SELECT id FROM articles WHERE title LIKE '%Juventus%'")["id"]
        cats = {r[0] for r in core.db.query("SELECT category_id FROM article_categories WHERE article_id = ?", (juve,))}
        self.assertTrue({"italia", "sport", "sport/champions"} <= cats, cats)
        # stato dei feed e pulizia degli articoli vecchi
        self.assertTrue(all(f["status"] == "ok" for f in core.catalog.feeds(sid)))
        removed = feed_manager.prune_old_articles(core.db, 30)
        self.assertEqual(removed, 1)

        # viste e ricerca
        news = core.news
        self.assertTrue(any("Verona" in a.title for a in news.list_view({"kind": "home_latest"})))
        self.assertEqual(len(news.list_view({"kind": "category", "category_id": "sport/champions"})), 1)
        self.assertEqual(len(news.list_view({"kind": "local", "region": "Veneto", "city": "Verona"})), 4)
        self.assertEqual(len(news.search(text="verona")), 1)
        self.assertEqual(len(news.search(text="consiglio comunale")), 1)
        self.assertEqual(len(news.search(text="Rossi")), 1)          # autore
        self.assertEqual(len(news.search(text="Giornale di Prova")), 4)  # testata
        self.assertEqual(len(news.search(text="juventus", category_id="economia")), 0)
        self.assertEqual(len(news.search(text="", period="oggi", source_id=sid)) >= 1, True)
        self.assertEqual(len(news.search(text="", country="Italia")), 4)
        today = datetime.date.today().isoformat()
        self.assertGreaterEqual(len(news.search(date_from=today, date_to=today)), 1)
        core.db.fts = False   # ricerca di ripiego senza FTS5
        self.assertEqual(len(news.search(text="Verona")), 1)
        core.db.fts = True

        # preferiti, cartelle, cronologia
        aid = core.db.query_one("SELECT id FROM articles WHERE title LIKE 'Verona%'")["id"]
        self.assertTrue(core.favorites.toggle(aid))
        folder = core.favorites.create_folder("Da approfondire")
        core.favorites.move_to_folder(aid, folder)
        core.favorites.set_to_read(aid, True)
        with self.assertRaises(Exception):
            core.favorites.create_folder("Da approfondire")
        self.assertEqual(len(news.list_view({"kind": "saved", "folder_id": folder})), 1)
        self.assertEqual(len(news.list_view({"kind": "saved", "to_read": True})), 1)
        core.history.record(aid)
        core.history.record(aid)
        h = news.list_view({"kind": "history"})
        self.assertEqual(len(h), 1)
        self.assertTrue(h[0].last_viewed)
        self.assertEqual(core.db.query_one("SELECT view_count FROM history")[0], 2)

        # testo integrale dalla pagina pubblica, quindi archivio offline
        article = news.get_article(aid)
        status = core.downloads.download(article)
        self.assertEqual(status, "completo")
        article = news.get_article(aid)
        self.assertTrue(article.offline)
        self.assertIn("testo integrale", article.content)
        self.assertEqual(article.author, "Giulia Bianchi")
        n, size = core.downloads.stats()
        self.assertEqual(n, 1)
        self.assertGreater(size, 0)
        exported = core.downloads.export_txt(article, os.path.join(TMP, "export"))
        self.assertTrue(os.path.exists(exported))

        # persistenza dopo la riapertura
        path = core.db.path
        core.db.close()
        core2 = Core(db_path=path, speech_backend=FakeBackend())
        a2 = core2.news.get_article(aid)
        self.assertTrue(a2.saved and a2.offline and a2.to_read)
        self.assertEqual(a2.folder_name, "Da approfondire")
        # la pulizia non cancella gli articoli salvati
        core2.db.execute("UPDATE articles SET published = '2000-01-01T00:00:00+00:00' WHERE id = ?", (aid,))
        core2.db.commit()
        feed_manager.prune_old_articles(core2.db, 30)
        self.assertIsNotNone(core2.news.get_article(aid))
        core2.favorites.delete_folder(folder)
        self.assertEqual(core2.news.get_article(aid).folder_name, "")
        core2.history.clear()
        self.assertEqual(core2.history.count(), 0)
        core2.db.close()

    def test_errors_and_discovery(self):
        core = new_core("errors")
        sid = add_local_source(core, self.base, [("/manca.xml", "italia"), ("/nonfeed.xml", "italia")])
        for f in core.catalog.feeds(sid):
            r = feed_manager.fetch_feed(f)
            self.assertFalse(r.ok)
            feed_manager.store_result(core.db, core.catalog, r)
        statuses = sorted(f["status"] for f in core.catalog.feeds(sid))
        self.assertTrue(all(s.startswith("errore") for s in statuses), statuses)
        # server inesistente: errore di rete
        dead = {"id": 0, "source_id": sid, "url": "http://127.0.0.1:9/rss", "etag": "", "modified": ""}
        r = feed_manager.fetch_feed(dead)
        self.assertTrue(r.network_error)
        # scoperta del feed dichiarato dal sito: solo quello valido
        found = feed_manager.discover_feeds(self.base + "/sito")
        self.assertEqual([u for u, _ in found], [self.base + "/rss.xml"])
        ok, msg, n = feed_manager.test_feed_url(self.base + "/atom.xml")
        self.assertTrue(ok)
        self.assertEqual(n, 1)

    def test_paywall_and_extraction(self):
        r = article_reader.fetch_full_text(self.base + "/paywall", "anteprima")
        self.assertEqual(r.status, "anteprima")
        self.assertIn("abbonati", r.reason)
        r = article_reader.fetch_full_text(self.base + "/a1", "breve")
        self.assertEqual(r.status, "completo")
        r = article_reader.fetch_full_text("http://127.0.0.1:9/x", "")
        self.assertEqual(r.status, "anteprima")

    def test_updater_background_and_offline(self):
        core = new_core("updater")
        add_local_source(core, self.base, [("/rss.xml", "italia"), ("/atom.xml", "economia")])
        done = threading.Event()
        results = []
        updater = core.create_updater(on_done=lambda s: (results.append(s), done.set()))
        updater.start(initial_delay=0.1)
        self.assertTrue(done.wait(20), "l'aggiornamento automatico non è partito")
        updater.stop()
        self.assertEqual(results[0].new_articles, 5)   # il vecchio viene salvato e poi rimosso dalla pulizia
        self.assertEqual(results[0].removed_old, 1)
        self.assertFalse(results[0].offline)
        # "Internet assente": tutti i feed irraggiungibili
        core2 = new_core("updater_off")
        add_local_source(core2, "http://127.0.0.1:9", [("/a.xml", "italia")])
        s = core2.create_updater().run_once(manual=True)
        self.assertTrue(s.offline)
        self.assertEqual(len(s.failed), 1)


    def test_automatic_feed_discovery(self):
        core = new_core("discovery")
        add_local_source(core, self.base, [("/atom.xml", "economia")])
        sid = core.catalog.save_source({"name": "La Stampa Prova", "region": "Piemonte", "province": "Cuneo",
                                        "city": "Cuneo", "site_url": self.base + "/sito"}, feeds=[])
        s = core.create_updater().run_once(manual=True)
        self.assertEqual(s.discovered, [("La Stampa Prova", self.base + "/rss.xml")])
        feeds = core.catalog.feeds(sid)
        self.assertEqual(len(feeds), 1)
        self.assertEqual(feeds[0]["category_id"], "italia/cronaca_locale")
        self.assertGreaterEqual(core.db.query_one("SELECT COUNT(*) FROM articles WHERE source_id = ?", (sid,))[0], 3)
        # una testata senza feed dichiarati viene riprovata solo dopo una settimana
        other = core.catalog.save_source({"name": "Senza feed", "site_url": self.base + "/a1"}, feeds=[])
        s2 = core.create_updater().run_once(manual=True)
        self.assertEqual(s2.discovered, [])
        self.assertIsNotNone(core.db.get_setting_raw(f"discovery:{other}"))
        s3 = core.create_updater().run_once(manual=True)
        self.assertEqual(s3.discovered, [])


class TestSpeech(unittest.TestCase):
    def wait(self, sm, cond, timeout=3):
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            sm.tick()
            if cond():
                return True
            time.sleep(0.02)
        return False

    def test_reading_pause_stop(self):
        backend = FakeBackend(ms_per_char=0.5)
        sm = SpeechManager(backend)
        states = []
        sm.on_state_change = lambda st, i, n: states.append((st, i))
        finished = threading.Event()
        sm.on_finished = finished.set
        sm.load(["Primo paragrafo breve.", "Secondo.", "Terzo e ultimo."])
        self.assertTrue(sm.start())
        self.assertEqual(sm.state, STATE_SPEAKING)
        self.assertTrue(self.wait(sm, finished.is_set), "la lettura non è arrivata alla fine")
        self.assertEqual(backend.spoken, ["Primo paragrafo breve.", "Secondo.", "Terzo e ultimo."])
        self.assertEqual(sm.state, STATE_STOPPED)

        # articolo lunghissimo: pausa, ripresa e arresto immediato
        long_par = "parola " * 20000
        sm.load([long_par, "fine"])
        sm.start()
        sm.pause()
        self.assertEqual(sm.state, STATE_PAUSED)
        time.sleep(0.2)
        sm.tick()
        self.assertEqual(sm.index, 0, "in pausa non deve avanzare")
        sm.resume()
        self.assertEqual(sm.state, STATE_SPEAKING)
        purged = backend.purged
        t0 = time.monotonic()
        sm.stop()
        self.assertLess(time.monotonic() - t0, 0.05)
        self.assertEqual(sm.state, STATE_STOPPED)
        self.assertGreater(backend.purged, purged)
        self.assertTrue(backend.is_done(), "la voce deve essere zittita subito")
        # arresto mentre è in pausa
        sm.start()
        sm.pause()
        sm.stop()
        self.assertEqual(sm.state, STATE_STOPPED)
        self.assertTrue(backend.is_done())
        # navigazione tra paragrafi
        sm.load(["a", "b", "c"])
        sm.start(1)
        sm.next_paragraph()
        self.assertEqual(sm.index, 2)
        self.assertFalse(sm.next_paragraph())
        sm.previous_paragraph()
        self.assertEqual(sm.index, 1)
        sm.restart()
        self.assertEqual(sm.index, 0)
        sm.stop()

    def test_italian_voice_default(self):
        sm = SpeechManager(FakeBackend())
        sm.apply_settings("", 3, 80)
        self.assertTrue(sm.voices()[0].is_italian)


class TestKeyboardAndText(unittest.TestCase):
    def test_shortcuts(self):
        self.assertEqual(normalize("ctrl+maiusc+f"), "Ctrl+Shift+F")
        self.assertEqual(normalize("Alt + freccia giù"), "Alt+Down")
        self.assertEqual(normalize("f5"), "F5")
        for bad in ("a", "Shift+A", "Ctrl+Insert", "Ctrl+", "", "Ctrl+A+B", "Ctrl+Pippo"):
            with self.assertRaises(ShortcutError, msg=bad):
                normalize(bad)
        core = new_core("keys")
        km = KeyboardManager(core.settings)
        self.assertEqual(km.get("search"), "Ctrl+F")
        with self.assertRaises(ShortcutError):
            km.assign("search", "Ctrl+H")        # già usata da Cronologia
        with self.assertRaises(ShortcutError):
            km.assign("search", "Alt+F4")        # riservata a Windows
        with self.assertRaises(ShortcutError):
            km.assign("search", "Ctrl+Alt+N")    # riservata a NVDA
        km.assign("pause", "Ctrl+Shift+Z")
        self.assertEqual(km.get("pause"), "Ctrl+Shift+Z")
        # stessa combinazione ammessa in ambiti diversi? 'export' (lettore) contro 'sources' (principale)
        km.assign("export", "Ctrl+Shift+F")
        self.assertEqual(km.get("export"), "Ctrl+Shift+F")
        km.reset()
        self.assertEqual(km.get("pause"), "Ctrl+Shift+P")
        actions = dict(km.for_scope("main"))
        self.assertIn("home", actions)
        self.assertNotIn("pause", actions)
        # tutte le predefinite sono valide e senza conflitti
        for action, label, combo, scope in km.all():
            km.check(action, combo)

    def test_reader_text_and_dates(self):
        from killanews.models import Article
        art = Article(id=1, title="Titolo", source_name="ANSA", source_id=1, published=NOW.isoformat(),
                      category_name="Italia", description="Primo.\n\nSecondo.", link="https://x", content_status="anteprima")
        text, spoken, offsets = article_reader.build_reader_text(art)
        self.assertEqual(len(spoken), len(offsets))
        for (start, end), par in zip(offsets, spoken):
            self.assertEqual(text[start:end], par)
        self.assertTrue(any("estratto" in p for p in spoken))
        from killanews.download_manager import DownloadManager
        page = DownloadManager.article_as_html(art)
        self.assertIn("<b>Titolo</b>", page)
        self.assertIn("<p>Secondo.</p>", page)
        self.assertIn("estratto", page)
        art.title = "A <b> & C"
        self.assertIn("A &lt;b&gt; &amp; C", DownloadManager.article_as_html(art))
        self.assertEqual(parse_italian_date("20/11/2026"), "2026-11-20")
        with self.assertRaises(ValueError):
            parse_italian_date("31/02/2026")
        self.assertEqual(feed_manager.normalize_link("https://www.Sito.it/a/?utm_source=x#c"), "sito.it/a")
        self.assertEqual(feed_manager.html_to_text("<p>Uno &amp; due</p><p>Tre</p>"), "Uno & due\n\nTre")


def tearDownModule():
    shutil.rmtree(TMP, ignore_errors=True)


if __name__ == "__main__":
    unittest.main(verbosity=2)


class TestAggiornamentiProgramma(unittest.TestCase):
    def test_confronto_versioni(self):
        from killanews import app_updates
        self.assertTrue(app_updates.is_newer("v1.1.0", "1.0.0"))
        self.assertTrue(app_updates.is_newer("v1.0.10", "1.0.9"))
        self.assertFalse(app_updates.is_newer("v1.0.0", "1.0.0"))
        self.assertFalse(app_updates.is_newer("1.0", "1.0.0"))
        self.assertFalse(app_updates.is_newer("v0.9.9", "1.0.0"))
        self.assertEqual(app_updates.parse_version("v2.3.4"), (2, 3, 4))

    def test_repository_non_configurato(self):
        from killanews import app_updates, config
        if config.GITHUB_REPO.startswith("__"):
            self.assertFalse(app_updates.configured())


class TestGiornaliInternazionali(unittest.TestCase):
    def test_continenti_e_albero(self):
        from killanews import world
        self.assertEqual(world.continent_of("Giappone"), "Asia e Medio Oriente")
        self.assertEqual(world.continent_of("Ghana"), "Africa")
        self.assertEqual(world.continent_of("Marocco"), "Africa")
        self.assertEqual(world.continent_of("Italia"), "")
        core = new_core("internazionali")
        tree = core.catalog.international_tree()
        for cont in ("Europa", "Asia e Medio Oriente", "Africa", "America del Nord", "America Latina", "Oceania"):
            self.assertIn(cont, tree)
        for country in ("Giappone", "Cina", "Francia", "Marocco", "Ghana"):
            cont = world.continent_of(country)
            self.assertIn(country, tree[cont], country)
            self.assertTrue(tree[cont][country])
        # nessuna testata italiana o locale tra le internazionali
        for cs in tree.values():
            for lst in cs.values():
                for src in lst:
                    self.assertNotEqual(src["country"], "Italia")
                    self.assertEqual(src["region"], "")
        self.assertIn("Africa", core.news.continents())
        self.assertIn("Ghana", core.news.countries(international=True))
        self.assertNotIn("Italia", core.news.countries(international=True))
        core.db.close()

    def test_viste_e_ricerca_per_nazione(self):
        core = new_core("intviste")
        db = core.db
        jp = db.query_one("SELECT id FROM sources WHERE country = 'Giappone' LIMIT 1")["id"]
        it = db.query_one("SELECT id FROM sources WHERE country = 'Italia' AND region = '' LIMIT 1")["id"]
        now = database.now_iso()
        for i, (sid, title) in enumerate(((jp, "Tokyo news test"), (it, "Notizia italiana di prova"))):
            db.execute("INSERT INTO articles(source_id, uid, title, link, norm_link, published, fetched, category_id) "
                       "VALUES (?, ?, ?, ?, ?, ?, ?, 'esteri')", (sid, f"g{i}", title, f"http://x/{i}", f"x/{i}", now, now))
        db.commit()
        titles = lambda arts: {a.title for a in arts}
        self.assertEqual(titles(core.news.list_view({"kind": "international", "country": "Giappone"})),
                         {"Tokyo news test"})
        self.assertIn("Tokyo news test",
                      titles(core.news.list_view({"kind": "international", "continent": "Asia e Medio Oriente"})))
        self.assertNotIn("Notizia italiana di prova", titles(core.news.list_view({"kind": "international"})))
        self.assertEqual(titles(core.news.search(continent="Asia e Medio Oriente")), {"Tokyo news test"})
        self.assertEqual(titles(core.news.search(country="Giappone")), {"Tokyo news test"})
        self.assertEqual(titles(core.news.list_view({"kind": "international", "continent": "Oceania"})), set())
        # la prima pagina resta in italiano
        recent = titles(core.news.list_view({"kind": "home_recent"}))
        self.assertIn("Notizia italiana di prova", recent)
        self.assertNotIn("Tokyo news test", recent)
        core.db.close()


class TestTraduzione(unittest.TestCase):
    def test_blocchi_e_rilevamento(self):
        from killanews import translator
        long_text = "\n".join(["Paragraph number %d. " % i * 20 for i in range(40)])
        chunks = translator._chunks(long_text)
        self.assertTrue(all(len(c) <= translator._MAX_CHUNK for c in chunks))
        self.assertEqual("".join(c.replace("\n", "") for c in chunks).replace(" ", ""),
                         long_text.replace("\n", "").replace(" ", ""))
        self.assertTrue(translator.looks_italian("Il governo ha approvato la legge di bilancio per il prossimo anno, "
                                                 "con le misure per le famiglie e per le imprese della regione."))
        self.assertFalse(translator.looks_italian("The government approved the budget law for next year, "
                                                  "with measures for families and businesses."))
        self.assertEqual(translator.language_name("ja"), "giapponese")

    def test_traduzione_con_servizio_finto_e_cache(self):
        from killanews import translator
        from killanews.models import Article

        class FakeResp:
            def __init__(self, data):
                self.data = data

            def raise_for_status(self):
                pass

            def json(self):
                return self.data

        class FakeSession:
            headers = {}
            calls = 0

            def post(self, url, params=None, data=None, timeout=None):
                FakeSession.calls += 1
                q = data["q"]
                return FakeResp([["\n".join("IT:" + line for line in q.split("\n")), "en"]])

        core = new_core("traduzione")
        sid = core.db.query_one("SELECT id FROM sources LIMIT 1")["id"]
        now = database.now_iso()
        cur = core.db.execute("INSERT INTO articles(source_id, uid, title, link, norm_link, published, fetched, "
                              "category_id, content) VALUES (?, 't1', 'Hello', 'http://x/t', 'x/t', ?, ?, 'esteri', ?)",
                              (sid, now, now, "First line\nSecond line"))
        core.db.commit()
        art = core.news.get_article(cur.lastrowid)
        store = translator.TranslationStore(core.db)
        res = translator.translate_article(art, store, session=FakeSession())
        self.assertEqual(res["title"], "IT:Hello")
        self.assertIn("IT:Second line", res["body"])
        self.assertEqual(res["source_lang"], "en")
        calls = FakeSession.calls
        again = translator.translate_article(art, store, session=FakeSession())
        self.assertEqual(again["body"], res["body"])
        self.assertEqual(FakeSession.calls, calls)  # seconda volta dalla memoria, senza rete
        core.db.close()

    def test_google_occupato_si_usa_mymemory_con_la_lingua_della_testata(self):
        from killanews import translator
        translator._PAUSA.clear()

        class Resp:
            def __init__(self, code, data=None):
                self.status_code, self.data = code, data

            def raise_for_status(self):
                if self.status_code >= 400:
                    raise translator.requests.HTTPError(str(self.status_code))

            def json(self):
                return self.data

        class Sess:
            headers = {}
            coppie = []
            post_calls = 0

            def post(self, url, params=None, data=None, timeout=None):
                Sess.post_calls += 1
                return Resp(429)

            def get(self, url, params=None, timeout=None):
                Sess.coppie.append(params["langpair"])
                return Resp(200, {"responseStatus": 200, "responseData": {"translatedText": "IT:" + params["q"]}})

        testo = "Bonjour. " * 120 + "\nDeuxième paragraphe."
        out, lang = translator.translate_text(testo, "fr", session=Sess())
        self.assertEqual(lang, "fr")
        self.assertTrue(all(c == "fr|it" for c in Sess.coppie))
        self.assertTrue(len(Sess.coppie) >= 3)  # testo lungo diviso in pezzi brevi, niente tagliato
        self.assertIn("IT:Deuxième paragraphe.", out)
        self.assertEqual(out.count("Bonjour"), 120)
        # Google ha risposto 429: per qualche minuto non lo si riprova
        prima = Sess.post_calls
        translator.translate_text("Salut", "fr", session=Sess())
        self.assertEqual(Sess.post_calls, prima)
        # senza lingua nota si usa il rilevamento automatico
        Sess.coppie.clear()
        translator.translate_text("Hola amigos", "", session=Sess())
        self.assertEqual(Sess.coppie, ["autodetect|it"])
        translator._PAUSA.clear()

    def test_tutti_i_servizi_occupati(self):
        from killanews import translator
        translator._PAUSA.clear()

        class Resp:
            status_code = 429

            def raise_for_status(self):
                raise translator.requests.HTTPError("429")

        class Sess:
            headers = {}

            def post(self, *a, **k):
                return Resp()

            def get(self, *a, **k):
                return Resp()

        with self.assertRaises(translator.TranslationError) as ctx:
            translator.translate_text("Bonjour", "fr", session=Sess())
        self.assertIn("occupati", str(ctx.exception))
        translator._PAUSA.clear()


class TestMigrazione(unittest.TestCase):
    def test_database_della_versione_1(self):
        path = os.path.join(TMP, "vecchio.db")
        conn = sqlite3.connect(path)
        conn.executescript(database._SCHEMA_V1.replace(",\n    language TEXT NOT NULL DEFAULT ''", ""))
        conn.execute("INSERT INTO schema_version(version) VALUES (1)")
        conn.commit()
        conn.close()
        db = database.Database(path)
        self.assertEqual(db.schema_version(), config.DB_SCHEMA_VERSION)
        cols = [r[1] for r in db.query("PRAGMA table_info(sources)")]
        self.assertIn("language", cols)
        self.assertTrue(db._has_table("translations"))
        db.close()


class TestVoceNVDA(unittest.TestCase):
    class FakeNvda:
        def __init__(self, running=True):
            self.running = running
            self.texts = []
            self.cancelled = 0

        def nvdaController_testIfRunning(self):
            return 0 if self.running else 1

        def nvdaController_speakSsml(self, ssml, level, prio, asynchronous):
            self.texts.append(ssml.value)
            time.sleep(0.05)
            return 0

        def nvdaController_speakText(self, text):
            self.texts.append(text.value)
            return 0

        def nvdaController_cancelSpeech(self):
            self.cancelled += 1
            return 0

    def _wait(self, sm, state, limit=3.0):
        end = time.monotonic() + limit
        while time.monotonic() < end and sm.state != state:
            sm.tick()
            time.sleep(0.01)

    def test_lettura_con_nvda(self):
        from killanews.speech_manager import MultiBackend, NvdaBackend, NVDA_VOICE_ID
        fake = self.FakeNvda()
        backend = MultiBackend(FakeBackend(), NvdaBackend(fake))
        self.assertEqual(backend.voices()[0].id, NVDA_VOICE_ID)
        sm = SpeechManager(backend)
        sm.apply_settings(NVDA_VOICE_ID)
        sm.load(["Primo paragrafo & <prova>", "Secondo paragrafo"])
        sm.start()
        self._wait(sm, STATE_STOPPED)
        self.assertEqual(len(fake.texts), 2)
        self.assertIn("&amp; &lt;prova&gt;", fake.texts[0])
        self.assertEqual(backend.sapi.spoken, [])
        # pausa = la voce di NVDA si ferma; ripresa = rilegge il paragrafo
        sm.load(["Uno", "Due"])
        sm.start()
        sm.pause()
        self.assertEqual(sm.state, STATE_PAUSED)
        self.assertGreaterEqual(fake.cancelled, 1)
        sm.resume()
        self._wait(sm, STATE_STOPPED)
        sm.stop()

    def test_nvda_spento_o_vecchio(self):
        from killanews.speech_manager import MultiBackend, NvdaBackend, NVDA_VOICE_ID
        fake = self.FakeNvda(running=False)
        backend = MultiBackend(FakeBackend(), NvdaBackend(fake))
        sm = SpeechManager(backend)
        sm.apply_settings(NVDA_VOICE_ID)
        sm.load(["Testo letto dalla voce di Windows"])
        sm.start()
        self._wait(sm, STATE_STOPPED)
        self.assertEqual(backend.sapi.spoken, ["Testo letto dalla voce di Windows"])
        self.assertEqual(fake.texts, [])
        old = self.FakeNvda()
        old.nvdaController_speakSsml = lambda *a: 1717  # NVDA troppo vecchio: funzione sconosciuta al server
        nb = NvdaBackend(old)
        nb.MS_PER_CHAR = 1
        sm2 = SpeechManager(MultiBackend(FakeBackend(), nb))
        sm2.apply_settings(NVDA_VOICE_ID)
        sm2.load(["Versione vecchia di NVDA"])
        sm2.start()
        self._wait(sm2, STATE_STOPPED)
        self.assertEqual(old.texts, ["Versione vecchia di NVDA"])


class TestNovita(unittest.TestCase):
    def test_elenco_delle_novita(self):
        from killanews import changelog
        sections = changelog.load()
        self.assertEqual(sections[0][0], config.APP_VERSION)  # la versione in uso ha le sue novità
        for version, date, items in sections:
            self.assertTrue(items, version)
            for item in items:
                if version != "1.0.0":
                    self.assertTrue(item.split(":")[0] in changelog.KINDS, item)
        mid = changelog.between(sections, "1.2.0", "1.3.0")
        self.assertEqual([s[0] for s in mid], ["1.3.0", "1.2.1"])
        text = changelog.as_text(mid, "1.3.0", "1.2.0")
        self.assertIn("Versione nuova: 1.3.0", text)
        self.assertIn("Versione precedente: 1.2.0", text)

    def test_cartella_scrivibile(self):
        from killanews import app_updates
        self.assertTrue(app_updates.folder_is_writable(TMP))
        self.assertFalse(app_updates.folder_is_writable(os.path.join(TMP, "non-esiste")))


class TestCondivisioneEStatistiche(unittest.TestCase):
    def test_sezioni_delle_viste(self):
        from killanews.stats import section_of
        self.assertEqual(section_of({"kind": "home_main"}), "prima_pagina")
        self.assertEqual(section_of({"kind": "international", "country": "Ghana"}), "giornali_internazionali")
        self.assertEqual(section_of({"kind": "source", "key": "int-kc:5"}), "giornali_internazionali")
        self.assertEqual(section_of({"kind": "source", "key": "loc-c:5"}), "giornali_locali")
        self.assertEqual(section_of({"kind": "choices", "key": "local_cities"}), "giornali_locali")
        self.assertEqual(section_of({"kind": "category", "category_id": "sport/serie_a"}), "sport")
        self.assertEqual(section_of({"kind": "category", "category_id": "esteri/asia"}), "notizie_dal_mondo")
        self.assertEqual(section_of({"kind": "source", "key": "source:3"}), "tutti_i_giornali")
        self.assertEqual(section_of({"kind": "saved"}), "articoli_salvati")
        self.assertEqual(section_of(None), "")

    def test_invio_e_conteggi(self):
        from killanews.stats import Stats

        class Resp:
            def __init__(self, code):
                self.status_code = code

        class Session:
            def __init__(self, code=200):
                self.code, self.sent = code, []

            def post(self, url, json=None, timeout=None, headers=None):
                self.sent.append(json)
                return Resp(self.code)

        core = new_core("statistiche")
        st = Stats(core.settings)
        st.program_opened()
        st.count("sport")
        st.count("sport")
        st.count("inventata")
        sid = st.installation_id()
        self.assertRegex(sid, r"^[0-9a-f]{32}$")
        self.assertEqual(sid, st.installation_id())
        bad = Session(500)
        st.send("installata", session=bad, background=False)
        self.assertEqual(bad.sent[0]["sezioni"], {"sport": 2})
        self.assertEqual(bad.sent[0]["versione"], config.APP_VERSION)
        st.save()  # alla chiusura i conteggi non inviati restano salvati
        st2 = Stats(core.settings)
        ok = Session(200)
        st2.send("installata", session=ok, background=False)
        self.assertEqual(ok.sent[0]["sezioni"], {"sport": 2})
        self.assertEqual(ok.sent[0]["aperture"], 1)
        again = Session(200)
        st2.send("installata", session=again, background=False)
        self.assertEqual(again.sent, [])  # niente da inviare
        core.settings.set("send_usage_stats", False)
        st2.count("sport")
        st2.send("installata", session=again, background=False)
        self.assertEqual(again.sent, [])  # disattivate: non si invia nulla
        core.db.close()

    def test_testo_da_condividere(self):
        from killanews.models import Article
        from killanews.ui import share
        art = Article(id=1, title="Titolo di prova", source_name="ANSA", source_id=1, published="",
                      link="https://www.ansa.it/a.html")
        text = share.share_text(art)
        self.assertIn("Titolo di prova (ANSA)", text)
        self.assertIn("https://www.ansa.it/a.html", text)
        self.assertIn("killarecordsgames.com/killa-news", text)


class TestTicket(unittest.TestCase):
    """Ticket di assistenza (2.4.0)."""

    class FakeSettings:
        def __init__(self):
            self.data = {}

        def get(self, key, default=None):
            return self.data.get(key, default)

        def set(self, key, value, notify=True):
            self.data[key] = value

    class FakeResponse:
        def __init__(self, status, data=None):
            self.status_code = status
            self._data = data or {}

        def json(self):
            return self._data

    class FakeSession:
        def __init__(self, *responses, exc=None):
            self.responses, self.exc, self.sent = list(responses), exc, []

        def post(self, url, json=None, timeout=None, headers=None):
            self.sent.append(json)
            if self.exc:
                raise self.exc
            return self.responses.pop(0)

    def test_create_and_remember(self):
        from killanews import tickets
        s = self.FakeSettings()
        sess = self.FakeSession(self.FakeResponse(200, {"ok": True, "numero": 7, "segreto": "a" * 32}))
        number, secret = tickets.create("Abdu", "Treni", "  non va  ", session=sess)
        self.assertEqual((number, secret), (7, "a" * 32))
        sent = sess.sent[0]
        self.assertEqual(sent["azione"], "crea")
        self.assertEqual(sent["testo"], "non va")
        self.assertNotIn("email", sent)
        tickets.remember(s, number, secret, "Abdu")
        self.assertEqual(tickets.saved(s), [{"n": 7, "s": "a" * 32, "seen": 0}])
        self.assertEqual(s.get("ticket_name"), "Abdu")

    def test_unseen_replies_and_labels(self):
        from killanews import tickets
        s = self.FakeSettings()
        tickets.remember(s, 7, "a" * 32)
        t = {"numero": 7, "dove": "Treni", "stato": "risposto", "nome": "Abdu", "aggiornato_il": "",
             "messaggi": [{"autore": "utente", "testo": "non va", "creato_il": ""},
                          {"autore": "assistenza", "testo": "risolto", "creato_il": ""}]}
        self.assertEqual(len(tickets.unseen(s, [t])), 1)
        tickets.mark_seen(s, t)
        self.assertEqual(tickets.unseen(s, [t]), [])
        conv = tickets.conversation(t)
        self.assertIn("Tu,", conv)
        self.assertIn(tickets.SUPPORT_NAME, conv)
        self.assertIn("Abdu,", tickets.conversation(t, admin=True))
        self.assertIn("l'assistenza ha risposto", tickets.list_label(t))

    def test_reply_needs_own_ticket_and_errors(self):
        from killanews import tickets
        s = self.FakeSettings()
        with self.assertRaises(tickets.TicketError):
            tickets.reply(s, 99, "ciao", session=self.FakeSession())
        with self.assertRaises(tickets.TicketError):
            tickets.create("A", "Altro", "testo", session=self.FakeSession(exc=OSError("rete")))
        with self.assertRaisesRegex(tickets.TicketError, "codice"):
            tickets.admin_verify("x" * 20, session=self.FakeSession(self.FakeResponse(403)))

    def test_admin_code_and_news(self):
        from killanews import tickets
        s = self.FakeSettings()
        self.assertFalse(tickets.is_admin(s))
        tickets.admin_save(s, "codice-segreto-di-prova")
        self.assertTrue(tickets.is_admin(s))
        self.assertNotIn("codice-segreto-di-prova", str(s.data))
        t = {"numero": 3, "stato": "nuovo", "aggiornato_il": "2026-12-23T10:00:00Z"}
        self.assertEqual(len(tickets.admin_news(s, [t])), 1)
        self.assertEqual(tickets.admin_news(s, [t]), [])
        tickets.admin_logout(s)
        self.assertFalse(tickets.is_admin(s))
