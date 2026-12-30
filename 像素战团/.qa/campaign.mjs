import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
  const width=405,height=720;
  const p=await b.newPage({viewport:{width,height},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'zh-CN'});
  const errors=[];
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});p.on('pageerror',e=>errors.push(String(e)));
  const snap=()=>p.evaluate(()=>window.brigade());
  const tap=async ({x,y})=>p.touchscreen.tap(x,y);
  const button=async id=>p.locator('#'+id).tap({timeout:3000});
  const shot=async n=>p.screenshot({path:`run-${n}.png`,scale:'css'});
  await p.goto('http://127.0.0.1:8936/?inspect');
  await button('launch');
  const cdp=await p.context().newCDPSession(p);
  const gesture=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
  await gesture('touchStart',[{x:160,y:270}]);
  for(let i=1;i<=5;i++)await gesture('touchMove',[{x:160+21*i,y:270+32*i}]);
  await gesture('touchEnd',[]);
  await p.waitForFunction(()=>window.brigade().free>0);
  const dragged=await snap();assert.equal(dragged.orderTick,0);assert.equal(dragged.order,'idle');
  await p.waitForFunction(()=>window.brigade().free===0);await button('follow');
  await button('sound');assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'false');await button('sound');
  await button('pause');const paused=await snap();assert.equal(paused.mode,'pause');
  await button('primary');assert.equal((await snap()).mode,'play');
  for(let j=0;j<12;j++)await tap({x:130+j*8,y:369+j%2*37});
  assert.equal((await snap()).order,'move');await button('pause');await button('restart');
  console.log('Touch drag/tap, auto-follow, sound, pause/resume, 12 rapid taps and restart ok');
  for(let i=0;i<3;i++){
    await p.waitForFunction(n=>window.brigade().level===n&&window.brigade().mode==='play'&&window.brigade().edge,numeric(i));
    const g=await snap();const first=g.units.find(u=>u.team==='red');
    await tap(first.screen);assert.equal((await snap()).target,first.id);
    const milestones=new Set(),freq=[];let peak=0,maxTri=0,advance=false;
    for(let n=0;n<570;n++){
      await p.waitForTimeout(240);
      const state=await snap();
      if(state.mode==='victory'||state.mode==='defeat')break;
      if(state.mode==='ending'){
        if(!milestones.has('blow')){milestones.add('blow');await shot(i+'-collapse');}continue;
      }
      if(state.seconds>=2&&state.fps>0)freq.push(state.fps);
      peak=Math.max(peak,state.render.calls);maxTri=Math.max(maxTri,state.render.triangles);
      if(state.supply>=Number(await p.locator('#price').textContent()))await button('reinforce');
      if(i===0&&n>=4&&n<=9)await shot('fire-'+n);
      if(state.seconds>=5&&!advance){
        const cp=state.points[0]?.screen;
        if(cp&&cp.y>100&&cp.x>14&&cp.x<width-14){
          await tap(cp);console.log('capturing',i,cp);advance=true;
        }else if(state.seconds>7)advance=true;
      }
      if(advance&&(state.captures>=1||state.seconds>=16)&&!milestones.has('hq')){
        const target=state.edge||state.base;
        await tap(target);const locked=await snap();
        if(locked.target==='enemy-base'){milestones.add('hq');console.log('HQ order',i,locked.seconds,locked.captures);}
      }
      if(i===1&&state.seconds>=14&&!milestones.has('bridge')){milestones.add('bridge');await shot('bridge');}
      if(state.baseHp<state.baseMaxHp*.81&&!milestones.has('attack')){milestones.add('attack');await shot(i+'-hq');}
      if(state.seconds>110)break;
    }
    const result=await snap();freq.sort((a,b)=>a-b);
    console.log(JSON.stringify({level:i,result:result.mode,elapsed:result.seconds,blue:result.blue,red:result.red,hq:result.baseHp,captures:result.captures,orders:result.reinforcements,min:freq[0],median:freq[Math.floor(freq.length/2)],max:freq.at(-1),peak,maxTri,errors}));
    await shot(i+'-result');assert.equal(result.mode,'victory');
    await button('primary');
  }
  assert.equal((await snap()).level,3);assert.equal((await snap()).mode,'play');
  await button('pause');await button('back');await p.locator('#chapters button').first().tap();await p.locator('[data-level="1"]').tap();await button('launch');
  await p.waitForFunction(()=>window.brigade().edge!==null);await tap((await snap()).edge);
  await p.waitForFunction(()=>window.brigade().mode==='defeat',null,{timeout:85000});await shot('defeat');await button('primary');
  assert.equal((await snap()).blue,8);assert.equal((await snap()).level,1);assert.equal(errors.length,0);
  console.log('Defeat & retry ok; browser errors: 0');
}finally{await b.close();}
function numeric(n){return Number(n);}
