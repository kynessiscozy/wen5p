/* ============================================================
   parallax-report.js · Nano-Banana-Parallax 2.5D 视差报告页
   ------------------------------------------------------------
   V2 丝滑衔接升级：
     - 每个章节之间插入个性化「叙事过渡桥 (.nbp-bridge)」，承上启下自然呼吸
     - 连续滚动三段式编排（柔和入场 0→0.18 · 清晰驻留 0.18→0.78 · 雾化退场 0.78→1.0）
     - 横向画卷增加首尾缓动死区 (0.08→0.92) + smoothstep 曲线，彻底消除生硬卡顿
     - 惯性阻尼 lerp (0.095) 让多图层景深、文案浮现、内景视差如丝般连贯
   ============================================================ */

import { CURR_YEAR, DZ } from '../engines/shared.js';
import { calcWesternChart, calcNumerology } from '../engines/western.js';

const WX_META = [
  { key: '木', color: '#58b368', label: '木 · 生发' },
  { key: '火', color: '#e06b4f', label: '火 · 炽明' },
  { key: '土', color: '#d49d45', label: '土 · 厚载' },
  { key: '金', color: '#d6c278', label: '金 · 肃敛' },
  { key: '水', color: '#52a7cf', label: '水 · 润下' }
];

const ELEM_META = [
  { key: '火象', color: '#e06b4f' },
  { key: '土象', color: '#d49d45' },
  { key: '风象', color: '#52a7cf' },
  { key: '水象', color: '#7e6bc4' }
];

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getSafeWestern(ctx) {
  try {
    const inp = ctx?.input || {};
    const chart = calcWesternChart({
      year: inp.by || ctx?.by || 1990,
      month: inp.bm || ctx?.bm || 6,
      day: inp.bd || ctx?.bd || 15,
      hour: inp.bh ?? 9,
      minute: inp.bmi ?? 0,
      lat: inp.lat ?? 31.23,
      lon: inp.lon ?? 121.47
    });
    const num = calcNumerology({
      year: inp.by || ctx?.by || 1990,
      month: inp.bm || ctx?.bm || 6,
      day: inp.bd || ctx?.bd || 15
    });
    return { chart, num };
  } catch (e) {
    return { chart: null, num: null };
  }
}

export function renderParallaxReportSection(ctx) {
  if (!ctx || !ctx.b) {
    return '<div class="nbp-root" style="padding:80px 24px;text-align:center;color:#f5f2ea">请先完成命盘推演，即可开启 2.5D 沉浸式视差报告。</div>';
  }

  const { b, wx, pa, P, cDy, cLn, cLm, scores, zw, qm, mh, city, gl, by, bm, bd, age, dySS, lnSS } = ctx;
  const { chart: wChart, num: wNum } = getSafeWestern(ctx);

  // 东方命理衍生数据
  const baziStr = `${b.Y.g}${b.Y.z} · ${b.M.g}${b.M.z} · ${b.D.g}${b.D.z} · ${b.H.g}${b.H.z}`;
  const wxCounts = wx?.c || { 木: 1, 火: 1, 土: 1, 金: 1, 水: 1 };
  const wxTotal = Object.values(wxCounts).reduce((s, v) => s + (Number(v) || 0), 0) || 1;
  const wxVals = Object.values(wxCounts).map(Number);
  const wxAvg = wxTotal / 5;
  const wxDev = wxVals.reduce((s, v) => s + Math.abs(v - wxAvg), 0) / 5;
  const balanceScore = Math.max(55, Math.min(96, Math.round(92 - wxDev * 13)));

  const mingPalace = zw?.ps?.[zw.mingGongZhi] || {};
  const zwMain = (mingPalace.m && mingPalace.m.length ? mingPalace.m.join('、') : '命宫借曜参看');
  const qmTitle = qm?.ju ? `${qm.ju}` : (qm?.yinYang ? `${qm.yinYang}${qm.juNum || ''}局` : '时空奇门参判');
  const qmDesc = qm?.summary || qm?.door || '以当日时空干支起局，辅助把握进退节奏。';
  const mhTitle = mh?.ben?.n ? `${mh.ben.n} → ${mh.bian?.n || '变卦'}` : '梅花易数象义';
  const mhDesc = mh?.summary || (mh?.ben?.wx ? `本卦属${mh.ben.wx}，宜顺势借力、先稳根基。` : '观象取意，重在当下觉察与行动落地。');

  const scCareer = scores?.career ?? 76;
  const scWealth = scores?.wealth ?? 74;
  const scLove = scores?.love ?? 75;
  const scHealth = scores?.health ?? 78;

  // 西方星相衍生数据
  const sunSign = wChart?.sun?.signName || wChart?.planets?.find(p => p.id === 'sun')?.signName || '双子座';
  const moonSign = wChart?.moon?.signName || wChart?.planets?.find(p => p.id === 'moon')?.signName || '双鱼座';
  const ascSign = wChart?.asc?.signName || wChart?.ascendant?.signName || '狮子座';
  const lifePath = wNum?.lifePath || wNum?.mainNumber || 7;
  const personalYear = wNum?.personalYear || ((CURR_YEAR + bm + bd) % 9) || 9;
  const wElems = wChart?.elements || { 火象: 3, 土象: 2, 风象: 3, 水象: 2 };
  const wElemTotal = Object.values(wElems).reduce((s, v) => s + (Number(v) || 0), 0) || 1;
  const wAspects = (wChart?.aspects || []).slice(0, 3);

  // 纵向驱动横向视差画卷卡片（6 张沉浸视觉卡）
  const galleryItems = [
    {
      tag: '01 · 命宫星穹',
      title: `${b.D.g}${b.D.z}日主 · ${wx.st ? '身强主导型' : '身弱借力型'}`,
      desc: `生于${by}年${bm}月${bd}日（${city || '本土'}），四柱 ${baziStr}。用神取「${wx.ys || '土'}」，喜神「${wx.xs || '火'}」，命盘平衡度 ${balanceScore} 分。`,
      bg: './parallax-report/scene1-bg.webp',
      fg: './parallax-report/scene1-mid.webp'
    },
    {
      tag: '02 · 五行调候',
      title: `最旺「${wx.s || '土'}」 · 宜补「${wx.ys || '水'}」`,
      desc: P?.思维 ? `心智底色：${P.思维}；决策偏好：${P.决策 || '稳中求进'}。顺应喜用五行可显著放大长期势能。` : '五行流转贵在中和，扬长补短方能稳步成局。',
      bg: './parallax-report/scene2-bg.webp',
      fg: './parallax-report/scene2-mid.webp'
    },
    {
      tag: '03 · 十年大运',
      title: cDy ? `${cDy.g}${cDy.z}大运 · ${dySS || '关键周期'}` : '大运行运长卷',
      desc: cDy ? `${cDy.as}–${cDy.ae}岁（${cDy.ys}–${cDy.ye}年）主轴落在「${dySS || '稳健推进'}」，${CURR_YEAR}流年${cLn ? cLn.g + cLn.z : ''}（${lnSS || '流转'}）触发阶段节点。` : '以十年为度观大势，以流年为尺定节奏。',
      bg: './parallax-report/scene3-bg.webp',
      fg: './parallax-report/scene3-mid.webp'
    },
    {
      tag: '04 · 三式参判',
      title: `紫微${zwMain.slice(0, 8)} · ${mhTitle.slice(0, 10)}`,
      desc: `紫微命宫坐「${DZ[zw?.mingGongZhi] || '宫'}」，奇门「${qmTitle}」与梅花易数交叉印证，将宏观命理落到日常判断。`,
      bg: './parallax-report/scene4-bg.webp',
      fg: './parallax-report/scene4-mid.webp'
    },
    {
      tag: '05 · 西方三核',
      title: `太阳${sunSign} · 月亮${moonSign}`,
      desc: `上升${ascSign}勾勒外在气场，毕达哥拉斯主命数 ${lifePath} 号，${CURR_YEAR}年步入第 ${personalYear} 号个人流年周期。`,
      bg: './parallax-report/scene1-bg.webp',
      fg: './parallax-report/scene3-mid.webp'
    },
    {
      tag: '06 · 行动禅境',
      title: `事业 ${scCareer} · 财富 ${scWealth} · 情感 ${scLove}`,
      desc: `命盘揭示倾向与窗口，真正的转折来自清晰的选择与持续落地。点击下方按钮可一键导出 2x 超清全景长图。`,
      bg: './parallax-report/scene4-bg.webp',
      fg: './parallax-report/scene2-mid.webp'
    }
  ];

  // 双轨错速图片滚动带素材
  const marqueeRow1 = [
    { img: './parallax-report/scene1-bg.webp', title: '星穹命盘', sub: baziStr.slice(0, 9), art: false },
    { img: './art/career.svg', title: '事业势能', sub: `${scCareer} 分`, art: true },
    { img: './parallax-report/scene2-bg.webp', title: '五行气场', sub: `用神 · ${wx.ys || '土'}`, art: false },
    { img: './art/wealth.svg', title: '财帛格局', sub: `${scWealth} 分`, art: true },
    { img: './parallax-report/scene3-bg.webp', title: '行运星台', sub: cDy ? `${cDy.g}${cDy.z}运` : '大运', art: false },
    { img: './art/relation.svg', title: '情感合盘', sub: `${scLove} 分`, art: true }
  ];

  const marqueeRow2 = [
    { img: './parallax-report/scene4-bg.webp', title: '静夜禅庭', sub: '三式参判', art: false },
    { img: './art/oracle.svg', title: '灵感问卜', sub: mhTitle.slice(0, 6), art: true },
    { img: './parallax-report/scene1-mid.webp', title: '古铜浑天仪', sub: '2.5D 透明层', art: true },
    { img: './art/daily.svg', title: '流月时空', sub: cLm ? cLm.gz : '当下', art: true },
    { img: './parallax-report/scene3-mid.webp', title: '星月日晷', sub: `太阳${sunSign}`, art: true },
    { img: './parallax-report/scene4-mid.webp', title: '青玉星印', sub: `主命数 ${lifePath}`, art: true }
  ];

  const renderStripCards = (list) => {
    const doubled = [...list, ...list];
    return doubled.map(item => `
      <div class="nbp-strip-card ${item.art ? 'is-art' : ''}" onclick="openNbpLightbox('${esc(item.img)}','','${esc(item.title)}','${esc(item.sub)}')">
        <img src="${esc(item.img)}" alt="${esc(item.title)}" loading="lazy">
        <div class="nbp-strip-caption"><b>${esc(item.title)}</b><small>${esc(item.sub)}</small></div>
      </div>
    `).join('');
  };

  if (typeof window !== 'undefined') {
    window.__nbpRitualUnlocked = false;
  }

  return `
  <div class="nbp-root" id="nbpRoot">
    <!-- 开启仪式帷幕：点击启封后展开全景报告并浮现底部 DOCK -->
    <div class="nbp-ritual" id="nbpRitual" role="dialog" aria-modal="true" aria-label="全景报告开启仪式">
      <div class="nbp-ritual-bg" aria-hidden="true"></div>
      <div class="nbp-ritual-inner">
        <div class="nbp-ritual-seal" aria-hidden="true">
          <svg viewBox="0 0 220 220" width="200" height="200" fill="none">
            <circle cx="110" cy="110" r="102" stroke="rgba(230,195,126,0.28)" stroke-width="1" stroke-dasharray="3 6"/>
            <circle cx="110" cy="110" r="84" stroke="rgba(230,195,126,0.52)" stroke-width="1.2"/>
            <circle cx="110" cy="110" r="64" stroke="rgba(230,195,126,0.22)" stroke-width="1"/>
            <polygon points="110,18 190,156 30,156" stroke="rgba(230,195,126,0.34)" stroke-width="1" fill="none"/>
            <polygon points="110,202 190,64 30,64" stroke="rgba(164,132,240,0.32)" stroke-width="1" fill="none"/>
            <circle cx="110" cy="18" r="3" fill="#f3d692"/>
            <circle cx="110" cy="202" r="3" fill="#f3d692"/>
            <circle cx="18" cy="110" r="2.5" fill="#d9b36a"/>
            <circle cx="202" cy="110" r="2.5" fill="#d9b36a"/>
          </svg>
          <div class="nbp-ritual-core">
            <span class="nbp-ritual-glyph nbp-eastern">${esc(b.D.g + b.D.z)}</span>
            <span class="nbp-ritual-glyph nbp-western">☉</span>
          </div>
        </div>
        <div class="nbp-ritual-eyebrow">✦ 问问大师 · 全景命书启卷仪式</div>
        <h2 class="nbp-ritual-title nbp-eastern">${esc(b.D.g + b.D.z)}日主 · 全景报告已成卷</h2>
        <h2 class="nbp-ritual-title nbp-western">太阳${esc(sunSign)} · 星盘报告已成卷</h2>
        <p class="nbp-ritual-meta">${esc(by)}年${esc(bm)}月${esc(bd)}日 · ${esc(city || '本地真太阳时校准')} · ${CURR_YEAR} 立卷</p>
        <p class="nbp-ritual-desc">四柱星穹与行运图谱已校准完毕，轻触下方印记启封您的 2.5D 沉浸式全景长卷。</p>
        <button type="button" class="nbp-ritual-btn" id="nbpRitualBtn" onclick="unlockNbpRitual()">
          <span class="nbp-ritual-btn-ring" aria-hidden="true"></span>
          <span class="nbp-ritual-btn-label">✦ 点击启封全景报告</span>
        </button>
      </div>
    </div>

    <!-- 顶部滚动进度条 -->
    <div class="nbp-progress-bar"><div class="nbp-progress-fill" id="nbpProgressFill"></div></div>

    <!-- 右侧悬浮章节导航点 -->
    <nav class="nbp-rail" id="nbpRail" aria-label="报告章节导航">
      <button type="button" class="nbp-rail-dot active" data-target="nbpScene1" data-label="序章 · 命盘" onclick="scrollToNbpChapter('nbpScene1')" aria-label="跳至序章"></button>
      <button type="button" class="nbp-rail-dot" data-target="nbpScene2" data-label="气场 · 五行" onclick="scrollToNbpChapter('nbpScene2')" aria-label="跳至气场"></button>
      <button type="button" class="nbp-rail-dot" data-target="nbpGallery" data-label="画卷 · 滚动图鉴" onclick="scrollToNbpChapter('nbpGallery')" aria-label="跳至画卷"></button>
      <button type="button" class="nbp-rail-dot" data-target="nbpScene3" data-label="行运 · 流年" onclick="scrollToNbpChapter('nbpScene3')" aria-label="跳至行运"></button>
      <button type="button" class="nbp-rail-dot" data-target="nbpScene4" data-label="终章 · 锦囊" onclick="scrollToNbpChapter('nbpScene4')" aria-label="跳至终章"></button>
    </nav>

    <!-- =======================================================
         SCENE 1 · 序章 · 命盘星穹 (3 层 Nano-Banana-Parallax)
         ======================================================= -->
    <section class="nbp-scene nbp-scene-hero" id="nbpScene1" data-nbp-scene data-hero="1">
      <div class="nbp-stage">
        <div class="nbp-layer nbp-layer-bg" data-nbp-layer data-speed="0.18" data-scale-from="1.12" data-scale-to="1.0" data-tilt="8">
          <img src="./parallax-report/scene1-bg.webp" alt="" loading="eager">
        </div>
        <div class="nbp-layer nbp-layer-mid" data-nbp-layer data-speed="0.46" data-scale-from="0.95" data-scale-to="1.08" data-rotate-from="-4" data-rotate-to="5" data-x-from="14" data-x-to="-16" data-tilt="22">
          <img src="./parallax-report/scene1-mid.webp" alt="" loading="eager">
        </div>
        <div class="nbp-scrim"></div>
        <div class="nbp-layer nbp-layer-fg" data-nbp-layer data-speed="0.86" data-scale-from="1.0" data-scale-to="1.10" data-tilt="32">
          <img src="./parallax-report/scene1-fg.webp" alt="" loading="eager">
        </div>

        <div class="nbp-content">
          <div class="nbp-copy">
            <div class="nbp-prologue">
              <div class="nbp-kicker nbp-eastern">卷首 · 个人命盘全景报告</div>
              <div class="nbp-kicker nbp-western">卷首 · 个人星盘全景报告</div>
              <div class="nbp-prologue-meta">立卷 ${CURR_YEAR} · ${esc(by)}.${String(bm).padStart(2, '0')}.${String(bd).padStart(2, '0')} · ${esc(city || '本地校准')}</div>
              <div class="nbp-prologue-rule" aria-hidden="true"></div>
            </div>
            <h2 class="nbp-title nbp-eastern">${esc(b.D.g + b.D.z)}日主 · 命盘全景卷</h2>
            <h2 class="nbp-title nbp-western">太阳${esc(sunSign)} · 星盘全景卷</h2>
            <p class="nbp-lead">
              ${esc(by)}年${esc(bm)}月${esc(bd)}日 · ${esc(gl)} · ${esc(age)}岁 · ${esc(city || '出生地校准')}。
              <span class="nbp-eastern">格局偏向「${esc(pa?.name || pa || '中和成格')}」，喜用「${esc(wx.ys || '土')}」，向下滑动穿行四重景深长卷。</span>
              <span class="nbp-western">太阳${esc(sunSign)}、月亮${esc(moonSign)}、上升${esc(ascSign)}构成你的三核星图，向下滑动穿行四重景深长卷。</span>
            </p>

            <div class="nbp-card">
              <div class="nbp-eastern">
                <div class="nbp-pillars">
                  <div class="nbp-pillar"><small>年柱</small><strong>${esc(b.Y.g + b.Y.z)}</strong><em>${esc(b.sx || '')}年</em></div>
                  <div class="nbp-pillar"><small>月柱</small><strong>${esc(b.M.g + b.M.z)}</strong><em>提纲</em></div>
                  <div class="nbp-pillar is-dm"><small>日柱 · 日主</small><strong>${esc(b.D.g + b.D.z)}</strong><em>${esc(wx.dw || '')}${wx.st ? '偏强' : '偏弱'}</em></div>
                  <div class="nbp-pillar"><small>时柱</small><strong>${esc(b.H.g + b.H.z)}</strong><em>归宿</em></div>
                </div>
                <div class="nbp-metrics-row">
                  <div class="nbp-metric"><span>命盘平衡度</span><b>${balanceScore} / 100</b></div>
                  <div class="nbp-metric"><span>喜用神</span><b>${esc(wx.ys || '土')} · ${esc(wx.xs || '火')}</b></div>
                  <div class="nbp-metric"><span>当前大运</span><b>${cDy ? esc(cDy.g + cDy.z) : '—'}</b></div>
                </div>
              </div>
              <div class="nbp-western">
                <div class="nbp-metrics-row">
                  <div class="nbp-metric"><span>太阳星座</span><b>${esc(sunSign)}</b></div>
                  <div class="nbp-metric"><span>月亮星座</span><b>${esc(moonSign)}</b></div>
                  <div class="nbp-metric"><span>上升星座</span><b>${esc(ascSign)}</b></div>
                </div>
                <div class="nbp-metrics-row" style="margin-top:8px">
                  <div class="nbp-metric"><span>主命数</span><b>${esc(lifePath)} 号人</b></div>
                  <div class="nbp-metric"><span>${CURR_YEAR} 个人流年</span><b>第 ${esc(personalYear)} 年</b></div>
                  <div class="nbp-metric"><span>主要相位</span><b>${wAspects.length || 3} 组核心</b></div>
                </div>
              </div>
            </div>

            <div class="nbp-actions">
              <button type="button" class="nbp-btn nbp-btn-primary" onclick="openFullReportShare()">导出高清长图</button>
              <button type="button" class="nbp-btn" onclick="openAsk()">问问大师深聊</button>
              <button type="button" class="nbp-btn" onclick="scrollToNbpChapter('nbpGallery')">浏览意象画卷 ↓</button>
            </div>
          </div>
          <div></div>
        </div>

        <div class="nbp-scroll-cue" id="nbpScrollCue">向下滚动 · 穿行四重景深长卷 ↓</div>
      </div>
    </section>

    <!-- 叙事过渡桥 1→2 -->
    <div class="nbp-bridge" data-nbp-bridge style="--bridge-glow:rgba(88,179,104,0.12)">
      <div class="nbp-bridge-thread"></div>
      <div class="nbp-bridge-eyebrow">TRANSITION · 01 → 02</div>
      <p class="nbp-bridge-quote nbp-eastern">定下「${esc(b.D.g + b.D.z)}」日主坐标后，顺着原局气流向内看——五行偏旺与喜用调候，塑造了你独有的心智底色。</p>
      <p class="nbp-bridge-quote nbp-western">确立太阳${esc(sunSign)}与月亮${esc(moonSign)}三核之后，我们继续潜入四象能量配比，看清情绪与决策的底层直觉。</p>
    </div>

    <!-- =======================================================
         SCENE 2 · 气场 · 五行与心智画像 (2 层透明视差)
         ======================================================= -->
    <section class="nbp-scene" id="nbpScene2" data-nbp-scene>
      <div class="nbp-stage">
        <div class="nbp-layer nbp-layer-bg" data-nbp-layer data-speed="0.20" data-scale-from="1.10" data-scale-to="1.0" data-tilt="8">
          <img src="./parallax-report/scene2-bg.webp" alt="" loading="lazy">
        </div>
        <div class="nbp-layer nbp-layer-mid" data-nbp-layer data-speed="0.54" data-scale-from="0.92" data-scale-to="1.08" data-rotate-from="-6" data-rotate-to="6" data-x-from="18" data-x-to="-12" data-tilt="24">
          <img src="./parallax-report/scene2-mid.webp" alt="" loading="lazy">
        </div>
        <div class="nbp-scrim nbp-scrim-soft"></div>

        <div class="nbp-content">
          <div class="nbp-copy">
            <div class="nbp-kicker">CHAPTER 02 · 能量结构与心智底色</div>
            <h2 class="nbp-title nbp-eastern">五行流转 · 喜用调候</h2>
            <h2 class="nbp-title nbp-western">四象能量 · 心理原型</h2>
            <p class="nbp-lead nbp-eastern">
              原局最旺「${esc(wx.s || '土')}」、最弱「${esc(wx.w || '水')}」。以「${esc(wx.ys || '土')}」为用神调候平衡，既能放大天赋优势，也能在高压期稳住内在节奏。
            </p>
            <p class="nbp-lead nbp-western">
              行星在火、土、风、水四象中的分布决定了你处理情绪、行动与关系的底层直觉。
            </p>

            <div class="nbp-card">
              <div class="nbp-eastern">
                <div class="nbp-bars">
                  ${WX_META.map(item => {
                    const val = Number(wxCounts[item.key]) || 0;
                    const pct = Math.max(6, Math.min(100, Math.round((val / wxTotal) * 100)));
                    return `<div class="nbp-bar-row">
                      <span style="color:${item.color};font-weight:700">${item.key}</span>
                      <div class="nbp-bar-track"><div class="nbp-bar-fill" style="width:${pct}%;background:${item.color}"></div></div>
                      <span style="text-align:right;color:rgba(245,242,234,.78)">${pct}%</span>
                    </div>`;
                  }).join('')}
                </div>
                <div class="nbp-traits">
                  <div class="nbp-trait"><span>思维模式</span><p>${esc(P?.思维 || '条理清晰，注重长期积累')}</p></div>
                  <div class="nbp-trait"><span>决策风格</span><p>${esc(P?.决策 || '权衡利弊，谋定而后动')}</p></div>
                  <div class="nbp-trait"><span>人际气场</span><p>${esc(P?.人际 || '真诚稳重，易获深层信任')}</p></div>
                  <div class="nbp-trait"><span>压力信号</span><p>${esc(P?.压力 || '目标失焦或节奏被打乱时易焦虑')}</p></div>
                </div>
              </div>

              <div class="nbp-western">
                <div class="nbp-bars">
                  ${ELEM_META.map(item => {
                    const val = Number(wElems[item.key] ?? wElems[item.key.charAt(0)]) || 1;
                    const pct = Math.max(10, Math.min(100, Math.round((val / wElemTotal) * 100)));
                    return `<div class="nbp-bar-row">
                      <span style="color:${item.color};font-weight:700">${item.key}</span>
                      <div class="nbp-bar-track"><div class="nbp-bar-fill" style="width:${pct}%;background:${item.color}"></div></div>
                      <span style="text-align:right;color:rgba(245,242,234,.78)">${pct}%</span>
                    </div>`;
                  }).join('')}
                </div>
                <div class="nbp-traits">
                  <div class="nbp-trait"><span>太阳意志</span><p>${esc(sunSign)}驱动自我表达与人生舞台方向。</p></div>
                  <div class="nbp-trait"><span>月亮安全感</span><p>${esc(moonSign)}揭示内在情绪需求与亲密依恋模式。</p></div>
                </div>
              </div>
            </div>
          </div>
          <div></div>
        </div>
      </div>
    </section>

    <!-- 叙事过渡桥 2→画卷 -->
    <div class="nbp-bridge" data-nbp-bridge style="--bridge-glow:rgba(217,119,87,0.13)">
      <div class="nbp-bridge-thread"></div>
      <div class="nbp-bridge-eyebrow">INTERLUDE · 意象画卷</div>
      <p class="nbp-bridge-quote">把抽象命理化作可感画面——继续向下滚动，横向画卷将随视线缓缓展开六重命盘意象。</p>
    </div>

    <!-- =======================================================
         IMAGE SCROLL 1 · 纵向滚动驱动的横向视差画卷
         ======================================================= -->
    <section class="nbp-hscroll-section" id="nbpGallery" data-nbp-hscroll>
      <div class="nbp-hscroll-sticky" id="nbpHSticky">
        <div class="nbp-hscroll-head">
          <div>
            <div class="nbp-kicker" style="margin-bottom:8px">SCROLL GALLERY · 意象画卷</div>
            <h3 class="nbp-title" style="font-size:clamp(22px,3.2vw,32px);margin:0">命盘六境 · 视差滚动图鉴</h3>
          </div>
          <div class="nbp-hscroll-controls">
            <button type="button" class="nbp-circle-btn" onclick="nudgeNbpGallery(-1)" aria-label="向左滚动画卷">‹</button>
            <button type="button" class="nbp-circle-btn" onclick="nudgeNbpGallery(1)" aria-label="向右滚动画卷">›</button>
          </div>
        </div>

        <div class="nbp-hscroll-viewport" id="nbpHViewport">
          <div class="nbp-hscroll-track" id="nbpHTrack">
            ${galleryItems.map((item, idx) => `
              <article class="nbp-gallery-card" data-nbp-card="${idx}" onclick="openNbpLightbox('${esc(item.bg)}','${esc(item.fg)}','${esc(item.title)}','${esc(item.desc)}')">
                <div class="nbp-gallery-frame">
                  <span class="nbp-gallery-tag">${esc(item.tag)}</span>
                  <img class="nbp-g-bg" src="${esc(item.bg)}" alt="${esc(item.title)}" loading="lazy">
                  <img class="nbp-g-float" src="${esc(item.fg)}" alt="" loading="lazy">
                </div>
                <div class="nbp-gallery-body">
                  <h4>${esc(item.title)}</h4>
                  <p>${esc(item.desc)}</p>
                </div>
              </article>
            `).join('')}
          </div>
        </div>

        <div class="nbp-hscroll-meter"><div class="nbp-hscroll-meter-fill" id="nbpHProgress"></div></div>
      </div>
    </section>

    <!-- 叙事过渡桥 画卷→3 -->
    <div class="nbp-bridge" data-nbp-bridge style="--bridge-glow:rgba(230,195,126,0.14)">
      <div class="nbp-bridge-thread"></div>
      <div class="nbp-bridge-eyebrow">TRANSITION · 02 → 03</div>
      <p class="nbp-bridge-quote nbp-eastern">原局是底盘，行运是时势——视线抬升至云海星台，察看${cDy ? `「${esc(cDy.g + cDy.z)}」大运与` : ''}${CURR_YEAR}流年的真实落点。</p>
      <p class="nbp-bridge-quote nbp-western">本命星图是起点，行运周期是风向——登临云海星台，透视你第 ${esc(personalYear)} 号个人流年的核心动能。</p>
    </div>

    <!-- =======================================================
         SCENE 3 · 行运 · 时空长卷 (2 层透明视差)
         ======================================================= -->
    <section class="nbp-scene" id="nbpScene3" data-nbp-scene>
      <div class="nbp-stage">
        <div class="nbp-layer nbp-layer-bg" data-nbp-layer data-speed="0.22" data-scale-from="1.12" data-scale-to="1.0" data-tilt="8">
          <img src="./parallax-report/scene3-bg.webp" alt="" loading="lazy">
        </div>
        <div class="nbp-layer nbp-layer-mid" data-nbp-layer data-speed="0.56" data-scale-from="0.90" data-scale-to="1.08" data-rotate-from="5" data-rotate-to="-5" data-x-from="16" data-x-to="-18" data-tilt="26">
          <img src="./parallax-report/scene3-mid.webp" alt="" loading="lazy">
        </div>
        <div class="nbp-scrim"></div>

        <div class="nbp-content">
          <div class="nbp-copy">
            <div class="nbp-kicker">CHAPTER 03 · ${CURR_YEAR} 时空行运</div>
            <h2 class="nbp-title nbp-eastern">${cDy ? esc(cDy.g + cDy.z) + '大运' : '大运行运'} · ${cLn ? esc(cLn.g + cLn.z) + '流年' : CURR_YEAR + '年'}</h2>
            <h2 class="nbp-title nbp-western">个人流年 ${esc(personalYear)} · 星轨行运</h2>
            <p class="nbp-lead">
              把长期周期拆成可感知的四维评分与当下节点：顺势放大高分维度，在承压维度提前留出缓冲余量。
            </p>

            <div class="nbp-card">
              <div class="nbp-score-grid">
                <div class="nbp-score-box"><span>事业动能</span><b>${scCareer}</b><small>分</small></div>
                <div class="nbp-score-box"><span>财富机会</span><b>${scWealth}</b><small>分</small></div>
                <div class="nbp-score-box"><span>情感联结</span><b>${scLove}</b><small>分</small></div>
                <div class="nbp-score-box"><span>身心续航</span><b>${scHealth}</b><small>分</small></div>
              </div>
              <div class="nbp-note-list">
                <div class="nbp-note-item nbp-eastern">
                  <strong>大运主轴</strong>
                  ${cDy ? `${cDy.as}–${cDy.ae}岁行「${esc(cDy.g + cDy.z)}」运（${esc(dySS || '关键周期')}），决定未来十年的主舞台与资源流向。` : '稳健推进核心能力沉淀。'}
                </div>
                <div class="nbp-note-item nbp-eastern">
                  <strong>流年流月</strong>
                  ${CURR_YEAR}流年「${cLn ? esc(cLn.g + cLn.z) : '流年'}」（${esc(lnSS || '平运')}），当月「${cLm ? esc(cLm.gz) : '流月'}」，宜围绕高分项集中发力。
                </div>
                <div class="nbp-note-item nbp-western">
                  <strong>九年周期密码</strong>
                  主命数 ${esc(lifePath)} 叠加第 ${esc(personalYear)} 号流年，今年重点在于梳理长期目标、筛选真正同频的合作与关系。
                </div>
              </div>
            </div>
          </div>
          <div></div>
        </div>
      </div>
    </section>

    <!-- =======================================================
         IMAGE SCROLL 2 · 双轨错速无限滚动图廊（无缝承接行运与终章）
         ======================================================= -->
    <section class="nbp-marquee-section" id="nbpMarquee">
      <div class="nbp-marquee-head">
        <h3>双轨视差意象带</h3>
        <span>随滚动速度实时加速 · 悬停暂停 · 点击放大欣赏</span>
      </div>
      <div class="nbp-marquee-row" data-nbp-marquee="-1">
        <div class="nbp-marquee-track">${renderStripCards(marqueeRow1)}</div>
      </div>
      <div class="nbp-marquee-row" data-nbp-marquee="1">
        <div class="nbp-marquee-track">${renderStripCards(marqueeRow2)}</div>
      </div>
    </section>

    <!-- 叙事过渡桥 双轨→终章 -->
    <div class="nbp-bridge" data-nbp-bridge style="--bridge-glow:rgba(126,168,150,0.13)">
      <div class="nbp-bridge-thread"></div>
      <div class="nbp-bridge-eyebrow">FINALE · 归于当下</div>
      <p class="nbp-bridge-quote">万象流转终须落到日常抉择——步入静夜禅庭，收束三式参判与可执行锦囊。</p>
    </div>

    <!-- =======================================================
         SCENE 4 · 终章 · 三式参判与行动锦囊 (2 层透明视差)
         ======================================================= -->
    <section class="nbp-scene" id="nbpScene4" data-nbp-scene data-finale="1">
      <div class="nbp-stage">
        <div class="nbp-layer nbp-layer-bg" data-nbp-layer data-speed="0.18" data-scale-from="1.10" data-scale-to="1.0" data-tilt="7">
          <img src="./parallax-report/scene4-bg.webp" alt="" loading="lazy">
        </div>
        <div class="nbp-layer nbp-layer-mid" data-nbp-layer data-speed="0.50" data-scale-from="0.92" data-scale-to="1.07" data-rotate-from="-5" data-rotate-to="4" data-x-from="14" data-x-to="-14" data-tilt="22">
          <img src="./parallax-report/scene4-mid.webp" alt="" loading="lazy">
        </div>
        <div class="nbp-scrim nbp-scrim-soft"></div>

        <div class="nbp-content">
          <div class="nbp-copy">
            <div class="nbp-kicker">EPILOGUE · 终章与行动锦囊</div>
            <h2 class="nbp-title nbp-eastern">三式参判 · 落到行动</h2>
            <h2 class="nbp-title nbp-western">星图合参 · 落到行动</h2>
            <p class="nbp-lead">
              命盘与星盘给你的是地图与天气预报，而非固定剧本。把这份视差报告保存下来，或直接向问问大师追问具体决策。
            </p>

            <div class="nbp-card">
              <div class="nbp-trio-grid nbp-eastern">
                <div class="nbp-trio-card">
                  <span>紫微斗数</span>
                  <b>${esc(zwMain.slice(0, 12))}</b>
                  <p>命宫坐${esc(DZ[zw?.mingGongZhi] || '本宫')}，看清核心性格驱动与长期格局。</p>
                </div>
                <div class="nbp-trio-card">
                  <span>奇门遁甲</span>
                  <b>${esc(qmTitle.slice(0, 12))}</b>
                  <p>${esc(String(qmDesc).slice(0, 42))}</p>
                </div>
                <div class="nbp-trio-card">
                  <span>梅花易数</span>
                  <b>${esc(mhTitle.slice(0, 12))}</b>
                  <p>${esc(String(mhDesc).slice(0, 42))}</p>
                </div>
              </div>

              <div class="nbp-trio-grid nbp-western">
                <div class="nbp-trio-card">
                  <span>三核共振</span>
                  <b>${esc(sunSign)} / ${esc(moonSign)}</b>
                  <p>太阳目标与月亮情绪彼此校准，提升决策一致性。</p>
                </div>
                <div class="nbp-trio-card">
                  <span>生命灵数</span>
                  <b>主命数 ${esc(lifePath)}</b>
                  <p>九宫潜能提示你的天赋通道与成长课题。</p>
                </div>
                <div class="nbp-trio-card">
                  <span>年度焦点</span>
                  <b>第 ${esc(personalYear)} 流年</b>
                  <p>顺应周期节奏，把精力投入最具复利的事情。</p>
                </div>
              </div>

              <div class="nbp-actions">
                <button type="button" class="nbp-btn nbp-btn-primary" onclick="openFullReportShare()">生成 2x 高清长图</button>
                <button type="button" class="nbp-btn" onclick="printFullReport()">打印 / 导出 PDF</button>
                <button type="button" class="nbp-btn" onclick="copyReport()">复制文字报告</button>
                <button type="button" class="nbp-btn" onclick="openAsk()">追问大师</button>
              </div>
            </div>
          </div>
          <div></div>
        </div>
      </div>
    </section>

    <!-- 图片灯箱预览 -->
    <div class="nbp-lightbox" id="nbpLightbox" onclick="if(event.target===this)closeNbpLightbox()">
      <div class="nbp-lightbox-inner">
        <button type="button" class="nbp-lightbox-close" onclick="closeNbpLightbox()" aria-label="关闭预览">×</button>
        <div class="nbp-lightbox-media">
          <img class="nbp-lb-bg" id="nbpLbBg" src="" alt="">
          <img class="nbp-lb-fg" id="nbpLbFg" src="" alt="" style="display:none">
        </div>
        <div class="nbp-lightbox-info">
          <h4 id="nbpLbTitle"></h4>
          <p id="nbpLbDesc"></p>
        </div>
      </div>
    </div>
  </div>`;
}

/* ============================================================
   Nano-Banana-Parallax 丝滑三段式滚动 & 图片视差驱动引擎
   ============================================================ */
let _rafId = 0;
let _cleanupFns = [];
let _state = {
  active: false,
  targetScroll: 0,
  smoothScroll: 0,
  lastScroll: 0,
  velocity: 0,
  mouseX: 0,
  mouseY: 0,
  smoothMouseX: 0,
  smoothMouseY: 0,
  galleryManualOffset: 0,
  gallerySmoothManual: 0,
  marqueeOffsetA: 0,
  marqueeOffsetB: 0,
  marqueePaused: false
};

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function unmountParallaxReportEngine() {
  if (_rafId) {
    cancelAnimationFrame(_rafId);
    _rafId = 0;
  }
  _cleanupFns.forEach(fn => { try { fn(); } catch (e) {} });
  _cleanupFns = [];
  _state.active = false;
}

export function mountParallaxReportEngine() {
  unmountParallaxReportEngine();

  const root = document.getElementById('nbpRoot');
  const scroller = document.getElementById('p2Scroll');
  if (!root || !scroller) return;

  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scenes = [...root.querySelectorAll('[data-nbp-scene]')];
  const bridges = [...root.querySelectorAll('[data-nbp-bridge]')];
  const hSection = root.querySelector('[data-nbp-hscroll]');
  const hSticky = document.getElementById('nbpHSticky');
  const hTrack = document.getElementById('nbpHTrack');
  const hViewport = document.getElementById('nbpHViewport');
  const hProgress = document.getElementById('nbpHProgress');
  const progressFill = document.getElementById('nbpProgressFill');
  const scrollCue = document.getElementById('nbpScrollCue');
  const railDots = [...root.querySelectorAll('.nbp-rail-dot')];
  const marqueeRows = [...root.querySelectorAll('[data-nbp-marquee]')];

  // 监听滚动容器
  const onScroll = () => {
    _state.targetScroll = scroller.scrollTop;
  };
  scroller.addEventListener('scroll', onScroll, { passive: true });
  _cleanupFns.push(() => scroller.removeEventListener('scroll', onScroll));

  // 桌面微倾斜 2.5D 指针视差
  const onMouseMove = (e) => {
    if (!document.body.classList.contains('report-tab-active')) return;
    _state.mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    _state.mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  window.addEventListener('mousemove', onMouseMove, { passive: true });
  _cleanupFns.push(() => window.removeEventListener('mousemove', onMouseMove));

  // 横向画卷拖拽交互
  if (hViewport) {
    let dragging = false;
    let startX = 0;
    let startOffset = 0;
    const onDown = (e) => {
      dragging = true;
      startX = e.touches ? e.touches[0].clientX : e.clientX;
      startOffset = _state.galleryManualOffset;
    };
    const onMove = (e) => {
      if (!dragging) return;
      const x = e.touches ? e.touches[0].clientX : e.clientX;
      _state.galleryManualOffset = clamp(startOffset + (startX - x), -560, 560);
    };
    const onUp = () => { dragging = false; };
    hViewport.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mouseup', onUp);
    hViewport.addEventListener('touchstart', onDown, { passive: true });
    hViewport.addEventListener('touchmove', onMove, { passive: true });
    hViewport.addEventListener('touchend', onUp);
    _cleanupFns.push(() => {
      hViewport.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      hViewport.removeEventListener('touchstart', onDown);
      hViewport.removeEventListener('touchmove', onMove);
      hViewport.removeEventListener('touchend', onUp);
    });
  }

  // 双轨图廊悬停暂停
  marqueeRows.forEach(row => {
    const enter = () => { _state.marqueePaused = true; };
    const leave = () => { _state.marqueePaused = false; };
    row.addEventListener('mouseenter', enter);
    row.addEventListener('mouseleave', leave);
    _cleanupFns.push(() => {
      row.removeEventListener('mouseenter', enter);
      row.removeEventListener('mouseleave', leave);
    });
  });

  _state.active = true;
  _state.targetScroll = scroller.scrollTop;
  _state.smoothScroll = scroller.scrollTop;
  _state.lastScroll = scroller.scrollTop;

  const tick = () => {
    if (!_state.active) return;
    _rafId = requestAnimationFrame(tick);

    const sec = document.getElementById('s-report');
    if (!sec || !sec.classList.contains('active')) return;

    const vh = scroller.clientHeight || window.innerHeight;
    const maxScroll = Math.max(1, scroller.scrollHeight - vh);

    // 丝滑惯性阻尼
    _state.smoothScroll = reducedMotion ? _state.targetScroll : lerp(_state.smoothScroll, _state.targetScroll, 0.095);
    const delta = _state.smoothScroll - _state.lastScroll;
    _state.lastScroll = _state.smoothScroll;
    _state.velocity = lerp(_state.velocity, clamp(delta, -42, 42), 0.14);

    _state.smoothMouseX = lerp(_state.smoothMouseX, _state.mouseX, 0.075);
    _state.smoothMouseY = lerp(_state.smoothMouseY, _state.mouseY, 0.075);
    _state.gallerySmoothManual = lerp(_state.gallerySmoothManual, _state.galleryManualOffset, 0.12);

    // 1. 顶部阅读进度条 + 向下提示自动淡出
    if (progressFill) {
      const pct = clamp((_state.smoothScroll / maxScroll) * 100, 0, 100);
      progressFill.style.width = pct.toFixed(2) + '%';
    }
    if (scrollCue) {
      scrollCue.style.opacity = clamp(1 - _state.smoothScroll / 160, 0, 1).toFixed(2);
    }

    // 2. 章节过渡桥柔和渐显
    const scrollerRect = scroller.getBoundingClientRect();
    if (!reducedMotion) {
      bridges.forEach(br => {
        const r = br.getBoundingClientRect();
        const centerNorm = (r.top + r.height * 0.5 - scrollerRect.top) / Math.max(1, vh);
        const vis = smoothstep(1.05, 0.55, centerNorm) * smoothstep(-0.08, 0.35, centerNorm);
        br.style.opacity = clamp(0.18 + vis * 0.82, 0.18, 1).toFixed(3);
        br.style.setProperty('--bridge-p', clamp(0.35 + vis * 0.65, 0.35, 1).toFixed(3));
      });
    }

    // 3. 更新各 2.5D 多图层视差场景（入场淡入 → 驻留阅读 → 雾化退场）
    let activeChapterId = 'nbpScene1';
    let minCenterDist = Infinity;

    if (!reducedMotion) {
      scenes.forEach(scene => {
        const rect = scene.getBoundingClientRect();
        const topRel = rect.top - scrollerRect.top;
        const dist = Math.abs(topRel + rect.height * 0.38 - vh * 0.5);
        if (dist < minCenterDist) {
          minCenterDist = dist;
          activeChapterId = scene.id;
        }
        if (topRel > vh * 1.45 || topRel + rect.height < -vh * 0.65) return;

        const isHero = scene.dataset.hero === '1';
        const isFinale = scene.dataset.finale === '1';

        // 归一化滚动进度：包含进入前与退出后的柔和过渡区
        const travel = Math.max(1, rect.height - vh);
        const p = clamp(-topRel / travel, 0, 1);

        // 入场因子（非首屏在进入视口底部→顶部的过程中平滑显影）
        const enterRatio = isHero ? 1 : smoothstep(vh * 0.88, vh * 0.08, topRel);
        // 退场因子（非终章在最后 22% 行程柔和淡出）
        const exitRatio = isFinale ? 1 : (1 - smoothstep(0.76, 1.0, p));

        const stage = scene.querySelector('.nbp-stage');
        const copy = scene.querySelector('.nbp-copy');

        if (stage) {
          const stageOp = clamp(0.28 + enterRatio * 0.72, 0.28, 1) * clamp(0.32 + exitRatio * 0.68, 0.32, 1);
          stage.style.opacity = stageOp.toFixed(3);
        }

        if (copy) {
          const copyOp = clamp(enterRatio * exitRatio, 0, 1);
          const copyY = (1 - enterRatio) * 28 - (1 - exitRatio) * 22;
          copy.style.opacity = copyOp.toFixed(3);
          copy.style.transform = `translate3d(0, ${copyY.toFixed(1)}px, 0)`;
        }

        scene.querySelectorAll('[data-nbp-layer]').forEach(layer => {
          const speed = parseFloat(layer.dataset.speed || '0.25');
          const sFrom = parseFloat(layer.dataset.scaleFrom || '1');
          const sTo = parseFloat(layer.dataset.scaleTo || '1');
          const rFrom = parseFloat(layer.dataset.rotateFrom || '0');
          const rTo = parseFloat(layer.dataset.rotateTo || '0');
          const xFrom = parseFloat(layer.dataset.xFrom || '0');
          const xTo = parseFloat(layer.dataset.xTo || '0');
          const tilt = parseFloat(layer.dataset.tilt || '0');

          const ty = (p - 0.5) * -112 * speed + _state.smoothMouseY * tilt * -0.45;
          const tx = lerp(xFrom, xTo, p) + _state.smoothMouseX * tilt * -0.65;
          const sc = lerp(sFrom, sTo, p);
          const rot = lerp(rFrom, rTo, p);

          layer.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sc.toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;
        });
      });
    }

    // 4. 纵向滚动驱动横向视差画卷（首尾 8% 缓冲死区 + smoothstep 丝滑衔接）
    if (hSection && hTrack && hViewport) {
      const rect = hSection.getBoundingClientRect();
      const topRel = rect.top - scrollerRect.top;
      const dist = Math.abs(topRel + rect.height * 0.45 - vh * 0.5);
      if (dist < minCenterDist) {
        minCenterDist = dist;
        activeChapterId = hSection.id;
      }

      const travel = Math.max(1, rect.height - vh);
      const rawP = clamp(-topRel / travel, 0, 1);
      // 首尾 8% 留作入场/退场缓冲，避免一碰到画卷就生硬横移
      const easedP = smoothstep(0.06, 0.94, rawP);
      const maxX = Math.max(0, hTrack.scrollWidth - hViewport.clientWidth);
      const shiftX = clamp(easedP * maxX + _state.gallerySmoothManual, 0, maxX);

      if (!reducedMotion) {
        if (hSticky) {
          const hEnter = smoothstep(vh * 0.85, vh * 0.06, topRel);
          const hExit = 1 - smoothstep(0.90, 1.0, rawP);
          hSticky.style.opacity = clamp(0.25 + hEnter * hExit * 0.75, 0.25, 1).toFixed(3);
        }

        hTrack.style.transform = `translate3d(${(-shiftX).toFixed(1)}px, 0, 0)`;

        // 卡片内图片反向视差
        const vpCenter = scrollerRect.left + scrollerRect.width * 0.5;
        hTrack.querySelectorAll('.nbp-gallery-card').forEach(card => {
          const cr = card.getBoundingClientRect();
          const norm = clamp((cr.left + cr.width * 0.5 - vpCenter) / Math.max(1, scrollerRect.width), -1, 1);
          const bg = card.querySelector('.nbp-g-bg');
          const fg = card.querySelector('.nbp-g-float');
          if (bg) bg.style.transform = `translate3d(${(norm * 24).toFixed(1)}px, 0, 0) scale(1.06)`;
          if (fg) fg.style.transform = `translate3d(${(norm * -26).toFixed(1)}px, ${(Math.abs(norm) * 6).toFixed(1)}px, 0)`;
        });
      }

      if (hProgress) {
        const pct = maxX > 0 ? clamp((shiftX / maxX) * 100, 8, 100) : 100;
        hProgress.style.width = pct.toFixed(1) + '%';
      }
    }

    // 5. 双轨错速无限滚动图廊（响应滚动速度）
    if (!reducedMotion && marqueeRows.length && !_state.marqueePaused) {
      const boost = Math.abs(_state.velocity) * 0.16;
      marqueeRows.forEach((row, idx) => {
        const track = row.querySelector('.nbp-marquee-track');
        if (!track) return;
        const half = track.scrollWidth / 2;
        if (half <= 0) return;
        const dir = parseFloat(row.dataset.nbpMarquee || '-1');
        const step = (0.52 + boost) * dir;
        if (idx === 0) {
          _state.marqueeOffsetA += step;
          if (_state.marqueeOffsetA <= -half) _state.marqueeOffsetA += half;
          if (_state.marqueeOffsetA > 0) _state.marqueeOffsetA -= half;
          track.style.transform = `translate3d(${_state.marqueeOffsetA.toFixed(1)}px, 0, 0)`;
        } else {
          _state.marqueeOffsetB += step;
          if (_state.marqueeOffsetB <= -half) _state.marqueeOffsetB += half;
          if (_state.marqueeOffsetB > 0) _state.marqueeOffsetB -= half;
          track.style.transform = `translate3d(${_state.marqueeOffsetB.toFixed(1)}px, 0, 0)`;
        }
      });
    }

    // 6. 同步右侧章节导航高亮
    railDots.forEach(dot => {
      dot.classList.toggle('active', dot.dataset.target === activeChapterId);
    });
  };

  _rafId = requestAnimationFrame(tick);
}

export function syncNbpRitualPortal() {
  if (typeof document === 'undefined') return;
  const rituals = document.querySelectorAll('#nbpRitual');
  if (!rituals.length) return;
  // 保留最新渲染的一个，移除旧的
  const latest = rituals[rituals.length - 1];
  rituals.forEach(el => { if (el !== latest) el.remove(); });
  if (window.__nbpRitualUnlocked) {
    latest.style.display = 'none';
    return;
  }
  if (latest.parentElement !== document.body) {
    document.body.appendChild(latest);
  }
}

export function refreshParallaxReport() {
  syncNbpRitualPortal();
  const scroller = document.getElementById('p2Scroll');
  if (scroller) {
    _state.targetScroll = scroller.scrollTop;
    _state.smoothScroll = scroller.scrollTop;
  }
  if (!_state.active) {
    mountParallaxReportEngine();
  }
}

export function scrollToNbpChapter(id) {
  const el = document.getElementById(id);
  const scroller = document.getElementById('p2Scroll');
  if (!el || !scroller) return;
  const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
  scroller.scrollTo({ top, behavior: 'smooth' });
}

export function nudgeNbpGallery(dir) {
  _state.galleryManualOffset = clamp(_state.galleryManualOffset + dir * 280, -640, 640);
}

export function openNbpLightbox(bg, fg, title, desc) {
  const lb = document.getElementById('nbpLightbox');
  if (!lb) return;
  const lbBg = document.getElementById('nbpLbBg');
  const lbFg = document.getElementById('nbpLbFg');
  const lbT = document.getElementById('nbpLbTitle');
  const lbD = document.getElementById('nbpLbDesc');
  if (lbBg) lbBg.src = bg || '';
  if (lbFg) {
    if (fg) {
      lbFg.src = fg;
      lbFg.style.display = 'block';
    } else {
      lbFg.style.display = 'none';
    }
  }
  if (lbT) lbT.textContent = title || '';
  if (lbD) lbD.textContent = desc || '';
  lb.classList.add('open');
}

export function closeNbpLightbox() {
  const lb = document.getElementById('nbpLightbox');
  if (lb) lb.classList.remove('open');
}


export function unlockNbpRitual() {
  if (typeof window !== 'undefined') window.__nbpRitualUnlocked = true;
  document.querySelectorAll('#nbpRitual').forEach(ritual => {
    ritual.classList.add('is-opening');
    setTimeout(() => {
      ritual.remove();
    }, 760);
  });
  document.body.classList.remove('nbp-ritual-locked');
  document.body.classList.add('nbp-ritual-opened');
  requestAnimationFrame(() => {
    refreshParallaxReport();
  });
}

if (typeof window !== 'undefined') {
  window.unlockNbpRitual = unlockNbpRitual;
}
