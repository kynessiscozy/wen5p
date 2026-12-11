import puppeteer from 'puppeteer';
const URL='https://afec98a9e4eec3cc8.bj10.agentos-app.net';
const b=await puppeteer.launch({headless:'new',executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-setuid-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900});
const errs=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('console',m=>{if(m.type()==='error')errs.push('console:'+m.text());});
await p.goto(URL,{waitUntil:'networkidle0'}); await new Promise(r=>setTimeout(r,600));
// 打开表单并触发推演
await p.click('#homeCtaMain'); await new Promise(r=>setTimeout(r,400));
await p.click('#homeCtaMain');
await p.waitForFunction(()=>!!document.querySelector('.analysis-tabbed'),{timeout:15000});
await p.waitForFunction(()=>{
  const p2=document.getElementById('page2');
  const ld=document.getElementById('ldov');
  const ldHidden=!ld || getComputedStyle(ld).display==='none' || Number(getComputedStyle(ld).opacity)<0.05;
  return p2 && !p2.classList.contains('hidden') && ldHidden && !!document.querySelector('.analysis-tabbed .analysis-tab');
},{timeout:15000});
await new Promise(r=>setTimeout(r,1500));

const dump=await p.evaluate(()=>{
  const wrap=document.querySelector('.analysis-tabbed');
  if(!wrap)return {ok:false,reason:'no .analysis-tabbed'};
  const tabs=[...wrap.querySelectorAll('.analysis-tab')].map(t=>({label:t.textContent,ytab:t.dataset.ytab,active:t.classList.contains('active')}));
  const panes=[...wrap.querySelectorAll('.analysis-pane')].map(pn=>({ytab:pn.dataset.ytab,active:pn.classList.contains('active'),card:pn.querySelector('[data-card]')?.dataset.card||null,visible:getComputedStyle(pn).display!=='none'}));
  const active=wrap.querySelector('.analysis-pane.active');
  const card=active&&active.querySelector('[data-card]');
  return {ok:true,tabs,panes,activeCardTitle:card&&card.querySelector('.card-tt')?.textContent,bodyBeginner:document.body.classList.contains('beginner-mode')};
});
console.log('ANALYSIS TABS:',JSON.stringify(dump,null,1));

// 默认状态截图（合当年）
await p.evaluate(()=>{ const el=document.querySelector('.analysis-tabs'); if(el)el.scrollIntoView({block:'start',behavior:'instant'}); });
await p.screenshot({path:'/root/.codebuddy/artifact/analysis_tabs_default.png'});

// 切换到「当下关注」(reasoning) 验证联动并截图
const sw=await p.evaluate(()=>{
  window.TJActivateAnalysisTab('reasoning');
  const wrap=document.querySelector('.analysis-tabbed');
  const pane=[...wrap.querySelectorAll('.analysis-pane')].find(pn=>pn.dataset.ytab==='reasoning');
  const tab=[...wrap.querySelectorAll('.analysis-tab')].find(t=>t.dataset.ytab==='reasoning');
  const personaPane=[...wrap.querySelectorAll('.analysis-pane')].find(pn=>pn.dataset.ytab==='persona');
  const active=wrap.querySelector('.analysis-pane.active');
  const card=active&&active.querySelector('[data-card]');
  return {reasoningVisible:getComputedStyle(pane).display!=='none', reasoningTabActive:tab.classList.contains('active'), personaHidden:getComputedStyle(personaPane).display==='none', cardInside:pane.querySelector('[data-card]')?.dataset.card, activeCardTitle:card&&card.querySelector('.card-tt')?.textContent};
});
console.log('SWITCH TO 当下关注:',JSON.stringify(sw));
await p.evaluate(()=>{ const el=document.querySelector('.analysis-tabs'); if(el)el.scrollIntoView({block:'start',behavior:'instant'}); });
await new Promise(r=>setTimeout(r,300));
await p.screenshot({path:'/root/.codebuddy/artifact/analysis_tabs_reasoning.png'});
console.log('PAGE ERRORS:',errs.length?errs:'none');
await b.close();
