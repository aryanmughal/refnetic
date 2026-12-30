// SI units. Downward is positive. Force is normal force PER jaw.
const dt=.02, limit=.045, steps=150;
function predict(p,f,pull){
  let x=[p.mass,p.mu,f,pull].map((v,i)=>(v-model.mean[i])/model.scale[i]);
  for(let l=0;l<model.w.length;l++){
    const y=model.b[l].slice();
    for(let i=0;i<x.length;i++){
      const row=model.w[l][i];
      for(let j=0;j<y.length;j++) y[j]+=row[j]*x[i];
    }
    x=l===model.w.length-1?y:y.map(v=>Math.max(0,v));
  }
  return x[0];
}
function physics(p,f,pull){
  return 9.81+(pull-2*p.mu*f)/p.mass;
}
function advance(s,a){
  const v=Math.max(0,s.v+dt*a);
  return {v,d:s.d+dt*v};
}
function choose(p,s,pull,mode){
  if(mode==='Fixed')return 5;
  if(mode==='Reactive')return Math.min(p.cap,Math.max(0,s.f+(s.v>.001?1:0)));
  // Scan in ascending effort order. The analytic reference has the same inputs.
  for(let i=1;i<=Math.round(4*p.cap);i++){
    const f=i/4;
    const a=mode==='Analytic'?physics(p,f,pull):predict(p,f,pull);
    if(a<=-.5-s.v/.12)return f;
  }
  return p.cap;
}
function trial(p,mode){
  let s={v:0,d:0,f:Math.min(3,p.cap)},status='Held',sum=0;
  const frames=[],cache=new Map();
  for(let i=0;i<steps;i++){
    const pull=i>=50&&i<100?p.pull:0;
    let f;
    if(s.v===0&&cache.has(pull))f=cache.get(pull);
    else{
      f=choose(p,s,pull,mode);
      if(s.v===0&&mode!=='Reactive')cache.set(pull,f);
    }
    let future=s;
    const a=predict(p,f,pull);
    for(let j=0;j<6;j++)future=advance(future,a);
    s={...advance(s,physics(p,f,pull)),f};
    sum+=f;
    frames.push({...s,pull,forecast:future.d,t:(i+1)*dt});
    if(f>p.cap){status='Crushed';break}
    if(s.d>=limit){status='Dropped';break}
  }
  return {frames,status,mean:sum/frames.length};
}
