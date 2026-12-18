"""Avvisi: parole da tenere d'occhio. Quando arriva una notizia che le contiene, KILLA NEWS lo dice."""
import re
import unicodedata

from .radio import _IT, clean, same_story, words

MAX_ALERTS = 30


def _plain(text):
    return "".join(c for c in unicodedata.normalize("NFD", text.lower()) if not unicodedata.combining(c))


def matches(alert, article):
    """Vero se titolo o sommario contengono tutte le parole dell'avviso, intere, senza badare agli accenti."""
    terms = re.findall(r"\w+", _plain(alert))
    found = set(re.findall(r"\w+", _plain(clean(article.title + " " + article.description))))
    return bool(terms) and all(t in found for t in terms)


class Alerts:
    def __init__(self, news, settings):
        self.news = news
        self.settings = settings

    def all(self):
        return list(self.settings.get("alerts") or [])

    def add(self, text):
        text = re.sub(r"\s+", " ", text or "").strip()
        if not re.search(r"\w{2,}", text):
            raise ValueError("Scrivi almeno una parola di due lettere.")
        items = self.all()
        if any(_plain(a) == _plain(text) for a in items):
            raise ValueError(f"L'avviso «{text}» c'è già.")
        if len(items) >= MAX_ALERTS:
            raise ValueError(f"Puoi avere al massimo {MAX_ALERTS} avvisi. Eliminane uno per aggiungerne altri.")
        self.settings.set("alerts", items + [text])
        return text

    def remove(self, text):
        self.settings.set("alerts", [a for a in self.all() if a != text])

    def _run(self, alert, where, params):
        longest = max(re.findall(r"\w+", alert), key=len)
        expr = self.news._fts_expression(longest) if self.news.db.fts else ""
        if expr:
            where = where + ["a.id IN (SELECT rowid FROM articles_fts WHERE articles_fts MATCH ?)"]
            params = params + [expr]
        return [a for a in self.news._run(where + [_IT], params, limit=5000) if matches(alert, a)]

    def count(self, alert, since):
        """Quante notizie diverse (la stessa storia da più giornali conta una volta) dicono l'avviso da `since`."""
        stories = []
        for a in self._run(alert, ["a.published >= ?"], [since]):
            w = words(a.title)
            if not any(same_story(w, y) for y in stories):
                stories.append(w)
        return len(stories)

    def summary(self, alert):
        """Cosa dire appena si aggiunge un avviso: così si capisce subito se funziona o se la parola è sbagliata."""
        from .news_manager import _since
        today = self.count(alert, _since(hours=24))
        if today:
            what = "c'è già una notizia" if today == 1 else f"ci sono già {today} notizie"
            return (f"Nelle ultime 24 ore {what} su «{alert}»: le trovi in «Notizie dei tuoi avvisi», "
                    f"con Control 4. D'ora in poi ti avviso quando ne arrivano di nuove.")
        if self.count(alert, _since(days=7)):
            return (f"Oggi non ci sono ancora notizie su «{alert}», ma ce ne sono negli ultimi giorni. "
                    f"Ti avviso appena ne arriva una nuova.")
        return (f"Negli ultimi 7 giorni nessun giornale ha scritto «{alert}». Controlla di averlo scritto giusto; "
                f"se è giusto, ti avviso appena ne arriva una notizia.")

    def articles(self, since):
        """Tutte le notizie degli avvisi pubblicate da `since`, dalla più recente."""
        found = {}
        for alert in self.all():
            for a in self._run(alert, ["a.published >= ?"], [since]):
                found[a.id] = a
        return sorted(found.values(), key=lambda a: a.published, reverse=True)

    def new_since(self, fetched_from, published_from):
        """Novità arrivate con l'ultimo aggiornamento: [(avviso, articolo)], una volta sola per notizia."""
        out, seen = [], []
        for alert in self.all():
            for a in self._run(alert, ["a.fetched >= ?", "a.published >= ?"], [fetched_from, published_from]):
                w = words(a.title)
                if any(x == a.id or same_story(w, y) for x, y in seen):
                    continue
                seen.append((a.id, w))
                out.append((alert, a))
        return out
