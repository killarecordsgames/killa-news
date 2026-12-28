"""«La tua radio»: il notiziario personale di KILLA NEWS.

Dalle notizie già scaricate prepara una scaletta con le sezioni scelte dall'utente: saluto,
meteo, notizie e chiusura. La stessa notizia pubblicata da più giornali viene letta una volta
sola, dicendo chi altro ne parla; più giornali ne parlano, prima viene letta. Il modulo non
dipende dall'interfaccia grafica."""
import datetime
import html
import re
import unicodedata
from collections import Counter, defaultdict
from dataclasses import dataclass

from .catalog import TOPICS_GROUP
from .models import GIORNI, MESI
from .news_manager import _cat_clause, _since

# (chiave, nome nelle impostazioni, come viene annunciata)
SECTIONS = [
    ("home", "Prima pagina", "Prima pagina."),
    ("topics", "Argomenti che segui", "Gli argomenti che segui."),
    ("locale", "La tua zona (giornali locali della regione della tua città)", "Dalla tua zona."),
    ("italia", "Italia", "Dall'Italia."),
    ("cronaca", "Cronaca", "Cronaca."),
    ("esteri", "Dal mondo", "Dal mondo."),
    ("economia", "Economia e finanza", "Economia."),
    ("sport", "Sport", "Sport."),
    ("tecnologia", "Tecnologia", "Tecnologia."),
    ("cultura", "Cultura e spettacolo", "Cultura e spettacolo."),
    ("salute", "Salute e benessere", "Salute."),
]
HEARD_MAX = 500
# Le notizie di Killa Records aprono la radio: non sono una sezione da scegliere
REDAZIONE = "killarecords"
REDAZIONE_ANNUNCIO = "Ecco le novità dalla redazione di Killa Records."
_IT = "(s.language = '' OR s.language = 'it')"

_STOP = set("""della delle dello degli dalla dalle dallo dagli nella nelle nello negli sulla sulle sullo sugli alla alle
allo agli come dopo prima anche ancora oggi ieri domani sono stato stata stati state essere hanno aveva anni anno mila
milioni miliardi euro contro senza verso tutto tutti tutte questo questa questi queste quando dove cosa perché chi
con per tra fra del dei una uno nuovo nuova nuovi nuove ecco video foto diretta""".split())


_SHORT = set("""per con del dei una uno tra fra sul sui nel nei dal dai gli non che chi più poi ora ieri via due tre sei
the and can""".split())


@dataclass
class Item:
    kind: str            # apertura | meteo | treni | sezione | notizia | chiusura
    text: str            # quello che dice la voce
    title: str = ""      # come compare nella scaletta ('' = non compare)
    second: bool = False  # seconda voce
    article_id: int = 0


def words(title):
    """Le parole importanti di un titolo, ridotte alla radice (israele e israeliano contano come una)."""
    found = {w[:5] for w in re.findall(r"[^\W_]{4,}", title.lower()) if w not in _STOP}
    return found | {w.lower() for w in re.findall(r"\b[A-Z][A-Z]{1,2}\b|\b[A-Z][a-z]{2}\b", title) if w.lower() not in _SHORT}


def same_story(a, b):
    """Due titoli parlano della stessa notizia se condividono almeno metà delle parole importanti."""
    common = len(a & b)
    return common >= 3 and common * 2 >= min(len(a), len(b))


def clean(text):
    text = html.unescape(re.sub(r"<[^>]+>", " ", text or ""))
    text = "".join(c for c in text if unicodedata.category(c) not in ("So", "Cs", "Cf", "Cc") or c in "\n\t")
    text = re.sub(r"https?://\S+", " ", text)
    return re.sub(r"\s+", " ", text).strip(" -–|")


def clean_title(title, source=""):
    title = clean(title)
    if source:
        title = re.sub(r"\s+[-–|]\s+" + re.escape(source) + r"\s*$", "", title, flags=re.I)
    return title


def _dot(text):
    return text if re.search(r"[.?!…][»”\"']?$", text) else text + "."


def summary(article, title, max_len=320):
    """Le prime frasi del sommario ('' se non aggiungono niente al titolo)."""
    text = clean(article.description or article.subtitle)
    text = re.sub(r"^(\([^()]{2,30}\)|[A-ZÀ-Ù][\w' ]{1,30} \((ANSA|AGI|Adnkronos|askanews)[^()]*\))\s*[-–—]?\s*", "", text)
    text = re.sub(r"^(AGI|ANSA|Adnkronos)\s*[-–—]\s*", "", text)
    truncated = bool(re.search(r"(…|\.\.\.)\]?\)?\s*$", text))
    text = re.sub(r"\s*(\[?(…|\.\.\.)\]?|Continua a leggere.*|Leggi tutto.*|L'articolo .{0,200} proviene da .*)$", "", text,
                  flags=re.I)
    if len(text) < 40 or "news.google." in (article.link or ""):
        return ""
    w, t = words(text), words(title)
    if not (w - t) or len(w - t) < 4:
        return ""
    out = ""
    phrases = re.split(r"(?<=[.!?])\s+(?=[A-ZÈÀ«\"“])|(?<=[.!?][\"”»])\s+(?=[A-ZÈÀ«\"“])", text)
    if truncated and len(phrases) > 1:
        phrases.pop()                      # l'ultima frase è tagliata a metà dal giornale
    for phrase in phrases:
        if out and len(out) + len(phrase) > max_len:
            break
        out = (out + " " + phrase).strip()
        if len(out) >= max_len:
            break
    if len(out) > max_len + 120:
        cut = out[:max_len].rsplit(" ", 1)[0].rstrip(" ,;:")
        out = cut + "…"
    return _dot(out)


def _source_and_title(article, topic):
    """Per gli argomenti seguiti il titolo di Google News finisce con il nome del giornale."""
    title = clean(article.title)
    if topic:
        m = re.match(r"(.{15,}?)\s+[-–|]\s+([^-–|]{2,50})$", title)
        if m:
            return m.group(2).strip(), m.group(1).strip()
        return "", title
    return article.source_name, clean_title(title, article.source_name)


def spoken_source(name):
    """«AGI - Agenzia Italia» si legge «AGI», «Euronews (in italiano)» si legge «Euronews»."""
    return re.sub(r"\s*\([^()]*\)", "", name).split(" - ")[0].strip() or name


def _join(names):
    return names[0] if len(names) == 1 else ", ".join(names[:-1]) + " e " + names[-1]


def _ora(now):
    h = {0: "mezzanotte", 1: "l'una", 12: "mezzogiorno"}.get(now.hour)
    verb = "è" if h else "sono le"
    text = f"{verb} {h or now.hour}"
    if now.minute:
        text += f" e {'un minuto' if now.minute == 1 else now.minute}"
    return text


def greeting(now):
    hello = "Buongiorno" if 5 <= now.hour < 13 else "Buon pomeriggio" if now.hour < 18 and now.hour >= 13 \
        else "Buonasera" if now.hour >= 18 else "Buonanotte"
    return (f"{hello}, {_ora(now)} di {GIORNI[now.weekday()]} {now.day} {MESI[now.month - 1]}. "
            "Questa è la tua radio, su KILLA NEWS.")


class Radio:
    def __init__(self, news, settings):
        self.news = news
        self.settings = settings

    # ------------------------------------------------------------ scelta delle notizie
    def _candidates(self, section):
        national = "s.region = ''"       # i giornali locali ripubblicano le agenzie: restano nella sezione della zona
        recent, two_days = _since(hours=24), _since(hours=48)
        run = self.news._run
        if section == "home":
            return run(["a.is_main = 1", "a.published >= ?", _IT, national], [recent], limit=300)
        if section == "topics":
            return run(["s.group_name = ?", "a.published >= ?"], [TOPICS_GROUP, two_days], limit=200)
        if section == "locale":
            region = (self.settings.get("radio_city") or {}).get("region", "")
            if not region:
                return []
            # «Trentino-Alto Adige», «Valle d'Aosta»: i nomi del meteo e del catalogo possono variare di poco
            start = re.split(r"[-/ ]", region)[0]
            return run(["s.region LIKE ?", "a.published >= ?"], [start + "%", recent], limit=200)
        clause, params = _cat_clause(section)
        return run([clause, "a.published >= ?", _IT, national], params + [recent], limit=200)

    def redazione(self, limit=2):
        """Le ultime notizie di Killa Records da leggere in apertura (due giorni, solo se scelte per la radio)."""
        return self.news._run(["s.key = ?", "s.enabled = 1", "a.published >= ?", "a.link NOT LIKE '%radio=no%'"],
                              [REDAZIONE, _since(hours=48)], limit=limit)

    def build(self, now=None, weather="", only_new=False, trains=""):
        """Prepara la scaletta: lista di Item."""
        now = now or datetime.datetime.now()
        s = self.settings
        chosen = s.get("radio_sections") or []
        per_section = max(1, min(int(s.get("radio_per_section", 4) or 4), 10))
        details = bool(s.get("radio_summaries", True))

        pool = {}
        for a in self.news._run(["a.published >= ?", _IT, "s.region = ''", "s.group_name <> ?",
                                 "a.link NOT LIKE '%news.google.%'"], [_since(hours=48), TOPICS_GROUP], limit=4000):
            pool[a.id] = (spoken_source(a.source_name), words(a.title))
        index = defaultdict(list)
        for aid, (_, w) in pool.items():
            for word in w:
                index[word].append(aid)

        def others(article, w):
            """Altri giornali che danno la stessa notizia."""
            count = Counter(i for word in w for i in index.get(word, ()))
            return list(dict.fromkeys(pool[i][0] for i, n in count.most_common()
                                      if n >= 3 and pool[i][0].split()[0] != article.source_name.split()[0] and same_story(w, pool[i][1])))

        heard_ids = set(s.get("radio_heard") or []) if only_new else set()
        used = []
        if heard_ids:
            marks = ",".join("?" * len(heard_ids))
            used = [words(r["title"]) for r in self.news.db.query(
                f"SELECT title FROM articles WHERE id IN ({marks})", list(heard_ids))]

        news_items, voice = [], True
        for a in self.redazione():
            if a.id in heard_ids:
                continue
            if not news_items:
                news_items.append(Item("sezione", REDAZIONE_ANNUNCIO, second=False))
            title = clean(a.title)
            used.append(words(title))
            extra = summary(a, title) if details else ""
            news_items.append(Item("notizia", (_dot(title) + " " + extra).strip(), title=title, second=voice, article_id=a.id))
            voice = not voice
        ours, news_items, voice = news_items, [], True
        for key, _, spoken in SECTIONS:
            if key not in chosen:
                continue
            ranked = []
            for a in self._candidates(key):
                source, title = _source_and_title(a, key == "topics" or "news.google." in (a.link or ""))
                w = words(title)
                if a.id in heard_ids or len(title) < 15 or title.lower().startswith(("video", "foto", "podcast")):
                    continue
                ranked.append((a, source, title, w, others(a, w) if key != "topics" else []))
            if key != "topics":
                ranked.sort(key=lambda r: -len(r[4]))  # stabile: a parità restano le più recenti per prime
            picked, per_topic = [], Counter()
            topics = {r[0].source_id for r in ranked}
            share = max(1, per_section // len(topics)) if key == "topics" and topics else per_section
            for r in ranked:
                a, source, title, w, also = r
                if any(same_story(w, u) or w == u for u in used if w):
                    continue
                if key == "topics":
                    if per_topic[a.source_id] >= share:
                        continue
                    per_topic[a.source_id] += 1
                elif len(picked) >= per_section:
                    break
                used.append(w)
                picked.append(r)
            if not picked:
                continue
            news_items.append(Item("sezione", spoken, second=voice))
            for a, source, title, w, also in picked:
                text = _dot(title)
                source, also = spoken_source(source) if source else "", also[:2]
                if key == "topics":
                    text = f"{a.source_name}: {text}"
                if source:
                    text += f" Lo scrive {source}"
                    text += f", ne parla anche {also[0]}." if len(also) == 1 else \
                        f", ne parlano anche {_join(also)}." if also else "."
                if details:
                    extra = summary(a, title)
                    if extra:
                        text += " " + extra
                news_items.append(Item("notizia", text, title=title, second=not voice, article_id=a.id))
                voice = not voice

        items = [Item("apertura", greeting(now))] + ours
        if weather:
            items.append(Item("meteo", weather, title="Meteo", second=True))
        if trains:
            items.append(Item("treni", trains, title="Treni"))
        n = sum(1 for i in ours + news_items if i.kind == "notizia")
        items += news_items
        if n:
            items.append(Item("chiusura", f"È tutto, {'una notizia' if n == 1 else f'{n} notizie'} in questo notiziario. "
                                          "Grazie per l'ascolto, a presto su KILLA NEWS."))
        else:
            items.append(Item("chiusura", "Dall'ultimo ascolto non ci sono altre notizie nelle sezioni che hai scelto."
                              if only_new else "Nelle sezioni che hai scelto non ci sono notizie di oggi. Aggiorna le "
                                               "notizie o scegli altre sezioni."))
        return items

    # ------------------------------------------------------------ notizie già ascoltate
    def mark_heard(self, article_ids):
        old = [i for i in (self.settings.get("radio_heard") or []) if i not in article_ids]
        self.settings.set("radio_heard", (old + list(article_ids))[-HEARD_MAX:], notify=False)
