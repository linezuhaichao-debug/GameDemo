import {Batch} from './voxel.js';
import {unlockedHQ} from './frontMaps.js';

export function bridgeEnd(box){
  for(const sign of [-1,1]){
    const z=sign*3.65;
    for(let j=-4;j<=4;j++){
      box(5+j*.44,.04,z-sign*(j%3)*.18,.43,.17,.64+(j%3)*.14,'#737076');
      box(5+j*.44,.23,z,.44,.23,.26,j%2?'#f5ae2d':'#252335');
    }
    for(const s of [-1,1]){
      box(5+s*1.8,.1,z,.31,.72,.36,'#423e49');
      box(5+s*1.8,.82,z,.24,.15,.26,'#ff5c37');
    }
  }
}
function mesh(root,x,z,build){
  const b=new Batch();build(b.add.bind(b));const m=b.mesh();b.dispose();m.position.set(x,0,z);root.add(m);return m;
}
export class FrontWorld{
  constructor(root,l){
    this.gates=l.gates.map(q=>mesh(root,q.x,q.z,b=>{
      const tint=q.type==='power'?'#ffac28':'#2bf6ff',w=q.width;
      for(const s of [-1,1]){
        const x=s*w/2;
        b(x,0,0,.52,.22,.75,'#183448');b(x,.21,0,.31,1.04,.44,'#315172');
        b(x,.45,.24,.21,.7,.06,tint);b(x,1.24,0,.39,.24,.49,tint);
        for(let j=0;j<2;j++)b(s*.34,.075,.84+j*.61,.94,.042,.21,tint,-s*.52);
      }
      b(0,.045,0,w,.04,.48,'#283854');b(0,.088,0,w,.024,.22,tint);
      for(let j=-5;j<=5;j++)b(j*w/12,.12,0,.12,.23,.13,tint);
    }));
    if(l.missionDef.kind==='siege'){
      this.shield=mesh(root,l.base.x,l.base.z,b=>{
        for(const s of [-1,1]){
          b(0,.05,s*2,5.55,3.52,.06,'#68e0ff');b(s*2.76,.05,0,.06,3.52,4,'#81deff');
          for(let j=0;j<6;j++)b(0,.1+j*.65,s*2.08,5.6,.07,.12,'#baffff');
        }
      });
      this.shield.material.transparent=true;this.shield.material.depthWrite=false;
    }
    if(l.radio)this.mast=mesh(root,l.radio.x,l.radio.z,b=>{
      b(.42,.6,0,.094,1.32,.094,'#292639');b(.42,1.91,0,.19,.21,.19,'#fff297');
      for(const s of [-1,1])for(let i=0;i<3;i++)b(.42+s*(.24+.09*(i%2)),1.85+i*.14,0,.094,.15,.1,'#ffcf39');
    });
  }
  draw(g,t,reduced){
    const f=g.front;
    for(const [i,m] of this.gates.entries()){
      m.visible=!f.gate;
      m.material.color.setScalar(f.selected===g.level.gates[i].id?2.55:reduced?1:1.3+.4*Math.sin(t*5));
    }
    if(this.shield){
      this.shield.visible=!unlockedHQ(g);
      this.shield.material.opacity=reduced?.29:.31+.07*Math.sin(t*4);
    }
    if(this.mast)this.mast.visible=g.units.some(u=>u.radio&&u.hp>0);
  }
}
