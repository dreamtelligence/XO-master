export const nativeIds = new Set(['ChowTape', 'ChowMatrix', 'DragonflyPlate'])
export const modules = {
  HighpassFilter: { name: 'Hochpass', controls: [['cutoff_frequency_hz', 'Low Cut', 20, 18000, 1, 80, 'Hz']] },
  LowpassFilter: { name: 'Tiefpass', controls: [['cutoff_frequency_hz', 'High Cut', 20, 18000, 1, 12000, 'Hz']] },
  PeakFilter: { name: 'EQ', engine: 'Parametric EQ', color: '#e1b878', type: 'DSP', category: 'TONE', subtitle: 'Platz schaffen. Charakter formen.', note: 'Frequenz, Anhebung oder Absenkung und Bandbreite gezielt einstellen.',
    controls: [['cutoff_frequency_hz', 'Frequenz', 20, 18000, 1, 1000, 'Hz'], ['gain_db', 'Gain', -18, 18, .1, 0, 'dB'], ['q', 'Resonanz Q', .1, 10, .01, .707, 'Q']] },
  Compressor: { name: 'Dynamik', engine: 'Compressor', color: '#9dc9b4', type: 'DSP', category: 'DYNAMICS', subtitle: 'Punch behalten. Spitzen kontrollieren.', note: 'Threshold, Ratio, Attack und Release für Stimmen, Drums und den ganzen Mix.',
    controls: [['threshold_db', 'Threshold', -60, 0, .5, -18, 'dB'], ['ratio', 'Ratio', 1, 20, .1, 2, ':1'], ['attack_ms', 'Attack', .1, 200, .1, 20, 'ms'], ['release_ms', 'Release', 1, 600, 1, 100, 'ms']] },
  ChowTape: { name: 'Tape', engine: 'CHOW Tape', color: '#f7ad67', category: 'SATURATION', subtitle: 'Harmonics & character', note: 'Bandsättigung für die feinen Obertöne und den richtigen Zusammenhalt.',
    controls: [['tape_drive', 'Drive', 0, 1, .01, .54, '%'], ['tape_saturation', 'Sättigung', 0, 1, .01, .64, '%'], ['dry_wet', 'Mix', 0, 100, 1, 70, '%']] },
  ChowMatrix: { name: 'Echo', engine: 'CHOW Matrix', color: '#a69bff', category: 'DELAY', subtitle: 'Space between the notes', note: 'Zwei Echo-Knoten, miteinander im Dialog. Ein rhythmischer Raum.',
    controls: [['time_ms', 'Zeit', 40, 1000, 1, 375, 'ms'], ['feedback_percent', 'Feedback', 0, 70, 1, 40, '%'], ['wet', 'Effektpegel', -36, 0, .5, -10, 'dB']] },
  DragonflyPlate: { name: 'Plate', engine: 'Dragonfly Plate', color: '#eda1db', category: 'REVERB', subtitle: 'Give your sound a place', note: 'Eine Platte für Stimmen, Drums und die kleinen Zwischenräume.',
    controls: [['decay_s', 'Ausklang', .1, 5, .01, 2.4, 's'], ['predelay_ms', 'Predelay', 0, 100, 1, 18, 'ms'], ['wet_level', 'Mix', 0, 100, 1, 32, '%']] },
  Gain: { name: 'Ausgangspegel', controls: [['gain_db', 'Output', -36, 18, .1, 0, 'dB']] },
  Limiter: { name: 'Limiter', controls: [['threshold_db', 'Ceiling', -24, 0, .1, -1, 'dB'], ['release_ms', 'Release', 1, 500, 1, 100, 'ms']] },
}
export const panels = [
  { id: 'filters', name: 'Filter', engine: 'Low / High Cut', color: '#9cbef3', type: 'DSP', category: 'CLEAN & SHAPE', subtitle: 'Nur die Frequenzen, die du willst.', note: 'Der Hochpass entfernt tiefe Anteile. Der Tiefpass nimmt Höhen zurück. Beide Filter lassen sich unabhängig schalten.', effects: ['HighpassFilter', 'LowpassFilter'] },
  ...['PeakFilter','Compressor','ChowTape','ChowMatrix','DragonflyPlate'].map(id => ({ id, ...modules[id], effects: [id] })),
  { id: 'output', name: 'Output', engine: 'Gain / Limiter', color: '#c8b1ef', type: 'DSP', category: 'FINAL LEVEL', subtitle: 'Dein Pegel. Deine Kontrolle.', note: 'Ausgangspegel vor dem Limiter. Der Ceiling-Wert begrenzt Sample-Peaks; das ist kein True-Peak-Limiter.', effects: ['Gain', 'Limiter'] },
]
export const initialChain = Object.entries(modules).map(([effect, m]) => Object.fromEntries([
  ['effect', effect], ['bypass', !['DragonflyPlate', 'Gain', 'Limiter'].includes(effect)], ...m.controls.map(([key, , , , , value]) => [key, value]),
]))
export const presets = {
  'Studio space': [{ effect: 'DragonflyPlate', decay_s: 2.4, predelay_ms: 18, wet_level: 32 }],
  'Vocal air': [{ effect: 'HighpassFilter', cutoff_frequency_hz: 85 }, { effect: 'DragonflyPlate', decay_s: 2.4, predelay_ms: 18, wet_level: 32 }],
  'After hours': [{ effect: 'ChowTape', tape_drive: .62, tape_saturation: .7, dry_wet: 45 }, { effect: 'ChowMatrix', time_ms: 375, feedback_percent: 38, wet: -14 }, { effect: 'DragonflyPlate', decay_s: 3.6, predelay_ms: 24, wet_level: 24 }],
  'Dub space': [{ effect: 'HighpassFilter', cutoff_frequency_hz: 100 }, { effect: 'LowpassFilter', cutoff_frequency_hz: 6500 }, { effect: 'ChowMatrix', time_ms: 480, feedback_percent: 62, wet: -8 }, { effect: 'DragonflyPlate', decay_s: 2.8, predelay_ms: 30, wet_level: 18 }],
  'Warm & close': [{ effect: 'ChowTape', tape_drive: .45, tape_saturation: .58, dry_wet: 65 }, { effect: 'DragonflyPlate', decay_s: .7, predelay_ms: 5, wet_level: 16 }],
  'Telephone': [{ effect: 'HighpassFilter', cutoff_frequency_hz: 420 }, { effect: 'LowpassFilter', cutoff_frequency_hz: 2800 }, { effect: 'PeakFilter', cutoff_frequency_hz: 1300, gain_db: 4, q: 1.2 }],
  'Drum punch': [{ effect: 'HighpassFilter', cutoff_frequency_hz: 35 }, { effect: 'Compressor', threshold_db: -20, ratio: 4, attack_ms: 25, release_ms: 90 }, { effect: 'ChowTape', tape_drive: .42, tape_saturation: .48, dry_wet: 40 }],
  'Clean': [],
}
export function applyPreset(name) {
  return initialChain.map(step => ({ ...step, bypass: !['Gain','Limiter'].includes(step.effect), ...presets[name].find(next => next.effect === step.effect),
    ...(presets[name].some(next => next.effect === step.effect) ? { bypass: false } : {}) }))
}
export function studioParams(chain) { return { chain: chain.map(step => ({ ...step })), tail: 5 } }
