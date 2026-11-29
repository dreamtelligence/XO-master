"""Loopback-only prototype adapter. Uses the studio DSP, never its catalog or Modal."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
MAX_BODY = 12 * 1024 * 1024
ALLOWED = {f"{host}:{port}" for host in ("localhost", "127.0.0.1") for port in (8780, 8781)}


def installed():
    from audio_core.engines import effect_plugins
    return effect_plugins(Path.home() / "Library/Application Support/Dreamtelligence XO/plugins")


def worker(folder):
    from audio_core import engines
    import soundfile as sf
    work = Path(folder)
    source = work / "input.wav"
    meta = engines.probe(source)
    if meta["seconds"] > 24.1 or meta["channels"] not in (1, 2) or meta["rate"] > 96000:
        raise ValueError("Bitte höchstens 24 Sekunden Mono/Stereo mit maximal 96 kHz verwenden.")
    params = json.loads((work / "params.json").read_text())
    allowed = {"HighpassFilter", "LowpassFilter", "PeakFilter", "Compressor", "Gain", "Limiter", "ChowTape", "ChowMatrix", "DragonflyPlate"}
    if not isinstance(params.get("chain"), list) or not 1 <= len(params["chain"]) <= 12:
        raise ValueError("Ungültige Effektkette.")
    if any(not isinstance(step, dict) or step.get("effect") not in allowed for step in params["chain"]):
        raise ValueError("Unbekannter Effekt.")
    params = {"chain": params["chain"], "tail": 5}
    outputs = list(engines.local_render("effects", [(source, {"meta": meta})], params,
        {"bpm": 120, "meter": "4/4"}, work, lambda: False, installed=installed()))
    audio, rate = sf.read(outputs[0][0], dtype="float32", always_2d=True)
    sf.write(work / "render.wav", audio, rate, subtype="FLOAT")


class Handler(BaseHTTPRequestHandler):
    def reply(self, code, data, kind="application/json"):
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)

    def permitted(self):
        origin = self.headers.get("Origin", "")
        return self.headers.get("Host") in ALLOWED and (not origin or origin in {f"http://{h}" for h in ALLOWED})

    def do_GET(self):
        if not self.permitted():
            return self.reply(403, b'{}')
        if self.path != "/api/capabilities":
            return self.reply(404, b'{}')
        self.reply(200, json.dumps({"plugins": list(installed())}).encode())

    def do_POST(self):
        if not self.permitted():
            return self.reply(403, b'{}')
        if self.path != "/api/render":
            return self.reply(404, b'{}')
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 44 <= length <= MAX_BODY:
                return self.reply(413, b'{"error":"Der Ausschnitt ist zu gross."}')
            params = self.headers.get("X-FX-Params", "")
            if len(params) > 4096:
                raise ValueError("Ungültige Einstellungen.")
            json.loads(params)
            with tempfile.TemporaryDirectory(prefix="dream-fx-") as tmp:
                directory = Path(tmp)
                (directory / "input.wav").write_bytes(self.rfile.read(length))
                (directory / "params.json").write_text(params)
                result = subprocess.run([sys.executable, __file__, "--worker", tmp],
                    capture_output=True, timeout=75, env=os.environ.copy())
                if result.returncode:
                    self.log_error("DSP worker failed: %s", result.stderr.decode(errors="replace")[-800:])
                    return self.reply(422, json.dumps({"error": "Render fehlgeschlagen. Bitte Audio und Effektinstallation prüfen."}).encode())
                self.reply(200, (directory / "render.wav").read_bytes(), "audio/wav")
        except subprocess.TimeoutExpired:
            self.reply(504, b'{"error":"Der Render hat das Zeitlimit erreicht."}')
        except (ValueError, OSError):
            self.reply(400, b'{"error":"Ungueltige Audiodaten oder Einstellungen."}')


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--worker":
        worker(sys.argv[2])
    else:
        ThreadingHTTPServer(("127.0.0.1", 8781), Handler).serve_forever()
