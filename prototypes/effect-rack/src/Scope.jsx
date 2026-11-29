import { useEffect, useRef } from 'react'
export function Scope({ audio, wet, engine, playing }) {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current, ctx = canvas.getContext('2d')
    let frame
    const draw = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight, ratio = window.devicePixelRatio || 1
      if (canvas.width !== w * ratio || canvas.height !== h * ratio) { canvas.width = w * ratio; canvas.height = h * ratio }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, w, h)
      const left = 32, right = w - 24, mid = h * .48, duration = Math.max(audio?.duration || 12, wet?.duration || 0)
      ctx.font = '10px ui-monospace, monospace'; ctx.fillStyle = '#b2a5bf'
      for (let i = 0; i < 8; i++) {
        const x = left + (right - left) * i / 7
        ctx.strokeStyle = '#39323f'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x, h - 27); ctx.stroke()
        const label = playing ? ['20', '50', '100', '250', '1k', '4k', '10k', '20k'][i] : `${(duration * i / 7).toFixed(1)}s`
        ctx.fillText(label, x - 8, h - 10)
      }
      for (let i = -2; i <= 2; i++) { ctx.strokeStyle = '#332d3b'; ctx.beginPath(); ctx.moveTo(left, mid + i * h * .15); ctx.lineTo(right, mid + i * h * .15); ctx.stroke() }
      const live = playing && engine.current?.analyser
      if (live) {
        const values = new Uint8Array(live.frequencyBinCount); live.getByteFrequencyData(values)
        ctx.beginPath(); ctx.moveTo(left, h - 28)
        for (let i = 0; i < 320; i++) {
          const freq = 20 * (1000 ** (i / 319)), index = Math.min(values.length - 1, Math.round(freq / (engine.current.context.sampleRate / live.fftSize)))
          ctx.lineTo(left + (right - left) * i / 319, h - 28 - (values[index] / 255) * (h - 48))
        }
        ctx.strokeStyle = '#f3af8d'; ctx.lineWidth = 2; ctx.stroke(); ctx.lineTo(right, h - 28); ctx.closePath(); ctx.fillStyle = '#dc8be52b'; ctx.fill()
      } else if (audio) {
        for (const [buffer, color, sign] of [[audio, '#bc95fc', -1], [wet, '#f4a677', 1]]) {
          if (!buffer) continue
          const data = buffer.getChannelData(0), bins = Math.min(750, Math.floor(right - left)), hop = Math.max(1, Math.floor(duration * buffer.sampleRate / bins))
          ctx.beginPath(); ctx.moveTo(left, mid)
          for (let i = 0; i < bins; i++) {
            let value = 0
            for (let j = 0; j < hop; j += Math.max(1, Math.floor(hop / 48))) if (i * hop + j < data.length) value = Math.max(value, Math.abs(data[i * hop + j]))
            ctx.lineTo(left + i / (bins - 1) * (right - left), mid + sign * Math.pow(value, .5) * h * .43)
          }
          ctx.lineTo(right, mid); ctx.closePath(); ctx.fillStyle = color + '30'; ctx.fill(); ctx.strokeStyle = color + 'c0'; ctx.lineWidth = 1; ctx.stroke()
        }
      }
      if (playing) frame = requestAnimationFrame(draw)
    }
    draw(); const observer = new ResizeObserver(() => { if (!playing) draw() }); observer.observe(canvas)
    return () => { cancelAnimationFrame(frame); observer.disconnect() }
  }, [audio, wet, playing, engine])
  return <canvas className="scope" ref={ref} role="img" aria-label={playing ? 'Echtes Live-Frequenzspektrum des abgehörten Signals' : 'Wellenformen von Quelle und Ergebnis auf derselben Zeitachse'}/>
}
