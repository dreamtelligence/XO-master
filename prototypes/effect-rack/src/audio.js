export function wav(buffer, start = 0, seconds = buffer.duration) {
  const from = Math.floor(start * buffer.sampleRate)
  const frames = Math.min(buffer.length - from, Math.floor(seconds * buffer.sampleRate))
  const channels = Math.min(2, buffer.numberOfChannels), bytes = 44 + frames * channels * 2
  const data = new ArrayBuffer(bytes), view = new DataView(data)
  const string = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
  string(0, 'RIFF'); view.setUint32(4, bytes - 8, true); string(8, 'WAVE'); string(12, 'fmt ')
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, channels, true)
  view.setUint32(24, buffer.sampleRate, true); view.setUint32(28, buffer.sampleRate * channels * 2, true)
  view.setUint16(32, channels * 2, true); view.setUint16(34, 16, true); string(36, 'data'); view.setUint32(40, bytes - 44, true)
  const samples = Array.from({ length: channels }, (_, c) => buffer.getChannelData(c))
  for (let i = 0; i < frames; i++) for (let c = 0; c < channels; c++) {
    const x = Math.max(-1, Math.min(1, samples[c][i + from]))
    view.setInt16(44 + (i * channels + c) * 2, x * (x < 0 ? 32768 : 32767), true)
  }
  return new Blob([data], { type: 'audio/wav' })
}
export function demo(context) {
  const rate = context.sampleRate, result = context.createBuffer(2, rate * 12, rate)
  for (let c = 0; c < 2; c++) {
    const out = result.getChannelData(c)
    for (let i = 0; i < out.length; i++) {
      const t = i / rate, beat = t % .5, note = [220, 261.63, 329.63, 293.66][Math.floor(t / 1.5) % 4]
      const pluck = Math.exp(-beat * 15) * (Math.sin(2 * Math.PI * note * t + c * .06) + .24 * Math.sin(2 * Math.PI * note * 2 * t))
      const kick = Math.sin(2 * Math.PI * (48 * beat + 4 * (1 - Math.exp(-beat * 22)))) * Math.exp(-beat * 28)
      out[i] = (pluck * .24 + kick * .2) * Math.min(1, t * 50, (12 - t) * 20)
    }
  }
  return result
}
export function rms(buffer) {
  const samples = buffer.getChannelData(0)
  let sum = 0
  for (const sample of samples) sum += sample * sample
  return Math.sqrt(sum / samples.length)
}
export function download(blob, name) {
  const url = URL.createObjectURL(blob), link = document.createElement('a')
  link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1500)
}
export async function nativeRender(buffer, chain, start, signal) {
  const response = await fetch('/api/render', { method: 'POST', signal,
    headers: { 'Content-Type': 'audio/wav', 'X-FX-Params': JSON.stringify({ chain }) }, body: wav(buffer, start, 12) })
  if (!response.ok) throw new Error((await response.json()).error || 'Render fehlgeschlagen.')
  return response.blob()
}
