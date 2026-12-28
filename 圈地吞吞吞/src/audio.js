// 单声道短音，按需合成一次。每层：[延迟 ms, 时长 ms, 振幅, 起点 Hz, 弯点 Hz, 终点 Hz, 泛音量]。
// 起点为 0 表示柔化的气声；弯点在前 1/5，先快速形变、再慢慢回弹。
const effects = {
  step:    [[0, 65, .031, 254, 162, 107, .14], [0, 38, .022, 0]],
  capture: [[0, 174, .166, 189, 659, 396, .14], [8, 78, .033, 504, 1280, 801],
            [64, 103, .067, 438, 933, 791]],
  gulp:    [[0, 89, .115, 308, 168, 112, .21], [0, 35, .072, 0]],
  bubble:  [[0, 103, .117, 266, 524, 445, .13], [11, 45, .029, 543, 996, 868]],
  bonus:   [[0, 112, .086, 831, 1124, 1107], [36, 121, .059, 1182, 1460, 1422]],
  level:   [[0, 216, .143, 180, 445, 821, .20], [56, 187, .095, 478, 889, 932],
            [129, 210, .103, 1054, 1284, 1253], [143, 103, .027, 1460, 1790, 1712]],
  warning: [[0, 121, .119, 451, 571, 454, .18], [132, 112, .102, 474, 614, 497, .16]],
  hit:     [[0, 157, .174, 329, 125, 73, .24], [0, 65, .172, 0], [8, 93, .052, 473, 288, 138]],
  lose:    [[0, 223, .131, 438, 471, 207, .19], [125, 338, .163, 303, 227, 79, .26],
            [291, 124, .106, 175, 107, 66], [295, 88, .056, 0]],
  finish:  [[0, 146, .105, 755, 719, 717], [0, 93, .045, 1510, 1449, 1445],
            [128, 326, .142, 866, 838, 831], [128, 196, .059, 1775, 1691, 1685]],
  start:   [[0, 137, .134, 147, 296, 429, .16], [49, 166, .127, 382, 716, 677, .12]],
};

const FRAMES_PER_MS = 24;
const CHANNELS = 10;
const CHANNEL_WEIGHT = Array.from({ length: CHANNELS }, (_, i) => 1 / (1 + .3 * i));
const WEIGHT_TOTAL = CHANNEL_WEIGHT.reduce((sum, weight) => sum + weight, 0);
const SAMPLE_CEILING = .84 / WEIGHT_TOTAL;

function synthesize(ctx, layers) {
  const duration = Math.max(...layers.map(([delay, length]) => delay + length));
  const buffer = ctx.createBuffer(1, duration * FRAMES_PER_MS, FRAMES_PER_MS * 1000);
  const data = buffer.getChannelData(0);
  const radians = 2 * Math.PI / buffer.sampleRate;
  let seed = 9371;
  let peak = 0;
  for (const [delay, length, amp, from, bend, to, shine = 0] of layers) {
    const offset = delay * FRAMES_PER_MS;
    const frames = length * FRAMES_PER_MS;
    let phase = 0, noise = 0;
    for (let i = 0; i < frames; i++) {
      const t = i / frames;
      const envelope = Math.min(1, i / (3 * FRAMES_PER_MS)) * (1 - t) ** 2;
      let wave;
      if (from) {
        const hz = t < .2 ? from + (bend - from) * t * 5 : bend + (to - bend) * (t - .2) * 1.25;
        phase += hz * radians;
        wave = Math.sin(phase) + shine * (1 - t) * Math.sin(phase * 2);
      } else {
        // 局部噪声源不消耗游戏的随机序列；一阶低通去掉尖锐的高频。
        seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
        noise += .29 * (seed / 2147483648 - noise);
        wave = noise;
      }
      data[offset + i] += wave * amp * envelope;
      peak = Math.max(peak, Math.abs(data[offset + i]));
    }
  }
  // 只衰减，不把脚步等轻声归一化放大。10 路按下方权重同相相加仍留余量。
  if (peak > SAMPLE_CEILING) {
    for (let i = 0; i < data.length; i++) data[i] *= SAMPLE_CEILING / peak;
  }
  return buffer;
}

export class SoundKit {
  constructor() {
    this._ctx = null;
    this._muted = false;
    this._channels = [];
    this._buffers = new Map();
    this._next = new Map();
    this._foot = false;
  }

  // 必须在用户手势中同步创建/恢复。Safari 中断后也可以再次调用。
  unlock() {
    if (this._ctx?.state === 'running') return;
    try {
      if (!this._ctx || this._ctx.state === 'closed') {
        const host = typeof window === 'undefined' ? globalThis : window;
        const Audio = host.AudioContext || host.webkitAudioContext;
        if (!Audio) return;
        const ctx = new Audio();
        this._channels = Array.from({ length: CHANNELS }, (_, i) => {
          const gain = ctx.createGain();
          gain.connect(ctx.destination);
          return { gain, weight: CHANNEL_WEIGHT[i], source: null, ready: 0 };
        });
        this._ctx = ctx;
        this._buffers.clear();
        this._next.clear();
      }
      const ctx = this._ctx;
      if (ctx.state !== 'running') {
        // 允许同一手势紧随 unlock 的 start；后台挂起期间不积压游戏事件。
        this._waking = true;
        Promise.resolve().then(() => { this._waking = false; });
        ctx.resume?.()?.catch(() => {
          if (ctx === this._ctx && ctx.state !== 'running') this.reset();
        });
      }
      const silent = ctx.createBufferSource();
      silent.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      silent.connect(ctx.destination);
      silent.onended = () => silent.disconnect();
      silent.start();
    } catch { /* 设备拒绝启用音频时不影响游戏，下次手势可重试。 */ }
  }

  mute(flag) {
    this._muted = Boolean(flag);
    if (this._muted) this.reset();
  }

  reset() {
    this._next.clear();
    this._foot = false;
    for (const channel of this._channels) {
      const source = channel.source;
      if (!source) continue;
      channel.source = null;
      const now = this._ctx.currentTime;
      const end = now + (!this._muted && this._ctx.state === 'running' ? .004 : 0);
      channel.ready = end;
      try {
        const mix = channel.gain.gain;
        mix.cancelScheduledValues(now);
        mix.setValueAtTime(mix.value, now);
        mix.linearRampToValueAtTime(0, end);
        source.stop(end);
      } catch { source.disconnect(); }
    }
  }

  _play(key, rate = 1, volume = 1, gap = 0) {
    const ctx = this._ctx;
    if (this._muted || !ctx || (ctx.state !== 'running' && !this._waking)) return;
    const now = ctx.currentTime;
    if (now < this._next.get(key)) return;
    const channel = this._channels.find(slot => !slot.source);
    if (!channel) return;
    try {
      if (!this._buffers.has(key)) this._buffers.set(key, synthesize(ctx, effects[key]));
      // BufferSource 是一次性的；音频数据、混音通道和增益节点复用。
      const source = ctx.createBufferSource();
      source.buffer = this._buffers.get(key);
      source.playbackRate.value = rate;
      const when = Math.max(now, channel.ready);
      channel.gain.gain.setValueAtTime(volume * channel.weight, when);
      source.connect(channel.gain);
      source.onended = () => {
        source.disconnect();
        if (channel.source === source) channel.source = null;
      };
      source.start(when);
      channel.source = source;
      this._next.set(key, now + gap);
    } catch { /* 音频硬件不可用时丢弃本次短音。 */ }
  }

  step(movingOutside) {
    this._foot = !this._foot;
    this._play('step', (movingOutside ? 1.08 : .93) * (this._foot ? 1 : .91), movingOutside ? 1 : .7, .14);
  }

  capture(count) {
    const size = Math.min(1, Math.log2(1 + Math.max(0, count || 0)) / 5);
    this._play('capture', .95 + .23 * size, .79 + .21 * size, .052);
  }

  eat(combo, tier) {
    const n = Math.max(1, Math.floor(combo) || 1);
    const weight = Math.min(4, Math.max(1, tier || 1)) - 1;
    // 大物件的吞咽声更厚；上层气泡随连击逐渐升高，长连击也不刺耳。
    const lift = (n - 1) / (n + 10);
    this._play('gulp', 1.11 - .1 * weight, .69 + .10 * weight, .026);
    this._play('bubble', .89 + 1.04 * lift, .88, .026);
    if (n === 3 || n % 5 === 0) this._play('bonus', .95 + .16 * lift, 1, .10);
  }

  level(level) { this._play('level', .97 + Math.min(8, Math.max(0, level || 1)) * .025, 1, .09); }
  warning() { this._play('warning', 1, 1, .54); }
  hit() { this._play('hit', 1, 1, .08); }
  lose() { this._play('lose'); }
  finish() { this._play('finish'); }
  start() { this._play('start'); }
}
