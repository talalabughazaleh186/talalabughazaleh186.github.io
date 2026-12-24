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

# 7. driving backwards by remote (Race the AI and Free roam): the car stands still and the brake stays pressed. Slow, and only in the game.
swap("  let steerT=0, thr=0, brk=0, ebs=0;\n", "  let steerT=0, thr=0, brk=0, ebs=0, back=0;\n  if(auto||PHYS.lock) car.rev=false;\n")
swap("  } else if(!PHYS.lock){ steerT=ctl.steer; thr=ctl.thr; brk=ctl.brk; ebs=ctl.hb; }\n",
     "  } else if(!PHYS.lock){ steerT=ctl.steer; thr=ctl.thr; brk=ctl.brk; ebs=ctl.hb;\n"
     "    if(!car.rev){ car.revT=brk>.4&&thr<.1&&!ebs&&Math.abs(car.u)<.12?(car.revT||0)+dt:0; if(car.revT>.22) car.rev=true; }\n"
     "    if(car.rev){ const still=car.u>-.06;\n"
     "      if(ebs||(still&&brk<.05)) car.rev=false;                              // let go, or the emergency brake\n"
     "      else if(thr>.05){ if(still) car.rev=false; else { brk=Math.max(.45,thr); thr=0; } }      // forward again: stop first\n"
     "      else if(brk>.05){ back=brk; brk=0; } else brk=.25; }\n"
     "    if(!car.rev&&car.revT>.22) car.revT=0; }\n")
swap("  // motor: constant torque, then constant power; no reverse\n", "  // motor: constant torque, then constant power; backwards at walking speed, by remote only\n")
swap("  // traction and stability control: never let drive force", "  if(back) Fdrv=car.soc>0?-back*p.F*.6*clamp((2.8+car.u)*1.4,0,1):0;\n  // traction and stability control: never let drive force")
swap("const pe=Fdrv>0?Fdrv*Math.max(car.u,0)/p.eta+60:", "const pe=Fdrv?Math.abs(Fdrv*car.u)/p.eta+60:")
swap("   and no reverse (the rules forbid driving backwards under power).", "   Backwards only at walking speed and only by remote (the real car has no reverse: the rules forbid driving backwards under power).")
swap("car.gear=1; car.stuck=0; axS=0; camSnap=true; }", "car.gear=1; car.stuck=0; car.rev=false; car.revT=0; axS=0; camSnap=true; }")
swap("c.fillText(mph?'MPH':'KM/H',cx,cy+44);", "if(car.rev) c.fillStyle='#ffc41f'; c.fillText(car.rev?'REVERSE':mph?'MPH':'KM/H',cx,cy+44);")
swap("  // nosed into something by remote: there is no reverse to back out with\n", "  // nosed into something by remote: say how to get out\n")
i = s.index("toast('No reverse gear',"); j = s.index("; } }", i); s = s[:i] + "toast('Stuck?',backHow()+(coarse&&!padActive?'':padActive?', or press X':', or press R'),2600)" + s[j:]
swap("GAME.step=dt=>{\n", "const backHow=()=>padActive?'Hold LT to go backwards':coarse?'Hold the brake to go backwards':'Hold S to go backwards';\nGAME.step=dt=>{\n")
swap("nextHint='No reverse gear on this car: R puts it back on the road · find the '+SPOTS.length+' landmarks'; }", "nextHint=backHow()+(coarse&&!padActive?'':' · R puts it back on the road')+' · find the '+SPOTS.length+' landmarks'; }")
swap("(coarse?'blue gates in order · 3 laps':'blue gates in order · 3 laps · R resets to the last gate'),8); }", "(coarse?'blue gates in order · 3 laps':'blue gates in order · 3 laps · R resets to the last gate'),8); nextHint=backHow()+' when the car stands still'; }")
swap("toast('Back on the road','Pushed back by hand: the car has no reverse')", "toast('Back on the road','')")
swap("<span>Brake</span><span><kbd>S</kbd> <kbd>↓</kbd></span>", "<span>Brake, keep holding it to go backwards</span><span><kbd>S</kbd> <kbd>↓</kbd></span>")
swap("The car has no reverse gear (the rules do not allow one), so <kbd>R</kbd> puts it back on the road.", "Going backwards works only in this game: the rules do not let the motor of the real car drive it backwards.")

# 9. the car in the game is the car of the 3D page, with its body (game/car3d.js, made by game/car_export.mjs). It drives as before.
i = s.index("  // ---- spaceframe: seven stations, rails, diagonals ----\n"); j = s.index("  carG.traverse(o=>{ if(o.isMesh) o.receiveShadow=true; });\n", i)
s = s[:i] + """  // ---- frame draft 3 with its body, wheels and suspension: the triangles come from the 3D page (car3d.js) ----
  const D3=window.CAR3D, raw=atob(D3.data); let at=0; const num=()=>{ let v=0, m=1, b; do{ b=raw.charCodeAt(at++); v+=(b&127)*m; m*=128; }while(b&128); return v&1?-(v+1)/2:v/2; };
  assiMat=B({color:0x2a2d31}); tsalMat=B({color:0x0f3a18}); brakeMat=B({color:0x4a0d10});
  const tyreT=drawTex(2048,128,(c,w,h)=>{ c.clearRect(0,0,w,h); c.textBaseline='middle'; c.textAlign='center'; const put=(t,u,z,col)=>{ c.save(); c.translate(u*w,h*.477); c.rotate(PI); c.font='800 '+z+'px '+DISPLAY; c.fillStyle=col; c.fillText(t,0,0); c.restore(); };
    for(const o of [0,.5]){ put('UBFALCONS',.13+o,96,'#e9e9e9'); put('18.0 x 6.0-10',.375+o,52,'#c9cacb'); } },true);
  // few pieces to draw: everything that hangs together and shines alike becomes one shape, with its colours in the corners of the triangles
  const LOOK={paint:['coatred','coatblue','coatnavy','shell','ink','navy','red','blue'],dull:['graphite','black','boot','rubber','inside','lens','caliper'],metal:['alu','zinc','steel','disc','sheet','rim']}, SLOT={coatred:0,coatblue:1,coatnavy:2,shell:3};
  const plain=coarse||/^(low|mini|lite)$/.test(qName), LM={paint:plain?std({color:0xffffff,vertexColors:true,roughness:.3,metalness:0}):phys({color:0xffffff,vertexColors:true,roughness:.36,metalness:0,clearcoat:.8,clearcoatRoughness:.08}),dull:std({color:0xffffff,vertexColors:true,roughness:.66,metalness:.12}),metal:std({color:0xffffff,vertexColors:true,roughness:.36,metalness:.9}),
    lampblue:assiMat,lampgreen:tsalMat,tyretext:std({map:tyreT,transparent:true,roughness:.85,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})};
  M.livery=[]; const GEO={}, kind=k=>Object.keys(LOOK).find(n=>LOOK[n].includes(k))||k;
  for(const [g,k,nv,nt,W] of D3.head){ const c=[]; for(let j=0;j<W;j++){ const a=new Float32Array(nv); let v=0; for(let i=0;i<nv;i++) a[i]=v+=num(); c.push(a); } const I=new Uint32Array(nt*3); { let v=0; for(let i=0;i<nt*3;i++) I[i]=v+=num(); }
    const node=g==='fix'?'body':g, q=((GEO[node]=GEO[node]||{})[kind(k)]=GEO[node][kind(k)]||[]); q.push({k,nv,c,I,W}); }
  const join=(list,at)=>{ let n=0, m=0; list.forEach(q=>{ n+=q.nv; m+=q.I.length; }); const Pp=new Float32Array(n*3), Nn=new Float32Array(n*3), Uu=new Float32Array(n*2), Cc=new Float32Array(n*3), I=new Uint32Array(m), col=new T.Color(), slots=[]; let o=0, e=0;
    list.forEach(q=>{ col.set(D3.mats[q.k]?D3.mats[q.k][0]:0xffffff).convertSRGBToLinear(); const d=q.at||[0,0,0]; for(let i=0;i<q.nv;i++){ const l=Math.hypot(q.c[3][i],q.c[4][i],q.c[5][i])||1, u=o+i; for(let j=0;j<3;j++){ Pp[u*3+j]=q.c[j][i]/1e4+d[j]; Nn[u*3+j]=q.c[3+j][i]/l; } if(q.W>6){ Uu[u*2]=q.c[6][i]/4000; Uu[u*2+1]=q.c[7][i]/4000; } Cc[u*3]=col.r; Cc[u*3+1]=col.g; Cc[u*3+2]=col.b; }
      if(SLOT[q.k]!==undefined) slots.push([o,o+q.nv,SLOT[q.k]]); for(let i=0;i<q.I.length;i++) I[e+i]=q.I[i]+o; o+=q.nv; e+=q.I.length; });
    const h=new T.BufferGeometry(); h.setAttribute('position',new T.BufferAttribute(Pp,3)); h.setAttribute('normal',new T.BufferAttribute(Nn,3)); h.setAttribute('uv',new T.BufferAttribute(Uu,2)); h.setAttribute('color',new T.BufferAttribute(Cc,3)); h.setIndex(new T.BufferAttribute(I,1)); slots.forEach(t=>M.livery.push([h.attributes.color,...t])); return h; };
  const hang=(g,parent,all)=>{ for(const k in GEO[g]) if(!all) mesh(join(GEO[g][k]),LM[k],0,0,0,parent,{cast:!/tyretext|lamp/.test(k)}); if(all) mesh(join(Object.values(GEO[g]).flat()),LM[all],0,0,0,parent); };
  hang('body',bodyG); setLivery(CFG.livery);
  // the see-through cars of the race: one single shape each
  { const W4=[], put=(g,at)=>{ for(const k of ['paint','dull','metal']) (GEO[g][k]||[]).forEach(q=>{ if(!/inside|zinc|lens/.test(q.k)) W4.push(Object.assign({},q,{at})); }); }; const keep=M.livery; M.livery=[]; put('body',[0,0,0]); for(const ax of [0,1]) for(const t of [-1,1]) put('wheel'+(t<0?'L':'R'),[ax?0:1.53,.225,t*.61]); M.ghostGeo=join(W4); M.livery=keep; }
  // wheels: front ones steer, all four turn. The tie rods follow the rack
  const tieG=new T.CylinderGeometry(.008,.008,1,8), tieM=std({color:0xcfd3d7,roughness:.34,metalness:.9}), RK=D3.points.rack, AR=D3.points.arm;
  for(const ax of [0,1]) for(const s of [-1,1]){ const C=v(ax?0:1.53,.225,s*.61), sg=new T.Group(), wm=new T.Group(), lr=s<0?'L':'R'; sg.position.copy(C); carG.add(sg); sg.add(wm); hang((ax?'hubR':'hubF')+lr,sg,'metal'); hang('wheel'+lr,wm); wheels.push(wm);
    if(ax===0){ steerG.push(sg); const m=new T.Mesh(tieG,tieM), T0=v(RK[0],RK[1],s*RK[2]), arm=v(AR[0],AR[1],s*AR[2]); m.castShadow=true; carG.add(m); tieRods.push({m,inner:T0,arm,C,a:new T.Vector3(),b:new T.Vector3()}); setSeg(m,T0,C.clone().add(arm)); } }
  { const t=drawTex(1024,205,(c,w,h)=>{ c.clearRect(0,0,w,h); c.textBaseline='middle'; c.font='800 182px '+DISPLAY; const a=c.measureText('UB').width, b=c.measureText('FALCONS').width, x=(w-a-b)/2; c.fillStyle='#e4000f'; c.fillText('UB',x,h*.54); c.fillStyle='#2484c6'; c.fillText('FALCONS',x+a,h*.54); },false);
    mesh(new T.PlaneGeometry(.33,.066).rotateY(-PI/2),std({map:t,transparent:true,roughness:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),-.1686,.236,0,bodyG,{cast:false}); }
  // only in the game: a brake light on the back plate, a strip of light under the camera and a lamp in the nose for the night
  mesh(bx(.008,.02,.16,-.173,.335,0),brakeMat,0,0,0,bodyG,{cast:false});
  M.ledBar=B({color:0x333333}); mesh(bx(.01,.008,.16,.803,.927,0),M.ledBar,0,0,0,bodyG,{cast:false});
  M.headLight=new T.SpotLight(0xfff4e0,0,60,.55,.55,1.2); M.headLight.position.set(2.3,.42,0); M.headLight.target.position.set(12,-.4,0); carG.add(M.headLight); carG.add(M.headLight.target);
""" + s[j:]
i = s.index("  const carbonT=(()=>{"); j = s.index("  carG.add(bodyG);\n", i); s = s[:i] + s[j:]                                            # the old car's materials are not needed any more
i = s.index("  // ---- materials ----\n"); j = s.index("  const D3=window.CAR3D", i); s = s[:i] + "  carG.add(bodyG);\n  // ---- frame draft 3 with its body, wheels and suspension: the triangles come from the 3D page (car3d.js) ----\n" + s[j:]
swap("const LIVERIES={falcons:[0xc8141d,0x1f6fc0,0x111a28],midnight:[0x0e1520,0xe3262f,0x1f6fc0],desert:[0xa87419,0x111a28,0x2b2f36],arctic:[0xeceef1,0xc8141d,0x1f6fc0]};",
     "const LIVERIES={falcons:[0xc8141d,0x1f6fc0,0x111a28,0xdfe3e6],midnight:[0xe3262f,0x2f86d8,0x080c13,0x1b2532],desert:[0xa87419,0x33383f,0x1c2027,0xe3cfa6],arctic:[0x8fa6bd,0x1f6fc0,0x24384f,0xf2f6f9]};")
swap("/* liveries: nose and hood, stripe and springs, side panels */", "/* liveries: lower stripe, upper stripe, floor and tail, the rest of the body */")
i = s.index("function setLivery(n){"); j = s.index("\n", i); s = s[:i] + "function setLivery(n){ const L=LIVERIES[n]||LIVERIES.falcons, c=new T.Color(); if(!M.livery) return; M.livery.forEach(([at,a,b,k])=>{ c.set(L[k]).convertSRGBToLinear(); for(let i=a;i<b;i++) at.setXYZ(i,c.r,c.g,c.b); at.needsUpdate=true; }); }" + s[j:]
i = s.index("function ghostCar(col,op,label,css){"); j = s.index("  if(label){", i); s = s[:i] + "function ghostCar(col,op,label,css){ const g=new T.Group(), gm=ghostMat(col,op), b=new T.Mesh(M.ghostGeo,gm); b.castShadow=b.receiveShadow=false; g.add(b);\n" + s[j:]
swap("const CAM_EYE=new T.Vector3(.85,1.05,0);", "const CAM_EYE=new T.Vector3(.84,.955,0);")
swap("wheels[0].rotation.z=wheels[1].rotation.z=-car.wheelA; wheels[2].rotation.z=wheels[3].rotation.z=-car.wheelAR;", "wheels[0].rotation.z=wheels[1].rotation.z=-car.wheelA*VEH.R/.225; wheels[2].rotation.z=wheels[3].rotation.z=-car.wheelAR*VEH.R/.225;")
i = s.index("const CARSPEC=["); j = s.index("]];", i) + 3
s = s[:i] + ("const CARSPEC=[['Class','Formula Student AI · driverless · electric'],['Chassis','Steel tube spaceframe, 2,043 mm long, draft 3'],['Wheelbase','1,530 mm'],['Track','1,220 mm'],['Overall width','1,395 mm'],\n"
     "  ['Wheels','457 mm slicks, 175 mm wide, 10 in rims'],['Main hoop','1,000 mm high (limit 1,200 mm)'],['Mass','170 kg in the design'],['Motor','One rear motor, 6 kW peak'],['Drive','Chain, rear wheels'],\n"
     "  ['Battery','16S LiFePO4 · 51.2 V · 2.56 kWh'],['Body','First idea, not final'],['Brakes','Four discs + emergency brake system'],['Sensors','Stereo camera on the hoop'],['Computer','On-board computer'],\n"
     "  ['Safety','Remote emergency stop, 3 status lights, power light']];") + s[j:]
swap("The car in this game has an earlier shape. The newest frame is under <b>Look around</b>.", "This is the same car as under <b>Look around</b>.")
import hashlib; ver = hashlib.md5(open(os.path.join(here, 'car3d.js'), 'rb').read()).hexdigest()[:8]
swap('<script src="three.min.js"></script>', '<script src="three.min.js"></script>\n<script src="car3d.js?v=%s"></script>' % ver)
shutil.copyfile(os.path.join(here, 'car3d.js'), os.path.join(out, 'car3d.js')) if os.path.isdir(out) else None

os.makedirs(os.path.join(out, 'tex'), exist_ok=True)
shutil.copyfile(os.path.join(here, 'three.r128.min.js'), os.path.join(out, 'three.min.js'))
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(s)
for f in os.listdir(os.path.join(src, 'tex')): shutil.copyfile(os.path.join(src, 'tex', f), os.path.join(out, 'tex', f))
bad = re.findall(r'googleapis|claude:viewport|cdnjs', s)
print('game written,', len(s), 'letters', 'LEFT OVER: %s' % bad if bad else '')
