// UI adapter. All trials use the unchanged v0.1 inference and physics loop.
const $=id=>document.getElementById(id);
const presets=[
  [.55,.50,9,3,'Watch the force rise as the pull begins at one second.'],
  [.35,.65,4,1,'Try Fixed. Five newtons exceeds this block’s crush limit.'],
  [.80,.30,8,3,'Even the maximum safe force cannot stop a drop.'],
  [.55,.50,8,2.64,'The block slides during the pull and stops before the drop limit.']
];
const modes=['Refnetic','Reactive','Fixed','Analytic'];
const fields=[['mass','Mass',.15,.95,.01,'kg'],['mu','Friction',.2,.9,.01,''],['cap','Crush limit',3,12,.25,'N'],['pull','Downward pull',0,4,.01,'N']];
let p,runs,current,idx=0,playing=false,raf,start,showVectors=true;
const lab=createLab($('robot')),mint='#7ef4bb';
function overlay(){
  const canvas=$('vectors'),w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h||!current)return;
  const ratio=Math.min(window.devicePixelRatio||1,2);
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  const g=canvas.getContext('2d');g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,w,h);
  if(!showVectors)return;
  const s=current.frames[idx],compact=w<580;
  function line(x,y,X,Y,c,size){
    g.strokeStyle=c;g.lineWidth=size;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
  }
  function arrow(x,y,X,Y,c,size){
    const a=Math.atan2(Y-y,X-x);
    g.save();g.translate(X,Y);g.rotate(a);
    const b=6+size;
    line(x===X&&y===Y?0:-Math.hypot(X-x,Y-y),0,-b,0,c,size);
    g.beginPath();g.moveTo(0,0);g.lineTo(-b*1.5,-b*.65);g.lineTo(-b*1.5,b*.65);g.fillStyle=c;g.fill();g.restore();
  }
  function tag(text,x,y,c){
    g.font='600 '+(compact?13:17)+'px Segoe UI,Arial';
    const half=g.measureText(text).width/2+9;
    x=Math.max(half+4,Math.min(w-half-4,x));y=Math.max(19,Math.min(h-19,y));
    g.fillStyle='#0d141ce8';g.fillRect(x-half,y-16,half*2,32);
    g.textAlign='center';g.textBaseline='middle';g.fillStyle=c;g.fillText(text,x,y);
  }
  const center=lab.anchor([0,1.6,0]);
  let label;
  for(const side of [-1,1]){
    const a=lab.anchor([side*.99,1.6,0]),b=lab.anchor([side*(1.38+.043*s.f),1.6,0]);
    if(Math.abs(a[0]-center[0])>14)arrow(...b,...a,mint,2+s.f*.34);
    if(!label||label[0]<a[0])label=a;
  }
  const lx=label[0]+(compact?16:74),ly=label[1]-(compact?49:67);
  line(label[0],label[1]-12,lx,ly,'#ccdbe1',1.3);
  tag(s.f.toFixed(2)+' N',lx,ly,mint);
  const [x,y]=lab.anchor([0,1-s.d*1.18/.08,0]);
  if(s.pull>0){
    const end=y+Math.min(52,20+7*s.pull);
    arrow(x,y+2,x,end,'#ffaf50',3);
    tag('+'+Number(s.pull.toFixed(2))+' N',x+49,end-7,'#ffb35b');
  }
}
lab.watch(overlay);
$('home').onclick=$('labTab').onclick=lab.reset;$('front').onclick=lab.front;
$('plus').onclick=()=>lab.zoomBy(1.18);$('minus').onclick=()=>lab.zoomBy(1/1.18);
$('arrows').onclick=()=>{showVectors=!showVectors;$('arrows').setAttribute('aria-pressed',String(showVectors));overlay()};
for(const [id,name,lo,hi,step] of fields){
  $('settings').insertAdjacentHTML('beforeend','<label for="'+id+'">'+name+'<output id="'+id+'Val"></output><input class="range" id="'+id+'" type="range" min="'+lo+'" max="'+hi+'" step="'+step+'"></label>');
  $(id).oninput=()=>{$('scene').selectedIndex=4;refresh()};
}
function preset(){
  const vals=presets[$('scene').selectedIndex];
  fields.forEach(([id],i)=>$(id).value=vals[i]);refresh();
}
function stop(){playing=false;cancelAnimationFrame(raf)}
function refresh(){
  stop();p={};
  for(const [id,,lo,hi,,unit] of fields){
    const value=p[id]=Number($(id).value);
    $(id+'Val').textContent=value.toFixed(2)+' '+unit;
    $(id).style.setProperty('--fill',100*(value-lo)/(hi-lo)+'%');
  }
  runs=Object.fromEntries(modes.map(mode=>[mode,trial(p,mode)]));
  selectMode();
}
function selectMode(){
  stop();current=runs[$('mode').value];
  const y=f=>76-76*f/12;
  $('trace').setAttribute('points',current.frames.map((s,i)=>6*i+','+y(s.f)+' '+6*(i+1)+','+y(s.f)).join(' '));
  $('capLine').setAttribute('d','M0 '+y(p.cap)+'h900');
  draw(0);
}
function draw(n){
  idx=Math.min(current.frames.length-1,Math.max(0,n));
  const s=current.frames[idx],end=idx===current.frames.length-1;
  $('state').textContent=end?current.status+(current.status==='Dropped'?' · 45 mm exceeded':current.status==='Crushed'?' · force over limit':' · 3 seconds'):
    playing?(s.pull?'Pull applied':'Running'):idx?'Paused':'Ready · first step';
  $('state').style.color=end&&current.status!=='Held'?'#ffb35b':mint;
  $('force').textContent=s.f.toFixed(2)+' N';$('slip').textContent=(1000*s.d).toFixed(1)+' mm';
  $('future').textContent=(1000*s.forecast).toFixed(1)+' mm';
  $('time').textContent=s.t.toFixed(2)+' s';$('cursor').setAttribute('d','M'+6*(idx+1)+' 0v76');
  $('seek').value=idx;$('play').textContent=playing?'Ⅱ':'▶';
  $('prev').disabled=idx===0;$('next').disabled=end;
  $('run').textContent=playing?'Ⅱ  Pause':end?'↻  Run again':idx?'▶  Resume':'▶  Run trial';
  lab.paint(s);overlay();
}
function tick(now){
  const i=Math.floor((now-start)*Number($('speed').value)/(1000*dt));
  if(i>=current.frames.length-1)stop();
  if(i!==idx||!playing)draw(i);
  if(playing)raf=requestAnimationFrame(tick);
}
function toggle(){
  if(playing){stop();draw(idx);return}
  if(idx===current.frames.length-1)idx=0;
  if(current.frames.length===1){draw(0);return}
  start=performance.now()-idx*1000*dt/Number($('speed').value);
  playing=true;draw(idx);raf=requestAnimationFrame(tick);
}
$('run').onclick=$('play').onclick=toggle;
$('speed').onchange=()=>{if(playing)start=performance.now()-idx*1000*dt/Number($('speed').value)};
$('seek').oninput=()=>{stop();draw(+$('seek').value)};
$('prev').onclick=()=>{stop();draw(idx-1)};$('next').onclick=()=>{stop();draw(idx+1)};
$('scene').onchange=preset;$('mode').onchange=selectMode;
function panel(title,html){
  stop();draw(idx);$('panelTitle').textContent=title;$('panelBody').innerHTML=html;$('panel').showModal();
}
$('experiments').onclick=()=>{
  panel('Experiments',presets.map((a,i)=>'<button class="card" data-scene="'+i+'">'+$('scene').options[i].text+'<small>'+a[4]+'</small></button>').join('')+
    '<p>Each experiment starts with Refnetic AI. The 3D arm visualizes vertical slip only. The model receives known mass, friction and the current pull. The forecast assumes 120 ms of unchanged grip and load.</p>');
  for(const el of document.querySelectorAll('[data-scene]'))el.onclick=()=>{
    $('panel').close();$('mode').selectedIndex=0;$('scene').selectedIndex=+el.dataset.scene;preset();toggle();
  };
};
$('compare').onclick=()=>{
  const need=(p.mass*9.81+p.pull)/(2*p.mu);
  panel('Compare controllers','<p>Same object, same pull, four complete trials. Select a controller to replay.</p>'+
  '<div class="scroll"><table><thead><tr><th>Controller</th><th>Result</th><th>Mean force</th><th>Slip</th><th>Time</th></tr></thead><tbody>'+
  modes.map(m=>{
    const r=runs[m],s=r.frames[r.frames.length-1];
    return '<tr class="'+(m===$('mode').value?'active':'')+'"><td><button data-mode="'+m+'">'+m+'</button></td><td>'+r.status+'</td><td>'+r.mean.toFixed(2)+' N</td><td>'+(s.d*1000).toFixed(1)+' mm</td><td>'+s.t.toFixed(2)+' s</td></tr>';
  }).join('')+'</tbody></table></div><p>Steady support during the pull requires '+need.toFixed(2)+' N per jaw. The crush limit is '+p.cap.toFixed(2)+' N.</p>'+
  '<p>Refnetic estimates acceleration with a trained neural network. Analytic uses the exact equation. Reactive tightens after slip. Fixed applies 5 N throughout.</p><div class="foot"><small>50 steps per second · 45 mm drop threshold</small><button id="csv">Export CSV</button></div>');
  $('csv').onclick=exportData;
  for(const el of document.querySelectorAll('[data-mode]'))el.onclick=()=>{
    $('panel').close();$('mode').value=el.dataset.mode;selectMode();toggle();
  };
};
function exportData(){
  const rows=['controller,mass_kg,mu,cap_N,extra_pull_N,time_s,grip_N,pull_N,slip_m,speed_m_s,forecast_120ms_m,outcome'];
  for(const m of modes)for(const s of runs[m].frames)
    rows.push([m,p.mass,p.mu,p.cap,p.pull,s.t,s.f,s.pull,s.d,s.v,s.forecast,runs[m].status].join(','));
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'}));
  a.download='refnetic-3d.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
preset();