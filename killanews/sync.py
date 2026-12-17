"""Avvisi e preferiti uguali su telefono e PC, con un codice personale.

Ogni voce ha l'ora dell'ultima modifica: vince la più recente, anche per le voci tolte. Sul server
resta solo l'impronta del codice, senza nome né mail. Una voce si toglie da questo PC solo se altrove
è stata tolta apposta, mai perché manca."""
import datetime
import logging
import re
import threading
import time

import requests

from . import config
from .alerts import MAX_ALERTS, _plain
from .database import now_iso
from .feed_manager import make_uid, normalize_link
from .radio import clean, spoken_source

log = logging.getLogger(__name__)

URL = "https://srkepkkkwrmutzcecrdw.supabase.co/functions/v1/killa-news-telefono"
KEY = "sb_publishable_ClseWP9hO4pS3DvRl1nC8g_hV0VYMrw"   # chiave pubblica, la stessa delle pagine del sito
MAX_SAVED = 300
PHONE_PAGE = "www.killarecordsgames.com/killa-news-telefono"


class SyncError(Exception):
    def __init__(self, message, unknown_code=False):
        super().__init__(message)
        self.unknown_code = unknown_code


def clean_code(text):
    """«kn abcd 2345 efgh» -> «KN-ABCD-2345-EFGH»; '' se non è un codice."""
    c = re.sub(r"^KN", "", re.sub(r"[^A-Z0-9]", "", (text or "").upper()))
    return f"KN-{c[:4]}-{c[4:8]}-{c[8:]}" if len(c) == 12 else ""


def call(body):
    try:
        r = requests.post(URL, json=body, timeout=20, headers={
            "apikey": KEY, "Authorization": "Bearer " + KEY, "User-Agent": config.USER_AGENT})
        data = r.json()
    except (requests.RequestException, ValueError) as exc:
        log.warning("Sincronizzazione non riuscita: %s", exc.__class__.__name__)
        raise SyncError("Non riesco a collegarmi. Controlla la connessione e riprova tra poco.") from exc
    if r.status_code == 404 and data.get("errore") == "codice":
        raise SyncError("Questo codice non esiste.", unknown_code=True)
    if not r.ok:
        raise SyncError("Il servizio in questo momento non risponde. Riprova tra poco.")
    return data


def _ms(iso):
    try:
        return int(datetime.datetime.fromisoformat(iso).timestamp() * 1000)
    except (TypeError, ValueError):
        return 0


class Sync:
    def __init__(self, core):
        self.core = core
        self.settings = core.settings
        self.db = core.db
        self._lock = threading.Lock()
        self._sent = None
        self._last = 0.0
        self.last_text = ""

    @property
    def code(self):
        return self.settings.get("sync_code", "") or ""

    def _state(self):
        s = self.settings.get("sync_state") or {}
        return {"a": dict(s.get("a") or {}), "s": dict(s.get("s") or {})}

    # ------------------------------------------------------------ da questo PC
    def snapshot(self):
        """Confronta avvisi e preferiti con l'ultima sincronizzazione e segna che cosa è cambiato."""
        state, now = self._state(), int(time.time() * 1000)
        skipped = set(self.settings.get("sync_skipped") or [])   # voci arrivate da altrove che qui non ci stanno
        alerts = {_plain(a): a for a in self.core.alerts.all()}
        rows = self.db.query(
            "SELECT a.link, a.title, a.published, a.description, s.name, f.saved_at FROM favorites f "
            "JOIN articles a ON a.id = f.article_id JOIN sources s ON s.id = a.source_id "
            "WHERE a.link LIKE 'http%' ORDER BY f.saved_at DESC")
        saved = {r["link"]: r for r in rows[:MAX_SAVED]}
        every = {r["link"] for r in rows}
        for k, text in alerts.items():
            if k not in state["a"] or state["a"][k].get("x"):
                state["a"][k] = {"t": now, "v": text[:60]}
        for link, r in saved.items():
            old = state["s"].get(link)
            if old is None or old.get("x"):
                state["s"][link] = {"t": now if old else min(now, _ms(r["saved_at"]) or now), "v": {
                    "t": clean(r["title"])[:400], "f": spoken_source(r["name"])[:120], "q": _ms(r["published"]) // 1000,
                    "d": clean(r["description"])[:300]}}
        for kind, here in (("a", alerts), ("s", every)):
            for k, v in state[kind].items():
                if k not in here and k not in skipped and not v.get("x"):
                    state[kind][k] = {"t": now, "x": 1}
        return state

    # ------------------------------------------------------------ verso questo PC
    def apply(self, data):
        """Applica le voci unite dal server. Restituisce quanti avvisi e preferiti sono cambiati."""
        local, changed, skipped = self.snapshot(), 0, []
        merged = {"a": dict(data.get("a") or {}), "s": dict(data.get("s") or {})}
        for kind in merged:                      # modifiche fatte qui mentre si aspettava la risposta
            for k, v in local[kind].items():
                if k in merged[kind] and v["t"] > merged[kind][k]["t"]:
                    merged[kind][k] = v
                elif k not in merged[kind] and not v.get("x"):
                    merged[kind][k] = v
        here = self.core.alerts.all()
        keys = {_plain(a) for a in here}
        new = [a for a in here if not merged["a"].get(_plain(a), {}).get("x")]
        for k, v in sorted(merged["a"].items(), key=lambda kv: kv[1]["t"]):
            if not v.get("x") and k not in keys:
                if len(new) < MAX_ALERTS:
                    new.append(v["v"])
                else:
                    skipped.append(k)
        if new != here:
            changed += len(set(new) ^ set(here))
            self.settings.set("alerts", new)
        for link, v in merged["s"].items():
            row = self.db.query_one("SELECT a.id, f.article_id AS fav FROM articles a LEFT JOIN favorites f "
                                    "ON f.article_id = a.id WHERE a.link = ? ORDER BY fav DESC", (link,))
            if v.get("x"):
                if row and row["fav"]:
                    self.core.favorites.remove(row["id"])
                    changed += 1
                continue
            if row and row["fav"]:
                continue
            aid = row["id"] if row else self._insert(link, v["v"])
            if aid:
                self.core.favorites.save(aid)
                changed += 1
            else:
                skipped.append(link)
        self.settings.update({"sync_state": merged, "sync_skipped": skipped})
        self._sent, self._last = self._key(merged), time.monotonic()
        self.last_text = datetime.datetime.now().strftime("%H:%M")
        return changed

    def _insert(self, link, v):
        """Notizia salvata sul telefono e non ancora scaricata qui: si crea con titolo e sommario."""
        source = next((s for s in self.db.query("SELECT id, name FROM sources WHERE deleted = 0")
                       if spoken_source(s["name"]) == v.get("f")), None)
        if source is None:
            return 0
        norm = normalize_link(link)
        row = self.db.query_one("SELECT id FROM articles WHERE source_id = ? AND norm_link = ?", (source["id"], norm))
        if row:
            return row["id"]
        when = datetime.datetime.fromtimestamp(min(max(int(v.get("q") or 0), 0) or time.time(), time.time()),
                                               datetime.timezone.utc).replace(microsecond=0).isoformat()
        cur = self.db.execute(
            "INSERT OR IGNORE INTO articles(uid, source_id, title, description, link, norm_link, published, fetched) "
            "VALUES (?,?,?,?,?,?,?,?)", (make_uid(source["id"], "", norm, v["t"]), source["id"], v["t"], v.get("d", ""),
                                         link, norm, when, now_iso()))
        if not cur.rowcount:
            return 0
        self.db.execute("INSERT OR IGNORE INTO article_categories(article_id, category_id) VALUES (?, 'generale')",
                        (cur.lastrowid,))
        self.db.fts_index(cur.lastrowid)
        self.db.commit()
        return cur.lastrowid

    # ------------------------------------------------------------ collegamento
    @staticmethod
    def _key(state):
        return {k: sorted((n, v["t"]) for n, v in d.items()) for k, d in state.items()}

    def reset(self):
        self.settings.update({"sync_state": {}, "sync_skipped": []})

    def linked(self, code, data):
        self.settings.set("sync_code", code)
        return self.apply(data)

    def unlink(self):
        self.settings.update({"sync_code": "", "sync_state": {}, "sync_skipped": []})
        self._sent = None

    def background(self, on_ui, on_changed, on_unknown):
        """Da chiamare ogni tanto dal filo dell'interfaccia: parla con il server solo se serve."""
        code = self.code
        if not code or not self._lock.acquire(blocking=False):
            return False
        state = self.snapshot()
        if self._key(state) == self._sent and time.monotonic() - self._last < 600:
            self._lock.release()
            return False

        def work():
            try:
                data, error = call({"azione": "sincronizza", "codice": code, "dati": state}), None
            except SyncError as exc:
                data, error = None, exc
            on_ui(finish, data, error)

        def finish(data, error):
            self._lock.release()
            if self.code != code:
                return
            if error is None:
                if self.apply(data["dati"]):
                    on_changed()
            elif error.unknown_code:
                self.unlink()
                on_unknown()
        threading.Thread(target=work, daemon=True, name="sincronizzazione").start()
        return True
