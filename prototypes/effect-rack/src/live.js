// Native VST3 blocks travel only over the loopback adapter. No file is uploaded to a cloud.
export class NativeStream {
  constructor(context, destination, { onEnd, onError }) {
    this.context = context; this.destination = destination; this.onEnd = onEnd; this.onError = onError
    this.nodes = new Set(); this.pending = 0; this.nextAt = 0; this.begins = 0; this.closed = false
    this.side = 'wet'; this.loop = true; this.lastChain = ''; this.samples = 2048
  }
  get position() {
    if (!this.begins) return this.offset || 0
    const elapsed = this.offset + Math.max(0, this.context.currentTime - this.begins)
    return this.loop ? elapsed % this.duration : Math.min(this.duration + 5, elapsed)
  }
  async start(audio, { start, offset = 0, loop, chain, side }) {
    this.rate = this.context.sampleRate; this.duration = Math.min(12, audio.duration - start)
    if (audio.sampleRate !== this.rate) {
      const offline = new OfflineAudioContext(2, Math.ceil(this.duration * this.rate), this.rate)
      const source = offline.createBufferSource(); source.buffer = audio; source.connect(offline.destination); source.start(0, start, this.duration)
      audio = await offline.startRendering(); start = 0
    }
    if (this.closed) throw new DOMException('Wiedergabe beendet.', 'AbortError')
    this.audio = audio
    this.channels = [audio.getChannelData(0), audio.getChannelData(Math.min(1, audio.numberOfChannels - 1))]
    this.offset = offset % this.duration; this.cursor = Math.floor((start + this.offset) * audio.sampleRate)
    this.from = Math.floor(start * audio.sampleRate); this.to = Math.min(audio.length, this.from + Math.round(this.duration * audio.sampleRate))
    this.loop = loop; this.side = side
    const url = new URL('/api/live', location.href); url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const socket = new WebSocket(url); socket.binaryType = 'arraybuffer'; this.socket = socket
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { reject(Error('Echtzeitdienst nicht erreichbar.')); this.stop() }, 12000)
      socket.onopen = () => { this.lastChain = JSON.stringify(chain); socket.send(JSON.stringify({ rate: this.rate, chain })) }
      socket.onmessage = event => {
        if (typeof event.data === 'string') {
          const info = JSON.parse(event.data)
          if (info.ready) { clearTimeout(timeout); this.samples = info.block; this.timer = setInterval(() => this.pump(), 12); this.pump(); resolve() }
        } else this.receive(event.data)
      }
      socket.onerror = () => { clearTimeout(timeout); reject(Error('Echtzeitverbindung fehlgeschlagen.')) }
      socket.onclose = () => { clearTimeout(timeout); reject(new DOMException('Wiedergabe beendet.', 'AbortError')); if (!this.closed) { this.stop(); this.onError('Echtzeitverbindung beendet. Bitte Play erneut drücken.') } }
    })
  }
  update(chain) {
    this.wantChain = JSON.stringify(chain)
  }
  pump() {
    if (this.closed || this.socket.readyState !== WebSocket.OPEN) return
    if (this.wantChain && this.wantChain !== this.lastChain) { this.socket.send('{"chain":' + this.wantChain + '}'); this.lastChain = this.wantChain }
    const seconds = this.samples / this.rate
    while (this.pending < 3 && Math.max(0, this.nextAt - this.context.currentTime) + this.pending * seconds < .1) {
      if (!this.loop && this.cursor >= this.to + this.rate * 5) { if (!this.pending && this.context.currentTime >= this.nextAt) { this.stop(); this.onEnd() } return }
      const data = new Float32Array(this.samples * 2)
      for (let i = 0; i < this.samples; i++) {
        if (this.cursor >= this.to && this.loop) this.cursor = this.from
        if (this.cursor < this.to) for (let c = 0; c < 2; c++) data[c * this.samples + i] = this.channels[c][this.cursor] || 0
        this.cursor++
      }
      this.pending++; this.socket.send(data.buffer)
    }
  }
  receive(packet) {
    if (this.closed) return
    this.pending--
    const data = new Float32Array(packet)
    if (data.length !== this.samples * 4) { this.onError('Ungültiger Audioblock.'); this.stop(); return }
    const buffer = this.context.createBuffer(2, this.samples, this.rate), offset = this.side === 'wet' ? this.samples * 2 : 0
    for (let c = 0; c < 2; c++) buffer.copyToChannel(data.subarray(offset + c * this.samples, offset + (c + 1) * this.samples), c)
    const source = this.context.createBufferSource(); source.buffer = buffer; source.connect(this.destination)
    const when = Math.max(this.context.currentTime + .025, this.nextAt)
    if (!this.begins) this.begins = when
    source.onended = () => { this.nodes.delete(source); source.disconnect(); this.pump() }
    this.nodes.add(source); source.start(when); this.nextAt = when + buffer.duration; this.pump()
  }
  stop() {
    this.closed = true; clearInterval(this.timer)
    for (const node of this.nodes) { node.onended = null; try { node.stop() } catch {} node.disconnect() }
    this.nodes.clear(); this.socket?.close()
  }
}
