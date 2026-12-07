const AV = 6;   // גרסה: מעלים את המספר בכל עדכון כדי שהדפדפן יטען קבצים חדשים ולא ישנים מהזיכרון
// ==========================================
// Tank Duel - artillery game
// כל המפה והטנקים מצוירים "בלי תאורה" (התאורה אפויה בצבעים) כדי שירוץ גם בטלפונים חלשים.
// ==========================================
const Q = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
renderer.setSize(innerWidth, innerHeight); document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(48, innerWidth/innerHeight, 0.5, 1500);
const AIM_CP = new THREE.Vector3(0, 7.5, 19), AIM_LK = new THREE.Vector3(0, 0.5, -40);
cam.position.copy(AIM_CP); cam.lookAt(AIM_LK);
const camLook = AIM_LK.clone();

// ---------- sky (gradient + soft clouds drawn once) ----------
{
 const sc = document.createElement('canvas'); sc.width = 256; sc.height = 512; const sx = sc.getContext('2d');
 const sg = sx.createLinearGradient(0,0,0,512); sg.addColorStop(0,'#4f9ade'); sg.addColorStop(0.42,'#8ec2ea'); sg.addColorStop(0.6,'#d2dcd6'); sg.addColorStop(0.72,'#ecd8b8'); sg.addColorStop(1,'#f0dcbc');
 sx.fillStyle = sg; sx.fillRect(0,0,256,512);
 const cloud = (cx,cy,w,sd) => { let r=sd; const rnd=()=>(r=(r*9301+49297)%233280)/233280; const P=[];
  for(let k=0;k<7;k++){const t=k/6-.5;P.push([cx+t*w+(rnd()-.5)*w*.12,cy-(.5-Math.abs(t))*w*.28*(.7+rnd()*.6),w*(.17+(.5-Math.abs(t))*.22)*(.8+rnd()*.4)]);}
  for(const [px,py,pr] of P){const g=sx.createRadialGradient(px,py+pr*.35,pr*.2,px,py+pr*.35,pr*1.05);g.addColorStop(0,'rgba(196,220,240,0.9)');g.addColorStop(1,'rgba(196,220,240,0)');sx.fillStyle=g;sx.beginPath();sx.arc(px,py+pr*.35,pr*1.05,0,7);sx.fill();}
  for(const [px,py,pr] of P){const g=sx.createRadialGradient(px-pr*.25,py-pr*.3,pr*.1,px,py,pr);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.75,'rgba(250,252,255,.97)');g.addColorStop(1,'rgba(240,248,255,0)');sx.fillStyle=g;sx.beginPath();sx.arc(px,py,pr,0,7);sx.fill();}};
 cloud(70,120,120,3); cloud(205,70,95,7); cloud(150,210,80,11); cloud(20,250,70,5); cloud(245,190,60,13);
 const sky = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({uniforms:{map:{value:new THREE.CanvasTexture(sc)}},
  vertexShader:'varying vec2 vU; void main(){ vU = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
  fragmentShader:'uniform sampler2D map; varying vec2 vU; void main(){ gl_FragColor = texture2D(map, vU); }', depthTest:false, depthWrite:false}));
 sky.frustumCulled = false; sky.renderOrder = -1000; scene.add(sky);
}
const VC = two => new THREE.ShaderMaterial({
 vertexShader:'attribute vec4 color; varying vec3 vC; void main(){ vC = color.rgb; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
 fragmentShader:'uniform float dark; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * (1.0 - dark), 1.0); }',
 uniforms:{dark:{value:0}}, side: two ? THREE.DoubleSide : THREE.FrontSide});

// ---------- small canvas textures ----------
function radTex(stops, size = 64) {
 const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
 const gr = g.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2); stops.forEach(([o,col]) => gr.addColorStop(o,col));
 g.fillStyle = gr; g.fillRect(0,0,size,size); return new THREE.CanvasTexture(c);
}
const TX = {
 shadow: radTex([[0,'rgba(0,0,0,0.45)'],[1,'rgba(0,0,0,0)']]),
 fire: radTex([[0,'rgba(255,255,220,1)'],[0.3,'rgba(255,200,80,0.95)'],[0.65,'rgba(255,110,30,0.6)'],[1,'rgba(255,80,20,0)']]),
 smoke: radTex([[0,'rgba(120,112,104,0.85)'],[0.6,'rgba(110,104,98,0.45)'],[1,'rgba(100,96,92,0)']]),
 wsmoke: radTex([[0,'rgba(58,52,50,0.95)'],[0.5,'rgba(70,64,60,0.6)'],[1,'rgba(80,74,70,0)']]),
 sand: radTex([[0,'rgba(236,204,150,0.55)'],[0.6,'rgba(232,200,146,0.22)'],[1,'rgba(230,198,144,0)']]),
 dust: radTex([[0,'rgba(196,160,112,0.8)'],[0.6,'rgba(180,146,100,0.4)'],[1,'rgba(170,140,100,0)']]),
 splash: radTex([[0,'rgba(255,255,255,0.95)'],[0.6,'rgba(220,244,250,0.6)'],[1,'rgba(200,236,246,0)']]),
 dot: (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(16,16,12,0,7); g.fill(); g.strokeStyle = 'rgba(90,58,0,0.55)'; g.lineWidth = 4; g.stroke(); return new THREE.CanvasTexture(c); })(),
 crater: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  let gr = g.createRadialGradient(64,64,0,64,64,64); gr.addColorStop(0,'rgba(70,44,26,0.95)'); gr.addColorStop(0.45,'rgba(104,70,40,0.9)'); gr.addColorStop(0.62,'rgba(150,104,60,0.85)'); gr.addColorStop(0.75,'rgba(120,86,50,0.5)'); gr.addColorStop(1,'rgba(90,70,40,0)');
  g.fillStyle = gr; g.fillRect(0,0,128,128);
  for (let k = 0; k < 26; k++) { const a = Math.random()*6.28, r = 36 + Math.random()*22; g.fillStyle = `rgba(${110+Math.random()*40|0},${76+Math.random()*30|0},${44},0.7)`; g.beginPath(); g.arc(64+Math.cos(a)*r, 64+Math.sin(a)*r, 2+Math.random()*4, 0, 7); g.fill(); }
  return new THREE.CanvasTexture(c); })(),
 marker: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#ff6a3d'; g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(10,12); g.lineTo(54,12); g.lineTo(32,52); g.closePath(); g.stroke(); g.fill(); return new THREE.CanvasTexture(c); })()
};

// ---------- terrain heights (shell vs ground) ----------
let HG = null; const WL = -1.0;
function H(x, z) {
 if (!HG) return 0;
 const fx = Math.max(0, Math.min(335.999, x + 168)), fz = Math.max(0, Math.min(481.999, z + 448));
 const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, W = 337;
 const a = HG[iz*W+ix], b = HG[iz*W+ix+1], c = HG[(iz+1)*W+ix], d = HG[(iz+1)*W+ix+1];
 return ((a*(1-tx) + b*tx)*(1-tz) + (c*(1-tx) + d*tx)*tz) / 100;
}

// ---------- tanks ----------
const SC = 1.12, PIV = new THREE.Vector3(0, 1.74*SC, -0.78*SC), BAR_LEN = 1.86*SC, BAKED_ELEV = 32;
function makeTank(file, pos, yaw, cb) {
 new THREE.GLTFLoader().load(file, g => {
  // hull (body + tracks) keeps its heading; only the turret (+ barrels) turns when aiming
  const T = {root: new THREE.Group(), body: g.scene, elev: 32, yaw, hull: yaw, pos: pos.clone(), mats: [], recoil: 0, hp: 100};
  const tur = new THREE.Group(); T.tur = tur;
  const pivot = new THREE.Group(); pivot.position.copy(PIV); T.pivot = pivot; tur.add(pivot);
  const bars = [], turs = [];
  g.scene.traverse(o => { if (o.isMesh) { o.material = VC(false); T.mats.push(o.material); if (o.name.startsWith('CL_Barrels')) bars.push(o); if (o.name.startsWith('CL_Turret')) turs.push(o); } });
  bars.forEach(o => { o.parent.remove(o); o.position.sub(PIV); pivot.add(o); });
  turs.forEach(o => { o.parent.remove(o); tur.add(o); });
  T.root.add(g.scene); T.root.add(tur);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 6.4), new THREE.MeshBasicMaterial({map:TX.shadow, transparent:true, depthWrite:false}));
  sh.rotation.x = -Math.PI/2; sh.position.y = 0.04; T.root.add(sh);
  T.root.position.copy(pos); scene.add(T.root); T.set = () => { T.root.rotation.y = T.hull; tur.rotation.y = T.yaw - T.hull; pivot.rotation.x = (T.elev - BAKED_ELEV) * Math.PI/180; };
  T.set(); cb(T);
 });
}
// muzzle position + direction for a tank
function muzzle(T, out, dir) {
 const e = T.elev*Math.PI/180;
 dir.set(-Math.sin(T.yaw)*Math.cos(e), Math.sin(e), -Math.cos(T.yaw)*Math.cos(e));
 out.set(0, PIV.y, PIV.z).applyAxisAngle(new THREE.Vector3(0,1,0), T.yaw).add(T.root.position).addScaledVector(dir, BAR_LEN);
 return out;
}

// ---------- game state ----------
const G = 14, VMIN = 22, VMAX = 60;            // gravity, shell speed range (power 0..100%)
const ST = {turn: 'load', power: 50, wind: 0, enemyShots: 0, big: 2, useBig: false, timer: 0, over: false};
let P = null, E = null;
const PPOS = new THREE.Vector3(0, 0, 0), EPOS = new THREE.Vector3(8.4, 1.56, -140);
let pend = 4;
const ready = () => { if (--pend) return; $('load').style.display = 'none'; showIntro(); };
// coins are shared with the main game (same saved value)
const getCoins = () => { try { return parseInt(localStorage.getItem('td_coins')) || 0; } catch (e) { return 0; } };
const addCoins = n => { try { localStorage.setItem('td_coins', getCoins() + n); } catch (e) {} };
function showIntro() { ST.turn = 'intro'; setTurnChip('', false); setControls(false); $('hud').style.visibility = 'hidden'; $('inCoins').textContent = getCoins(); $('intro').classList.add('show'); }
// ground: one baked image (colour + light + sharp shadows + sand detail); more texels in the play area
const GTEX = new THREE.TextureLoader().load('desert_ground.jpg?v=' + AV); GTEX.flipY = false; GTEX.anisotropy = 2;
const GroundMat = new THREE.ShaderMaterial({uniforms:{map:{value:GTEX}, dark:{value:0}},
 vertexShader:'attribute vec4 color; varying vec4 vC; varying vec2 vW; void main(){ vC = color; vW = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
 fragmentShader:'uniform sampler2D map; varying vec4 vC; varying vec2 vW; void main(){ float x = vW.x, z = vW.y;'+
  'float u = x < -56.0 ? (x+168.0)/1120.0 : (x < 56.0 ? 0.1+(x+56.0)/140.0 : 0.9+(x-56.0)/1120.0);'+
  'float v = z > -196.0 ? (34.0-z)/287.5 : 0.8+(-196.0-z)/1260.0;'+
  'gl_FragColor = vec4(mix(vC.rgb, texture2D(map, vec2(u, v)).rgb, vC.a), 1.0); }'});   // steep cliffs + far land keep their vertex colour
new THREE.GLTFLoader().load('desert.glb?v=' + AV, g => { g.scene.traverse(o => { if (o.isMesh) o.material = o.name === 'terrain' ? GroundMat : VC(o.name.startsWith('LF_')); }); scene.add(g.scene); ready(); });
fetch('desert_h.bin?v=' + AV).then(r => r.arrayBuffer()).then(b => { HG = new Int16Array(b); ready(); });
makeTank('tank2.glb?v=' + AV, PPOS, 0, T => { P = T; ready(); });
makeTank('tank2_enemy.glb?v=' + AV, EPOS, Math.PI + Math.atan2(EPOS.x, -EPOS.z) * -1, T => { E = T; E.elev = 36; E.set(); ready(); });
const marker = new THREE.Sprite(new THREE.SpriteMaterial({map:TX.marker, depthTest:false})); marker.scale.setScalar(2.6); marker.renderOrder = 10; scene.add(marker);

// aim dots (first part of the flight)
const DOTS = [];
for (let k = 0; k < 6; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({map:TX.dot, transparent:true, depthWrite:false, opacity: 1 - (k+1)/8})); s.scale.setScalar(0.44 + k*0.02); scene.add(s); DOTS.push(s); }
const _m = new THREE.Vector3(), _d = new THREE.Vector3();
function updateDots() {
 const show = ST.turn === 'player' && P; DOTS.forEach(s => s.visible = show); if (!show) return;
 muzzle(P, _m, _d); const v = VMIN + (VMAX - VMIN) * ST.power/100;
 DOTS.forEach((s, k) => { const t = (k+1) * 0.11; s.position.set(_m.x + _d.x*v*t + 0.5*ST.wind*t*t, _m.y + _d.y*v*t - 0.5*G*t*t, _m.z + _d.z*v*t); });
}

// ---------- HUD ----------
function setHP() {
 $('hpP').style.width = P.hp + '%'; $('tP').textContent = Math.max(0, P.hp|0) + '%';
 $('hpE').style.width = E.hp + '%'; $('tE').textContent = Math.max(0, E.hp|0) + '%';
}
function setAimHUD() {
 const a = (P.elev - 10) / 50; $('kA').style.bottom = (a*100) + '%'; $('vA').textContent = Math.round(P.elev) + '°';
 $('kP').style.bottom = ST.power + '%'; $('fP').style.height = 'calc(' + ST.power + '% - 4px)'; $('vP').textContent = Math.round(ST.power) + '%';
}
function setTurnChip(txt, en) { const t = $('turn'); t.textContent = txt; t.className = 'turn' + (en ? ' en' : ''); t.style.opacity = txt ? 1 : 0; }
function setWind() { const w = ST.wind; $('wind').textContent = w === 0 ? 'WIND 0' : (w < 0 ? 'WIND ◀ ' : 'WIND ▶ ') + Math.abs(w).toFixed(0); }
function setControls(on) { document.getElementById('hud').classList.toggle('off', !on); }
const _pp = new THREE.Vector3();
function pop(pos3, label, dmg, bad) {
 _pp.copy(pos3).project(cam); const x = (_pp.x*0.5+0.5)*innerWidth, y = (-_pp.y*0.5+0.5)*innerHeight;
 const d = document.createElement('div'); d.className = 'pop' + (bad ? ' bad' : '');
 d.style.left = Math.max(80, Math.min(innerWidth-80, x)) + 'px'; d.style.top = Math.max(170, Math.min(innerHeight-260, y - 40)) + 'px';
 d.innerHTML = (dmg ? '<span class="d">-' + dmg + '</span>' : '') + '<span class="t">' + label + '</span>';
 $('pops').appendChild(d); setTimeout(() => d.remove(), 1700);
}

// ---------- input ----------
function dragTrack(el, fn) {
 let on = false;
 const val = e => { const r = el.getBoundingClientRect(); fn(Math.max(0, Math.min(1, (r.bottom - e.clientY) / r.height))); };
 el.parentElement.addEventListener('pointerdown', e => { if (ST.turn !== 'player') return; on = true; el.parentElement.setPointerCapture(e.pointerId); val(e); });
 el.parentElement.addEventListener('pointermove', e => { if (on) val(e); });
 el.parentElement.addEventListener('pointerup', () => on = false); el.parentElement.addEventListener('pointercancel', () => on = false);
}
dragTrack($('trA'), t => { P.elev = 10 + 50*t; P.set(); setAimHUD(); });
// one gesture: put a finger anywhere and drag - left/right turns the turret, pull down = more power (like a slingshot).
// lifting the finger fires. (a tap without dragging does nothing; dragging back to where you started cancels)
const clampYaw = y => Math.max(-0.6, Math.min(0.6, y));
let aim = null;
renderer.domElement.addEventListener('pointerdown', e => {
 if (ST.turn !== 'player') return;
 aim = {id: e.pointerId, x: e.clientX, y: e.clientY, yaw: P.yaw, power: ST.power, moved: false};
 renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove', e => {
 if (!aim || e.pointerId !== aim.id || ST.turn !== 'player') return;
 const dx = e.clientX - aim.x, dy = e.clientY - aim.y;
 aim.moved = Math.hypot(dx, dy) > 12;
 P.yaw = clampYaw(aim.yaw - dx * 0.0035); P.set();
 ST.power = Math.max(0, Math.min(100, aim.power + dy * 0.28)); setAimHUD();
 $('hint').classList.toggle('go', aim.moved);
});
const endAim = e => {
 if (!aim || e.pointerId !== aim.id) return;
 const go = aim.moved && ST.turn === 'player'; aim = null; $('hint').classList.remove('go');
 if (go) fire(P, E);
};
renderer.domElement.addEventListener('pointerup', endAim);
renderer.domElement.addEventListener('pointercancel', e => { aim = null; $('hint').classList.remove('go'); });
$('am0').addEventListener('click', () => { ST.useBig = false; $('am0').classList.add('sel'); $('am1').classList.remove('sel'); });
$('am1').addEventListener('click', () => { if (ST.big > 0) { ST.useBig = true; $('am1').classList.add('sel'); $('am0').classList.remove('sel'); } });
$('again').addEventListener('click', () => { $('end').classList.remove('show'); resetMatch(); });
$('toMenu').addEventListener('click', () => { $('end').classList.remove('show'); showIntro(); });
$('playBtn').addEventListener('click', () => { $('intro').classList.remove('show'); $('hud').style.visibility = ''; resetMatch(); });

// ---------- shell ----------
const shell = new THREE.Group(); scene.add(shell); shell.visible = false;
{
 const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 10), new THREE.MeshBasicMaterial({color:0xd9a441}));
 const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI*2, 0, Math.PI/2), new THREE.MeshBasicMaterial({color:0xffe08a}));
 tip.position.y = 0.25; body.add(tip); body.rotation.x = -Math.PI/2; shell.add(body);
 const glow = new THREE.Sprite(new THREE.SpriteMaterial({map:TX.fire, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true, opacity:0.8})); glow.scale.setScalar(2.0); shell.add(glow);
}
const SH = {pos: new THREE.Vector3(), vel: new THREE.Vector3(), from: null, to: null, big: false, t: 0, trailT: 0};
function fire(from, to) {
 setControls(false); updateDots();
 muzzle(from, SH.pos, _d);
 const v = VMIN + (VMAX - VMIN) * (from === P ? ST.power : from.aiPower) / 100;
 SH.vel.copy(_d).multiplyScalar(v); SH.from = from; SH.to = to; SH.t = 0;
 SH.big = from === P && ST.useBig && ST.big > 0;
 if (SH.big) { ST.big--; $('bigN').textContent = 'x' + ST.big; if (!ST.big) { ST.useBig = false; $('am0').classList.add('sel'); $('am1').classList.remove('sel'); } }
 shell.scale.setScalar(SH.big ? 1.5 : 1);
 shell.visible = true; shell.position.copy(SH.pos);
 from.recoil = 1; flash(SH.pos, 2.4); puff(SH.pos, TX.smoke, 4, 1.2, 1.4);
 shake(from === P ? 0.5 : 0);
 ST.turn = 'fly'; setTurnChip('', false);
}
const _seg = new THREE.Vector3();
function stepShell(dt) {
 const n = 4, h = dt / n;
 for (let k = 0; k < n; k++) {
  SH.vel.y -= G*h; SH.vel.x += ST.wind*h;
  _seg.copy(SH.pos); SH.pos.addScaledVector(SH.vel, h); SH.t += h;
  // direct hit on a tank (sphere around the hull)
  for (const T of [P, E]) {
   if (T === SH.from && SH.t < 0.4) continue;
   const c = _pp.copy(T.root.position); c.y += 1.3;
   if (SH.pos.distanceTo(c) < 2.2) return impact(SH.pos.clone(), T);
  }
  const gy = H(SH.pos.x, SH.pos.z);
  if (SH.pos.y <= Math.max(gy, WL)) {
   // pull back to the surface
   const top = Math.max(gy, WL); const f = (_seg.y - top) / Math.max(1e-4, _seg.y - SH.pos.y);
   SH.pos.copy(_seg).lerp(SH.pos.clone(), Math.max(0, Math.min(1, f))); SH.pos.y = top;
   return impact(SH.pos.clone(), null, gy < WL);
  }
  if (SH.pos.z < -448 || SH.pos.z > 40 || Math.abs(SH.pos.x) > 168 || SH.t > 12) return impact(null, null);
 }
 shell.position.copy(SH.pos); shell.lookAt(_pp.copy(SH.pos).add(SH.vel));
 SH.trailT -= dt; if (SH.trailT <= 0) { SH.trailT = 0.035; puff(SH.pos, TX.smoke, 1, 0.5, 0.9, 0.55); }
}

// ---------- effects (pooled sprites + debris cubes; all cheap) ----------
const FX = [];
const fxPool = [];
function sprite(tex, add) {
 let s = fxPool.find(o => !o.visible && o.userData.add === !!add);
 if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({map:tex, transparent:true, depthWrite:false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending})); s.userData.add = !!add; fxPool.push(s); scene.add(s); }
 s.material.map = tex; s.visible = true; return s;
}
function flash(p, size) { const s = sprite(TX.fire, true); s.position.copy(p); FX.push({s, life: 0.18, max: 0.18, s0: size*0.6, s1: size*1.4, op: 1}); }
function puff(p, tex, n, size, life, op = 0.9, spread = 0.6, rise = 1.2) {
 for (let k = 0; k < n; k++) { const s = sprite(tex, false); s.position.copy(p).add(new THREE.Vector3((Math.random()-.5)*spread, (Math.random()-.2)*spread, (Math.random()-.5)*spread));
  FX.push({s, life: life*(0.7+Math.random()*0.6), max: life, s0: size*0.5, s1: size*(1.6+Math.random()), op, vy: rise*(0.5+Math.random()), vx: (Math.random()-.5)*spread, vz: (Math.random()-.5)*spread}); }
}
const DEB = [];
const debGeo = new THREE.BoxGeometry(1, 1, 1);
const waterMat = new THREE.MeshBasicMaterial({color: 0xdff6fa});
const debMats = [0x9a6a3c, 0xc89a5e, 0xdcb47a, 0xb07a48, 0x6e6a66].map(c => new THREE.MeshBasicMaterial({color:c}));
for (let k = 0; k < 28; k++) { const m = new THREE.Mesh(debGeo, debMats[k % debMats.length]); m.visible = false; scene.add(m); DEB.push({m, v: new THREE.Vector3(), life: 0, spin: new THREE.Vector3()}); }
function debris(p, n, power, water) {
 let c = 0;
 for (const d of DEB) { if (d.life > 0) continue; if (c++ >= n) break;
  d.m.material = water ? waterMat : debMats[(Math.random()*debMats.length)|0];
  d.m.position.copy(p); d.m.position.y += 0.3; const a = Math.random()*6.28, s = power*(0.4+Math.random()*0.8);
  d.v.set(Math.cos(a)*s*0.6, power*(0.9+Math.random()*0.9), Math.sin(a)*s*0.6); d.life = 1.4 + Math.random()*0.6;
  d.m.scale.setScalar((water ? 0.14 : 0.16) + Math.random()*0.22); d.m.visible = true; d.spin.set(Math.random()*8, Math.random()*8, Math.random()*8); }
}
const craters = [];
function crater(p, r) {
 const m = new THREE.Mesh(new THREE.PlaneGeometry(r*2, r*2), new THREE.MeshBasicMaterial({map:TX.crater, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2}));
 m.rotation.x = -Math.PI/2; m.rotation.z = Math.random()*6.28; m.position.set(p.x, H(p.x, p.z) + 0.06, p.z); m.renderOrder = 2; scene.add(m); craters.push(m);
 if (craters.length > 24) { const o = craters.shift(); scene.remove(o); o.geometry.dispose(); o.material.dispose(); }
}
function explode(p, big, water) {
 if (water) {
  puff(p, TX.splash, big ? 10 : 7, big ? 2.6 : 2.0, 1.1, 0.95, 1.6, 6); debris(p, 12, big ? 11 : 9, true); flash(p, 3);
 } else {
  flash(p, big ? 9 : 6.5); puff(p, TX.fire, big ? 8 : 6, big ? 3.2 : 2.4, 0.55, 1, 1.4, 2.5); puff(p, TX.smoke, big ? 10 : 7, big ? 3.4 : 2.6, 2.2, 0.85, 2.0, 1.6);
  puff(p, TX.dust, 5, 2.6, 1.6, 0.8, 2.6, 0.6); debris(p, big ? 22 : 16, big ? 11 : 9, false); crater(p, big ? 3.6 : 2.7);
 }
}
// ---------- ambient life: smoke from the burnt wrecks, sand blown by the wind (a few pooled sprites) ----------
const SMOKERS = [[-16.8, -70], [21, -114.8]].map(([x, z]) => new THREE.Vector3(x, 0, z)); let smokeT = 0, dustT = 0;
function ambient(dt) {
 if (!HG) return;
 smokeT -= dt; dustT -= dt; const w = ST.wind || 0;
 if (smokeT <= 0) { smokeT = 0.45;
  for (const p of SMOKERS) { const s = sprite(TX.wsmoke, false); s.position.set(p.x + (Math.random()-.5)*0.6, H(p.x, p.z) + 1.2, p.z + (Math.random()-.5)*0.6);
   FX.push({s, life: 5.5, max: 5.5, s0: 1.3, s1: 6.5 + Math.random()*2, op: 0.75, vy: 1.9 + Math.random()*0.4, vx: 0.35 + w*0.22, vz: (Math.random()-.5)*0.3, drag: 0.996}); } }
 if (dustT <= 0) { dustT = 0.9;
  const x = (Math.random()-.5)*64, z = -10 - Math.random()*135; const s = sprite(TX.sand, false); s.position.set(x, H(x, z) + 0.7, z);
  FX.push({s, life: 4.5, max: 4.5, s0: 2.5, s1: 7, op: 0.32, vy: 0.12, vx: (w >= 0 ? 1 : -1) * (1.6 + Math.abs(w)*0.5), vz: 0.3, drag: 1}); }
}
function updFX(dt) {
 for (let i = FX.length - 1; i >= 0; i--) {
  const f = FX[i]; f.life -= dt; const k = 1 - Math.max(0, f.life) / f.max;
  if (f.life <= 0) { f.s.visible = false; FX.splice(i, 1); continue; }
  f.s.scale.setScalar(f.s0 + (f.s1 - f.s0) * (1 - Math.pow(1 - k, 2)));
  f.s.material.opacity = f.op * (1 - k) * (k < 0.08 ? k / 0.08 : 1);
  if (f.vy) { f.s.position.y += f.vy*dt; f.s.position.x += f.vx*dt; f.s.position.z += f.vz*dt; f.vy *= f.drag || 0.97; }
 }
 for (const d of DEB) {
  if (d.life <= 0) continue; d.life -= dt; d.v.y -= 24*dt; d.m.position.addScaledVector(d.v, dt);
  d.m.rotation.x += d.spin.x*dt; d.m.rotation.y += d.spin.y*dt;
  const gy = Math.max(H(d.m.position.x, d.m.position.z), WL);
  if (d.m.position.y < gy) { d.m.position.y = gy; d.v.multiplyScalar(0.35); d.v.y = Math.abs(d.v.y); d.spin.multiplyScalar(0.5); }
  if (d.life < 0.4) d.m.scale.multiplyScalar(0.9);
  if (d.life <= 0) d.m.visible = false;
 }
}
let shakeA = 0; function shake(a) { shakeA = Math.max(shakeA, a); }

// ---------- impact / damage ----------
const IMP = {pos: new THREE.Vector3(), from: null};
function impact(p, hitT, water) {
 shell.visible = false;
 const shooter = SH.from, target = SH.to;
 if (!p) { pop(target.root.position.clone().add(new THREE.Vector3(0, 5, 0)), 'OUT OF RANGE', 0); IMP.pos.copy(target.root.position); IMP.from = shooter; return afterShot(0.9); }
 IMP.pos.copy(p); IMP.from = shooter;
 explode(p, SH.big, water); shake(SH.big ? 1.3 : 0.9);
 // damage: direct hit or splash
 let dmg = 0, label = 'MISS', T = hitT;
 const mult = SH.big ? 1.5 : 1;
 if (!T) {
  const d = Math.min(p.distanceTo(P.root.position), 999), e = p.distanceTo(E.root.position);
  T = d < e ? P : E; const dist = Math.min(d, e);
  const R = SH.big ? 8.5 : 6.5;
  if (dist < R) { dmg = Math.round(20 * mult * Math.pow(1 - dist / R, 1.1)); label = dmg >= 10 ? 'CLOSE HIT' : 'SCRATCH'; }
  else label = water ? 'SPLASH!' : (dist < 14 ? 'SO CLOSE!' : 'MISS');
 } else {
  dmg = Math.round((24 + Math.random()*10) * mult);
  const local = p.clone().sub(T.root.position).applyAxisAngle(new THREE.Vector3(0,1,0), -T.hull);
  label = local.y > 2.0 ? 'TURRET HIT' : (Math.abs(local.x) > 1.2 ? 'TRACK HIT' : 'HULL HIT');
  if (dmg >= 36) label = 'CRITICAL!';
 }
 if (dmg > 0 && T) {
  T.hp = Math.max(0, T.hp - dmg); T.hitT = 0.5; setHP();
  const card = T === P ? $('cP') : $('cE'); card.classList.remove('hit'); void card.offsetWidth; card.classList.add('hit');
 }
 setTimeout(() => pop(p.clone().add(new THREE.Vector3(0, 3, 0)), label, dmg, T === P && dmg > 0), 250);
 afterShot(dmg > 0 && T.hp <= 0 ? 2.4 : 1.9);
}
function afterShot(wait) { ST.turn = 'impact'; ST.timer = wait; }

// ---------- enemy AI: simulates its own shots, gets better every turn ----------
function simLand(T, elev, power, wind) {
 const s = {elev: T.elev, yaw: T.yaw}; T.elev = elev; muzzle(T, _m, _d); T.elev = s.elev;
 const v = VMIN + (VMAX - VMIN) * power / 100; const p = _m.clone(), vel = _d.clone().multiplyScalar(v);
 for (let t = 0; t < 10; t += 0.02) { vel.y -= G*0.02; vel.x += wind*0.02; p.addScaledVector(vel, 0.02); if (p.y < Math.max(H(p.x, p.z), WL) && vel.y < 0) break; }
 return p;
}
function solveShot(T, tgt, elev, wind) {      // exact power + yaw that lands on tgt (wind included)
 const y0 = T.yaw, d0 = Math.hypot(tgt.x - T.pos.x, tgt.z - T.pos.z);
 let yaw = Math.atan2(-(tgt.x - T.pos.x), -(tgt.z - T.pos.z)), pw = 50;
 const powerFor = () => { let lo = 0, hi = 100; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; const l = simLand(T, elev, m, wind); if (Math.hypot(l.x - T.pos.x, l.z - T.pos.z) < d0) lo = m; else hi = m; } return (lo + hi) / 2; };
 for (let it = 0; it < 3; it++) {
  T.yaw = yaw; pw = powerFor();
  const l0 = simLand(T, elev, pw, wind); T.yaw = yaw + 0.01; const l1 = simLand(T, elev, pw, wind);
  const dx = (l1.x - l0.x) / 0.01; if (Math.abs(dx) > 1e-3) yaw -= (l0.x - tgt.x) / dx;
 }
 T.yaw = y0; return {yaw, pw};
}
function enemyAim() {
 const elev = 30 + Math.random()*14;
 const sol = solveShot(E, P.pos, elev, ST.wind);
 // the enemy is not perfect: first shots miss, then it closes in
 const err = Math.max(0.02, 0.15 - ST.enemyShots * 0.032);
 E.aimElev = elev; E.aimPower = Math.max(0, Math.min(100, sol.pw * (1 + (Math.random()*2 - 1) * err)));
 E.aimYaw = sol.yaw + (Math.random()*2 - 1) * err * 0.35;
 E.yaw0 = E.yaw; E.elev0 = E.elev;
}

// ---------- turns ----------
function newWind() { ST.wind = Math.round((Math.random()*2 - 1) * 3); setWind(); }
function playerTurn() { ST.turn = 'player'; setTurnChip('YOUR TURN', false); setControls(true); newWind(); setAimHUD(); }
function enemyTurn() { ST.turn = 'enemyAim'; ST.timer = 1.5; setTurnChip("RUSTY'S TURN", true); setControls(false); newWind(); enemyAim(); }
function newRound() { setHP(); setAimHUD(); playerTurn(); }
function resetMatch() {
 P.hp = E.hp = 100; P.mats.concat(E.mats).forEach(m => m.uniforms.dark.value = 0); ST.enemyShots = 0; ST.big = 2; $('bigN').textContent = 'x2';
 craters.forEach(o => scene.remove(o)); craters.length = 0; P.yaw = 0; P.elev = 32; P.set(); ST.power = 50; ST.over = false; newRound();
}
function endMatch(win) {
 ST.turn = 'over'; ST.over = true; setTurnChip('', false); setControls(false);
 const T = win ? E : P; T.mats.forEach(m => m.uniforms.dark.value = 0.45); puff(T.root.position.clone().add(new THREE.Vector3(0, 2, 0)), TX.smoke, 12, 3, 3, 0.9, 2, 2);
 setTimeout(() => {
  const e = $('end'); e.className = 'end show' + (win ? '' : ' lose');
  addCoins(win ? 300 : 40);
  $('endB').textContent = win ? '★' : '☠'; $('endT').textContent = win ? 'VICTORY' : 'DEFEAT'; $('endR').textContent = win ? '+300 coins' : '+40 coins'; $('endTot').textContent = '🪙 ' + getCoins();
 }, 1400);
}

// ---------- camera ----------
const _cp = new THREE.Vector3(), _lk = new THREE.Vector3(), _hv = new THREE.Vector3();
function camTarget(dt) {
 if (ST.turn === 'fly') {
  _hv.set(SH.vel.x, 0, SH.vel.z).normalize();
  _cp.copy(SH.pos).addScaledVector(_hv, -8).add(new THREE.Vector3(0, 2.6, 0));
  _cp.y = Math.max(_cp.y, H(_cp.x, _cp.z) + 3);
  _lk.copy(SH.pos).addScaledVector(_hv, 22); _lk.y = Math.min(SH.pos.y, _lk.y) - 2.5;   // look ahead along the flight: target comes into view
  return 4.0;
 }
 if (ST.turn === 'impact' || ST.turn === 'over') {
  const from = IMP.from ? IMP.from.root.position : AIM_CP;
  _hv.set(from.x - IMP.pos.x, 0, from.z - IMP.pos.z).normalize();
  _cp.copy(IMP.pos).addScaledVector(_hv, 21).add(new THREE.Vector3(0, 9, 0)); _cp.y = Math.max(_cp.y, H(_cp.x, _cp.z) + 5);
  _lk.copy(IMP.pos).add(new THREE.Vector3(0, 0.5, 0));
  const tg = SH.to ? SH.to.root.position : null;      // keep the target tank in the shot when the shell landed near it
  if (tg && tg.distanceTo(IMP.pos) < 30) _lk.lerp(_pp.copy(tg).add(new THREE.Vector3(0, 1, 0)), 0.45);
  return 2.4;
 }
 if (ST.turn === 'enemyAim') {        // close shot of the enemy turning its barrels toward us
  _hv.set(P.pos.x - E.pos.x, 0, P.pos.z - E.pos.z).normalize();
  _cp.copy(E.pos).addScaledVector(_hv, 20).add(new THREE.Vector3(_hv.z * 7, 7, -_hv.x * 7));
  _lk.copy(E.pos).add(new THREE.Vector3(0, 1.5, 0));
  return 2.8;
 }
 if (ST.turn === 'intro') {   // slow fly-around behind the menu
  const t = performance.now() / 1000 * 0.06;
  _cp.set(Math.sin(t) * 22, 28 + Math.sin(t * 1.7) * 2, -56 + Math.cos(t) * 66); _lk.set(EPOS.x * 0.5, 0, -73);
  return 0.9;
 }
 _cp.copy(AIM_CP); _lk.copy(AIM_LK); return 2.6;
}

// ---------- loop ----------
let last = performance.now();
function loop(now) {
 requestAnimationFrame(loop);
 const dt = Math.min(0.05, (now - last) / 1000); last = now;
 if (P && E) {
  if (ST.turn === 'fly') stepShell(dt);
  if (ST.turn === 'enemyAim') {
   ST.timer -= dt; const k = Math.min(1, 1 - (ST.timer - 0.3) / 1.2);
   E.yaw = E.yaw0 + (E.aimYaw - E.yaw0) * k; E.elev = E.elev0 + (E.aimElev - E.elev0) * k; E.set();
   if (ST.timer <= 0) { E.aiPower = E.aimPower; ST.enemyShots++; fire(E, P); }
  }
  if (ST.turn === 'impact') {
   ST.timer -= dt;
   if (ST.timer <= 0) {
    if (E.hp <= 0) endMatch(true); else if (P.hp <= 0) endMatch(false);
    else if (IMP.from === P) enemyTurn(); else playerTurn();
   }
  }
  for (const T of [P, E]) {   // recoil kick + hit wobble
   T.recoil = Math.max(0, T.recoil - dt*4); const back = Math.sin(T.recoil*Math.PI) * 0.35;
   T.root.position.set(T.pos.x + Math.sin(T.yaw)*back, T.pos.y, T.pos.z + Math.cos(T.yaw)*back);
   if (T.hitT > 0) { T.hitT -= dt; T.root.rotation.z = Math.sin(T.hitT * 40) * 0.05 * T.hitT; } else T.root.rotation.z = 0;
  }
  marker.visible = ST.turn === 'player'; marker.position.set(E.pos.x, E.pos.y + 6.5 + Math.sin(now/300)*0.3, E.pos.z);
  updateDots(); ambient(dt); updFX(dt);
  const k = camTarget(dt), a = 1 - Math.exp(-k * dt);
  cam.position.lerp(_cp, a); camLook.lerp(_lk, a);
  cam.lookAt(camLook);
  if (shakeA > 0) { cam.position.x += (Math.random()-.5)*shakeA*0.5; cam.position.y += (Math.random()-.5)*shakeA*0.5; shakeA = Math.max(0, shakeA - dt*2.2); }
 }
 renderer.render(scene, cam);
}
$('ver').textContent = 'v' + AV;
requestAnimationFrame(loop);
addEventListener('resize', () => { cam.aspect = innerWidth/innerHeight; cam.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
// test hooks

// ---------- forced full screen: every tap re-enters full screen if the player left it ----------
function isFS() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
function goFS() {
 if (isFS()) return;
 const el = document.documentElement, rq = el.requestFullscreen || el.webkitRequestFullscreen;
 if (!rq) return;                                   // iPhone Safari has no full screen API (use "Add to Home Screen")
 try {
  const p = rq.call(el, {navigationUI: 'hide'});
  const lock = () => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('portrait').catch(() => {}); } catch (e) {} };
  if (p && p.then) p.then(lock).catch(() => {}); else lock();
 } catch (e) {}
}
['pointerup', 'touchend', 'click'].forEach(ev => addEventListener(ev, goFS, {capture: true, passive: true}));
const fsResize = () => setTimeout(() => dispatchEvent(new Event('resize')), 120);
document.addEventListener('fullscreenchange', fsResize); document.addEventListener('webkitfullscreenchange', fsResize);
