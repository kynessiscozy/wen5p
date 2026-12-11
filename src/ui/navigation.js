import { KB } from '../ai/kb.js';

let lastEasternSec = 's-ming';
let lastWesternSec = 's-ming';

const TOP_TAB_TITLES = {
  report: '全景报告',
  tools: '实用工具',
};

function syncTopSubBars(activeTabKey) {
  const mingBar = document.getElementById('topSubMingli');
  const xingBar = document.getElementById('topSubXingxiang');
  const titleEl = document.getElementById('p2TopTabTitle');
  if (titleEl) {
    const label = TOP_TAB_TITLES[activeTabKey] || '';
    titleEl.textContent = label;
    titleEl.style.display = label ? 'flex' : 'none';
    titleEl.classList.toggle('is-visible', !!label);
  }
  if (mingBar) {
    const showMing = activeTabKey === 'mingli';
    mingBar.style.display = showMing ? 'flex' : 'none';
    mingBar.classList.toggle('is-visible', showMing);
    mingBar.querySelectorAll('.mode-top-switch').forEach(btn => {
      const on = btn.dataset.sec === lastEasternSec;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  if (xingBar) {
    const showXing = activeTabKey === 'xingxiang';
    xingBar.style.display = showXing ? 'flex' : 'none';
    xingBar.classList.toggle('is-visible', showXing);
    xingBar.querySelectorAll('.mode-top-switch').forEach(btn => {
      const on = btn.dataset.sec === lastWesternSec;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
}

function activateSection(secId) {
  const targetSec = document.getElementById(secId);
  if (targetSec) {
    targetSec.querySelectorAll('.glass').forEach(c => {
      c.style.animation = 'none';
      void c.offsetWidth;
      c.style.animation = '';
    });
  }
  document.querySelectorAll('.sec').forEach(s => s.classList.remove('active'));
  if (targetSec) targetSec.classList.add('active');

  document.body.classList.toggle('report-tab-active', secId === 's-report');
  if (secId !== 's-report') {
    document.body.classList.remove('nbp-ritual-locked');
  }
  const sc = document.getElementById('p2Scroll');
  if (sc) sc.scrollTop = 0;

  if (secId === 's-report' && typeof window.TJRefreshParallaxReport === 'function') {
    requestAnimationFrame(() => window.TJRefreshParallaxReport());
  }
  if (secId === 's-ming' || secId === 's-yun') {
    requestAnimationFrame(() => {
      document.querySelectorAll('.wxf,.ff').forEach(bar => {
        bar.style.width = '0%';
        setTimeout(() => { bar.style.width = bar.dataset.w; }, 50);
      });
    });
  }
  if (secId === 's-yun') {
    requestAnimationFrame(() => {
      const cv = document.getElementById('cvC');
      if (cv && cv._data && typeof window.drawCurve === 'function') {
        window.drawCurve(cv._data, cv._dys, cv._age);
      }
      const tl = document.getElementById('daYunTl');
      if (tl) {
        const cu = tl.querySelector('.ti.cu');
        if (cu) {
          setTimeout(() => cu.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }), 100);
        }
      }
    });
  }
}

export function switchSubTab(sysMode, secId, btnEl) {
  const isWestern = sysMode === 'western';
  const mode = isWestern ? 'western' : 'eastern';
  const targetTabKey = isWestern ? 'xingxiang' : 'mingli';

  if (isWestern) lastWesternSec = secId;
  else lastEasternSec = secId;

  // 确保底部对应主 TAB 为激活状态
  const dockTab = document.querySelector(`.tab-item[data-tab="${targetTabKey}"]`);
  if (dockTab && !dockTab.classList.contains('active')) {
    document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active', 'tab-pop'));
    dockTab.classList.add('active');
    if (typeof moveTabIndicator === 'function') moveTabIndicator(dockTab);
  }

  if (typeof window.setSystemMode === 'function') {
    window.setSystemMode(mode);
  } else {
    document.body.setAttribute('data-system-mode', mode);
    document.documentElement.setAttribute('data-system-mode', mode);
  }

  syncTopSubBars(targetTabKey);
  if (btnEl && btnEl.parentElement) {
    btnEl.parentElement.querySelectorAll('.mode-top-switch').forEach(b => {
      const on = b === btnEl;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  activateSection(secId);
  if (typeof window.TJBuildSectionTabs === 'function') {
    requestAnimationFrame(() => window.TJBuildSectionTabs());
  }
}

export function jumpTo(secId, cardKey) {
  if (typeof window.closeAsk === 'function') window.closeAsk();
  let subKey = null, routeCard = cardKey;
  if (cardKey && KB && KB.routes && KB.routes[cardKey]) {
    const r = KB.routes[cardKey];
    if (!secId) secId = r.sec;
    if (r.sub) subKey = r.sub;
    routeCard = r.card;
  }

  // 切换到对应主 TAB / 顶栏子分区
  if (secId === 's-ming' || secId === 's-yun' || secId === 's-rel') {
    const curMode = document.body.getAttribute('data-system-mode') === 'western' ? 'western' : 'eastern';
    switchSubTab(curMode, secId);
  } else {
    const tab = document.querySelector('.tab-item[data-sec="' + secId + '"]');
    if (tab && !tab.classList.contains('active')) tab.click();
  }

  cardKey = routeCard;
  setTimeout(() => {
    let el = null;
    if (cardKey) el = document.querySelector('[data-card="' + cardKey + '"]');
    if (!el) el = document.getElementById(secId);
    if (!el) return;

    const yunPane = el.closest && el.closest('.yun-pane');
    if (yunPane && typeof window.TJActivateYunTab === 'function') window.TJActivateYunTab(yunPane.dataset.yun);

    const secPane = el.closest && el.closest('.ming-pane,.rel-pane');
    if (secPane) {
      const paneKey = secPane.dataset.ming || secPane.dataset.rel;
      if (paneKey && typeof window.TJActivateMingTab === 'function') {
        if (secPane.dataset.ming) window.TJActivateMingTab(paneKey);
        else window.TJActivateRelTab(paneKey);
      }
    }

    const structurePane = el.closest && el.closest('.structure-pane');
    if (structurePane) {
      const structure = structurePane.closest('.master-structure');
      const structureTab = structure && structure.querySelector('.structure-tab[data-structure="' + structurePane.dataset.structure + '"]');
      if (structureTab && typeof window.switchStructureTab === 'function') window.switchStructureTab(structureTab);
    }

    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('tj-flash');
    setTimeout(() => el.classList.remove('tj-flash'), 1800);

    if (subKey) {
      const sub = el.querySelector('.focus-tab[data-sub="' + subKey + '"]');
      if (sub) sub.click();
    }
    if (el.classList.contains('collapsed')) el.classList.remove('collapsed');
  }, 280);
}

export function applyTheme(yongShen) {
  document.documentElement.setAttribute('data-yongshen', yongShen || '土');
}

export function showPage2() {
  document.body.classList.add('report-active');
  document.body.classList.remove('nbp-ritual-opened');
  if (!window.__nbpRitualUnlocked) {
    document.body.classList.add('nbp-ritual-locked');
  }
  document.getElementById('page1').classList.add('hidden');
  const p2 = document.getElementById('page2');
  p2.classList.remove('hidden');
  p2.classList.add('active');
  document.getElementById('tabBar').classList.add('show');
  document.getElementById('p2Scroll').scrollTop = 0;
  if (typeof window.resetGlossaryState === 'function') window.resetGlossaryState();
  requestAnimationFrame(() => {
    if (typeof window._rebindTilt === 'function') window._rebindTilt();
    if (typeof window._injectCardToggles === 'function') window._injectCardToggles();
    const activeTab = document.querySelector('.tab-item.active') || document.querySelector('.tab-item[data-tab="report"]');
    if (activeTab) {
      switchTab(activeTab);
    }
  });
}

export function goBack() {
  document.body.classList.remove('report-active', 'report-tab-active', 'nbp-ritual-locked', 'nbp-ritual-opened');
  window.__nbpRitualUnlocked = false;
  document.querySelectorAll('#nbpRitual').forEach(el => el.remove());
  applyTheme('土');
  ['page2'].forEach(id => {
    document.getElementById(id).classList.remove('active');
    document.getElementById(id).classList.add('hidden');
  });
  document.getElementById('page1').classList.remove('hidden');
  document.getElementById('tabBar').classList.remove('show');
  document.getElementById('lgPanel').classList.remove('open');
  syncTopSubBars('');
}

export function scrollToForm() {
  document.getElementById('formCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

export function switchTab(el) {
  if (!el) return;
  document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active', 'tab-pop'));
  el.classList.add('active');
  if (typeof moveTabIndicator === 'function') moveTabIndicator(el);

  void el.offsetWidth;
  el.classList.add('tab-pop');
  el.addEventListener('animationend', () => el.classList.remove('tab-pop'), { once: true });

  const tabKey = el.dataset.tab || '';
  if (tabKey === 'mingli') {
    if (typeof window.setSystemMode === 'function') window.setSystemMode('eastern');
    syncTopSubBars('mingli');
    activateSection(lastEasternSec);
    return;
  }
  if (tabKey === 'xingxiang') {
    if (typeof window.setSystemMode === 'function') window.setSystemMode('western');
    syncTopSubBars('xingxiang');
    activateSection(lastWesternSec);
    return;
  }

  // 报告 / 工具：隐藏顶栏胶囊切换器
  if (tabKey === 'report' && typeof window.setSystemMode === 'function') {
    window.setSystemMode('eastern');
  }
  syncTopSubBars(tabKey);
  const secId = el.dataset.sec || 's-report';
  activateSection(secId);
}

export function setGlassMode(mode) {
  document.body.setAttribute('data-glass', mode);
  try { localStorage.setItem('tj_glass_mode', mode); } catch (e) {}
  document.querySelectorAll('.lg-opt').forEach(o => o.classList.toggle('active', o.dataset.mode === mode));
  const fab = document.getElementById('lgFab');
  if (fab) fab.classList.toggle('active', mode !== 'standard');
}

export function toggleLgPanel() {
  document.getElementById('lgPanel').classList.toggle('open');
}

export function moveTabIndicator(el) {
  const ind = document.getElementById('tabIndicator');
  const wrap = document.getElementById('tabBar') && document.getElementById('tabBar').querySelector('.tab-bar-inner');
  if (!ind || !wrap || !el) return;
  const wr = wrap.getBoundingClientRect(), er = el.getBoundingClientRect();
  ind.style.width = er.width + 'px';
  ind.style.transform = 'translateX(' + (er.left - wr.left) + 'px)';
  ind.classList.add('ready');
}

export function initNavigationUI() {
  document.addEventListener('click', function (e) {
    const panel = document.getElementById('lgPanel'), fab = document.getElementById('lgFab');
    if (panel && panel.classList.contains('open') && !panel.contains(e.target) && e.target !== fab) {
      panel.classList.remove('open');
    }
  });
  window.addEventListener('resize', function () {
    const a = document.querySelector('.tab-item.active');
    if (a) moveTabIndicator(a);
  });
  let mode = 'standard';
  try { mode = localStorage.getItem('tj_glass_mode') || 'standard'; } catch (e) {}
  setGlassMode(mode);
}
