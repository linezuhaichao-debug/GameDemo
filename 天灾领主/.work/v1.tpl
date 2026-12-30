<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#080f18">
<title>天灾领主 · SLG 游戏设计案</title>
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
<a href="#overview" aria-current="location">玩法总览</a><a href="#weather">天灾图鉴</a><a href="#town">城池经营</a><a href="#defend">英雄守城</a><a href="#season">赛季规则</a>
</nav>
<button class="btn" data-sim="random"><svg class="icon" aria-hidden="true"><use href="#dice"/></svg>沙盘推演</button>
<button type="button" class="menu" aria-label="章节目录" aria-controls="nav" aria-expanded="false"><svg class="icon" aria-hidden="true"><use href="#menu-icon"/></svg></button>
</div></header>
<main>
<section class="cover" id="overview" aria-labelledby="title">
<div class="shell cover-copy">
<div class="eyebrow">生存策略 SLG <i></i> 游戏设计案</div>
<h1 id="title">天灾领主</h1>
<p>每周，一场<strong>随机天灾</strong>降临你的城邦。<br>招募农民，征税筑城，<br class="small-break">锻造抗灾道具，召唤英雄抵御兽潮。</p>
<div class="cover-actions">
<a class="btn gold" href="#core"><svg class="icon" aria-hidden="true"><use href="#book"/></svg>阅读设计案</a>
<button type="button" class="btn" data-sim="0"><svg class="icon" aria-hidden="true"><use href="#sword"/></svg>推演一周</button>
</div>
</div>
<a class="bulletin" href="#weather" id="frost"><span class="ice"><svg class="icon" aria-hidden="true"><use href="#snow"/></svg></span><span><small>本周天灾</small><b>永冬寒潮</b></span><svg class="icon" aria-hidden="true"><use href="#next"/></svg></a>
<div class="joint" aria-hidden="true"><svg viewBox="0 0 164 38" fill="none" stroke="#d5b373"><path d="m0 19 51-3 14 3-14 3zM164 19l-51-3-14 3 14 3z" fill="#d5b373" stroke="none"/><path d="m61 19 21-14 21 14-21 14Z" fill="#0d1725"/><path d="m67 19 15-10 15 10-15 10Z"/><path fill="#ebcd91" d="m82 11 3 6 6 2-6 2-3 6-3-6-6-2 6-2Z"/></svg></div>
</section>
<section class="core" id="core" aria-labelledby="core-title">
<div class="shell">
<h2 class="section-title" id="core-title">核心玩法循环</h2>
<ol class="flow">
<li><a href="#weather"><span class="treasure" style="--x:0%"></span><h3>预知天灾</h3><p>周一揭晓灾情与兽潮</p></a></li>
<li><a href="#town" data-place="0"><span class="treasure" style="--x:24.8%"></span><h3>招民征税</h3><p>招募农民，调节税率</p></a></li>
<li><a href="#town" data-place="1"><span class="treasure" style="--x:50%"></span><h3>扩建城池</h3><p>增建民居，加固城墙</p></a></li>
<li><a href="#town" data-place="2"><span class="treasure" style="--x:74.5%"></span><h3>锻造道具</h3><p>按本周灾情分批赶制</p></a></li>
<li><a href="#defend"><span class="treasure" style="--x:99.8%"></span><h3>英雄守城</h3><p>召唤英雄，迎战兽潮</p></a></li>
</ol></div></section>
<section class="chapter" id="weather" aria-labelledby="disaster-title"><div class="shell">
<h2 class="section-title" id="disaster-title">天灾图鉴</h2>
<p class="intro">周一全服随机降下一种天灾，不与上周重复。选中天灾，查看专属图纸与兽潮。</p>
<div class="cal-list" id="cal-list" role="group" aria-label="切换天灾"></div>
<div class="forecast" id="forecast" aria-live="polite"></div>
</div></section>
<section class="chapter alt" id="town" aria-labelledby="city-title"><div class="shell">
<h2 class="section-title" id="city-title">城池经营</h2>
<p class="intro">每位玩家都是城主，初始有 140 金、12 名农民和 100 点城墙耐久。点选建筑查看用途。</p>
<div class="duo">
<div class="map" role="group" aria-label="城池建筑地图">
<button class="pin" data-place="0" aria-pressed="true" style="--x:51%;--y:23%">领主堡</button>
<button class="pin" data-place="1" aria-pressed="false" style="--x:18%;--y:47%">民居</button>
<button class="pin" data-place="2" aria-pressed="false" style="--x:80%;--y:49%">工坊</button>
<button class="pin" data-place="3" aria-pressed="false" style="--x:50%;--y:80%">城门</button>
</div>
<div class="ledger">
<div class="place" aria-live="polite" id="place"></div>
<div class="tax-table">
<strong>12 名农民单次缴税</strong>
<div class="tariffs"><div><span>轻税 · 3 金</span><b>36 金</b><span>吸引 2 人</span></div><div><span>常税 · 5 金</span><b>60 金</b><span>人口不变</span></div><div><span>重税 · 7 金</span><b>84 金</b><span>流失 2 人</span></div></div>
<p>按征税前的人数计算。缴税后再迁入或迁出，人口不超过住房上限，最低保留 4 人。</p>
</div>
</div></div></div></section>
<section class="chapter" id="defend" aria-labelledby="defend-title"><div class="shell">
<h2 class="section-title" id="defend-title">英雄守城</h2>
<p class="intro">周日可指定召唤两名英雄，每名 80 金。每人每波抵挡 15 点冲击，克制时再挡 26 点。</p>
<div class="roster" id="roster"></div>
<div class="formula">
<svg class="icon" aria-hidden="true"><use href="#shield"/></svg>
<div><h3>三波攻城后，城墙剩 1 点耐久也算胜利</h3><p>首周三波冲击依次为 56、70、90。加上天灾的额外冲击，再扣除英雄抵挡，余量伤及城墙。耐久归零时城破。</p><p><em>周日算例</em>　周一招 4 人，三次征常税共收 240 金。算上开局的 140 金，扣除招募费和两件道具，余 220 金。召唤两人后，最后 60 金用来加固，还是存到下周？</p></div>
<button class="btn" data-sim="sunday"><svg class="icon" aria-hidden="true"><use href="#sword"/></svg>试排阵容</button>
</div>
</div></section>
<section class="chapter alt" id="season" aria-labelledby="season-title"><div class="shell">
<h2 class="section-title" id="season-title">赛季规则</h2>
<p class="intro">四周为一季，首领每周增加 15 点冲击。可预先安排税率和守军，周日离线也能参战。</p>
<ol class="week">
<li><h3>周一 · 预警</h3><p>公布兽潮顺序。第一次征税前赶制民用道具，或把钱投进民居。</p></li>
<li><h3>周三 · 灾临</h3><p>天灾第一次侵袭。民用道具自动生效，随后招民、征税。</p></li>
<li><h3>周五 · 告急</h3><p>天灾再次侵袭。收完最后一笔税，补齐军备或加固城墙。</p></li>
<li><h3>周日 · 决战</h3><p>20 时锁定阵容，连战三波怪兽。战后查看每波损伤和守城奖励。</p></li>
</ol>
<div class="season">
<div><h3>下一周保留什么？</h3><p>保留民居和农民，人口不足 12 人补到 12 人。城墙修复到 100，临时加固、抗灾道具与英雄契约到期。守住可结转最多 60 金，城破则失去余款。两者都再领 140 金重建款。</p></div>
<div><h3>邻城如何合作？</h3><p>五位城主可结盟。周六可给盟友送 30 金，每城限收、送各一次。造出至少一件本周道具并守住城池得 1 枚勋章，造齐两件、保有至少 16 人再各得 1 枚。联盟集齐 30 枚解锁城旗。季末重置城池和勋章，保留城旗与战报。</p></div>
</div>
<div class="bottom-action"><button class="btn gold" data-sim="random"><svg class="icon" aria-hidden="true"><use href="#dice"/></svg>随机天灾，推演一周</button></div>
</div></section>
</main>
<footer><div class="shell"><span>天灾领主　/　游戏设计案 V1.0　·　首版数值供推演</span><a href="#overview">回到顶部 <svg class="icon" aria-hidden="true"><use href="#up"/></svg></a></div></footer>
<dialog id="sim" aria-labelledby="sim-title">
<div class="sim-top">
<h2 id="sim-title"><svg class="icon" aria-hidden="true"><use href="#dice"/></svg>首周推演</h2>
<div class="sim-tools">
<select id="scenario" aria-label="选择推演天灾" title="更换天灾，重新推演"></select>
<button id="undo" class="small-btn"><svg class="icon" aria-hidden="true"><use href="#back"/></svg>撤销</button>
<button id="restart" class="small-btn"><svg class="icon" aria-hidden="true"><use href="#cycle"/></svg>重来</button>
<button id="dismiss" aria-label="关闭推演" class="small-btn" autofocus><svg class="icon" aria-hidden="true"><use href="#cross"/></svg></button>
</div></div>
<ol class="sim-steps" aria-label="周进度"><li>周一 · 预警</li><li>周三 · 灾临</li><li>周五 · 告急</li><li>周日 · 决战</li></ol>
<div id="stats" class="stats"></div>
<div id="board" class="sim-grid"></div>
<div id="results" hidden></div>
<div class="sim-bottom">
<p id="message" role="status"></p>
<button id="advance" class="btn gold"></button>
</div>
</dialog>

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
 {name:'永冬寒潮',icon:'snow',tint:'#b6e5ff',hint:'严寒减税',civil:'恒温炉芯',harm:'周三、周五征税时，每名农民少缴 2 金。',war:'熔火箭簇',penalty:'寒冰为兽群覆甲，每波冲击增加 25 点。',extra:[25,25,25],waves:['霜牙狼群','冰甲猛犸','冰冠狼王'],types:[2,0,3],tip:'先招 4 人，再造恒温炉芯。三次常税共收 240 金。'},
 {name:'陨星火雨',icon:'fire',tint:'#ffc395',hint:'火雨灼墙',civil:'耐火覆瓦',harm:'周三、周五清晨，城墙各损失 25 点耐久。',war:'折光穹顶',penalty:'首领引来陨火，第三波冲击增加 75 点。',extra:[0,0,75],waves:['灰烬翼兽','噬火虫群','熔岩巨龙'],types:[1,2,3],tip:'覆瓦能保全 50 点耐久，比战前临时加固少花 10 金。'},
 {name:'怒海洪潮',icon:'water',tint:'#a2edda',hint:'洪水迫迁',civil:'浮木栈桥',harm:'周三、周五清晨，各有 3 名农民撤离，至少留下 4 人。',war:'分洪闸门',penalty:'兽群乘浪撞门，第一波冲击增加 75 点。',extra:[75,0,0],waves:['铁壳巨蟹','潮汐翼蛇','深渊海皇'],types:[0,1,3],tip:'若没造栈桥，试用轻税安置流民，让后续两次征税仍有足够人手。'},
 {name:'苍穹雷暴',icon:'bolt',tint:'#dfc1ff',hint:'落雷毁金',civil:'引雷铜塔',harm:'周三、周五清晨，落雷各摧毁最多 35 金库存。',war:'绝缘护阵',penalty:'落雷击穿守军阵线，第二波冲击增加 75 点。',extra:[0,75,0],waves:['雷翼鹰群','磁甲犀牛','风暴泰坦'],types:[1,0,3],tip:'两次落雷最多带走 70 金。先造铜塔能省下召唤英雄的钱。'}
];
const places=[
 ['领主堡','颁布税令','周一、周三、周五各收一次税。先招人，再按全城人数征税。比如花 30 金招来 4 人，三次常税能多收 60 金，净赚 30 金。'],
 ['民居','招募与扩建','初始可住 16 人。花 30 金招募 4 名农民，须有 4 个空位。再花 50 金扩建一次，住房上限提高到 24。越早扩建，新增人口交税的次数越多。'],
 ['工坊','制造当周道具','每周按灾情开放两张新图纸，每张限造一次。周一征税前花 50 金做民用道具，可免两次民生损失。周日开战前花 80 金做军用道具，可消除额外冲击。'],
 ['城门','加固与驻防','花 60 金加固一次，城墙耐久立即增加 50 点，效果持续到本周结束。两名英雄会共同抵挡每一波怪兽，城墙只承受剩余冲击。']
];
const strength=[56,70,90],days=['周一','周三','周五','周日'],rates=['轻税','常税','重税'];
const portrait=i=>'style="--x:'+(i%2?100:0)+'%;--y:'+(i>1?100:0)+'%;--tint:'+heroes[i].color+'"';
let selected=0;
$('#cal-list').innerHTML=calamities.map((d,i)=>'<button class="weather" style="--tint:'+d.tint+';--x:'+i*100/3+'%" aria-controls="forecast" data-weather="'+i+'"><span class="seal">'+icon(d.icon)+'</span><b>'+d.name+'</b><small>'+d.hint+'</small></button>').join('');
$('#roster').innerHTML=heroes.map((h,i)=>'<figure class="person" '+portrait(i)+'><div class="portrait"><h3>'+h.name+'</h3></div><figcaption><span class="kicker">'+h.role+' · 克制'+h.type+'</span><p><em>'+h.skill+'</em>　'+h.desc+'</p></figcaption></figure>').join('');
function showWeather(i){
 selected=i;
 const d=calamities[i];
 all('.weather').forEach((el,j)=>el.setAttribute('aria-pressed',j===i));
 $('#forecast').innerHTML=
 '<div><span class="kicker">民用道具 · 50 金</span><h3>'+d.civil+'</h3><p>'+d.harm+'周一征税前造好可免除两次损失。</p></div>'+
 '<div><span class="kicker">军用道具 · 80 金</span><h3>'+d.war+'</h3><p>'+d.penalty+'周日开战前造好可抵消加成。</p></div>'+
 '<div><span class="kicker">周日兽潮 · '+d.name+'</span><h3>'+d.waves[2]+'</h3><p>依次迎战'+d.waves.join('、')+'。</p><button class="inline" data-sim="selected">推演这场天灾 '+icon('next')+'</button></div>';
}
function showPlace(i){
 all('.pin').forEach((el,j)=>el.setAttribute('aria-pressed',j===i));
 let [name,title,p]=places[i];
 $('#place').innerHTML='<span class="kicker">'+icon('crest')+' '+name+'</span><h3>'+title+'</h3><p>'+p+'</p>';
}
showWeather(0);showPlace(0);
all('.weather').forEach(el=>el.onclick=()=>showWeather(+el.dataset.weather));
all('[data-place]').forEach(el=>el.onclick=()=>showPlace(+el.dataset.place));
$('#frost').onclick=()=>showWeather(0);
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
/* 首周的独立推演，共三次征税。 */
const dlg=$('#sim'),picker=$('#scenario');
picker.innerHTML=calamities.map((d,i)=>'<option value="'+i+'">'+d.name+'</option>').join('');
let state,historyStack=[],lastRandom=-1;
function drawDisaster(exclude){
 const choices=[0,1,2,3].filter(i=>i!==exclude);
 return choices[Math.floor(Math.random()*choices.length)];
}
function fresh(id){
 return {id,turn:0,rate:1,pop:12,cap:16,gold:140,hp:100,civil:false,war:false,wall:false,party:[],report:null,log:[]};
}
function reset(id){
 if(state&&dlg.open)save();else historyStack=[];
 state=fresh(id);picker.value=id;render(calamities[id].tip,true);
}
function save(){historyStack.push(JSON.parse(JSON.stringify(state)))}
document.addEventListener('click',event=>{
 const opener=event.target.closest('[data-sim]');
 if(!opener)return;
 let id=opener.dataset.sim;
 if(id==='random')id=lastRandom=drawDisaster(lastRandom);
 else if(id==='selected')id=selected;
 if(id==='sunday'){
  reset(selected);
  choose('recruit');choose('civil');next();next();next();choose('war');
  render('周日算例 · 已招 4 人，征收三次常税并造齐道具。请选择守城英雄。',true);
 }else reset(+id);
 dlg.showModal();dlg.scrollTop=0;
});
$('#dismiss').onclick=()=>dlg.close();
dlg.onclick=e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}};
$('#restart').onclick=()=>reset(state.id);
$('#undo').onclick=()=>{
 if(!historyStack.length)return;
 state=historyStack.pop();picker.value=state.id;render('已撤销上一步。',true);
};
picker.onchange=()=>reset(+picker.value);
function levy(s,rate=s.rate){
 let unit=3+rate*2-(s.id===0&&s.turn>0&&!s.civil?2:0);
 let population=Math.max(4,Math.min(s.cap,s.pop+[2,0,-2][rate]));
 return {cash:s.pop*unit,unit,population};
}
function strike(s){
 if(s.civil)return '有'+calamities[s.id].civil+'保护，本轮无损失。';
 if(s.id===0)return '寒潮来袭，本轮每人少缴 2 金。';
 if(s.id===1){s.hp-=25;return '火雨灼墙，耐久 −25。'}
 if(s.id===2){const n=Math.min(s.pop-4,3);s.pop-=n;return '洪水来袭，'+n+' 名农民撤离。'}
 const loss=Math.min(s.gold,35);s.gold-=loss;return '雷击金库，损失 '+loss+' 金。';
}
function resolveFight(s){
 const d=calamities[s.id];let hp=s.hp;
 const rows=strength.map((base,i)=>{
   if(hp<=0)return null;
   const bonus=s.war?0:d.extra[i],hit=base+bonus;
   const block=s.party.length*15+(s.party.includes(d.types[i])?26:0);
   const loss=Math.max(0,hit-block);
   hp=Math.max(0,hp-loss);
   return {base,bonus,block,loss,hp};
 });
 const win=hp>0;
 return {hp,rows,win,medals:win&&(s.civil||s.war)?1+Number(s.civil&&s.war)+Number(s.pop>=16):0};
}
function next(){
 const s=state;
 if(s.report){reset(s.id);return}
 save();
 if(s.turn===3){
  s.report=resolveFight(s);
  render(s.report.win?'想试另一种打法？撤销战斗即可重新布防。':'可以撤销战斗，调整阵容后再试一次。',true);return
 }
 let tax=levy(s),paid=s.pop;
 s.gold+=tax.cash;s.pop=tax.population;
 let log=days[s.turn]+'征收'+rates[s.rate]+'，'+paid+' 人缴纳 '+tax.cash+' 金。';
 s.turn++;s.rate=1;
 if(s.turn<3)log+=strike(s);
 else log+='周日决战前还可制造军备、加固或召唤。';
 s.log.push(log);render(log,true);
}
$('#advance').onclick=next;

function optionsFor(s){
 const d=calamities[s.id];
 return {
   recruit:['招募 4 人',30,s.cap-s.pop<4?'缺 '+(4-s.cap+s.pop)+' 个空位':'',()=>s.pop+=4],
   expand:['扩建民居',50,s.cap===24?'已扩建':'',()=>s.cap=24,'+8 空位'],
   reinforce:['加固城墙',60,s.wall?'已加固':'',()=>{s.wall=true;s.hp+=50},'+50 耐久'],
   civil:[d.civil,50,s.civil?'已生效':s.turn>0?'错过工期':'',()=>s.civil=true,'免民生损失'],
   war:[d.war,80,s.war?'已生效':'',()=>s.war=true,'免额外冲击']
 };
}
function choose(key){
 const s=state;
 if(s.report)return;
 let msg='';
 if(key.startsWith('tax')){
  let rate=+key.slice(-1);if(rate===s.rate)return;
  save();s.rate=rate;let t=levy(s);
  msg=rates[rate]+'每人实缴 '+t.unit+' 金，征税后人口为 '+t.population+' 人。';
 }else if(key.startsWith('hero')){
  let i=+key.slice(-1),present=s.party.includes(i);
  if(s.turn!==3||!present&&(s.party.length>=2||s.gold<80))return;
  save();
  if(present){
   s.party=s.party.filter(x=>x!==i);s.gold+=80;msg='取消召唤'+heroes[i].name+'，返还 80 金。';
  }else{
   s.party.push(i);s.gold-=80;msg=heroes[i].name+'加入守军，克制'+heroes[i].type+'敌人。';
  }
 }else{
  const [label,cost,block,run,detail]=optionsFor(s)[key];
  if(block||s.gold<cost)return;
  save();s.gold-=cost;run();
  msg=label+'，花费 '+cost+' 金。'+(key==='recruit'?'现有 '+s.pop+' 名农民。':detail+'。');
  s.log.push(days[s.turn]+' · '+msg);
 }
 render(msg,false,key);
}
$('#board').onclick=e=>{let b=e.target.closest('button[data-key]');if(b&&!b.disabled)choose(b.dataset.key)};
function shop(key,actions,s){
 const [title,price,blocked,run,detail]=actions[key],lack=price-s.gold,done=blocked.startsWith('已');
 let note=blocked||(lack>0?'还差 '+lack+' 金':price+' 金');
 return '<button class="pick '+(done?'done':'')+'" data-key="'+key+'" '+(blocked||lack>0?'disabled':'')+'><b>'+(key==='civil'?'<span class="usage">民用 · </span>':key==='war'?'<span class="usage">军用 · </span>':'')+title+'</b><span>'+note+'</span></button>';
}
function ui(s){
 const d=calamities[s.id],actions=optionsFor(s);
 const taxes=rates.map((r,i)=>{
   const t=levy(s,i);
   return '<button class="pick" data-key="tax'+i+'" aria-pressed="'+(i===s.rate)+'"><b>'+r+' · '+t.cash+' 金</b><span>税后 '+t.population+' 人</span></button>'
 }).join('');
 const party=heroes.map((h,i)=>{
   const chosen=s.party.includes(i),full=s.party.length>=2,lack=s.gold<80;
   const stat=chosen?'已选':full?'满员':lack?'缺 '+(80-s.gold)+' 金':'80 金';
   return '<button class="pick face" data-key="hero'+i+'" aria-pressed="'+chosen+'" '+(!chosen&&(full||lack)?'disabled':'')+'><i class="portrait" '+portrait(i)+'></i><div><b>'+h.name+'</b><span>'+h.type+' · '+stat+'</span></div></button>'
 }).join('');
 const unit=levy(s);
 const waves=d.waves.map((w,i)=>'<div><span>'+w+' · '+heroes[d.types[i]].type+'</span><b>'+strength[i]+(d.extra[i]&&!s.war?' ＋ '+d.extra[i]:'')+'</b></div>').join('');
 const summary=s.civil?d.civil+'已启用。':s.turn===3?'两轮灾情已过。':d.harm;
 const advice=s.war?d.war+'已抵消全部额外冲击。':d.penalty;
 return '<div class="fields intel">'+
 '<div class="advice"><strong>'+d.name+' · '+(s.turn===0?'民用道具限今日制造':s.turn<3?(s.civil?'民用道具已生效':'民用道具工期已过'):'最后布防')+'</strong>'+summary+advice+'</div>'+
 '<div><h3>敌军情报 <small>　类型与冲击</small></h3><div class="wave-mini">'+waves+'</div></div>'+
 '<div class="instruction"><h3>召唤指引</h3><p class="impact">'+(s.turn===3?'每人每波抵挡 15 点，克制再挡 26 点。再点一次可取消召唤。':'周日最多召唤两名英雄，每人 80 金。每波抵挡 15 点，克制再挡 26 点。')+'</p></div></div>'+
 '<div class="fields">'+
 '<div><h3>城池建设 <small>　扩建多住 8 人，加固增加 50 耐久</small></h3><div class="orders">'+['recruit','expand','reinforce'].map(k=>shop(k,actions,s)).join('')+'</div></div>'+
 '<div><h3>本周工坊 <small>　道具在本周结束后失效</small></h3><div class="kit">'+shop('civil',actions,s)+shop('war',actions,s)+'</div></div>'+
 (s.turn===3?'<div><h3>召唤英雄 <small>　已选 '+s.party.length+' / 2</small></h3><div class="crew">'+party+'</div></div>':
 '<div><h3>本轮税令 <small>　每人实缴 '+unit.unit+' 金</small></h3><div class="tax-choice">'+taxes+'</div><p class="impact">轻税吸引 2 人，重税流失 2 人，受住房和人口下限约束。</p></div>')+
 '</div>';
}
function results(s){
 const d=calamities[s.id],r=s.report;
 const names=s.party.map(i=>heroes[i].name).join('、')||'未召唤英雄';
 const lines=r.rows.map((w,i)=>'<tr><td>'+d.waves[i]+'</td>'+(w?'<td>'+w.base+(w.bonus?'+'+w.bonus:'')+'</td><td>'+w.block+'</td><td>'+w.loss+'</td><td>'+w.hp+'</td>':'<td colspan="4">城池已失守</td>')+'</tr>').join('');
 const absent=d.types.filter(t=>!s.party.includes(t));
 const advice=[];
 if(r.win&&!s.civil&&!s.war)advice.push('本周未造任何抗灾道具，守城不计勋章。');
 if(!s.war)advice.push('造出'+d.war+'能消除 75 点额外冲击。');
 if(s.party.length<2&&absent.length)advice.push('再召唤'+heroes[absent[0]].name+'可针对'+heroes[absent[0]].type+'敌人。');
 else if(s.party.some(i=>!d.types.includes(i)))advice.push('换上'+heroes[absent[0]].name+'可多挡 26 点冲击。');
 if(!s.wall&&!r.win)advice.push('花 60 金加固城墙，能再撑 50 点冲击。');
 if(r.win&&!s.civil&&s.war)advice.push('周一造好'+d.civil+'，两件道具齐全可多得一枚勋章。');
 if(r.win&&(s.war||s.civil)&&s.pop<16)advice.push('若守住时有 16 名农民，还能多得一枚勋章。');
 return '<div class="verdict '+(r.win?'':'lost')+'"><h3>'+(r.win?'守城成功':'城门失守')+'</h3><p>'+d.name+'　·　'+names+'　·　勋章 '+r.medals+' / 3</p></div>'+
 '<table class="results-table"><thead><tr><th>兽潮</th><th>冲击</th><th>抵挡</th><th>伤害</th><th>剩余耐久</th></tr></thead><tbody>'+lines+'</tbody></table>'+
 '<div class="outcome"><p><em>战后复盘</em>　'+(advice.slice(0,2).join('')||'两件道具齐备，守军克制了两波怪兽，农民人数也达标。')+'</p>'+
 '<p><em>下周开局</em>　'+(140+(r.win?Math.min(60,s.gold):0))+' 金，'+Math.max(12,s.pop)+' / '+s.cap+' 名农民，城墙恢复至 100 耐久。英雄与道具到期。</p></div>'+
 '<details id="records"><summary>查看本周收支记录</summary>'+s.log.map(l=>'<p>'+l+'</p>').join('')+'<p>周日 · 召唤英雄共花费 '+(80*s.party.length)+' 金，战后结余 '+s.gold+' 金。</p></details>';
}
function render(message,scroll,key){
 const s=state;
 $('#undo').disabled=!historyStack.length;
 all('.sim-steps li').forEach((el,i)=>{
  el.className=s.turn===i?'now':s.turn>i?'past':'';
  if(i===s.turn)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
 });
 $('#stats').innerHTML=[['金币',s.gold],['农民',s.pop+' / '+s.cap],['城墙耐久',s.report?s.report.hp:s.hp],['抗灾道具',(+s.civil+ +s.war)+' / 2']].map(([k,v])=>'<div>'+k+'<strong>'+v+'</strong></div>').join('');
 $('#message').textContent=message;
 $('#board').hidden=!!s.report;
 $('#results').hidden=!s.report;
 if(s.report){
  $('#results').innerHTML=results(s);
  $('#advance').textContent='再推演一次';
 }else{
  $('#board').innerHTML=ui(s);
  $('#advance').textContent=s.turn<3?'征税 +'+levy(s).cash+' 金 · 到'+days[s.turn+1]:'迎战三波兽潮';
 }
 if(scroll)dlg.scrollTop=0;
 if(key){
  const focus=$('[data-key="'+key+'"]');
  if(focus&&!focus.disabled)focus.focus({preventScroll:true});
  else $('#advance').focus({preventScroll:true});
 }
}
</script>
<!-- Ma Shan Zheng font license
@@fontlicense@@
-->
<script type="application/json" id="illustration-prompts">
@@sources@@
</script>
</body>
</html>
