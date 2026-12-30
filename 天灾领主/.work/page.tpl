<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#080f18">
<title>天灾领主 · 永久城建 · 游戏设计案 V2.1</title>
<style>
@font-face{font-family:Tiangong;src:url("@@title@@") format("woff2");font-display:swap}
:root{color-scheme:dark;--night:#080f18;--slate:#101e2c;--ivory:#fff3d8;--gold:#e4bf80;--mist:#afc0d1;--cold:#97daf8;--rule:rgba(222,185,121,.32);--muted:#849aac;--display:"Noto Serif SC","华文中宋","STZhongsong","Songti SC","Source Han Serif SC","SimSun",serif;--body:"Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif;--bar:74px;--cover:url("@@cover@@");--icons:url("@@icons@@");--disasters:url("@@disasters@@");--heroes:url("@@heroes@@");--town:url("@@town@@")}
*{box-sizing:border-box}
html{scroll-behavior:smooth;scroll-padding-top:var(--bar)}
body,h1,h2,h3,h4,p,ul,ol,dl,dd,figure{margin:0}
body{background:var(--night);color:var(--ivory);font:16px/1.75 var(--body);font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
button,select{font:inherit;color:inherit;cursor:pointer}
button{border:0;padding:0;background:none}
button:disabled{cursor:default}
button:focus-visible,a:focus-visible,summary:focus-visible,select:focus-visible{outline:2px solid var(--cold);outline-offset:4px}
button,a{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
h1,h2,h3,h4{line-height:1.35;font-family:var(--display);font-weight:600;text-wrap:balance}
p{color:var(--mist);text-wrap:pretty}
b,strong{font-weight:600}
em{font-style:normal;color:var(--gold)}
::selection{background:#73552d;color:#fff}
[hidden]{display:none!important}
.icon{width:1.3em;height:1.3em;display:inline-block;flex:none;vertical-align:middle;fill:none;stroke:currentColor;stroke-width:1.55;stroke-linejoin:round;stroke-linecap:round}
.shell{width:min(85%,1260px);margin-inline:auto}
.top{position:sticky;top:0;z-index:20;background:#080f19;border-bottom:1px solid var(--rule);height:var(--bar);box-shadow:0 4px 20px #0003}
.top-in{width:min(90%,1480px);margin:auto;height:100%;display:flex;align-items:center;justify-content:space-between;gap:24px}
.brand{display:flex;align-items:center;gap:12px;color:var(--gold);flex-shrink:0}
.brand .crest{width:42px;height:50px;display:block}
.brand span{font:600 24px/1 var(--display);letter-spacing:3px;background:linear-gradient(#fff3c8 8%,#daab66);background-clip:text;color:transparent}
nav{display:flex;height:100%;gap:clamp(22px,3vw,54px);align-items:stretch}
nav a{display:flex;align-items:center;position:relative;color:#c5ced8;font-size:15px;letter-spacing:1.2px;transition:color .15s}
nav a[aria-current],nav a:hover{color:var(--gold)}
nav a[aria-current]:before{content:"";position:absolute;bottom:-1px;left:-6%;width:112%;height:2px;background:linear-gradient(90deg,transparent,#f4cf89,transparent)}
nav a[aria-current]:after{content:"";position:absolute;bottom:-3px;width:6px;height:6px;left:calc(50% - 3px);background:var(--gold);transform:rotate(45deg);box-shadow:0 0 12px 2px #d7a45480}
.btn{display:inline-flex;align-items:center;justify-content:center;line-height:1.25;gap:10px;font-weight:600;letter-spacing:1px;padding:0 25px;min-height:49px;white-space:nowrap;position:relative;color:var(--gold);background:linear-gradient(115deg,#2023298c,#0b1523ce);border:1px solid #b6925f;transition:background .2s,filter .2s,box-shadow .2s}
.btn:hover{background-color:#71532880;box-shadow:0 0 20px #d2ad7321;filter:brightness(1.15)}
.btn:active{transform:translateY(1px)}
.btn.gold{background:linear-gradient(#f4d79d,#d7ab66);border:1px solid #ffe6af;color:#221c16;box-shadow:inset 0 0 0 3px #d7ad6b,inset 0 0 0 4px #6c4a2470,0 4px 16px #0003}
.btn.gold:hover{filter:brightness(1.09);box-shadow:inset 0 0 0 3px #d7ad6b,inset 0 0 0 4px #6c4a2470,0 0 22px #ffe1a13d}
.top .btn{min-height:39px;font-size:14px;padding:0 18px;color:#edd09a;letter-spacing:1.6px}
.menu{display:none}
.cover{position:relative;isolation:isolate;background:#0c1b2a;height:clamp(500px,38.2vw,720px);display:grid;align-items:center}
.cover:before,.cover:after{content:"";position:absolute;inset:0;z-index:-1}
.cover:before{background:var(--cover) 57% 51%/cover no-repeat}
.cover:after{background:linear-gradient(0deg,#080f18f5,transparent 17%),linear-gradient(90deg,#070e18a6 0%,#08131e4d 31%,transparent 57%)}
.cover-copy{display:flex;align-items:flex-start;flex-direction:column;padding:0 0 1.2%}
.eyebrow{display:flex;align-items:center;gap:14px;font:500 14px/1.5 var(--body);letter-spacing:3.5px;color:var(--gold)}
.eyebrow:before{content:"";width:48px;height:10px;background:linear-gradient(90deg,#c79d5e, #f2d19c);clip-path:polygon(0 45%,80% 40%,89% 0,100% 50%,89% 100%,80% 60%,0 55%)}
.eyebrow i{width:4px;height:4px;transform:rotate(45deg);background:#dfc08b}
h1{width:max-content;font:400 clamp(100px,8.3vw,150px)/1.22 Tiangong,var(--display);letter-spacing:.015em;margin:13px 0 12px -.047em;position:relative;background:linear-gradient(172deg,#fff9e6 7%,#ffedbe 43%,#deb378 68%,#ffedbd 90%);background-clip:text;color:transparent;filter:drop-shadow(1px 3px 0 #533916) drop-shadow(0 7px 16px #0007)}
.cover-copy p{font-size:clamp(16px,1.16vw,20px);line-height:1.95;letter-spacing:.055em;color:#e2e9ef;text-shadow:0 2px 8px #000}
.cover-copy p strong{font-weight:500;color:#ffdfa4}
.cover-actions{display:flex;align-items:center;gap:20px;margin-top:32px}
.cover-actions .btn{min-width:172px;height:52px;letter-spacing:2px;font-size:16px}
.cover-actions .btn:not(.gold){background:#081421a8;border-color:#dfc189a6;color:#f5dfb4}
.cover-actions .btn:not(.gold):hover{background:#322c27d9}
.bulletin{position:absolute;right:max(5%,(100vw - 1480px)/2);bottom:6.6%;display:flex;gap:13px;align-items:center;text-shadow:0 2px 6px #000;color:#e3f5ff;transition:filter .2s}
.bulletin:hover{filter:brightness(1.2)}
.ice{width:40px;height:40px;color:#abe8ff;transform:rotate(45deg);border:1px solid #b0e7ffb0;display:grid;place-items:center;background:#0b2032d9;box-shadow:0 0 15px #83dfff36,inset 0 0 0 3px #152c40,inset 0 0 0 4px #8ddcf73d;margin-right:5px}
.ice .icon{transform:rotate(-45deg);width:26px;height:26px}
.bulletin small{display:block;font-size:11px;line-height:1.6;letter-spacing:2px;color:#bcdff2}
.bulletin b{display:block;font:600 19px/1.6 var(--display);letter-spacing:3px}
.joint{position:absolute;bottom:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,#af935d77 14%,#ead392 50%,#af935d77 86%,transparent);display:flex;align-items:center;justify-content:center}
.joint svg{width:164px;height:38px;overflow:visible}
.core{padding:44px 0 51px;background:radial-gradient(ellipse at 50% 0,#162738,transparent 76%),#0a121e}
.section-title{display:flex;align-items:center;justify-content:center;gap:23px;color:var(--ivory);font-size:clamp(28px,2.2vw,38px);letter-spacing:5px;text-indent:5px;text-shadow:0 2px 9px #0004}
.section-title:before,.section-title:after{content:"";height:10px;width:113px;background:linear-gradient(90deg,transparent,#cfad72);clip-path:polygon(0 45%,78% 45%,82% 15%,85% 45%,89% 45%,94% 0,99% 50%,94% 100%,89% 55%,85% 55%,82% 85%,78% 55%,0 55%)}
.section-title:after{transform:scaleX(-1)}
.flow{display:grid;grid-template-columns:repeat(5,1fr);padding:0;list-style:none;margin-top:28px}
.flow li{position:relative;text-align:center}
.flow li:not(:last-child):after{content:"";position:absolute;right:0;top:clamp(45px,3.85vw,60px);width:clamp(48px,5.5vw,95px);height:14px;transform:translate(50%,-50%);background:linear-gradient(90deg,#9e814342,#e8c283);clip-path:polygon(0 46%,76% 46%,85% 0,87% 0,80% 46%,92% 46%,86% 0,100% 50%,86% 100%,92% 54%,80% 54%,87% 100%,85% 100%,76% 54%,0 54%)}
.treasure{display:block;height:clamp(90px,7.7vw,120px);aspect-ratio: .95;margin:0 auto 13px;background-image:var(--icons);background-size:510% auto;background-position:var(--x) 39%;mix-blend-mode:screen;transition:transform .3s,filter .3s}
.flow a{display:block}
.flow a:hover .treasure{filter:brightness(1.12);transform:translateY(-5px)}
.flow h3{font-size:20px;font-weight:600;letter-spacing:2px;color:#f2d5a1}
.flow p{font-size:14px;margin-top:6px;letter-spacing:.3px}
.chapter{padding:76px 0;border-top:1px solid #c3a97929;position:relative;background:radial-gradient(ellipse at 50% 60%,#12223380,transparent 70%)}
.chapter.alt{background:linear-gradient(115deg,#101e2caa,#0b1522)}
.intro{text-align:center;font-size:16px;margin:13px auto 38px;max-width:45em;letter-spacing:.5px}
.cal-list,.roster{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px}
.weather{position:relative;isolation:isolate;min-width:0;overflow:hidden;outline-offset:4px;border:1px solid #8090a956;height:clamp(232px,21vw,314px);display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding:24px 5px;gap:5px;transition:border-color .2s}
.weather:before,.weather:after{position:absolute;content:"";inset:0;z-index:-1}
.weather:before,.disaster-image{background-image:var(--disasters);background-size:404% auto;background-position:var(--x) 51%;transition:transform .5s}
.weather:after{background:linear-gradient(0deg,#060f19 0%,#06121ec9 19%,transparent 65%)}
.weather:hover:before{transform:scale(1.06)}
.weather[aria-pressed=true]{border-color:var(--gold);box-shadow:0 0 0 2px var(--night),0 0 0 3px #c29d5d99}
.weather .seal{position:absolute;top:0;right:13px;background:#091622d9;color:var(--tint);width:39px;display:grid;place-items:center;height:55px;padding-bottom:6px;clip-path:polygon(0 0,100% 0,100% 100%,50% 82%,0 100%)}
.weather .seal svg{width:24px;height:24px}
.weather[aria-pressed=true] .seal{background:#e5c38a;color:#231d15}
.weather b{font:600 24px var(--display);letter-spacing:3px;text-shadow:0 2px 7px #000}
.weather small{color:var(--tint);font-size:14px;letter-spacing:1px}
.weather[aria-pressed=true] b,.weather:hover b{color:#ffdfa4}
.forecast{position:relative;padding:32px 35px;margin-top:24px;display:grid;grid-template-columns:1fr 1fr .95fr;gap:30px;background:linear-gradient(120deg,#152637,#0e1a27);border-block:1px solid var(--rule)}
.forecast>div+div{border-left:1px solid var(--rule);padding-left:30px}
.kicker{font-size:13px;letter-spacing:2px;line-height:1.5;color:var(--gold);display:flex;align-items:center;gap:8px}
.forecast h3,.place h3,.season h3{font-size:23px;letter-spacing:1.5px;margin:10px 0 8px}
.forecast p,.place p,.season p{font-size:15px;line-height:1.9}
.inline{color:var(--gold);font-size:14px;font-weight:600;letter-spacing:1px;display:inline-flex;align-items:center;gap:4px}
.inline:hover{color:#fff1b8}
.forecast .inline{margin-top:10px}
.duo{display:grid;grid-template-columns:1.48fr 1fr;align-items:center;gap:4%}
.map{position:relative;isolation:isolate;border:1px solid #a580515e;aspect-ratio:1.5;background:var(--town) center/cover;box-shadow:0 10px 20px #0002,inset 0 0 50px #06111b9c}
.map:before{content:"";position:absolute;inset:6px;border:1px solid #f3d4986b;pointer-events:none}
.pin{position:absolute;left:var(--x);top:var(--y);transform:translate(-50%,-50%);font-size:14px;letter-spacing:1px;background:#09131eea;color:#fff1c9;border:1px solid #e4bc82;padding:4px 13px;box-shadow:0 4px 12px #0007;white-space:nowrap;min-height:36px}
.pin:after{content:"";position:absolute;width:8px;height:8px;transform:rotate(45deg);background:var(--gold);bottom:-5px;left:calc(50% - 4px)}
.pin[aria-pressed=true],.pin:hover{color:#201807;background:#f0ce90;border-color:#fff0c9;font-weight:600;box-shadow:0 0 20px #e3b05e7a}
.ledger{display:grid;gap:21px}
.place{min-height:150px}
.ledger .kicker{font-weight:bold}
.place h3{font-size:26px}
.tax-table{border-top:1px solid var(--rule);padding-top:16px;display:grid;gap:10px}
.tax-table strong{font-size:15px;letter-spacing:1.4px;color:#e7d6b6}
.tariffs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.tariffs>div{display:grid;gap:2px;padding:12px 5px;background:#2134466b;text-align:center}
.tariffs span{font-size:14px;color:var(--mist)}
.tariffs b{font:600 20px/1.6 var(--display);color:var(--gold)}
.tax-table p{font-size:14px}
figure.person{background:#0f1c29;border:1px solid #cfaf722e}
.portrait{background:var(--heroes) var(--x) var(--y)/201% 201%}
.person .portrait{aspect-ratio:1;display:flex;align-items:flex-end;position:relative;isolation:isolate}
.person .portrait:before{content:"";position:absolute;inset:0;background:linear-gradient(transparent 45%,#0f1c29 100%);z-index:-1}
.person h3{font-size:25px;letter-spacing:3px;padding:0 21px}
.person figcaption{display:grid;gap:15px;padding:6px 21px 22px}
.person p{font-size:14px;color:#c3d0dc}
.person .kicker{font-size:14px;color:var(--tint)}
.formula{margin-top:25px;background:#0d1823;display:grid;grid-template-columns:auto 1fr auto;gap:22px;align-items:center;padding:26px;border:1px solid var(--rule)}
.formula>svg{width:38px;height:38px;color:var(--gold)}
.formula h3{font-size:20px;letter-spacing:1px}
.formula p{font-size:14px;margin-top:6px}
.week{padding:0;list-style:none;display:grid;grid-template-columns:repeat(4,1fr);gap:0;margin-top:42px}
.week li{position:relative}
.week li:before{position:absolute;content:"";width:100%;top:6px;height:1px;background:linear-gradient(90deg,#b99966,#e6c78f)}
.week li:first-child:before{width:50%;left:50%}.week li:last-child:before{width:50%;left:0}
.week h3:before{display:block;content:"";width:11px;height:11px;transform:rotate(45deg);background:var(--gold);border:1px solid #ffedc5;box-shadow:0 0 0 4px #132536,0 0 0 5px #b99768;margin:auto auto 25px}
.week h3{text-align:center;font-size:20px;color:#efd39c}
.week p{font-size:15px;margin:10px auto 0;max-width:15em;padding-inline:12px;text-align:center}
.season{display:grid;grid-template-columns:1fr 1fr;gap:6%;border-block:1px solid var(--rule);margin-top:45px;padding:22px 0 30px}
.season h3{font-size:21px}
.bottom-action{margin-top:36px;text-align:center}
footer{padding:25px 0;background:#070d14;border-top:1px solid #c3a97929;font-size:13px;letter-spacing:1px;color:#92a7b9}
footer .shell{display:flex;align-items:center;justify-content:space-between;gap:16px}
footer a{white-space:nowrap;color:var(--gold)}


/* 推演 */
dialog{background:#0c1723;color:var(--ivory);width:min(950px,94vw);max-width:none;max-height:94dvh;padding:0;border:1px solid #b796617a;box-shadow:0 30px 110px #000c;overscroll-behavior:contain;scrollbar-color:#8c7453 #0c1723}
dialog::backdrop{background:#030a11d9;backdrop-filter:blur(5px)}
html:has(dialog[open]){overflow:hidden}
.sim-top,.sim-bottom,.between{display:flex;align-items:center;justify-content:space-between;gap:12px}
.sim-top{padding:18px 26px;background:#0e1a28;border-bottom:1px solid var(--rule)}
.sim-top h2{font-size:22px;letter-spacing:2px;display:flex;gap:10px;align-items:center}
.sim-top h2 svg{color:var(--gold)}
.small-btn{font-size:14px;color:#d1dde7;display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:40px}
.small-btn:disabled{opacity:.4}.small-btn:not(:disabled):hover{color:var(--gold)}
#dismiss{width:36px}
.sim-tools{display:flex;gap:18px;align-items:center}
#scenario{font-size:15px;border:1px solid #8faac24d;background:#0e1b29;color:#ebd4a6;padding:6px 22px 6px 10px;border-radius:0}
.sim-steps{display:flex;gap:4px;list-style:none;padding:0}
.sim-steps li{flex:1;padding:8px 4px;line-height:1.45;border-bottom:2px solid #273849;text-align:center;font-size:14px;color:#96acbe}
.sim-steps .now{color:#ffe0a0;border-color:#deb473;background:linear-gradient(transparent,#56452d71)}
.sim-steps .past{border-color:#876d49}
.stats{display:grid;grid-template-columns:repeat(4,1fr);margin:0 28px;padding:15px 0;border-bottom:1px solid #aab1b82e}
.stats div{text-align:center;display:flex;align-items:center;justify-content:center;gap:12px;color:var(--mist);font-size:14px}
.stats div+div{border-left:1px solid var(--rule)}
.stats strong{font:600 22px/1.4 Georgia,var(--display);color:var(--ivory)}
.stats div:first-child strong{color:var(--gold)}
.sim-grid{display:grid;grid-template-columns:.84fr 1.16fr;gap:24px;padding:20px 28px}
.fields{display:grid;gap:15px;align-content:start}
.sim-grid h3{font:600 15px/1.6 var(--body);letter-spacing:1px;color:#edd3a2}
.sim-grid h3 small{font:400 13px/1.6 var(--body);letter-spacing:0;color:var(--mist)}
.advice{font-size:14px;line-height:1.75;background:#142839;padding:12px 14px;color:#d9e8f4}
.advice strong{color:var(--cold);display:block;margin-bottom:3px}
.tax-choice,.crew,.orders,.kit{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:7px}
.kit,.crew{grid-template-columns:1fr 1fr}
.pick{background:#142435;border:1px solid #31475c;display:grid;gap:2px;justify-items:center;align-content:center;min-height:64px;font-size:14px;line-height:1.55;padding:7px 4px;color:#e7eff9}
.pick span{font-size:13px;color:#b2c6d7}
.pick:not(:disabled):hover,.pick[aria-pressed=true],.pick.done{border-color:#cdad75;background:#2e2c28;color:#f8d190}
.pick.done span,.pick[aria-pressed=true] span{color:#e5ceaa}
.pick:disabled:not(.done){color:#98aaba;background:#0c1823}
.pick:disabled:not(.done) span{color:#b0a79c}
.pick.face{display:flex;align-items:center;text-align:left;justify-content:flex-start;padding:6px;gap:10px}
.face .portrait{width:50px;height:50px;flex-shrink:0}
.face span{display:block}
.impact{font-size:13px;color:#a9c3da;margin-top:5px}
.wave-mini{margin-top:5px;font-size:14px;line-height:2.1;color:#ccdbe7}
.wave-mini div{display:flex;justify-content:space-between;border-bottom:1px solid #354350;padding:3px 0}
.wave-mini b{color:#e6c589;font-weight:500}
.sim-bottom{border-top:1px solid var(--rule);padding:17px 28px;background:#101e2c;position:sticky;bottom:0;z-index:2}
.sim-bottom p{font-size:14px;line-height:1.7;color:#c7d7e5;overflow-wrap:anywhere}
.sim-bottom .btn{min-height:45px;letter-spacing:1px;font-size:15px;padding-inline:22px}
#results{padding:20px 28px}
.verdict{text-align:center;padding:20px 0;background:radial-gradient(ellipse at center,#29433366,transparent 75%)}
.verdict h3{font-size:32px;letter-spacing:4px;color:#f2d692}
.verdict p{margin-top:8px;color:#d4e5ec;font-size:15px}
.lost h3{color:#efa886}
.results-table{border-collapse:collapse;width:100%;font-size:15px;text-align:center;margin:15px 0}
.results-table th,.results-table td{padding:10px 6px;border-bottom:1px solid #2f4253;color:#cfdfec}
.results-table th{color:#e7c58e;background:#192b3d;font-weight:500}
.results-table td:first-child{text-align:left}
#results p{font-size:14px}
.outcome{display:flex;flex-direction:column;gap:6px;padding:16px;background:#142536}
#records{margin-top:13px;font-size:14px;color:var(--mist)}summary{cursor:pointer;color:var(--gold)}#records p{margin:5px 0}
@media(min-width:1900px){.shell{width:min(84%,1440px)}}
@media(max-width:1130px){
 .shell{width:90%}.top-in{width:93%}.flow p{font-size:13px}.cover:before{background-position:57% 50%}.cover:after{background:linear-gradient(0deg,#080f18ed,transparent 15%),linear-gradient(90deg,#070e18a6,#08131e77 37%,transparent 67%)}
 .cover-copy p{font-size:15px;letter-spacing:.025em}
 .duo{grid-template-columns:1.25fr 1fr;gap:3%}.chapter{padding-block:60px}.ledger{gap:14px}.place{min-height:auto}.cal-list,.roster{gap:14px}.forecast{gap:20px;padding:25px 22px}.forecast>div+div{padding-left:20px}
 .person figcaption{padding:6px 14px 18px}.person h3{padding-left:14px}
}
@media(max-width:930px){
 :root{--bar:64px}.brand span{font-size:21px}.brand .crest{width:34px;height:42px}.brand{gap:7px}.top-in{gap:15px}.top .btn{padding:0 11px;font-size:13px}nav{gap:17px}nav a{font-size:14px;letter-spacing:.3px}
 .cover{height:460px}.cover:before{background-position:63% 50%}.cover-copy p{max-width:385px}.cover-copy h1{font-size:85px}.cover-actions{gap:14px}.cover-actions .btn{font-size:15px;min-width:auto;height:47px;padding:0 19px}
 .flow h3{font-size:18px}.flow p{max-width:9em;margin-inline:auto}.flow li:not(:last-child):after{width:34px}
 .duo{grid-template-columns:1fr;gap:25px}.map{max-height:460px;max-width:100%;width:100%;aspect-ratio:1.6}.ledger{grid-template-columns:1fr 1.1fr;gap:20px}.tax-table{padding-top:0;border-top:none}
 .forecast{grid-template-columns:1fr 1fr}.forecast>div:last-child{grid-column:1/-1;border:none;border-top:1px solid var(--rule);padding:16px 0 0}.forecast>div:last-child h3{display:inline-block;margin:4px 12px 0 0;font-size:18px}.forecast>div:last-child p{display:inline}.forecast .inline{display:flex}
 .formula{grid-template-columns:1fr auto}.formula>svg{display:none}.person h3,.weather b{font-size:21px}
 .sim-grid{grid-template-columns:1fr 1.2fr;gap:14px;padding:15px 18px}.stats{margin:0 18px}.pick{font-size:13px}.face .portrait{width:38px;height:44px}.pick.face{gap:6px}.face span{font-size:12px}
}
@media(max-width:770px){
 .top-in{width:90%;gap:16px}.top .btn{margin-left:auto;color:var(--gold);min-height:36px;padding:0 12px}.menu{display:grid;place-items:center;color:var(--gold);height:40px;width:30px;font-size:19px}
 nav{display:none;position:absolute;left:0;right:0;top:100%;height:auto;background:#0b1522;box-shadow:0 14px 30px #0006;padding:10px 5% 20px}
 nav.open{display:grid;gap:0}nav a{min-height:47px;border-top:1px solid #a7b9ca22;font-size:15px;letter-spacing:1.5px}
 nav a[aria-current]:before,nav a[aria-current]:after{display:none}
 .cal-list,.roster{grid-template-columns:repeat(2,minmax(0,1fr))}.weather{height:clamp(195px,49vw,310px)}.weather:before{background-position:var(--x) 44%}
 .section-title{font-size:26px;gap:14px}.section-title:before,.section-title:after{width:65px}
 .flow{grid-template-columns:1fr;max-width:450px;gap:18px;margin-inline:auto}.flow li{text-align:left}.flow a{display:grid;grid-template-columns:85px 1fr;column-gap:23px;row-gap:5px;align-items:end}.flow h3{font-size:19px}.flow p{max-width:none;margin:0;align-self:start;font-size:14px}
 .flow li:not(:last-child):after{display:none}.flow .treasure{grid-row:1/3;height:76px;margin:0 auto}.flow li+li:before{content:"";width:1px;height:16px;position:absolute;top:-16px;left:41px;background:linear-gradient(transparent,#c49b5f,transparent)}
 .flow li a:after{content:"";position:absolute;width:8px;height:8px;border:solid var(--gold);border-width:1px 1px 0 0;right:4%;top:45%;transform:rotate(45deg)}
 .week{grid-template-columns:1fr;gap:0;margin:28px 0 0}.week li{padding:0 0 24px 35px}.week li:last-child{padding-bottom:0}.week h3,.week p{text-align:left;max-width:none;padding:0}.week p{margin-top:6px}.week h3:before{position:absolute;left:7px;top:7px}
 .week li:before,.week li:first-child:before{width:1px;top:8px;left:13px;height:100%}.week li:last-child:before{display:none}
 .season{grid-template-columns:1fr;gap:18px;margin-top:28px}.formula{grid-template-columns:1fr;gap:16px}.formula .btn{justify-self:start}
 .chapter{padding:48px 0}.intro{font-size:15px;text-align:left;margin:18px auto 25px}.place h3{font-size:23px}
 .sim-grid{grid-template-columns:1fr}.sim-top{padding:12px 16px;gap:4px}.sim-top h2{font-size:18px}.sim-tools{gap:10px}.sim-bottom{padding:12px 16px}.stats{margin:0 16px}.stats div{flex-direction:column;gap:1px;font-size:13px}.stats strong{font-size:20px}.fields{gap:12px}.pick{font-size:14px}.face .portrait{width:48px;height:48px}.pick.face{gap:9px}.pick.face span{font-size:13px}
}
@media(max-width:680px){
 .cover{height:auto;display:block;background:#080f18;padding-top:clamp(185px,49vw,275px)}.cover:before{height:clamp(260px,68vw,390px);background-position:92% 48%}.cover:after{height:clamp(260px,68vw,390px);background:linear-gradient(0deg,#080f18 0%,#080f18ed 9%,transparent 43%)}
 .cover-copy{align-items:center;padding-bottom:43px;text-align:center}
 .cover-copy h1{font-size:clamp(66px,17vw,93px);line-height:1.26;margin:6px 0 10px}
 .cover-copy p{max-width:23em;font-size:14px;line-height:1.85;letter-spacing:.4px}
 .eyebrow{font-size:12px;letter-spacing:2.5px;gap:10px;text-shadow:0 2px 6px #000}.eyebrow:after{content:"";width:30px;height:1px;background:var(--gold)}.eyebrow:before{width:30px}
 .cover-actions{margin-top:23px;gap:12px;width:100%;justify-content:center}.cover-actions .btn{letter-spacing:1px;min-height:45px;height:46px;min-width:42%;padding:0 12px;font-size:14px;gap:7px}
 .bulletin{display:none}.core{padding:38px 0 42px}
 .section-title{font-size:25px;letter-spacing:3px;text-indent:3px;gap:12px}.section-title:before,.section-title:after{width:12vw}
 .ledger{grid-template-columns:1fr}.tax-table{padding-top:16px;border-top:1px solid var(--rule)}.map{aspect-ratio:1.34}.pin{font-size:13px;padding:4px 11px}.forecast{grid-template-columns:1fr;padding:21px 17px;gap:16px}.forecast>div+div{border:none;border-top:1px solid var(--rule);padding:16px 0 0}
 .forecast h3,.season h3{font-size:20px}.forecast h3{margin:6px 0}.forecast>div:last-child p{display:block}.forecast>div:last-child h3{margin:6px 0}.weather{padding:14px 4px;gap:3px}
 .weather b{font-size:19px}.weather small{font-size:12px}.weather .seal{width:31px;height:42px;right:9px}.weather .seal svg{width:19px;height:19px}
 .person figcaption{padding:6px 11px 15px;gap:8px}.person p,.person .kicker{font-size:13px}.person .kicker{letter-spacing:.55px}.person h3{font-size:20px;padding-left:11px}.formula{padding:20px}
 .tariffs span{font-size:13px}.tariffs b{font-size:18px}
 footer .shell{font-size:12px;letter-spacing:0}footer a{font-size:13px}
 dialog{width:100%;height:100dvh;max-height:100dvh;border:none}.sim-top{padding:8px 14px;position:sticky;top:0;z-index:1}.sim-top h2{font-size:17px;letter-spacing:.5px}.sim-top h2 svg{display:none}.sim-top .small-btn{font-size:13px}.sim-tools{gap:8px}
 #scenario{font-size:14px;padding:7px 4px}.sim-steps li{font-size:13px}.stats{margin:0 12px;padding:9px 0}.sim-grid{padding:12px 14px}.sim-bottom{display:grid;grid-template-columns:1fr;gap:8px;position:sticky;bottom:0;box-shadow:0 -5px 20px #060a1122;padding:10px 14px calc(10px + env(safe-area-inset-bottom))}.sim-bottom p{font-size:13px}.sim-bottom .btn{width:100%}
 #results{padding:12px 14px}.results-table{font-size:13px}.results-table th,.results-table td{padding:9px 3px}.verdict h3{font-size:26px}
}
@media(max-width:390px){
 .brand span{font-size:18px;letter-spacing:2px}.top-in{gap:8px}.top .btn{letter-spacing:0;gap:5px}.sim-top h2{font-size:15px}.sim-tools{gap:5px}.sim-top .icon{width:16px}.pick.face .portrait{width:33px;height:41px}.pick.face{gap:6px}.pick.face span{font-size:12px}.pick{font-size:13px}.sim-steps li{font-size:12px}.flow a{column-gap:14px}
}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}*,*:before,*:after{transition:none!important;animation:none!important}}
.small-break{display:none}
.intro{text-wrap:balance}
.formula p+p{margin-top:10px}
dialog[open]{display:flex;flex-direction:column}
dialog>*{flex-shrink:0}
.sim-bottom{margin-top:auto}
.pick .usage{color:inherit;font-size:12px;font-weight:400;letter-spacing:0}
@media(max-width:930px){
 .small-break{display:block}
 .cover-copy p{max-width:340px}
 .intro{text-wrap:pretty}
 .flow p{max-width:100%;font-size:12px}
}
@media(min-width:681px) and (max-width:950px){
 .cover:after{background:linear-gradient(0deg,#080f18ef,transparent 20%),linear-gradient(90deg,#060e18ad,#08131e8a 39%,transparent 68%)}
 .cover-copy h1{font-size:clamp(72px,10vw,85px)}
 .cover-actions .btn{padding:0 16px}
 .bulletin{right:4%;bottom:4%}
 .cover-actions{margin-top:23px}
}
@media(max-width:770px){
 .flow p{font-size:14px}
 .sim-top{position:sticky;top:0;z-index:3}
 .fields.intel{display:grid;grid-template-columns:1fr 1fr;gap:11px}
 .fields.intel .advice{grid-column:1/-1;padding:9px 12px;font-size:13px}
 .sim-grid{gap:12px}
 .sim-grid .wave-mini{font-size:13px}
 .wave-mini div{padding:0}
 .intel .impact{line-height:1.5}
 .wave-mini + .impact{display:none}
 .intel .instruction h3{margin-bottom:8px}
}
@media(max-width:680px){
 .fields.intel{grid-template-columns:1.12fr 1fr}
 .cover-copy p{max-width:100%}
 .sim-top{gap:2px}
 .sim-top h2{font-size:16px}
 .sim-tools{gap:11px}
 .sim-bottom{min-height:86px}.sim-top .small-btn:focus-visible{outline-offset:0}
 .sim-grid h3 small{font-size:12px}
 .sim-grid{scroll-margin-bottom:100px}
 .wave-mini{margin-top:4px}
 .sim-grid{padding:12px 13px}
 .sim-grid h3,.sim-grid .impact{letter-spacing:0}
 .stats{background:#0c1723;z-index:1}dialog{scroll-padding-block:65px 115px}
 .intel .impact{font-size:13px}
 .intel h3 small{display:none}
 .wave-mini b{font-size:12px}
 .sim-steps li{padding-block:6px}
 .advice strong{margin-bottom:2px}
}
@media(max-width:390px){
 .sim-tools{gap:7px}.sim-top h2{font-size:15px}
 .sim-top{padding-inline:10px}
 .fields.intel{grid-template-columns:1.3fr 1fr}
 .intel .wave-mini,.intel .impact,.sim-grid h3 small{font-size:12px}
 .sim-grid{scroll-margin-bottom:100px}
 .wave-mini div{line-height:2.3}
}
@media(max-width:355px){
 .sim-tools{gap:4px}#undo svg,#restart svg{display:none}
 .sim-grid h3 small{font-size:11px}
 .fields.intel{grid-template-columns:1fr}
 .intel .instruction h3{display:none}
 .intel .instruction p{margin:0}
 .pick.face{padding:5px 2px}
 .flow p{font-size:13px}.flow li a:after{right:1%}
 .kit .usage{display:none}
 .sim-grid .orders,.sim-grid .crew,.sim-grid .tax-choice{gap:4px}
 .sim-grid h3{font-size:14px}.sim-steps li{letter-spacing:0;font-size:11px}
}
:root{--hamlet:url("@@hamlet@@");--market:url("@@market@@");--capital:url("@@capital@@")}
.map[data-tier="1"]{background-image:var(--hamlet)}.map[data-tier="2"]{background-image:var(--market)}.map[data-tier="4"]{background-image:var(--capital)}
.city{padding-top:46px;background:radial-gradient(ellipse at 50% 0,#162738,transparent 80%)}.city .intro{margin-bottom:29px}
.city .duo{gap:4%;grid-template-columns:1.55fr 1fr}
.stages{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-bottom:9px}
.stages button{font:500 17px/1.5 var(--display);letter-spacing:1.5px;padding:11px 0;color:var(--mist);background:#122230;border-bottom:2px solid #405264}
.stages button[aria-pressed=true],.stages button:hover{color:#ffdb9e;background:linear-gradient(0deg,#433424,#211f1e);border-color:var(--gold)}
.ledger .btn{justify-self:start}.place{min-height:0}
.facts{display:flex;align-items:center;gap:12px;margin-top:12px;font-size:14px;color:var(--cold)}
.forecast h4{font:500 15px/1.5 var(--body);color:var(--gold);margin-top:12px}
.annotation{font-size:15px;margin:20px 0 0;text-align:center}
.frontier{grid-template-columns:repeat(5,1fr)}
.frontier em{display:block;font-size:13px;letter-spacing:1px}
#sim{width:min(1080px,96vw)}
#sim .sim-top{padding-block:11px}
#board:not([hidden]){display:grid;grid-template-columns:1fr 1.05fr;gap:22px;padding:18px 24px}
#board h3,#results h4{font:600 15px/1.55 var(--body);letter-spacing:.6px;color:#f4dbaa}
#board h3 small{font-size:13px;letter-spacing:0;color:#bcd0de;font-weight:400}
#board .map{width:100%;max-height:324px;aspect-ratio:1.5}
#board .pin{font-size:13px;letter-spacing:.3px;padding:4px 10px;min-height:32px}
#board .section-row{display:flex;flex-direction:column;gap:11px;min-width:0}
#board .advice{font-size:14px;padding:9px 12px;line-height:1.7}
#board .advice strong{margin:0 0 2px}
#board .build{padding:10px 13px;border:1px solid #485561;background:#132231}
#board p,#board .compact{line-height:1.7;font-size:13px;color:#becfde}
#board .build p{margin:5px 0}
.place-order{display:flex;align-items:center;gap:8px;justify-content:space-between;font-size:13px;color:#eacc91}
.pay,.recruit{font:500 14px/1.55 var(--body);background:#29364a;color:var(--ivory);padding:6px 12px;border:1px solid #65778a}
.pay:not(:disabled),.recruit:not(:disabled){background:#3a3026;color:#ffde9f;border-color:#b89054}
.pay:not(:disabled):hover,.recruit:not(:disabled):hover{background:#635036}
.pay:disabled,.recruit:disabled{color:#aebfd0;background:#192432;border-color:#2c4055}
#board .kit,#board .crew,#board .tax-choice{margin-top:6px}
#board .pick{min-height:54px;font-size:14px;line-height:1.55;padding-block:5px}
#board .pick span,#results .pick span{font-size:13px}
#board .tax-choice{grid-template-columns:repeat(4,1fr);gap:5px}
#board .tax-choice button span{font-size:12px}
#board .wave-mini{line-height:1.75;margin-top:2px}
#board .tags{display:flex;gap:5px 12px;flex-wrap:wrap}
#board .tags em{font-size:13px;color:#a5e4cd}
#board .tags span{font-size:13px;color:#b4c7d8}
#board .crew .pick{font-size:14px;gap:7px;text-align:left;line-height:1.4}
#board button .portrait{width:43px;height:43px}
#board .taxnote{font-size:12px;margin-top:3px}
#sim .stats{padding-block:11px}#sim .sim-bottom{padding-block:12px}
#sim .sim-bottom p{font-size:14px;max-width:55em}
#sim .sim-tools{gap:20px}
#results{padding:12px 26px 18px}
#results .verdict{padding-block:8px}
#results .verdict h3{font-size:25px}
#results .verdict p{margin-top:2px}
#results .results-table{margin:8px 0 16px}
#results .kit{margin:9px 0 12px}
#results .kit .pick{font-size:15px;min-height:64px}
#results .outcome{padding:12px 16px;margin-bottom:13px}
#results .hall{display:grid;grid-template-columns:1fr 1fr;gap:17px;margin:14px 0}
.hall section{background:#132334;padding:14px}
#results .hall p{margin-top:6px;color:#c4d2dd}
#results .entry{display:grid;grid-template-columns:152px auto;gap:16px;padding:10px 0;border-top:1px solid #2b3b4d}
#results .entry strong{color:#efd296;font-size:15px}
#results .entry p{color:#beccda}
#results .choice{color:var(--cold)}
@media(max-width:1000px){
 .city .duo{grid-template-columns:1.12fr 1fr;gap:3%}.city .ledger{grid-template-columns:1fr;gap:15px}
 .city .tax-table{border-top:1px solid var(--rule);padding-top:12px;gap:5px}
 #board:not([hidden]){grid-template-columns:1fr 1.1fr;gap:15px;padding:15px}
 #board .tax-choice button,#board .crew .pick{font-size:13px}
 #board .crew .pick span{font-size:12px}.frontier h3{font-size:18px}
}
@media(max-width:855px){
 .city .duo{grid-template-columns:1fr;gap:19px}
 #board:not([hidden]){grid-template-columns:1fr}
 #board .map{aspect-ratio:1.8;max-height:none}
 #sim{width:min(615px,100%);max-height:100dvh}
 #sim .sim-top{position:sticky;top:0;z-index:3}
 #sim .sim-tools{gap:12px}
 #board .section-row{gap:8px}
 #sim .sim-bottom p{font-size:13px}
 .ledger .btn{justify-self:center}
 .frontier p{font-size:14px}
}
@media(max-width:770px){
 .frontier{grid-template-columns:1fr}.frontier em{display:inline;margin-left:8px}
 .frontier p{margin-top:3px}
}
@media(max-width:680px){
 .city .intro{margin-bottom:18px}.stages button{font-size:15px;letter-spacing:.4px}
 #sim{width:100%}
 #sim .sim-top{padding:8px 12px}#sim .stats{padding-block:6px}
 #sim .sim-bottom{padding:8px 13px calc(8px + env(safe-area-inset-bottom))}
 #sim .sim-tools{gap:10px}
 #board:not([hidden]){padding:12px;gap:10px}
 #board .map{aspect-ratio:1.7}
 #board .pin{min-height:32px;font-size:12px}
 #board .build{padding:9px}
 #board .between{gap:6px}
 #board .between small{font-size:12px}
 #board .build h3{font-size:14px}
 #board h3 small{font-size:12px}
 #board .pay,#board .recruit{font-size:13px;padding:6px 8px}
 #board .pick span{font-size:12px}
 #board .tax-choice .pick{font-size:13px}
 #board .tax-choice button span{font-size:11px}
 #board .crew .pick{gap:6px}
 #board .crew .portrait{width:36px;height:40px}
 #results .hall{grid-template-columns:1fr;gap:9px}
 #results{padding:12px}
 #results .results-table{font-size:12px}
 #results .entry{grid-template-columns:1fr;gap:2px}
 #results .kit .pick{font-size:14px}
 .annotation{text-align:left;font-size:14px}
}
@media(max-width:365px){#sim .sim-tools{gap:7px}#sim .sim-tools svg{display:inline}#sim-title{font-size:14px}#sim .sim-tools #undo svg{display:none}#board .crew .pick .portrait{display:none}#board .recruit{font-size:12px}#board .build h3{font-size:13px}#board .between small{font-size:11px}#board .tax-choice button span{font-size:10px}}


.joint{z-index:2}
.stages button{display:flex;flex-direction:column;justify-content:end;align-items:center;padding:0 0 7px;gap:6px;font-size:16px;letter-spacing:1px;white-space:nowrap;border:1px solid #394b5b;color:#dbe4ee}
.stages button:before{content:"";width:100%;height:clamp(60px,5.2vw,80px);background:var(--preview) 50% 27% /cover;opacity:.8}
.stages button[aria-pressed=true],.stages button:hover{border-color:var(--gold)}
.stages button[aria-pressed=true]:before,.stages button:hover:before{opacity:1}
.stages button:nth-child(1){--preview:var(--hamlet)}
.stages button:nth-child(2){--preview:var(--market)}
.stages button:nth-child(3){--preview:var(--town)}
.stages button:nth-child(4){--preview:var(--capital)}
#board .gains{display:flex;gap:5px 9px;flex-wrap:wrap;font-size:13px;align-items:center;line-height:1.65;color:#94d4bb;justify-content:flex-start;text-align:left}
#board .gains:hover{text-decoration:underline}
#sim .btn:disabled{background:#75674f;color:#f8eecf;border-color:#988d75;box-shadow:none;filter:none}
#sim .sim-top h2{letter-spacing:1px}
#board .build small{color:#d2e3eb}
@media(max-width:590px){.stages button{font-size:14px;letter-spacing:0}.stages button:before{height:54px}.stages{gap:4px}#sim .stats strong{font-size:17px}}
@media(max-width:360px){.stages button{font-size:12px}#sim .stats strong{font-size:15px}#sim .sim-top h2{font-size:13px;letter-spacing:0}}


/* 专属材料与永久设施 */
.repeat-brief{margin-top:24px;display:flex;align-items:center;justify-content:space-between;gap:28px;padding:6px 2px}
.repeat-brief h3{font-size:21px;font-weight:600;letter-spacing:1px;color:var(--ivory)}
.repeat-brief .annotation{margin:7px 0 0;text-align:left;font-size:15px;line-height:1.75}
#sim #facilities.ready{color:#9af0ce;font-weight:600}
#board .pick .yield-note{color:#95dabc;font-size:12px}
#results .reward{color:var(--tone)}
.lab{padding:6px 0 3px;--metal:#e5bc79}
.lab h3{font-size:23px;letter-spacing:2px}
.lab>.between p{font-size:14px;color:var(--gold)}
.ore-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:16px 0 12px}
.ore-tab{padding:10px 10px;color:#c3d3e4;border:1px solid #31465a;background:#121f2f;display:flex;align-items:center;justify-content:center;gap:10px;font-size:15px}
.ore-tab .icon{color:var(--tone);width:23px;height:23px}
.ore-tab strong{font:600 21px Georgia,serif;color:var(--tone);margin-left:3px}
.ore-tab[aria-pressed=true],.ore-tab:hover{background:#1d3548;border-color:var(--tone);color:var(--tone)}
.ore-info{background-color:#142638;position:relative;overflow:hidden;isolation:isolate}
.ore-info:after{content:"";position:absolute;inset:0 0 0 58%;z-index:-1;background:var(--disasters) var(--x) 45%/404% auto no-repeat;mask-image:linear-gradient(90deg,transparent,#000 65%)}
.ore-info>div{max-width:72%;padding:17px 22px}
.ore-info strong{color:var(--tone);font:600 19px/1.5 var(--display);letter-spacing:1px}
#results .ore-info p{font-size:14px;color:#d6e4ee;margin-top:4px}
.site-pair{display:grid;grid-template-columns:repeat(2,1fr);gap:16px;margin:14px 0 10px}
.site-item{border:1px solid #374958;background:#101f2d;padding:16px 20px;display:flex;flex-direction:column}
#results .site-item h4{font:600 21px/1.4 var(--display);letter-spacing:1.8px;color:#ffedcd}
#results .site-item em{font-size:15px}
#results .site-item p{font-size:14px;color:#afc2d4}
#results .site-item .next-stat{color:#d7e8f4;margin:3px 0 13px}
.site-item .between:last-child{border-top:1px solid #2d4457;margin-top:auto;min-height:44px;padding-top:11px}
.site-item .between:last-child span{font-size:14px;color:var(--tone)}
.pips{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin:12px 0}
.pips i{display:block;transform:skew(-22deg);height:4px;background:#354959}
.pips i.lit{background:var(--tone);box-shadow:0 0 6px #93c8ff55}
#results .lab-foot{font-size:13px;line-height:1.8}
@media(max-width:855px){
 .repeat-brief{flex-direction:column;align-items:flex-start;gap:16px}
 .site-pair{grid-template-columns:1fr;gap:10px}
 .ore-tab{padding:8px 2px;gap:5px;font-size:14px}
 .ore-tab strong{font-size:18px}
 .ore-info>div{padding:12px 16px;max-width:80%}
 .ore-info:after{inset:0 0 0 72%}
}
@media(max-width:590px){
 .repeat-brief h3{font-size:18px;letter-spacing:0}.repeat-brief .annotation{font-size:14px}
 .repeat-brief{margin-top:18px}
 #sim .sim-top{gap:5px;padding-inline:10px}
 #sim .sim-tools{gap:11px;flex-shrink:0}
 #sim .sim-top h2{letter-spacing:0;font-size:15px;line-height:1.4}
 #sim .sim-tools .small-btn{font-size:13px}
 #sim .sim-tools #undo svg{display:none}
 #sim .sim-tools #dismiss{width:24px}
 .lab .between h3{font-size:20px}
 .ore-tab{display:grid;grid-template-columns:auto auto;gap:0 3px;font-size:13px;line-height:1.6}
 .ore-tab span{grid-column:1/3;grid-row:2}
 .ore-tab .icon{width:18px;height:18px}
 .ore-tabs{gap:5px;margin:10px 0}
 .ore-info>div{max-width:100%;padding:10px 12px}
 .ore-info:after{opacity:.23;inset:0 0 0 60%}
 #results .ore-info p,#results .site-item p{font-size:13px}
 .site-item{padding:12px 14px}
 #results .site-item h4{font-size:18px}
 .site-item .between:last-child{min-height:39px;padding-top:10px}
 .pips{margin:9px 0}
 .site-pair{margin-top:10px}
 #results .site-item .next-stat{margin:1px 0 9px}
}
@media(max-width:355px){#sim .sim-tools{gap:9px}#sim .sim-top h2{font-size:13px}}


</style>
</head>
<body>

<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true" style="position:absolute">
<defs>
<linearGradient id="metal" x2="0" y2="1"><stop stop-color="#fff0bb"/><stop offset="1" stop-color="#c29250"/></linearGradient>
<symbol id="crest" viewBox="0 0 54 62">
<path fill="url(#metal)" d="M27 0l4 8-4 4-4-4zM7 12l6 6 7-2-2 7-9 1zM47 12l-6 6-7-2 2 7 9 1zM27 11l6 12h-2v9h5v-5h4v5h4v-6h3v10L27 55 7 36V26h3v6h4v-5h4v5h5v-9h-2z"/>
<path fill="#0b1622" d="M25 23l2-3 2 3v5h-4zM22 47v-7q5-9 10 0v7l-5 5zM13 36h4v5l-4-4zM41 36h-4v5l4-4z"/>
<path fill="none" stroke="url(#metal)" stroke-width="2" d="M2 19l3 20 22 20 22-20 3-20M12 49l-8-3m38 3 8-3"/>
</symbol>
<symbol id="book" viewBox="0 0 24 24"><path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5Q16 3 12 6v14"/><path d="M5 8q2-.6 4 .5m-4 3q2-.6 4 .5m6-3.5q2-1 4-.5m-4 4q2-1 4-.5"/></symbol>
<symbol id="sword" viewBox="0 0 24 24"><path d="M3 3l4 1 12 13-2 2L4 7zM14 20l6-6m-2 4 4 4M14 8l3-4 4-1-1 4-4 4M8 13l-4 4 3 3 4-4M3 14l7 7M6 18l-4 4"/></symbol>
<symbol id="dice" viewBox="0 0 24 24"><path d="M12 2l10 5.5v10L12 23 2 17.5v-10zM2 7.5l10 5.6L22 7.5M12 13v10"/><g fill="currentColor" stroke="none"><circle cx="12" cy="7.4" r="1.4"/><circle cx="5.5" cy="12.5" r="1.1"/><circle cx="9" cy="17.9" r="1.1"/><circle cx="15.4" cy="17.7" r="1.1"/><circle cx="17.2" cy="15" r="1.1"/><circle cx="19" cy="12.4" r="1.1"/></g></symbol>
<symbol id="snow" viewBox="0 0 24 24"><path d="M12 1v22M9 3l3 3 3-3M9 21l3-3 3 3M2.5 6.5l19 11M2.5 17.5l19-11M3 10l4-1-1-4m12 14-1-4 4-1M3 14l4 1-1 4M18 5l-1 4 4 1"/></symbol>
<symbol id="fire" viewBox="0 0 24 24"><path d="M10 2c1 6-6 7-6 13a8 8 0 0 0 16 0q0-4-4-7l-1 5Q16 5 10 2Zm2 11q-3 3-3 6a3 3 0 0 0 6 0q0-3-3-6Z"/></symbol>
<symbol id="water" viewBox="0 0 24 24"><path d="M2 12q5-10 14-9 6 1 6 7c-4-4-8 0-4 3M2 15q3 3 6 0t6 0 8 0M2 20q3 3 6 0t6 0 8 0"/></symbol>
<symbol id="bolt" viewBox="0 0 24 24"><path d="M14 1 3 14h8l-1 9 11-14h-8z"/></symbol>
<symbol id="next" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></symbol>
<symbol id="menu-icon" viewBox="0 0 24 24"><path d="M2 6h20M2 12h20M2 18h20"/></symbol>
<symbol id="cross" viewBox="0 0 24 24"><path d="m5 5 14 14M19 5 5 19"/></symbol>
<symbol id="up" viewBox="0 0 24 24"><path d="m5 13 7-7 7 7m-7-7v15"/></symbol>
<symbol id="back" viewBox="0 0 24 24"><path d="m9 4-6 6 6 6M3 10h10q8 0 8 9"/></symbol>
<symbol id="cycle" viewBox="0 0 24 24"><path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/></symbol>
<symbol id="shield" viewBox="0 0 24 24"><path d="M12 2 3 5v6q1 7 9 11 8-4 9-11V5zM8 11l3 3 5-6"/></symbol>
</defs></svg>
<header class="top"><div class="top-in">
<a class="brand" href="#overview" aria-label="天灾领主，返回总览"><svg class="crest" aria-hidden="true"><use href="#crest"/></svg><span>天灾领主</span></a>
<nav aria-label="设计案章节" id="nav">
<a href="#overview" aria-current="location">玩法总览</a><a href="#town">城池成长</a><a href="#weather">天灾图鉴</a><a href="#defend">英雄守城</a><a href="#season">领土开拓</a>
</nav>
<button class="btn" data-sim="random"><svg class="icon" aria-hidden="true"><use href="#dice"/></svg>我的城池</button>
<button type="button" class="menu" aria-label="章节目录" aria-controls="nav" aria-expanded="false"><svg class="icon" aria-hidden="true"><use href="#menu-icon"/></svg></button>
</div></header>
<main>
<section class="cover" id="overview" aria-labelledby="title">
<div class="shell cover-copy">
<div class="eyebrow">城建策略 SLG <i></i> 设计案 V2.1</div>
<h1 id="title">天灾领主</h1>
<p>从一座木寨起家，把它建成<strong>世代相传的王都</strong>。<br>初遇天灾，改建永久设施。<br class="small-break">天灾再临，提炼专属材料升级。</p>
<div class="cover-actions">
<button class="btn gold" data-sim="city"><svg class="icon" aria-hidden="true"><use href="#crest"/></svg><span id="start-title">建造我的城</span></button>
<a class="btn" href="#town"><svg class="icon" aria-hidden="true"><use href="#book"/></svg>查看设计案</a>
</div>
</div>
<a class="bulletin" href="#weather" id="frost"><span class="ice"><svg class="icon" aria-hidden="true"><use href="#snow"/></svg></span><span><small>首周示例</small><b>永冬寒潮</b></span><svg class="icon" aria-hidden="true"><use href="#next"/></svg></a>
<div class="joint" aria-hidden="true"><svg viewBox="0 0 164 38" fill="none" stroke="#d5b373"><path d="m0 19 51-3 14 3-14 3zM164 19l-51-3-14 3 14 3z" fill="#d5b373" stroke="none"/><path d="m61 19 21-14 21 14-21 14Z" fill="#0d1725"/><path d="m67 19 15-10 15 10-15 10Z"/><path fill="#ebcd91" d="m82 11 3 6 6 2-6 2-3 6-3-6-6-2 6-2Z"/></svg></div>
</section>
<section class="chapter city" id="town" aria-labelledby="city-title"><div class="shell">
<h2 class="section-title" id="city-title">从木寨到王都</h2>
<p class="intro">每位城主经营一座永久主城。切换领主堡等级，看看旧村口如何变成王都的正门。</p>
<div class="duo">
<div>
<div class="stages" role="group" aria-label="预览城池外观"></div>
<div class="map atlas" role="group" aria-label="预览城镇建筑" id="atlas"></div>
</div>
<div class="ledger">
<div class="place" id="place" aria-live="polite"></div>
<div class="tax-table">
<strong>同一支施工队，先建什么？</strong>
<p>选一项工程开工，下一次征税后竣工。派农民服徭役能开采木石，代价是本轮少收税。先建民居能扩充劳力，先升工坊能省下以后每周的锻造费。</p>
<p><em>开局有 240 金、24 份木石和 12 名农民。</em>城破不掉建筑等级，不扣库存，周一城墙自动修满。</p>
</div>
<button class="btn gold" data-sim="city">进入我的城池 <svg class="icon" aria-hidden="true"><use href="#next"/></svg></button>
</div>
</div>
</div></section>
<section class="chapter alt" id="weather" aria-labelledby="disaster-title"><div class="shell">
<h2 class="section-title" id="disaster-title">天灾留下的建筑</h2>
<p class="intro">每四周随机排出四种天灾，跨轮也不连出同一种。点选灾种，看看本周能为城里添什么。</p>
<div class="cal-list" id="cal-list" role="group" aria-label="切换天灾"></div>
<div class="forecast" id="forecast" aria-live="polite"></div>
<div class="repeat-brief"><div><h3>再遇同种天灾，改建与升级可以同时进行</h3><p class="annotation">每周最多新建一座设施。天灾再临时，若道具对应的设施已建成，重造这件道具就能提炼 1 枚专属材料。即使守城失利也能拿到材料。</p><p class="annotation">材料跨周保留，进入「我的城池 → 设施」即可使用。从一级升到五级，四次升级依次消耗 1、2、3、4 枚。</p></div><button class="btn" id="try-upgrade" data-sample="0">试演设施升级</button></div>
</div></section>
<section class="chapter" id="defend" aria-labelledby="defend-title"><div class="shell">
<h2 class="section-title" id="defend-title">英雄长驻城中</h2>
<p class="intro">每人首次召唤花 80 金，加入后永久效忠。周日挑两人出战，换将免费。每人每波抵挡 15 点，克制时再挡 26 点。</p>
<div class="roster" id="roster"></div>
<div class="formula">
<svg class="icon" aria-hidden="true"><use href="#shield"/></svg>
<div><h3>城墙多一级，就能把战线往外推一步</h3>
<p>三波基础冲击为 56、70、90。造好军用道具，再派出两名能分别克制一波的英雄，城墙合计承受 74 点。留守木寨可余 26 点，争夺风车谷还会多挨 30 点。把城墙升到二级，进军风车谷后还能剩 46 点。</p></div>
<button class="btn" data-sim="hall">查看我的守军</button>
</div>
</div></section>
<section class="chapter alt" id="season" aria-labelledby="season-title"><div class="shell">
<h2 class="section-title" id="season-title">把城外变成领地</h2>
<p class="intro">留守主城的基础冲击固定。想开疆拓土时，再把防线前移。守住新据点，它的产出从下周起归你。</p>
<ol class="week frontier" id="frontier"></ol>
<div class="season">
<div><h3>一周的三道城令</h3><p>周一公布天灾，首次征税前可造民用道具。周三、周五各受灾一次。三天都能招募、派工、征税，工程在征税后完工。周日军用道具和阵容就位，选择留守或争夺下一个据点。</p></div>
<div><h3>下周一，接着建设</h3><p>本周用过的道具耗尽，完工的设施和专属材料永久保留。领地、建筑、英雄、人口、余钱和木石全部继承。败退只会错过本次扩张和 40 金守城赏，已占据点不会丢失。四周后只重排灾情，城市照常发展。</p></div>
</div>
<div class="formula dock-info"><svg class="icon" aria-hidden="true"><use href="#crest"/></svg><div><h3>王都奇观 · 浮空船坞</h3><p>领主堡升到四级，施工队就能在王都建造浮空船坞。先打基座，再铸龙骨、装气囊、造旗舰。四期共需 3,500 金、290 份木石，一级陨铁窑可省 80 金，五级可省 160 金。每期单独完工，未完的工程可留到下周接着建。</p><p>拿下龙脊王关并完成旗舰后，可挑战第六处领地「云上海域」。每波额外 100 点冲击，胜利后永久获得天穹领主称号与远航旗。</p></div></div><div class="bottom-action"><button class="btn gold" data-sim="city">经营我的领地</button></div>
</div></section>
</main>
<footer><div class="shell"><span>天灾领主　/　游戏设计案 V2.1　·　单城连续推演</span><a href="#overview">回到顶部 <svg class="icon" aria-hidden="true"><use href="#up"/></svg></a></div></footer>
<dialog id="sim" aria-labelledby="sim-title">
<div class="sim-top">
<h2 id="sim-title">我的城池</h2>
<div class="sim-tools">
<button id="facilities" class="small-btn">设施</button>
<button id="chronicle" class="small-btn">城史</button>
<button id="undo" class="small-btn"><svg class="icon" aria-hidden="true"><use href="#back"/></svg>撤销</button>
<button id="dismiss" aria-label="关闭" class="small-btn" autofocus><svg class="icon" aria-hidden="true"><use href="#cross"/></svg></button>
</div></div>
<ol class="sim-steps" aria-label="周进度"><li>周一 · 预警</li><li>周三 · 灾临</li><li>周五 · 告急</li><li>周日 · 守城</li></ol>
<div id="stats" class="stats"></div>
<div id="board"></div><div id="results" hidden></div>
<div class="sim-bottom"><p id="message" role="status"></p><button id="advance" class="btn gold"></button></div></dialog>

<script>
'use strict';
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
const icon=id=>'<svg class="icon" aria-hidden="true"><use href="#'+id+'"/></svg>';
const heroes=[
 {name:'雷蒙',role:'铁壁骑士',type:'重甲',skill:'盾墙',desc:'在城门前列阵，截停冲锋的重甲巨兽。',color:'#f3cc89'},
 {name:'希雅',role:'林地游侠',type:'飞行',skill:'穿云箭',desc:'抢占塔楼，从空中击落扑向城墙的飞兽。',color:'#93deca'},
 {name:'薇拉',role:'赤焰法师',type:'集群',skill:'灼热火环',desc:'在墙外燃起火圈，阻断成群涌来的小型怪兽。',color:'#ffad8f'},
 {name:'布鲁诺',role:'符文工匠',type:'首领',skill:'破城重弩',desc:'把重弩留到最后一波，瞄准兽潮首领的弱点。',color:'#a9cefa'}
];
const calamities=[
 {name:'永冬寒潮',icon:'snow',tint:'#b6e5ff',hint:'严寒减税',civil:'恒温炉芯',harm:'周三、周五征税时，每名农民少缴 2 金。',war:'熔火箭簇',penalty:'寒冰为兽群覆甲，每波冲击增加 25 点。',extra:[25,25,25],waves:['霜牙狼群','冰甲猛犸','冰冠狼王'],types:[2,0,3]},
 {name:'陨星火雨',icon:'fire',tint:'#ffc395',hint:'火雨灼墙',civil:'耐火覆瓦',harm:'周三、周五清晨，城墙各损失 25 点耐久。',war:'折光穹顶',penalty:'首领引来陨火，第三波冲击增加 75 点。',extra:[0,0,75],waves:['灰烬翼兽','噬火虫群','熔岩巨龙'],types:[1,2,3]},
 {name:'怒海洪潮',icon:'water',tint:'#a2edda',hint:'农田停工',civil:'浮木栈桥',harm:'周三、周五各有 3 人避险，当轮不缴税，也不采集。',war:'分洪闸门',penalty:'兽群乘浪撞门，第一波冲击增加 75 点。',extra:[75,0,0],waves:['铁壳巨蟹','潮汐翼蛇','深渊海皇'],types:[0,1,3]},
 {name:'苍穹雷暴',icon:'bolt',tint:'#dfc1ff',hint:'商路中断',civil:'引雷铜塔',harm:'周三、周五的税金收入各减少 35 金，最低为零。',war:'绝缘护阵',penalty:'落雷击穿守军阵线，第二波冲击增加 75 点。',extra:[0,75,0],waves:['雷翼鹰群','磁甲犀牛','风暴泰坦'],types:[1,0,3]}
];
const menu=$('.menu'),nav=$('#nav');
function toggleMenu(open){menu.setAttribute('aria-expanded',open);nav.classList.toggle('open',open);menu.innerHTML=icon(open?'cross':'menu-icon')}
menu.onclick=()=>toggleMenu(!nav.classList.contains('open'));
document.addEventListener('click',e=>{if(nav.classList.contains('open')&&!e.composedPath().includes(menu))toggleMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){toggleMenu(false);menu.focus()}});
const chapters=all('nav a').map(a=>[a,$(a.hash)]);
let waiting=false;
function updateNav(){
 const top=$('.top').offsetHeight;
 let active=chapters.filter(([a,el])=>el.getBoundingClientRect().top<=top+80).at(-1)||chapters[0];
 if(window.innerHeight+scrollY>=document.documentElement.scrollHeight-3)active=chapters.at(-1);
 chapters.forEach(([a])=>{if(a===active[0])a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
 waiting=false;
}
window.addEventListener('scroll',()=>{if(!waiting){requestAnimationFrame(updateNav);waiting=true}},{passive:true});
window.addEventListener('resize',updateNav);updateNav();


const dockNames=['悬空基座','铸铁龙骨','风帆气囊','领主旗舰'];
const dockBill=s=>[500+s.dock*250-power(s,2),50+s.dock*15];
function dockUI(s){
 if(s.lv[0]!==4)return '';
 if(s.dock===4)return '<p class="dock">浮空船坞已竣工 · 旗舰可前往云上海域。</p>';
 const [cash,mat]=dockBill(s),pending=s.task===4;
 const note=pending?'施工中':s.task!==null?'施工队忙碌':s.gold<cash?'还差 '+(cash-s.gold)+' 金':s.mat<mat?'还差 '+(mat-s.mat)+' 木石':'开工';
 return '<div class="build dock"><h3>浮空船坞 · '+(s.dock+1)+'/4　'+dockNames[s.dock]+'</h3><div class="place-order"><span>'+cash+' 金 · '+mat+' 木石</span><button class="pay" data-action="dock" '+(note==='开工'?'':'disabled')+'>'+note+'</button></div></div>';
}
function allowPush(s){return s.land<5||s.land===5&&s.dock===4}


const tiers=['木寨','石堡','城邦','王都'],buildNames=['领主堡','民居','工坊','城墙'];
const costs=[[90,230,460],[60,150,310],[70,160,320],[80,190,380]],materials=[12,28,52];

const relicNames=['寒霜晶','陨火岩','潮汐珠','雷鸣石'];
const landmarkNames=['地热温室','霜冻壕沟','陨铁窑','赤焰箭塔','水运商港','环城水道','雷晶锯场','驭雷高塔'];
const siteTable=[
 [4,1,'每周迁入 # 人，受住房上限约束'],
 [20,5,'第一波额外抵挡 # 点'],
 [20,5,'每项城建和每期船坞省 # 金'],
 [20,5,'第二波额外抵挡 # 点'],
 [15,3,'每轮征税额外收入 # 金'],
 [35,5,'城墙耐久上限增加 # 点'],
 [6,1,'每轮征税额外产出 # 份木石'],
 [25,5,'第三波额外抵挡 # 点']
];
const maxRank=5;
const kind=i=>Math.floor(i/2);
const sitePower=(i,l)=>l?siteTable[i][0]+(l-1)*siteTable[i][1]:0;
const siteText=(i,l)=>siteTable[i][2].replace('#',sitePower(i,l));
const power=(s,i)=>sitePower(i,s.ranks[i]);
const relicDrop=s=>s.tools.reduce((count,made,k)=>count+Number(made&&s.sites.includes(s.id*2+k)),0);
const relicLabel=(id,n)=>relicNames[id]+' × '+n;
const canImprove=(s,i)=>s.ranks[i]>0&&s.ranks[i]<maxRank&&s.stock[kind(i)]>=s.ranks[i];
const available=s=>s.sites.filter(i=>canImprove(s,i));
function loadCity(data){
 const s={dock:0,...data};
 s.stock=relicNames.map((_,i)=>s.stock?.[i]??0);
 s.ranks=landmarkNames.map((_,i)=>s.sites.includes(i)?s.ranks?.[i]||1:0);
 // An old report can be open when the HTML is updated. Grant its reward only at rollover.
 if(s.report){delete s.report.scrap;s.report.drop=relicDrop(s)}
 return s;
}
function upgradeSite(s,i){
 if(s.report||!canImprove(s,i))return '';
 const id=kind(i),spent=s.ranks[i];
 s.stock[id]-=spent;
 s.ranks[i]++;
 const change=landmarkNames[i]+'升至 '+s.ranks[i]+' 级';
 s.work.push(change+'（消耗'+relicLabel(id,spent)+'）');
 return change+'，'+siteText(i,s.ranks[i])+'。';
}
function siteLab(s){
 const id=labKind,d=calamities[id];
 const tabs=calamities.map((c,j)=>`<button class="ore-tab" style="--tone:${c.tint}" data-ore="${j}" aria-pressed="${j===id}">${icon(c.icon)}<span>${relicNames[j]}</span><strong>${s.stock[j]}</strong></button>`).join('');
 const cards=[id*2,id*2+1].map(i=>{
  const level=s.ranks[i],full=level>=maxRank,cost=level,need=cost-s.stock[id],tool=i%2?d.war:d.civil;
  const action=full?'已满级':s.report?'结算后可升级':need>0?'还差 '+need+' 枚':'升至 '+(level+1)+' 级';
  return `<div class="site-item">
  <div class="between"><h4>${landmarkNames[i]}</h4><em>${level?level+' 级':'未建造'}</em></div>
  <div class="pips" aria-hidden="true">${Array.from({length:maxRank},(_,j)=>`<i class="${j<level?'lit':''}"></i>`).join('')}</div>
  ${level?`<p>当前　${siteText(i,level)}</p><p class="next-stat">${full?'已达到最高等级。':'下级　'+siteText(i,level+1)}</p>
  <div class="between"><span>${full?'永久生效':relicLabel(id,cost)}</span><button class="pay" data-action="improve" data-n="${i}" aria-label="${landmarkNames[i]}，${action}" ${s.report||!canImprove(s,i)?'disabled':''}>${action}</button></div>`:
  `<p>一级　${siteText(i,1)}</p><p class="next-stat">在${d.name}中制造${tool}，战后选择改建。</p><div class="between"><span>首次改建免费</span></div>`}</div>`;
 }).join('');
 return `<section class="lab" style="--tone:${d.tint};--x:${id*100/3}%">
 <div class="between"><h3>灾后设施</h3><p>已建成 ${s.sites.length} / 8</p></div>
 <div class="ore-tabs" role="group" aria-label="切换专属材料">${tabs}</div>
 <div class="ore-info"><div><strong>${d.name} · ${relicNames[id]}</strong>
 <p>${d.civil}对应${landmarkNames[id*2]}，${d.war}对应${landmarkNames[id*2+1]}。设施建成后，每重造一件对应道具，战后可得 1 枚${relicNames[id]}。</p></div></div>
 <div class="site-pair">${cards}</div>
 <p class="lab-foot">两座设施共用${relicNames[id]}。四次升级依次消耗 1、2、3、4 枚。升级立即生效，不占施工队。未用材料可跨周保存。</p></section>`;
}


const lands=[['风车谷',10,'每周迁入 2 人'],['黑松林',20,'每周获得 12 份木石'],['河畔矿镇',35,'每周获得 45 金'],['白岩哨塔',55,'每波多抵挡 10 点'],['龙脊王关',75,'获得王旗，每周收入 80 金'],['云上海域',100,'永久解锁天穹领主称号与远航旗']];
const textAt=(i,l)=>[
 l===1?'解锁基础税令与城建':`每次征税额外获得 ${(l-1)*10} 金`,
 `容纳 ${16+(l-1)*8} 名农民`,
 l===1?'可制造民用与军用道具':`两种道具每件节省 ${(l-1)*10} 金`,
 `基础耐久 ${100+50*(l-1)} 点`][i];
const increments=['每次征税多收 10 金，改变城貌','增加 8 个住房，迁入 4 人','每件抗灾道具省 10 金','城墙耐久上限增加 50 点'];
const portrait=i=>`style="--x:${i%2?100:0}%;--y:${i>1?100:0}%;--tint:${heroes[i].color}"`;
const pins=(levels,selected,attr)=>buildNames.map((name,i)=>`<button class="pin" ${attr}="${i}" aria-pressed="${selected===i}" style="--x:${[51,19,81,50][i]}%;--y:${[21,49,50,80][i]}%">${name} · ${levels[i]}级</button>`).join('');
let bookTier=1,bookPlace=0;
function preview(){
 const i=bookPlace,l=bookTier;
 $('.stages').innerHTML=tiers.map((t,x)=>`<button data-tier-choice="${x+1}" aria-pressed="${x+1===l}">${['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][x]} · ${t}</button>`).join('');
 $('#atlas').dataset.tier=l;
 $('#atlas').innerHTML=pins([l,l,l,l],i,'data-place');
 $('#place').innerHTML=`<span class="kicker">${icon('crest')} 同级示例 · ${tiers[l-1]}</span><h3>${buildNames[i]} ${l} 级</h3><p>${textAt(i,l)}。${[
 '领主堡决定城貌。升级前，至少两座配套建筑要达到领主堡当前等级。',
 '每升一级能多住 8 人，并立即迁入 4 人。还可以花 30 金主动招募 4 人。',
 '每级都降低两种图纸的制造费用。四级工坊造齐一套，每周比一级省 60 金。',
 '城防上限随等级永久提高。兽潮只消耗当周耐久，周一免费恢复。'
 ][i]}${i?'配套建筑最多高出领主堡一级。':''}</p><div class="facts">${l<4?'下一级需要 '+costs[i][l-1]+' 金和 '+materials[l-1]+' 份木石':'已达最高等级'}</div>`;
}
$('.stages').onclick=e=>{if(e.target.dataset.tierChoice){bookTier=+e.target.dataset.tierChoice;preview();$('[data-tier-choice="'+bookTier+'"]').focus({preventScroll:true})}};
$('#atlas').onclick=e=>{if(e.target.dataset.place!=null){bookPlace=+e.target.dataset.place;preview();$('[data-place="'+bookPlace+'"]').focus({preventScroll:true})}};
preview();
$('#frontier').innerHTML=lands.slice(0,5).map(([title,extra,benefit],i)=>`<li><h3>${title}</h3><p><em>每波冲击 +${extra}</em>${benefit}</p></li>`).join('');
$('#roster').innerHTML=heroes.map((h,i)=>`<figure class="person" ${portrait(i)}><div class="portrait"><h3>${h.name}</h3></div><figcaption><span class="kicker">${h.role} · 克制${h.type}</span><p><em>${h.skill}</em>　${h.desc}</p></figcaption></figure>`).join('');
$('#cal-list').innerHTML=calamities.map((d,i)=>`<button class="weather" style="--tint:${d.tint};--x:${i*100/3}%" aria-controls="forecast" data-weather="${i}"><span class="seal">${icon(d.icon)}</span><b>${d.name}</b><small>${d.hint}</small></button>`).join('');
function showWeather(i){
 $('#try-upgrade').dataset.sample=i;
 const d=calamities[i];
 all('.weather').forEach((el,j)=>el.setAttribute('aria-pressed',j===i));
 $('#forecast').innerHTML=[0,1].map(k=>{
  const n=landmarkNames[i*2+k],b=siteText(i*2+k,1);
  return `<div><span class="kicker">${k?'军用 · 基价 80 金':'民用 · 基价 50 金'}</span><h3>${k?d.war:d.civil}</h3><p>${k?d.penalty:d.harm}${k?'开战':'周一征税'}前造好可免除。</p><h4>战后可改建为${n}</h4><p>一级 · ${b}。<br>五级 · ${siteText(i*2+k,5)}。</p></div>`;
 }).join('')+`<div><span class="kicker">周日兽潮 · ${d.name}</span><h3>${d.waves[2]}</h3><p>依次迎战${d.waves.join('、')}。</p><h4>专属材料 · ${relicNames[i]}</h4><p>${landmarkNames[i*2]}与${landmarkNames[i*2+1]}共用，可自由分配。</p><button class="inline" data-trial="${i}">独立试演 · 不影响存档 ${icon('next')}</button></div>`;
}
showWeather(0);all('.weather').forEach(el=>el.onclick=()=>showWeather(+el.dataset.weather));$('#frost').onclick=()=>showWeather(0);
const dlg=$('#sim'),days=['周一','周三','周五','周日'],policies=['轻税','常税','重税','徭役'],saveKey='lord.city.v2';
const clone=obj=>JSON.parse(JSON.stringify(obj));
const fresh=id=>({week:1,id,dock:0,turn:0,gold:240,mat:24,pop:12,lv:[1,1,1,1],used:[id],rate:1,task:null,damage:0,tools:[false,false],owned:[],party:[],sites:[],stock:[0,0,0,0],ranks:Array(8).fill(0),land:0,forward:false,record:[],work:[],report:null});
const cap=s=>16+(s.lv[1]-1)*8;
const has=(s,i)=>s.sites.includes(i);
const maxHP=s=>100+(s.lv[3]-1)*50+power(s,5);
const kitPrice=(s,i)=>[50,80][i]-(s.lv[2]-1)*10;
const planPrice=(s,i)=>costs[i][s.lv[i]-1]-power(s,2);
const affordable=(s,i)=>{
 const l=s.lv[i];
 if(l>=4)return '已满级';
 if(i>0&&l>s.lv[0])return '先升领主堡';
 if(i===0&&s.lv.slice(1).filter(n=>n>=l).length<2)return '需两座 '+l+' 级配套';
 let short=[];
 if(s.gold<planPrice(s,i))short.push((planPrice(s,i)-s.gold)+' 金');
 if(s.mat<materials[l-1])short.push((materials[l-1]-s.mat)+' 木石');
 return short.length?'缺 '+short.join('、'):'';
};
function levy(s,k=s.rate){
 const exposed=s.turn>0&&!s.tools[0];
 const labor=s.pop-(exposed&&s.id===2?3:0);
 const unit=[3,5,7,3][k]-(exposed&&s.id===0?2:0);
 const cash=Math.max(0,labor*unit+10*(s.lv[0]-1)+power(s,4)-(exposed&&s.id===3?35:0));
 const mat=(k===3?labor:0)+power(s,6);
 const pop=Math.min(cap(s),Math.max(4,s.pop+[2,0,-2,0][k]));
 return {cash,mat,pop};
}
function collect(s){
 const receipt=levy(s);s.gold+=receipt.cash;s.mat+=receipt.mat;s.pop=receipt.pop;
 let msg=`${days[s.turn]}收入 ${receipt.cash} 金、${receipt.mat} 木石。`;
 if(s.task===4){const piece=dockNames[s.dock];s.dock++;s.task=null;s.work.push(piece);msg+=piece+'建成！浮空船坞 '+s.dock+'/4。';}else if(s.task!==null){
  const i=s.task;s.task=null;s.lv[i]++;
  if(i===1)s.pop+=4;
  const name=buildNames[i]+s.lv[i]+'级';
  s.work.push(name);msg+=`${name}竣工，${textAt(i,s.lv[i])}。`;
 }
 s.turn++;s.rate=1;
 if(s.turn<3&&s.id===1&&!s.tools[0]){s.damage+=25;msg+='火雨灼墙，耐久 −25。'}
 return msg;
}
function resolveFight(s){
 const d=calamities[s.id];let hp=maxHP(s)-s.damage;
 const rows=[56,70,90].map((base,i)=>{
  const extra=(s.tools[1]?0:d.extra[i])+(s.forward?lands[s.land][1]:0);
  const block=s.party.length*15+(s.party.includes(d.types[i])?26:0)+(s.land>=4?10:0)+power(s,[1,3,7][i]);
  if(hp<=0)return null;
  const loss=Math.max(0,base+extra-block);hp=Math.max(0,hp-loss);
  return {hit:base+extra,block,loss,hp};
 });
 const choices=[s.id*2,s.id*2+1].filter((n,i)=>s.tools[i]&&!has(s,n));
 return {rows,hp,win:hp>0,choices,choice:choices.length===1?choices[0]:null,drop:relicDrop(s)};
}
function rollover(s){
 const r=s.report,d=calamities[s.id];
 if(r.choices.length&&r.choice===null)return false;
 const gained=r.win&&s.forward?lands[s.land][0]:'';
 if(r.win)s.gold+=40;
 if(gained)s.land++;
 if(r.choice!==null){s.sites.push(r.choice);s.ranks[r.choice]=1}
 s.stock[s.id]+=r.drop;
 const payout=r.drop?relicLabel(s.id,r.drop):"";
 const rewards=[...s.work,gained,r.choice!==null?landmarkNames[r.choice]+' 1 级':'',payout].filter(Boolean);
 s.record.push({week:s.week,weather:d.name,win:r.win,gains:rewards.join('、')||'城池与库存保留',hp:r.hp});
 const cash=(s.land>=3?45:0)+(s.land>=5?80:0),wood=s.land>=2?12:0;
 const settlers=Math.min(cap(s)-s.pop,power(s,0)+(s.land>=1?2:0));
 s.pop+=settlers;s.gold+=cash;s.mat+=wood;
 if(s.used.length===4)s.used=[];
 const pool=[0,1,2,3].filter(i=>i!==s.id&&!s.used.includes(i));s.id=pool[Math.floor(Math.random()*pool.length)];s.used.push(s.id);
 Object.assign(s,{turn:0,week:s.week+1,rate:1,report:null,work:[],tools:[false,false],forward:false,damage:0});
 return `第 ${s.week} 周，城墙已修满。${payout?"已入库 "+payout+"，点「设施」升级。":""}${cash||wood||settlers?'本周领地与工程带来 '+cash+' 金、'+wood+' 木石、'+settlers+' 人。':'建筑、库存和已召唤英雄全部继承。'}`;
}
let campaign=fresh(0),permanentUndo=[],state,undoList,trial=false,chron=false,lab=false,labKind=0,focusIndex=0,saveOK=true;
try{
 const raw=localStorage.getItem(saveKey);
 if(raw){const o=JSON.parse(raw);if(o.data&&o.data.lv?.length===4){campaign=loadCity(o.data);permanentUndo=(o.history||[]).map(loadCity);}}
}catch{saveOK=false}
function save(){
 if(trial)return;
 campaign=state;permanentUndo=undoList;
 try{localStorage.setItem(saveKey,JSON.stringify({data:state,history:undoList}));saveOK=true}catch{saveOK=false}
 $('#start-title').textContent='继续建设';
}
if(campaign.week>1||campaign.turn||campaign.task!=null||campaign.gold!==240)$('#start-title').textContent='继续建设';
const remember=()=>{undoList.push(clone(state));if(undoList.length>24)undoList.shift()};
function begin(mode,temporary){
 trial=temporary;lab=false;chron=mode==='hall';focusIndex=0;
 state=trial?fresh(+mode):campaign;undoList=trial?[]:permanentUndo;
 dlg.showModal();
 paint(trial?'试演不影响主城。关闭后，回到「我的城池」继续原进度。':state.week===1&&!state.turn?'点地图选择建筑，开工后征税即可完工。':'已回到上次的进度。',true);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-sim],[data-trial],[data-sample]');if(!b)return;
 if(b.dataset.sample!==undefined){const id=+b.dataset.sample;begin(id,true);state.sites=[id*2,id*2+1];for(const i of state.sites)state.ranks[i]=1;state.stock[id]=2;labKind=id;lab=true;paint('试演已备好两座一级设施和 2 枚'+relicNames[id]+'。可直接升级，不影响主城存档。',true);return}
 if(dlg.open){lab=false;chron=true;paint('',true);return}begin(b.dataset.sim??b.dataset.trial,b.dataset.trial!==undefined);
});
$('#dismiss').onclick=()=>dlg.close();
$('#chronicle').onclick=()=>{lab=false;chron=!chron;paint('',true)};
$('#facilities').onclick=()=>{
 chron=false;lab=!lab;
 if(lab)labKind=kind(available(state)[0]??(state.sites.find(i=>state.stock[kind(i)])??state.id*2));
 paint('',true);
};
$('#undo').onclick=()=>{
 if(!undoList.length)return;state=undoList.pop();chron=false;
 focusIndex=state.task===4?0:state.task??0;save();paint('已撤销上一步。',true);
};


function buildUI(s){
 const task=s.task!==null&&s.task!==4,i=task?s.task:focusIndex,l=s.lv[i];
 const lock=s.task===4?'施工队忙碌':affordable(s,i);
 const canRecruit=cap(s)-s.pop>=4&&s.gold>=30;
 return `<div class="build">
 <div class="between"><h3>${buildNames[i]} · ${l} 级</h3><small>${task?'施工中 · 征税后完工':'点地图切换建筑'}</small></div>
 <p>${l===4?textAt(i,l)+'。已达最高等级。':increments[i]+'。'}</p>
 ${l===4?'':`<div class="place-order"><span>${planPrice(s,i)} 金 · ${materials[l-1]} 木石</span><button class="pay" data-action="build" ${task||lock?'disabled':''}>${task?'已开工':lock||'升至 '+(l+1)+' 级'}</button></div>`}</div>
 <div class="between"><h3>招募农民 <small>　4 人 / 30 金</small></h3><button data-action="people" class="recruit" ${canRecruit?'':'disabled'}>${canRecruit?'招募 4 人':cap(s)-s.pop<4?'住房不足':'还差 '+(30-s.gold)+' 金'}</button></div>`;
}
function taxUI(s){
 return `<div><h3>颁布税令 <small>　预计本轮实收</small></h3>
 <div class="tax-choice">${policies.map((pol,k)=>{
 const {cash,mat,pop}=levy(s,k);
 return `<button class="pick" data-action="tax" data-n="${k}" aria-pressed="${s.rate===k}"><b>${pol}</b><span>${cash} 金 · ${mat} 材</span><span>税后 ${pop} 人</span></button>`
 }).join('')}</div><p class="taxnote">轻税与徭役每人 3 金，常税 5 金，重税 7 金。轻税增 2 人，重税减 2 人。服役者另采 1 份木石。人口至少保留 4 人。</p></div>`;
}
function toolsUI(s,d){
 return `<div><h3>抗灾工坊 <small>　新建或提炼${relicNames[s.id]}</small></h3><div class="kit">
 ${s.tools.map((done,i)=>{
 const owned=has(s,2*s.id+i),cost=kitPrice(s,i),late=!i&&s.turn>0,disabled=done||late||cost>s.gold;
 return `<button data-action="craft" data-n="${i}" class="pick ${done?'done':''}" ${disabled?'disabled':''}><b>${i?d.war:d.civil}</b><span>${i?'军用':'民用'} · ${done?'已启用':late?'工期已过':cost>s.gold?'还差 '+(cost-s.gold)+' 金':cost+' 金'}</span><span class="yield-note">${owned?relicNames[s.id]+' × 1':'可建'+landmarkNames[s.id*2+i]}</span></button>`;
 }).join('')}</div></div>`;
}
function heroUI(s){
 return `<div><h3>守城阵容 <small>　首召 80 金 · 已上阵 ${s.party.length}/2</small></h3><div class="crew">
 ${heroes.map((h,i)=>{
 const owned=s.owned.includes(i),active=s.party.includes(i),lock=!active&&(s.party.length>=2||(!owned&&s.gold<80));
 return `<button data-action="hero" data-n="${i}" class="pick face" ${lock?'disabled':''} aria-pressed="${active}"><i class="portrait" ${portrait(i)}></i><div><b>${h.name}</b><span>${h.type} · ${active?'已上阵':s.party.length>=2?'满员':owned?'可上阵':lock?'金币不足':'召唤'}</span></div></button>`
 }).join('')}</div><p class="taxnote">点已上阵的英雄可换将。永久招募，换将不退金币。每波每人抵挡 15 点，克制再挡 26 点。</p></div>`
}
function clashUI(s){
 const land=allowPush(s)?lands[s.land]:null,r=resolveFight(s),d=calamities[s.id];
 return `<div><h3>部署防线</h3>${land?`<div class="kit"><button class="pick" data-action="safe" aria-pressed="${!s.forward}">留守主城<span>常规兽潮</span></button><button class="pick" data-action="push" aria-pressed="${s.forward}">争夺${land[0]}<span>每波冲击 +${land[1]}</span></button></div><p class="impact">拿下${land[0]}后，${land[2]}。</p>`:(s.land===6?'远航旗已升起。天穹领主统辖六处领地。':'王关已夺下。将领主堡升至 4 级，建完浮空船坞即可前往云上海域。')}</div>
 <div><h3>战前侦察 <small>　${r.win?'预计剩余 '+r.hp+' 点耐久':'预计无法守住'}</small></h3><div class="wave-mini">${d.waves.map((name,i)=>`<div><span>${name} · ${heroes[d.types[i]].type}</span><b>${r.rows[i]?r.rows[i].hit+' 冲击 ／ 挡 '+r.rows[i].block:'尚未接战'}</b></div>`).join('')}</div></div>`;
}
function gains(s){
 const buffs=[];
 if(s.lv[0]>1||has(s,4))buffs.push('每轮税金 +'+(10*(s.lv[0]-1)+power(s,4)));
 if(s.lv[2]>1)buffs.push('每件减 '+(s.lv[2]-1)*10+' 金');
 if(maxHP(s)>100)buffs.push('城防 +'+(maxHP(s)-100));
 return [...buffs,...s.sites.map(i=>landmarkNames[i]+' '+s.ranks[i]+'级')].map(b=>'<span>'+b+'</span>').join('');
}
function weekUI(s){
 const d=calamities[s.id],sun=s.turn===3;
 return `<div class="section-row">
 <div class="between"><h3>${tiers[s.lv[0]-1]} <small>　领地 ${s.land}/6 · 永久设施 ${s.sites.length}/8</small></h3><em class="compact">${s.land===6?'天穹领主':s.land===5?'王旗领主':'主城 '+s.lv[0]+' 级'}</em></div>
 <div class="map" data-tier="${s.lv[0]}" role="group" aria-label="主城建筑">${pins(s.lv,s.task===4?focusIndex:s.task??focusIndex,'data-focus')}</div>
 ${gains(s)?`<button class="gains" data-sim="hall" title="查看城史">${gains(s)} ${icon('next')}</button>`:""}
 ${sun?`<div class="advice"><strong>${d.name} · 军情</strong>${s.tools[1]?'军用道具已消除额外冲击。':d.penalty}${s.forward?'若争夺失败，原有领土和资产仍然保留。':'胜利奖励 40 金。'}</div><p id="inspect">${buildNames[focusIndex]} · ${textAt(focusIndex,s.lv[focusIndex])}。本周施工已结束。</p>`:`<div class="advice"><strong>${d.name} · ${s.turn===0?'民用道具限周一制造':s.tools[0]?'民用防护已生效':'灾情持续中'}</strong>${s.tools[0]?'民用道具已保护城镇。':d.harm}${s.tools[1]?'军用道具就绪。':d.penalty}</div><p>周日将迎战${d.types.map(t=>heroes[t].type).join('、')}敌军。${s.owned.length?'可从 '+s.owned.length+' 名常驻英雄中选将。':'建议留 160 金，周日首次召唤两人。'}</p>`}
 </div><div class="section-row">${sun?toolsUI(s,d)+heroUI(s)+clashUI(s):buildUI(s)+toolsUI(s,d)+taxUI(s)+dockUI(s)}</div>`;
}
function reportUI(s){
 const r=s.report,d=calamities[s.id],success=s.forward&&r.win;
 return `<div class="verdict ${r.win?'':'lost'}"><h3>${success?'占领'+lands[s.land][0]:r.win?'守城成功':'防线失守'}</h3>
 <p>${r.win?'获得 40 金守城赏。'+(success?'从下周起，'+lands[s.land][2]+'。':''):'没有失去任何建筑、库存或领地。'}下周城墙免费修复。</p></div>
 <table class="results-table"><thead><tr><th>怪兽</th><th>冲击</th><th>抵挡</th><th>伤害</th><th>剩余耐久</th></tr></thead><tbody>
 ${r.rows.map((w,i)=>`<tr><td>${d.waves[i]}</td>${w?`<td>${w.hit}</td><td>${w.block}</td><td>${w.loss}</td><td>${w.hp}</td>`:'<td colspan="4">防线已失守</td>'}</tr>`).join('')}</tbody></table>
 <div class="outcome">${r.drop?`<p class="reward" style="--tone:${d.tint}">${icon(d.icon)} ${relicLabel(s.id,r.drop)}　进入下周时入库，可在「设施」中升级。</p>`:""}<p><em>本周建设</em>　${s.work.length?s.work.join('、'):'本周没有新工程'}</p><p><em>永久保留</em>　${buildNames.map((b,i)=>b+s.lv[i]+'级').join(' · ')}　／　${s.owned.length} 名英雄　／　${s.land+(success?1:0)} 处领地</p></div>
 ${r.choices.length?`<h4>战后改建 · ${r.choices.length===1?'已选中唯一可建项目':'两种方案只能选一项'}</h4><div class="kit">${r.choices.map(i=>`<button data-action="convert" data-n="${i}" class="pick" aria-pressed="${r.choice===i}"><b>${i%2?d.war:d.civil} → ${landmarkNames[i]}</b><span>${siteText(i,1)}</span></button>`).join('')}</div><p>改建不花费额外资源。选择会永久保留，从下周一开始生效。</p>`:r.drop?'':'<p>本周没有制造抗灾道具，未获得改建项目或材料。</p>'}`;
}
function hallUI(s){
 const lines=(title,arr)=>`<section><h4>${title}</h4>${arr.map(t=>`<p>${t}</p>`).join('')||'<p>尚未解锁</p>'}</section>`;
 return `<div class="hall">
 ${lines('主城 · '+tiers[s.lv[0]-1],s.lv.map((l,i)=>buildNames[i]+l+' 级 · '+textAt(i,l)).concat(s.lv[0]===4?['浮空船坞 '+s.dock+'/4 · '+(dockNames[s.dock]?'待建'+dockNames[s.dock]:'旗舰就绪')]:[]))}
 ${lines('常驻英雄',s.owned.map(i=>heroes[i].name+' · '+heroes[i].role+' · 克制'+heroes[i].type))}
 ${lines('灾后工程',s.sites.map(i=>landmarkNames[i]+' '+s.ranks[i]+' 级 · '+siteText(i,s.ranks[i])))}
 ${lines('城外领地',lands.slice(0,s.land).map(l=>l[0]+' · '+l[2]))}
 </div><h4>历周纪事</h4><p>本周新增　${s.work.join('、')||'暂未完工'}</p>
 ${s.record.slice().reverse().map(e=>`<div class="entry"><strong>第 ${e.week} 周 · ${e.weather}</strong><p>${e.win?'守住城池':'防线失守'}，剩余耐久 ${e.hp}　／　${e.gains}</p></div>`).join('')}`;
}
function paint(message,scroll=false,refocus){
 const s=state,r=s.report,review=!!r||chron||lab;
 $('#facilities').textContent=lab?'返回':'设施'+(!r&&available(s).length?' ↑':'');
 $('#facilities').classList.toggle('ready',!!(!lab&&!r&&available(s).length));
 $('#sim-title').textContent=(trial?'试演 · ':'')+'第 '+s.week+' 周 · '+calamities[s.id].name;
 $('#undo').disabled=!undoList.length||chron;$('#chronicle').textContent=chron?'返回':'城史';
 all('.sim-steps li').forEach((x,i)=>{x.className=i===s.turn?'now':i<s.turn?'past':''});
 $('#stats').innerHTML=[['金币',s.gold],['木石',s.mat],['农民',s.pop+'/'+cap(s)],['城墙耐久',(r?r.hp:maxHP(s)-s.damage)+'/'+maxHP(s)]].map(([n,v])=>`<div>${n}<strong>${v}</strong></div>`).join('');
 $('#board').hidden=review;$('#results').hidden=!review;
 $('#results').innerHTML=lab?siteLab(s):chron?hallUI(s):r?reportUI(s):'';
 if(!review)$('#board').innerHTML=weekUI(s);
 const submit=$('#advance');
 submit.disabled=!!(!chron&&!lab&&r&&r.choices.length&&r.choice===null);
 submit.textContent=chron||lab?(r?'返回战报':'返回城池'):r?(submit.disabled?'先选择改建项目':'进入第 '+(s.week+1)+' 周'):s.turn===3?'迎战兽潮':'征税 +'+levy(s).cash+' 金 · 到'+days[s.turn+1];
 const hint=lab?(r?'先确认战报，下一周即可升级。':trial?'独立试演，不会改动主城存档。':'专属材料只能用于同一种天灾的两座设施。'):chron?(trial?'这是独立试演，不改动主城。':'进度保存在此浏览器中。'):r?(submit.disabled?'选择本周留下的永久工程。':'确认后封存本周战报。'):'所有建筑与英雄永久保留。';
 $('#message').textContent=(!trial&&!saveOK?'浏览器未允许存档，当前进度只在本页保留。':'')+(message||hint);
 if(scroll)dlg.scrollTop=0;
 if(refocus){
  const node=(review?$("#results"):$("#board")).querySelector(refocus);
  if(node&&!node.disabled)node.focus({preventScroll:true});else if(!submit.disabled)submit.focus({preventScroll:true});
 }
}
function perform(type,n){
 const s=state;
 let msg='';
 if(type==='improve'&&(!lab||s.report||kind(n)!==labKind||!canImprove(s,n)))return;
 remember();
 if(type==='improve'){msg=upgradeSite(s,n)}else if(type==='dock'){const [gold,mat]=dockBill(s);s.gold-=gold;s.mat-=mat;s.task=4;msg=dockNames[s.dock]+'正在施工，征税后完工。'}else if(type==='build'){
  const i=focusIndex;
  s.gold-=planPrice(s,i);s.mat-=materials[s.lv[i]-1];s.task=i;
  msg=buildNames[i]+'施工中，本轮征税后竣工。';
 }else if(type==='people'){
  s.pop+=4;s.gold-=30;msg='新招募 4 名农民，本轮即可参与生产。';
 }else if(type==='craft'){
  s.gold-=kitPrice(s,n);s.tools[n]=true;
  msg='道具已生效。'+(has(s,2*s.id+n)?'战后获得 '+relicLabel(s.id,1)+'。':'战后可改建为'+landmarkNames[2*s.id+n]+'。');
 }else if(type==='tax'){
  s.rate=n;const t=levy(s);msg=`本轮将收 ${t.cash} 金、${t.mat} 份木石，税后有 ${t.pop} 人。`;
 }else if(type==='hero'){
  if(s.party.includes(n)){s.party=s.party.filter(i=>n!==i);msg=heroes[n].name+'暂离阵容，仍留在城中。'}
  else{
   if(!s.owned.includes(n)){s.gold-=80;s.owned.push(n);s.work.push('招募'+heroes[n].name)}
   s.party.push(n);msg=heroes[n].name+'上阵，克制'+heroes[n].type+'敌人。';
  }
 }else if(type==='convert'){
  s.report.choice=n;msg='已选'+landmarkNames[n]+'，进入下周后生效。';
 }else if(type==='safe'||type==='push'){
  s.forward=type==='push';msg=s.forward?'争夺新据点，失败也不会丢失旧领地。':'留守主城，守住可获得 40 金。';
 }
 save();paint(msg,false,`[data-action="${type}"]${n!==null?'[data-n="'+n+'"]':''}`);
}
dlg.addEventListener('click',e=>{
 const el=e.target.closest('button');if(!el||el.disabled)return;
 if(el.dataset.ore!==undefined){
  labKind=+el.dataset.ore;paint('',false,'[data-ore="'+labKind+'"]');return;
 }
 if(el.dataset.focus!==undefined){
  if(state.task!==null&&state.task!==4){$('#message').textContent=buildNames[state.task]+'正在施工。征税完工后可选择另一项工程。';return}
  focusIndex=+el.dataset.focus;paint('',false,`[data-focus="${focusIndex}"]`);
 }else if(el.dataset.action)perform(el.dataset.action,el.dataset.n===undefined?null:+el.dataset.n);
});
$('#advance').onclick=()=>{
 if(chron||lab){chron=false;lab=false;paint('',true);return}
 const s=state;
 let msg='';
 remember();
 if(s.report){
  msg=rollover(s);focusIndex=0;
 }else if(s.turn===3)s.report=resolveFight(s);
 else msg=collect(s);
 save();paint(msg,true);
};


</script>
<!-- Ma Shan Zheng font license
@@fontlicense@@
-->
<script type="application/json" id="illustration-prompts">
@@sources@@
</script>
</body>
</html>
