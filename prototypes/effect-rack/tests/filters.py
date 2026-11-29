"""DSP measurements for filters, EQ, dynamics, output and studio parameter compatibility."""
import json
import subprocess
import sys
from pathlib import Path
import numpy as np
import pedalboard as pb
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from stream import configure
from server import installed
from audio_core import engines

rate = 48000
t = np.arange(rate) / rate
signal = np.stack([.25 * np.sin(2 * np.pi * 1000 * t)] * 2).astype('float32')
def level(audio):
    return float(np.sqrt(np.mean(audio[:, rate // 2:] ** 2)))
def render(step, source=signal):
    board = configure([step], {}, {})
    return board(source, rate)
baseline = level(signal)
measurements = {}
for name, params in [('LowpassFilter', {'cutoff_frequency_hz': 100}), ('HighpassFilter', {'cutoff_frequency_hz': 5000})]:
    ratio = level(render({'effect': name, **params})) / baseline
    assert ratio < .25, (name, ratio)
    measurements[name + '_attenuation_db'] = float(20 * np.log10(ratio))
gain = level(render({'effect': 'Gain', 'gain_db': -6})) / baseline
assert abs(20 * np.log10(gain) + 6) < .01
measurements['gain_db'] = float(20 * np.log10(gain))
eq = level(render({'effect': 'PeakFilter', 'cutoff_frequency_hz': 1000, 'gain_db': 6, 'q': 1})) / baseline
assert abs(20 * np.log10(eq) - 6) < .1
measurements['eq_boost_db'] = float(20 * np.log10(eq))
comp = level(render({'effect': 'Compressor', 'threshold_db': -24, 'ratio': 4, 'attack_ms': 10, 'release_ms': 100})) / baseline
assert comp < .6
measurements['compressor_ratio_of_rms'] = comp
limited = render({'effect': 'Limiter', 'threshold_db': -1, 'release_ms': 100}, signal * 8)
peak = float(np.max(np.abs(limited[:, rate // 2:])))
assert peak <= .9
measurements['limiter_peak'] = peak
catalog = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import {initialChain,presets,applyPreset} from './src/model.js'; console.log(JSON.stringify({initialChain, presets:Object.fromEntries(Object.keys(presets).map(name=>[name,applyPreset(name)]))}))"]))
plugins = installed()
for chain in [catalog['initialChain'], *catalog['presets'].values()]:
    engines.effect_chain({'chain': chain, 'tail': 5}, plugins)
assert len(catalog['initialChain']) == 9
try:
    configure([{'effect': 'Gain'}, {'effect': 'Gain'}], {}, {})
    raise AssertionError('Duplicate streaming instances accepted')
except ValueError:
    pass
measurements['presets_validated'] = len(catalog['presets'])
measurements['studio_effect_ids'] = [s['effect'] for s in catalog['initialChain']]
Path('evidence/filter-check.json').write_text(json.dumps(measurements, indent=2))
print(json.dumps(measurements, indent=2))
