// Friction estimation error. Only the controller sees the biased value.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const {cases}=require('./scenes.cjs');
const run=vm.runInNewContext(read('weights.js')+'\n'+read('engine.js')+
  '\n;({choose,advance,physics,limit,steps})');
for(const error of [-.1,0,.1]){
  for(const mode of ['Refnetic','Analytic']){
    let held=0;
    for(const p of cases){
      const estimate={...p,mu:Math.max(.2,Math.min(.9,p.mu*(1+error)))};
      let s={v:0,d:0,f:3};
      const cache=new Map();
      for(let i=0;i<run.steps;i++){
        const pull=i>=50&&i<100?p.pull:0;
        const f=s.v===0&&cache.has(pull)?cache.get(pull):run.choose(estimate,s,pull,mode);
        if(s.v===0)cache.set(pull,f);
        s={...run.advance(s,run.physics(p,f,pull)),f};
        if(s.d>=run.limit)break;
      }
      if(s.d<run.limit)held++;
    }
    console.log(mode,error,held);
  }
}
