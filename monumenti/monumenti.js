// Monumenti 3D per MapLibre: modelli già pronti al posto delle sagome di OpenStreetMap.
// Dati in zone di 1°, caricati solo vicino alla posizione. Crediti e licenze: crediti.html
(function(){
const KY=110574, kx=la=>111320*Math.cos(la*Math.PI/180), NEAR=4500, FAR=8500, HI=900;
const dist=(a,b)=>Math.hypot((a[0]-b[0])*kx(b[1]),(a[1]-b[1])*KY);
window.Monumenti=function(map,o){
  const M={on:o.on!==false,list:[],n:0,ms:0}, zones=new Map(); let idx=null,idxT=0,busy=0,last=0,vis=[];
  const url=p=>o.base+p, changed=()=>{try{o.onChange&&o.onChange()}catch(e){console.warn(e)}};
  async function zone(k){
    zones.set(k,[]);
    try{const r=await fetch(url('zone/'+k+'.json'));if(!r.ok)throw Error(r.status);const L=await r.json();
      for(const l of L){ // riquadro in gradi della sagoma, per scartare subito gli edifici lontani
        let b=[1e9,1e9,-1e9,-1e9];for(const g of l.f)for(const c of g){if(c[0]<b[0])b[0]=c[0];if(c[1]<b[1])b[1]=c[1];if(c[0]>b[2])b[2]=c[0];if(c[1]>b[3])b[3]=c[1]}l.b=b;
        l.fb=l.f.map(g=>{let q=[1e9,1e9,-1e9,-1e9];for(const c of g)q=[Math.min(q[0],c[0]),Math.min(q[1],c[1]),Math.max(q[2],c[0]),Math.max(q[3],c[1])];return q})}
      zones.set(k,L);M.list=[...zones.values()].flat()
    }catch(e){setTimeout(()=>zones.delete(k),20000)}}
  async function load(l,hi){
    busy++;l.loading=true;
    try{const r=await fetch(url('modelli/'+l.i+(hi?'~d':'')+'.bin'));if(!r.ok)throw Error(r.status);
      const b=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),h=new Uint32Array(b,0,4);
      if(h[0]!==0x314e4f4d)throw Error('formato');l.next={b,nv:h[1],ni:h[2],big:h[3],s:new Float32Array(b,16,1)[0]};l.hi=hi;map.triggerRepaint()
    }catch(e){l.retry=performance.now()+20000;console.warn('monumento',l.i,e)}
    l.loading=false;busy--}
  async function tick(){
    if(!M.on||!window.DecompressionStream)return;const p=o.pos(),now=performance.now();if(!p)return;
    if(!idx){if(now<idxT)return;idxT=now+15000;try{idx=new Set((await(await fetch(url('zone.json'))).json()).map(z=>z.join('_')))}catch(e){return}}
    const dx=6000/kx(p[1]),dy=6000/KY;
    for(const x of new Set([Math.floor(p[0]-dx),Math.floor(p[0]+dx)]))for(const y of new Set([Math.floor(p[1]-dy),Math.floor(p[1]+dy)])){const k=x+'_'+y;if(idx.has(k)&&!zones.has(k))zone(k)}
    const c=[];for(const l of M.list){l.dist=Math.max(0,dist(l.p,p)-l.r);if(!l.loading&&!l.next&&now>=(l.retry||0)&&l.dist<NEAR&&(!l.gl||(l.d&&!l.hi&&l.dist<HI)))c.push(l)}
    c.sort((a,b)=>a.dist-b.dist);for(const l of c){if(busy>2)break;load(l,!!l.d&&l.dist<HI)}}
  setInterval(()=>tick().catch(()=>{}),700);
  // l'edificio ring ([lng,lat]...) è già rappresentato da un modello pronto?
  const inside=(c,g,T)=>{const K=kx(c[1]);let k=false;for(let i=0,j=g.length-1;i<g.length;j=i++){const a=g[i],b=g[j];if((a[1]>c[1])!==(b[1]>c[1])&&c[0]<(b[0]-a[0])*(c[1]-a[1])/(b[1]-a[1])+a[0])k=!k;
    const ax=(a[0]-c[0])*K,ay=(a[1]-c[1])*KY,dx=(b[0]-a[0])*K,dy=(b[1]-a[1])*KY,w=dx*dx+dy*dy,u=w?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/w)):0;if(Math.hypot(ax+u*dx,ay+u*dy)<T)return true}return k};
  M.covers=ring=>{
    if(!M.on||!vis.length)return false;const o0=ring[0],pd=.00003;
    for(const l of vis){const b=l.b;if(o0[0]<b[0]-.002||o0[0]>b[2]+.002||o0[1]<b[1]-.002||o0[1]>b[3]+.002)continue;
      for(let q=0;q<l.f.length;q++){const B=l.fb[q],n=ring.length;let k=0,bad=0;
        for(const v of ring){if(v[0]<B[0]-pd||v[0]>B[2]+pd||v[1]<B[1]-pd||v[1]>B[3]+pd||!inside(v,l.f[q],1.8)){if(++bad>n*.2)break}else k++}
        if(k>=n*.8)return true}}
    return false};
  M.set=on=>{M.on=on;if(on)tick();map.triggerRepaint()};
  const free=(gl,l)=>{if(l.gl){gl.deleteBuffer(l.gl.v);gl.deleteBuffer(l.gl.i);l.gl=null;l.hi=false}};
  const layer={id:'mon3d',type:'custom',renderingMode:'3d',
    onAdd(m,gl){const sh=(t,c)=>{const s=gl.createShader(t);gl.shaderSource(s,c);gl.compileShader(s);return s},P=this.p=gl.createProgram();
      gl.attachShader(P,sh(gl.VERTEX_SHADER,'uniform mat4 m;uniform float n;uniform vec3 t;attribute vec3 a;attribute vec3 d;attribute vec3 k;varying vec3 c;void main(){c=mix(d,k*t,n);gl_Position=m*vec4(a,1.);}'));
      gl.attachShader(P,sh(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}'));gl.linkProgram(P);
      this.l=['a','d','k'].map(x=>gl.getAttribLocation(P,x));this.u={};for(const x of['m','n','t'])this.u[x]=gl.getUniformLocation(P,x)},
    onRemove(m,gl){gl.deleteProgram(this.p);for(const l of M.list)free(gl,l);vis=[]},
    render(gl,matrix){
      if(!M.on)return;const t0=performance.now();let ch=false,set=false;
      const vao=gl.bindVertexArray?gl.getParameter(gl.VERTEX_ARRAY_BINDING):null;if(gl.bindVertexArray)gl.bindVertexArray(null);
      for(const l of M.list){
        if(l.next){const was=!!l.gl,g=l.next,v=gl.createBuffer(),i=gl.createBuffer(),hi=l.hi;free(gl,l);l.hi=hi;gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(g.b,20,g.nv*16),gl.STATIC_DRAW);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(g.b,20+g.nv*16,g.ni*(g.big?4:2)),gl.STATIC_DRAW);l.gl={v,i,nv:g.nv,ni:g.ni,t:g.big?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,s:g.s};l.next=null;if(!was)ch=true}
        if(!l.gl)continue;if(l.dist>FAR){free(gl,l);ch=true;continue}
        if(!set){set=true;const T=o.tint||[1,1,1];gl.useProgram(this.p);gl.uniform1f(this.u.n,o.night()?1:0);gl.uniform3f(this.u.t,T[0],T[1],T[2]);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.disable(gl.STENCIL_TEST)}
        const z=(map.getTerrain()&&map.queryTerrainElevation(l.g||l.p)||0)+(l.e||0),c=maplibregl.MercatorCoordinate.fromLngLat(l.p,0),s=c.meterInMercatorCoordinateUnits(),q=s*l.gl.s,F=new Float32Array(16);
        for(let i=0;i<4;i++){F[i]=matrix[i]*q;F[4+i]=matrix[4+i]*q;F[8+i]=matrix[8+i]*q;F[12+i]=matrix[i]*c.x+matrix[4+i]*c.y+matrix[8+i]*z*s+matrix[12+i]}
        gl.uniformMatrix4fv(this.u.m,false,F);gl.bindBuffer(gl.ARRAY_BUFFER,l.gl.v);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,l.gl.i);
        const[a,d,k]=this.l,n=l.gl.nv;gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.SHORT,false,8,0);gl.enableVertexAttribArray(d);gl.vertexAttribPointer(d,3,gl.UNSIGNED_BYTE,true,4,n*8);gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,3,gl.UNSIGNED_BYTE,true,4,n*12);
        gl.drawElements(gl.TRIANGLES,l.gl.ni,l.gl.t,0)}
      if(gl.bindVertexArray)gl.bindVertexArray(vao);
      if(ch){vis=M.list.filter(l=>l.gl);M.n=vis.length;changed()}
      M.ms=performance.now()-t0;try{map.painter.context.setDirty()}catch(e){}
    }};
  M.add=before=>{if(!map.getLayer('mon3d'))map.addLayer(layer,before)};
  return M};
})();
