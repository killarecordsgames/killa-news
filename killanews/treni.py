"""Treni: la situazione della circolazione dai feed RSS ufficiali di Rete Ferroviaria Italiana.

Si usano solo titolo, orario, regione e collegamento; per i dettagli si apre la pagina di RFI.
Il feed degli aggiornamenti è in ordine di ultima modifica, ma la data è quella di inizio del problema."""
import datetime
import email.utils
import logging
import re
import time
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field

import requests

from . import config
from .alerts import _plain

log = logging.getLogger(__name__)

BASE = "https://www.rfi.it/content/rfi/it/news-e-media/infomobilita.rss."
UPDATES, NOTICES = BASE + "updates.xml", BASE + "notices.xml"
CREDIT = "Fonte: Rete Ferroviaria Italiana, rfi.it."
TIMEOUT = 12
CACHE_SECONDS = 240
REGIONS = ["Abruzzo", "Basilicata", "Calabria", "Campania", "Emilia-Romagna", "Friuli-Venezia Giulia", "Lazio", "Liguria",
           "Lombardia", "Marche", "Molise", "Piemonte", "Puglia", "Sardegna", "Sicilia", "Toscana", "Trentino-Alto Adige",
           "Umbria", "Valle d'Aosta", "Veneto"]


class TreniError(Exception):
    pass


@dataclass
class Train:
    title: str                      # ripulito, pronto da leggere
    link: str
    start: float                    # inizio del problema o della modifica (secondi)
    regions: list = field(default_factory=list)
    open: bool = False              # problema ancora in corso
    planned: bool = False           # modifica programmata o sciopero


def _region_key(name):
    return re.split(r"[-/ ']", _plain(name or "").strip())[0]


def in_region(train, region):
    key = _region_key(region)
    return bool(key) and any(_region_key(r) == key for r in train.regions)


def _title(text, planned):
    text = re.sub(r"\s+", " ", text or "").strip(" .")
    if planned and text.upper() == text:                # «LINEA VERONA-VENEZIA» NVDA lo può leggere lettera per lettera
        text = re.sub(r"\bC\.\s?LE\b\.?", "CENTRALE", text)
        text = re.sub(r"\bS\.\s?L\.", "SANTA LUCIA", text)
        text = re.sub(r"[^\W\d_]+", lambda m: m.group().capitalize(), text)
        text = re.sub(r"(?<=[ (])(E|Ed|Di|Del|Della|Dello|Dei|Degli|Delle|Da|Via|Per|Il|La|Dal|Al)(?=[ ,)])",
                      lambda m: m.group().lower(), text)
        text = re.sub(r"\b(S|R|Re)(\d+)\b", lambda m: m.group().upper(), text)
    text = re.sub(r"\bAV\b|\bAv\b(?!\.)", "Alta Velocità", text)
    head = re.split(r"\b(?:circolazione|dalle ore)\b", text, maxsplit=1)
    name = re.sub(r"\s*[–—-]\s*", " - ", head[0]).strip(" :,.")
    rest = text[len(head[0]):].strip()
    if rest:
        rest = re.sub(r"\b(circolazione) ferroviari[ao]\b", r"\1", rest)
        rest = re.sub(r"dalle ore (\d{1,2})[.:](\d{2})\b",
                      lambda m: f"dalle {int(m[1])}" + (f" e {int(m[2])}" if int(m[2]) else ""), rest)
        rest = re.sub(r"dalle 0\b", "da mezzanotte", re.sub(r"dalle 1\b", "dall'una", rest))
        return f"{name}: {rest}"
    return name


def parse(data, planned=False):
    try:
        root = ET.fromstring(data)
    except ET.ParseError as exc:
        raise TreniError("Le Ferrovie hanno dato una risposta che non riesco a leggere. Riprova tra poco.") from exc
    out = []
    for item in root.iter("item"):
        link = (item.findtext("link") or "").strip()
        raw = (item.findtext("title") or "").strip()
        if not raw or not re.match(r"https?://(www\.)?rfi\.it/", link):
            continue
        try:
            start = email.utils.parsedate_to_datetime(item.findtext("pubDate") or "").timestamp()
        except (TypeError, ValueError):
            start = time.time()
        regions = [r.strip() for e in item if e.tag.endswith("region") for r in (e.text or "").split(",") if r.strip()]
        solved = re.search(r"(tornat[ao]|ritornat[ao]) (alla )?(regolar|normal)|regolarizzat|ripristinat|riattivat|ripres[ao]\b",
                           _plain(raw)) and "graduale ripresa" not in _plain(raw)
        out.append(Train(_title(raw, planned), link, start, regions, open=not planned and not solved, planned=planned))
    return out


_cache = {"at": 0.0, "data": None}


def _get(url):
    r = requests.get(url, timeout=TIMEOUT, headers={"User-Agent": config.USER_AGENT})
    r.raise_for_status()
    return r.content


def load(force=False):
    """(aggiornamenti in tempo reale, modifiche programmate)"""
    if not force and _cache["data"] and time.time() - _cache["at"] < CACHE_SECONDS:
        return _cache["data"]
    try:
        updates = parse(_get(UPDATES))
    except requests.RequestException as exc:
        log.warning("Treni non disponibili: %s", exc.__class__.__name__)
        raise TreniError("Il servizio delle Ferrovie non risponde. Controlla la connessione e riprova tra poco.") from exc
    try:
        notices = parse(_get(NOTICES), planned=True)
    except (requests.RequestException, TreniError):
        notices = []
    _cache.update(at=time.time(), data=(updates, notices))
    return updates, notices


def upcoming(notices, now=None, days=7):
    """Modifiche che cominciano tra oggi e i prossimi giorni, più gli scioperi appena cominciati."""
    now = now or time.time()
    today = datetime.datetime.fromtimestamp(now).replace(hour=0, minute=0, second=0, microsecond=0).timestamp()
    return sorted((n for n in notices if today <= n.start < today + days * 86400), key=lambda n: n.start)


def strikes(notices, now=None):
    return [n for n in upcoming(notices, now, 4) if "sciopero" in _plain(n.title)]


def _giorno(ts, now):
    d = (datetime.datetime.fromtimestamp(ts).date() - datetime.datetime.fromtimestamp(now).date()).days
    if 0 <= d <= 1:
        return ("oggi", "domani")[d]
    from .models import GIORNI, MESI
    day = datetime.datetime.fromtimestamp(ts)
    return f"{GIORNI[day.weekday()]} {day.day} {MESI[day.month - 1]}"


def place(region):
    return {"Lazio": "nel Lazio", "Marche": "nelle Marche"}.get(region, "in " + region)


def spoken(updates, notices, region="", now=None, limit=15):
    """Testo breve per la radio: prima la propria regione, poi il resto d'Italia."""
    now = now or time.time()
    current = [t for t in updates if t.open]
    here = [t for t in current if in_region(t, region)] if region else []
    other = [t for t in current if t not in here]
    parts = ["I treni."]

    def read(items):
        parts.extend(t.title.replace(" - ", ", ", 1) + "." for t in items[:limit])
        if len(items) > limit:
            n = len(items) - limit
            parts.append("C'è un altro problema in corso." if n == 1 else f"Ci sono altri {n} problemi in corso.")
    if region:
        where = place(region)
        if here:
            parts.append(where[0].upper() + where[1:] + ".")
            read(here)
        else:
            parts.append(f"{where[0].upper() + where[1:]} le Ferrovie non segnalano problemi in corso.")
    if other:
        if region:
            parts.append("Nel resto d'Italia.")
        read(other)
    elif not region or here:
        if not here:
            parts.append("Le Ferrovie non segnalano problemi in corso.")
    for s in strikes(notices, now)[:2]:
        if region and s.regions and not in_region(s, region):
            continue
        parts.append(f"{s.title}, da {_giorno(s.start, now)}." if s.start > now else f"{s.title}, in corso da oggi.")
    return " ".join(parts)


def watched(train, alerts):
    """Il primo avviso dell'utente le cui parole sono tutte nel titolo: «Verona» o «Milano Verona» sì, «Hellas Verona»
    no. Contano solo le parole del titolo che possono essere luoghi: un avviso «sospesa» o «persona» non vale."""
    words = {_plain(w) for w in re.findall(r"\w+", train.title) if w[0].isupper()}
    for alert in alerts:
        terms = re.findall(r"\w+", _plain(alert))
        if terms and all(t in words for t in terms):
            return alert
    return ""


def changes(updates, alerts, seen):
    """Novità sulle linee degli avvisi rispetto a `seen` ({link: titolo}). Restituisce (novità, nuovo seen).
    Al primo controllo si dicono solo i problemi in corso, non quelli già risolti."""
    news, new_seen = [], {}
    for t in updates:
        new_seen[t.link] = t.title
        old = seen.get(t.link)
        if old == t.title:
            continue
        if not t.open and (old is None or not alerts):
            continue                              # un problema nato e finito mentre non si guardava
        alert = watched(t, alerts)
        if alert:
            news.append((alert, t))
    return news, new_seen
