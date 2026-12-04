"""Giorno d'uscita (11/12/2026): aggiorna la pagina di «Chi non ci credeva».
Uso: python3 tools/uscita_chi_non_ci_credeva.py [link Spotify della canzone]
Senza link Spotify lascia solo il link DistroKid (che dopo l'uscita porta a tutte le piattaforme)."""
import re, sys
P = "sito/brano-chi-non-ci-credeva-main.html"
s = open(P, encoding="utf-8").read()
s = s.replace("Abdu Killa · esce venerdì 11 dicembre 2026", "Abdu Killa · uscito venerdì 11 dicembre 2026, ora su tutte le piattaforme")
s = re.sub(r"<span class=\"sr-only\"> \(si apre in una nuova scheda; prima dell'11 dicembre[^<]*</span>", '<span class="sr-only"> (si apre in una nuova scheda)</span>', s)
s = s.replace("<span class=\"sr-only\"> (si apre in una nuova scheda; Première l'11 dicembre alle 18:00)</span>", '<span class="sr-only"> (si apre in una nuova scheda)</span>')
if len(sys.argv) > 1 and sys.argv[1].startswith("https://open.spotify.com/"):
    sp = sys.argv[1]
    btn = f'<li><a class="button button-primary" href="{sp}" target="_blank" rel="noopener noreferrer">Ascolta su Spotify<span class="sr-only"> (si apre in una nuova scheda)</span></a></li>\n        '
    s = s.replace('<li><a class="button button-primary" href="https://distrokid.com/hyperfollow', btn + '<li><a class="button" href="https://distrokid.com/hyperfollow', 1)
    s = s.replace("Ascolta su Spotify, Apple Music, Amazon e tutte le piattaforme", "Ascolta su Apple Music, Amazon e tutte le altre piattaforme")
open(P, "w", encoding="utf-8").write(s)
print("pagina aggiornata")
