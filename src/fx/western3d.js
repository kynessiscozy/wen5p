/* ============================================================
   西方星象 · 3D 沉浸式星穹剧场（Three.js v0.185 懒加载）
   三大主题剧场：
     - astro（占星术）：立体浑天占星仪 · 3D 本命盘、黄道浑天环、日月升光柱与相位光弧
     - horo （星座全览）：黄道星穹天球 · 23.4° 倾角星穹、十二星座星图弧幕与本命聚光星系
     - num  （生命灵术）：毕达哥拉斯神圣几何圣殿 · 九宫能量阵、天赋连线光束与星尘主命数
   保留：按需动态加载、东方模式休眠、自适应画质降级、prefers-reduced-motion 单帧降级、平滑视角复位
   ============================================================ */
import { drawZodiacArt } from '../render/zodiac-art.js';

let THREE = null;
let ADDONS = null;

const KEYS = { 's-ming': 'astro', 's-yun': 'horo', 's-rel': 'num' };
const CONTAINER_IDS = { astro: 'w3d-astro', horo: 'w3d-horo', num: 'w3d-num' };
const built = {};
const STATE = { activeKey: null, disposed: false };
let syncQueued = false;

const ZODIAC_GLYPHS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
const ZODIAC_NAMES  = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
const ZODIAC_IDS    = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
const ROMAN_HOUSES  = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/* ---------- 通用画布与纹理工厂 ---------- */
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function glowSpriteTexture(hex = '#fff6d8') {
  const c = makeCanvas(96, 96), x = c.getContext('2d');
  const g = x.createRadialGradient(48, 48, 0, 48, 48, 46);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.22, hex);
  g.addColorStop(0.55, hex + '55');
  g.addColorStop(1, 'transparent');
  x.fillStyle = g;
  x.fillRect(0, 0, 96, 96);
  // 细微十字星芒
  x.save();
  x.globalAlpha = 0.55;
  const gx = x.createLinearGradient(6, 48, 90, 48);
  gx.addColorStop(0, 'transparent'); gx.addColorStop(0.5, '#ffffff'); gx.addColorStop(1, 'transparent');
  x.fillStyle = gx; x.fillRect(6, 47, 84, 2);
  const gy = x.createLinearGradient(48, 6, 48, 90);
  gy.addColorStop(0, 'transparent'); gy.addColorStop(0.5, '#ffffff'); gy.addColorStop(1, 'transparent');
  x.fillStyle = gy; x.fillRect(47, 6, 2, 84);
  x.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function softGlowTexture(hex = '#d9b36a') {
  const c = makeCanvas(128, 128), x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 62);
  g.addColorStop(0, hex);
  g.addColorStop(0.32, hex + '88');
  g.addColorStop(0.68, hex + '22');
  g.addColorStop(1, 'transparent');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSprite(tex, scale, opacity = 1, extra = {}) {
  const m = new THREE.SpriteMaterial(Object.assign({
    map: tex, transparent: true, opacity, depthWrite: false
  }, extra));
  const sp = new THREE.Sprite(m);
  sp.scale.set(scale, scale, 1);
  return sp;
}

/* ---------- 1. 真正 3D 宇宙星云天穹（拖拽时有真实景深） ---------- */
function createSkyDome(THREE, theme = 'astro') {
  const w = 1536, h = 768;
  const c = makeCanvas(w, h), x = c.getContext('2d');

  const palettes = {
    astro: {
      top: '#030612', mid: '#091128', bot: '#040714',
      neb1: 'rgba(130, 96, 212, 0.24)', neb2: 'rgba(217, 179, 106, 0.16)', neb3: 'rgba(56, 114, 198, 0.22)'
    },
    horo: {
      top: '#040514', mid: '#0c122e', bot: '#040614',
      neb1: 'rgba(92, 132, 232, 0.24)', neb2: 'rgba(176, 118, 240, 0.20)', neb3: 'rgba(232, 186, 108, 0.15)'
    },
    num: {
      top: '#050412', mid: '#120b28', bot: '#050410',
      neb1: 'rgba(154, 92, 238, 0.28)', neb2: 'rgba(224, 180, 102, 0.18)', neb3: 'rgba(72, 118, 216, 0.16)'
    }
  };
  const pal = palettes[theme] || palettes.astro;

  const bg = x.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, pal.top);
  bg.addColorStop(0.5, pal.mid);
  bg.addColorStop(1, pal.bot);
  x.fillStyle = bg;
  x.fillRect(0, 0, w, h);

  // 斜向银河星带（无缝环绕）
  x.save();
  for (let i = 0; i < 36; i++) {
    const u = i / 36;
    const cx = u * w;
    const cy = h * 0.5 + Math.sin(u * Math.PI * 2 + 0.6) * h * 0.2;
    const r = 130 + (i % 5) * 42;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    const col = i % 3 === 0 ? pal.neb2 : i % 3 === 1 ? pal.neb1 : pal.neb3;
    g.addColorStop(0, col);
    g.addColorStop(0.55, col.replace(/[\d.]+\)$/, '0.06)'));
    g.addColorStop(1, 'transparent');
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.fill();
  }
  x.restore();

  // 远景微星（伪随机种子保证画面干净均匀）
  let seed = theme === 'astro' ? 101 : theme === 'horo' ? 202 : 303;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 720; i++) {
    const sx = rand() * w;
    const sy = rand() * h;
    const r = rand() < 0.08 ? 1.8 : rand() < 0.35 ? 1.1 : 0.65;
    const alpha = 0.25 + rand() * 0.65;
    const tint = rand();
    x.fillStyle = tint < 0.22 ? `rgba(255,226,168,${alpha})`
                : tint < 0.44 ? `rgba(176,208,255,${alpha})`
                : tint < 0.56 ? `rgba(218,184,255,${alpha})`
                : `rgba(255,255,255,${alpha})`;
    x.beginPath();
    x.arc(sx, sy, r, 0, Math.PI * 2);
    x.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(34, 40, 24),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false })
  );
  return dome;
}

/* ---------- 2. 立体闪烁星场 + 浮游金尘 ---------- */
function starField(THREE, count = 460, radius = 15) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const c = new THREE.Color();
  const hues = [0xffffff, 0xffe4aa, 0xa8caff, 0xd8b8ff, 0xffd2a1];
  for (let i = 0; i < count; i++) {
    const r = radius * (0.45 + Math.random() * 0.85);
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3]     = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.cos(ph);
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    c.setHex(hues[i % hues.length]).multiplyScalar(0.6 + Math.random() * 0.5);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.14, map: glowSpriteTexture('#fff4d4'), transparent: true,
    opacity: 0.88, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true
  });
  const pts = new THREE.Points(geo, mat);
  pts.userData.update = t => {
    pts.rotation.y = t * 0.000018;
    mat.opacity = 0.78 + Math.sin(t * 0.0014) * 0.14;
  };
  return pts;
}

function ambientGoldDust(THREE, count = 140, spread = 4.6, yCenter = 0) {
  const pos = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.8 + Math.random() * spread;
    pos[i * 3]     = Math.cos(a) * r;
    pos[i * 3 + 1] = yCenter + (Math.random() - 0.5) * 3.8;
    pos[i * 3 + 2] = Math.sin(a) * r;
    speeds[i] = 0.06 + Math.random() * 0.12;
    phases[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.065, map: softGlowTexture('#f2cf82'), transparent: true,
    opacity: 0.62, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const pts = new THREE.Points(geo, mat);
  pts.userData.update = (t, dt) => {
    const arr = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] += speeds[i] * dt;
      arr[i * 3]     += Math.sin(t * 0.0007 + phases[i]) * 0.0015;
      if (arr[i * 3 + 1] > yCenter + 2.2) arr[i * 3 + 1] = yCenter - 2.0;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return pts;
}

/* ---------- 3. 流星群 ---------- */
function shootingStars(THREE, scene, count = 2) {
  const list = [];
  const headTex = glowSpriteTexture('#fff8e0');
  for (let i = 0; i < count; i++) {
    const grp = new THREE.Group();
    const tailGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-1.35, 0.36, 0)
    ]);
    const tailMat = new THREE.LineBasicMaterial({
      color: 0xffebc2, transparent: true, opacity: 0, blending: THREE.AdditiveBlending
    });
    const line = new THREE.Line(tailGeo, tailMat);
    const head = makeSprite(headTex, 0.24, 0, { blending: THREE.AdditiveBlending });
    grp.add(line, head);
    scene.add(grp);
    list.push({
      grp, tailMat, head,
      next: 1500 + i * 3800 + Math.random() * 2500,
      dur: 950, start: 0, active: false,
      p0: new THREE.Vector3(), p1: new THREE.Vector3()
    });
  }
  return t => {
    for (const m of list) {
      if (!m.active && t > m.next) {
        m.active = true;
        m.start = t;
        const y0 = 2.6 + Math.random() * 3.8;
        const z0 = -5 - Math.random() * 6;
        m.p0.set(-7 - Math.random() * 2, y0, z0);
        m.p1.set(7 + Math.random() * 2, y0 - 2.4 - Math.random() * 1.4, z0 + 1.2);
      }
      if (m.active) {
        const k = (t - m.start) / m.dur;
        if (k >= 1) {
          m.active = false;
          m.tailMat.opacity = 0;
          m.head.material.opacity = 0;
          m.next = t + 3600 + Math.random() * 5200;
        } else {
          m.grp.position.lerpVectors(m.p0, m.p1, k);
          const fade = Math.sin(k * Math.PI);
          m.tailMat.opacity = fade * 0.72;
          m.head.material.opacity = fade * 0.95;
        }
      }
    }
  };
}

/* ---------- 4. 渲染器 / 相机 / Bloom 后期 ---------- */
function makeRenderer(THREE, container) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  r.setSize(container.clientWidth, container.clientHeight);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.12;
  r.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(r.domElement);
  return r;
}

function makeCamera(THREE, container, fov = 42) {
  return new THREE.PerspectiveCamera(fov, Math.max(0.5, container.clientWidth / Math.max(1, container.clientHeight)), 0.1, 80);
}

function makeComposer(THREE, ADDONS, renderer, scene, camera, w, h, strength = 0.55, radius = 0.65, threshold = 0.62) {
  if (!ADDONS || !ADDONS.EffectComposer) return null;
  const comp = new ADDONS.EffectComposer(renderer);
  comp.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  comp.setSize(w, h);
  comp.addPass(new ADDONS.RenderPass(scene, camera));
  comp.addPass(new ADDONS.UnrealBloomPass(new THREE.Vector2(w, h), strength, radius, threshold));
  comp.addPass(new ADDONS.OutputPass());
  return comp;
}

function applyEnvironment(THREE, ADDONS, renderer, scene) {
  if (!ADDONS || !ADDONS.RoomEnvironment) return;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new ADDONS.RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.65;
  pmrem.dispose();
}

/* ---------- 5. 行星程序化材质与铭牌 ---------- */
const PLANET_PALETTES = {
  sun:     { base: '#ffbe55', band: '#ff7b24', emissive: '#ff9c38', r: 0.175, label: '☉ 太阳' },
  moon:    { base: '#dde6f5', band: '#9fb0cc', emissive: '#94b8e8', r: 0.135, label: '☽ 月亮' },
  mercury: { base: '#b8a894', band: '#7e7060', emissive: '#9a8b76', r: 0.098, label: '☿ 水星' },
  venus:   { base: '#f0cf88', band: '#c99748', emissive: '#d8ab5a', r: 0.122, label: '♀ 金星' },
  mars:    { base: '#d96b48', band: '#8e3824', emissive: '#b84b2e', r: 0.112, label: '♂ 火星' },
  jupiter: { base: '#dfb986', band: '#a87042', emissive: '#b98952', r: 0.155, label: '♃ 木星' },
  saturn:  { base: '#e8d094', band: '#b49456', emissive: '#caa968', r: 0.142, label: '♄ 土星', ringed: true },
  uranus:  { base: '#8ee0e6', band: '#4ba3b0', emissive: '#64c2cc', r: 0.116, label: '♅ 天王' },
  neptune: { base: '#5f8ef2', band: '#2f56b8', emissive: '#4b78dc', r: 0.116, label: '♆ 海王' },
  pluto:   { base: '#b894c8', band: '#6c4d7e', emissive: '#946ca8', r: 0.095, label: '♇ 冥王' },
  asc:     { base: '#f2a2b8', band: '#b55674', emissive: '#e07a98', r: 0.125, label: 'AC 上升' }
};

function makePlanetTexture(spec) {
  const c = makeCanvas(256, 128), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, spec.band);
  g.addColorStop(0.32, spec.base);
  g.addColorStop(0.55, spec.band);
  g.addColorStop(0.78, spec.base);
  g.addColorStop(1, spec.band);
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 128);
  // 细腻云带 / 表面肌理
  for (let i = 0; i < 16; i++) {
    const y = (i / 16) * 128;
    x.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(12,16,32,0.14)';
    x.fillRect(0, y, 256, 3 + (i % 4) * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeLabelSprite(text, accent = '#f3d99c') {
  const c = makeCanvas(220, 56), x = c.getContext('2d');
  x.fillStyle = 'rgba(8, 12, 26, 0.72)';
  x.strokeStyle = accent + '88';
  x.lineWidth = 2;
  const r = 20;
  x.beginPath();
  x.roundRect(12, 8, 196, 40, r);
  x.fill();
  x.stroke();
  x.font = '600 22px "PingFang SC", "Noto Sans SC", sans-serif';
  x.fillStyle = accent;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, 110, 29);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  sp.scale.set(0.68, 0.175, 1);
  return sp;
}

function makeSaturnRingTexture() {
  const c = makeCanvas(256, 32), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0.00, 'rgba(220,192,132,0)');
  g.addColorStop(0.14, 'rgba(232,204,148,0.68)');
  g.addColorStop(0.42, 'rgba(248,226,178,0.88)');
  g.addColorStop(0.54, 'rgba(30,24,18,0.12)'); // 卡西尼环缝
  g.addColorStop(0.62, 'rgba(226,196,138,0.75)');
  g.addColorStop(0.88, 'rgba(205,175,118,0.42)');
  g.addColorStop(1.00, 'rgba(205,175,118,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ============================================================
   场景 1：占星术 · 立体浑天占星仪 (Celestial Armillary Astrolabe)
   ============================================================ */
function makeAstrolabeDialTexture(sunIdx = -1, moonIdx = -1, ascIdx = -1) {
  const S = 1536, cx = S / 2, cy = S / 2;
  const c = makeCanvas(S, S), x = c.getContext('2d');

  // 深曜石珐琅盘底
  const bg = x.createRadialGradient(cx, cy, 40, cx, cy, S * 0.49);
  bg.addColorStop(0.0, '#182142');
  bg.addColorStop(0.32, '#0d142c');
  bg.addColorStop(0.75, '#080d1e');
  bg.addColorStop(1.0, '#050814');
  x.fillStyle = bg;
  x.beginPath(); x.arc(cx, cy, S * 0.495, 0, Math.PI * 2); x.fill();

  // 日/月/升宫位柔和扇面高亮
  const highlights = [
    { idx: sunIdx,  col: 'rgba(242, 184, 92, 0.16)' },
    { idx: moonIdx, col: 'rgba(138, 186, 240, 0.14)' },
    { idx: ascIdx,  col: 'rgba(226, 138, 168, 0.14)' }
  ];
  for (const hl of highlights) {
    if (hl.idx >= 0 && hl.idx < 12) {
      const a0 = (hl.idx * 30 - 90) * Math.PI / 180;
      const a1 = ((hl.idx + 1) * 30 - 90) * Math.PI / 180;
      x.save();
      x.beginPath();
      x.moveTo(cx, cy);
      x.arc(cx, cy, S * 0.47, a0, a1);
      x.closePath();
      x.fillStyle = hl.col;
      x.fill();
      x.restore();
    }
  }

  // 同心星盘黄金刻度圈
  const rings = [
    { r: 0.488, w: 4.0, col: 'rgba(226, 188, 114, 0.85)' },
    { r: 0.468, w: 1.5, col: 'rgba(217, 179, 106, 0.45)' },
    { r: 0.378, w: 2.6, col: 'rgba(226, 188, 114, 0.72)' },
    { r: 0.312, w: 1.4, col: 'rgba(180, 152, 102, 0.38)' },
    { r: 0.225, w: 1.2, col: 'rgba(148, 168, 224, 0.26)' },
    { r: 0.145, w: 1.6, col: 'rgba(226, 188, 114, 0.48)' }
  ];
  for (const rg of rings) {
    x.beginPath();
    x.arc(cx, cy, S * rg.r, 0, Math.PI * 2);
    x.strokeStyle = rg.col;
    x.lineWidth = rg.w;
    x.stroke();
  }

  // 360° 精密分度刻度
  for (let d = 0; d < 360; d += 2) {
    const rad = (d - 90) * Math.PI / 180;
    const major = d % 30 === 0;
    const mid = d % 10 === 0;
    const rOuter = S * 0.484;
    const rInner = major ? S * 0.454 : mid ? S * 0.466 : S * 0.474;
    x.beginPath();
    x.moveTo(cx + Math.cos(rad) * rInner, cy + Math.sin(rad) * rInner);
    x.lineTo(cx + Math.cos(rad) * rOuter, cy + Math.sin(rad) * rOuter);
    x.strokeStyle = major ? 'rgba(242, 206, 134, 0.88)' : mid ? 'rgba(217, 179, 106, 0.46)' : 'rgba(180, 165, 136, 0.24)';
    x.lineWidth = major ? 2.4 : 1.1;
    x.stroke();
  }

  // 12 宫辐射分割线 + 星座符号 + 中文名 + 罗马宫位
  for (let i = 0; i < 12; i++) {
    const radLine = (i * 30 - 90) * Math.PI / 180;
    x.beginPath();
    x.moveTo(cx + Math.cos(radLine) * S * 0.145, cy + Math.sin(radLine) * S * 0.145);
    x.lineTo(cx + Math.cos(radLine) * S * 0.468, cy + Math.sin(radLine) * S * 0.468);
    x.strokeStyle = i % 3 === 0 ? 'rgba(232, 194, 120, 0.56)' : 'rgba(217, 179, 106, 0.24)';
    x.lineWidth = i % 3 === 0 ? 2.2 : 1.2;
    x.stroke();

    const midRad = ((i * 30 + 15) - 90) * Math.PI / 180;
    // 外圈星座符号
    x.save();
    x.translate(cx + Math.cos(midRad) * S * 0.422, cy + Math.sin(midRad) * S * 0.422);
    x.rotate(midRad + Math.PI / 2);
    x.font = '600 44px Georgia, serif';
    x.fillStyle = (i === sunIdx || i === moonIdx || i === ascIdx) ? '#ffe29c' : '#d9b874';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(ZODIAC_GLYPHS[i], 0, -10);
    x.font = '500 20px "PingFang SC", "Noto Sans SC", sans-serif';
    x.fillStyle = 'rgba(232, 214, 176, 0.78)';
    x.fillText(ZODIAC_NAMES[i], 0, 26);
    x.restore();

    // 内圈宫位罗马数字
    x.save();
    x.translate(cx + Math.cos(midRad) * S * 0.345, cy + Math.sin(midRad) * S * 0.345);
    x.rotate(midRad + Math.PI / 2);
    x.font = '600 24px Georgia, serif';
    x.fillStyle = 'rgba(182, 198, 236, 0.62)';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(ROMAN_HOUSES[i], 0, 0);
    x.restore();
  }

  // 内圈装饰星盘几何（十二芒星暗纹）
  x.save();
  x.strokeStyle = 'rgba(217, 179, 106, 0.15)';
  x.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    const a1 = (i * 30) * Math.PI / 180;
    const a2 = ((i + 5) * 30) * Math.PI / 180;
    x.beginPath();
    x.moveTo(cx + Math.cos(a1) * S * 0.31, cy + Math.sin(a1) * S * 0.31);
    x.lineTo(cx + Math.cos(a2) * S * 0.31, cy + Math.sin(a2) * S * 0.31);
    x.stroke();
  }
  x.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function buildAstro(THREE, container, data = {}) {
  const renderer = makeRenderer(THREE, container);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050816, 0.022);
  applyEnvironment(THREE, ADDONS, renderer, scene);

  const camera = makeCamera(THREE, container, 40);

  // 3D 宇宙天穹 + 星场 + 浮尘 + 流星
  const skyDome = createSkyDome(THREE, 'astro');
  scene.add(skyDome);
  const stars = starField(THREE, 480, 16);
  scene.add(stars);
  const dust = ambientGoldDust(THREE, 120, 4.4, 0.3);
  scene.add(dust);
  const meteors = shootingStars(THREE, scene, 2);

  // 剧场光影
  scene.add(new THREE.AmbientLight(0x6b7db8, 0.55));
  const keyLight = new THREE.DirectionalLight(0xffe7b8, 2.2);
  keyLight.position.set(5, 8, 6);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x7aa4ff, 1.3);
  rimLight.position.set(-6, 3, -5);
  scene.add(rimLight);
  const coreLight = new THREE.PointLight(0xffc96b, 2.6, 8);
  coreLight.position.set(0, 0.45, 0);
  scene.add(coreLight);

  const root = new THREE.Group();
  scene.add(root);

  const goldMetal = new THREE.MeshStandardMaterial({
    color: 0xd9b36a, metalness: 0.88, roughness: 0.24, emissive: 0x3b2808, emissiveIntensity: 0.22
  });
  const darkBrass = new THREE.MeshStandardMaterial({
    color: 0x8f7242, metalness: 0.82, roughness: 0.34
  });

  // 解析日月升索引
  const signIdxOf = s => {
    if (!s) return -1;
    const nm = (s.name || '').replace('座', '');
    return ZODIAC_NAMES.findIndex(z => nm.startsWith(z));
  };
  const sunIdx = signIdxOf(data.sun);
  const moonIdx = signIdxOf(data.moon);
  const ascIdx = signIdxOf(data.asc);

  // 1) 主星盘基底（曜石金盘 + 金属雕边基座）
  const dialR = 2.55;
  const dialTex = makeAstrolabeDialTexture(sunIdx, moonIdx, ascIdx);
  const dialMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(dialR, dialR + 0.08, 0.1, 96),
    [
      darkBrass,
      new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.45, metalness: 0.28 }),
      new THREE.MeshStandardMaterial({ color: 0x090d1c, roughness: 0.7, metalness: 0.3 })
    ]
  );
  dialMesh.position.y = -0.05;
  root.add(dialMesh);

  // 盘缘双层精工金环
  const rimOuter = new THREE.Mesh(new THREE.TorusGeometry(dialR + 0.03, 0.042, 20, 120), goldMetal);
  rimOuter.rotation.x = Math.PI / 2;
  rimOuter.position.y = 0.01;
  root.add(rimOuter);

  const rimInner = new THREE.Mesh(new THREE.TorusGeometry(dialR * 0.755, 0.016, 12, 96), goldMetal);
  rimInner.rotation.x = Math.PI / 2;
  rimInner.position.y = 0.015;
  root.add(rimInner);

  // 12 宫方位金钉
  for (let i = 0; i < 12; i++) {
    const a = (i * 30 - 90) * Math.PI / 180;
    const pin = new THREE.Mesh(
      new THREE.OctahedronGeometry(i % 3 === 0 ? 0.068 : 0.04, 0),
      goldMetal
    );
    pin.position.set(Math.cos(a) * (dialR + 0.05), 0.04, Math.sin(a) * (dialR + 0.05));
    root.add(pin);
  }

  // 2) 立体浑天仪外框（三层斜交旋转黄铜天球环）
  const armillaryGroup = new THREE.Group();
  root.add(armillaryGroup);

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.92, 0.024, 16, 120), goldMetal);
  ringA.rotation.set(Math.PI * 0.38, 0.25, 0);
  armillaryGroup.add(ringA);

  const ringB = new THREE.Mesh(new THREE.TorusGeometry(3.12, 0.018, 16, 120), darkBrass);
  ringB.rotation.set(-Math.PI * 0.34, -0.45, 0.3);
  armillaryGroup.add(ringB);

  const ringC = new THREE.Mesh(
    new THREE.TorusGeometry(2.78, 0.012, 12, 120),
    new THREE.MeshBasicMaterial({ color: 0xf4d48e, transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending })
  );
  ringC.rotation.set(Math.PI / 2 + 0.41, 0, 0); // 23.4° 黄赤交角
  armillaryGroup.add(ringC);

  // 3) 中心曜金星核（多层旋转微型浑天环 + 晶体太阳核）
  const heartGroup = new THREE.Group();
  heartGroup.position.y = 0.38;
  root.add(heartGroup);

  const coreCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 1),
    new THREE.MeshStandardMaterial({
      color: 0xffd584, emissive: 0xffa638, emissiveIntensity: 1.25, metalness: 0.4, roughness: 0.15
    })
  );
  heartGroup.add(coreCrystal);
  const coreHalo = makeSprite(softGlowTexture('#ffca6a'), 1.35, 0.65, { blending: THREE.AdditiveBlending });
  heartGroup.add(coreHalo);

  const heartRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.011, 12, 64), goldMetal);
  const heartRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.009, 12, 64), goldMetal);
  heartRing2.rotation.x = Math.PI / 3;
  heartGroup.add(heartRing1, heartRing2);

  // 4) 本命行星群（分层轨道 + 垂线定位 + 大气光晕 + 铭牌）
  const degToRad = deg => ((deg || 0) - 90) * Math.PI / 180;
  const rawPlanets = Array.isArray(data.planets) && data.planets.length
    ? data.planets
    : [
        { key: 'sun', absDegree: 45 }, { key: 'moon', absDegree: 158 }, { key: 'mercury', absDegree: 62 },
        { key: 'venus', absDegree: 28 }, { key: 'mars', absDegree: 215 }, { key: 'jupiter', absDegree: 292 },
        { key: 'saturn', absDegree: 335 }, { key: 'uranus', absDegree: 110 }, { key: 'neptune', absDegree: 255 }
      ];

  const planetPosMap = {};
  const planetMeshes = [];
  const saturnRingTex = makeSaturnRingTexture();
  const beaconPillars = [];

  rawPlanets.forEach((p, idx) => {
    const key = (p.key || '').toLowerCase();
    const spec = PLANET_PALETTES[key] || { base: '#d9c498', band: '#8d7850', emissive: '#b59a62', r: 0.105, label: p.name || key };
    const rad = degToRad(p.absDegree);
    // 错落轨道半径避免重叠，保持视觉呼吸感
    const tierR = key === 'sun' ? 1.56 : key === 'moon' ? 1.32 : 1.24 + (idx % 4) * 0.24;
    const py = key === 'sun' ? 0.56 : key === 'moon' ? 0.48 : 0.26 + (idx % 3) * 0.12;
    const px = Math.cos(rad) * tierR;
    const pz = Math.sin(rad) * tierR;

    const pos = new THREE.Vector3(px, py, pz);
    planetPosMap[key] = pos;

    // 细黄铜定位垂线（从行星落到星盘准确度数）
    const stemGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(px, 0.02, pz),
      new THREE.Vector3(px, py - spec.r, pz)
    ]);
    root.add(new THREE.Line(stemGeo, new THREE.LineBasicMaterial({ color: 0xd9b36a, transparent: true, opacity: 0.36 })));

    // 盘面落点小光圈
    const footRing = new THREE.Mesh(
      new THREE.RingGeometry(0.035, 0.058, 24),
      new THREE.MeshBasicMaterial({ color: spec.emissive, side: THREE.DoubleSide, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })
    );
    footRing.rotation.x = -Math.PI / 2;
    footRing.position.set(px, 0.018, pz);
    root.add(footRing);

    // 行星本体
    const pGroup = new THREE.Group();
    pGroup.position.copy(pos);
    const pMesh = new THREE.Mesh(
      new THREE.SphereGeometry(spec.r, 28, 20),
      new THREE.MeshStandardMaterial({
        map: makePlanetTexture(spec),
        emissive: new THREE.Color(spec.emissive),
        emissiveIntensity: key === 'sun' ? 0.75 : 0.26,
        roughness: 0.42,
        metalness: 0.15
      })
    );
    pGroup.add(pMesh);

    // 土星双环
    if (spec.ringed) {
      const rGeo = new THREE.RingGeometry(spec.r * 1.45, spec.r * 2.55, 48);
      const rMesh = new THREE.Mesh(rGeo, new THREE.MeshBasicMaterial({
        map: saturnRingTex, side: THREE.DoubleSide, transparent: true, opacity: 0.88, depthWrite: false
      }));
      rMesh.rotation.set(Math.PI * 0.42, 0.25, 0);
      pGroup.add(rMesh);
    }

    // 行星大气柔光
    const aura = makeSprite(softGlowTexture(spec.emissive), spec.r * (key === 'sun' ? 5.2 : 3.4), key === 'sun' ? 0.65 : 0.42, { blending: THREE.AdditiveBlending });
    pGroup.add(aura);

    // 日/月/升特别光柱与悬浮铭牌
    if (key === 'sun' || key === 'moon' || key === 'asc' || idx < 5) {
      const lbl = makeLabelSprite(spec.label, key === 'sun' ? '#ffd884' : key === 'moon' ? '#b8d8ff' : '#e8cf9a');
      lbl.position.y = spec.r + 0.18;
      pGroup.add(lbl);
    }

    if (key === 'sun' || key === 'moon') {
      const pillarCol = key === 'sun' ? 0xffc864 : 0x8ec0ff;
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.06, 1.35, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: pillarCol, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      pillar.position.set(px, 0.68, pz);
      root.add(pillar);
      beaconPillars.push(pillar);
    }

    root.add(pGroup);
    planetMeshes.push({ group: pGroup, mesh: pMesh, baseY: py, phase: idx * 0.9 });
  });

  // 5) 3D 立体相位光弧（凌空抛物线光束 + 流光脉冲珠）
  const aspectPulses = [];
  const rawAspects = Array.isArray(data.aspects) ? data.aspects.slice(0, 12) : [];
  const pulseTex = glowSpriteTexture('#fff4d0');

  rawAspects.forEach((asp, idx) => {
    const k1 = (asp.p1 && asp.p1.key || '').toLowerCase();
    const k2 = (asp.p2 && asp.p2.key || '').toLowerCase();
    const v1 = planetPosMap[k1], v2 = planetPosMap[k2];
    if (!v1 || !v2) return;
    const mid = new THREE.Vector3().addVectors(v1, v2).multiplyScalar(0.5);
    const dist = v1.distanceTo(v2);
    mid.y = Math.max(v1.y, v2.y) + 0.42 + dist * 0.22;

    const curve = new THREE.QuadraticBezierCurve3(v1.clone(), mid, v2.clone());
    const col = asp.color ? new THREE.Color(asp.color) : new THREE.Color(idx % 2 === 0 ? 0xf2c972 : 0x7eb8ff);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 28, 0.0085, 6, false),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.56, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    root.add(tube);

    if (idx < 6) {
      const bead = makeSprite(pulseTex, 0.16, 0.85, { blending: THREE.AdditiveBlending });
      root.add(bead);
      aspectPulses.push({ curve, bead, speed: 0.18 + (idx % 3) * 0.06, offset: idx * 0.19 });
    }
  });

  const composer = makeComposer(THREE, ADDONS, renderer, scene, camera, container.clientWidth, container.clientHeight, 0.52, 0.65, 0.65);

  const anim = (t, dt) => {
    const d = Math.min(0.05, dt || 0.016);
    skyDome.rotation.y += d * 0.008;
    stars.userData.update(t);
    dust.userData.update(t, d);
    meteors(t);

    // 浑天环缓缓错落旋转
    ringA.rotation.z += d * 0.045;
    ringB.rotation.y -= d * 0.032;
    ringC.rotation.z += d * 0.025;

    // 中心星核呼吸自转
    coreCrystal.rotation.y += d * 0.55;
    coreCrystal.rotation.x += d * 0.25;
    heartRing1.rotation.z += d * 0.62;
    heartRing1.rotation.x = Math.sin(t * 0.0007) * 0.5;
    heartRing2.rotation.y -= d * 0.48;
    coreHalo.scale.setScalar(1.3 + Math.sin(t * 0.0018) * 0.14);

    // 行星轻柔悬浮自转
    for (const pm of planetMeshes) {
      pm.mesh.rotation.y += d * 0.35;
      pm.group.position.y = pm.baseY + Math.sin(t * 0.0014 + pm.phase) * 0.035;
    }

    // 日月光柱轻柔呼吸
    for (let i = 0; i < beaconPillars.length; i++) {
      beaconPillars[i].material.opacity = 0.14 + Math.sin(t * 0.0018 + i) * 0.06;
    }

    // 相位光弧流光珠巡航
    for (const ap of aspectPulses) {
      const u = (t * 0.00028 * ap.speed + ap.offset) % 1;
      ap.curve.getPoint(u, ap.bead.position);
    }
  };

  return { renderer, scene, camera, anim, composer };
}

/* ============================================================
   场景 2：星座全览 · 沉浸式黄道星穹天球 (Celestial Zodiac Vault)
   ============================================================ */
function makeConstellationPanelTexture(signId, signName, isUserSign) {
  const w = 320, h = 240;
  const c = makeCanvas(w, h), x = c.getContext('2d');

  // 半透明深蓝星幕卡片底
  const bg = x.createLinearGradient(0, 0, 0, h);
  if (isUserSign) {
    bg.addColorStop(0, 'rgba(217, 179, 106, 0.24)');
    bg.addColorStop(0.5, 'rgba(32, 42, 78, 0.58)');
    bg.addColorStop(1, 'rgba(217, 179, 106, 0.22)');
  } else {
    bg.addColorStop(0, 'rgba(18, 28, 56, 0.14)');
    bg.addColorStop(0.5, 'rgba(14, 22, 46, 0.42)');
    bg.addColorStop(1, 'rgba(18, 28, 56, 0.14)');
  }
  x.fillStyle = bg;
  x.fillRect(4, 4, w - 8, h - 8);

  // 精细上下金边
  x.strokeStyle = isUserSign ? 'rgba(255, 220, 140, 0.92)' : 'rgba(217, 179, 106, 0.34)';
  x.lineWidth = isUserSign ? 3.5 : 1.5;
  x.strokeRect(6, 6, w - 12, h - 12);

  // 调用真实星座连线星图绘制
  try {
    const artC = makeCanvas(240, 165);
    drawZodiacArt(artC, signId, { night: true });
    x.drawImage(artC, 40, 14, 240, 165);
  } catch (e) {}

  // 星座名称落款
  x.font = isUserSign ? '700 24px "PingFang SC", "Noto Sans SC", sans-serif' : '500 20px "PingFang SC", "Noto Sans SC", sans-serif';
  x.fillStyle = isUserSign ? '#ffe49e' : 'rgba(222, 206, 172, 0.85)';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(signName + '座' + (isUserSign ? ' · 本命' : ''), w / 2, h - 26);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildHoro(THREE, container, data = {}) {
  const renderer = makeRenderer(THREE, container);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050818, 0.018);
  applyEnvironment(THREE, ADDONS, renderer, scene);

  const camera = makeCamera(THREE, container, 44);

  const skyDome = createSkyDome(THREE, 'horo');
  scene.add(skyDome);
  const stars = starField(THREE, 520, 17);
  scene.add(stars);
  const dust = ambientGoldDust(THREE, 110, 4.8, 0);
  scene.add(dust);
  const meteors = shootingStars(THREE, scene, 2);

  scene.add(new THREE.AmbientLight(0x6e7fb8, 0.6));
  const sunLight = new THREE.PointLight(0xffcf78, 3.8, 12);
  scene.add(sunLight);

  const vault = new THREE.Group();
  vault.rotation.z = 0.16; // 柔和黄道倾角
  scene.add(vault);

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9b36a, metalness: 0.86, roughness: 0.25, emissive: 0x342206, emissiveIntensity: 0.2
  });

  // 1) 黄道天球框架（赤道环 + 黄道环 + 子午线 + 北天极星）
  const vaultR = 3.35;
  const eclipticTop = new THREE.Mesh(new THREE.TorusGeometry(vaultR, 0.02, 16, 120), goldMat);
  eclipticTop.rotation.x = Math.PI / 2;
  eclipticTop.position.y = 0.62;
  vault.add(eclipticTop);

  const eclipticBot = new THREE.Mesh(new THREE.TorusGeometry(vaultR, 0.02, 16, 120), goldMat);
  eclipticBot.rotation.x = Math.PI / 2;
  eclipticBot.position.y = -0.62;
  vault.add(eclipticBot);

  // 23.4° 倾斜天球赤道环
  const equator = new THREE.Mesh(
    new THREE.TorusGeometry(vaultR * 1.06, 0.012, 12, 120),
    new THREE.MeshBasicMaterial({ color: 0x8fb8ff, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending })
  );
  equator.rotation.set(Math.PI / 2 + 0.409, 0.2, 0);
  vault.add(equator);

  // 经线骨架（4条极细金弧）
  for (let i = 0; i < 4; i++) {
    const mRing = new THREE.Mesh(
      new THREE.TorusGeometry(vaultR * 1.02, 0.007, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0xd9b36a, transparent: true, opacity: 0.16 })
    );
    mRing.rotation.y = (i * Math.PI) / 4;
    vault.add(mRing);
  }

  // 北天极星（Polaris）
  const polaris = makeSprite(glowSpriteTexture('#d4e8ff'), 0.65, 0.95, { blending: THREE.AdditiveBlending });
  polaris.position.set(0, vaultR * 1.02, 0);
  vault.add(polaris);

  // 2) 十二星座星图环幕（本命太阳星座金色聚光高亮）
  const userSignClean = (data.sunName || '').replace('座', '');
  const userIdx = Math.max(0, ZODIAC_NAMES.findIndex(n => userSignClean.startsWith(n)));
  const panelsGroup = new THREE.Group();
  vault.add(panelsGroup);

  const arcSpan = (Math.PI * 2) / 12;
  let userPanelAngle = 0;

  for (let i = 0; i < 12; i++) {
    const isUser = i === userIdx;
    const angle = i * arcSpan;
    if (isUser) userPanelAngle = angle;

    const panelGeo = new THREE.CylinderGeometry(vaultR - 0.04, vaultR - 0.04, 1.18, 18, 1, true, -arcSpan * 0.45, arcSpan * 0.9);
    const tex = makeConstellationPanelTexture(ZODIAC_IDS[i], ZODIAC_NAMES[i], isUser);
    const panel = new THREE.Mesh(
      panelGeo,
      new THREE.MeshBasicMaterial({
        map: tex, transparent: true, opacity: isUser ? 0.96 : 0.62,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.NormalBlending
      })
    );
    panel.rotation.y = angle;
    panelsGroup.add(panel);
  }
  // 将本命星座旋转至正对镜头方向（方便用户一眼看到自己的星座）
  panelsGroup.rotation.y = -userPanelAngle;

  // 本命太阳星座金色聚光束（从中心太阳射向本命星座幕墙）
  const spotBeam = new THREE.Mesh(
    new THREE.ConeGeometry(0.85, vaultR - 0.35, 32, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffd278, transparent: true, opacity: 0.11,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    })
  );
  spotBeam.rotation.x = -Math.PI / 2;
  spotBeam.position.set(0, 0, (vaultR - 0.35) * 0.5);
  vault.add(spotBeam);

  // 3) 中心曜金太阳 + 双层日冕
  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 36, 28),
    new THREE.MeshStandardMaterial({
      map: makePlanetTexture(PLANET_PALETTES.sun),
      emissive: 0xff9b2f, emissiveIntensity: 1.35, roughness: 0.35
    })
  );
  vault.add(sunMesh);
  const coronaA = makeSprite(softGlowTexture('#ffbe55'), 2.1, 0.78, { blending: THREE.AdditiveBlending });
  const coronaB = makeSprite(glowSpriteTexture('#fff2cc'), 1.5, 0.65, { blending: THREE.AdditiveBlending });
  vault.add(coronaA, coronaB);

  // 4) 太阳系星体仪（7颗主要行星 + 柔和彗尾光弧）
  const orrerySpecs = [
    { key: 'mercury', r: 0.78, sp: 0.62, inc: 0.08, ph: 0.4 },
    { key: 'venus',   r: 1.06, sp: 0.44, inc: -0.05, ph: 1.8 },
    { key: 'moon',    r: 1.38, sp: 0.33, inc: 0.04, ph: 3.1 },
    { key: 'mars',    r: 1.68, sp: 0.26, inc: -0.07, ph: 4.5 },
    { key: 'jupiter', r: 2.06, sp: 0.18, inc: 0.05, ph: 0.9 },
    { key: 'saturn',  r: 2.46, sp: 0.13, inc: -0.06, ph: 2.6 },
    { key: 'neptune', r: 2.82, sp: 0.09, inc: 0.04, ph: 5.2 }
  ];
  const saturnRingTex = makeSaturnRingTexture();
  const orbiters = [];

  orrerySpecs.forEach(cfg => {
    const spec = PLANET_PALETTES[cfg.key];
    const pivot = new THREE.Group();
    pivot.rotation.x = cfg.inc;
    vault.add(pivot);

    // 轨道金丝线
    const track = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.r, 0.0045, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0xd9b36a, transparent: true, opacity: 0.22 })
    );
    track.rotation.x = Math.PI / 2;
    pivot.add(track);

    // 行星 + 彗尾光弧
    const pHolder = new THREE.Group();
    const pMesh = new THREE.Mesh(
      new THREE.SphereGeometry(spec.r * 0.85, 24, 18),
      new THREE.MeshStandardMaterial({
        map: makePlanetTexture(spec),
        emissive: new THREE.Color(spec.emissive),
        emissiveIntensity: 0.3, roughness: 0.42
      })
    );
    pHolder.add(pMesh);
    pHolder.add(makeSprite(softGlowTexture(spec.emissive), spec.r * 2.6, 0.38, { blending: THREE.AdditiveBlending }));

    if (spec.ringed) {
      const sr = new THREE.Mesh(
        new THREE.RingGeometry(spec.r * 1.2, spec.r * 2.15, 40),
        new THREE.MeshBasicMaterial({ map: saturnRingTex, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
      );
      sr.rotation.set(Math.PI * 0.4, 0.2, 0);
      pHolder.add(sr);
    }

    // 彗尾弧线（跟随行星后端 40°）
    const tailPts = [];
    for (let k = 0; k <= 16; k++) {
      const a = -(k / 16) * 0.65;
      tailPts.push(new THREE.Vector3(Math.cos(a) * cfg.r, 0, Math.sin(a) * cfg.r));
    }
    const tailGeo = new THREE.BufferGeometry().setFromPoints(tailPts);
    const tailLine = new THREE.Line(
      tailGeo,
      new THREE.LineBasicMaterial({ color: spec.emissive, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending })
    );
    const runner = new THREE.Group();
    pHolder.position.set(cfg.r, 0, 0);
    runner.add(pHolder, tailLine);
    runner.rotation.y = cfg.ph;
    pivot.add(runner);

    orbiters.push({ runner, mesh: pMesh, sp: cfg.sp });
  });

  const composer = makeComposer(THREE, ADDONS, renderer, scene, camera, container.clientWidth, container.clientHeight, 0.56, 0.68, 0.62);

  const anim = (t, dt) => {
    const d = Math.min(0.05, dt || 0.016);
    skyDome.rotation.y += d * 0.007;
    stars.userData.update(t);
    dust.userData.update(t, d);
    meteors(t);

    sunMesh.rotation.y += d * 0.25;
    coronaA.scale.setScalar(2.05 + Math.sin(t * 0.0016) * 0.16);
    coronaB.material.opacity = 0.55 + Math.cos(t * 0.0022) * 0.15;
    spotBeam.material.opacity = 0.09 + Math.sin(t * 0.0015) * 0.04;
    panelsGroup.rotation.y += d * 0.018;
    equator.rotation.z += d * 0.02;

    for (const ob of orbiters) {
      ob.runner.rotation.y += d * ob.sp;
      ob.mesh.rotation.y += d * 0.5;
    }
  };

  return { renderer, scene, camera, anim, composer };
}

/* ============================================================
   场景 3：生命灵术 · 毕达哥拉斯神圣几何圣殿 (Pythagorean Sanctuary)
   ============================================================ */
function makeGridNodeTexture(digit, count) {
  const c = makeCanvas(128, 128), x = c.getContext('2d');
  const active = count > 0;
  x.beginPath();
  x.arc(64, 64, 54, 0, Math.PI * 2);
  x.fillStyle = active ? 'rgba(32, 22, 56, 0.88)' : 'rgba(10, 14, 30, 0.72)';
  x.fill();
  x.strokeStyle = active ? '#f0c874' : 'rgba(128, 146, 198, 0.35)';
  x.lineWidth = active ? 5 : 2;
  x.stroke();

  x.font = '700 54px Georgia, serif';
  x.fillStyle = active ? '#ffe5a3' : 'rgba(130, 146, 186, 0.42)';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(String(digit), 64, 66);

  if (count > 1) {
    x.font = '600 18px sans-serif';
    x.fillStyle = '#c4a1ff';
    x.fillText('×' + count, 96, 30);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildNum(THREE, container, data = {}) {
  const renderer = makeRenderer(THREE, container);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x060414, 0.02);
  applyEnvironment(THREE, ADDONS, renderer, scene);

  const camera = makeCamera(THREE, container, 42);

  const skyDome = createSkyDome(THREE, 'num');
  scene.add(skyDome);
  const stars = starField(THREE, 440, 15);
  scene.add(stars);
  const dust = ambientGoldDust(THREE, 130, 4.2, 1.0);
  scene.add(dust);
  const meteors = shootingStars(THREE, scene, 1);

  scene.add(new THREE.AmbientLight(0x7c6cb8, 0.65));
  const topLight = new THREE.PointLight(0xffd27a, 3.2, 10);
  topLight.position.set(0, 3.4, 2.5);
  scene.add(topLight);
  const violetLight = new THREE.PointLight(0x9b6dff, 2.4, 9);
  violetLight.position.set(-2.5, 0.5, -2.0);
  scene.add(violetLight);

  const g = new THREE.Group();
  scene.add(g);

  const CY = 1.45; // 主命数悬浮高度
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe0b96e, metalness: 0.88, roughness: 0.22, emissive: 0x3b2608, emissiveIntensity: 0.25
  });

  // 1) 底部悬浮「毕达哥拉斯 3×3 九宫能量阵」祭坛
  const altarY = -0.35;
  const altarGroup = new THREE.Group();
  altarGroup.position.y = altarY;
  g.add(altarGroup);

  const altarBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.15, 2.28, 0.08, 64),
    new THREE.MeshStandardMaterial({ color: 0x0d0b1e, metalness: 0.55, roughness: 0.38 })
  );
  altarBase.position.y = -0.05;
  altarGroup.add(altarBase);

  const altarRim = new THREE.Mesh(new THREE.TorusGeometry(2.18, 0.024, 16, 96), goldMat);
  altarRim.rotation.x = Math.PI / 2;
  altarGroup.add(altarRim);

  const altarOuterGlow = new THREE.Mesh(
    new THREE.TorusGeometry(2.42, 0.01, 10, 96),
    new THREE.MeshBasicMaterial({ color: 0x9c72ff, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending })
  );
  altarOuterGlow.rotation.x = Math.PI / 2;
  altarGroup.add(altarOuterGlow);

  // 九宫节点排布（1-4-7 左列 / 2-5-8 中列 / 3-6-9 右列，标准毕达哥拉斯矩阵）
  const gridCounts = data.gridCounts || { 1: 1, 2: 0, 3: 0, 4: 0, 5: 2, 6: 1, 7: 0, 8: 0, 9: 2 };
  const nodePos = {};
  const nodeColumns = [
    [1, 4, 7],
    [2, 5, 8],
    [3, 6, 9]
  ];
  const cellStep = 0.88;
  const activeNodeRings = [];

  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 3; row++) {
      const digit = nodeColumns[col][row];
      const count = Number(gridCounts[digit] || 0);
      const nx = (col - 1) * cellStep;
      const nz = (1 - row) * cellStep;
      nodePos[digit] = new THREE.Vector3(nx, 0.06, nz);

      // 节点底座铭牌
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(0.28, 32),
        new THREE.MeshBasicMaterial({ map: makeGridNodeTexture(digit, count), transparent: true })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(nx, 0.012, nz);
      altarGroup.add(disc);

      if (count > 0) {
        // 能量光柱（出现次数越多光柱越高、光环越丰富）
        const h = 0.26 + Math.min(count, 4) * 0.16;
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.045, 0.095, h, 16, 1, true),
          new THREE.MeshBasicMaterial({
            color: count >= 2 ? 0xffd27a : 0xb388ff,
            transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
          })
        );
        pillar.position.set(nx, h / 2 + 0.02, nz);
        altarGroup.add(pillar);

        const haloRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.29, 0.009, 10, 40),
          new THREE.MeshBasicMaterial({ color: 0xf4cf7e, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })
        );
        haloRing.rotation.x = Math.PI / 2;
        haloRing.position.set(nx, 0.03, nz);
        altarGroup.add(haloRing);
        activeNodeRings.push(haloRing);
      }
    }
  }

  // 天赋连线能量光束（将用户实际拥有的连线在 3×3 九宫阵上点亮！）
  const activeLines = Array.isArray(data.activeLines) ? data.activeLines : [];
  activeLines.forEach(line => {
    const nums = line.nums || [];
    if (nums.length === 3 && nodePos[nums[0]] && nodePos[nums[2]]) {
      const pA = nodePos[nums[0]].clone();
      const pB = nodePos[nums[2]].clone();
      const curve = new THREE.LineCurve3(pA, pB);
      const beam = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 8, 0.018, 8, false),
        new THREE.MeshBasicMaterial({ color: 0xffe094, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending })
      );
      altarGroup.add(beam);
    }
  });

  // 2) 背景神圣几何光轮（梅塔特隆六芒星 + 旋转黄金轨道）
  const sacredGroup = new THREE.Group();
  sacredGroup.position.set(0, CY, -0.55);
  g.add(sacredGroup);

  const sacredRing1 = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.016, 14, 96), goldMat);
  const sacredRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(1.72, 0.009, 10, 96),
    new THREE.MeshBasicMaterial({ color: 0xb084ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending })
  );
  // 双重正三角形构成神圣六芒星（梅尔卡巴平面投影）
  const triA = new THREE.Mesh(new THREE.RingGeometry(1.66, 1.70, 3), new THREE.MeshBasicMaterial({ color: 0xe6c378, side: THREE.DoubleSide, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending }));
  const triB = new THREE.Mesh(new THREE.RingGeometry(1.66, 1.70, 3), new THREE.MeshBasicMaterial({ color: 0x9b74ff, side: THREE.DoubleSide, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending }));
  triB.rotation.z = Math.PI;
  sacredGroup.add(sacredRing1, sacredRing2, triA, triB);

  // 紫金柔光背衬
  const backdrop = makeSprite(softGlowTexture('#8a5cf6'), 4.2, 0.24, { blending: THREE.AdditiveBlending });
  backdrop.position.set(0, CY, -0.7);
  g.add(backdrop);

  // 3) 环绕晶体灵数棱镜（取代旧版呆板方块：半透明八面体水晶 + 金环）
  const crystals = [];
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xcab0ff, emissive: 0x3b226e, emissiveIntensity: 0.45,
    metalness: 0.2, roughness: 0.12, transmission: 0.55, transparent: true, opacity: 0.82
  });
  for (let i = 0; i < 9; i++) {
    const cg = new THREE.Group();
    const oct = new THREE.Mesh(new THREE.OctahedronGeometry(0.135, 0), crystalMat);
    const cgRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.21, 0.007, 8, 32),
      goldMat
    );
    cgRing.rotation.x = Math.PI / 2.6;
    cg.add(oct, cgRing);
    g.add(cg);
    crystals.push({
      grp: cg, oct,
      a: (i / 9) * Math.PI * 2,
      r: 2.25 + (i % 3) * 0.35,
      y: CY - 0.55 + (i % 3) * 0.58,
      sp: 0.16 + (i % 4) * 0.04,
      ph: i * 0.72
    });
  }

  // 4) 高密度双层星尘「主命数」粒子云（漩涡汇聚动画 + 呼吸微颤）
  const starMap = glowSpriteTexture('#ffffff');
  let numCloud = null, numHalo = null, numTargets = null;

  function buildNumParticles(n) {
    const str = String(n || 1);
    const cw = str.length > 1 ? 360 : 240, ch = 280;
    const c = makeCanvas(cw, ch), x = c.getContext('2d');
    x.fillStyle = '#ffffff';
    x.font = '900 218px Georgia, serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(str, cw / 2, ch / 2 + 8);
    const img = x.getImageData(0, 0, cw, ch).data;
    let pts = [];
    for (let py = 0; py < ch; py += 2) {
      for (let px = 0; px < cw; px += 2) {
        if (img[(py * cw + px) * 4 + 3] > 128) pts.push([px, py]);
      }
    }
    if (pts.length > 5200) {
      const nth = Math.ceil(pts.length / 5200);
      pts = pts.filter((_, i) => i % nth === 0);
    }
    const W = str.length > 1 ? 3.8 : 2.55;
    const H = 2.65;
    const count = pts.length;
    const targets = new Float32Array(count * 3);
    const starts  = new Float32Array(count * 3);
    const colA = new Float32Array(count * 3);
    const colB = new Float32Array(count * 3);
    const cTop = new THREE.Color(0xffe7a8);
    const cBot = new THREE.Color(0x9b6dff);
    const tmp = new THREE.Color();

    for (let k = 0; k < count; k++) {
      targets[k * 3]     = (pts[k][0] / cw - 0.5) * W;
      targets[k * 3 + 1] = CY + (0.5 - pts[k][1] / ch) * H;
      targets[k * 3 + 2] = (Math.random() - 0.5) * 0.22;

      const r = 3.8 + Math.random() * 2.6;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      starts[k * 3]     = r * Math.sin(ph) * Math.cos(th);
      starts[k * 3 + 1] = CY + r * Math.cos(ph);
      starts[k * 3 + 2] = r * Math.sin(ph) * Math.sin(th);

      tmp.copy(cTop).lerp(cBot, Math.min(1, Math.max(0, (pts[k][1] / ch) * 1.08)));
      colA[k * 3] = tmp.r; colA[k * 3 + 1] = tmp.g; colA[k * 3 + 2] = tmp.b;
      tmp.multiplyScalar(0.58);
      colB[k * 3] = tmp.r; colB[k * 3 + 1] = tmp.g; colB[k * 3 + 2] = tmp.b;
    }

    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(starts, 3));
    pg.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3));
    numCloud = new THREE.Points(pg, new THREE.PointsMaterial({
      size: 0.062, map: starMap, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, vertexColors: true
    }));
    g.add(numCloud);

    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.Float32BufferAttribute(starts.slice(), 3));
    hg.setAttribute('color', new THREE.Float32BufferAttribute(colB, 3));
    numHalo = new THREE.Points(hg, new THREE.PointsMaterial({
      size: 0.145, map: softGlowTexture('#ffffff'), transparent: true, opacity: 0.42,
      depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true
    }));
    g.add(numHalo);
    numTargets = targets;
  }
  buildNumParticles(data.lifePath || 1);

  const composer = makeComposer(THREE, ADDONS, renderer, scene, camera, container.clientWidth, container.clientHeight, 0.58, 0.72, 0.62);

  const anim = (t, dt) => {
    const d = Math.min(0.05, dt || 0.016);
    skyDome.rotation.y += d * 0.008;
    stars.userData.update(t);
    dust.userData.update(t, d);
    meteors(t);

    // 主命数星尘收敛 + 微颤呼吸
    if (numCloud && numHalo && numTargets) {
      const np = numCloud.geometry.attributes.position.array;
      const hp = numHalo.geometry.attributes.position.array;
      const lerpK = Math.min(1, d * 5.0);
      for (let i = 0; i < np.length; i += 3) {
        const idx = i / 3;
        const wx = Math.sin(t * 0.0012 + idx * 0.37) * 0.012;
        const wy = Math.cos(t * 0.001 + idx * 0.53) * 0.012;
        np[i]     += (numTargets[i] + wx - np[i]) * lerpK;
        np[i + 1] += (numTargets[i + 1] + wy - np[i + 1]) * lerpK;
        np[i + 2] += (numTargets[i + 2] - np[i + 2]) * lerpK;
        hp[i] = np[i]; hp[i + 1] = np[i + 1]; hp[i + 2] = np[i + 2];
      }
      numCloud.geometry.attributes.position.needsUpdate = true;
      numHalo.geometry.attributes.position.needsUpdate = true;
      const sway = Math.sin(t * 0.00042) * 0.16;
      numCloud.rotation.y = sway;
      numHalo.rotation.y = sway;
    }

    // 神圣几何旋转呼吸
    sacredGroup.rotation.z = Math.sin(t * 0.00028) * 0.25;
    triA.rotation.z += d * 0.14;
    triB.rotation.z -= d * 0.14;
    altarOuterGlow.rotation.z += d * 0.12;
    backdrop.material.opacity = 0.2 + Math.sin(t * 0.0014) * 0.06;

    for (let i = 0; i < activeNodeRings.length; i++) {
      const s = 1 + Math.sin(t * 0.002 + i * 0.8) * 0.08;
      activeNodeRings[i].scale.set(s, s, 1);
    }

    for (const cr of crystals) {
      cr.a += d * cr.sp;
      cr.grp.position.set(
        Math.cos(cr.a) * cr.r,
        cr.y + Math.sin(t * 0.001 + cr.ph) * 0.14,
        Math.sin(cr.a) * cr.r
      );
      cr.oct.rotation.y += d * 0.85;
      cr.oct.rotation.x += d * 0.42;
    }
  };

  return { renderer, scene, camera, anim, composer };
}

const BUILDERS = { astro: buildAstro, horo: buildHoro, num: buildNum };

/* ---------- 轨道控制：平滑拖拽 + 惯性 + 怠速漫游 + 滚轮/双指缩放 ---------- */
const ORBIT_DEFAULTS = {
  astro: { theta: 0.18, phi: 0.72, radius: 6.4, target: { x: 0, y: 0.18, z: 0 }, minPhi: 0.22, maxPhi: 1.25, minR: 4.0, maxR: 9.6, autoSpeed: 0.000075 },
  horo:  { theta: 0.0,  phi: 1.08, radius: 6.3, target: { x: 0, y: 0.0,  z: 0 }, minPhi: 0.42, maxPhi: 1.42, minR: 4.0, maxR: 9.8, autoSpeed: 0.000065 },
  num:   { theta: 0.0,  phi: 1.06, radius: 6.2, target: { x: 0, y: 0.82, z: 0 }, minPhi: 0.45, maxPhi: 1.40, minR: 4.0, maxR: 9.6, autoSpeed: 0.00006  }
};

function attachOrbit(s, container) {
  const o = s.orbit = Object.assign(
    { theta: 0, phi: 1.0, radius: 6.2, target: { x: 0, y: 0, z: 0 }, minPhi: 0.25, maxPhi: 1.4, minR: 3.8, maxR: 9.8, vTheta: 0, vPhi: 0, autoSpeed: 0.00007, dragging: false, resetAnim: null },
    s.orbitInit || {}
  );
  o.target = new THREE.Vector3(o.target.x || 0, o.target.y || 0, o.target.z || 0);
  let px = 0, py = 0;

  const isMyScene = () => STATE.activeKey === Object.keys(built).find(k => built[k] === s);

  const onDown = e => {
    if (!isMyScene()) return;
    o.dragging = true;
    o.resetAnim = null;
    px = e.clientX; py = e.clientY;
    o.vTheta = 0; o.vPhi = 0;
    container.classList.add('grabbing', 'w3d-interacted');
    try { container.setPointerCapture(e.pointerId); } catch (err) {}
  };
  const onMove = e => {
    if (!o.dragging) return;
    const dx = e.clientX - px, dy = e.clientY - py;
    px = e.clientX; py = e.clientY;
    o.theta -= dx * 0.0045;
    o.phi = Math.max(o.minPhi, Math.min(o.maxPhi, o.phi - dy * 0.0032));
    o.vTheta = -dx * 0.0045 * 0.45;
    o.vPhi = -dy * 0.0032 * 0.45;
  };
  const onUp = () => { o.dragging = false; container.classList.remove('grabbing'); };
  const onWheel = e => {
    if (!isMyScene()) return;
    e.preventDefault();
    o.resetAnim = null;
    o.radius = Math.max(o.minR, Math.min(o.maxR, o.radius + e.deltaY * 0.003));
  };

  container.addEventListener('pointerdown', onDown);
  container.addEventListener('pointermove', onMove);
  container.addEventListener('pointerup', onUp);
  container.addEventListener('pointercancel', onUp);
  container.addEventListener('pointerleave', onUp);
  container.addEventListener('wheel', onWheel, { passive: false });

  s._cleanupOrbit = () => {
    container.removeEventListener('pointerdown', onDown);
    container.removeEventListener('pointermove', onMove);
    container.removeEventListener('pointerup', onUp);
    container.removeEventListener('pointercancel', onUp);
    container.removeEventListener('pointerleave', onUp);
    container.removeEventListener('wheel', onWheel);
  };

  s._applyOrbit = () => {
    s.camera.position.setFromSphericalCoords(o.radius, o.phi, o.theta).add(o.target);
    s.camera.lookAt(o.target.x, o.target.y, o.target.z);
  };
  s._applyOrbit();
}

window._w3d = { built, STATE };

/* ---------- 生命周期 ---------- */
function reducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

async function ensure(key) {
  if (built[key] && built[key].container.isConnected) return built[key];
  if (built[key]) dispose(key);
  if (!THREE) {
    THREE = await import('three');
    const A = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/OutputPass.js'),
      import('three/addons/environments/RoomEnvironment.js')
    ]);
    ADDONS = {
      EffectComposer: A[0].EffectComposer,
      RenderPass: A[1].RenderPass,
      UnrealBloomPass: A[2].UnrealBloomPass,
      OutputPass: A[3].OutputPass,
      RoomEnvironment: A[4].RoomEnvironment
    };
  }
  const container = document.getElementById(CONTAINER_IDS[key]);
  if (!container || !container.offsetWidth) return null;
  const data = (window.__w3dData || {})[key] || {};
  const s = BUILDERS[key](THREE, container, data);
  s.container = container;
  s.orbitInit = ORBIT_DEFAULTS[key];
  attachOrbit(s, container);
  container.querySelector('.w3d-loading')?.remove();
  container.classList.add('w3d-ready');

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

  if (o.resetAnim) {
    const k = Math.min(1, (now - o.resetAnim.t0) / 520);
    const e = 1 - Math.pow(1 - k, 3);
    o.theta  = o.resetAnim.theta0  + (o.resetAnim.theta1  - o.resetAnim.theta0)  * e;
    o.phi    = o.resetAnim.phi0    + (o.resetAnim.phi1    - o.resetAnim.phi0)    * e;
    o.radius = o.resetAnim.radius0 + (o.resetAnim.radius1 - o.resetAnim.radius0) * e;
    if (k >= 1) o.resetAnim = null;
  } else if (!o.dragging) {
    if (Math.abs(o.vTheta) > 0.00002 || Math.abs(o.vPhi) > 0.00002) {
      o.theta += o.vTheta * dt;
      o.phi = Math.max(o.minPhi, Math.min(o.maxPhi, o.phi + o.vPhi * dt));
      o.vTheta *= 0.93;
      o.vPhi *= 0.93;
    } else if (o.autoSpeed) {
      o.theta += o.autoSpeed * dt;
    }
  }

  s.camera.position.setFromSphericalCoords(o.radius, o.phi, o.theta).add(o.target);
  s.camera.lookAt(o.target.x, o.target.y, o.target.z);
  s.anim(t, dt / 1000);
  if (s.composer && !s._noBloom) s.composer.render();
  else s.renderer.render(s.scene, s.camera);
  adaptQuality(s, dt);
  s.raf = requestAnimationFrame(tt => tick(key, tt));
}

function adaptQuality(s, dt) {
  if (s._qStage === undefined) { s._qStage = 0; s._ft = 16; s._ftN = 0; }
  s._ft = s._ft * 0.92 + dt * 0.08;
  if (++s._ftN < 75) return;
  s._ftN = 0;
  if (s._qStage === 0 && s._ft > 40 && s.renderer.getPixelRatio() > 1) {
    s._qStage = 1;
    s.renderer.setPixelRatio(1);
    if (s.composer) { s.composer.setPixelRatio(1); s.composer.setSize(s.container.clientWidth, s.container.clientHeight); }
  } else if (s._qStage === 1 && s._ft > 46 && s.composer) {
    s._qStage = 2;
    s._noBloom = true;
  }
}

function start(key) {
  const s = built[key];
  if (!s || s.raf) return;
  if (reducedMotion()) {
    s.anim(1000, 0.016);
    if (s.composer) s.composer.render(); else s.renderer.render(s.scene, s.camera);
    return;
  }
  s.frames = 0;
  s._lastT = performance.now();
  s.anim(800, 0.016);
  if (s.composer) s.composer.render(); else s.renderer.render(s.scene, s.camera);
  s.raf = requestAnimationFrame(tt => tick(key, tt));
  setTimeout(() => {
    if (built[key] && !built[key].raf) return;
    if ((built[key]?.frames || 0) < 2 && STATE.activeKey === key) {
      stop(key);
      const s2 = built[key];
      if (!s2) return;
      s2.raf = 1;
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
  if (s._ro) s._ro.disconnect();
  if (s._cleanupOrbit) s._cleanupOrbit();
  if (s.scene) {
    s.scene.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
      }
    });
  }
  s.renderer.dispose();
  s.container.querySelector('canvas')?.remove();
  delete built[key];
}

function disposeAll() { Object.keys(built).forEach(dispose); }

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
    Object.keys(KEYS).forEach(k => { if (KEYS[k] !== key) stop(KEYS[k]); });
    if (!key) return;
    try {
      const s = await ensure(key);
      if (s) start(key);
    } catch (e) {
      console.warn('[western3d]', e);
      const ld = document.querySelector('#' + CONTAINER_IDS[key] + ' .w3d-loading');
      if (ld) {
        const em = String((e && e.message) || e || '');
        const msg = /webgl|context/i.test(em)
          ? '当前浏览器未启用 WebGL，无法显示 3D<br><small>请在浏览器设置中开启「使用硬件加速」后刷新页面</small>'
          : '3D 渲染初始化失败<br><small>请刷新页面重试，或更新到新版浏览器</small>';
        ld.innerHTML = '<span>' + msg + '</span>';
      }
    }
  }, 120);
}

/* 平滑缓动复位视角 */
function resetSceneView(key) {
  const s = built[key];
  const def = ORBIT_DEFAULTS[key];
  if (!s || !s.orbit || !def) return;
  s.orbit.vTheta = 0;
  s.orbit.vPhi = 0;
  s.orbit.resetAnim = {
    t0: performance.now(),
    theta0: s.orbit.theta,  theta1: def.theta,
    phi0:   s.orbit.phi,    phi1:   def.phi,
    radius0: s.orbit.radius, radius1: def.radius
  };
}
window._w3dReset = resetSceneView;

export function disposeWestern3D() {
  STATE.disposed = true;
  disposeAll();
}

export function initWestern3D() {
  const resync = () => { if (document.body.classList.contains('report-active')) syncWestern3D(); };

  document.addEventListener('click', e => {
    if (e.target.closest?.('.tab-item, .top-sub-pill')) syncWestern3D();
  }, true);

  new MutationObserver(resync).observe(document.body, { attributes: true, attributeFilter: ['class', 'data-system-mode'] });
  new MutationObserver(resync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] });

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
