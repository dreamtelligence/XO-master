"""Start all prototype services. Ctrl-C closes only these child processes."""
from pathlib import Path
import subprocess
import sys
import time

HERE = Path(__file__).resolve().parent
PYTHON = HERE.parents[1] / '.venv/bin/python'
commands = [[str(PYTHON), 'server.py'], [str(PYTHON), 'stream.py'], ['npm', 'run', 'dev', '--', *sys.argv[1:]]]
children = []
try:
    for command in commands:
        children.append(subprocess.Popen(command, cwd=HERE))
    print('Effect Rack: http://localhost:8780', flush=True)
    while all(child.poll() is None for child in children):
        time.sleep(.25)
except KeyboardInterrupt:
    pass
finally:
    for child in children:
        if child.poll() is None:
            child.terminate()
    for child in children:
        try:
            child.wait(timeout=5)
        except subprocess.TimeoutExpired:
            child.kill()
