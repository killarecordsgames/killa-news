import os, sys, time, tempfile, subprocess
sys.path.insert(0, os.environ["KN"])
from killanews import app_updates
d = os.path.join(os.environ["RUNNER_TEMP"], "Protetta"); os.makedirs(d, exist_ok=True)
user = os.environ.get("USERNAME")
print(subprocess.run(["icacls", d, "/deny", f"{user}:(W,AD)"], capture_output=True, text=True).stdout)
t = time.time(); print("NUOVO folder_is_writable:", app_updates.folder_is_writable(d), round(time.time() - t, 3), "secondi", flush=True)
def vecchio(folder):
    try:
        fd, probe = tempfile.mkstemp(prefix=".killanews_prova_", dir=folder); os.close(fd); os.remove(probe); return True
    except OSError:
        return False
t = time.time(); print("VECCHIO (mkstemp):", vecchio(d), round(time.time() - t, 1), "secondi", flush=True)
