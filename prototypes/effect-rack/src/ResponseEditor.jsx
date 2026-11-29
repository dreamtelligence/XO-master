import { useEffect, useMemo, useRef, useState } from 'react'
import { bandColors, bandNames, clamp, coefficients, magnitudeDb, nodeEdit, responseIds, responseDb } from './response'

const hz = value => value >= 1000 ? `${(value / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })} kHz` : `${Math.round(value)} Hz`
export function ResponseEditor({ chain, sampleRate, engine, playing, onEdit, onSelect }) {
  const canvas = useRef(null), box = useRef(null), drag = useRef(null)
  const [size, setSize] = useState({ width: 900, height: 240 }), [selected, setSelected] = useState('PeakFilter')
  const bands = responseIds.map(id => chain.find(step => step.effect === id))
  const current = bands.find(step => step.effect === selected)
  const plot = { left: 38, top: 21, width: Math.max(1, size.width - 74), height: Math.max(1, size.height - 50) }
  const x = frequency => plot.left + Math.log(frequency / 20) / Math.log(1000) * plot.width
  const y = db => plot.top + (18 - clamp(db, -36, 18)) / 54 * plot.height
  const curves = useMemo(() => {
    const filters = bands.map(step => coefficients(step, sampleRate))
    const individual = filters.map(filter => Array.from({ length: 480 }, (_, i) => magnitudeDb(filter, 20 * 1000 ** (i / 479), sampleRate)))
    const total = individual[0].map((_, i) => individual.reduce((sum, curve, j) => sum + (bands[j].bypass ? 0 : curve[i]), 0))
    return { individual, total }
  }, [chain, sampleRate])
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }))
    observer.observe(box.current); return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const node = canvas.current, ctx = node.getContext('2d'), dpr = window.devicePixelRatio || 1
    node.width = Math.round(size.width * dpr); node.height = Math.round(size.height * dpr)
    const analyser = engine.current?.analyser, spectrum = analyser ? new Float32Array(analyser.frequencyBinCount) : null
    let frame
    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, size.width, size.height)
      ctx.font = '10px ui-monospace, monospace'; ctx.lineWidth = 1
      const ticks = size.width < 550 ? [20, 100, 1000, 10000, 20000] : [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]
      for (const f of ticks) {
        const px = x(f); ctx.strokeStyle = '#39313f'; ctx.beginPath(); ctx.moveTo(px, plot.top); ctx.lineTo(px, plot.top + plot.height); ctx.stroke()
        ctx.fillStyle = '#b6a5c2'; ctx.fillText(f >= 1000 ? `${f / 1000}k` : String(f), clamp(px - 10, 1, size.width - 29), size.height - 10)
      }
      for (const db of [-36, -24, -12, 0, 12, 18]) {
        ctx.strokeStyle = db === 0 ? '#756079' : '#39313f'; ctx.beginPath(); ctx.moveTo(plot.left, y(db)); ctx.lineTo(plot.left + plot.width, y(db)); ctx.stroke()
        ctx.fillStyle = db === 0 ? '#ead8ed' : '#a18da9'; ctx.fillText(db > 0 ? `+${db}` : String(db), 5, y(db) + 3)
      }
      ctx.fillStyle = '#9983a3'; ctx.fillText('dB', 4, 11)
      if (playing && analyser && spectrum) {
        analyser.getFloatFrequencyData(spectrum); ctx.save(); ctx.beginPath(); ctx.rect(plot.left, plot.top, plot.width, plot.height); ctx.clip()
        ctx.beginPath(); ctx.moveTo(plot.left, plot.top + plot.height)
        for (let i = 0; i < 350; i++) {
          const f = 20 * 1000 ** (i / 349), bin = clamp(Math.round(f * analyser.fftSize / sampleRate), 0, spectrum.length - 1)
          const py = plot.top + (1 - (clamp(spectrum[bin], -90, 0) + 90) / 90) * plot.height
          ctx.lineTo(x(f), py)
        }
        ctx.lineTo(plot.left + plot.width, plot.top + plot.height); ctx.closePath(); ctx.fillStyle = '#b4a0b337'; ctx.fill(); ctx.strokeStyle = '#b4a0b36a'; ctx.stroke(); ctx.restore()
        ctx.fillStyle = '#998ba2'; for (const db of [0, -30, -60, -90]) ctx.fillText(String(db), size.width - 28, plot.top + (-db / 90) * plot.height + 3)
      }
      ctx.save(); ctx.beginPath(); ctx.rect(plot.left, plot.top, plot.width, plot.height); ctx.clip()
      const path = values => { ctx.beginPath(); for (let i = 0; i < values.length; i++) { const px = plot.left + i / (values.length - 1) * plot.width; if (!i) ctx.moveTo(px, y(values[i])); else ctx.lineTo(px, y(values[i])) } }
      bands.forEach((band, i) => { path(curves.individual[i]); ctx.lineWidth = 1; ctx.strokeStyle = bandColors[band.effect] + (band.bypass ? '35' : '85'); ctx.setLineDash(band.bypass ? [3, 5] : []); ctx.stroke() })
      ctx.setLineDash([]); path(curves.total); ctx.lineWidth = 2.4; ctx.strokeStyle = '#f4b870'; ctx.stroke()
      ctx.lineTo(plot.left + plot.width, y(0)); ctx.lineTo(plot.left, y(0)); ctx.closePath(); ctx.fillStyle = '#e5ae6011'; ctx.fill(); ctx.restore()
      if (playing) frame = requestAnimationFrame(draw)
    }
    draw(); return () => cancelAnimationFrame(frame)
  }, [curves, size, sampleRate, playing, engine])
  const select = effect => { setSelected(effect); onSelect(effect) }
  function move(event) {
    if (!drag.current) return
    const rect = box.current.getBoundingClientRect()
    onEdit(drag.current.effect, nodeEdit(drag.current.effect, event.clientX - rect.left, event.clientY - rect.top, plot, drag.current, event.shiftKey))
  }
  return <div className="response-editor">
    <div className="response-legend"><span>Frequenzgang <strong>Filter + EQ</strong></span><span>Grau: Abhörspektrum · rechte Skala dBFS</span></div>
    <div className="response-plot" ref={box}>
      <canvas ref={canvas} role="img" aria-label="Berechneter Frequenzgang von Hochpass, EQ und Tiefpass mit Live-Spektrum"/>
      {bands.map((band, index) => <button key={band.effect} type="button" role="slider" tabIndex={0}
        className={`eq-point ${band.bypass ? 'band-bypassed' : ''} ${selected === band.effect ? 'band-selected' : ''}`}
        style={{ left: x(band.cutoff_frequency_hz), top: y(band.effect === 'PeakFilter' ? band.gain_db : responseDb(band, band.cutoff_frequency_hz, sampleRate)), '--band-color': bandColors[band.effect] }}
        aria-label={`${bandNames[band.effect]} Kurvenpunkt`} aria-valuemin={20} aria-valuemax={18000} aria-valuenow={band.cutoff_frequency_hz}
        aria-valuetext={`${hz(band.cutoff_frequency_hz)}${band.effect === 'PeakFilter' ? `, ${band.gain_db} dB, Q ${band.q}` : ''}, ${band.bypass ? 'Bypass' : 'aktiv'}`}
        title={`${bandNames[band.effect]} · ziehen${band.effect === 'PeakFilter' ? ' · Shift + ziehen: Q' : ''} · Doppelklick: Bypass`}
        onPointerDown={event => { if (event.button !== 0) return; event.preventDefault(); event.currentTarget.focus(); event.currentTarget.setPointerCapture(event.pointerId); select(band.effect); const rect = box.current.getBoundingClientRect(); drag.current = { effect: band.effect, q: band.q || 1, y: event.clientY - rect.top }; onEdit(band.effect, { bypass: false }) }}
        onPointerMove={move} onPointerUp={() => { drag.current = null }} onLostPointerCapture={() => { drag.current = null }}
        onDoubleClick={() => { select(band.effect); onEdit(band.effect, { bypass: !band.bypass }) }}
        onFocus={() => setSelected(band.effect)}
        onKeyDown={event => {
          const patch = { bypass: false }, increment = event.shiftKey ? 1 / 120 : 1 / 24
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') patch.cutoff_frequency_hz = Math.round(clamp(band.cutoff_frequency_hz * 2 ** (event.key === 'ArrowLeft' ? -increment : increment), 20, 18000))
          else if (band.effect === 'PeakFilter' && ['ArrowUp','ArrowDown'].includes(event.key)) patch.gain_db = Math.round(clamp(band.gain_db + (event.key === 'ArrowUp' ? .5 : -.5), -18, 18) * 10) / 10
          else if (band.effect === 'PeakFilter' && ['+','-'].includes(event.key)) patch.q = Math.round(clamp(band.q * (event.key === '+' ? 1.1 : 1 / 1.1), .1, 10) * 100) / 100
          else if (event.key === 'Enter' || event.key === ' ') patch.bypass = !band.bypass
          else return
          event.preventDefault(); select(band.effect); onEdit(band.effect, patch)
        }}>{index + 1}</button>)}
    </div>
    <div className="response-footer"><div className="response-bands">{bands.map((band, index) => <button key={band.effect} aria-pressed={!band.bypass} style={{ '--band-color': bandColors[band.effect] }} onClick={() => { select(band.effect); onEdit(band.effect, { bypass: !band.bypass }) }}>{index + 1} · {bandNames[band.effect]}</button>)}</div>
      <span className="response-readout">{hz(current.cutoff_frequency_hz)} · {current.effect === 'PeakFilter' ? `${current.gain_db > 0 ? '+' : ''}${current.gain_db} dB · Q ${current.q}` : '6 dB/Okt'}</span></div>
    <div className="response-help">Punkte ziehen: Frequenz / Gain · Shift + EQ-Punkt ziehen: Q · Doppelklick: Bypass</div>
  </div>
}
