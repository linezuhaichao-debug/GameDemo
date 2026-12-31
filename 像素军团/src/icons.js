// 首次使用时在本地生成像素图标；复用缓存，不依赖外部图片。
function sprite(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
  const rect=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b);};
  draw(rect,c);return canvas;
}
const ink='#07192f', seam='#173961',blue='#1762cf',aqua='#56cfff',ice='#dcffff',gold='#ffbe36',light='#ffe593';
function helmet(b,x=0,y=0){
  const r=(i,j,w,h,c)=>b(i+x,j+y,w,h,c);
  r(4,1,10,2,ink);r(2,3,14,3,ink);r(1,5,16,9,ink);r(3,13,12,3,ink);r(5,15,8,2,ink);
  r(5,2,8,2,aqua);r(3,4,12,6,blue);r(2,6,14,5,blue);r(3,4,9,2,aqua);r(2,6,4,3,aqua);r(5,3,4,1,ice);
  r(2,9,14,2,seam);r(5,10,9,5,'#dc8750');r(6,11,7,3,'#ffce83');r(6,10,9,2,ink);r(7,10,2,1,ice);
  r(1,8,16,2,blue);r(2,8,10,1,aqua);r(2,10,3,4,seam);r(2,10,2,3,blue);r(4,14,2,1,blue);
  r(10,5,2,2,ice);r(9,6,4,1,ice);
}
const icons={
  helmet(b){helmet(b);}, box(b){
    b(2,2,14,2,ink);b(0,5,18,11,ink);b(1,3,16,4,ink);b(2,15,14,2,ink);
    b(2,4,14,3,gold);b(3,3,12,2,light);b(1,6,16,2,'#fff1a8');b(1,8,16,7,'#ae6125');b(2,9,14,4,'#e59224');b(2,9,14,1,'#ffbf3d');
    for(const x of [4,12]){b(x,3,2,12,'#603c34');b(x-1,6,2,2,'#8f5640');b(x,9,1,5,'#85513b');}
    b(7,7,4,5,'#693732');b(8,8,2,3,light);b(8,9,2,1,'#fffbd9');
  },
  pause(b){for(const x of [3,11]){b(x,3,4,13,'#87b5c8');b(x,2,4,12,ice);}},
  scope(b){for(let k=0;k<2;k++)for(let j=0;j<2;j++){
    b(k?11:2,j?14:2,5,2,ice);b(k?14:2,j?11:2,2,5,ice);
  }b(6,7,6,4,aqua);b(7,6,4,6,aqua);b(8,8,2,2,ice);},
  speaker(b){b(1,7,4,5,ice);for(let j=0;j<4;j++)b(j+5,6-j,1,7+2*j,ice);
    for(let j=0;j<2;j++){b(10,6+j*5,2,2,aqua);b(13,3+j*10,2,2,aqua);b(14,5+j*6,2,2,aqua);}
    b(11,8,2,3,aqua);b(15,7,2,4,aqua);},
  troop(b){
    helmet(b,1,2);helmet(b,10,0);
    b(3,15,21,7,ink);b(5,16,17,4,blue);b(5,17,10,2,aqua);b(2,21,22,4,ink);b(4,22,18,2,'#698599');
    for(let x=5;x<22;x+=4)b(x,22,2,2,seam);
    b(8,13,12,4,ink);b(10,14,9,3,blue);b(10,14,8,1,ice);b(17,14,13,3,ink);b(19,14,9,1,'#c7dfeb');
    b(24,17,11,9,ink);b(25,16,9,11,ink);b(28,17,3,9,'#aaffc4');b(25,20,9,3,'#aaffc4');
  }
};
function postcard(index){
  return sprite(42,24,(b)=>{
    const rail='#71889a', mint='#4fc0be',red='#ec583f',tan='#c79d66';
    if(index===0){
      b(1,19,40,3,ink);b(2,19,38,1,'#b3d5de');
      for(let i=0;i<7;i++){b(3+i*5,20,2,3,'#725743');b(3+i*5,15,4,4,ink);b(4+i*5,16,2,2,rail);}
      b(1,6,15,11,ink);b(2,7,13,8,mint);for(let i=0;i<4;i++)b(3+i*3,8,1,6,'#206779');
      b(17,3,13,14,ink);b(18,2,11,1,ink);b(17,2,13,2,red);b(18,2,11,1,'#ffcc81');
      b(19,5,9,5,'#35526b');b(20,6,3,2,ice);b(25,6,2,2,aqua);b(18,10,22,7,ink);b(18,10,20,4,red);b(18,13,21,2,'#ffda89');b(18,15,20,1,'#ad403a');b(33,5,4,6,ink);b(32,4,6,2,seam);b(36,10,3,2,'#fff6c7');
    }else if(index===1){
      b(0,17,42,5,'#1b7c99');b(3,21,36,2,'#23a6bf');for(let j=0;j<7;j++)b(2+j*5,18+j%3,4,1,ice);
      for(const x of [6,31]){b(x,3,5,18,ink);b(x+1,4,3,16,rail);b(x+1,4,1,14,ice);b(x,2,5,3,red);b(x+1,2,3,1,light);}
      for(let i=0;i<21;i++){const y=Math.floor(3+Math.sin(i*.157)*6);b(i+10,y,2,2,red);if(i%4===0)b(i+10,y+2,1,11-y,tan);}
      b(0,12,42,5,ink);b(0,12,42,2,'#c1d3ca');b(0,14,42,1,red);for(let i=1;i<42;i+=5)b(i,15,2,1,light);
    }else{
      b(3,10,36,12,ink);b(4,11,34,9,'#8c5350');b(4,14,34,6,'#b4a788');b(12,5,18,8,ink);b(13,6,16,7,red);b(12,6,18,1,'#ffb875');b(13,8,16,3,seam);
      for(let i=0;i<4;i++)b(14+i*4,8,2,2,aqua);
      b(2,10,9,4,red);b(31,10,9,4,red);b(14,14,14,8,ink);b(15,15,12,7,'#455468');for(let i=0;i<3;i++)b(15,16+i*2,12,1,'#8196a5');
      for(const x of [6,33])b(x,16,3,2,seam);b(20,0,1,6,ice);b(21,0,8,4,red);b(21,0,8,1,'#ffb788');b(24,1,2,2,ice);
    }
  });
}
function wordmark(canvas){
  // Four hand-lettered stencils. Keeping the counters open at 1x is more
  // important here than matching any system font's typographic proportions.
  canvas.width=164;canvas.height=45;
  const c=canvas.getContext('2d'),mask=new Uint8Array(164*45);
  let base=4;
  const bar=(x,y,w,h)=>{
    for(let i=0;i<h;i++)for(let j=0;j<w;j++){
      const k=(y+i+3)*164+base+x+j+Math.floor((33-y-i)*.127);mask[k]=1;
    }
  };
  const slash=(x,y,w,h,n,dx,dy)=>{for(let i=0;i<n;i++)bar(x+i*dx,y+i*dy,w,h);};
  // 像
  slash(7,0,5,4,5,-1,2);bar(1,10,5,5);bar(4,9,5,24);
  slash(16,0,5,4,3,-2,2);bar(17,2,14,3);slash(27,4,5,2,3,-2,1);
  bar(11,7,24,3);bar(11,10,4,4);bar(21,10,4,4);bar(31,10,4,4);bar(11,13,24,3);
  slash(17,16,6,3,3,-3,1);slash(20,16,5,4,3,2,3);bar(24,22,4,8);bar(20,29,7,4);bar(17,29,4,3);
  slash(19,20,5,3,4,-3,1);slash(20,24,5,3,4,-3,1);slash(33,17,4,3,3,-2,2);slash(27,22,4,4,4,2,2);
  // 素
  base+=39;bar(15,0,5,11);bar(2,2,31,3);bar(4,7,27,3);bar(0,12,35,3);
  slash(13,15,7,3,3,-4,2);bar(5,19,15,2);slash(23,16,6,3,5,-4,2);
  bar(3,24,29,3);slash(26,20,5,3,3,2,2);bar(15,26,5,7);bar(11,30,6,3);
  slash(7,28,5,3,3,-3,1);slash(23,28,6,3,3,3,1);
  // 军
  base+=39;bar(1,1,33,4);bar(1,4,4,6);bar(30,4,4,6);bar(6,9,23,4);
  slash(13,5,6,5,6,-2,2);bar(4,17,28,4);bar(15,13,5,20);bar(1,24,33,4);
  // 团
  base+=39;bar(1,1,34,4);bar(1,4,5,29);bar(30,4,5,29);bar(5,28,26,4);
  bar(8,11,20,4);bar(20,7,5,19);bar(15,23,8,3);slash(16,15,5,4,5,-2,2);
  for(const [size,shift,col] of [[3,4,'#020f21'],[3,0,'#06172a'],[2,3,'#122841'],[1,3,'#956b22'],[1,0,'#0c2137'],[0,0,'']]){
    c.fillStyle=col||ice;
    for(let k=0;k<mask.length;k++)if(mask[k]){
      const x=k%164,y=Math.floor(k/164);
      if(size===1&&shift===3)c.fillStyle=x>81?'#b9561c':'#3079aa';
      if(!size)c.fillStyle=x>81?(!mask[k-164]?'#ffef9f':y<14?'#ffdb54':y<23?'#ffc039':y<30?'#ffad2c':'#ff9220'):
        (!mask[k-164]?'#ffffff':y<18?'#faffed':y<28?'#ccf6fa':'#92d7ed');
      c.fillRect(x-size,y+shift-size,size*2+1,size*2+1);
    }
  }
}
Object.assign(icons,{
  energy(b){for(let i=0;i<8;i++){b(8-(i>>1),1+i,6,1,ink);b(9-(i>>1),1+i,4,1,'#82fff2');b(9-(i>>1),9+i,5,1,ink);b(10-(i>>1),9+i,3,1,'#30dcce');}b(4,7,11,4,ink);b(5,8,9,2,ice);b(10,2,2,5,ice);},
  alloy(b){for(let k=0;k<2;k++){
    const x=1+k*2,y=10-k*6;b(x,y,13,6,ink);b(x+2,y-2,12,5,ink);b(x+1,y+1,11,4,'#748eab');b(x+3,y-1,10,3,'#c8dff5');b(x+2,y,10,2,'#efffff');b(x+12,y,2,4,'#486687');b(x+3,y+2,2,2,'#bcdde6');
  }},
  power(b){for(const x of [3,9]){b(x,5,6,8,'#d47d29');b(x,4,6,5,light);}b(2,2,14,5,gold);b(5,3,8,1,light);b(4,8,10,4,gold);b(6,12,6,2,gold);b(8,14,2,2,light);b(8,4,2,7,'#8e532b');b(6,7,6,2,'#8e532b');},
  settings(b){for(let j=0;j<4;j++){b(3,3,12,12,ice);b(7,1,4,16,ice);b(1,7,16,4,ice);}b(5,5,8,8,seam);b(7,7,4,4,aqua);},
  radio(b){
    b(8,5,2,11,gold);b(7,4,4,4,light);b(4,15,10,2,gold);
    for(const s of [-1,1])for(let j=0;j<3;j++){
      b(8+s*(5-j),10+j*2,2,2,gold);
      for(const side of [-1,1])b(8+s*(8-j),5+side*j*2,2,2,ice);
    }
  },
  flag(b){b(2,1,3,16,ink);b(3,1,2,15,ice);b(5,2,7,7,gold);b(10,4,6,6,'#ef8c31');b(5,2,7,2,light);b(1,15,7,2,'#86b3ce');},
  city(b){b(2,7,14,10,ink);b(3,6,12,9,'#bcdde1');b(5,4,8,6,ice);b(4,5,10,3,blue);b(1,8,16,2,aqua);b(6,12,6,4,seam);b(8,1,2,4,ice);b(10,1,5,2,gold);},
  region(b){b(1,3,5,13,'#5ee1c2');b(6,2,5,13,'#ffe58f');b(11,3,6,13,'#65cedd');b(5,3,1,13,seam);b(11,3,1,12,seam);b(7,2,6,6,ink);b(8,3,4,4,'#ff8150');b(9,7,2,3,'#ff8150');b(9,4,2,2,light);},
  upgrade(b){for(let i=0;i<8;i++){b(8-i,1+i,2+i*2,1,i<6?light:gold);}b(6,8,6,6,gold);b(6,15,6,2,'#ff9b38');},
  tools(b){for(let i=1;i<=12;i++)b(i,15-i,4,3,ice);b(10,2,6,5,'#c9eef8');b(12,1,4,3,seam);b(2,12,4,4,gold);},
  star(b){b(8,1,2,3,light);b(7,3,4,4,light);b(1,6,16,2,'#ffe781');b(3,8,12,2,gold);b(5,10,8,3,gold);b(4,12,4,3,'#ffa32e');b(10,12,4,3,'#ffa32e');b(3,15,2,1,'#df7626');b(13,15,2,1,'#df7626');},
  lock(b){b(4,1,10,9,'#b6cadb');b(6,3,6,6,seam);b(2,7,14,10,'#7a97ad');b(2,7,14,3,ice);b(8,10,2,5,seam);},
  speed(b){for(let j=0;j<2;j++)for(let i=0;i<=6;i++){b(j*7+i,2+i,4,1,ice);b(j*7+i,14-i,4,1,aqua);}},
  rifle(b){helmet(b);},
  scout(b){tank(b,false);},guardian(b){tank(b,true);}
});
function tank(b,heavy){
  const y=heavy?4:6;b(1,10,16,7,ink);b(2,13,14,3,'#7d9bb5');for(let j=0;j<4;j++)b(3+j*3,14,2,2,ink);
  b(1,9,15,4,blue);b(1,9,15,1,aqua);b(3,y,9,10-y,seam);b(4,y,7,9-y,blue);b(4,y,6,1,ice);b(10,y+1,8,2,'#afcede');
  b(15,y,3,3,ink);b(2,10,2,2,gold);if(heavy){b(5,3,4,2,aqua);b(7,9,3,4,ice);}
}
const cache=new Map();
export function paint(root=document){
  for(const node of root.querySelectorAll('[data-icon]')){
    if(node.firstChild)continue;
    const key=node.dataset.icon;
    if(!cache.has(key)){
      let icon;
      if(key==='logo'){icon=document.createElement('canvas');wordmark(icon);}
      else if(key==='rail')icon=postcard(0);
      else icon=sprite(key==='troop'?36:18,key==='troop'?28:18,icons[key]||icons.flag);
      cache.set(key,icon);
    }
    const source=cache.get(key),target=source.cloneNode();target.getContext('2d').drawImage(source,0,0);node.append(target);
  }
}
