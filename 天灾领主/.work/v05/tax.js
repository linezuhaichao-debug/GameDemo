// Currency and production rates are hundredths per simulation second.
// Keep spendable stock integral and carry the remainder into the next tick.
export const policies=[
 {id:'light',name:'轻税',base:6,icon:'population',arrival:2,pressure:-3},
 {id:'normal',name:'常税',base:10,icon:'tax',arrival:1,pressure:-1},
 {id:'heavy',name:'重税',base:16,icon:'gold',arrival:0,pressure:1},
 {id:'labor',name:'徭役',base:6,icon:'woodR',arrival:1,pressure:-1}
]
export const queueLimit=5,arrivalSeconds=14,escapeSeconds=15,minimumPopulation=4
export const amount=n=>String(Number((n/100).toFixed(2)))

export function loadEconomy(s){
 if(!policies[s.rate]){
  s.rate=1
  // Import partial progress from the 5-second production cycle.
  s.tick=(s.tick||0)/5
 }
 if(s.people<=minimumPopulation&&s.rate===2)s.rate=1
 s.pressure??=0;s.carry??=[0,0,0,0];s.escaped??=0
 delete s.taxes;delete s.taxClock;delete s.collected
}
export function taxRate(s,index,castle,storm){
 const p=policies[index]
 const unit=(p.base+2*(castle-1))*(storm?0.5:1)
 return {unit,tax:unit*s.people,materials:p.id==='labor'?s.people:0}
}
export const works=[
 {id:'farm',job:'农夫',seats:3,yield:60},
 {id:'wood',job:'伐木工',seats:4,yield:60},
 {id:'mine',job:'采石工',seats:4,yield:40}
]
export function workerRates(s){
 return works.map((w,i)=>w.yield*s.jobs[i]*(s.time>=60&&s.weather===i?0.5:1))
}
export function productionRates(s,index,castle){
 const {tax,materials}=taxRate(s,index,castle,s.time>=60&&s.weather===3)
 const [food,wood,stone]=workerRates(s)
 return [Math.max(1,2*castle)*20+tax,food,wood+materials,stone+materials]
}
// Use exactly the same worker choice in the preview and when somebody leaves.
export function departureJob(s){
 if(s.jobs.reduce((a,b)=>a+b,0)<s.people)return -1
 return s.jobs.indexOf(Math.max(...s.jobs))
}
export function settleSecond(s,rates){
 for(let j=0;j<rates.length;j++){
  const n=s.carry[j]+rates[j]
  s.res[j]+=Math.floor(n/100)
  s.carry[j]=n%100
 }
 s.pressure=Math.max(0,s.pressure+policies[s.rate].pressure)
 if(s.pressure<escapeSeconds)return null
 s.pressure=0
 if(s.people<=minimumPopulation){s.rate=1;return null}
 const job=departureJob(s)
 if(job>=0)s.jobs[job]--
 s.people--;s.escaped++
 if(s.people===minimumPopulation)s.rate=1
 return {job,lowered:s.rate===1}
}
