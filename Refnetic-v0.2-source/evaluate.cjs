// Run with node evaluate.cjs from any directory.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const {predict,physics,advance,trial,choose}=vm.runInNewContext(
  read('weights.js')+'\n'+read('engine.js')+'\n;({predict,physics,advance,trial,choose})');
const easy={mass:.4,mu:.6,cap:8,pull:2};
assert.equal(advance({v:0,d:0},-10).v,0);
assert.equal(trial(easy,'Refnetic').status,'Held');
assert.equal(trial({...easy,cap:4},'Fixed').status,'Crushed');
assert.equal(trial({...easy,mass:.95,mu:.2,cap:4},'Refnetic').status,'Dropped');
assert(Math.abs(predict(easy,5,2)-physics(easy,5,2))<1);
const {cases,uniform}=require('./scenes.cjs');
let mae=0;
for(const p of cases){
  const f=uniform(0,12);
  mae+=Math.abs(predict(p,f,p.pull)-physics(p,f,p.pull));
}
console.log('JS acceleration MAE',mae/cases.length);
const feasible=cases.filter(p=>physics(p,p.cap,p.pull)<=0);
console.log('Peak load sustainable:',feasible.length,'of',cases.length);
for(const mode of ['Fixed','Reactive','Refnetic','Analytic']){
  const stats={Held:0,Dropped:0,Crushed:0};
  let sum=0,ok=0;
  for(const p of cases){
    const r=trial(p,mode);
    stats[r.status]++;
    if(mode!=='Fixed')assert(r.frames.every(s=>s.f<=p.cap));
    if(r.status==='Held'){
      sum+=r.mean;
      if(feasible.includes(p))ok++;
    }
  }
  console.log(mode,stats,'mean N on holds',(sum/stats.Held).toFixed(3),'held among sustainable',ok);
}
for(const p of [{mass:.55,mu:.5,cap:9,pull:3},{mass:.35,mu:.65,cap:4,pull:1},{mass:.8,mu:.3,cap:8,pull:3}]){
  console.log(p,['Fixed','Reactive','Refnetic','Analytic'].map(m=>trial(p,m).status));
}
