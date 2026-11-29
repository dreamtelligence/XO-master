import { useRef } from 'react'

export function Knob({ control, value, onChange, large = false }) {
  const [key, label, min, max, step, fallback, unit] = control
  const drag = useRef(null), canvas = useRef(null)
  const logarithmic = unit === 'Hz'
  const percent = logarithmic ? Math.log(value / min) / Math.log(max / min) : (value - min) / (max - min)
  const fromPosition = x => logarithmic ? min * (max / min) ** x : min + x * (max - min)
  const set = v => Number.isFinite(v) && onChange(Number(Math.max(min, Math.min(max, Math.round(v / step) * step)).toFixed(3)))
  const displayed = unit === '%' && max === 1 ? Math.round(value * 100) : value
  const draw = element => {
    canvas.current = element
    if (!element) return
    const ctx = element.getContext('2d'), size = 240
    ctx.clearRect(0, 0, size, size)
    ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.strokeStyle = '#393740'
    ctx.beginPath(); ctx.arc(120, 120, 109, Math.PI * .75, Math.PI * 2.25); ctx.stroke()
    ctx.strokeStyle = getComputedStyle(element).getPropertyValue('--accent') || '#e6aff0'
    ctx.beginPath(); ctx.arc(120, 120, 109, Math.PI * .75, Math.PI * (.75 + 1.5 * percent)); ctx.stroke()
    const a = Math.PI * (.75 + 1.5 * percent)
    ctx.strokeStyle = '#f3eaff'; ctx.lineWidth = 4
    ctx.beginPath(); ctx.moveTo(120 + Math.cos(a) * 65, 120 + Math.sin(a) * 65); ctx.lineTo(120 + Math.cos(a) * 84, 120 + Math.sin(a) * 84); ctx.stroke()
  }
  return <div className={`knob ${large ? 'knob-large' : ''}`}>
    <label htmlFor={`dial-${label}`}>{label}</label>
    <div className="knob-face">
      <img src="/assets/knob.png" alt="" draggable="false" />
      <canvas ref={draw} width="240" height="240" aria-hidden="true" />
      <input id={`dial-${label}`} type="range" min={logarithmic ? 0 : min} max={logarithmic ? 1 : max} step={logarithmic ? .005 : step} value={logarithmic ? percent : value} aria-label={label}
        aria-valuetext={`${displayed} ${unit}`} onChange={e => set(logarithmic ? fromPosition(e.target.valueAsNumber) : e.target.valueAsNumber)}
        onDoubleClick={() => set(fallback)}
        onPointerDown={e => { e.preventDefault(); e.currentTarget.focus(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { y: e.clientY, value, percent } }}
        onPointerMove={e => { if (drag.current) set(logarithmic ? fromPosition(Math.max(0, Math.min(1, drag.current.percent + (drag.current.y - e.clientY) / 180))) : drag.current.value + (drag.current.y - e.clientY) / 180 * (max - min)) }}
        onPointerUp={() => { drag.current = null }} onLostPointerCapture={() => { drag.current = null }} />
    </div>
    <div className="knob-value"><input aria-label={`${label} numerisch`} type="number" min={unit === '%' && max === 1 ? min * 100 : min} max={unit === '%' && max === 1 ? 100 : max} step={unit === '%' && max === 1 ? 1 : step} value={displayed} onChange={e => { if (e.target.value !== '') set(e.target.valueAsNumber / (unit === '%' && max === 1 ? 100 : 1)) }} /><span>{unit}</span></div>
  </div>
}
