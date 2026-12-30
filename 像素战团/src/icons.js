// 手工像素图标；只在初始化时绘制一次。字体在本地栅格化，标题逐像素上色。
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
// 章节明信片：用地标区分战场，黄旗、蓝色工事、红色堡垒表示作战目标。
function campaignCard(b,level){
  const red='#f36144',green='#60c798',steel='#8197ae',snow='#ebfbff';
  const id=level.id,defend=level.mission==='defend',flagColor=defend?aqua:id<6?gold:red;
  function flag(x,y){
    b(x-1,y,3,14,ink);b(x,y,1,13,ice);b(x+1,y,10,7,ink);b(x+1,y,9,6,flagColor);
    b(x+1,y,9,1,light);b(x+4,y+2,2,2,ice);b(x+8,y+4,2,2,ink);
  }
  function pine(x,y,frost=false){
    b(x-1,y+7,3,7,'#935a41');
    for(let j=2;j>=0;j--){
      const w=j*2+2; b(x-w,y+3*j+1,w*2+1,4,'#145966');b(x-w+1,y+3*j,w*2-1,3,frost?snow:green);
    }
  }
  function bunker(x,y,w){
    b(x,y,w,10,ink);b(x+1,y+1,w-2,8,steel);b(x+1,y+1,w-2,2,defend?aqua:red);
    b(x+2,y+4,w-4,3,ink);b(x+3,y+4,w-6,1,defend?ice:gold);b(x+1,y+8,w-2,1,'#3d536f');
  }
  if(level.mapStyle==='river'){
    const bank=id===4?'#f7bc65':id===7?green:snow;
    b(0,11,42,12,id===10?'#67c6ed':'#208ca8');
    for(let j=0;j<6;j++)b(j*7,18+j%3,5,1,ice);
    for(const x of [0,32]){b(x,10,10,8,'#996044');b(x,9,10,4,bank);}
    for(const x of [8,30]){b(x,12,4,9,ink);b(x+1,12,2,8,steel);}
    b(3,12,36,5,ink);b(3,12,36,2,light);b(3,14,36,2,'#a46b45');
    if(id===4){b(22,12,7,5,'#208ca8');b(21,16,3,2,'#a46b45');flag(9,0);}
    else{pine(6,0,id===10);pine(35,0,id===10);bunker(13,6,16);flag(19,0);}
    return;
  }
  if(id===3){
    b(1,19,40,4,'#55ad70');b(12,10,17,10,'#ffdd9a');b(10,8,21,4,red);b(13,6,15,3,red);b(18,14,5,6,seam);
    for(const x of [7,34]){b(x-1,8,3,13,'#864f49');b(x-6,5,13,9,'#e27496');b(x-4,3,9,8,'#ffabc6');b(x-3,4,5,3,'#ffe2db');}
    flag(16,0);
  }else if(id===5){
    const crate=(x,y,color)=>{b(x,y,18,10,ink);b(x+1,y+1,16,8,color);b(x+1,y+1,16,1,light);for(let j=3;j<16;j+=3)b(x+j,y+3,1,6,'#30293988');};
    crate(5,4,red);crate(1,13,'#da9449');crate(20,13,'#48a9b4');flag(26,0);
  }else if(id===6||id===8){
    const frost=id===8;
    b(1,18,40,5,frost?snow:'#488f7b');pine(7,6,frost);pine(34,3,frost);
    if(frost){b(18,16,7,7,steel);b(1,19,40,2,steel);bunker(12,7,18);}
    else{pine(13,2);bunker(15,12,15);b(17,7,11,5,steel);b(16,6,13,2,aqua);}
    flag(20,0);
  }else if(id===9){
    for(const x of [1,29]){b(x,11,12,12,'#9d4940');b(x+2,4,9,15,'#dd673b');b(x+2,4,9,3,'#ffba6a');b(x+2,13,5,5,'#f3954c');}
    flag(18,0);bunker(13,12,16);
  }else{
    flag(18,0);bunker(2,7,12);bunker(28,7,12);bunker(10,11,22);
    b(4,17,6,5,steel);b(32,17,6,5,steel);b(17,17,8,5,ink);b(19,18,4,4,red);
  }
}
function postcard(level){
  const index=level.id;
  return sprite(42,24,(b)=>{
    if(index>=3)return campaignCard(b,level);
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
  // 战
  base+=39;bar(6,0,5,16);bar(9,6,8,4);bar(1,15,16,4);bar(1,18,4,14);bar(13,18,4,13);bar(3,27,12,4);
  bar(19,0,5,13);bar(16,10,11,4);bar(27,9,8,4);slash(28,1,4,3,2,2,2);
  slash(20,13,5,5,4,1,3);slash(24,24,5,4,4,2,2);bar(32,26,4,5);slash(30,15,5,4,4,-2,3);slash(24,24,5,4,3,-3,2);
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
const chapters=['突袭','夺旗','坚守','破城'];
const chapterSize=3;
export function showChapter(levels,selected,cleared){
  const chapter=Math.floor(selected/chapterSize);
  for(const [i,tab] of Array.from(document.getElementById('chapters').children).entries()){
    tab.setAttribute('aria-pressed',String(i===chapter));
  }
  const buttons=document.getElementById('levels').children;
  levels.forEach((l,i)=>{
    const done=cleared.has(l.id);
    buttons[i].hidden=Math.floor(i/chapterSize)!==chapter;
    buttons[i].classList.toggle('cleared',done);
    buttons[i].setAttribute('aria-label',`第${i+1}关 ${l.title}${done?'，已通关':''}`);
  });
  document.getElementById('brief').textContent=levels[selected].operation;
  document.getElementById('difficulty').textContent=`${levels[selected].number} / ${levels.length}`;
}
export function decorate(levels,choose){
  wordmark(document.querySelector('#wordmark'));
  for(const node of document.querySelectorAll('[data-art]')){
    const type=node.dataset.art;node.append(sprite(type==='troop'?36:18,type==='troop'?28:18,icons[type]));
  }
  chapters.forEach((title,i)=>{
    const tab=document.createElement('button'),number=document.createElement('span');
    number.textContent=['I','II','III','IV'][i];tab.append(number,title);
    tab.type='button';tab.setAttribute('aria-label',`第${i+1}章 ${title}`);
    tab.addEventListener('click',()=>{if(tab.getAttribute('aria-pressed')!=='true')choose(i*chapterSize);});
    document.getElementById('chapters').append(tab);
  });
  return levels.map((l,i)=>{
    const b=document.createElement('button');b.type='button';b.dataset.level=i;
    b.append(postcard(l),l.title);b.addEventListener('click',()=>choose(i));document.getElementById('levels').append(b);return b;
  });
}
