import { useEffect, useMemo, useRef, useState } from 'react'
import { AudioLines, ArrowDownToLine, ChevronLeft, ChevronRight, Upload, Play, Pause, Power, RotateCcw, Repeat2, Check, SlidersHorizontal, Disc3, Waves, AudioWaveform, Square, FileAudio, ArrowRight, Filter, Gauge, Volume2 } from 'lucide-react'
import { initialChain, modules, panels, nativeIds, applyPreset, presets, studioParams } from './model'
import { demo, download, nativeRender } from './audio'
import { Knob } from './Knob'
import { Scope } from './Scope'
import { ResponseEditor } from './ResponseEditor'
import { NativeStream } from './live'
import './rack.css'
const time = v => `${String(Math.floor(v / 60)).padStart(2, '0')}:${(v % 60).toFixed(1).padStart(4, '0')}`
const defaultStream = (context, destination, handlers) => new NativeStream(context, destination, handlers)
const icons = { filters: Filter, PeakFilter: SlidersHorizontal, Compressor: Gauge, output: Volume2, ChowTape: Disc3, ChowMatrix: AudioWaveform, DragonflyPlate: Waves }

// Controlled chain, change callback and renderer are the studio integration boundary.
export function EffectRack({ value, onChange, onApply, renderAudio = nativeRender, sourceBuffer, sourceName, createStream = defaultStream }) {
  const [ownChain, setOwnChain] = useState(initialChain), supplied = value ?? ownChain
  const chain = useMemo(() => initialChain.map(step => ({ ...step, ...supplied.find(item => item.effect === step.effect) })), [supplied])
  const [active, setActive] = useState('DragonflyPlate'), [preset, setPreset] = useState('Studio space')
  const [audio, setAudio] = useState(null), [name, setName] = useState('Midnight keys · Demo'), [wet, setWet] = useState(null)
  const [wetBlob, setWetBlob] = useState(null), [stamp, setStamp] = useState(''), [start, setStart] = useState(0)
  const [status, setStatus] = useState(''), [busy, setBusy] = useState(false), [plugins, setPlugins] = useState([])
  const [playing, setPlaying] = useState(false), [side, setSide] = useState('wet')
  const [loop, setLoop] = useState(true), [position, setPosition] = useState(0), [volume, setVolume] = useState(.45)
  const [applied, setApplied] = useState(false)
  const engine = useRef(null), input = useRef(null), abort = useRef(null), offset = useRef(0)
  const module = panels.find(panel => panel.id === active) || panels[0]
  const selectedEntries = chain.filter(step => module.effects.includes(step.effect))
  const responseView = active === 'filters' || active === 'PeakFilter'
  const settings = selectedEntries[0], bypassed = selectedEntries.every(step => step.bypass)
  const scopeAudio = useMemo(() => {
    if (!audio) return null
    const frames = Math.min(audio.length - Math.floor(start * audio.sampleRate), 12 * audio.sampleRate)
    const result = new AudioBuffer({ length: frames, numberOfChannels: audio.numberOfChannels, sampleRate: audio.sampleRate })
    for (let c = 0; c < audio.numberOfChannels; c++) result.copyToChannel(audio.getChannelData(c).subarray(Math.floor(start * audio.sampleRate), Math.floor(start * audio.sampleRate) + frames), c)
    return result
  }, [audio, start])
  const signature = JSON.stringify({ chain, start }), fresh = !!wet && stamp === signature
  const ready = chain.filter(s => !s.bypass && nativeIds.has(s.effect)).every(s => plugins.includes(s.effect))
  const update = next => { onChange?.(next); if (!value) setOwnChain(next); setApplied(false); setPreset('Custom') }
  const setParameter = (key, val, effect = active) => update(chain.map(s => s.effect === effect ? { ...s, [key]: val } : s))
  const toggle = effect => update(chain.map(s => s.effect === effect ? { ...s, bypass: !s.bypass } : s))
  const togglePanel = () => update(chain.map(step => module.effects.includes(step.effect) ? { ...step, bypass: !bypassed } : step))
  function getEngine() {
    if (!engine.current) {
      const context = new AudioContext(), analyser = context.createAnalyser(), gain = context.createGain()
      analyser.fftSize = 2048; analyser.smoothingTimeConstant = .82; gain.connect(analyser); analyser.connect(context.destination)
      engine.current = { context, analyser, gain, source: null, at: 0 }
    }
    return engine.current
  }
  function stop(reset = true) {
    const e = engine.current
    if (e?.live) { offset.current = reset ? 0 : e.live.position; e.live.stop(); e.live = null }
    if (reset) offset.current = 0
    setPosition(offset.current); setPlaying(false); setStatus(reset ? 'Gestoppt.' : 'Pausiert.')
  }
  async function play(nextSide = side) {
    if (!audio || !ready) return
    stop(false)
    const e = getEngine(); await e.context.resume(); e.gain.gain.value = volume
    const live = createStream(e.context, e.gain, {
      onEnd: () => { e.live = null; offset.current = 0; setPosition(0); setPlaying(false) },
      onError: message => { setStatus(message); setPlaying(false); e.live = null },
    })
    e.live = live; setBusy(true); setStatus('Echtzeit-Engines werden geöffnet …')
    try {
      await live.start(audio, { start, offset: offset.current, loop, chain, side: nextSide })
      setSide(nextSide); setPlaying(true); setStatus('Echtzeit aktiv. Regler wirken während der Wiedergabe · lokaler Audiopuffer ca. 150 ms.')
    } catch (error) { live.stop(); e.live = null; setStatus(error.name === 'AbortError' ? 'Angehalten.' : error.message) }
    finally { setBusy(false) }
  }
  function chooseSide(next) { if (engine.current?.live) engine.current.live.side = next; setSide(next) }
  useEffect(() => { engine.current?.live?.update(chain) }, [chain])
  useEffect(() => {
    if (!sourceBuffer) return
    stop(); setAudio(sourceBuffer); setName(sourceName || 'Studio-Audio'); setStart(0); setWet(null); setWetBlob(null); setStamp('')
  }, [sourceBuffer, sourceName])
  useEffect(() => {
    if (!sourceBuffer) setAudio(demo(new OfflineAudioContext(2, 48000 * 12, 48000)))
    fetch('/api/capabilities').then(r => { if (!r.ok) throw Error(); return r.json() }).then(r => setPlugins(r.plugins))
      .catch(() => setStatus('Renderdienst nicht erreichbar. Bitte den lokalen Adapter starten.'))
    return () => { abort.current?.abort(); engine.current?.live?.stop(); void engine.current?.context.close(); engine.current = null }
  }, [])
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => {
      const e = engine.current
      if (e?.live) setPosition(e.live.position)
    }, 75)
    return () => clearInterval(timer)
  }, [playing, side, wet, audio, start])
  useEffect(() => {
    const e = engine.current
    if (e) e.gain.gain.setTargetAtTime(volume, e.context.currentTime, .02)
  }, [volume])

  async function load(file) {
    if (!file) return
    if (file.size > 80 * 1024 ** 2) { setStatus('Bitte eine Audiodatei unter 80 MB auswählen.'); return }
    abort.current?.abort(); stop(); setBusy(true); setStatus('Audio wird geladen …')
    try {
      const decoded = await getEngine().context.decodeAudioData(await file.arrayBuffer())
      if (decoded.duration > 900 || decoded.numberOfChannels > 2) throw Error('Bitte höchstens 15 Minuten Mono oder Stereo verwenden.')
      setAudio(decoded); setName(file.name); setWet(null); setWetBlob(null); setStamp(''); setStart(0); setSide('wet'); setStatus('Audio geladen. Play drücken – Regler wirken jetzt live.')
    } catch (e) { setStatus(e.message || 'Diese Audiodatei konnte nicht gelesen werden.') }
    finally { setBusy(false) }
  }
  async function render() {
    stop(); setBusy(true); setStatus('Die lokalen Plugins rendern deinen Ausschnitt …')
    abort.current?.abort(); abort.current = new AbortController()
    try {
      const blob = await renderAudio(audio, chain, start, abort.current.signal)
      const result = await getEngine().context.decodeAudioData(await blob.arrayBuffer())
      setWet(result); setWetBlob(blob); setStamp(signature); setStatus('Variante bereit. Mit A / B vergleichen.'); setSide('wet')
    } catch (e) { if (e.name !== 'AbortError') setStatus(e.message || 'Render fehlgeschlagen.') }
    finally { setBusy(false) }
  }
  function selectPreset(next) { const result = applyPreset(next); update(result); setPreset(next); setActive(panels.find(panel => panel.effects.includes(presets[next].findLast(s => !['HighpassFilter','LowpassFilter'].includes(s.effect))?.effect))?.id || 'filters') }
  function movePreset(dir) { const names = Object.keys(presets), i = Math.max(0, names.indexOf(preset)); selectPreset(names[(i + dir + names.length) % names.length]) }
  function useSettings() {
    if (onApply) onApply(studioParams(chain))
    else download(new Blob([JSON.stringify({ version: 1, tool: 'effects', params: studioParams(chain) }, null, 2)], { type: 'application/json' }), 'dreamtelligence-fx.json')
    setApplied(true)
  }
  return <div className="fx-shell">
    <header className="app-header"><div className="brand"><AudioLines size={25}/><div>Dreamtelligence<span>ARTIST WORKSPACE · EFFECTS</span></div></div><div className="connection"><span/>{plugins.length === 3 ? 'Lokale Engines bereit' : `${plugins.length}/3 Engines verfügbar`}</div><button className="icon-text" disabled={busy} onClick={() => input.current.click()}><Upload size={15}/>Audio laden</button></header>
    <main className="workbench"><div className="workspace-heading"><div><span className="eyebrow">DEIN EFFEKTRACK</span><h1>Ein Sound. Neue Räume.</h1></div><span className="standalone">Isolierte Vorschau <span>01</span></span></div>
      <section className="rack" aria-label="Effektrack"><header className="rack-header"><div className="rack-title"><SlidersHorizontal size={18}/><strong>COLOR / SPACE</strong><span>Native effects rack</span></div><div className="preset-picker"><button aria-label="Vorheriges Preset" onClick={() => movePreset(-1)}><ChevronLeft size={15}/></button><select aria-label="Preset" value={preset} onChange={e => selectPreset(e.target.value)}>{preset === 'Custom' && <option>Custom</option>}{Object.keys(presets).map(n => <option key={n}>{n}</option>)}</select><button aria-label="Nächstes Preset" onClick={() => movePreset(1)}><ChevronRight size={15}/></button></div><button className="icon-only" aria-label="Einstellungen zurücksetzen" onClick={() => selectPreset('Studio space')}><RotateCcw size={15}/></button></header>
        <div className="module-tabs" role="tablist" aria-label="Effekt auswählen">{panels.map((m, i) => { const id = m.id, Icon = icons[id], off = chain.filter(s => m.effects.includes(s.effect)).every(s => s.bypass); return <button role="tab" aria-selected={active === id} key={id} onClick={() => setActive(id)} style={{ '--module-color': m.color }}><span className={off ? 'module-dot off' : 'module-dot'}/><Icon size={17}/><span>{m.name}</span><small>0{i + 1}</small></button> })}</div>
        <div className={`effect-panel ${bypassed ? 'is-bypassed' : ''}`} style={{ '--accent': module.color }}><div className="effect-heading"><div><span className="eyebrow">{module.engine.toUpperCase()}</span><h2>{module.name}<span> / {module.category}</span></h2><p>{module.subtitle}</p></div><button className={`power ${!bypassed ? 'on' : ''}`} aria-label={`${module.name} ein-/ausschalten`} aria-pressed={!bypassed} onClick={togglePanel}><Power size={17}/><span>{bypassed ? 'Bypass' : 'Aktiv'}</span></button></div>
          <div className="visualizer">{responseView ? <ResponseEditor chain={chain} sampleRate={engine.current?.context.sampleRate || audio?.sampleRate || 48000} engine={engine} playing={playing} onEdit={(effect, patch) => update(chain.map(step => step.effect === effect ? { ...step, ...patch } : step))} onSelect={effect => setActive(effect === 'PeakFilter' ? 'PeakFilter' : 'filters')}/> : <><div className="scope-top"><span><i/>QUELLE</span><span><i/>{fresh ? 'VARIANTE' : 'VORSCHAU AUSSTEHEND'}</span><span>{playing ? 'LIVE SPECTRUM / Hz' : 'WAVEFORM / SEKUNDEN'}</span></div><Scope audio={scopeAudio} wet={fresh ? wet : null} engine={engine} playing={playing} chain={chain} active={active}/></>}</div>
          {active === 'filters' ? <div className="filter-panel-controls">{selectedEntries.map(entry => <div className={`filter-unit ${entry.bypass ? 'unit-bypassed' : ''}`} key={entry.effect}>
            <header><span>{modules[entry.effect].name.toUpperCase()}</span><button aria-label={`${modules[entry.effect].name} ein-/ausschalten`} aria-pressed={!entry.bypass} onClick={() => toggle(entry.effect)}><Power size={13}/>{entry.bypass ? 'Aus' : 'An'}</button></header>
            <Knob control={modules[entry.effect].controls[0]} value={entry.cutoff_frequency_hz} onChange={v => setParameter('cutoff_frequency_hz', v, entry.effect)} large/>
            <p>{entry.effect === 'HighpassFilter' ? 'Tiefe Frequenzen entfernen' : 'Hohe Frequenzen zurücknehmen'}</p>
          </div>)}<div className="effect-note"><span className="eyebrow">LOW / HIGH CUT</span><strong>Schlank. Dunkel. Fokussiert.</strong><p>{module.note}</p><span className="engine-tag">Logarithmische Frequenzregler</span></div></div>
          : active === 'output' ? <><div className="output-switches">{selectedEntries.map(entry => <button key={entry.effect} aria-label={`${modules[entry.effect].name} ein-/ausschalten`} aria-pressed={!entry.bypass} onClick={() => toggle(entry.effect)}><Power size={12}/>{modules[entry.effect].name} {entry.bypass ? 'aus' : 'an'}</button>)}</div><div className="controls-row">{selectedEntries.flatMap(entry => modules[entry.effect].controls.map((c, i) => <Knob key={`${entry.effect}-${c[0]}`} control={c} value={entry[c[0]]} onChange={v => setParameter(c[0], v, entry.effect)} large={entry.effect === 'Gain'}/>))}<div className="effect-note"><span className="eyebrow">GAIN STAGING</span><strong>Den Abschluss setzen.</strong><p>{module.note}</p><span className="engine-tag">Abhörpegel bleibt separat</span></div></div></>
          : <div className={`controls-row ${module.controls.length === 4 ? 'four-controls' : ''}`}>{module.controls.map((c, i) => <Knob key={`${active}-${c[0]}`} control={c} value={settings[c[0]]} onChange={v => setParameter(c[0], v)} large={i === 0}/>)}{module.controls.length < 4 && <div className="effect-note"><span className="eyebrow">CHARACTER</span><strong>{active === 'DragonflyPlate' ? 'Luft. Tiefe. Präsenz.' : active === 'ChowMatrix' ? 'Bewegung im Stereo.' : active === 'PeakFilter' ? 'Präzise statt pauschal.' : 'Wärme mit Kontur.'}</strong><p>{module.note}</p><span className="engine-tag">{module.engine} · {module.type || 'VST3'}</span></div>}</div>}
        </div><div className="signal-chain"><span>SIGNALWEG</span><span className="signal-label">IN</span>{panels.map(panel => { const off = chain.filter(step => panel.effects.includes(step.effect)).every(step => step.bypass); return <div className="chain-link" key={panel.id}><ArrowRight size={12}/><button className={off ? 'chain-off' : ''} onClick={() => setActive(panel.id)} aria-label={`${panel.name} öffnen`}><span style={{ background: off ? '#686472' : panel.color }}/>{panel.name}</button></div> })}<ArrowRight size={12}/><span className="signal-label">OUT</span><button className="settings-export" onClick={useSettings}>{applied ? <Check size={13}/> : <ArrowDownToLine size={13}/>}{onApply ? 'Ins Studio übernehmen' : 'Studio-Preset'}</button></div>
      </section>
      <section className="audition" aria-label="Audio und Hörvergleich"><div className="file-strip"><div className="file-icon"><FileAudio size={21}/></div><div className="file-name"><strong>{name}</strong><span>{audio ? `${(audio.sampleRate / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} kHz · ${audio.numberOfChannels === 2 ? 'Stereo' : 'Mono'} · ${time(audio.duration)}` : 'Audio laden'}<span className="local-only">Nur auf deinem Mac</span></span></div><button onClick={() => input.current.click()} disabled={busy}>Datei wechseln<Upload size={13}/></button></div>
        <div className="audition-body"><div className="transport"><button className="play" aria-label={playing ? 'Pausieren' : 'Abspielen'} disabled={!audio || busy} onClick={() => playing ? stop(false) : void play()}>{playing ? <Pause size={19}/> : <Play size={19} fill="currentColor"/>}</button><button className="icon-only" aria-label="Stoppen" onClick={() => stop()}><Square size={14}/></button><span className="clock">{time(position)}</span><button className={`icon-only ${loop ? 'selected' : ''}`} aria-label="Loop" aria-pressed={loop} onClick={() => { setLoop(!loop); if (engine.current?.live) engine.current.live.loop = !loop }}><Repeat2 size={16}/></button></div>
          <div className="ab-switch" role="group" aria-label="Hörvergleich"><button className={side === 'dry' ? 'selected' : ''} onClick={() => chooseSide('dry')}>A <span>Original</span></button><button disabled={!ready || !audio} className={side === 'wet' ? 'selected' : ''} onClick={() => chooseSide('wet')}>B <span>Effekt</span></button></div><span className="live-indicator"><span/>Echtzeit <small>VST3</small></span><label className="monitor">Abhörpegel<input aria-label="Abhörpegel" type="range" min="0" max="1" step=".01" value={volume} onChange={e => setVolume(e.target.valueAsNumber)}/></label></div>
        <div className="render-strip"><div className="region-control"><label htmlFor="region">Ausschnitt <strong>{time(start)}—{time(Math.min(start + 12, audio?.duration ?? 12))}</strong></label><input id="region" type="range" min="0" max={Math.max(0, (audio?.duration ?? 12) - 12)} step=".1" value={start} disabled={!audio || busy || audio.duration <= 12} onChange={e => { stop(); setStart(e.target.valueAsNumber) }}/></div><span className="tail-note">Bis 12 s Loop · WAV mit 5 s Ausklang</span><button className="render-button" disabled={busy || !audio || !ready} onClick={render}>{busy ? 'Rendert …' : fresh ? 'WAV neu erzeugen' : 'WAV erzeugen'}<ArrowRight size={15}/></button><button className="icon-only download-wav" disabled={!fresh || busy} aria-label="WAV herunterladen" title="WAV herunterladen" onClick={() => download(wetBlob, `${name.replace(/\.[^.]+$/, '')}-FX.wav`)}><ArrowDownToLine size={18}/></button></div>
        <div className="status" role="status">{status || 'Play drücken und Regler live ausprobieren. Mit A/B vergleichen oder die Variante als WAV erzeugen.'}</div>
      </section><footer className="app-footer"><span>Dreamtelligence <span>/</span> Sound tools, made yours.</span><span>Lokale VST3-Verarbeitung · Kein Cloud-Upload</span></footer>
    </main><input ref={input} type="file" accept="audio/*,.wav,.aiff,.aif,.mp3,.m4a,.flac" hidden onChange={e => { void load(e.target.files?.[0]); e.target.value = '' }}/>
  </div>
}
