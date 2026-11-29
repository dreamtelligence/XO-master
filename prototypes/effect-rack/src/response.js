// First-order cuts and RBJ peaking EQ, matching the studio's Pedalboard/JUCE filters.
export const responseIds = ['HighpassFilter', 'PeakFilter', 'LowpassFilter']
export const bandNames = { HighpassFilter: 'Low Cut', PeakFilter: 'EQ', LowpassFilter: 'High Cut' }
export const bandColors = { HighpassFilter: '#a3c5f5', PeakFilter: '#e5bc7c', LowpassFilter: '#c7a2ee' }
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
export function coefficients(step, rate) {
  const cutoff = clamp(step.cutoff_frequency_hz, .01, rate / 2 - 100)
  if (step.effect !== 'PeakFilter') {
    const n = Math.tan(Math.PI * cutoff / rate)
    return step.effect === 'HighpassFilter' ? [[1, -1], [1 + n, n - 1]] : [[n, n], [1 + n, n - 1]]
  }
  const a = 10 ** (step.gain_db / 40), angle = 2 * Math.PI * cutoff / rate
  const alpha = Math.sin(angle) / (2 * step.q), c = -2 * Math.cos(angle)
  return [[1 + alpha * a, c, 1 - alpha * a], [1 + alpha / a, c, 1 - alpha / a]]
}
export function magnitudeDb(coefficients, frequency, rate) {
  const angle = -2 * Math.PI * frequency / rate
  const power = terms => {
    let re = 0, im = 0
    for (let i = 0; i < terms.length; i++) { re += terms[i] * Math.cos(angle * i); im += terms[i] * Math.sin(angle * i) }
    return re * re + im * im
  }
  return 10 * Math.log10(Math.max(1e-20, power(coefficients[0])) / Math.max(1e-20, power(coefficients[1])))
}
export function responseDb(step, frequency, rate) { return magnitudeDb(coefficients(step, rate), frequency, rate) }
export function nodeEdit(effect, x, y, plot, origin, shift) {
  const frequency = Math.round(clamp(20 * 1000 ** ((x - plot.left) / plot.width), 20, 18000))
  const patch = { cutoff_frequency_hz: frequency, bypass: false }
  if (effect === 'PeakFilter') {
    if (shift) patch.q = Math.round(clamp(origin.q * 2 ** ((origin.y - y) / 80), .1, 10) * 100) / 100
    else patch.gain_db = Math.round(clamp(18 - (y - plot.top) / plot.height * 54, -18, 18) * 10) / 10
  }
  return patch
}
