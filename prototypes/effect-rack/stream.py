"""Persistent local VST3 streaming. Each connection owns its plugin instances."""
import asyncio
import json
import math
from pathlib import Path
import sys
import time
sys.path.insert(0, str(Path(__file__).parent / '.runtime'))
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
import numpy as np
import pedalboard as pb
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed
from audio_core import engines

BLOCK = 2048
ALLOWED = {f'http://{host}:8780' for host in ('localhost', '127.0.0.1')}


def change(plugin, name, values):
    if name == 'ChowMatrix':
        skew = math.log(.5) / math.log(200 / 1500)
        for node, multiplier in ((1, 1), (2, 1.5)):
            plugin.parameters[f'node_{node}_delay'].raw_value = (values['time_ms'] * multiplier / 1500) ** skew
            plugin.parameters[f'node_{node}_feedback'].raw_value = values['feedback_percent'] / 100
        plugin.dry = 0
        plugin.wet = values['wet']
    else:
        for key, value in values.items():
            setattr(plugin, key, value)
        if name == 'DragonflyPlate':
            plugin.dry_level = 100 - values['wet_level']


def configure(chain, installed, plugins):
    allowed = {'HighpassFilter', 'LowpassFilter', 'PeakFilter', 'Compressor', 'Gain', 'Limiter', *engines.PLUGIN_BUNDLES}
    if not isinstance(chain, list) or not 1 <= len(chain) <= 12 or any(not isinstance(s, dict) or s.get('effect') not in allowed for s in chain):
        raise ValueError('Ungültige Effektkette.')
    if len({s['effect'] for s in chain}) != len(chain):
        raise ValueError('Doppelte Module sind nicht erlaubt.')
    values = engines.effect_chain({'chain': chain}, installed)
    for name, params in values:
        if name not in plugins:
            plugins[name] = engines.make_effect(pb, name, params, installed)
        else:
            change(plugins[name], name, params)
    return pb.Pedalboard([plugins[name] for name, _ in values])


async def stream(socket):
    if socket.request.path != '/api/live' or socket.request.headers.get('Host') not in {'localhost:8780', '127.0.0.1:8780', '127.0.0.1:8782', 'localhost:8782'}:
        await socket.close(1008, 'Local endpoint only')
        return
    try:
        message = await asyncio.wait_for(socket.recv(), 10)
        if not isinstance(message, str) or len(message) > 8192:
            raise ValueError('Ungültiger Start.')
        options = json.loads(message)
        rate = options.get('rate')
        if type(rate) is not int or rate not in (44100, 48000, 88200, 96000):
            raise ValueError('Unsupported sample rate')
        installed = engines.effect_plugins(Path.home() / 'Library/Application Support/Dreamtelligence XO/plugins')
        plugins = {}
        board = configure(options['chain'], installed, plugins)
        board(np.zeros((2, 8192), np.float32), rate, buffer_size=BLOCK, reset=False)
        await socket.send(json.dumps({'ready': True, 'block': BLOCK, 'rate': rate}))
        expires = time.monotonic() + 3600
        async for packet in socket:
            if time.monotonic() > expires:
                break
            if isinstance(packet, str):
                if len(packet) > 8192:
                    raise ValueError('Parameter packet too large')
                board = configure(json.loads(packet)['chain'], installed, plugins)
                continue
            if len(packet) != BLOCK * 2 * 4:
                raise ValueError('Invalid PCM block')
            dry = np.frombuffer(packet, dtype='<f4').reshape(2, BLOCK).copy()
            if not np.isfinite(dry).all() or np.max(np.abs(dry)) > 8:
                raise ValueError('Invalid PCM values')
            wet = board(dry, rate, buffer_size=BLOCK, reset=False)
            # Some VST3s buffer initial latency. Preserve duration with silence until filled.
            if wet.shape[1] < BLOCK:
                wet = np.pad(wet, ((0, 0), (BLOCK - wet.shape[1], 0)))
            wet = wet[:, :BLOCK]
            if not np.isfinite(wet).all():
                raise ValueError('Invalid plugin output')
            await socket.send(np.concatenate((dry, wet), axis=0).astype('<f4').tobytes())
    except ConnectionClosed:
        pass
    except Exception as error:
        print(f'Live session: {type(error).__name__}: {error}', file=sys.stderr)
        await socket.close(1011, 'Audio session failed')


async def main():
    async with serve(stream, '127.0.0.1', 8782, origins=ALLOWED, max_size=65536, max_queue=8, compression=None, open_timeout=10):
        await asyncio.Future()


if __name__ == '__main__':
    asyncio.run(main())
