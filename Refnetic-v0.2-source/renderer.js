// Refnetic software 3D renderer. Units here are visual, +Y is up.
// Triangle meshes, pinhole projection, interpolated vertex light and depth buffer.
// The robot is static. Cache it and its depth to redraw only the moving payload.
function createLab(canvas){
  const ctx=canvas.getContext("2d",{alpha:false});
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const unit=a=>mul(a,1/(Math.hypot(...a)||1)),up=[0,1,0],Z=[0,0,1];
  const pi=Math.PI, min=Math.min,max=Math.max;
  let W,H,scale,eye,forward,right,vertical,focal,image,depth,bg,baseDepth;
  let yaw=.22,pitch=.175,zoom=1,last=null,dy=0;
  const target=[-.72,1.96,0];
  const project=p=>{
    const q=sub(p,eye),iz=1/dot(q,forward);
    return [W*.5+dot(q,right)*focal*iz,H*.5-dot(q,vertical)*focal*iz,iz];
  };
  // Albedo, specular intensity, gloss.
  const enamel=[207,216,225,.48,50],alloy=[126,138,148,.8,38],
    chrome=[173,183,190,1.1,85],dark=[35,43,54,.44,32],
    black=[15,20,26,.2,16],graphite=[63,74,86,.56,38],
    light=[92,255,185,0,0],orange=[255,125,35,.29,45];
  let mesh=[],fixed,moving;
  function vertex(p,n,mat){return {p,n,mat}}
  const quad=(a,b,c,d)=>mesh.push([a,b,c],[a,c,d]);
  // Surface of revolution around any pair of endpoints. Radius may taper.
  function lathe(a,b,profile,count=40){
    const axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis[1])>.95?Z:up)),v=cross(axis,u);
    const dirs=Array.from({length:count+1},(_,i)=>add(mul(u,Math.cos(i*2*pi/count)),mul(v,Math.sin(i*2*pi/count))));
    for(let k=1;k<profile.length;k++){
      const [s,r]=profile[k-1],[t,R,mat]=profile[k],h=(t-s)*Math.hypot(...sub(b,a));
      const A=add(a,mul(sub(b,a),s)),B=add(a,mul(sub(b,a),t));
      let prev,top;
      for(const d of dirs){
        const n=unit(add(mul(d,h),mul(axis,r-R)));
        const x=vertex(add(A,mul(d,r)),n,mat),y=vertex(add(B,mul(d,R)),n,mat);
        if(prev)quad(prev,x,y,top);
        prev=x;top=y;
      }
    }
  }
  function cyl(a,b,r,m,count=36){
    const e=min(.08,r*.06/Math.hypot(...sub(a,b)));
    lathe(a,b,[[0,0],[0,r*.94,m],[e,r,m],[1-e,r,m],[1,r*.94,m],[1,0,m]],count);
  }
  const upright=(x,z,y,h,r,m)=>cyl([x,y,z],[x,y+h,z],r,m);
  function box(center,size,r,m){
    // Rounded corners via projection onto an inset box.
    const half=size.map(x=>x*.5),inner=half.map(x=>x-r);
    for(let a=0;a<3;a++)for(const sign of [-1,1]){
      const b=(a+1)%3,c=(a+2)%3;
      function coords(i){const h=half[i];return [-h,-h+r*.45,-h+r,h-r,h-r*.45,h]}
      let prev;
      for(const x of coords(b)){
        const row=coords(c).map(y=>{
          const p=[];p[a]=half[a]*sign;p[b]=x;p[c]=y;
          const q=p.map((z,i)=>min(inner[i],max(-inner[i],z))),n=unit(sub(p,q));
          return vertex(add(center,add(q,mul(n,r))),n,m);
        });
        if(prev)for(let i=1;i<row.length;i++)quad(prev[i-1],prev[i],row[i],row[i-1]);
        prev=row;
      }
    }
  }
  function bolt(x,y,z,r){
    cyl([x,y,z],[x,y,z+.022],r,chrome,14);
    cyl([x,y,z+.022],[x,y,z+.026],r*.53,black,6);
  }
  function joint([x,y,z],r){
    const axis=(a,b,k,m)=>cyl([x,y,z+r*a],[x,y,z+r*b],r*k,m);
    axis(-.92,.72,1,enamel);axis(.72,.79,.9,black);axis(.79,.86,.88,alloy);
    axis(.86,.91,.78,dark);axis(.91,.94,.64,graphite);axis(.94,.96,.53,dark);
    axis(-1,-.92,.8,graphite);
    for(let i=0;i<8;i++)bolt(x+r*.705*Math.cos(i*pi/4),y+r*.705*Math.sin(i*pi/4),z+r*.91,r*.054);
  }
  const A=[-4.08,1.32,-.85],B=[-3.22,4.42,-1.15],C=[0,4.02,0];
  const [bx,,bz]=A;
  upright(bx,bz,0,.12,.89,graphite);
  upright(bx,bz,.12,.06,.85,chrome);
  upright(bx,bz,.18,.28,.68,dark);
  upright(bx,bz,.46,.04,.68,light);
  upright(bx,bz,.50,.09,.68,black);
  upright(bx,bz,.59,.64,.61,enamel);
  for(let i=0;i<10;i++)upright(bx+.78*Math.cos(i*pi/5),bz+.78*Math.sin(i*pi/5),.18,.055,.055,alloy);
  function arm(a,b,r){
    lathe(a,b,[[0,0],[0,r,enamel],[.17,r,enamel],[.2,r*.98,enamel],[.69,r*.75,enamel],
      [.73,r*.75,enamel],[.74,r*.74,alloy],[.76,r*.73,black],[.77,r*.76,alloy],
      [.78,r*.76,dark],[.93,r*.81,dark],[1,r*.81,enamel],[1,0,enamel]]);
  }
  arm(A,B,.54);arm(B,C,.48);joint(A,.74);joint(B,.55);joint(C,.50);
  upright(0,0,3.52,.45,.41,enamel);
  upright(0,0,3.32,.21,.45,dark);upright(0,0,3.26,.06,.43,chrome);
  upright(0,0,3.14,.12,.34,black);
  // Braided service cable from forearm to tool.
  let lastPoint;
  for(let i=0;i<=20;i++){
    const t=i/20,p=[-1.65+1.32*t,4.1-.76*t+Math.sin(t*pi)*.55,.18+.19*Math.sin(t*pi)];
    if(lastPoint)cyl(lastPoint,p,.058,black,10);
    lastPoint=p;
  }
  box([0,3.065,0],[1.9,.2,.77],.05,alloy);
  box([0,2.92,0],[2.06,.31,.83],.046,dark);
  box([0,2.745,0],[1.88,.078,.73],.015,black);
  box([0,2.92,.42],[.71,.17,.018],.008,graphite);
  box([0,2.92,.434],[.39,.026,.014],.006,light);
  for(const sign of [-1,1]){
    for(const x of [.51,.88])bolt(sign*x,2.92,.415,.054);
    box([sign*.79,2.625,0],[.38,.21,.65],.03,graphite);
    box([sign*.82,1.89,0],[.224,1.39,.56],.039,alloy);
    box([sign*.82,2.22,.281],[.112,.38,.016],.007,graphite);
    box([sign*.65,1.60,0],[.12,.80,.59],.033,black);
    for(const y of [1.36,1.81,2.47])bolt(sign*.82,y,.28,.043);
    for(let i=0;i<9;i++)box([sign*.643,1.28+i*.08,.294],[.08,.021,.012],.005,graphite);
  }
  fixed=mesh;mesh=[];
  box([0,1.60,0],[1.18,1.18,1.18],.084,orange);
  moving=mesh;mesh=null;
  const key=unit([-.52,.94,.57]),fill=unit([.76,.6,-.42]),rim=unit([-.6,.55,-.76]);
  function shade(v,offset){
    const p=offset?add(v.p,[0,-offset,0]):v.p,n=v.n,m=v.mat;
    const q=project(p),view=unit(sub(eye,p)),ndv=max(0,dot(view,n));
    const ref=sub(mul(n,2*ndv),view);
    const k=max(0,dot(n,key)),f=max(0,dot(n,fill));
    let lum=.49+.50*k+.27*f+.13*n[1];
    let spec=m[3]*(.64*Math.pow(max(0,dot(ref,key)),m[4])+
      .95*Math.pow(max(0,dot(ref,fill)),m[4]*.5)+.73*Math.pow(max(0,dot(ref,rim)),22)
      +.41*Math.pow(1-ndv,3)+.37*Math.pow(max(0,ref[1]),8)+
      .23*Math.pow(max(0,1-Math.abs(ref[0]+.39)),12));
    if(m===orange)lum+=.24;
    for(let i=0;i<3;i++)q.push(m===light?m[i]:min(255,m[i]*lum+spec*(222+i*15)));
    return q;
  }
  function raster(a,b,c){
    const x=a[0],y=a[1],u=b[0]-x,v=b[1]-y,s=c[0]-x,t=c[1]-y,D=u*t-v*s;
    if(Math.abs(D)<.0001||a[2]<=0||b[2]<=0||c[2]<=0)return;
    const x0=max(0,Math.ceil(min(x,b[0],c[0]))),x1=min(W-1,Math.floor(max(x,b[0],c[0])));
    const y0=max(0,Math.ceil(min(y,b[1],c[1]))),y1=min(H-1,Math.floor(max(y,b[1],c[1])));
    const data=image.data;
    for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
      const m=((i-x)*t-(j-y)*s)/D,l=((j-y)*u-(i-x)*v)/D,h=1-m-l;
      if(m<-.00001||l<-.00001||h<-.00001)continue;
      const id=j*W+i,z=h*a[2]+m*b[2]+l*c[2];
      if(z<=depth[id])continue;
      depth[id]=z;
      for(let k=0;k<3;k++)data[id*4+k]=h*a[k+3]+m*b[k+3]+l*c[k+3];
    }
  }
  let pass=0;
  function drawMesh(tris,offset){
    pass++;
    function map(v){if(v.pass!==pass){v.pass=pass;v.q=shade(v,offset)}return v.q}
    for(const [a,b,c] of tris)raster(map(a),map(b),map(c));
  }

  function studio(){
    // Intersect the camera rays with a gridded workbench. Soft shadows are visual only.
    const data=image.data;
    for(let j=0;j<H;j++){
      const v=(H*.5-j)/focal,ry=forward[1]+vertical[1]*v;
      const d=ry<0?-eye[1]/ry:1000;
      for(let i=0;i<W;i++){
        const u=(i-W*.5)/focal,id=4*(j*W+i);
        const x=eye[0]+d*(forward[0]+vertical[0]*v+right[0]*u);
        const z=eye[2]+d*(forward[2]+vertical[2]*v+right[2]*u);
        let g=24+15*(1-1.4*Math.abs(i/W-.5))+12*j/H;
        const wall=i/W+.12*Math.sin(yaw),cy=j/H;
        g+=8*Math.cos(wall*31)+3*Math.cos(wall*84);
        g+=45*Math.exp(-1500*(wall-.88)**2-13*(cy-.13)**2)+28*Math.exp(-1300*(wall-.22)**2-12*(cy-.07)**2);
        g-=15*Math.exp(-90*(cy-.51)**2);
        if(d<23){
          const fog=min(1,max(0,(d-12)/11)),dx=Math.abs(x*2-Math.round(x*2)),dz=Math.abs(z*2-Math.round(z*2));
          const line=max(0,1-min(dx,dz*.55)*focal/(d*2.6));
          let table=66+19*line+11*Math.cos(.92*x)+8*Math.sin(z*.8);
          table*=1-.67*Math.exp(-((x-.1)**2+z*z)*1.65)-.26*Math.exp(-((x-.5)**2+z*z)*.38);
          table*=1-.87*Math.exp(-((x-bx)**2+(z-bz)**2)*.76);
          g=g*fog+table*(1-fog);
        }
        const vig=1-.65*((i/W-.5)**2+(cy-.5)**2);
        g*=vig;
        data[id]=g*.82;data[id+1]=g*.96;data[id+2]=g*1.12;data[id+3]=255;
      }
    }
  }
  let dirty=true,previousY=-1;
  function camera(quick){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return false;
    scale=min(quick?.78:1.65,(quick?800:1720)/w);
    W=canvas.width=Math.round(w*scale);H=canvas.height=Math.round(h*scale);
    const pos=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
    eye=add(target,mul(pos,10));forward=mul(pos,-1);right=unit(cross(forward,up));vertical=cross(right,forward);
    focal=min(H*2.01,W*1.095)*zoom;
    image=ctx.createImageData(W,H);depth=new Float32Array(W*H);
    studio();drawMesh(fixed,0);bg=image.data.slice();baseDepth=depth.slice();
    dirty=false;return true;
  }
  function paint(s,quick=false){
    last=s;
    dy=s.d*1.18/.08;
    if(!dirty&&previousY===dy)return;
    if(dirty&&!camera(quick))return;
    previousY=dy;
    image.data.set(bg);depth.set(baseDepth);
    drawMesh(moving,dy);ctx.putImageData(image,0,0);
    if(Math.cos(yaw)>.45&&Math.abs(pitch)<.68){
      const a=project([0,1.42-dy,.593]),b=project([.3,1.42-dy,.593]);
      ctx.save();ctx.translate(a[0],a[1]);ctx.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
      ctx.font='bold '+(focal*a[2]*.158)+'px Arial';ctx.textAlign='center';ctx.fillStyle='#fff6e7';
      ctx.fillText('RF–01',0,0);ctx.restore();
    }
  }
  function anchor(point){const a=project(point);return [a[0]/scale,a[1]/scale]}
  let drag,deadline,request;
  function update(fast){
    cancelAnimationFrame(request);
    request=requestAnimationFrame(()=>{dirty=true;if(last){paint(last,fast);onchange()}});
    clearTimeout(deadline);if(fast)deadline=setTimeout(()=>update(false),140);
  }
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch];
  };
  canvas.onpointermove=e=>{
    if(!drag)return;
    yaw=drag[2]-(e.clientX-drag[0])*.008;
    pitch=min(1.17,max(.02,drag[3]+(e.clientY-drag[1])*.006));update(true);
  };
  canvas.onlostpointercapture=canvas.onpointerup=()=>{drag=null;update(false)};
  function zoomBy(f){zoom=max(.68,min(2.2,zoom*f));update(true)}
  canvas.onwheel=e=>{e.preventDefault();zoomBy(Math.exp(-.001*e.deltaY))};
  let onchange=()=>{};
  new ResizeObserver(()=>update(false)).observe(canvas);
  return {paint,anchor,zoomBy,watch:f=>onchange=f,
    reset(){yaw=.22;pitch=.175;zoom=1;update(false)},
    front(){yaw=0;pitch=.04;zoom=1.25;update(false)}};
}
