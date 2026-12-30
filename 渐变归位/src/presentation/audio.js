import track from '../assets/tide.mp3'
const frequencies=[392,440,523.25,587.33,659.25,784]
export class AudioBus {
  constructor(settings){ this.settings=settings }
  unlock(){
    if(!this.ctx) {
      try{
        const ctx=this.ctx=new (window.AudioContext||window.webkitAudioContext)()
        this.effects=ctx.createGain()
        this.effects.gain.value=this.settings.fx?1:0
        this.effects.connect(ctx.destination)
        this.bg=ctx.createGain()
        this.bg.gain.value=0
        this.bg.connect(ctx.destination)
        // 音频在第一次用户手势后才解码。内嵌数据不请求网络。
        const data=track.slice(track.indexOf(',')+1)
        let buffer
        if(Uint8Array.fromBase64)buffer=Uint8Array.fromBase64(data)
        else{
          const bytes=atob(data)
          buffer=new Uint8Array(bytes.length)
          for(let i=0;i<bytes.length;i++)buffer[i]=bytes.charCodeAt(i)
        }
        ctx.decodeAudioData(buffer.buffer).then(decoded=>{
          const loop=ctx.createBufferSource()
          loop.buffer=decoded;loop.loop=true
          loop.connect(this.bg);loop.start()
          this.sync()
        }).catch(()=>{})
      }catch{return}
    }
    this.pause(false)
  }
  pause(hidden){
    if(this.ctx && this.ctx.state!=='closed'){
      if(hidden)this.ctx.suspend().catch(()=>{})
      else if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{})
    }
  }
  sync(){
    if(!this.ctx)return
    this.bg.gain.setTargetAtTime(this.settings.music?.25:0,this.ctx.currentTime,.09)
    this.effects.gain.setTargetAtTime(this.settings.fx?1:0,this.ctx.currentTime,.008)
  }
  // 位置决定轻敲音高。极短的起音配合指数衰减，避免突变爆音。
  tap(frequency,volume,tail,delay=0,bend=1){
    if(!this.ctx||!this.settings.fx)return
    const c=this.ctx,t=c.currentTime+delay
    const osc=c.createOscillator(),gain=c.createGain()
    osc.frequency.setValueAtTime(frequency*bend,t)
    osc.frequency.exponentialRampToValueAtTime(frequency,t+.042)
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(volume,t+.007)
    gain.gain.exponentialRampToValueAtTime(.0001,t+tail)
    osc.connect(gain);gain.connect(this.effects)
    osc.start(t);osc.stop(t+tail+.02)
  }
  select(i){this.tap(frequencies[i%6],.08,.22,0,.75)}
  swap(i){this.tap(frequencies[i%6]/2,.068,.19,0,1.24)}
  land(count,streak){
    this.tap(370,.057,.13,0,1.84)
    if(count){
      const f=frequencies[Math.min(streak+1,5)]
      this.tap(f,.079,.56,.02)
      this.tap(f*2,.024,.42,.045)
      if(count>1)this.tap(f*1.5,.052,.58,.09)
    }
  }
  finish(){
    for(const f of [261.63,329.63,392,587.33])this.tap(f,.049,1.8,.24)
  }
}
