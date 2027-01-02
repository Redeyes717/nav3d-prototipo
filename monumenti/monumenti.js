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
      for(const l of L)if(l.fit){l.fitN=0;l.p0=l.p.slice();l.fitH=fitHash(l);if(!l.fit.on&&!l.fit.rel){fitHint(l)}}
      /* posizione fissa calcolata dalla sagoma di OpenStreetMap (monumenti/sagome.json): uguale con qualsiasi zoom, niente calcoli sul dispositivo */
      zones.set(k,L);M.list=[...zones.values()].flat();
      for(const l of L)if(l.fit&&l.fit.fix){const x=l.fit.fix;l.p=x.p.slice();l.rot=x.rot;l.sc=x.sc;l.oc=[l.fit.cx||0,l.fit.cy||0];l.f=x.f.slice();l.fitted=true;l.fixed=true}
      for(const l of L)if(l.fixed)ownRect(l);
      zones.set(k,L);M.list=[...zones.values()].flat()
    }catch(e){setTimeout(()=>zones.delete(k),20000)}}
  async function load(l,hi){
    busy++;l.loading=true;
    try{const r=await fetch(url('modelli/'+(l.mdl||(l.i+(hi?'~d':'')))+'.bin'));if(!r.ok)throw Error(r.status);
      const b=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),h=new Uint32Array(b,0,4);
      if(h[0]!==0x314e4f4d)throw Error('formato');l.next={b,nv:h[1],ni:h[2],big:h[3],s:new Float32Array(b,16,1)[0]};l.hi=hi;map.triggerRepaint()
    }catch(e){l.retry=performance.now()+20000;console.warn('monumento',l.i,e)}
    l.loading=false;busy--}
  // ---- adattamento dei modelli procedurali alla sagoma di OpenStreetMap: posizione, rotazione e scala ----
  // la sagoma del modello stesso (con 2 m di margine) nasconde anche gli edifici che prima lo simulavano
  function ownRect(l){const f=l.fit,K=kx(l.p[1]),ex=[l.rot[0],-l.rot[1]],ey=[ex[1],-ex[0]],hx=f.L*l.sc[0]/2+2,hy=f.W*l.sc[1]/2+2;
    const r=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([u,v])=>[l.p[0]+(u*hx*ex[0]+v*hy*ey[0])/K,l.p[1]+(u*hx*ex[1]+v*hy*ey[1])/KY]);
    l.f=(l.f||[]).concat([r]); l.rect=r; l.fOwn=l.f.slice(); setBounds(l);
    if(f.group){ // gruppo di edifici (es. le tre sale dell'Auditorium): si nasconde anche tutto ciò che sta tra loro (foyer, corpi di collegamento)
      const G=M.list.filter(o=>o.fit&&o.fit.group===f.group&&o.fitted&&o.rect); if(G.length<2) return;
      const pts=G.flatMap(o=>o.rect.slice(0,4)); const H=hull(pts); if(H.length<3) return;
      const cx=H.reduce((a,q)=>a+q[0],0)/H.length, cy=H.reduce((a,q)=>a+q[1],0)/H.length;
      const ring=H.map(q=>{const dx=(q[0]-cx)*K, dy=(q[1]-cy)*KY, d=Math.hypot(dx,dy)||1, e=(d+8)/d; return [cx+dx*e/K, cy+dy*e/KY]}); ring.push(ring[0]);
      for(const o of G){ o.f=o.fOwn.concat([ring]); setBounds(o) } } }
  function setBounds(l){
    l.fb=l.f.map(g=>{let b=[1e9,1e9,-1e9,-1e9];for(const c of g)b=[Math.min(b[0],c[0]),Math.min(b[1],c[1]),Math.max(b[2],c[0]),Math.max(b[3],c[1])];return b});
    l.b=l.fb.reduce((a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])],[1e9,1e9,-1e9,-1e9])}
  function fitHint(l){const f=l.fit,b=f.b*Math.PI/180;l.rot=[Math.sin(b),-Math.cos(b)];l.sc=[1,1];l.oc=[f.cx||0,f.cy||0];l.fitted=true;ownRect(l)}
  function hull(P){P=P.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);const lo=[],up=[];
    for(const p of P){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p)}
    for(let i=P.length-1;i>=0;i--){const p=P[i];while(up.length>1&&cr(up[up.length-2],up[up.length-1],p)<=0)up.pop();up.push(p)}
    up.pop();lo.pop();return lo.concat(up)}
  function minRect(H){let best=null;for(let i=0;i<H.length;i++){const a=H[i],b=H[(i+1)%H.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<1e-6)continue;
      const ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L;let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
      for(const p of H){const u=p[0]*ux+p[1]*uy,v=-p[0]*uy+p[1]*ux;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}
      const A=(u1-u0)*(v1-v0);if(!best||A<best.A){const cu=(u0+u1)/2,cv=(v0+v1)/2;best={A,ux,uy,lu:u1-u0,lv:v1-v0,cx:cu*ux-cv*uy,cy:cu*uy+cv*ux}}}
    return best}
  // ponti: allineo il modello alla strada del ponte disegnata sulla mappa
  function fitRoad(l){const f=l.fit,K=kx(l.p[1]);let F;try{F=map.querySourceFeatures('openmaptiles',{sourceLayer:'transportation'})}catch(e){return false}
    const S=[];for(const ft of F){const pr=ft.properties||{};if(pr.brunnel!=='bridge')continue;const g=ft.geometry,Ls=g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];
      for(const ln of Ls)for(let i=1;i<ln.length;i++){const a=[(ln[i-1][0]-l.p[0])*K,(ln[i-1][1]-l.p[1])*KY],b=[(ln[i][0]-l.p[0])*K,(ln[i][1]-l.p[1])*KY],dx=b[0]-a[0],dy=b[1]-a[1],w=dx*dx+dy*dy;if(w<4)continue;
        const u=Math.max(0,Math.min(1,-(a[0]*dx+a[1]*dy)/w)),d=Math.hypot(a[0]+u*dx,a[1]+u*dy),len=Math.sqrt(w);if(d<=45)S.push({a,b,len,ex:[dx/len,dy/len]})}}
    if(!S.length)return false;let m=S[0];for(const q of S)if(q.len>m.len)m=q;
    // il ponte può avere più passaggi paralleli (ruga centrale e rive laterali): uso il centro di tutti
    const par=S.filter(q=>Math.abs(q.ex[0]*m.ex[0]+q.ex[1]*m.ex[1])>.96&&q.len>m.len*.4);let ex=m.ex,ey=[-ex[1],ex[0]],u0=1e9,u1=-1e9,vs=0,wt=0;
    for(const q of par){for(const c of[q.a,q.b]){const u=c[0]*ex[0]+c[1]*ex[1];u0=Math.min(u0,u);u1=Math.max(u1,u)}const v=((q.a[0]+q.b[0])/2)*ey[0]+((q.a[1]+q.b[1])/2)*ey[1];vs+=v*q.len;wt+=q.len}
    const v=vs/wt,uc=(u0+u1)/2,px=uc*ex[0]+v*ey[0],py=uc*ex[1]+v*ey[1];
    l.rot=[ex[0],-ex[1]];l.sc=[Math.max(.8,Math.min(1.25,(u1-u0)/f.L)),1];l.oc=[f.cx||0,f.cy||0];l.p=[l.p[0]+px/K,l.p[1]+py/KY];l.fitted=true;ownRect(l);return true}
  // riquadri vettoriali a zoom 14 letti direttamente, indipendenti dallo zoom a cui si guarda la mappa
  const TC=new Map();let VT=null;
  async function vtLib(){if(!VT){const[a,b]=await Promise.all([import('https://cdn.jsdelivr.net/npm/@mapbox/vector-tile@2.0.3/+esm'),import('https://cdn.jsdelivr.net/npm/pbf@4.0.1/+esm')]);VT={VectorTile:a.VectorTile,Pbf:b.default}}return VT}
  function tileXYf(ll,z){const n=2**z,s=Math.sin(ll[1]*Math.PI/180);return[(ll[0]+180)/360*n,(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n]}
  function loadTile(z,x,y){const k=z+'/'+x+'/'+y;if(TC.has(k))return TC.get(k);
    const pr=(async()=>{const src=map.getSource('openmaptiles'),tpl=src&&src.tiles&&src.tiles[0];if(!tpl)throw Error('no tiles');
      let u=tpl.replace('{z}',z).replace('{x}',x).replace('{y}',y);if(o.tile)u=o.tile(u);
      const r=await fetch(u);if(!r.ok)throw Error(r.status);const buf=new Uint8Array(await r.arrayBuffer());const{VectorTile,Pbf}=await vtLib();
      const t=new VectorTile(new Pbf(buf)),L=t.layers.building,out=[];if(L)for(let i=0;i<L.length;i++)out.push(L.feature(i).toGeoJSON(x,y,z));return out})();
    TC.set(k,pr);pr.catch(()=>TC.delete(k));return pr}
  function loadFor(l){if(l.tileF||l.tileP)return;const z=14,t=tileXYf(l.p,z),x=Math.floor(t[0]),y=Math.floor(t[1]),fx=t[0]-x,fy=t[1]-y,ks=[[x,y]];
    if(fx<.08)ks.push([x-1,y]);if(fx>.92)ks.push([x+1,y]);if(fy<.08)ks.push([x,y-1]);if(fy>.92)ks.push([x,y+1]);
    l.tileP=Promise.all(ks.map(([a,b])=>loadTile(z,a,b))).then(A=>{l.tileF=A.flat()}).catch(e=>{console.warn('monumenti: riquadro',e);l.tileFail=true}).finally(()=>{l.tileP=null})}
  const CLAIM=new Map();
  // aggancio riuscito salvato sul dispositivo: la volta dopo (e con qualsiasi zoom) il modello torna esattamente lì
  const FITK='nav3d-monfit-v3';let FITS={};try{FITS=JSON.parse(localStorage.getItem(FITK)||'{}')}catch(e){}
  function saveFit(l){try{FITS[l.i]={p:l.p,rot:l.rot,sc:l.sc,f:(l.fOwn||[]).slice(0,-1),h:l.fitH};localStorage.setItem(FITK,JSON.stringify(FITS))}catch(e){}}
  function useSaved(l){const v=FITS[l.i];if(!v||v.h!==fitHash(l))return false;l.p=v.p;l.rot=v.rot;l.sc=v.sc;l.f=v.f||[];l.oc=[l.fit.cx||0,l.fit.cy||0];l.fitted=true;ownRect(l);return true}
  function fitHash(l){return JSON.stringify([l.p0||l.p,l.fit.L,l.fit.W,l.fit.b])}
  function tryFit(l){
    if(l.fit.road)return fitRoad(l);
    const f=l.fit,K=kx(l.p[1]),R=Math.max(150,l.r*1.6);let F;
    // sagome dal riquadro dettagliato (zoom 14) scaricato apposta: stesso risultato con qualsiasi zoom della mappa
    if(l.tileF)F=l.tileF;else if(!l.tileFail){loadFor(l);return 'nodata'}else{try{F=map.querySourceFeatures('openmaptiles',{sourceLayer:'building'})}catch(e){return false}}
    const rings=[];for(const ft of F){const vz=(ft._vectorTileFeature||{})._z;if(vz!=null&&vz<14)continue;const g=ft.geometry,P=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
      for(const poly of P){const r=poly[0];if(!r||r.length<4)continue;const m=r.map(c=>[(c[0]-l.p[0])*K,(c[1]-l.p[1])*KY]);
        let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const q of m){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1])}
        if(x1<-R||x0>R||y1<-R||y0>R)continue;rings.push({r,m,b:[x0,y0,x1,y1]})}}
    if(!rings.length)return 'nodata'; /* nessun riquadro dettagliato qui: si riprova senza contare il tentativo */
    // i riquadri della mappa tagliano gli edifici grandi: unisco i pezzi che hanno vertici in comune
    const par=rings.map((_,i)=>i),fd=i=>par[i]===i?i:(par[i]=fd(par[i]));
    for(let i=0;i<rings.length;i++)for(let j=i+1;j<rings.length;j++){const A=rings[i],B=rings[j];if(A.b[2]<B.b[0]-1||B.b[2]<A.b[0]-1||A.b[3]<B.b[1]-1||B.b[3]<A.b[1]-1)continue;
      let n=0;for(const p of A.m){for(const q of B.m)if(Math.abs(p[0]-q[0])<.4&&Math.abs(p[1]-q[1])<.4){n++;break}if(n>1)break}if(n>1)par[fd(i)]=fd(j)}
    const G=new Map();rings.forEach((r,i)=>{const k=fd(i);if(!G.has(k))G.set(k,[]);G.get(k).push(r)});
    const Lm=Math.max(f.L,f.W),Wm=Math.min(f.L,f.W);let best=null;
    for(const g of G.values()){const H=hull(g.flatMap(r=>r.m));if(H.length<3)continue;const q=minRect(H);if(!q)continue;
      const lg=Math.max(q.lu,q.lv),sh=Math.min(q.lu,q.lv),sc=l.mdl?Math.hypot(q.cx,q.cy)/40:Math.abs(Math.log(lg/Lm))+Math.abs(Math.log(Math.max(sh,1)/Math.max(Wm,1)))+Math.hypot(q.cx,q.cy)/(f.dw||120); /* caselli: conta solo la vicinanza, le pensiline hanno lunghezze diverse */ // dw: quanto conta la distanza dal punto indicato (più piccolo = più vicino)
      const ck=Math.round(q.cx/K*1e5+l.p[0]*1e5)+','+Math.round(q.cy/KY*1e5+l.p[1]*1e5); if(CLAIM.has(ck)&&CLAIM.get(ck)!==l.i)continue;if(f.dw&&Math.hypot(q.cx,q.cy)>f.dw*2.5)continue; // edificio già preso da un altro modello vicino
      if(!best||sc<best.sc)best={sc,q,g,ck}}
    if(!best||best.sc>1.1)return false; CLAIM.set(best.ck,l.i);
    const q=best.q,long=q.lu>=q.lv?[q.ux,q.uy]:[-q.uy,q.ux];let cands=[Math.atan2(long[0],long[1])*180/Math.PI];
    if(f.W>f.L)cands=[cands[0]+90];cands.push(cands[0]+180);if(Math.abs(f.L-f.W)<.15*Math.max(f.L,f.W))cands.push(cands[0]+90,cands[0]+270);
    const dAng=(a,b)=>{const d=((a-b)%360+540)%360-180;return Math.abs(d)};let brg=cands[0];for(const c of cands)if(dAng(c,f.b)<dAng(brg,f.b))brg=c;
    if(f.away){ // il fondo del modello (+x) guarda lontano da questo punto (es. le sale dell'Auditorium rivolte verso la cavea)
      const ax=(f.away[0]-l.p[0])*K-q.cx, ay=(f.away[1]-l.p[1])*KY-q.cy; let bd=-1e9;
      for(const c of cands){const r=c*Math.PI/180, dt=-(Math.sin(r)*ax+Math.cos(r)*ay); if(dt>bd){bd=dt;brg=c}} }
    const br=brg*Math.PI/180,ex=[Math.sin(br),Math.cos(br)],alongX=Math.abs(ex[0]*q.ux+ex[1]*q.uy)>.7?q.lu:q.lv,alongY=alongX===q.lu?q.lv:q.lu;
    const cl=v=>Math.max(.6,Math.min(1.6,v)); /* misure prese dalla sagoma della mappa */l.rot=[ex[0],-ex[1]];l.sc=[l.mdl?Math.max(.5,Math.min(3,alongX/f.L)):cl(alongX/f.L),cl(alongY/f.W)];l.oc=[f.cx||0,f.cy||0];
    l.p=[l.p[0]+q.cx/K,l.p[1]+q.cy/KY];l.f=best.g.map(r=>r.r);
    l.fb=l.f.map(g=>{let b=[1e9,1e9,-1e9,-1e9];for(const c of g)b=[Math.min(b[0],c[0]),Math.min(b[1],c[1]),Math.max(b[2],c[0]),Math.max(b[3],c[1])];return b});
    l.b=l.fb.reduce((a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])],[1e9,1e9,-1e9,-1e9]);
    l.fitted=true;ownRect(l);return true}
  async function tick(){
    if(!M.on||!window.DecompressionStream||o.hold&&o.hold())return;const p=o.pos(),now=performance.now();if(!p)return;
    if(!idx){if(now<idxT)return;idxT=now+15000;try{idx=new Set((await(await fetch(url('zone.json'))).json()).map(z=>z.join('_')))}catch(e){return}}
    const dx=6000/kx(p[1]),dy=6000/KY;
    for(const x of new Set([Math.floor(p[0]-dx),Math.floor(p[0]+dx)]))for(const y of new Set([Math.floor(p[1]-dy),Math.floor(p[1]+dy)])){const k=x+'_'+y;if(idx.has(k)&&!zones.has(k))zone(k)}
    const c=[];for(const l of M.list){l.dist=Math.max(0,dist(l.p,p)-l.r);if(!l.loading&&!l.next&&now>=(l.retry||0)&&l.dist<NEAR&&(!l.gl||(l.d&&!l.hi&&l.dist<HI)))c.push(l)}
    for(const l of M.list)if(l.fit&&l.fit.rel&&!l.fitted){ // posizione relativa a un altro modello (es. le sale dell'Auditorium rispetto a Santa Cecilia): parte quando quello è sistemato
      const A=M.list.find(o=>o.i===l.fit.rel.to); if(A&&A.fitted){l.p=[A.p[0]+l.fit.rel.e/kx(A.p[1]),A.p[1]+l.fit.rel.n/KY];fitHint(l);o.onChange&&o.onChange();map.triggerRepaint()}}
    for(const l of M.list)if(l.fit&&!l.fit.rel&&!l.fitted&&l.dist<NEAR&&now>=(l.fitT||0)){l.fitT=now+2500;if(!useSaved(l)){const r=tryFit(l);if(r===true)saveFit(l);else if((r!=='nodata'||(l.mdl&&(l.tileF||l.tileFail)))&&++l.fitN>=(l.fit.dw?3:12))fitHint(l)} /* caselli: senza pensilina sotto restano sul punto */ /* con posizione nota (dw): dopo pochi tentativi resta dove indicato */if(l.fitted){o.onChange&&o.onChange();map.triggerRepaint()}}
    c.sort((a,b)=>a.dist-b.dist);for(const l of c){if(busy>2)break;load(l,!!l.d&&l.dist<HI)}}
  setInterval(()=>tick().catch(()=>{}),700);
  // l'edificio ring ([lng,lat]...) è già rappresentato da un modello pronto?
  const inside=(c,g,T)=>{const K=kx(c[1]);let k=false;for(let i=0,j=g.length-1;i<g.length;j=i++){const a=g[i],b=g[j];if((a[1]>c[1])!==(b[1]>c[1])&&c[0]<(b[0]-a[0])*(c[1]-a[1])/(b[1]-a[1])+a[0])k=!k;
    const ax=(a[0]-c[0])*K,ay=(a[1]-c[1])*KY,dx=(b[0]-a[0])*K,dy=(b[1]-a[1])*KY,w=dx*dx+dy*dy,u=w?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/w)):0;if(Math.hypot(ax+u*dx,ay+u*dy)<T)return true}return k};
  M.covers=ring=>{
    if(!M.on||!vis.length)return false;const o0=ring[0],pd=.00003;
    for(const l of vis){const b=l.b;if(!b||!l.f.length)continue;if(o0[0]<b[0]-.002||o0[0]>b[2]+.002||o0[1]<b[1]-.002||o0[1]>b[3]+.002)continue;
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
        if(l.fit&&!l.fitted)continue;
        if(!set){set=true;const T=o.tint||[1,1,1];gl.useProgram(this.p);gl.uniform1f(this.u.n,o.night()?1:0);gl.uniform3f(this.u.t,T[0],T[1],T[2]);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.disable(gl.STENCIL_TEST)}
        const z=(map.getTerrain()&&map.queryTerrainElevation(l.g||l.p)||0)+(l.e||0),c=maplibregl.MercatorCoordinate.fromLngLat(l.p,0),s=c.meterInMercatorCoordinateUnits(),q=s*l.gl.s,F=new Float32Array(16);
        const ro=l.rot||[1,0],S=l.sc||[1,1],O=l.oc||[0,0],cs=ro[0],sn=ro[1],ox=c.x+(cs*(-O[0]*S[0])-sn*(-O[1]*S[1]))*s,oy=c.y+(sn*(-O[0]*S[0])+cs*(-O[1]*S[1]))*s;
        let gx=0,gy=0,zz=z;if(l.mdl&&map.getTerrain()){ /* caselli: seguono la pendenza del terreno (colonne sempre verticali, piano inclinato come la strada) */
          const nw=performance.now();if(!l.slT||nw-l.slT>2000){l.slT=nw;const hx=Math.max(5,l.fit.L*S[0]/2),hy=Math.max(5,l.fit.W*S[1]/2),
            el=(dx,dy)=>map.queryTerrainElevation(new maplibregl.MercatorCoordinate(c.x+dx*s,c.y+dy*s).toLngLat())||0;
            l.sl=[(el(cs*hx,sn*hx)-el(-cs*hx,-sn*hx))/(2*hx),(el(-sn*hy,cs*hy)-el(sn*hy,-cs*hy))/(2*hy)]}
          if(l.sl){gx=Math.max(-.15,Math.min(.15,l.sl[0]));gy=Math.max(-.15,Math.min(.15,l.sl[1]));zz=z-gx*O[0]*S[0]-gy*O[1]*S[1]}}
        for(let i=0;i<4;i++){F[i]=(matrix[i]*cs+matrix[4+i]*sn)*q*S[0]+matrix[8+i]*q*gx*S[0];F[4+i]=(-matrix[i]*sn+matrix[4+i]*cs)*q*S[1]+matrix[8+i]*q*gy*S[1];F[8+i]=matrix[8+i]*q;F[12+i]=matrix[i]*ox+matrix[4+i]*oy+matrix[8+i]*zz*s+matrix[12+i]}
        gl.uniformMatrix4fv(this.u.m,false,F);gl.bindBuffer(gl.ARRAY_BUFFER,l.gl.v);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,l.gl.i);
        const[a,d,k]=this.l,n=l.gl.nv;gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.SHORT,false,8,0);gl.enableVertexAttribArray(d);gl.vertexAttribPointer(d,3,gl.UNSIGNED_BYTE,true,4,n*8);gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,3,gl.UNSIGNED_BYTE,true,4,n*12);
        gl.drawElements(gl.TRIANGLES,l.gl.ni,l.gl.t,0)}
      if(gl.bindVertexArray)gl.bindVertexArray(vao);
      if(ch){vis=M.list.filter(l=>l.gl);M.n=vis.length;changed()}
      M.ms=performance.now()-t0;try{map.painter.context.setDirty()}catch(e){}
    }};
  M.add=before=>{if(!map.getLayer('mon3d'))map.addLayer(layer,before)};

  // ---- rilievo spianato sotto i monumenti: il DEM (SRTM) contiene anche gli edifici e sotto i grandi monumenti forma una "collina" ----
  // ogni tessera del rilievo passa di qui: dentro la sagoma (più 20 m) il terreno diventa piano alla quota del suolo intorno, poi raccorda fino a 60 m
  let FIDX=null;const FZ=new Map(),FBASE=new Map();
  const fIdx=()=>FIDX||(FIDX=fetch(url('zone.json')).then(r=>r.json()).then(a=>new Set(a.map(z=>z.join('_')))).catch(()=>(FIDX=null,new Set())));
  const fZone=k=>FZ.get(k)||(FZ.set(k,fetch(url('zone/'+k+'.json')).then(r=>r.json()).then(L=>L.map(l=>{
    let R=((l.fit&&l.fit.fix&&l.fit.fix.f)||l.f||[]).filter(g=>g.length>3);const K=kx(l.p[1]);
    if(!R.length){const rr=l.fit?Math.max(l.fit.L,l.fit.W)*.55:Math.min(l.r,60)*.7;R=[Array.from({length:25},(_,i)=>{const a=i/24*2*Math.PI;return[l.p[0]+rr*Math.cos(a)/K,l.p[1]+rr*Math.sin(a)/KY]})]}
    let b=[1e9,1e9,-1e9,-1e9];for(const g of R)for(const c of g){b=[Math.min(b[0],c[0]),Math.min(b[1],c[1]),Math.max(b[2],c[0]),Math.max(b[3],c[1])]}
    return{i:l.i,p:l.p,R,b}})).catch(()=>[])),FZ.get(k));
  M.flatTile=async function(z,x,y,buf){
    try{
      if(z<11||!M.on)return buf;const n=2**z,lon=t=>t/n*360-180,lat=t=>Math.atan(Math.sinh(Math.PI*(1-2*t/n)))*180/Math.PI;
      const W=lon(x),E=lon(x+1),N=lat(y),S=lat(y+1),m=.001;
      const ix=await Promise.race([fIdx(),new Promise(r=>setTimeout(()=>r(null),3000))]);if(!ix)return buf;
      const ks=[];for(let a=Math.floor(W-m);a<=Math.floor(E+m);a++)for(let c=Math.floor(S-m);c<=Math.floor(N+m);c++)if(ix.has(a+'_'+c))ks.push(a+'_'+c);if(!ks.length)return buf;
      const Ls=(await Promise.race([Promise.all(ks.map(fZone)),new Promise(r=>setTimeout(()=>r(null),4000))]));if(!Ls)return buf;
      const near=Ls.flat().filter(l=>l.b[2]>W-m&&l.b[0]<E+m&&l.b[3]>S-m&&l.b[1]<N+m);if(!near.length)return buf;
      const bmp=await createImageBitmap(new Blob([buf]));const cv=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(bmp.width,bmp.height):Object.assign(document.createElement('canvas'),{width:bmp.width,height:bmp.height});
      const cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(bmp,0,0);const sz=bmp.width,im=cx.getImageData(0,0,sz,sz),D=im.data;
      const hAt=j=>D[j]*256+D[j+1]+D[j+2]/256-32768,setH=(j,h)=>{const v=h+32768;D[j]=Math.floor(v/256);D[j+1]=Math.floor(v)%256;D[j+2]=Math.round((v%1)*256)%256};
      const px2lon=u=>lon(x+u/sz),py2lat=v=>lat(y+v/sz),lon2px=g=>((g+180)/360*n-x)*sz,lat2py=a=>((1-Math.log(Math.tan(Math.PI/4+a*Math.PI/360))/Math.PI)/2*n-y)*sz;
      let hit=false;
      for(const l of near){
        const K=kx(l.p[1]),Rm=l.R.map(g=>g.map(c=>[(c[0]-l.p[0])*K,(c[1]-l.p[1])*KY]));
        const dOut=(X,Y)=>{let ins=false,d=1e9;for(const g of Rm){for(let i=0,j=g.length-1;i<g.length;j=i++){const a=g[i],b=g[j];if((a[1]>Y)!==(b[1]>Y)&&X<(b[0]-a[0])*(Y-a[1])/(b[1]-a[1])+a[0])ins=!ins;
          const ex=b[0]-a[0],ey=b[1]-a[1],L2=ex*ex+ey*ey||1,t=Math.max(0,Math.min(1,((X-a[0])*ex+(Y-a[1])*ey)/L2));d=Math.min(d,Math.hypot(X-a[0]-t*ex,Y-a[1]-t*ey))}}return ins?0:d};
        const pad=100,u0=Math.max(0,Math.floor(lon2px(l.b[0]-pad/K))),u1=Math.min(sz-1,Math.ceil(lon2px(l.b[2]+pad/K))),v0=Math.max(0,Math.floor(lat2py(l.b[3]+pad/KY))),v1=Math.min(sz-1,Math.ceil(lat2py(l.b[1]-pad/KY)));
        if(u0>u1||v0>v1)continue;const P=[],ring=[];
        for(let v=v0;v<=v1;v++)for(let u=u0;u<=u1;u++){const X=(px2lon(u+.5)-l.p[0])*K,Y=(py2lat(v+.5)-l.p[1])*KY,d=dOut(X,Y),j=(v*sz+u)*4;P.push([j,d]);if(d>=60&&d<=100)ring.push(hAt(j))}
        const key=l.i+'@'+z;let base=FBASE.get(key);
        if(ring.length>=3){ring.sort((a,b)=>a-b);base=ring[Math.floor(ring.length*.25)];FBASE.set(key,base)}
        if(base==null){const ins=P.filter(q=>q[1]<=20).map(q=>hAt(q[0])).sort((a,b)=>a-b);if(!ins.length)continue;base=ins[0]}
        for(const[j,d]of P){if(d>=60)continue;const h=hAt(j),w=d<=20?1:1-(d-20)/40;setH(j,h+(base-h)*w);hit=true}}
      if(!hit)return buf;cx.putImageData(im,0,0);
      const blob=cv.convertToBlob?await cv.convertToBlob({type:'image/png'}):await new Promise(r=>cv.toBlob(r,'image/png'));return await blob.arrayBuffer()
    }catch(e){console.warn('rilievo monumenti',e);return buf}};

  // ---- caselli autostradali (OpenStreetMap barrier=toll_booth): modello 3D generico girato secondo la strada ----
  M.setTolls=function(T){ // T=[{id,p:[lon,lat],brg:gradi della strada,n:nome}]
    /* si aggancia alla pensilina di OpenStreetMap sotto il casello (posizione, rotazione, misure) e la nasconde; se non c'è resta sul punto, girato secondo la strada */
    /* un casello già sistemato resta lo stesso anche se il gruppo di punti OSM cambia nome (altrimenti l'aggancio ripartirebbe da capo a ogni aggiornamento) */
    const old=zones.get('caselli')||[];
    const L=T.map(t=>{const i='casello-'+t.id,o=old.find(l=>l.i===i||dist(l.p0,t.p)<80);if(o){if(t.n)o.n=t.n;return o}
      const l={i,mdl:'casello',n:t.n||'Casello',p:t.p.slice(),r:40,h:8,d:0,f:[],fb:[],b:[t.p[0],t.p[1],t.p[0],t.p[1]],fit:{b:t.brg+90,L:43.5,W:24,cx:0,cy:0,on:1,dw:15}};
      l.fitN=0;l.p0=l.p.slice();l.fitH=fitHash(l);return l});
    const same=L.length===old.length&&L.every((l,k)=>l===old[k]);if(same)return;
    zones.set('caselli',L);M.list=[...zones.values()].flat();changed()};
  return M};
})();
