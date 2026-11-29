"""Run against stream.py; generated signals only, no user files."""
import asyncio
import json
from pathlib import Path
import sys
import time
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / '.runtime'))
import numpy as np
from websockets.asyncio.client import connect
from websockets.exceptions import InvalidStatus

CHAIN = [
 {'effect': 'ChowTape', 'bypass': True, 'tape_drive': .54, 'tape_saturation': .64, 'dry_wet': 70},
 {'effect': 'ChowMatrix', 'bypass': True, 'time_ms': 375, 'feedback_percent': 40, 'wet': -10},
 {'effect': 'DragonflyPlate', 'bypass': False, 'wet_level': 65, 'decay_s': 2.4, 'predelay_ms': 18},
]

async def main():
    try:
        async with connect('ws://127.0.0.1:8782/api/live', origin='https://example.com'):
            raise AssertionError('Foreign origin accepted')
    except InvalidStatus:
        pass
    async with connect('ws://127.0.0.1:8782/api/live', origin='http://localhost:8780', compression=None) as socket:
        await socket.send(json.dumps({'rate': 48000, 'chain': CHAIN}))
        assert json.loads(await socket.recv())['ready']
        phase = 0
        async def block():
            nonlocal phase
            t = (np.arange(2048) + phase) / 48000; phase += 2048
            mono = (.2 * np.sin(2 * np.pi * 220 * t) * np.exp(-(t % .5) * 15)).astype('<f4')
            dry = np.stack([mono, mono * .9])
            await socket.send(dry.tobytes())
            output = np.frombuffer(await socket.recv(), dtype='<f4').reshape(4, 2048)
            assert np.isfinite(output).all()
            assert np.array_equal(output[:2], dry)
            return float(np.sqrt(np.mean((output[2:] - dry) ** 2)))
        rendered = [await block() for _ in range(35)]
        assert max(rendered) > .005, 'Plugin did not change audio'
        CHAIN[2]['wet_level'] = 0
        await socket.send(json.dumps({'chain': CHAIN}))
        dry_diffs = [await block() for _ in range(8)]
        assert max(dry_diffs) < .0001, ('Live mix update did not reach DSP', dry_diffs)
        CHAIN[0]['bypass'] = False; CHAIN[1]['bypass'] = False; CHAIN[2]['wet_level'] = 25
        await socket.send(json.dumps({'chain': CHAIN}))
        await block()
        start = time.perf_counter()
        all_diffs = [await block() for _ in range(100)]
        elapsed = time.perf_counter() - start
        assert max(all_diffs) > .005
        assert elapsed < 100 * 2048 / 48000, 'Processing slower than realtime'
        report = {'origin_guard': 'passed', 'blocks': 144, 'finite_stereo': True,
          'plate_changes_signal': max(rendered), 'live_mix_zero_max_difference': max(dry_diffs),
          'three_plugins_seconds': elapsed, 'audio_seconds_processed': 100 * 2048 / 48000,
          'speed_vs_realtime': (100 * 2048 / 48000) / elapsed}
        Path('evidence/realtime-check.json').write_text(json.dumps(report, indent=2))
        print(json.dumps(report, indent=2))
if __name__ == '__main__':
    asyncio.run(main())
