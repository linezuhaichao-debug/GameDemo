/** 工程内部约定。没有对应能力时省略回调。 */
export type Entry='full'|'feed'|'card'
export type Context=Readonly<{id:string,entry:Entry,version:1}>
export type Result='done'|'requested'|'cancelled'|'unsupported'
export type Task<T>=T|Promise<T>
export type Handoff={version:1,next:true}|{version:1,steps:number,board:number[]}
export type Environment={hidden?:boolean,muted?:boolean,insets?:Partial<Record<'top'|'bottom'|'left'|'right',number>>}
export type Picture={png:string,name:string}
export type Scores={version:1,records:Record<string,{best:number,wins:number,time:number}>}
export interface Host {
  storage?:false|{getItem(key:string):string|null,setItem(key:string,value:string):void}
  environment?:Environment
  subscribe?(change:(value:Environment)=>void):()=>void
  ready?(info:Context & {renderer:string,level:string}):Task<void>
  handoff?:Handoff
  openFull?(value:{handoff?:Handoff}):Task<Result>
  copy?(value:{text:string}):Task<Result>
  save?(value:Picture):Task<Result>
  share?(value:Picture & {text:string}):Task<Result>
  cloud?:{
    read():Task<Scores & {revision:string}>
    write(data:Scores,expectedRevision:string):Task<boolean>
  }
}
export type Factory=(context:Context)=>Host|undefined

