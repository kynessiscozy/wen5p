import puppeteer from 'puppeteer';
const URL='https://afec98a9e4eec3cc8.bj10.agentos-app.net';
const b=await puppeteer.launch({headless:'new',executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-setuid-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900});
const errs=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('console',m=>{if(m.type()==='error')errs.push('console:'+m.text());});
await p.goto(URL,{waitUntil:'networkidle0'}); await new Promise(r=>setTimeout(r,600));
await p.click('#homeCtaMain'); await new Promise(r=>setTimeout(r,400));
await p.click('#homeCtaMain'); await new Promise(r=>setTimeout(r,2000));
const d=await p.evaluate(()=>{
  const inner=document.getElementById('p2Inner');
  const ming=document.getElementById('s-ming');
  return {
    p2InnerChildren: inner?inner.children.length:'NO p2Inner',
    hasSming: !!ming,
    cards:['structure','persona','three-styles','reasoning'].map(c=>!!(ming&&ming.querySelector('[data-card="'+c+'"]'))),
    formOpen: document.getElementById('formModal')?.classList.contains('open'),
    page2Hidden: document.getElementById('page2')?.classList.contains('hidden'),
    bodyClass: document.body.className,
  };
});
console.log('DIAG:',JSON.stringify(d,null,1));
console.log('ERRORS:',errs.length?errs:'none');
await b.close();
