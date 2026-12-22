# Makes static/drive/index.html (the Campus Drive game inside the car page) from the game as it was published (game/v18).
# Every change is listed here, so it can be done again on a newer copy of the game.  python3 game/make.py
import os, re, shutil, sys
here = os.path.dirname(os.path.abspath(__file__)); src = os.path.join(here, 'v18'); out = os.path.join(here, '..', 'static', 'drive')
s = open(os.path.join(src, 'index.html'), encoding='utf-8').read()

def swap(a, b, n=1):
    global s
    if s.count(a) != n: sys.exit('not found %d time(s), but %d: %s' % (n, s.count(a), a[:90]))
    s = s.replace(a, b)

# 1. a normal page head (the copy from the artifact starts with the viewer's own wrapper), fonts from the car page instead of Google
i = s.index('<style>\n/* A full-screen game')
fonts = ''.join('@font-face{font-family:"%s";font-weight:%d;font-display:swap;src:url(../fonts/%s-latin-%d-normal.woff2) format("woff2")}\n' % (fam, w, slug, w)
                for fam, slug, ws in (('Barlow', 'barlow', (400, 500, 600, 700)), ('Barlow Condensed', 'barlow-condensed', (600, 700, 800))) for w in ws)
s = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
     '<meta name="description" content="The UBFalcons self-driving race car on the University of Birmingham Dubai campus. Watch it drive itself, or drive it by remote.">\n'
     '<title>UBFalcons Campus Drive</title>\n<link rel="icon" type="image/png" href="../img/icon.png">\n<style>\n' + fonts + '</style>\n') + s[i:]
swap('</style>\n\n<div id="app">', '''/* inside the UBFalcons car page (the Drive area): the page itself shows the car, so the car sheet is left out here */
html.embed [data-act="garage"]{display:none}
@media (max-width:480px){ .tag{letter-spacing:.05em;font-size:12px} }
.foot .in{display:none} html.embed .foot .in{display:inline} html.embed .foot .out{display:none}
</style>
</head>
<body>
<div id="app">''')
swap('\n</body></html>', '\n</body>\n</html>\n')

# 2. the note about the car shape, only inside the car page
swap('<span><b>UBFalcons</b> Formula Student AI · University of Birmingham Dubai</span>',
     '<span class="out"><b>UBFalcons</b> Formula Student AI · University of Birmingham Dubai</span><span class="in">The car in this game has an earlier shape. The newest frame is under <b>Look around</b>.</span>')

# 3. know when the game runs inside the car page
swap("'use strict';\nconst $=id=>document.getElementById(id);",
     "'use strict';\nconst $=id=>document.getElementById(id);\n"
     "const EMBED=(()=>{ try{ return window.self!==window.top; }catch(e){ return true; } })(); if(EMBED) document.documentElement.classList.add('embed');   // inside the UBFalcons car page")

# 4. while the car drives itself, typing a question next to the game must not pause it
swap("window.addEventListener('blur',()=>{ for(const k in keys) keys[k]=false; if(GAME.state==='playing') pauseGame(); });",
     "window.addEventListener('blur',()=>{ for(const k in keys) keys[k]=false; if(GAME.state==='playing'&&!(EMBED&&isMission(GAME.mode))) pauseGame(); });")

# 5. the car page puts the game to sleep when the visitor leaves the Drive area, and wakes it again
swap("  $('loadBar').style.width='100%'; bindUI();\n",
     "  $('loadBar').style.width='100%'; bindUI();\n"
     "  window.UBF={ sleep(){ if(GAME.state==='playing') pauseGame(); external=true; try{ if(AUD.ctx&&AUD.ctx.state==='running') AUD.ctx.suspend(); }catch(e){} },\n"
     "    wake(){ if(!external) return; external=false; try{ if(AUD.ctx&&AUD.ctx.state==='suspended') AUD.ctx.resume(); }catch(e){} },\n"
     "    mode:()=>GAME.state==='title'?'title':String(GAME.mode||''), asleep:()=>external };\n")
swap("  requestAnimationFrame(t=>{ last=t; frame(t); });\n", "  requestAnimationFrame(t=>{ last=t; frame(t); }); if(window.__sleep) window.UBF.sleep();\n")

# 7. automatic quality, tuned on a laptop with built-in Intel graphics and a 4K screen. Measured there: the tiers hardly change the speed
#    (the many triangles cost the same in all of them), the number of pixels does. So when the picture is not smooth, the game now first draws
#    fewer pixels (down to 70 %), and it gives up shadows and effects only when it gets really slow. Loading the sky pictures does not count.
swap("camMode:'chase'};", "camMode:'chase',autoRes:1,autoV:0};")
swap("function saveCfg(){", "if(CFG.autoV!==3){ CFG.autoTier=''; CFG.autoRes=1; CFG.autoV=3; }      // the automatic quality works differently now, so it starts fresh once\nfunction saveCfg(){")
swap("let pixelRatio=Math.min(dpr,Qp.pr)*CFG.scale;", "let RES=CFG.quality==='auto'&&CFG.autoRes>=.7&&CFG.autoRes<=1?CFG.autoRes:1;   // share of the pixels that automatic quality draws\nlet pixelRatio=Math.min(dpr,Qp.pr)*CFG.scale*RES;")
swap("function applyQuality(){ pixelRatio=Math.min(dpr,Qp.pr)*CFG.scale; renderer.setPixelRatio(pixelRatio);", "function applyQuality(){ pixelRatio=Math.min(dpr,Qp.pr)*CFG.scale*(CFG.quality==='auto'?RES:1); renderer.setPixelRatio(pixelRatio);")
swap("min={mini:18,lite:22,medium:27,high:33}[qName]||0;", "min={mini:14,lite:16,medium:27,high:33}[qName]||0;")
swap("  if(i>0&&fps<min) setTier(TIERS[Math.max(0,i-(fps<min*.5&&i>1?2:1))]);",
     "  if(fps<33&&RES>.7){ setRes(Math.max(.7,RES-(fps<24?.2:.1))); return; }      // not smooth: fewer pixels first\n"
     "  if(fps>50&&RES<1){ setRes(Math.min(1,RES+.1)); return; }\n"
     "  if(i>0&&fps<min) setTier(TIERS[Math.max(0,i-(fps<min*.5&&i>1?2:1))]);")
swap("function setTier(q,trial){", "function setRes(r){ RES=Math.round(r*10)/10; CFG.autoRes=RES; saveCfg(); pixelRatio=Math.min(dpr,Qp.pr)*CFG.scale*RES; renderer.setPixelRatio(pixelRatio); lastSize=''; resize(); autoQ.warm=2.5; autoQ.n=0; autoQ.t=0; autoQ.fast=0; }\nfunction setTier(q,trial){")
swap("fetch(SKYDEF[name].f).then(r=>r.ok?r.text():null).then(t=>{ if(!t) return; ", "fetch(SKYDEF[name].f).then(r=>r.ok?r.text():null).then(t=>{ if(!t) return; autoQ.warm=Math.min(autoQ.warm,-2); autoQ.n=0; autoQ.t=0; ")
# a slow moment (a hot laptop, another program) must not lower the quality for ever: every visit starts again from the guess for this graphics chip
swap("function autoTier(){ if(TIERS.includes(CFG.autoTier)) return CFG.autoTier; return coarse||(/Intel|Mali|Adreno|PowerVR|llvmpipe|SwiftShader|Basic Render/i.test(GPU)&&!/Arc/i.test(GPU))?'lite':'high'; }",
     "function autoTier(){ const guess=coarse||(/Intel|Mali|Adreno|PowerVR|llvmpipe|SwiftShader|Basic Render/i.test(GPU)&&!/Arc/i.test(GPU))?'lite':'high'; return TIERS.indexOf(CFG.autoTier)>=TIERS.indexOf(guess)?CFG.autoTier:guess; }")
swap("$('loading').hidden=true; toTitle(); loadSkies(); loadPhotoTextures();", "$('loading').hidden=true; toTitle(); loadSkies(); loadPhotoTextures(); autoQ.warm=-5; autoQ.n=0; autoQ.t=0;")

# 6. the 3D library comes from our own folder, so the game does not need another website to start
swap('<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>', '<script src="three.min.js"></script>')

os.makedirs(os.path.join(out, 'tex'), exist_ok=True)
shutil.copyfile(os.path.join(here, 'three.r128.min.js'), os.path.join(out, 'three.min.js'))
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(s)
for f in os.listdir(os.path.join(src, 'tex')): shutil.copyfile(os.path.join(src, 'tex', f), os.path.join(out, 'tex', f))
bad = re.findall(r'googleapis|claude:viewport|cdnjs', s)
print('game written,', len(s), 'letters', 'LEFT OVER: %s' % bad if bad else '')
