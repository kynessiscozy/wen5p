/* ============================================================
   onboarding.js · 全局性新手指引与全景通识系统 (Global Novice Guide)
   ------------------------------------------------------------
   永久可用、全景沉浸式的「问问大师 V5.0」新手指引中心：
     1. 全局导览：五栏底部导航（报告/命理/问问大师/星相/工具）与日历模式
     2. 东方命理怎么看：四步极速读懂四柱八字、五行喜用、大运流年与十神
     3. 西方星相怎么看：三核本我、星盘徽章、十大星曜相位、生命灵数与 3D 剧场
     4. 核心术语词典：东西方核心概念通俗速查
     5. 常见疑问 FAQ：时辰校准、理性认知、隐私与日历/AI 使用说明
   ============================================================ */

import { getWesternSvgIcon } from './render/western-view.js';

let activeGuideTab = 'tour'; // 'tour' | 'eastern' | 'western' | 'glossary' | 'faq'

export function openNoviceGuide(initialTab = 'tour') {
  activeGuideTab = initialTab || 'tour';
  let modal = document.getElementById('noviceGuideModal');

  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'noviceGuideModal';
    modal.className = 'ng-modal';
    modal.innerHTML = `
      <div class="ng-backdrop" onclick="closeNoviceGuide()"></div>
      <div class="ng-sheet" role="dialog" aria-modal="true" aria-label="新手指引与使用指南">
        <div class="ng-header">
          <div class="ng-header-title-wrap">
            <h2 class="ng-header-title">✦ 问问大师 · 新手指引</h2>
            <p class="ng-header-sub">V5.0 · 全景报告 ｜ 东方命理 ｜ 西方星相 ｜ 日历与 AI 助手</p>
          </div>
          <button class="ng-close-btn" onclick="closeNoviceGuide()" type="button" aria-label="关闭指引">×</button>
        </div>

        <div class="ng-tabs-bar" role="tablist">
          <button class="ng-tab-btn active" data-tab="tour" onclick="switchNoviceGuideTab('tour')" role="tab">
            ${getWesternSvgIcon('sparkle', 15)} 全局导览
          </button>
          <button class="ng-tab-btn" data-tab="eastern" onclick="switchNoviceGuideTab('eastern')" role="tab">
            ${getWesternSvgIcon('astrolabe', 15)} 东方命理怎么看
          </button>
          <button class="ng-tab-btn" data-tab="western" onclick="switchNoviceGuideTab('western')" role="tab">
            ${getWesternSvgIcon('sun', 15)} 西方星相怎么看
          </button>
          <button class="ng-tab-btn" data-tab="glossary" onclick="switchNoviceGuideTab('glossary')" role="tab">
            ${getWesternSvgIcon('book', 15)} 核心术语词典
          </button>
          <button class="ng-tab-btn" data-tab="faq" onclick="switchNoviceGuideTab('faq')" role="tab">
            ${getWesternSvgIcon('idea', 15)} 常见疑问 FAQ
          </button>
        </div>

        <div class="ng-body" id="ngBodyContent"></div>

        <div class="ng-footer">
          <button class="ng-act-btn primary" type="button" onclick="closeNoviceGuide(); window.TJOpenForm && window.TJOpenForm();">
            ${getWesternSvgIcon('star', 15)} 立即填写出生信息
          </button>
          <button class="ng-act-btn ghost" type="button" onclick="closeNoviceGuide();">
            我已知晓
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  modal.classList.add('open');
  renderNoviceGuideTabContent(activeGuideTab);
}

export function closeNoviceGuide() {
  const modal = document.getElementById('noviceGuideModal');
  if (modal) modal.classList.remove('open');
}

export function switchNoviceGuideTab(tabKey) {
  activeGuideTab = tabKey;
  const modal = document.getElementById('noviceGuideModal');
  if (!modal) return;

  modal.querySelectorAll('.ng-tab-btn').forEach(btn => {
    const t = btn.dataset?.tab || btn.getAttribute?.('data-tab');
    btn.classList.toggle('active', t === tabKey);
  });

  renderNoviceGuideTabContent(tabKey);
}

function renderNoviceGuideTabContent(tabKey) {
  const container = document.getElementById('ngBodyContent');
  if (!container) return;

  let H = '';

  switch (tabKey) {
    case 'tour':
      H = `
        <div class="ng-section-hero">
          <div class="ng-kicker">${getWesternSvgIcon('sparkle', 14)} 欢迎探索问问大师 V5.0</div>
          <h3 class="ng-title">五栏全景架构，融汇东西方智慧与现代 AI</h3>
          <p class="ng-desc">问问大师不是宿命断言工具，而是帮助你觉察性格倾向、把握阶段节奏、把复杂念头拆解为具体行动的个人反思罗盘。</p>
        </div>

        <div class="ng-cards-grid">
          <div class="ng-card">
            <div class="ng-card-hd">
              <span class="ng-card-icon">${getWesternSvgIcon('book', 20)}</span>
              <b>1. 报告 · 沉浸式全景长卷</b>
            </div>
            <p>底部第一栏「报告」以四重 2.5D 视差长卷呈现你的命盘与星盘全貌，串联核心格局、气场能量、横向意象画卷与年度锦囊，并支持一键导出高清长图。</p>
          </div>

          <div class="ng-card">
            <div class="ng-card-hd">
              <span class="ng-card-icon">${getWesternSvgIcon('astrolabe', 20)}</span>
              <b>2. 命理 · 东方四柱与三式</b>
            </div>
            <p>点击底部「命理」，通过顶栏胶囊在「命盘 / 运势 / 关系」间自由切换：完整呈现四柱八字、五行喜用、十神格局、紫微/奇门/梅花参判、大运流年与双人合盘。</p>
          </div>

          <div class="ng-card">
            <div class="ng-card-hd">
              <span class="ng-card-icon">${getWesternSvgIcon('sparkle', 20)}</span>
              <b>3. 问问大师 · 中央 AI 光球</b>
            </div>
            <p>点击底部中央悬浮光球即可呼出 AI 助手，支持按「东方命理」或「西方星相」依据展开多轮追问，围绕事业、关系、择机与情绪困惑给出结构化建议。</p>
          </div>

          <div class="ng-card">
            <div class="ng-card-hd">
              <span class="ng-card-icon">${getWesternSvgIcon('sun', 20)}</span>
              <b>4. 星相 · 占星、星座与灵数</b>
            </div>
            <p>点击底部「星相」，通过顶栏胶囊切换「占星术 / 星座全览 / 生命灵术」：畅游 Three.js 3D 星象剧场，查看高定星盘徽章、十大星曜相位与毕达哥拉斯灵数九宫。</p>
          </div>

          <div class="ng-card">
            <div class="ng-card-hd">
              <span class="ng-card-icon">${getWesternSvgIcon('geometry', 20)}</span>
              <b>5. 工具与全屏日历模式</b>
            </div>
            <p>底部「工具」汇聚塔罗、MBTI、事业测评、择日、起名、摇签、答案之书与 PDF 导出；点击首页或顶栏右上角日历按钮，还可随时进入全屏流日日历记录心情与待办。</p>
          </div>
        </div>

        <div class="ng-section-hero">
          <div class="ng-kicker">${getWesternSvgIcon('star', 14)} 30 秒上手路径</div>
          <h3 class="ng-title">填一次信息 → 浏览全景报告 → 按需深挖</h3>
          <p class="ng-desc">1）首页点击「输入信息」填入公历生日、时间与出生地（可开启真太阳时校准）；2）先在「报告」浏览整体画像，再通过底部「命理 / 星相 / 工具」与中央「问问大师」深入探索；3）所有档案与记录仅存本机，可随时在菜单中备份导出。</p>
        </div>
      `;
      break;

    case 'eastern':
      H = `
        <div class="ng-section-hero">
          <div class="ng-kicker">${getWesternSvgIcon('astrolabe', 14)} 东方命理极速指南</div>
          <h3 class="ng-title">四步读懂你的四柱八字与大运节奏</h3>
          <p class="ng-desc">进入底部「命理」TAB，通过顶栏胶囊依次查看「命盘」「运势」「关系」，按以下四步即可快速抓住核心脉络。</p>
        </div>

        <div class="ng-steps-flow">
          <div class="ng-step-card">
            <div class="step-num">01</div>
            <div class="step-content">
              <h4>第 1 步：认清「日主元神」（我是谁）</h4>
              <p>四柱八字中，<b>日柱的天干（日主）</b>代表你本人的底层气质。例如「甲木」重担当与生长，「丙火」热情外放，「辛金」细腻重质感，「癸水」敏锐善察。先认识日主，就读懂了整张盘的起点。</p>
            </div>
          </div>

          <div class="ng-step-card">
            <div class="step-num">02</div>
            <div class="step-content">
              <h4>第 2 步：看懂「五行平衡」与「喜用神」</h4>
              <p>五行（木火土金水）并非缺什么就盲目补什么，而是看<b>日主强弱与全局流通</b>：偏强宜疏泄克耗以释放能量，偏弱宜生扶涵养以积蓄底气。<b>喜用神</b>即最能帮命局进入高效平衡状态的调节支点。</p>
            </div>
          </div>

          <div class="ng-step-card">
            <div class="step-num">03</div>
            <div class="step-content">
              <h4>第 3 步：切换顶栏「运势」，观察大运与流年</h4>
              <p>命是底盘，运是路况。十年大运决定阶段主题，流年与流月标示当下的窗口期与波动点；逢冲宜主动求变、留出余量，逢合宜推进合作与联结。</p>
            </div>
          </div>

          <div class="ng-step-card">
            <div class="step-num">04</div>
            <div class="step-content">
              <h4>第 4 步：结合「十神」与「关系」落回现实行动</h4>
              <p>正官重规则、七杀重突破、财星重资源、食伤重表达、印星重沉淀。在顶栏切至「关系」还可进行双人合盘，看清彼此相处模式与沟通边界。</p>
            </div>
          </div>
        </div>
      `;
      break;

    case 'western':
      H = `
        <div class="ng-section-hero">
          <div class="ng-kicker">${getWesternSvgIcon('sun', 14)} 西方星相与灵数指南</div>
          <h3 class="ng-title">占星术 · 星座全览 · 生命灵数三维读盘</h3>
          <p class="ng-desc">进入底部「星相」TAB，顶栏胶囊提供「占星术」「星座全览」「生命灵术」三个分区，结合 3D 星象剧场与星盘徽章直观呈现。</p>
        </div>

        <div class="ng-steps-flow">
          <div class="ng-step-card">
            <div class="step-num">01</div>
            <div class="step-content">
              <h4>占星术 · 太阳、月亮与上升三核 (Big Three)</h4>
              <p>
                <b>太阳星座</b>：核心意志、价值追求与自我实现方向；<br>
                <b>月亮星座</b>：内在情绪机制、安全感来源与亲密需求；<br>
                <b>上升星座 (ASC)</b>：对外呈现的第一印象与处事风格。
              </p>
            </div>
          </div>

          <div class="ng-step-card">
            <div class="step-num">02</div>
            <div class="step-content">
              <h4>四象元素、十大星曜与几何相位</h4>
              <p>火、土、风、水四象勾勒你的直觉与行动底色；十大星曜落入十二宫位对应不同人生舞台。<b>三分相 (120°) / 六分相 (60°)</b> 代表顺畅天赋，<b>四分相 (90°) / 对分相 (180°)</b> 代表带来成长张力的突破口。</p>
            </div>
          </div>

          <div class="ng-step-card">
            <div class="step-num">03</div>
            <div class="step-content">
              <h4>星座全览 · 真实星表与黄道天球</h4>
              <p>切至顶栏「星座全览」，可浏览基于真实恒星坐标绘制的十二星座星图，查看各星座元素属性、守护星、能量共振与配对参考。</p>
            </div>
          </div>

          <div class="ng-step-card">
            <div class="step-num">04</div>
            <div class="step-content">
              <h4>生命灵术 · 主命数与 9 年周期</h4>
              <p>切至顶栏「生命灵术」，依据阳历生日推算主命数（1–9 及卓越数 11/22/33）与 3×3 灵数九宫连线，并结合 9 年个人流年周期把握年度发力重点。</p>
            </div>
          </div>

          <div class="ng-step-card">
            <div class="step-num">05</div>
            <div class="step-content">
              <h4>互动 3D 星象剧场</h4>
              <p>在星相各分区顶部的 3D 画布中，可<b>按住拖拽旋转视角、滚轮缩放距离</b>，从立体维度欣赏金色占星罗盘、实时黄道天球与星尘灵数粒子云。</p>
            </div>
          </div>
        </div>
      `;
      break;

    case 'glossary':
      const terms = [
        { name: '日主 / 元神', sys: '东方', desc: '八字日柱的天干，代表命主本人的核心特质与五行属性。' },
        { name: '四柱八字', sys: '东方', desc: '按出生年、月、日、时排出的四组天干地支，合称八字。' },
        { name: '十神', sys: '东方', desc: '由日主与其他干支生克关系衍生的十种心理与社会角色（比劫、食伤、财星、官杀、印星）。' },
        { name: '喜用神', sys: '东方', desc: '命局中最利于平衡五行强弱、疏通气流的关键调节能量。' },
        { name: '大运与流年', sys: '东方', desc: '大运主管十年阶段主线，流年与流日反映当年、当日的外部节律与互动。' },
        { name: '上升星座 (ASC)', sys: '西方', desc: '出生时刻东方地平线升起的星座，代表外在风度与进入新环境的第一反应。' },
        { name: '天顶 (MC)', sys: '西方', desc: '星盘最高点（第十宫始点），象征事业方向、社会角色与长期抱负。' },
        { name: '相位 (Aspects)', sys: '西方', desc: '行星之间形成的几何夹角（合相 0°、六分 60°、四分 90°、三分 120°、对分 180°）。' },
        { name: '生命主命数', sys: '西方', desc: '阳历出生日期数字累加归约所得的核心原型数（1–9 或 11/22/33）。' },
        { name: '真太阳时', sys: '通识', desc: '按出生地实际地理经度校正北京时间，提升时辰干支与上升星座的计算精度。' },
        { name: '日历流日能量', sys: '通识', desc: '将当日干支与个人命盘用神交叉演算，在日历模式中展示每日节奏基调与宜忌提示。' }
      ];

      H = `
        <div class="ng-section-hero">
          <div class="ng-kicker">${getWesternSvgIcon('book', 14)} 命理与星相速查通识</div>
          <h3 class="ng-title">核心专业术语通俗词典</h3>
          <p class="ng-desc">用清晰、现代的语言拆解常见术语；在报告正文中也可以随时选中术语查看即时释义。</p>
        </div>

        <div class="ng-glossary-grid">
          ${terms.map(t => `
            <div class="ng-glossary-item">
              <div class="term-hd">
                <span class="term-name">${t.name}</span>
                <span class="term-tag ${t.sys === '东方' ? 'east' : t.sys === '西方' ? 'west' : 'common'}">${t.sys}</span>
              </div>
              <p class="term-desc">${t.desc}</p>
            </div>
          `).join('')}
        </div>
      `;
      break;

    case 'faq':
    default:
      const faqs = [
        {
          q: '1. 记不清具体出生时间怎么办？',
          a: '如果只记得大概时段，可填入接近时间并按出生地开启「真太阳时」；如果完全不确定，仍可先查看日柱、五行主气、太阳星座与生命灵数等不依赖时辰的核心维度。'
        },
        {
          q: '2. 看到命盘中的「冲克」「四分相」或低分年份需要焦虑吗？',
          a: '完全不必。问问大师拒绝恐吓式断言——冲克与张力相位往往对应调整结构、跳出惯性的契机。把波动看作提前规划缓冲与节奏的提醒，才是理性使用的方式。'
        },
        {
          q: '3. 东方命理与西方星相该怎么配合看？',
          a: '东方体系擅长刻画时间节律（大运、流年、流日）与现实角色分工；西方体系擅长描摹心理动机、情感需求与内在张力。通过底部「命理」与「星相」对照阅读，视角会更立体。'
        },
        {
          q: '4. 日历模式需要排盘才能用吗？',
          a: '不需要。未排盘时可直接当作纯干支日历使用，查看法定节假日并记录每日心情与待办；随时点击日历顶部「填写信息」提交后，会自动叠加你的个人流日能量与建议。'
        },
        {
          q: '5. 我的生日档案、待办和 AI 对话会被上传保存吗？',
          a: '所有出生档案、日历心情、待办清单与本地自进化记忆均只保存在你的当前设备浏览器中，支持 JSON 导出与一键清空。仅在主动使用在线 AI 对话时发送脱敏后的命盘结构摘要，且可随时切换离线模式。'
        }
      ];

      H = `
        <div class="ng-section-hero">
          <div class="ng-kicker">${getWesternSvgIcon('idea', 14)} 新手解惑与理性认知</div>
          <h3 class="ng-title">最常问的 5 个问题</h3>
          <p class="ng-desc">帮助你用更清醒、从容的心态理解报告、日历与 AI 建议。</p>
        </div>

        <div class="ng-faq-list">
          ${faqs.map(f => `
            <div class="ng-faq-item">
              <h4 class="faq-q">${f.q}</h4>
              <p class="faq-a">${f.a}</p>
            </div>
          `).join('')}
        </div>
      `;
      break;
  }

  container.innerHTML = H;
  container.scrollTop = 0;
}

export function initGlobalNoviceGuide() {
  if (typeof window === 'undefined') return;
  window.openNoviceGuide = openNoviceGuide;
  window.closeNoviceGuide = closeNoviceGuide;
  window.switchNoviceGuideTab = switchNoviceGuideTab;
}

export function initOnboarding() {
  initGlobalNoviceGuide();
}
