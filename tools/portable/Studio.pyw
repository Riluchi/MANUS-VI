"""Use the packaged modules with the host's isolated Python/Tk installation."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))

if __name__ == "__main__":
    try:
        from traildraw.__main__ import main
        main()
    except Exception as exc:
        # pythonw has no console. Report startup errors, e.g. a Python without Tk.
        if sys.stderr is None and sys.platform == "win32":
            import ctypes
            ctypes.windll.user32.MessageBoxW(None, str(exc), "MANUS VI Drawing Studio", 16)
        raise
