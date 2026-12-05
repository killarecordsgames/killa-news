"""Prova su Windows: dopo il download, KILLA NEWS arriva davvero ad avviare l'installazione?"""
import faulthandler, logging, os, sys, tempfile, threading, time, types
sys.path.insert(0, os.environ["KN"])
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(message)s")
faulthandler.dump_traceback_later(25, exit=True)   # se si blocca: stampa dove e termina
import wx
from killanews import app_updates
from killanews.ui import main_window as mw
MODE = sys.argv[1]  # admin / normale
def finto_download(info, kind, cb):
    for i in range(0, 101, 5):
        time.sleep(0.05); cb(i, 100)
    p = os.path.join(tempfile.mkdtemp(), "KillaNews_Installazione.exe"); open(p, "wb").write(b"x"); return p
def finto_launch(path, kind, hwnd=0):
    print("ESITO: INSTALLAZIONE AVVIATA hwnd=", hwnd, flush=True); os._exit(0)
app_updates.download = finto_download
app_updates.launch_installer = finto_launch
app_updates.needs_admin = lambda kind: MODE == "admin"
app_updates.save_pending = lambda v: None
mw.announce = lambda *a, **k: print("ANNUNCIO:", a[0], flush=True)
app = wx.App(False)
class Finta(wx.Frame):
    def __init__(self):
        super().__init__(None, title="prova"); self.core = types.SimpleNamespace(settings=types.SimpleNamespace(set=lambda *a, **k: None)); self.Show()
f = Finta()
info = types.SimpleNamespace(version="9.9.9")
wx.CallLater(500, lambda: mw.MainFrame._install_app_update(f, info, "installata"))
if MODE == "bloccata":
    wx.CallLater(700, lambda: (print("FINESTRA BLOCCATA APPOSTA", flush=True), time.sleep(30)))
wx.CallLater(20000, lambda: (print("ESITO: NON ARRIVATO (nessun blocco ma niente installazione)", flush=True), os._exit(2)))
app.MainLoop()
