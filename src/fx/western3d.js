/* ============================================================
   西方星象 · Three.js 场景集（V5.1 视觉强化版）
   ------------------------------------------------------------
   · 三个标签各一个场景：astro 星盘 / horo 黄道天球 / num 生命矩阵
   · 数据驱动：由 western-view 渲染时写入 window.__w3dData
   · 生命周期：懒加载 three、仅当前可见分区渲染、切走即暂停
   · 主题：材质/文字色跟随 --c-accent（光球调色盘联动），
     主题或调色盘变化时重建场景
   · 降级：prefers-reduced-motion 只渲染单帧；Eastern 模式全部暂停
   ------------------------------------------------------------
   V5.1 美化要点：
   · 全场景 EffectComposer + UnrealBloom + OutputPass（ACES 电影级色调）
   · 深空 nebula 背景 + 三层彩色星field（呼吸闪烁）+ 流星划落
   · astro：日冕分层辉光、行星彩色光晕、相位光束（加色圆柱）
   · horo：黄金黄道环带、真实行星配色 + 彗尾轨迹、黄道光晕盘
   · num：高密度灵数粒子（核心+光晕双层）、微颤 shimmer、魔方精修
   ============================================================ */

import { drawZodiacArt } from '../render/zodiac-art.js';

let THREE = null;                 // 懒加载的 three 模块
let ADDONS = null;                // 懒加载的 postprocessing/environment 插件
const built = {};                 // key -> { renderer, scene, camera, anim, mats, raf, container }
const STATE = { activeKey: null, disposed: false };
let syncQueued = false;

const ZODIAC = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
const PLANET_GLYPHS = { Sun: '☉', Moon: '☽', Mercury: '☿', Venus: '♀', Mars: '♂', Jupiter: '♃', Saturn: '♄', Uranus: '♅', Neptune: '♆', Pluto: '♇' };
const KEYS = { 's-ming': 'astro', 's-yun': 'horo', 's-rel': 'num' };
const WSIGN_IDS = ['ari','tau','gem','cnc','leo','vir','lib','sco','sgr','cap','aqu','pis'];

/* ---------- 主题色 ---------- */
function themeColors() {
  const cs = getComputedStyle(document.documentElement);
  const accent = (cs.getPropertyValue('--c-accent') || '#d97757').trim();
  const text = (cs.getPropertyValue('--c-text-hi') || '#f5f4ee').trim();
  return { accent, text };
}

/* ---------- 纹理工具 ---------- */
function glyphTexture(char, color, size = 160) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.font = `${Math.floor(size * 0.62)}px "Noto Serif SC", "Songti SC", serif`;
  char = char + '\uFE0E';   // 强制文本形态呈现，避免彩色 emoji 字形
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = color;
  g.shadowBlur = size * 0.06;
  g.fillText(char, size / 2, size / 2 + size * 0.02);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function numberTexture(num, color, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, new THREE.Color(color).multiplyScalar(0.55).getStyle());
  g.fillStyle = grad;
  g.font = `700 ${Math.floor(size * 0.56)}px "Noto Serif SC", "Songti SC", serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = color;
  g.shadowBlur = size * 0.08;
  g.fillText(String(num), size / 2, size / 2 + size * 0.03);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* 柔光球纹理：多段衰减，边缘更丝滑 */
function glowSpriteTexture(color = '#ffd98c') {
  const s = 256, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s/2, s/2, 0, s/2, s/2, s/2);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.14, 'rgba(255,255,255,0.62)');
  grd.addColorStop(0.3, color);
  grd.addColorStop(0.58, hexToRgba(color, 0.28));
  grd.addColorStop(0.82, hexToRgba(color, 0.07));
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* 无白芯柔光纹理：用于光晕/衬底，避免中心过曝成白团 */
function softGlowTexture(color = '#ffd98c') {
  const s = 256, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s/2, s/2, 0, s/2, s/2, s/2);
  grd.addColorStop(0, hexToRgba(color, 0.62));
  grd.addColorStop(0.32, hexToRgba(color, 0.28));
  grd.addColorStop(0.68, hexToRgba(color, 0.08));
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* 十字星芒纹理：用于恒星/太阳的镜头星芒 */
function flareTexture(color = '#ffca7a') {
  const s = 256, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const core = g.createRadialGradient(s/2, s/2, 0, s/2, s/2, s * 0.22);
  core.addColorStop(0, 'rgba(255,255,255,0.9)');
  core.addColorStop(0.5, hexToRgba(color, 0.45));
  core.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = core;
  g.fillRect(0, 0, s, s);
  const spikes = [[0, 0.5], [Math.PI / 2, 0.5], [Math.PI / 4, 0.3], [Math.PI * 0.75, 0.3]];
  for (const [ang, len] of spikes) {
    g.save();
    g.translate(s / 2, s / 2);
    g.rotate(ang);
    g.scale(1, 0.045);
    const lg = g.createRadialGradient(0, 0, 0, 0, 0, s * len);
    lg.addColorStop(0, hexToRgba(color, 0.85));
    lg.addColorStop(0.4, hexToRgba(color, 0.25));
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg;
    g.fillRect(-s * len, -s * len, s * len * 2, s * len * 2);
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* 流星拖尾纹理：头部亮、尾部渐隐 */
function streakTexture() {
  const w = 256, h = 64, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const lg = g.createLinearGradient(0, 0, w, 0);
  lg.addColorStop(0, 'rgba(255,255,255,0)');
  lg.addColorStop(0.55, 'rgba(190,215,255,0.35)');
  lg.addColorStop(0.86, 'rgba(255,255,255,0.9)');
  lg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = lg;
  g.fillRect(0, h * 0.32, w, h * 0.36);
  const hg = g.createRadialGradient(w * 0.86, h / 2, 0, w * 0.86, h / 2, h * 0.5);
  hg.addColorStop(0, 'rgba(255,255,255,1)');
  hg.addColorStop(0.4, 'rgba(210,228,255,0.5)');
  hg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hg;
  g.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* 深空 nebula 背景：多团柔雾 + 烘焙星点 */
function nebulaTexture() {
  const s = 512, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#05070f';
  g.fillRect(0, 0, s, s);
  const blobs = [
    [0.26, 0.32, 0.52, 'rgba(40,56,108,0.38)'],
    [0.74, 0.6, 0.56, 'rgba(60,40,94,0.32)'],
    [0.56, 0.16, 0.4, 'rgba(24,62,80,0.24)'],
    [0.12, 0.82, 0.46, 'rgba(48,30,70,0.22)'],
    [0.9, 0.14, 0.34, 'rgba(36,50,92,0.2)'],
  ];
  for (const [x, y, r, col] of blobs) {
    const grd = g.createRadialGradient(x * s, y * s, 0, x * s, y * s, r * s);
    grd.addColorStop(0, col);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
  }
  for (let i = 0; i < 150; i++) {
    g.fillStyle = `rgba(255,255,255,${0.04 + Math.random() * 0.16})`;
    g.fillRect(Math.random() * s, Math.random() * s, 1.2, 1.2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function hexToRgba(hex, a) {
  const col = new THREE.Color(hex);
  return `rgba(${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0},${a})`;
}

function textSprite(char, color, size, fontPx = 0.62) {
  return sprite(glyphTexture(char, color, 160, fontPx), size, 1);
}

function sprite(tex, s, opacity = 1, opts = {}) {
  const m = new THREE.SpriteMaterial(Object.assign({ map: tex, transparent: true, opacity, depthWrite: false }, opts));
  const sp = new THREE.Sprite(m);
  sp.scale.setScalar(s);
  return sp;
}

/* ---------- 通用件 ---------- */
function ring(THREE, r, tube, color, opacity = 1, additive = false) {
  const m = new THREE.Mesh(
    new THREE.TorusGeometry(r, tube, 12, 128),
    new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false })
  );
  m.rotation.x = Math.PI / 2;
  return m;
}

/* 三层彩色星field：大中小三档粒径 + 冷暖星色 + 呼吸闪烁 */
function starField(THREE, count = 320, radius = 9) {
  const group = new THREE.Group();
  const palette = [0xffffff, 0xcfd8ff, 0xffe9c4, 0xbfe8ff, 0xe8d8ff];
  const dot = glowSpriteTexture('#ffffff');
  const soft = softGlowTexture('#ffffff');
  const layers = [
    { n: count, size: 0.035, op: 0.8, add: false },
    { n: Math.floor(count * 0.42), size: 0.075, op: 0.5, add: true },
    { n: Math.floor(count * 0.12), size: 0.14, op: 0.32, add: true },
  ];
  const mats = [];
  layers.forEach(L => {
    const pos = new Float32Array(L.n * 3), col = new Float32Array(L.n * 3);
    const cc = new THREE.Color();
    for (let i = 0; i < L.n; i++) {
      const t = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1), r = radius * (0.55 + Math.random() * 0.45);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(t);
      pos[i * 3 + 1] = r * Math.cos(ph) * 0.7;
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(t);
      cc.set(palette[Math.random() * palette.length | 0]).multiplyScalar(0.55 + Math.random() * 0.45);
      col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff, size: L.size, map: L.add ? soft : dot, transparent: true, opacity: L.op,
      depthWrite: false, vertexColors: true, blending: L.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    mats.push({ mat, base: L.op });
    group.add(new THREE.Points(g, mat));
  });
  group.userData.update = (t) => {
    group.rotation.y = t * 0.000018;
    mats.forEach((m, i) => { m.mat.opacity = m.base * (0.8 + 0.2 * Math.sin(t * 0.0009 + i * 2.1)); });
  };
  return group;
}

/* 流星：池化 2 条，随机间隔划落 */
function shootingStars(THREE, scene, count = 2) {
  const tex = streakTexture();
  const items = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.scale.set(2.4, 0.09, 1);
    m.renderOrder = 5;
    scene.add(m);
    items.push({ m, next: 2600 + Math.random() * 5200 + i * 3000, t0: 0, from: new THREE.Vector3(), dir: new THREE.Vector3(), dur: 1000 + Math.random() * 600 });
  }
  return (t) => {
    for (const it of items) {
      if (!it.t0) {
        if (t > it.next) {
          it.t0 = t;
          it.from.set((Math.random() - 0.5) * 10, 2.4 + Math.random() * 3.2, -(4 + Math.random() * 4));
          const sx = Math.random() < 0.5 ? -1 : 1;
          it.dir.set(sx * (0.8 + Math.random() * 0.5), -(0.35 + Math.random() * 0.3), 0.15).normalize();
        }
        continue;
      }
      const k = (t - it.t0) / it.dur;
      if (k >= 1) { it.t0 = 0; it.m.material.opacity = 0; it.next = t + 4200 + Math.random() * 8200; continue; }
      it.m.position.copy(it.from).addScaledVector(it.dir, k * 8);
      it.m.material.opacity = Math.sin(k * Math.PI) * 0.85;
      it.m.material.rotation = Math.atan2(it.dir.y, it.dir.x);
    }
  };
}

/* 分层日冕：白热内核 + 金色中层 + 十字星芒 */
function corona(THREE, parent, scale = 1) {
  const g1 = sprite(glowSpriteTexture('#fff6df'), 0.5 * scale, 0.9, { blending: THREE.AdditiveBlending, depthTest: false });
  const g2 = sprite(softGlowTexture('#ffd98c'), 1.0 * scale, 0.42, { blending: THREE.AdditiveBlending, depthTest: false });
  const g3 = sprite(flareTexture('#ffca7a'), 1.7 * scale, 0.32, { blending: THREE.AdditiveBlending, depthTest: false });
  g1.renderOrder = g2.renderOrder = g3.renderOrder = 12;
  parent.add(g1, g2, g3);
  return [g1, g2, g3];
}

/* 加色光束（相位连线）：细圆柱 + Additive，经 Bloom 后呈发光丝线 */
function beam(THREE, a, b, color, radius = 0.011, opacity = 0.55) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 1e-4) return null;
  const geo = new THREE.CylinderGeometry(radius, radius, len, 6, 1, true);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

function baseLights(THREE, scene, accent) {
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(3, 5, 4);
  scene.add(key);
  const glow = new THREE.PointLight(new THREE.Color(accent), 6, 12);
  glow.position.set(0, 0.5, 0);
  scene.add(glow);
}

function makeRenderer(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.appendChild(renderer.domElement);
  return renderer;
}

function makeCamera(container) {
  const cam = new THREE.PerspectiveCamera(42, (container.clientWidth || 1) / (container.clientHeight || 1), 0.1, 80);
  cam.position.set(0, 1.35, 5.4);
  return cam;
}

/* Bloom + OutputPass 统一后期链（ACES 色调映射在此生效） */
function makeComposer(THREE, ADDONS, renderer, scene, camera, w, h, strength = 0.6, radius = 0.7, threshold = 0.6) {
  const composer = new ADDONS.EffectComposer(renderer);
  composer.addPass(new ADDONS.RenderPass(scene, camera));
  const bloom = new ADDONS.UnrealBloomPass(new THREE.Vector2(w, h), strength, radius, threshold);
  composer.addPass(bloom);
  composer.addPass(new ADDONS.OutputPass());
  return composer;
}

/* ---------- 场景 1：astro 命盘 · 真 3D 建模罗盘（参考图 IMG_2967） ----------
   分层挤出盘面 + 金属 PBR + 环境反射 + 行星程序化贴图 + Bloom 辉光 */
const GOLD = 0xd9b36a, NAVY = 0x0a0e1c;
const PCOLORS = { Sun: 0xf6c763, Moon: 0xd7dee8, Mercury: 0xb9bec9, Venus: 0xefd9a7, Mars: 0xc96f4a, Jupiter: 0xd9a05f, Saturn: 0xd8b47a, Uranus: 0x7fb5b5, Neptune: 0x5f7fc9, Pluto: 0x9b6fb5 };
const goldMat = (THREE) => new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.26, envMapIntensity: 1.25 });
const darkMat = (THREE) => new THREE.MeshStandardMaterial({ color: 0x0d1526, roughness: 0.62, metalness: 0.35 });

function dialTexture() {
  const s = 1024, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s/2, s/2, s*0.08, s/2, s/2, s*0.52);
  grd.addColorStop(0, '#1a2440');
  grd.addColorStop(0.62, '#121b33');
  grd.addColorStop(0.92, '#0c1327');
  grd.addColorStop(1, '#0a1020');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  // 72 格 5° 刻度环
  g.strokeStyle = 'rgba(217,179,106,0.3)';
  g.lineWidth = 1.4;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2, long = i % 6 === 0;
    g.beginPath();
    g.moveTo(s/2 + Math.cos(a) * s * (long ? 0.455 : 0.472), s/2 + Math.sin(a) * s * (long ? 0.5 : 0.5));
    g.lineTo(s/2 + Math.cos(a) * s * 0.5, s/2 + Math.sin(a) * s * 0.5);
    g.stroke();
  }
  g.strokeStyle = 'rgba(217,179,106,0.42)';
  g.lineWidth = 2.4;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(s/2 + Math.cos(a) * s * 0.085, s/2 + Math.sin(a) * s * 0.085);
    g.lineTo(s/2 + Math.cos(a) * s * 0.5, s/2 + Math.sin(a) * s * 0.5);
    g.stroke();
  }
  g.strokeStyle = 'rgba(217,179,106,0.25)';
  [0.17, 0.3, 0.42].forEach(r => { g.beginPath(); g.arc(s/2, s/2, s*r, 0, Math.PI*2); g.stroke(); });
  g.strokeStyle = 'rgba(230,195,126,0.5)';
  g.lineWidth = 3;
  g.beginPath(); g.arc(s/2, s/2, s * 0.5, 0, Math.PI*2); g.stroke();
  for (let i = 0; i < 130; i++) {
    g.fillStyle = `rgba(255,255,255,${0.1 + Math.random() * 0.32})`;
    const a = Math.random() * Math.PI * 2, r = Math.random() * s * 0.48;
    g.fillRect(s/2 + Math.cos(a) * r, s/2 + Math.sin(a) * r, 1.7, 1.7);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/* 星座环带贴图:十二金色符号 + 分隔刻度,烘焙到圆柱外表面 */
function bandTexture() {
  const w = 2048, h = 256, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#0b1224');
  grd.addColorStop(0.5, '#16213a');
  grd.addColorStop(1, '#0b1224');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  const cell = w / 12;
  g.strokeStyle = 'rgba(217,179,106,0.75)';
  g.lineWidth = 4;
  for (let i = 0; i <= 12; i++) { g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, h); g.stroke(); }
  g.strokeStyle = 'rgba(217,179,106,0.35)';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, 8); g.lineTo(w, 8); g.moveTo(0, h - 8); g.lineTo(w, h - 8); g.stroke();
  // 每格绘制真实星座星图(恒星 + 连线)+ 小符号
  for (let i = 0; i < 12; i++) {
    drawZodiacArt(g, WSIGN_IDS[i], i * cell + cell / 2, h / 2 - 14, h * 0.62, '#ffffff', 'rgba(230,195,126,0.85)');
    g.fillStyle = '#e6c37e';
    g.font = '700 44px "Noto Serif SC", "Songti SC", serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(ZODIAC[i] + '\uFE0E', i * cell + cell / 2, h - 44);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/* 行星程序化贴图:底色 + 横向气流带 + 噪点 */
function planetTexture(baseHex, banded) {
  const w = 256, h = 128, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const base = new THREE.Color(baseHex);
  g.fillStyle = `rgb(${base.r*255|0},${base.g*255|0},${base.b*255|0})`;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    const y = Math.random() * h, hh = 2 + Math.random() * 7;
    const lighter = Math.random() > 0.5;
    g.fillStyle = lighter ? `rgba(255,255,255,${0.05 + Math.random() * 0.14})` : `rgba(0,0,0,${0.05 + Math.random() * 0.16})`;
    if (banded) { g.fillRect(0, y, w, hh); }
    else { g.beginPath(); g.ellipse(Math.random() * w, y, 10 + Math.random() * 26, hh, 0, 0, Math.PI * 2); g.fill(); }
  }
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(255,255,255,${Math.random() * 0.2})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* 黄道光晕盘：径向渐变的加色圆盘，垫在轨道下方增暖 */
function eclipticGlow(THREE, radius, color = '#d9b36a', opacity = 0.14) {
  const s = 256, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s/2, s/2, 0, s/2, s/2, s/2);
  grd.addColorStop(0, hexToRgba(color, 0.85));
  grd.addColorStop(0.45, hexToRgba(color, 0.3));
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 64),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}

function buildAstro(THREE, container, data) {
  const scene = new THREE.Scene();
  scene.background = nebulaTexture();
  const renderer = makeRenderer(container);
  const camera = makeCamera(container);
  camera.position.set(0, 4.3, 3.3);
  camera.lookAt(0, 0, -0.05);

  /* 环境反射:金属材质的关键 */
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new ADDONS.RoomEnvironment(), 0.05).texture;

  const goldLight = new THREE.PointLight(0xffd98c, 16, 14, 2);
  goldLight.position.set(0, 3.6, 1.6);
  const cool = new THREE.DirectionalLight(0x8fb0ff, 1.5);
  cool.position.set(-4, 2.5, -3);
  scene.add(goldLight, cool, new THREE.AmbientLight(0x161c2c, 1.2));

  const world = new THREE.Group();
  scene.add(world);

  /* —— 盘面:基层 + 悬浮内盘(真实 3D 层次) —— */
  const base = new THREE.Mesh(new THREE.CircleGeometry(2.44, 96), new THREE.MeshStandardMaterial({ map: dialTexture(), roughness: 0.85, metalness: 0.15 }));
  base.rotation.x = -Math.PI / 2;
  world.add(base);
  const inner = new THREE.Mesh(new THREE.CircleGeometry(1.92, 96), darkMat(THREE));
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.035;
  world.add(inner);
  const underGlow = eclipticGlow(THREE, 2.9, '#c9a35f', 0.05);
  underGlow.position.y = -0.02;
  world.add(underGlow);

  /* —— 金色放射辐条(立体) —— */
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 1.52), goldMat(THREE));
    spoke.position.set(Math.sin(a) * 1.12, 0.045, Math.cos(a) * 1.12);
    spoke.rotation.y = a;
    world.add(spoke);
  }

  /* —— 外圈黄道环带:金属圆筒 + 符号环带贴图 + 双金边 —— */
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(2.5, 2.5, 0.5, 96, 1, true),
    new THREE.MeshStandardMaterial({ map: bandTexture(), roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide })
  );
  band.position.y = 0.25;
  world.add(band);
  [0.0, 0.5].forEach(y => {
    const edge = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.028, 10, 96), goldMat(THREE));
    edge.rotation.x = Math.PI / 2;
    edge.position.y = y;
    world.add(edge);
  });

  /* —— 宫位数字 —— */
  for (let n = 1; n <= 12; n++) {
    const a = ((n - 1) / 12) * Math.PI * 2 + Math.PI / 12;
    const sp = textSprite(String(n), '#c9a35f', 0.15);
    sp.position.set(Math.sin(a) * 2.14, 0.06, Math.cos(a) * 2.14);
    world.add(sp);
  }

  /* —— 四轴 MC / IC / ASC / DSC —— */
  [['MC', 0, -2.78], ['IC', 0, 2.78], ['ASC', -2.78, 0], ['DSC', 2.78, 0]].forEach(([label, x, z]) => {
    const sp = textSprite(label, '#e6c37e', 0.22);
    sp.position.set(x, 0.3, z);
    world.add(sp);
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.22), goldMat(THREE));
    tick.position.set(x * 0.9, 0.05, z * 0.9);
    world.add(tick);
  });

  /* —— 中央发光核:紫蓝球体 + 金色线框笼 + 光晕 —— */
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 40, 28),
    new THREE.MeshStandardMaterial({ color: 0x3d3f7a, emissive: 0x4648a8, emissiveIntensity: 2.2, roughness: 0.32, metalness: 0.4 })
  );
  core.position.y = 0.34;
  world.add(core);
  const wire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.42, 1),
    new THREE.MeshBasicMaterial({ color: GOLD, wireframe: true, transparent: true, opacity: 0.35 })
  );
  wire.position.y = 0.34;
  world.add(wire);
  const coreGlow = sprite(softGlowTexture('#8f8fff'), 1.05, 0.3, { blending: THREE.AdditiveBlending, depthTest: false });
  coreGlow.renderOrder = 11;
  coreGlow.position.y = 0.34;
  world.add(coreGlow);

  /* —— 十大行星:程序化贴图球体 + 彩色光晕 + 分层日冕(太阳) —— */
  const markerPos = {};
  (data.planets || []).forEach(p => {
    const a = -((p.absDegree || 0) - 90) * Math.PI / 180;
    const x = Math.sin(a) * 1.66, z = Math.cos(a) * 1.66;
    const color = PCOLORS[p.key] || 0xd9b36a;
    const tex = planetTexture(color, p.key === 'Jupiter' || p.key === 'Saturn');
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(p.key === 'Sun' ? 0.155 : 0.115, 28, 20),
      new THREE.MeshStandardMaterial({ map: tex, emissive: new THREE.Color(color), emissiveIntensity: p.key === 'Sun' ? 1.1 : 0.35, roughness: 0.55, metalness: 0.05 })
    );
    orb.position.set(x, 0.14, z);
    orb.userData.bobSeed = Math.random() * Math.PI * 2;
    orb.userData.baseY = 0.14;
    world.add(orb);
    markerPos[p.key] = orb;
    /* 彩色光晕贴附行星 */
    const halo = sprite(softGlowTexture('#' + new THREE.Color(color).getHexString()), 0.4, 0.33, { blending: THREE.AdditiveBlending });
    orb.add(halo);
    if (p.key === 'Saturn') {
      const sr = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.018, 8, 48), new THREE.MeshBasicMaterial({ color: 0xd8c49a, transparent: true, opacity: 0.8 }));
      sr.rotation.x = Math.PI / 2.3;
      orb.add(sr);
    }
    if (p.key === 'Sun') corona(THREE, orb, 0.7);
    const glyph = textSprite(PLANET_GLYPHS[p.key] || '✦', '#e6c37e', 0.15);
    glyph.position.set(x * 1.12, 0.42, z * 1.12);
    world.add(glyph);
  });

  /* —— 相位光束(按相位性质着色的加色丝线) —— */
  (data.aspects || []).forEach(asp => {
    const A = markerPos[asp.p1?.key], B = markerPos[asp.p2?.key];
    if (!A || !B) return;
    const b = beam(THREE, A.position, B.position, new THREE.Color(asp.color || GOLD).multiplyScalar(1.5), 0.012, 0.65);
    if (b) world.add(b);
  });

  /* —— 盘缘星尘环:缓慢公转的加色粒子 —— */
  const DN = 240, dpos = new Float32Array(DN * 3), dcol = new Float32Array(DN * 3), dcc = new THREE.Color();
  for (let i = 0; i < DN; i++) {
    const a = Math.random() * Math.PI * 2, r = 2.62 + Math.random() * 0.5;
    dpos[i * 3] = Math.sin(a) * r;
    dpos[i * 3 + 1] = 0.08 + Math.random() * 0.62;
    dpos[i * 3 + 2] = Math.cos(a) * r;
    dcc.set(Math.random() < 0.7 ? 0xffd98c : 0x9db4ff).multiplyScalar(0.4 + Math.random() * 0.6);
    dcol[i * 3] = dcc.r; dcol[i * 3 + 1] = dcc.g; dcol[i * 3 + 2] = dcc.b;
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  dg.setAttribute('color', new THREE.BufferAttribute(dcol, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.035, map: glowSpriteTexture('#ffffff'), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true }));
  world.add(dust);

  const stars = starField(THREE, 460, 12);
  scene.add(stars);
  const meteors = shootingStars(THREE, scene, 2);

  /* —— Bloom + ACES 后期 —— */
  const composer = makeComposer(THREE, ADDONS, renderer, scene, camera, container.clientWidth, container.clientHeight, 0.34, 0.6, 0.8);

  const anim = (t) => {
    core.scale.setScalar(1 + Math.sin(t * 0.0018) * 0.06);
    wire.rotation.y = t * 0.0005;
    wire.rotation.x = Math.sin(t * 0.0004) * 0.35;
    coreGlow.material.opacity = 0.26 + Math.sin(t * 0.0018) * 0.08;
    dust.rotation.y = t * 0.00004;
    (data.planets || []).forEach(p => {
      const orb = markerPos[p.key];
      if (orb) orb.position.y = orb.userData.baseY + Math.sin(t * 0.001 + orb.userData.bobSeed) * 0.03;
    });
    stars.userData.update(t);
    meteors(t);
  };
  const handle = { renderer, scene, camera, anim, mats: {}, accent: '#d9b36a', composer };
  return handle;
}


/* ---------- 场景 2：horo 星座全览 · 黄道天球 ----------
   黄金黄道环带 + 真实行星配色/尺寸 + 彗尾轨迹 + 分层日冕 + 黄道光 */
const HORO_PLANETS = [
  { key: 'Moon',    glyph: '☽', r: 0.95, size: 0.055, k: 4.2 },
  { key: 'Mercury', glyph: '☿', r: 1.12, size: 0.05,  k: 3.4 },
  { key: 'Venus',   glyph: '♀', r: 1.29, size: 0.062, k: 2.6 },
  { key: 'Mars',    glyph: '♂', r: 1.46, size: 0.055, k: 1.9 },
  { key: 'Jupiter', glyph: '♃', r: 1.66, size: 0.095, k: 1.15 },
  { key: 'Saturn',  glyph: '♄', r: 1.86, size: 0.085, k: 0.85 },
  { key: 'Uranus',  glyph: '♅', r: 2.04, size: 0.07,  k: 0.6 },
  { key: 'Neptune', glyph: '♆', r: 2.2,  size: 0.068, k: 0.48 },
  { key: 'Pluto',   glyph: '♇', r: 2.34, size: 0.045, k: 0.4 },
];
const TRAIL_N = 44, TRAIL_SPREAD = 0.85;

function buildHoro(THREE, container, data) {
  const accent = themeColors().accent;
  const text = '#e8e6f0';
  const scene = new THREE.Scene();
  scene.background = nebulaTexture();
  const renderer = makeRenderer(container);
  const camera = makeCamera(container);
  camera.position.set(0, 2.7, 4.9);
  camera.lookAt(0, 0, 0);
  baseLights(THREE, scene, accent);

  const g = new THREE.Group();
  scene.add(g);

  /* —— 黄金黄道环带(与命盘同源的星座贴图) + 双金边 —— */
  const bandTexRef = bandTexture();
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(2.62, 2.62, 0.6, 96, 1, true),
    new THREE.MeshStandardMaterial({ map: bandTexRef, roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: bandTexRef, emissiveIntensity: 0.22 })
  );
  g.add(band);
  [-0.3, 0.3].forEach(y => {
    const edge = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.024, 10, 96), goldMat(THREE));
    edge.rotation.x = Math.PI / 2;
    edge.position.y = y;
    g.add(edge);
  });
  /* 黄道光晕盘 */
  const eglow = eclipticGlow(THREE, 2.5, '#d9b36a', 0.05);
  eglow.position.y = -0.06;
  g.add(eglow);

  /* —— 中央太阳:分层日冕 + 点光源 —— */
  const sunMat = new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xffc768, emissiveIntensity: 1.9, roughness: 0.4, metalness: 0.1 });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 24), sunMat);
  g.add(sun);
  const coronaLayers = corona(THREE, sun, 0.62);
  const sunLight = new THREE.PointLight(0xffd9a0, 26, 18, 2);
  g.add(sunLight);

  /* —— 行星:独立倾角组 + 彩色球体 + 光晕 + 符号 + 彗尾 —— */
  const orbs = [];
  HORO_PLANETS.forEach((P, i) => {
    const color = PCOLORS[P.key] || 0xd9b36a;
    const og = new THREE.Group();
    og.rotation.x = Math.sin(i * 1.7) * 0.15;
    og.rotation.z = Math.cos(i * 2.1) * 0.11;
    g.add(og);
    og.add(ring(THREE, P.r, 0.005, 0x9db4ff, 0.14, true));
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(P.size, 24, 16),
      new THREE.MeshStandardMaterial({ map: planetTexture(color, P.key === 'Jupiter' || P.key === 'Saturn'), emissive: new THREE.Color(color), emissiveIntensity: 0.55, roughness: 0.5, metalness: 0.05 })
    );
    og.add(orb);
    const halo = sprite(softGlowTexture('#' + new THREE.Color(color).getHexString()), P.size * 4.6, 0.36, { blending: THREE.AdditiveBlending });
    orb.add(halo);
    if (P.key === 'Saturn') {
      const sr = new THREE.Mesh(new THREE.TorusGeometry(P.size * 1.7, 0.014, 8, 40), new THREE.MeshBasicMaterial({ color: 0xd8c49a, transparent: true, opacity: 0.75 }));
      sr.rotation.x = Math.PI / 2.3;
      orb.add(sr);
    }
    const glyph = sprite(glyphTexture(P.glyph, text), 0.18, 0.9);
    glyph.position.y = P.size + 0.13;
    orb.add(glyph);
    /* 彗尾:加色渐隐折线,头亮尾灭 */
    const tpos = new Float32Array(TRAIL_N * 3), tcol = new Float32Array(TRAIL_N * 3);
    const cc = new THREE.Color(color);
    for (let j = 0; j < TRAIL_N; j++) {
      const f = Math.pow(1 - j / TRAIL_N, 1.8) * 2.2;
      tcol[j * 3] = cc.r * f; tcol[j * 3 + 1] = cc.g * f; tcol[j * 3 + 2] = cc.b * f;
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(tpos, 3));
    tg.setAttribute('color', new THREE.BufferAttribute(tcol, 3));
    const trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    og.add(trail);
    orbs.push({ orb, trail, r: P.r, k: P.k, phase: i * 1.31 });
  });

  const stars = starField(THREE, 640, 14);
  scene.add(stars);
  const meteors = shootingStars(THREE, scene, 2);

  const composer = makeComposer(THREE, ADDONS, renderer, scene, camera, container.clientWidth, container.clientHeight, 0.42, 0.7, 0.78);

  const anim = (t) => {
    g.rotation.y = t * 0.00004;
    orbs.forEach(o => {
      const u = t * 0.00028 * o.k + o.phase;
      o.orb.position.set(Math.cos(u) * o.r, 0, Math.sin(u) * o.r);
      const posAttr = o.trail.geometry.attributes.position;
      for (let j = 0; j < TRAIL_N; j++) {
        const uj = u - (j / TRAIL_N) * TRAIL_SPREAD;
        posAttr.setXYZ(j, Math.cos(uj) * o.r, 0, Math.sin(uj) * o.r);
      }
      posAttr.needsUpdate = true;
    });
    const pulse = 1 + Math.sin(t * 0.002) * 0.05;
    sun.scale.setScalar(pulse);
    coronaLayers[0].material.opacity = 0.85 + Math.sin(t * 0.0023) * 0.1;
    coronaLayers[2].material.opacity = 0.34 + Math.sin(t * 0.0011) * 0.1;
    coronaLayers[2].material.rotation = t * 0.00012;
    stars.userData.update(t);
    meteors(t);
  };
  return { renderer, scene, camera, anim, mats: { accent: [sunMat] }, accent, composer };
}

/* ---------- 场景 3：num 生命矩阵 · 灵数粒子云(移植自 ASTRA threejs 版) ----------
   数字画布采样 → 双层粒子(亮核+光晕)从星尘汇聚成灵数形态(金→紫渐变,加色混合)
   + 12 块数字魔方环绕 + 加色光环 + 星尘 + 汇聚后微颤 shimmer */
function canv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function numberCubeTex(n) {
  const s = 256, c = canv(s, s), g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, s);
  bg.addColorStop(0, 'rgba(16,24,44,0.94)');
  bg.addColorStop(1, 'rgba(8,12,24,0.94)');
  g.fillStyle = bg;
  g.fillRect(0, 0, s, s);
  g.strokeStyle = 'rgba(232,197,106,0.85)';
  g.lineWidth = 6;
  g.strokeRect(12, 12, s - 24, s - 24);
  g.strokeStyle = 'rgba(232,197,106,0.3)';
  g.lineWidth = 2;
  g.strokeRect(24, 24, s - 48, s - 48);
  g.fillStyle = '#ffe9b0';
  g.shadowColor = 'rgba(255,214,140,0.9)';
  g.shadowBlur = 26;
  g.font = '700 ' + (String(n).length > 1 ? 96 : 128) + 'px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(n), s / 2, s / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildNum(THREE, container, data) {
  const scene = new THREE.Scene();
  scene.background = nebulaTexture();
  const renderer = makeRenderer(container);
  const camera = makeCamera(container);
  camera.position.set(0, 2.4, 5.2);
  camera.lookAt(0, 1.15, 0);
  baseLights(THREE, scene, '#d9b36a');

  const CY = 1.15;
  const g = new THREE.Group();
  scene.add(g);

  /* 加色光环(呼吸摇摆):金 / 青 / 紫 */
  const haloA = new THREE.Mesh(new THREE.TorusGeometry(2.06, 0.016, 8, 160), new THREE.MeshBasicMaterial({ color: 0xe8c56a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  haloA.position.y = CY;
  const haloB = new THREE.Mesh(new THREE.TorusGeometry(2.31, 0.011, 8, 160), new THREE.MeshBasicMaterial({ color: 0x6ee7ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  haloB.position.y = CY;
  haloB.rotation.x = 0.5;
  const haloC = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.008, 8, 160), new THREE.MeshBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
  haloC.position.y = CY;
  haloC.rotation.x = -0.42;
  g.add(haloA, haloB, haloC);

  /* 数字魔方(1-9 / 大师数 11·22·33):缩小外推,不再遮挡主体 */
  const cubes = [];
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33].forEach((n, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), new THREE.MeshBasicMaterial({ map: numberCubeTex(n), transparent: true, opacity: 0.88 }));
    g.add(m);
    cubes.push({ m, r: 2.5 + (i % 4) * 0.34, y: Math.sin(i * 2.1) * 0.58, a: i * 0.55, sp: 0.12 + Math.random() * 0.16, rx: 0.22 + Math.random() * 0.5, ry: 0.22 + Math.random() * 0.5, ph: i * 1.3 });
  });

  /* 星尘(金 / 紫,加色混合) */
  const N = 420, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), cc = new THREE.Color();
  for (let k = 0; k < N; k++) {
    const r = 1.3 + Math.random() * 2.6, th = Math.random() * Math.PI * 2;
    pos[k * 3] = Math.cos(th) * r;
    pos[k * 3 + 1] = CY + (Math.random() - 0.5) * 2.9;
    pos[k * 3 + 2] = Math.sin(th) * r;
    cc.set(Math.random() < 0.5 ? 0xffd97a : 0xa78bff).multiplyScalar(0.4 + Math.random() * 0.6);
    col[k * 3] = cc.r; col[k * 3 + 1] = cc.g; col[k * 3 + 2] = cc.b;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const starMap = glowSpriteTexture('#ffffff');
  g.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.05, map: starMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true })));

  const stars = starField(THREE, 300, 13);
  scene.add(stars);
  const meteors = shootingStars(THREE, scene, 1);

  /* 数字背后的紫色柔光衬底 */
  const backdrop = sprite(softGlowTexture('#7c4dff'), 3.4, 0.16, { blending: THREE.AdditiveBlending });
  backdrop.position.set(0, CY, -0.9);
  g.add(backdrop);

  /* —— 灵数粒子云:数字轮廓采样 → 双层(亮核+光晕)汇聚动画 —— */
  let numCloud = null, numHalo = null, numTargets = null, numCount = 0;
  function setNumNumber(n) {
    const str = String(n);
    const cw = str.length > 1 ? 340 : 220, ch = 280;
    const c = canv(cw, ch), x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.font = '900 210px Georgia, serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(str, cw / 2, ch / 2 + 8);
    const img = x.getImageData(0, 0, cw, ch).data, step = 2;
    let pts = [];
    for (let py = 0; py < ch; py += step) for (let px = 0; px < cw; px += step)
      if (img[(py * cw + px) * 4 + 3] > 128) pts.push([px, py]);
    if (pts.length > 6000) { const nth = Math.ceil(pts.length / 6000), f = []; for (let i = 0; i < pts.length; i += nth) f.push(pts[i]); pts = f; }
    const W = str.length > 1 ? 4.9 : 3.45;
    numCount = pts.length;
    const targets = new Float32Array(numCount * 3);
    const starts = new Float32Array(numCount * 3);
    const colA = new Float32Array(numCount * 3), colB = new Float32Array(numCount * 3);
    const cc2 = new THREE.Color(), cc3 = new THREE.Color();
    for (let k = 0; k < numCount; k++) {
      targets[k * 3] = (pts[k][0] / cw - 0.5) * W;
      targets[k * 3 + 1] = CY + (0.5 - pts[k][1] / ch) * 3.5;
      targets[k * 3 + 2] = (Math.random() - 0.5) * 0.2;
      const r = 4.5 + Math.random() * 3.0, th2 = Math.random() * Math.PI * 2, ph2 = Math.acos(2 * Math.random() - 1);
      starts[k * 3] = r * Math.sin(ph2) * Math.cos(th2);
      starts[k * 3 + 1] = CY + r * Math.cos(ph2);
      starts[k * 3 + 2] = r * Math.sin(ph2) * Math.sin(th2);
      cc2.set(0xffe3a0).lerp(new THREE.Color(0x8b5cf6), Math.min(1, Math.max(0, (pts[k][1] / ch) * 1.15)));
      colA[k * 3] = cc2.r; colA[k * 3 + 1] = cc2.g; colA[k * 3 + 2] = cc2.b;
      cc3.copy(cc2).multiplyScalar(0.55);
      colB[k * 3] = cc3.r; colB[k * 3 + 1] = cc3.g; colB[k * 3 + 2] = cc3.b;
    }
    if (numCloud) { numCloud.geometry.dispose(); g.remove(numCloud); }
    if (numHalo) { numHalo.geometry.dispose(); g.remove(numHalo); }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(starts, 3));
    pg.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3));
    numCloud = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.065, map: starMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true }));
    g.add(numCloud);
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.Float32BufferAttribute(starts.slice(), 3));
    hg.setAttribute('color', new THREE.Float32BufferAttribute(colB, 3));
    numHalo = new THREE.Points(hg, new THREE.PointsMaterial({ size: 0.16, map: softGlowTexture('#ffffff'), transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true }));
    g.add(numHalo);
    numTargets = targets;
  }
  setNumNumber(data.lifePath || 1);

  const composer = makeComposer(THREE, ADDONS, renderer, scene, camera, container.clientWidth, container.clientHeight, 0.55, 0.7, 0.68);

  const anim = (t, dt) => {
    const d = Math.min(0.05, dt || 0.016);
    /* 粒子向数字形态汇聚(渐进收敛 + 汇聚后微颤 shimmer) */
    if (numCloud && numHalo && numTargets) {
      const np = numCloud.geometry.attributes.position.array;
      const hp = numHalo.geometry.attributes.position.array;
      for (let i = 0; i < np.length; i += 3) {
        const idx = i / 3;
        const wx = Math.sin(t * 0.0011 + idx * 0.37) * 0.013;
        const wy = Math.cos(t * 0.0009 + idx * 0.53) * 0.013;
        np[i] += (numTargets[i] + wx - np[i]) * d * 5.2;
        np[i + 1] += (numTargets[i + 1] + wy - np[i + 1]) * d * 5.2;
        np[i + 2] += (numTargets[i + 2] - np[i + 2]) * d * 5.2;
        hp[i] = np[i]; hp[i + 1] = np[i + 1]; hp[i + 2] = np[i + 2];
      }
      numCloud.geometry.attributes.position.needsUpdate = true;
      numHalo.geometry.attributes.position.needsUpdate = true;
      numCloud.material.opacity = 0.88 + Math.sin(t * 0.0016) * 0.1;
      numCloud.rotation.y = Math.sin(t * 0.00012) * 0.22;
      numHalo.rotation.y = numCloud.rotation.y;
    }
    /* 数字魔方环绕自转 */
    cubes.forEach(cu => {
      cu.a += d * cu.sp;
      cu.m.position.set(Math.cos(cu.a) * cu.r, CY + cu.y + Math.sin(t * 0.0007 + cu.ph) * 0.13, Math.sin(cu.a) * cu.r);
      cu.m.rotation.x += d * cu.rx;
      cu.m.rotation.y += d * cu.ry;
    });
    /* 光环摇摆 */
    haloA.rotation.x = Math.sin(t * 0.0004) * 0.16;
    haloA.rotation.y = Math.cos(t * 0.00031) * 0.2;
    haloB.rotation.x = 0.5 + Math.cos(t * 0.00037) * 0.2;
    haloB.rotation.z = Math.sin(t * 0.00029) * 0.24;
    haloC.rotation.z = Math.cos(t * 0.00026) * 0.26;
    haloC.rotation.y = Math.sin(t * 0.00033) * 0.22;
    backdrop.material.opacity = 0.13 + Math.sin(t * 0.0013) * 0.04;
    stars.userData.update(t);
    meteors(t);
  };
  return { renderer, scene, camera, anim, mats: {}, accent: '#d9b36a', composer };
}

const BUILDERS = { astro: buildAstro, horo: buildHoro, num: buildNum };

/* —— 共享轨道拖拽:双轴球坐标 + 惯性 + 滚轮缩放 ——
   触控端 touch-action:pan-y —— 横向拖旋转、纵向留给你滚动页面 */
function attachOrbit(s, container) {
  const o = s.orbit = Object.assign(
    { theta: 0, phi: 1.05, radius: 5.4, target: { x: 0, y: 0, z: 0 }, minPhi: 0.3, maxPhi: 1.35, minR: 3.8, maxR: 9.5, vTheta: 0, vPhi: 0, autoSpeed: 0, dragging: false },
    s.orbitInit || {}
  );
  o.target = o.target && o.target.isVector3 ? o.target : new THREE.Vector3(o.target.x || 0, o.target.y || 0, o.target.z || 0);
  let px = 0, py = 0;
  const onDown = e => {
    if (STATE.activeKey !== Object.keys(built).find(k => built[k] === s)) return;
    o.dragging = true; px = e.clientX; py = e.clientY; o.vTheta = 0; o.vPhi = 0;
    container.classList.add('grabbing');
    try { container.setPointerCapture(e.pointerId); } catch (err) {}
  };
  const onMove = e => {
    if (!o.dragging) return;
    const dx = e.clientX - px, dy = e.clientY - py;
    px = e.clientX; py = e.clientY;
    o.theta -= dx * 0.0042;
    o.phi = Math.max(o.minPhi, Math.min(o.maxPhi, o.phi - dy * 0.003));
    o.vTheta = -dx * 0.0042 * 0.5;
    o.vPhi = -dy * 0.003 * 0.5;
  };
  const onUp = () => { o.dragging = false; container.classList.remove('grabbing'); };
  const onWheel = e => {
    if (STATE.activeKey !== Object.keys(built).find(k => built[k] === s)) return;
    e.preventDefault();
    o.radius = Math.max(o.minR, Math.min(o.maxR, o.radius + e.deltaY * 0.0032));
  };
  container.addEventListener('pointerdown', onDown);
  container.addEventListener('pointermove', onMove);
  container.addEventListener('pointerup', onUp);
  container.addEventListener('pointercancel', onUp);
  container.addEventListener('pointerleave', onUp);
  container.addEventListener('wheel', onWheel, { passive: false });
  s._applyOrbit = () => {
    s.camera.position.setFromSphericalCoords(o.radius, o.phi, o.theta).add(o.target);
    s.camera.lookAt(o.target.x, o.target.y, o.target.z);
  };
  s._applyOrbit();
}
window._w3d = { built, STATE };   // 调试出口
const CONTAINER_IDS = { astro: 'w3d-astro', horo: 'w3d-horo', num: 'w3d-num' };
const ORBIT_DEFAULTS = {
  astro: { theta: 0, phi: 0.62, radius: 6.5, target: { x: 0, y: 0, z: -0.05 }, minPhi: 0.18, maxPhi: 1.18, minR: 4.2, maxR: 9.5, autoSpeed: 0 },
  horo:  { theta: 0, phi: 1.06, radius: 6.1, target: { x: 0, y: 0, z: 0 }, minPhi: 0.45, maxPhi: 1.38, minR: 4.0, maxR: 9.5, autoSpeed: 0 },
  num:   { theta: 0, phi: 1.12, radius: 6.0, target: { x: 0, y: 1.15, z: 0 }, minPhi: 0.5, maxPhi: 1.42, minR: 4.0, maxR: 9.5, autoSpeed: 0 },
};

/* ---------- 生命周期 ---------- */
function reducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

async function ensure(key) {
  if (built[key] && built[key].container.isConnected) return built[key];
  if (built[key]) { dispose(key); }
  if (!THREE) {
    THREE = await import('three');
    const A = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/OutputPass.js'),
      import('three/addons/environments/RoomEnvironment.js'),
    ]);
    ADDONS = { EffectComposer: A[0].EffectComposer, RenderPass: A[1].RenderPass, UnrealBloomPass: A[2].UnrealBloomPass, OutputPass: A[3].OutputPass, RoomEnvironment: A[4].RoomEnvironment };
  }
  const container = document.getElementById(CONTAINER_IDS[key]);
  if (!container || !container.offsetWidth) return null;
  const data = (window.__w3dData || {})[key] || {};
  const s = BUILDERS[key](THREE, container, data);
  s.container = container;
  s.orbitInit = ORBIT_DEFAULTS[key];
  attachOrbit(s, container);
  container.querySelector('.w3d-loading')?.remove();
  /* 容器尺寸变化(窗口缩放)时重适配画布与相机 */
  if (typeof ResizeObserver !== 'undefined') {
    let lastW = container.clientWidth, lastH = container.clientHeight;
    s._ro = new ResizeObserver(() => {
      const w = container.clientWidth, h = container.clientHeight;
      if (!w || !h || (Math.abs(w - lastW) < 2 && Math.abs(h - lastH) < 2)) return;
      lastW = w; lastH = h;
      s.renderer.setSize(w, h);
      s.camera.aspect = w / h;
      s.camera.updateProjectionMatrix();
      if (s.composer) s.composer.setSize(w, h);
    });
    s._ro.observe(container);
  }
  built[key] = Object.assign(s, { container, raf: 0 });
  return built[key];
}

function tick(key, t) {
  const s = built[key];
  if (!s || !s.orbit || STATE.activeKey !== key) return;
  s.frames = (s.frames || 0) + 1;
  const o = s.orbit, now = performance.now(), dt = Math.min(50, now - (s._lastT || now));
  s._lastT = now;
  if (!o.dragging) {
    // 惯性衰减
    if (Math.abs(o.vTheta) > 0.00002 || Math.abs(o.vPhi) > 0.00002) {
      o.theta += o.vTheta * dt;
      o.phi = Math.max(o.minPhi, Math.min(o.maxPhi, o.phi + o.vPhi * dt));
      o.vTheta *= 0.94; o.vPhi *= 0.94;
    } else if (o.autoSpeed) {
      o.theta += o.autoSpeed * dt;   // 怠速自转
    }
  }
  s.camera.position.setFromSphericalCoords(o.radius, o.phi, o.theta).add(o.target);
  s.camera.lookAt(o.target.x, o.target.y, o.target.z);
  s.anim(t, dt / 1000);
  if (s.composer && !s._noBloom) s.composer.render(); else s.renderer.render(s.scene, s.camera);
  adaptQuality(s, dt);
  s.raf = requestAnimationFrame(tt => tick(key, tt));
}

/* —— 自适应画质：帧时 EMA 超标先降像素比，仍超标则关闭 Bloom 后期 ——
   保护低端移动设备；恢复正常帧率不回升（避免震荡） */
function adaptQuality(s, dt) {
  if (s._qStage === undefined) { s._qStage = 0; s._ft = 16; s._ftN = 0; }
  s._ft = s._ft * 0.92 + dt * 0.08;
  if (++s._ftN < 75) return;
  s._ftN = 0;
  if (s._qStage === 0 && s._ft > 40 && s.renderer.getPixelRatio() > 1) {
    s._qStage = 1;
    s.renderer.setPixelRatio(1);
    if (s.composer) { s.composer.setPixelRatio(1); s.composer.setSize(s.container.clientWidth, s.container.clientHeight); }
  } else if (s._qStage === 1 && s._ft > 45 && s.composer) {
    s._qStage = 2;
    s._noBloom = true;
  }
}

function start(key) {
  const s = built[key];
  if (!s || s.raf) return;
  if (reducedMotion()) { s.anim(1000, 0.016); if (s.composer) s.composer.render(); else s.renderer.render(s.scene, s.camera); return; }   // 降级：单帧
  // 立即渲染首帧（部分 headless/后台环境 RAF 不触发也不至于空屏）
  s.frames = 0;
  s._lastT = performance.now();
  s.anim(800, 0.016);
  if (s.composer) s.composer.render(); else s.renderer.render(s.scene, s.camera);
  s.raf = requestAnimationFrame(tt => tick(key, tt));
  // RAF 兜底：600ms 内没有帧推进（后台标签/受限环境）则降级为定时器驱动
  setTimeout(() => {
    if (built[key] && !built[key].raf) return;
    if ((built[key]?.frames || 0) < 2 && STATE.activeKey === key) {
      stop(key);
      const s2 = built[key];
      if (!s2) return;
      s2.raf = 1;                                     // 标记为运行中
      s2.timer = setInterval(() => {
        if (STATE.activeKey !== key) { stop(key); return; }
        const now = performance.now();
        const dt = Math.min(50, now - (s2._lastT || now));
        s2._lastT = now;
        s2.anim(now, dt / 1000);
        if (s2.composer && !s2._noBloom) s2.composer.render(); else s2.renderer.render(s2.scene, s2.camera);
        s2.frames++;
      }, 33);
    }
  }, 600);
}

function stop(key) {
  const s = built[key];
  if (!s) return;
  if (s.raf) { cancelAnimationFrame(s.raf); s.raf = 0; }
  if (s.timer) { clearInterval(s.timer); s.timer = 0; }
  s.frames = 0;
}

function dispose(key) {
  stop(key);
  const s = built[key];
  if (!s) return;
  s.renderer.dispose();
  s.container.querySelector('canvas')?.remove();
  delete built[key];
}

function disposeAll() { Object.keys(built).forEach(dispose); }

/* ---------- 同步：根据 模式 + 激活分区 决定谁在渲染 ---------- */
export function syncWestern3D() {
  if (syncQueued) return;
  syncQueued = true;
  setTimeout(async () => {
    syncQueued = false;
    if (STATE.disposed) return;
    const mode = document.body.getAttribute('data-system-mode') || 'eastern';
    const activeSec = document.querySelector('.sec.active')?.id || null;
    const key = mode === 'western' ? KEYS[activeSec] : null;
    STATE.activeKey = key;
    Object.keys(KEYS).forEach(k => { if (k !== key) stop(KEYS[k]); });
    if (!key) return;
    try {
      const s = await ensure(key);
      if (s) start(key);
    } catch (e) {
      console.warn('[western3d]', e);
      const ld = document.querySelector('#' + CONTAINER_IDS[key] + ' .w3d-loading');
      if (ld) {
        // 区分「没有 WebGL」和「其它初始化失败」，给用户能照做的下一步指引
        const em = String((e && e.message) || e || '');
        const msg = /webgl|context/i.test(em)
          ? '当前浏览器未启用 WebGL，无法显示 3D<br><small>请在浏览器设置中开启「使用硬件加速」后刷新页面</small>'
          : '3D 渲染初始化失败<br><small>请刷新页面重试，或更新到新版浏览器</small>';
        ld.innerHTML = '<span>' + msg + '</span>';
      }
    }
  }, 120);
}

/* 复位指定场景的视角(恢复默认轨道参数) */
function resetSceneView(key) {
  const s = built[key];
  const def = ORBIT_DEFAULTS[key];
  if (!s || !s.orbit || !def) return;
  Object.assign(s.orbit, {
    theta: def.theta, phi: def.phi, radius: def.radius,
    target: { x: def.target.x || 0, y: def.target.y || 0, z: def.target.z || 0 },
    vTheta: 0, vPhi: 0
  });
  s.orbit.target = new THREE.Vector3(s.orbit.target.x, s.orbit.target.y, s.orbit.target.z);
  if (s._applyOrbit) s._applyOrbit();
  else {
    s.camera.position.setFromSphericalCoords(s.orbit.radius, s.orbit.phi, s.orbit.theta).add(s.orbit.target);
    s.camera.lookAt(s.orbit.target.x, s.orbit.target.y, s.orbit.target.z);
  }
}
window._w3dReset = resetSceneView;

export function disposeWestern3D() {
  STATE.disposed = true;
  disposeAll();
}

/* ---------- 自接线：模式/分区/内容/主题变化 → 重新同步 ---------- */
export function initWestern3D() {
  const resync = () => { if (document.body.classList.contains('report-active')) syncWestern3D(); };

  // 分区切换 / Dock 点击
  document.addEventListener('click', e => {
    if (e.target.closest?.('.tab-item')) syncWestern3D();
  }, true);

  // 模式与主题切换
  new MutationObserver(resync).observe(document.body, { attributes: true, attributeFilter: ['class', 'data-system-mode'] });
  new MutationObserver(resync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] });

  // 报告内容重渲染（innerHTML 替换会丢画布）
  const p2 = document.getElementById('p2Inner');
  if (p2) new MutationObserver(resync).observe(p2, { childList: true });
  else {
    let tries = 0;
    const t = setInterval(() => {
      const el = document.getElementById('p2Inner');
      if (el) { clearInterval(t); new MutationObserver(resync).observe(el, { childList: true }); }
      else if (++tries > 40) clearInterval(t);
    }, 500);
  }

  if (document.body.classList.contains('report-active')) resync();
}
