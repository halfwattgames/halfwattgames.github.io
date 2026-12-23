// Recorded sounds, music and Sol's voice. Nothing is loaded until the visitor's first click.
export class Sound {
  constructor(base = 'audio/') { this.base = base; this.buf = {}; this.on = true; this.level = 0; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ready; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return this.ready = Promise.resolve();
    const c = this.ctx = new C(); this.master = c.createGain(); this.master.gain.value = this.on ? 1 : 0; const lim = c.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 6; this.master.connect(lim).connect(c.destination);
    this.fx = c.createGain(); this.fx.connect(this.master); this.mus = c.createGain(); this.mus.gain.value = 0; this.mus.connect(this.master); this.amb = c.createGain(); this.amb.gain.value = 0; this.amb.connect(this.master);
    this.vox = c.createGain(); this.vox.gain.value = 1.15; this.an = c.createAnalyser(); this.an.fftSize = 512; this.wave = new Uint8Array(512); this.vox.connect(this.an); this.vox.connect(this.master);
    this.map = fetch(this.base + 'fx.json').then(r => r.json()).catch(() => ({})); this.ready = Promise.all([this.load('fx'), this.map]).then(([b, m]) => { if (b && m.waves) { this.loop(b, this.amb, 24, m.waves[0] + .5); this.amb.gain.linearRampToValueAtTime(.34, c.currentTime + 2.5); } }); this.load('music').then(b => b && this.loop(b, this.mus, 22.857)); return this.ready;
  }
  async load(n) { if (n in this.buf) return this.buf[n]; return this.buf[n] = fetch(this.base + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(a => this.ctx.decodeAudioData(a)).then(b => this.buf[n] = b).catch(() => this.buf[n] = null); }
  preload(list) { if (this.ctx) list.forEach(n => this.load(n)); }
  // loop files carry half a second of overlap at each end, so the join is never heard
  loop(b, out, len, from = .5) { const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = from; s.loopEnd = Math.min(b.duration, from + len); s.connect(out); s.start(0, from); }
  async play(n, { vol = 1, rate = 1, pan = 0, delay = 0 } = {}) { if (!this.ctx) return; const [b, m] = await Promise.all([this.load('fx'), this.map]); if (!b || !m[n]) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), p = this.ctx.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate * (.98 + Math.random() * .04); g.gain.value = vol; p.pan.value = pan; s.connect(g).connect(p).connect(this.fx); s.start(this.ctx.currentTime + delay, m[n][0] - .004, m[n][1] + .02); }
  music(v, t = 1.2) { if (this.ctx) { const g = this.mus.gain, n = this.ctx.currentTime; g.cancelScheduledValues(n); g.setValueAtTime(g.value, n); g.linearRampToValueAtTime(v, n + t); } }
  hush() { if (this.voice) { try { this.voice.stop(); } catch (e) {} this.voice = null; } }
  async say(clip) { if (!this.ctx) return 0; const b = await this.load('voice/' + clip); if (!b) return 0; this.hush(); const s = this.voice = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.vox); s.start(); s.onended = () => { if (this.voice === s) this.voice = null; }; return b.duration; }
  mouth() { if (!this.voice) return null; this.an.getByteTimeDomainData(this.wave); let s = 0; for (const v of this.wave) s += (v - 128) ** 2; return Math.min(1, Math.sqrt(s / 512) / 25); }
  toggle() { this.on = !this.on; if (this.ctx) this.master.gain.setTargetAtTime(this.on ? 1 : 0, this.ctx.currentTime, .05); return this.on; }
}
