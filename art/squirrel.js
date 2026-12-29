import * as T from "three";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
const mat=(color,roughness=.5,clearcoat=.2)=>new T.MeshPhysicalMaterial({color,roughness,clearcoat,clearcoatRoughness:.4,sheen:.5,sheenColor:new T.Color("#ffb27a"),sheenRoughness:.5});
const furry=(c,len,d)=>{const m=mat(c,.8,0);m.sheen=0;m.userData.fur={len,d};return m};const FUR=()=>furry("#ee4e0c",.13,1500),TAIL=()=>furry("#d8420a",.62,620),DEEP=()=>furry("#b93604",.06,1200),CREAM=()=>furry("#fff1e0",.12,1500),DARK=()=>mat("#1d1210",.18,1),WHITE=()=>mat("#ffffff",.2,.8),PINK=()=>mat("#ff9d80",.5,.2);
const put=(g,geo,m,x=0,y=0,z=0,s=[1,1,1],r=[0,0,0])=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(...s);o.rotation.set(...r);o.castShadow=o.receiveShadow=true;g.add(o);return o};
const ball=(r=1,n=72)=>new T.SphereGeometry(r,n,Math.round(n*.75));
const V=p=>new T.Vector3(...p);
/** A tube whose thickness changes along the way. */
function limb(g,pts,rad,m){const c=new T.CatmullRomCurve3(pts.map(V),false,"centripetal"),N=160,K=48,f=c.computeFrenetFrames(N),pos=[],idx=[],flow=[];const rc=new T.SplineCurve(rad.map((x,i)=>new T.Vector2(x,i)));const R=t=>{return rc.getPoint(t).x};
for(let i=0;i<=N;i++){const p=c.getPointAt(i/N),r=R(i/N);for(let j=0;j<=K;j++){const a=j/K*Math.PI*2,n=f.normals[i],b=f.binormals[i],q=f.tangents[i];flow.push(q.x,q.y,q.z);pos.push(p.x+r*(Math.cos(a)*n.x+Math.sin(a)*b.x),p.y+r*(Math.cos(a)*n.y+Math.sin(a)*b.y),p.z+r*(Math.cos(a)*n.z+Math.sin(a)*b.z))}}
for(let i=0;i<N;i++)for(let j=0;j<K;j++){const a=i*(K+1)+j,b=a+K+1;idx.push(a,a+1,b,b,a+1,b+1)}
const q=new T.BufferGeometry();q.setAttribute("position",new T.Float32BufferAttribute(pos,3));q.setIndex(idx);q.setAttribute("color",new T.Float32BufferAttribute(flow,3));q.computeVertexNormals();m.side=T.DoubleSide;put(g,q,m);put(g,ball(rad[0]),m,...pts[0]);put(g,ball(rad.at(-1)),m,...pts.at(-1))}
export function acorn(g,x,y,z,s=1,r=[0,0,0]){const a=new T.Group();a.position.set(x,y,z);a.scale.setScalar(s);a.rotation.set(...r);g.add(a);
const pr=[];for(let i=0;i<=60;i++){const t=i/60,yy=-1.35+t*1.65;pr.push(new T.Vector2(Math.max(.001,Math.pow(Math.sin(Math.min(1,t*1.02)*Math.PI/2),.62)*.95),yy))}put(a,new T.LatheGeometry(pr,96),mat("#c9803a",.28,.9));put(a,new T.ConeGeometry(.07,.2,24),mat("#8a5526"),0,-1.4,0,[1,1,1],[Math.PI,0,0]);
const cap=mat("#6d4022",.7,.05);put(a,new T.SphereGeometry(1.12,80,50,0,Math.PI*2,0,Math.PI*.52),cap,0,.22,0,[1,.72,1]);put(a,new T.TorusGeometry(1.06,.1,24,100),cap,0,.2,0,[1,1,1],[Math.PI/2,0,0]);
const knob=ball(.1,14);for(let row=0;row<8;row++){const th=.16+row*.185,n=Math.max(5,Math.round(Math.sin(th)*36));for(let k=0;k<n;k++){const ph=(k+(row%2)*.5)/n*Math.PI*2;put(a,knob,cap,1.1*Math.sin(th)*Math.cos(ph),.22+.8*Math.cos(th),1.1*Math.sin(th)*Math.sin(ph),[1,.8,1])}}
limb(a,[[0,.95,0],[.03,1.2,0],[.14,1.42,0]],[.11,.09,.12],mat("#5a3218",.7,0));return a}
export function head(mood,look=[0,0]){const g=new T.Group(),fur=FUR(),cream=CREAM(),dark=DARK();
put(g,ball(1,96),fur,0,0,0,[1.08,.98,.98]);for(const s of[-1,1]){put(g,ball(.52),cream,s*.36,-.36,.6,[1.05,.86,.8]);
const e=new T.Group();e.position.set(s*.62,.78,-.05);e.rotation.set(-.05,0,-s*.3);g.add(e);limb(e,[[0,-.2,0],[0,.22,0],[s*.03,.62,0],[s*.05,.86,0]],[.36,.34,.17,.05],fur);limb(e,[[0,-.02,.2],[0,.25,.23],[s*.03,.52,.13]],[.17,.17,.06],PINK());
const x=s*.4,y=.14;if(mood==="happy"){limb(g,[[x-.19,y-.04,.93],[x-.1,y+.1,.97],[x,y+.14,.98],[x+.1,y+.1,.97],[x+.19,y-.04,.93]].map(p=>[p[0],p[1],Math.sqrt(Math.max(0,1-(p[0]/1.08)**2-(p[1]/.98)**2))*.98+.1]),[.06,.065,.06],dark)}
else{const z=Math.sqrt(1-(x/1.08)**2-(y/.98)**2)*.98;put(g,ball(.25),dark,x,y,z-.03,[.92,1.1,.5],[0,s*.38,0]);put(g,ball(.066,24),new T.MeshBasicMaterial({color:"#fff"}),x+look[0]*.09-.05,y+.1+look[1]*.08,z+.09);put(g,ball(.038,20),new T.MeshBasicMaterial({color:"#fff"}),x+.08,y-.1,z+.085);limb(g,[[x-s*.17,.62,z+.0],[x,.62,z+.03],[x+s*.18,.5,z-.04]],[.045,.055,.04],mat("#8f2b04",.8,0))}}
put(g,ball(.4),cream,0,-.42,.72,[1,.7,.75]);put(g,ball(.15),dark,0,-.17,1.06,[1.15,.82,.8]);
const lip=mat("#7a2a16",.5,.2);limb(g,[[-.3,-.42,1.02],[-.15,-.5,1.07],[0,-.4,1.1],[.15,-.5,1.07],[.3,-.42,1.02]],[.028,.036,.03,.036,.028],lip);
for(const s of[-1,1])put(g,new T.BoxGeometry(.13,.2,.06),WHITE(),s*.072,-.57,1.01);return g}
function paw(g,x,y,z,s=.3,m=DEEP()){put(g,ball(s),m,x,y,z,[1,.85,.9]);for(const k of[-1,0,1])put(g,ball(s*.4,30),m,x+k*s*.5,y-s*.35,z+s*.6)}
const noise=(x,z)=>Math.sin(x*3.1+z*1.7)*.5+Math.sin(x*1.3-z*4.3+1)*.35+Math.sin(x*7.3+z*6.1)*.16+Math.sin(x*13.7-z*11.9)*.09;
/** Flat earth that runs the whole width of the panel, in front of and beside the heap. */
function ground(g){const m=mat("#5f3418",.95,0);m.sheen=0;m.vertexColors=true;const q=new T.PlaneGeometry(46,14,900,200);q.rotateX(-Math.PI/2);const p=q.attributes.position,col=[];
for(let i=0;i<p.count;i++){const x=p.getX(i)-11,t=(p.getZ(i)+7)/14,z=-1+.45*Math.sin(x*.55)+.25*Math.sin(x*1.4+1)+t*13,n=noise(x*.45,z*.6),e=Math.min(1,t*9);p.setXYZ(i,x,-2.02-(1-e)*.5+n*.12,z);const k=.9+n*.1;col.push(k,k,k)}
q.setAttribute("color",new T.Float32BufferAttribute(col,3));q.computeVertexNormals();put(g,q,m);
let sd=11;const R=()=>(sd=sd*16807%2147483647)/2147483647,lm=mat("#643a1d",.95,0);lm.sheen=0;for(let i=0;i<70;i++){const x=-31+R()*38,z=.2+R()*5,s=.05+R()*R()*.24;if(Math.hypot(x,z)<6.4)continue;const o=new T.IcosahedronGeometry(1,2),v=o.attributes.position;for(let k=0;k<v.count;k++){const e=1+.16*noise(v.getX(k)*2+i,v.getZ(k)*2+v.getY(k)*3);v.setXYZ(k,v.getX(k)*e,v.getY(k)*e,v.getZ(k)*e)}o.computeVertexNormals();put(g,o,lm,x,-1.95+s*.4,z,[s*1.2,s*.85,s],[R(),R()*3,R()])}}
/** A heap of earth with a real hole in it, and loose lumps around it. */
function dirt(g){const m=mat("#5f3418",.95,0);m.sheen=0;m.vertexColors=true;const pr=[[2.0,-3.4],[2.4,-1.6],[2.55,-.4],[2.72,.02],[3.0,.16],[3.45,.0],[4.0,-.55],[4.8,-1.25],[5.6,-1.75],[6.3,-1.95]],c=new T.SplineCurve(pr.map(p=>new T.Vector2(...p))),q=new T.LatheGeometry(c.getPoints(150),260),p=q.attributes.position,col=[];
for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.hypot(x,z),n=noise(x,z),w=r>2.5?1:0;p.setXYZ(i,x*(1+.012*n),y+w*n*.13,z*(1+.012*n));const k=y<-.1&&r<2.75?Math.max(.05,.7+(y+.1)*.9):.93+n*.1;col.push(k,k,k)}
q.setAttribute("color",new T.Float32BufferAttribute(col,3));q.computeVertexNormals();m.side=T.DoubleSide;put(g,q,m);
let sd=5;const R=()=>(sd=sd*16807%2147483647)/2147483647,lm=mat("#643a1d",.95,0);lm.sheen=0;for(let i=0;i<90;i++){const a=R()*6.283,rr=2.95+R()*2.4,s=.05+R()*R()*.2,o=new T.IcosahedronGeometry(1,2),v=o.attributes.position;for(let k=0;k<v.count;k++){const e=1+.16*noise(v.getX(k)*2+i,v.getZ(k)*2+v.getY(k)*3);v.setXYZ(k,v.getX(k)*e,v.getY(k)*e,v.getZ(k)*e)}o.computeVertexNormals();const y=c.getPoints(60).reduce((b,p)=>Math.abs(p.x-rr)<Math.abs(b.x-rr)?p:b).y;put(g,o,lm,Math.cos(a)*rr,y+s*.5,Math.sin(a)*rr,[s*1.2,s*.85,s],[R(),R()*3,R()])}}
const P={
 hug:{size:[1500,1500],cam:9.6,shift:[.75,.1],draw(g){const f=FUR(),d=DEEP();
  limb(g,[[-1.1,-3,-.9],[-2.6,-2.7,-1.1],[-3.4,-1,-1.2],[-2.7,1,-1.2],[-3,2.5,-1.1],[-1.9,3.1,-1],[-1.5,2.2,-.9]],[.4,.85,1.12,1.05,1,.72,.5],TAIL());
  put(g,ball(1),f,-.15,-1.75,0,[1.55,1.8,1.35]);put(g,ball(1),CREAM(),.12,-1.75,.55,[1.08,1.45,1]);
  for(const s of[-1,1]){put(g,ball(1),f,s*1.05-.1,-2.75,.5,[.72,.82,.95]);put(g,ball(1),d,s*1.05-.1,-3.42,1.05,[.55,.28,.86])}
  const h=head("happy");h.position.set(.0,1.05,.35);h.scale.setScalar(1.42);h.rotation.set(.05,.16,-.1);g.add(h);
  acorn(g,.85,-1.75,1.95,1.18,[.12,0,-.16]);
  limb(g,[[-1.15,-.8,.8],[-1.2,-1.6,1.9],[-.2,-1.9,2.75],[.35,-1.85,3.0]],[.4,.36,.32,.3],f);paw(g,.45,-1.85,3.05,.36,d);
  limb(g,[[1.0,-.75,.7],[2.1,-1.3,1.4],[2.25,-2.2,2.3],[1.75,-2.45,2.75]],[.4,.36,.32,.3],f);paw(g,1.65,-2.45,2.85,.34,d)}},
 peek:{size:[1800,1100],cam:7,shift:[-.75,0],draw(g){const f=FUR(),d=DEEP();limb(g,[[1.9,-4,-1.4],[3.3,-2.4,-1.5],[3.9,-.4,-1.6],[3,1.1,-1.6],[2.3,1.75,-1.5]],[.9,1.1,1.15,1,.6],TAIL());put(g,ball(1),f,0,-3.1,-.6,[1.7,1.8,1.2]);
  const h=head("look",[0,-.6]);h.position.set(0,-.35,0);h.scale.setScalar(1.75);h.rotation.set(.22,-.08,.06);g.add(h);for(const s of[-1,1])paw(g,s*2.35,-2.35,1.5,.46,d)}},
 paws:{size:[1800,1100],cam:7,shift:[-.75,0],draw(g){for(const s of[-1,1])paw(g,s*2.35,-2.35,1.5,.46,DEEP())}},
 hole:{size:[3500,1200],cam:12,left:11.5,high:15,shift:[0,-1.55],draw(g){const f=FUR(),d=DEEP();dirt(g);ground(g);
  // Head first: he has gone in up to his waist, with both feet and the tail still in the air.
  const he=new T.Group();he.position.set(-.1,1.75,-.1);he.scale.setScalar(1.24);g.add(he);
  limb(he,[[-.2,.3,-.8],[-1.5,1.3,-1],[-2.2,2.4,-1],[-1.5,3.1,-1],[-.95,2.5,-.9]],[.5,.95,1.05,.9,.55],TAIL());put(he,ball(1),f,.3,-1.8,0,[1.6,2.4,1.35]);
  for(const [s,a]of[[-1,.12],[1,-.35]]){limb(he,[[.3+s*.75,-.2,.4],[.3+s*1.0,.9,.7],[.3+s*(1.15-a),1.75,.6]],[.72,.5,.34],f);put(he,ball(1),d,.3+s*(1.2-a),2.05,.75,[.42,.78,.36],[.3,0,-s*.25])}
  acorn(g,-3.75,.5,.2,.74,[.35,0,1.05])}},
 acorn:{size:[600,600],cam:3.3,draw(g){acorn(g,0,.02,0,1,[.2,0,-.3])}},
};
function grow(scene){scene.updateMatrixWorld(true);const list=[];scene.traverse(o=>{if(o.isMesh&&o.material.userData.fur)list.push(o)});
const S=6,strand=new T.ConeGeometry(1,1,5,S,true);strand.translate(0,.5,0);const p=strand.attributes.position,nn=strand.attributes.normal,col=[];for(let i=0;i<p.count;i++){const y=p.getY(i);p.setZ(i,p.getZ(i)+0);nn.setXYZ(i,0,1,0);const k=.62+.5*y;col.push(k,k,k)}strand.setAttribute("color",new T.Float32BufferAttribute(col,3));
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
for(const o of list){const {len,d}=o.material.userData.fur,geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry;if(!geo.attributes.normal)geo.computeVertexNormals();const hasFlow=!!geo.attributes.color;const w=new T.Mesh(geo);const sm=new MeshSurfaceSampler(w).setRandomGenerator?.(rnd).build()??new MeshSurfaceSampler(w).build();
const m4=o.matrixWorld,nm=new T.Matrix3().getNormalMatrix(m4),sc=new T.Vector3().setFromMatrixScale(m4),big=Math.cbrt(sc.x*sc.y*sc.z);geo.computeBoundingSphere();
// area in world size, roughly
let area=0;const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),P=geo.attributes.position;for(let i=0;i<P.count;i+=3){a.fromBufferAttribute(P,i).applyMatrix4(m4);b.fromBufferAttribute(P,i+1).applyMatrix4(m4);c.fromBufferAttribute(P,i+2).applyMatrix4(m4);area+=b.sub(a).cross(c.sub(a)).length()/2}
const N=Math.min(90000,Math.round(area*d)),mm=new T.MeshStandardMaterial({color:"#fff",roughness:.75,vertexColors:true,side:T.DoubleSide,envMapIntensity:.9}),I=new T.InstancedMesh(strand,mm,N),base=o.material.color,q=new T.Quaternion(),up=new T.Vector3(0,1,0),M=new T.Matrix4(),pt=new T.Vector3(),n=new T.Vector3(),fl=new T.Color(),dir=new T.Vector3(),C=new T.Color();let k=0;
for(let i=0;i<N;i++){hasFlow?sm.sample(pt,n,fl):sm.sample(pt,n);pt.applyMatrix4(m4);n.applyMatrix3(nm).normalize();if(n.z<-.35)continue;hasFlow?dir.set(fl.r,fl.g,fl.b).transformDirection(m4):dir.set(0,-1,.15);dir.addScaledVector(n,-dir.dot(n));dir.multiplyScalar(len>.3?1.15:hasFlow?1.2:.42);dir.add(n).add(new T.Vector3(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(.7)).normalize();
q.setFromUnitVectors(up,dir);const l=len*(.6+rnd()*.7),t=len>.3?.034:.02;M.compose(pt,q,new T.Vector3(t,l,t));I.setMatrixAt(k,M);C.copy(base).offsetHSL((rnd()-.5)*.02,0,(rnd()-.5)*.09);I.setColorAt(k++,C)}
I.count=k;I.receiveShadow=true;I.frustumCulled=false;scene.add(I)}}
const r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.shadowMap.enabled=true;r.shadowMap.type=T.VSMShadowMap;const room=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.05).texture;
window.draw=n=>{const p=P[n],[w,h]=p.size,sc=new T.Scene();sc.environment=room;sc.environmentIntensity=.7;const sun=new T.DirectionalLight("#fff3e2",2.5);sun.position.set(-4,8,10);sun.castShadow=true;sun.shadow.mapSize.set(p.left?8192:2048,p.left?4096:2048);sun.shadow.radius=8;sun.shadow.blurSamples=20;sun.shadow.bias=-.0006;Object.assign(sun.shadow.camera,{left:p.left?-30:-8,right:p.left?12:8,top:p.left?14:8,bottom:p.left?-16:-8,far:60});sc.add(sun);const b=new T.DirectionalLight("#ffd0a8",1.6);b.position.set(6,4,-6);sc.add(b);const g=new T.Group();sc.add(g);p.draw(g);if(p.shift)g.position.set(...p.shift,0);grow(sc);
const c=new T.OrthographicCamera(-p.cam/2*w/h-(p.left??0),p.cam/2*w/h-(p.left??0),p.cam/2,-p.cam/2,.1,80);c.position.set(0,p.high??1.5,30);c.lookAt(0,0,0);r.setPixelRatio(1);r.setSize(w,h,false);r.render(sc,c);return r.domElement.toDataURL("image/png")};window.ready=true;
