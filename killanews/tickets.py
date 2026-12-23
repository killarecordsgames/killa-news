"""Ticket di assistenza di KILLA NEWS (dalla versione 2.4.0).

L'utente apre un ticket dal programma: nome o soprannome, dove ha trovato il problema e descrizione.
Il server restituisce il numero del ticket e un codice segreto, che resta solo su questo PC
(impostazione "tickets") e serve a leggere le risposte dell'assistenza e a rispondere.
Non serve nessuna email e nessun account.

Sul PC dell'assistenza (Killa Records) è salvato anche il codice amministratore, protetto con
la cifratura di Windows (DPAPI): con quello KILLA NEWS mostra i ticket di tutti gli utenti."""
import base64
import logging

from . import config, feed_manager

log = logging.getLogger(__name__)

ENDPOINT = "https://srkepkkkwrmutzcecrdw.supabase.co/functions/v1/killa-news-ticket"
MAX_TEXT = 4000
MAX_NAME = 60
SUPPORT_NAME = "Assistenza Killa Records"

# Dove l'utente ha trovato il problema (passaggio 2 della segnalazione)
PLACES = [
    "Prima pagina ed elenco delle notizie", "Lettura degli articoli", "La tua radio", "Meteo", "Treni", "Avvisi",
    "Giornali locali", "Giornali internazionali", "Articoli salvati e preferiti", "Cerca",
    "KILLA NEWS per telefono", "Aggiornamenti del programma", "NVDA, voci e accessibilità",
    "Testata da aggiungere o notizie che non arrivano", "Suggerimento o nuova idea", "Altro",
]
STATES = {"nuovo": "in attesa di risposta", "risposto": "l'assistenza ha risposto", "chiuso": "chiuso"}
ADMIN_STATES = {"nuovo": "da rispondere", "risposto": "risposto, in attesa dell'utente", "chiuso": "chiuso"}
ADMIN_FILTERS = [("da_rispondere", "Da rispondere"), ("tutti", "Tutti"), ("chiusi", "Chiusi")]


class TicketError(Exception):
    """Operazione non riuscita. Il messaggio è già scritto per l'utente."""


def _post(data: dict, session=None) -> dict:
    s = session or feed_manager.session()
    try:
        r = s.post(ENDPOINT, json=data, timeout=20, headers={"User-Agent": config.USER_AGENT})
    except Exception as exc:
        log.info("Ticket: server non raggiungibile: %s", exc)
        raise TicketError("Non riesco a raggiungere Killa Records: controlla la connessione a internet.") from exc
    try:
        body = r.json()
    except ValueError:
        body = {}
    if r.status_code == 200:
        return body if isinstance(body, dict) else {}
    log.info("Ticket: risposta %s %s", r.status_code, body)
    if r.status_code == 429:
        raise TicketError("In questo momento arrivano troppe richieste. Riprova tra un po'.")
    if r.status_code == 403:
        raise TicketError("Il codice dell'assistenza non è valido.")
    if r.status_code == 503:
        raise TicketError("L'assistenza non è ancora attiva sul server.")
    if r.status_code == 404:
        raise TicketError("Questo ticket non esiste più.")
    message = body.get("errore") if isinstance(body, dict) else ""
    raise TicketError(f"Il servizio dell'assistenza non ha risposto come doveva. {message}".strip())


# ------------------------------------------------------------------ ticket di questo PC
def saved(settings) -> list:
    """Ticket aperti da questo PC: [{"n": numero, "s": segreto, "seen": risposte già lette}]."""
    value = settings.get("tickets") or []
    return [t for t in value if isinstance(t, dict) and t.get("n") and t.get("s")] if isinstance(value, list) else []


def _store(settings, items):
    settings.set("tickets", items[-50:], notify=False)


def create(name, place, text, technical="", session=None):
    """Apre il ticket sul server e restituisce (numero, segreto). Non tocca le impostazioni:
    chiamare remember() dal thread dell'interfaccia."""
    data = {"azione": "crea", "nome": name.strip()[:MAX_NAME], "dove": place, "testo": text.strip()[:MAX_TEXT],
            "info_tecniche": (technical or "").strip()[:MAX_TEXT], "versione": config.APP_VERSION}
    res = _post(data, session)
    number, secret = int(res.get("numero") or 0), str(res.get("segreto") or "")
    if not number or len(secret) != 32:
        raise TicketError("Il servizio dell'assistenza non ha restituito il numero del ticket.")
    return number, secret


def remember(settings, number, secret, name=""):
    items = saved(settings)
    items.append({"n": number, "s": secret, "seen": 0})
    _store(settings, items)
    if name:
        settings.set("ticket_name", name.strip()[:MAX_NAME], notify=False)


def mine(settings, session=None) -> list:
    """I ticket di questo PC con i messaggi, dal più recente."""
    items = saved(settings)
    if not items:
        return []
    res = _post({"azione": "miei", "ticket": [{"numero": t["n"], "segreto": t["s"]} for t in items]}, session)
    tickets = res.get("ticket") or []
    tickets.sort(key=lambda t: t.get("aggiornato_il") or "", reverse=True)
    return tickets


def _secret(settings, number):
    for t in saved(settings):
        if int(t["n"]) == int(number):
            return t["s"]
    raise TicketError("Questo ticket non è stato aperto da questo PC.")


def reply(settings, number, text, session=None):
    _post({"azione": "rispondi", "numero": number, "segreto": _secret(settings, number), "testo": text.strip()[:MAX_TEXT]},
          session)


def close(settings, number, session=None):
    _post({"azione": "chiudi", "numero": number, "segreto": _secret(settings, number)}, session)


def support_count(ticket) -> int:
    return sum(1 for m in ticket.get("messaggi") or [] if m.get("autore") == "assistenza")


def mark_seen(settings, ticket):
    items = saved(settings)
    for t in items:
        if int(t["n"]) == int(ticket.get("numero") or 0):
            t["seen"] = support_count(ticket)
    _store(settings, items)


def unseen(settings, tickets) -> list:
    """Ticket con risposte dell'assistenza non ancora lette su questo PC."""
    seen = {int(t["n"]): int(t.get("seen") or 0) for t in saved(settings)}
    return [t for t in tickets if support_count(t) > seen.get(int(t.get("numero") or 0), 0)]


# ------------------------------------------------------------------ testi da leggere
def _when(iso):
    from .models import format_date
    try:
        return format_date(iso)
    except Exception:
        return (iso or "")[:16].replace("T", " ")


def list_label(ticket, admin=False) -> str:
    states = ADMIN_STATES if admin else STATES
    state = states.get(ticket.get("stato"), ticket.get("stato", ""))
    parts = [f"Ticket {ticket.get('numero')}"]
    if admin:
        parts.append(ticket.get("nome") or "")
    parts += [ticket.get("dove") or "", state, _when(ticket.get("aggiornato_il"))]
    if admin and ticket.get("versione"):
        parts.insert(3, f"versione {ticket['versione']}")
    return ", ".join(p for p in parts if p)


def conversation(ticket, admin=False) -> str:
    lines = [f"Ticket {ticket.get('numero')}: {ticket.get('dove')}. Stato: "
             f"{(ADMIN_STATES if admin else STATES).get(ticket.get('stato'), ticket.get('stato'))}.", ""]
    for m in ticket.get("messaggi") or []:
        if m.get("autore") == "assistenza":
            who = SUPPORT_NAME
        else:
            who = (ticket.get("nome") or "Utente") if admin else "Tu"
        lines += [f"{who}, {_when(m.get('creato_il'))}:", m.get("testo") or "", ""]
    if admin and ticket.get("info_tecniche"):
        lines += ["Informazioni tecniche:", ticket["info_tecniche"]]
    return "\n".join(lines).strip()


# ------------------------------------------------------------------ assistenza (solo sul PC di Killa Records)
def _protect(text: str) -> str:
    try:
        import win32crypt
        blob = win32crypt.CryptProtectData(text.encode("utf-8"), "KILLA NEWS assistenza", None, None, None, 0)
        return "dpapi:" + base64.b64encode(blob).decode("ascii")
    except Exception:
        return "plain:" + base64.b64encode(text.encode("utf-8")).decode("ascii")


def _unprotect(value: str) -> str:
    try:
        kind, data = value.split(":", 1)
        raw = base64.b64decode(data)
        if kind == "dpapi":
            import win32crypt
            return win32crypt.CryptUnprotectData(raw, None, None, None, 0)[1].decode("utf-8")
        if kind == "plain":
            return raw.decode("utf-8")
    except Exception:
        log.info("Codice dell'assistenza non leggibile")
    return ""


def admin_code(settings) -> str:
    value = settings.get("support_admin") or ""
    return _unprotect(value) if value else ""


def is_admin(settings) -> bool:
    return bool(admin_code(settings))


def admin_verify(code, session=None):
    """Controlla sul server il codice dell'assistenza (nel thread di lavoro)."""
    code = (code or "").strip()
    if len(code) < 12:
        raise TicketError("Il codice dell'assistenza è troppo corto.")
    _post({"azione": "admin_verifica", "codice": code}, session)
    return code


def admin_save(settings, code):
    settings.set("support_admin", _protect(code), notify=False)


def admin_logout(settings):
    settings.set("support_admin", "", notify=False)
    settings.set("support_admin_seen", {}, notify=False)


def _admin(settings, data, session=None):
    code = admin_code(settings)
    if not code:
        raise TicketError("Su questo PC non è attivo l'accesso dell'assistenza.")
    return _post({**data, "codice": code}, session)


def admin_list(settings, flt="da_rispondere", session=None) -> list:
    return _admin(settings, {"azione": "admin_lista", "filtro": flt}, session).get("ticket") or []


def admin_open(settings, number, session=None) -> dict:
    return _admin(settings, {"azione": "admin_apri", "numero": number}, session).get("ticket") or {}


def admin_reply(settings, number, text, close_after=False, session=None):
    _admin(settings, {"azione": "admin_rispondi", "numero": number, "testo": text.strip()[:MAX_TEXT],
                      "chiudi": bool(close_after)}, session)


def admin_set_state(settings, number, state, session=None):
    _admin(settings, {"azione": "admin_stato", "numero": number, "stato": state}, session)


def admin_news(settings, tickets) -> list:
    """Ticket da rispondere arrivati o aggiornati dall'ultimo controllo (e lo segna come visto)."""
    seen = settings.get("support_admin_seen") or {}
    if not isinstance(seen, dict):
        seen = {}
    fresh = [t for t in tickets if t.get("stato") == "nuovo" and seen.get(str(t.get("numero"))) != t.get("aggiornato_il")]
    for t in tickets:
        seen[str(t.get("numero"))] = t.get("aggiornato_il")
    settings.set("support_admin_seen", seen, notify=False)
    return fresh
