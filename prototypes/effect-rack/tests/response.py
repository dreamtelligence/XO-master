"""Compare the JS display curve with actual native DSP, not a second formula."""
import json
from pathlib import Path
import subprocess
import numpy as np
import pedalboard as pb

cases = []
for rate in [44100, 48000]:
    for effect, values, frequencies in [
        ('HighpassFilter', {'cutoff_frequency_hz': 4000}, [100, 1000, 4000, 10000]),
        ('LowpassFilter', {'cutoff_frequency_hz': 1200}, [100, 1000, 1200, 10000]),
        ('PeakFilter', {'cutoff_frequency_hz': 1800, 'gain_db': 9, 'q': 2}, [100, 1000, 1800, 6000]),
        ('PeakFilter', {'cutoff_frequency_hz': 1000, 'gain_db': -12, 'q': .3}, [100, 500, 1000, 6000]),
    ]:
        for frequency in frequencies:
            times = np.arange(rate) / rate
            signal = (.05 * np.sin(2 * np.pi * frequency * times)).astype('float32')
            output = getattr(pb, effect)(**values)(signal, rate)
            actual = float(20 * np.log10(np.sqrt(np.mean(output[rate // 2:] ** 2)) / np.sqrt(np.mean(signal[rate // 2:] ** 2))))
            cases.append({'step': {'effect': effect, **values}, 'frequency': frequency, 'rate': rate, 'actual': actual})
script = "import {responseDb} from './src/response.js';const cases=JSON.parse(process.argv[1]);console.log(JSON.stringify(cases.map(c=>responseDb(c.step,c.frequency,c.rate))));"
expected = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', script, json.dumps(cases)]))
error = max(abs(case['actual'] - calculated) for case, calculated in zip(cases, expected))
assert error < .05, error
result = {'native_comparisons': len(cases), 'rates': [44100, 48000], 'max_error_db': error}
Path('evidence/response-check.json').write_text(json.dumps(result, indent=2))
print(json.dumps(result, indent=2))
