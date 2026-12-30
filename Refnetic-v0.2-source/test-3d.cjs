// Node.js smoke tests for model parity, projection, controls and the offline build.
// The canvas/DOM doubles below do not test browser layout or pointer capture.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8').replaceAll('\r\n','\n');
const page=read('Refnetic-3D.html');
for(const script of ['engine.js','weights.js','renderer.js','lab.js']){
  assert(page.includes(read(script).trim()),script+' needs rebundling');
}
const elements={}, handlers=new Map();
let pixels,callback,down=false,dialogOpen=false;
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData:m=>pixels=Buffer.from(m.data),measureText:s=>({width:s.length*9})},
  {get:(target,k)=>target[k]??(()=>{})});
function add(html){
  for(const [,id] of html.matchAll(/id="(\w+)"/g)){
    elements[id]={getContext:()=>ctx,clientWidth:420,clientHeight:240,style:{setProperty(){}},
      setAttribute(k,v){this[k]=v},selectedIndex:0,insertAdjacentHTML(_,s){add(s)},
      showModal(){dialogOpen=true},close(){dialogOpen=false},setPointerCapture(){},
      set innerHTML(s){this.html=s;add(s)}};
  }
}
add(page.split('<script>')[0]);
elements.scene.options=Array.from({length:5},()=>({text:'Test'}));
elements.mode.value='Refnetic';elements.speed.value=1;
const sandbox={document:{getElementById:id=>elements[id],querySelectorAll:()=>[],createElement:()=>({click(){down=true}})},
  window:{devicePixelRatio:1},cancelAnimationFrame(){},requestAnimationFrame(fn){callback=fn},
  ResizeObserver:class{observe(){}},performance:{now:()=>0},URL,Blob,setTimeout(){},clearTimeout(){}};
const scripts=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const run=vm.runInNewContext(scripts.join('\n')+'\n;(()=>({current,idx,p,runs}))',sandbox);
const $=elements;
assert.equal($.force.textContent,'5.75 N');
assert(pixels.length>100000);
const first=pixels;
$.run.onclick();callback(1500);assert.equal($.force.textContent,'8.75 N');
callback(3000);assert.equal($.force.textContent,'5.75 N');
assert.equal(run().current.status,'Held');
assert.equal($.slip.textContent,'0.0 mm');
assert.equal(run().runs.Fixed.frames.at(-1).t,.36);
for(const [i,m,status] of [[1,'Fixed','Crushed'],[2,'Refnetic','Dropped'],[3,'Refnetic','Held']]){
  $.scene.selectedIndex=i;$.mode.value=m;$.scene.onchange();
  $.seek.value=149;$.seek.oninput();
  const {current}=run();
  assert.equal(current.status,status);console.log(i,m,status,$.slip.textContent);
}
assert(!pixels.equals(first),'block must move');
assert(run().current.frames.at(-1).d>.025);
const before=pixels;$.front.onclick();callback();assert(!pixels.equals(before),'camera must change');
$.mass.value=.9;$.mass.oninput();assert.equal(run().p.mass,.9);
$.compare.onclick();assert(dialogOpen);$.csv.onclick();assert(down);
$.panel.close();$.experiments.onclick();assert(dialogOpen);
console.log('Passed bundle parity, numerical results, camera, playback, panel and CSV smoke tests');