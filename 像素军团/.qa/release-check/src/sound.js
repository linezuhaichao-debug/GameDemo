// 所有声音都在本地合成为单声道短样本，播放时再按战场横坐标定位。
// [时长 / 秒, 同类最短间隔, 优先级]；1-2 为交战，3-4 为指令，5 为结算。
const CUES = Object.freeze({
  select: [0.10, .07, 3], move: [.14, .10, 3], attack: [.16, .11, 3],
  rifle: [.12, .075, 1], scout: [.24, .11, 2], guardian: [.40, .16, 2],
  hit: [.09, .085, 1], boom: [.48, .16, 2], collapse: [.79, .45, 4],
  capture: [.32, .25, 4], reinforce: [.43, .28, 4], victory: [.75, .6, 5],
  defeat: [.62, .6, 5], denied: [.16, .15, 3], pause: [.16, .15, 3],
  engine: [1, 0, 0]
});
const RATE = 24000;
const TAU = Math.PI * 2;
const LANES = 10;
const BATTLE_LANES = 7;
const LEVEL = .76;

function synth(context, name) {
  const length = Math.ceil(RATE * CUES[name][0]);
  const buffer = context.createBuffer(1, length, RATE);
  const pcm = buffer.getChannelData(0);
  // 固定种子，音色与战斗逻辑互不影响。
  let seed = 117 + name.length * 123;
  const random = () => {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    return seed / 2147483648;
  };
  // 带三次谐波的快速降调，低音在手机小扬声器上也能听见。
  function tone(at, duration, from, to, volume, harmonics = .16) {
    let phase = 0;
    const offset = Math.round(at * RATE);
    const count = Math.min(length - offset, Math.floor(duration * RATE));
    for (let j = 0; j < count; j++) {
      const tail = 1 - j / count;
      phase += TAU / RATE * (to + (from - to) * tail ** 5);
      const wave = Math.sin(phase) + harmonics * Math.sin(phase * 3);
      pcm[offset + j] += volume * wave * Math.min(j / 42, 1) * tail * tail;
    }
  }
  // 两个不同时间常数的一阶低通之差，给冲击声做出窄频段和衰减尾音。
  function grit(at, duration, volume, brightness) {
    const offset = Math.round(at * RATE);
    const count = Math.min(length - offset, Math.floor(duration * RATE));
    let fast = 0, slow = 0;
    for (let j = 0; j < count; j++) {
      const tail = 1 - j / count;
      fast += (random() - fast) * brightness * (.45 + .55 * tail);
      slow += (fast - slow) * brightness * .13;
      pcm[offset + j] += volume * (fast - slow) * Math.min(j / 15, 1) * tail * tail;
    }
  }
  function blast(at, duration, strength) {
    grit(at, duration * .16, .47 * strength, .78);
    grit(at, duration, .86 * strength, .13);
    tone(at, duration * .86, 207, 55, .37 * strength, .35);
    tone(at + .025, duration * .48, 124, 86, .16 * strength, .47);
  }
  switch (name) {
    case 'select': tone(0, .09, 1110, 980, .14); break;
    case 'move': tone(0, .07, 684, 659, .16); tone(.046, .09, 987, 988, .14); break;
    case 'attack': tone(0, .095, 790, 466, .18, .39); tone(.067, .09, 493, 330, .17, .31); break;
    case 'rifle':
      grit(0, .065, .33, .78); tone(0, .058, 730, 146, .105, .36);
      grit(.053, .057, .21, .68); tone(.053, .06, 490, 162, .08); break;
    case 'scout':
      blast(0, .22, .66); tone(.095, .085, 1620, 1300, .04); break;
    case 'guardian':
      blast(0, .40, 1); grit(.044, .13, .36, .49);
      tone(.125, .18, 355, 124, .09); break;
    case 'hit': grit(0, .071, .145, .91); tone(0, .088, 1975, 1020, .088); break;
    case 'boom':
      blast(0, .47, .94); grit(.059, .39, .74, .22); grit(.155, .08, .16, .75); break;
    case 'collapse':
      blast(0, .45, .86); blast(.162, .52, .98); blast(.398, .38, .54);
      for (let j = 0; j < 7; j++) grit(.06 + j * .082, .11, .18, .72); break;
    case 'capture':
      tone(0, .14, 659, 659, .15); tone(.08, .14, 880, 880, .14); tone(.156, .16, 1319, 1319, .12); break;
    case 'reinforce':
      grit(0, .11, .11, .74); tone(0, .18, 293, 392, .16);
      tone(.093, .21, 587, 587, .16); tone(.185, .23, 784, 784, .17); break;
    case 'victory':
      tone(0, .28, 392, 392, .18); tone(.12, .29, 523, 523, .18);
      tone(.24, .33, 659, 659, .18); tone(.37, .37, 784, 784, .17);
      tone(.37, .37, 523, 523, .11); break;
    case 'defeat':
      tone(0, .27, 392, 369, .16); tone(.128, .29, 330, 293, .16);
      tone(.266, .35, 247, 196, .18, .28); break;
    case 'denied': tone(0, .08, 227, 183, .14, .5); tone(.077, .08, 227, 170, .13, .5); break;
    case 'pause': tone(0, .1, 784, 784, .12); tone(.053, .10, 523, 523, .12); break;
    case 'engine':
      // 一秒整周期的发动机、履带节拍；不逐帧产生事件或创建新节点。
      for (let j = 0; j < length; j++) {
        const t = TAU * j / length;
        const phase = t * 74 + .48 * Math.sin(3 * t);
        const motor = Math.sin(phase) + .65 * Math.sin(2 * phase) + .37 * Math.sin(3 * phase);
        const track = .32 * Math.sin(369 * t) * (.5 + .5 * Math.cos(t * 13)) ** 6;
        pcm[j] = .042 * (motor * (.77 + .23 * Math.sin(t * 9)) + track);
      }
      return buffer;
  }
  for (let j = 0; j < length; j++) pcm[j] = Math.tanh(pcm[j]);
  return buffer;
}

function close(context) {
  try { context?.close?.()?.catch?.(() => {}); } catch { /* iOS 的中断状态可能不允许关闭。 */ }
}

function stop(source) {
  if (!source) return;
  source.onended = null;
  try { source.stop(); } catch { /* 已经结束 */ }
  try { source.disconnect(); } catch { /* 已经断开 */ }
}

export class Radio {
  constructor() {
    this.context = null;
    this.master = null;
    this.lanes = [];
    this.bank = new Map();
    this.last = new Map();
    this.starts = [];
    this.moving = false;
    this.muted = false;
    this.disposed = false;
    this.motor = null;
    this.motorGain = null;
    this.pending = null;
  }

  // 在 pointerdown / click 同步调用。就算 iOS 的 resume 尚未完成，首个提示音也能排队。
  unlock() {
    if (this.disposed) return Promise.resolve(false);
    if (this.pending) return this.pending;
    let context = this.context;
    try {
      if (!context || context.state === 'closed') {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return Promise.resolve(false);
        try { context = new Audio({ latencyHint: 'interactive' }); }
        catch { context = new Audio(); }
        const master = context.createGain();
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -13;
        limiter.knee.value = 12;
        limiter.ratio.value = 5;
        limiter.attack.value = .003;
        limiter.release.value = .16;
        master.gain.value = this.muted ? 0 : LEVEL;
        master.connect(limiter);
        limiter.connect(context.destination);
        this.context = context;
        this.master = master;
        this.lanes.length = this.starts.length = 0;
        this.last.clear();
        this.bank.clear();
        this.motor = this.motorGain = null;
        // 旧版 WebKit 的首个节点需要在可信手势栈内启动。
        const prime = context.createBufferSource();
        prime.buffer = context.createBuffer(1, 1, context.sampleRate);
        prime.connect(master);
        prime.onended = () => prime.disconnect();
        prime.start();
      }
      if (context.state === 'running') {
        if (this.moving && !this.motor) this.engine(true);
        return Promise.resolve(true);
      }
      this.pending = Promise.resolve(context.resume()).then(() => {
        const ready = context === this.context && context.state === 'running';
        if (ready && this.moving) this.engine(true);
        return ready;
      }).catch(() => false).finally(() => { this.pending = null; });
      return this.pending;
    } catch {
      close(context);
      this.context = this.master = null;
      return Promise.resolve(false);
    }
  }

  _buffer(name) {
    if (!this.bank.has(name)) this.bank.set(name, synth(this.context, name));
    return this.bank.get(name);
  }

  // AudioBufferSourceNode 只能 start 一次。其余节点、音频样本和声道槽在整场战斗中复用。
  _lane(priority, now) {
    const max = priority <= 2 ? BATTLE_LANES : LANES;
    let victim = null;
    for (let i = 0; i < max; i++) {
      let lane = this.lanes[i];
      if (!lane) {
        const ctx = this.context;
        const pan = ctx.createStereoPanner?.() || ctx.createPanner?.() || ctx.createGain();
        if (pan.setPosition) pan.panningModel = 'equalpower';
        pan.connect(this.master);
        lane = this.lanes[i] = { pan, source: null, until: 0, priority: 0 };
      }
      if (lane.until <= now) return lane;
      if (lane.priority < priority && (!victim || lane.priority < victim.priority ||
          (lane.priority === victim.priority && lane.until < victim.until))) victim = lane;
    }
    return victim;
  }

  play(name, pan = 0) {
    const ctx = this.context;
    if (!ctx || this.disposed || this.muted || (!this.pending && ctx.state !== 'running')) return false;
    if (name === 'engine' || !Object.prototype.hasOwnProperty.call(CUES, name)) return false;
    const [, cooldown, priority] = CUES[name];
    const now = ctx.currentTime;
    if (now - (this.last.get(name) ?? -Infinity) < cooldown) return false;
    while (this.starts.length && this.starts[0] <= now - 1) this.starts.shift();
    // 每秒最多 28 次起音，最后 9 次留给操作、增援与结算，最后 2 次只留给胜负。
    if (this.starts.length >= (priority <= 2 ? 19 : priority < 5 ? 26 : 28)) return false;
    let source;
    try {
      const lane = this._lane(priority, now);
      if (!lane) return false;
      const buffer = this._buffer(name);
      source = ctx.createBufferSource();
      source.buffer = buffer;
      const rate = priority <= 2 ? .955 + Math.random() * .09 : 1;
      source.playbackRate.value = rate;
      stop(lane.source);
      const position = Math.max(-1, Math.min(1, Number(pan) || 0)) * .82;
      if (lane.pan.pan) lane.pan.pan.value = position;
      else lane.pan.setPosition?.(position, 0, -Math.sqrt(1 - position * position));
      source.connect(lane.pan);
      source.onended = () => {
        source.disconnect();
        if (lane.source === source) lane.source = null;
      };
      source.start(now);
      lane.source = source;
      lane.priority = priority;
      lane.until = now + buffer.duration / rate;
      this.last.set(name, now);
      this.starts.push(now);
      return true;
    } catch {
      stop(source);
      return false;
    }
  }

  // 以 10 Hz 传入行军状态。同一段移动只使用一个循环声源；停止后释放声源。
  engine(moving) {
    if (this.disposed) return;
    this.moving = Boolean(moving);
    const ctx = this.context;
    const active = this.moving && !this.muted && ctx?.state === 'running';
    if (Boolean(active) === Boolean(this.motor)) return;
    try {
      const now = ctx.currentTime;
      if (!active) {
        const old = this.motor;
        this.motor = null;
        this.motorGain.gain.cancelScheduledValues(now);
        this.motorGain.gain.setTargetAtTime(0, now, .026);
        old.onended = () => old.disconnect();
        old.stop(now + .10);
        return;
      }
      if (!this.motorGain) {
        this.motorGain = ctx.createGain();
        this.motorGain.connect(this.master);
      }
      this.motorGain.gain.cancelScheduledValues(now);
      this.motorGain.gain.setValueAtTime(0, now);
      this.motorGain.gain.setTargetAtTime(.85, now, .074);
      this.motor = ctx.createBufferSource();
      this.motor.buffer = this._buffer('engine');
      this.motor.loop = true;
      this.motor.connect(this.motorGain);
      this.motor.start(now);
    } catch {
      stop(this.motor);
      this.motor = null;
    }
  }

  mute(value) {
    this.muted = Boolean(value);
    if (!this.master || this.disposed) return;
    try {
      const now = this.context.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0 : LEVEL, now, .009);
      this.engine(this.moving);
    } catch { /* 没有音频设备时仍可继续游戏。 */ }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    stop(this.motor);
    for (const lane of this.lanes) {
      stop(lane.source);
      try { lane.pan.disconnect(); } catch { /* 已断开 */ }
    }
    close(this.context);
    this.motor = this.motorGain = this.context = this.master = this.pending = null;
    this.lanes.length = this.starts.length = 0;
    this.last.clear();
    this.bank.clear();
  }
}
