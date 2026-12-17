"""Meteo della propria città, con Open-Meteo (gratuito, senza chiave, per uso non commerciale).
I dati sono distribuiti con licenza CC BY 4.0: la fonte viene sempre citata."""
import datetime
import logging
import time

import requests

from . import config
from .models import GIORNI

log = logging.getLogger(__name__)

GEOCODING = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST = "https://api.open-meteo.com/v1/forecast"
CREDIT = "Dati meteo di Open-Meteo."
CACHE_SECONDS = 1800
TIMEOUT = 8

CIELO = {0: "cielo sereno", 1: "cielo quasi sereno", 2: "cielo in parte nuvoloso", 3: "cielo coperto", 45: "nebbia",
         48: "nebbia gelata", 51: "pioggerella leggera", 53: "pioggerella", 55: "pioggerella fitta",
         56: "pioggerella gelata", 57: "pioggerella gelata fitta", 61: "pioggia leggera", 63: "pioggia",
         65: "pioggia forte", 66: "pioggia gelata", 67: "pioggia gelata forte", 71: "neve leggera", 73: "neve",
         75: "neve forte", 77: "nevischio", 80: "rovesci leggeri", 81: "rovesci", 82: "rovesci violenti",
         85: "rovesci di neve", 86: "forti rovesci di neve", 95: "temporale", 96: "temporale con grandine",
         99: "forte temporale con grandine"}


class MeteoError(Exception):
    pass


def _get(url, params):
    try:
        r = requests.get(url, params=params, timeout=TIMEOUT, headers={"User-Agent": config.USER_AGENT})
        r.raise_for_status()
        return r.json()
    except (requests.RequestException, ValueError) as exc:
        log.warning("Meteo non disponibile: %s", exc)
        raise MeteoError("Il servizio del meteo non risponde. Controlla la connessione e riprova tra poco.") from exc


def search_city(name):
    """Città trovate: [{'name', 'label', 'region', 'lat', 'lon'}], prima quelle italiane."""
    data = _get(GEOCODING, {"name": name.strip(), "count": 10, "language": "it", "format": "json"})
    found = []
    for r in data.get("results") or []:
        parts = [r.get("name", ""), r.get("admin2", ""), r.get("admin1", ""), r.get("country", "")]
        label = ", ".join(p for i, p in enumerate(parts) if p and p not in parts[:i])
        found.append({"name": r.get("name", ""), "label": label, "lat": r["latitude"], "lon": r["longitude"],
                      "region": r.get("admin1", "") if r.get("country_code") == "IT" else "",
                      "it": r.get("country_code") == "IT"})
    found.sort(key=lambda c: not c["it"])  # l'ordinamento è stabile: resta l'ordine di importanza
    return found


_cache = {}


def forecast(city):
    key = (city["lat"], city["lon"])
    old = _cache.get(key)
    if old and time.time() - old[0] < CACHE_SECONDS:
        return old[1]
    data = _get(FORECAST, {
        "latitude": city["lat"], "longitude": city["lon"], "timezone": "auto", "forecast_days": 4,
        "current": "temperature_2m,apparent_temperature,weather_code,wind_speed_10m",
        "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"})
    if "current" not in data or "daily" not in data:
        raise MeteoError("Il servizio del meteo ha dato una risposta incompleta. Riprova tra poco.")
    _cache[key] = (time.time(), data)
    return data


def gradi(value):
    n = round(value)
    if n == 0:
        return "zero gradi"
    return f"{'meno ' if n < 0 else ''}{abs(n)} {'grado' if abs(n) == 1 else 'gradi'}"


def _day(daily, i):
    text = (f"{CIELO.get(daily['weather_code'][i], 'tempo variabile')}, minima {gradi(daily['temperature_2m_min'][i])}, "
            f"massima {gradi(daily['temperature_2m_max'][i])}")
    rain = daily["precipitation_probability_max"][i]
    what = "neve" if daily["weather_code"][i] in (71, 73, 75, 77, 85, 86) else "pioggia"
    if rain is not None and rain >= 20:
        text += f", probabilità di {what} {round(rain)} per cento"
    return text + "."


def describe(city, data, days=2):
    """Testo da leggere. days: quanti giorni, oggi compreso (al massimo 4)."""
    cur, daily = data["current"], data["daily"]
    text = f"Il meteo di {city['name']}. Adesso {gradi(cur['temperature_2m'])}, " \
           f"{CIELO.get(cur['weather_code'], 'tempo variabile')}"
    if abs(cur["apparent_temperature"] - cur["temperature_2m"]) >= 3:
        text += f", se ne percepiscono {gradi(cur['apparent_temperature'])}"
    if cur["wind_speed_10m"] >= 25:
        text += f", vento a {round(cur['wind_speed_10m'])} chilometri orari"
    parts = [text + "."]
    for i in range(min(days, len(daily["time"]))):
        day = datetime.date.fromisoformat(daily["time"][i])
        name = ("Oggi", "Domani")[i] if i < 2 else GIORNI[day.weekday()].capitalize()
        parts.append(f"{name}: {_day(daily, i)}")
    return " ".join(parts)
