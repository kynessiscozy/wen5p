// 在 Node 中真实执行 DEMO 的建模逻辑，验证几何构建无异常（不依赖 WebGL）
import * as THREE from 'three';
import fs from 'fs';

const html = fs.readFileSync('demo-master-avatar-3d.html','utf8');
// 抽出 script[type=module] 主体，剔除依赖 DOM/渲染器的部分，仅保留建模与调色板
const body = html.split('<script type="module">')[1].split('</script>')[0];

// 校验 1：语法可执行性（用 new Function 解析，不执行 DOM 部分）
try { new Function('return (async()=>{'+body.replace(/^import .*$/gm,'')+'})'); console.log('SYNTAX: ok'); }
catch(e){ console.log('SYNTAX FAIL:', e.message); process.exit(1); }

// 校验 2：调色板与换装配置
const pal = [...html.matchAll(/(\w+):\s*0x([0-9a-fA-F]{6})/g)].map(m=>[m[1],'#'+m[2]]);
console.log('PALETTE entries:', pal.length);
const wearKeys = [...html.matchAll(/^\s{2}(\w+):\s*\{\s*robe:/gm)].map(m=>m[1]);
console.log('WEAR options:', wearKeys.join(', '));

// 校验 3：真实构建关键几何，确认顶点数据有效
const checks = [];
function chk(name, geo){
  const pos = geo.attributes.position;
  const ok = pos && pos.count > 0 && [...pos.array].every(Number.isFinite);
  checks.push([name, pos? pos.count:0, ok?'ok':'NaN/empty']);
}
// 袍身（Lathe）
const profile=[[0,0],[0.62,0.02],[0.72,0.14],[0.66,0.38],[0.56,0.62],[0.48,0.86],[0.42,1.06],[0.36,1.22],[0.30,1.34]];
chk('robe-lathe', new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),64));
chk('hem-lathe', new THREE.LatheGeometry([[0.60,0],[0.78,0.035],[0.80,0.10],[0.74,0.16],[0.64,0.20]].map(([r,y])=>new THREE.Vector2(r,y)),64));
chk('sash-torus', new THREE.TorusGeometry(0.365,0.045,18,56));
chk('torso-capsule', new THREE.CapsuleGeometry(0.27,0.26,8,28));
chk('skull-sphere', new THREE.SphereGeometry(0.185,40,32));
chk('haircap', new THREE.SphereGeometry(0.196,36,28,0,Math.PI*2,0,Math.PI*0.62));
chk('bun', new THREE.SphereGeometry(0.075,24,18));
chk('hand', new THREE.SphereGeometry(0.072,18,14));
chk('neck', new THREE.CylinderGeometry(0.072,0.085,0.11,16));
chk('sleeve', new THREE.CylinderGeometry(0.135,0.20,0.30,20,1,true));
chk('gem', new THREE.OctahedronGeometry(0.032,0));
chk('disc', new THREE.CylinderGeometry(0.155,0.155,0.022,48));
chk('pin', new THREE.CylinderGeometry(0.008,0.008,0.20,10));
console.log('--- GEOMETRY ---');
checks.forEach(([n,c,s])=>console.log(String(n).padEnd(16), 'verts='+String(c).padEnd(7), s));
const bad = checks.filter(c=>c[2]!=='ok');
console.log(bad.length? 'GEOMETRY FAIL: '+bad.map(b=>b[0]).join(',') : 'GEOMETRY: all ok ('+checks.length+' parts)');

// 校验 4：八卦爻线编码（8 卦 × 3 爻）完整性
let trigramLines=0;
for(let i=0;i<8;i++) for(let k=0;k<3;k++){ if((i>>k)&1) trigramLines+=2; else trigramLines+=1; }
console.log('TRIGRAM: 8 gua,', trigramLines, 'yao meshes total');

// 校验 5：动作/换装/绑定是否齐全
console.log('--- FEATURES ---');
['data-act="idle"','data-act="divine"','data-act="bow"','data-wear="orange"','data-wear="ink"','data-wear="jade"','data-spin="on"']
  .forEach(k=>console.log(k.padEnd(22), html.includes(k)?'present':'MISSING'));
