"""Invio delle segnalazioni a Killa Records direttamente dal programma (dalla versione 2.3.0).

Non serve l'email dell'utente: vengono inviati solo il tipo, il testo scritto dall'utente,
la versione e, se l'utente lo sceglie, le informazioni tecniche e un contatto facoltativo.
Il server non salva indirizzi IP."""
import logging

from . import config, feed_manager

log = logging.getLogger(__name__)

ENDPOINT = "https://srkepkkkwrmutzcecrdw.supabase.co/functions/v1/killa-news-segnalazioni"
MAX_TEXT = 4000
MAX_CONTACT = 200


class ReportError(Exception):
    """La segnalazione non è stata inviata. Il messaggio è già scritto per l'utente."""


def payload(kind: str, text: str, technical: str = "", contact: str = "") -> dict:
    return {
        "tipo": kind,
        "testo": text.strip()[:MAX_TEXT],
        "info_tecniche": (technical or "").strip()[:MAX_TEXT],
        "contatto": (contact or "").strip()[:MAX_CONTACT],
        "versione": config.APP_VERSION,
    }


def send(kind: str, text: str, technical: str = "", contact: str = "", session=None) -> int:
    """Invia la segnalazione e restituisce il suo numero. Solleva ReportError se non riesce."""
    data = payload(kind, text, technical, contact)
    s = session or feed_manager.session()
    try:
        r = s.post(ENDPOINT, json=data, timeout=20, headers={"User-Agent": config.USER_AGENT})
    except Exception as exc:
        log.info("Segnalazione non inviata: %s", exc)
        raise ReportError("Non riesco a raggiungere Killa Records: controlla la connessione a internet.") from exc
    if r.status_code == 200:
        try:
            return int(r.json().get("numero") or 0)
        except (ValueError, TypeError, AttributeError):
            return 0
    log.info("Segnalazione non inviata: risposta %s", r.status_code)
    if r.status_code == 429:
        raise ReportError("In questo momento arrivano troppe segnalazioni. Riprova tra un po'.")
    raise ReportError("Il servizio delle segnalazioni non ha risposto come doveva.")
