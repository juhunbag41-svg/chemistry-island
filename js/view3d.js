// 본섬(scene "out")의 3D 보기. 게임 규칙·충돌·저장은 index.html 의 2D 좌표(타일 16px)를 그대로 쓰고, 여기서는 그리기만 한다.
// 켜는 법: 주소 뒤에 ?3d=1. 불러오지 못하면 기존 2D 화면이 그대로 쓰인다.
// 좌표: 2D (px, py) → 3D (x = px/16, z = py/16). 걷는 땅의 높이는 0(2D 지도와 충돌이 같도록 평평하게 둔다).
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {makeBattle3} from "./battle3d.js";
import {makeGolem} from "./golem3d.js";
import {makeIce3} from "./ice3d.js";

const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setSize(960,600,false);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const el=renderer.domElement;el.id="cv3d";el.style.cssText="position:absolute;left:0;top:0;width:960px;height:600px;display:none";
cv.parentNode.insertBefore(el,cv);
const scene3=new THREE.Scene();scene3.fog=new THREE.Fog("#bfe6ff",34,72);
// 위는 맑은 하늘색, 아래는 깊은 바다색으로 번지는 배경(시간대 색을 곱한다)
const sky3=document.createElement("canvas");sky3.width=4;sky3.height=256;
const sky3Tex=new THREE.CanvasTexture(sky3);sky3Tex.colorSpace=THREE.SRGBColorSpace;scene3.background=sky3Tex;
let sky3Key="";
function paintSky3(c){
  const key=c.map(v=>v>>2).join();if(key===sky3Key)return;sky3Key=key;
  const g=sky3.getContext("2d"),gr=g.createLinearGradient(0,0,0,256),col=(r,gg,b)=>`rgb(${r*c[0]/255|0},${gg*c[1]/255|0},${b*c[2]/255|0})`;
  gr.addColorStop(0,col(150,208,250));gr.addColorStop(.4,col(196,232,255));gr.addColorStop(1,col(64,150,205));
  g.fillStyle=gr;g.fillRect(0,0,4,256);sky3Tex.needsUpdate=true;
  scene3.fog.color.setRGB(196/255*c[0]/255,232/255*c[1]/255,255/255*c[2]/255,THREE.SRGBColorSpace);
}
const camera=new THREE.PerspectiveCamera(36,1.6,.1,160);
const hemi=new THREE.HemisphereLight("#ffffff","#8fbf6a",1.5),sun=new THREE.DirectionalLight("#fff2d6",2.1);
sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:1,far:60});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;
scene3.add(hemi,sun,sun.target);

const mats=new Map(),M=(c,o={})=>{const k=c+JSON.stringify(o);if(!mats.has(k))mats.set(k,new THREE.MeshLambertMaterial(Object.assign({color:c},o)));return mats.get(k)};
// 밤이 되면 창문과 처마 등이 따뜻하게 켜진다(낮에는 예전 색 그대로)
const winMat=new THREE.MeshLambertMaterial({color:"#9fdcf3",emissive:"#245468"}),lampMat=new THREE.MeshLambertMaterial({color:"#ffe9b8",emissive:"#6a4a22"});
const BOX=new THREE.BoxGeometry(1,1,1),BALL=new THREE.IcosahedronGeometry(1,1),SPH=new THREE.SphereGeometry(1,16,12),CYL=new THREE.CylinderGeometry(1,1,1,10),CONE=new THREE.ConeGeometry(1,1,9),PYR=new THREE.ConeGeometry(1,1,4),ROCK=new THREE.DodecahedronGeometry(1);
// part(부모, 모양, 색, [x,y,z], [sx,sy,sz])
function part(p,geo,mat,pos,scl,cast=true){const m=new THREE.Mesh(geo,typeof mat==="string"?M(mat):mat);m.position.set(...pos);if(scl)m.scale.set(...scl);m.castShadow=cast;m.receiveShadow=true;p.add(m);return m}
const group=(x=0,y=0,z=0,p=scene3)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);return g};
// 묶음 안의 도형을 재료별로 합친다(그리기 횟수를 줄여 휴대전화에서도 돌아가게)
function merged(src){src.updateMatrixWorld(true);const by=new Map();
  src.traverse(o=>{if(!o.isMesh)return;const k=o.material.uuid+(o.castShadow?"s":"");if(!by.has(k))by.set(k,{m:o.material,cast:o.castShadow,g:[]});
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.deleteAttribute("uv");g.applyMatrix4(o.matrixWorld);by.get(k).g.push(g)});
  return[...by.values()].map(b=>({geo:mergeGeometries(b.g),mat:b.m,cast:b.cast}))}
function bake(src,target=scene3){for(const{geo,mat,cast}of merged(src)){const m=new THREE.Mesh(geo,mat);m.castShadow=cast;m.receiveShadow=true;target.add(m)}}
// 같은 모양을 여러 곳에: [x, z, 크기, 회전]
function instances(proto,list,target=scene3){if(!list.length)return;const d=new THREE.Object3D();
  for(const{geo,mat,cast}of merged(proto)){const im=new THREE.InstancedMesh(geo,mat,list.length);im.castShadow=cast;im.receiveShadow=true;im.frustumCulled=false;
    list.forEach(([x,z,s=1,r=0,y=0],i)=>{d.position.set(x,y,z);d.scale.setScalar(s);d.rotation.set(0,r,0);d.updateMatrix();im.setMatrixAt(i,d.matrix)});target.add(im)}}
let seed=99;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

// ---------- 지형 ----------
const COL={[T.SAND]:["#efd39c","#ead096"],[T.GRASS]:["#8fd353","#87cb4d"],[T.PATH]:["#d9b57e","#d3ae77"],[T.SNOW]:["#f2f8ff","#e8f1fc"],[T.PLAZA]:["#d8cbb2","#cfc1a6"],[T.DECK]:["#c8915a","#bd8750"]};
const land=new THREE.Group(),water=new THREE.Group(),bridge=group(),bridgeBroken=group();
for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){
  const t=OUT.tiles[ti(x,y)],cx=x+.5,cz=y+.5;
  if(t===T.WATER)continue;
  if(t===T.RIVER||t===T.POND){part(land,BOX,"#b8905e",[cx,-.65,cz],[1,.5,1],false);part(water,BOX,M(t===T.POND?"#bfeaf8":"#4fc0ea",{transparent:true,opacity:.88}),[cx,-.2,cz],[1,.12,1],false);continue}
  if(t===T.BRIDGE){part(land,BOX,"#b8905e",[cx,-.65,cz],[1,.5,1],false);part(water,BOX,M("#4fc0ea",{transparent:true,opacity:.88}),[cx,-.2,cz],[1,.12,1],false);
    const ok=new THREE.Group();for(let i=0;i<4;i++)part(bridge,BOX,i%2?"#b57b45":"#c48a52",[cx-.375+i*.25,-.06,cz],[.23,.12,1]);
    for(const sd of[-1,1]){const rz=cz+sd*.46;part(bridge,BOX,"#8a5a34",[cx,.3,rz],[1,.07,.07]);part(bridge,BOX,"#8a5a34",[cx,.16,rz],[1,.05,.05]);part(bridge,BOX,"#6a4424",[cx-.45,.14,rz],[.1,.4,.1]);
      if(x%3===0){part(bridge,CYL,"#4a4a50",[cx-.45,.5,rz],[.03,.3,.03]);part(bridge,SPH,lampMat,[cx-.45,.68,rz],[.1,.12,.1])}}
    part(bridge,BOX,"#6a4424",[cx,-.2,cz-.4],[1,.1,.1]);part(bridge,BOX,"#6a4424",[cx,-.2,cz+.4],[1,.1,.1]);
    part(bridgeBroken,BOX,"#8a6a4a",[cx+(rnd()-.5)*.4,-.14,cz+(rnd()-.5)*.3],[.35,.08,.5]);continue}
  const c=COL[t]||COL[T.GRASS];
  part(land,BOX,c[(x*374+y*91+(x*y)%5)%7<2?1:0],[cx,-.08,cz],[1.002,.16,1.002],false);
  // 바다를 향한 절벽 가장자리의 늘어진 잔디
  if(t===T.GRASS)for(const[dx,dz]of[[0,1],[1,0],[-1,0]])if(!inb(x+dx,y+dz)||OUT.tiles[ti(x+dx,y+dz)]===T.WATER)for(let i=-1;i<=1;i++)part(land,BALL,"#6fbb3f",[cx+dx*.47+(dz?i*.33:0),-.14,cz+dz*.47+(dx?i*.33:0)],[.19,.14,.19],false);
}
bake(land);bake(water);
// 섬 가장자리: 잔디 단 아래로 흙과 바위가 각지게 좁아지며 내려간다(얼음섬과 같은 방식)
const foam3=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.4,depthWrite:false,side:THREE.DoubleSide});
{const ground=(x,y)=>{if(x<0||y<0||x>=MW||y>=MH)return false;const t=OUT.tiles[ti(x,y)];return t!==T.WATER&&t!==T.RIVER&&t!==T.POND&&t!==T.BRIDGE};
  const loops=[];{const next=new Map(),key=(x,y)=>x+","+y,edge=(ax,ay,bx,by)=>{const k=key(ax,ay);if(!next.has(k))next.set(k,[]);next.get(k).push([bx,by])};
    for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){if(!ground(x,y))continue;
      if(!ground(x,y-1))edge(x,y,x+1,y);if(!ground(x+1,y))edge(x+1,y,x+1,y+1);if(!ground(x,y+1))edge(x+1,y+1,x,y+1);if(!ground(x-1,y))edge(x,y+1,x,y)}
    while(next.size){const first=next.keys().next().value,pts=[];let p=first.split(",").map(Number);for(;;){const k=key(...p),a=next.get(k);if(!a)break;pts.push(p);p=a.pop();if(!a.length)next.delete(k)}if(pts.length>3)loops.push(pts)}}
  const round=pts=>{let q=pts.map((p,i)=>{const n=pts[(i+1)%pts.length];return[(p[0]+n[0])/2,(p[1]+n[1])/2]});
    for(let r=0;r<2;r++){const o=[];q.forEach((p,i)=>{const n=q[(i+1)%q.length];o.push([p[0]*.75+n[0]*.25,p[1]*.75+n[1]*.25],[p[0]*.25+n[0]*.75,p[1]*.25+n[1]*.75])});q=o}return q};
  const offset=(q,d)=>q.map((p,i)=>{const a=q[(i+q.length-1)%q.length],b=q[(i+1)%q.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return[p[0]+dy/l*d,p[1]-dx/l*d]});
  let fs=211;const fr=()=>(fs=(fs*16807)%2147483647)/2147483647;
  const faceted=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide});
  const wall=(rings,mat)=>{const pos=[],col=[];const push=(p,y,c)=>{pos.push(p[0],y,p[1]);col.push(c.r,c.g,c.b)};
    for(let r=0;r+1<rings.length;r++){const A=rings[r],B=rings[r+1],ca=new THREE.Color(A.color),cb=new THREE.Color(B.color),n=A.pts.length;
      for(let i=0;i<n;i++){const j=(i+1)%n,sh=mat?1:.92+fr()*.16,c1=ca.clone().multiplyScalar(sh),c2=cb.clone().multiplyScalar(sh);
        push(A.pts[i],A.y[i],c1);push(B.pts[i],B.y[i],c2);push(A.pts[j],A.y[j],c1);push(A.pts[j],A.y[j],c1);push(B.pts[i],B.y[i],c2);push(B.pts[j],B.y[j],c2)}}
    const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("color",new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
    const m=new THREE.Mesh(g,mat||faceted);m.receiveShadow=!mat;if(mat)m.renderOrder=2;scene3.add(m)};
  for(const pts of loops){const q=round(pts),few=q.filter((_,i)=>i%4===0),ring=(d,y,j,color)=>{const o=offset(few,d);return{color,pts:o.map(([x,z])=>[x+(fr()-.5)*j,z+(fr()-.5)*j]),y:o.map(()=>y+(fr()-.5)*j*.5)}};
    wall([ring(.1,-.1,0,"#78c844"),ring(.08,-.3,.05,"#b98c55"),ring(.02,-.85,.3,"#a8743f"),ring(-.4,-1.8,.5,"#8a5a36"),ring(-1,-3.2,.6,"#6a4a3a"),ring(-1.8,-4.8,.7,"#4e4048")]);
    const fr2=(d,c)=>{const o=offset(few,d);return{color:c,pts:o,y:o.map(()=>-.6)}};wall([fr2(.42,"#ffffff"),fr2(1,"#a8e6f4")],foam3)}}
// 타일 모서리를 가리는 둥근 땅 겹: 모래(바탕) → 잔디 → 흙길 순으로 부드러운 윤곽을 한 겹씩 덮는다
{const inb2=(x,y)=>x>=0&&y>=0&&x<MW&&y<MH,tt=(x,y)=>inb2(x,y)?OUT.tiles[ti(x,y)]:T.WATER;
  const trace=inside=>{const next=new Map(),key=(x,y)=>x+","+y,edge=(ax,ay,bx,by)=>{const k=key(ax,ay);if(!next.has(k))next.set(k,[]);next.get(k).push([bx,by])};
    for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){if(!inside(x,y))continue;
      if(!inside(x,y-1))edge(x,y,x+1,y);if(!inside(x+1,y))edge(x+1,y,x+1,y+1);if(!inside(x,y+1))edge(x+1,y+1,x,y+1);if(!inside(x-1,y))edge(x,y+1,x,y)}
    const loops=[];while(next.size){const first=next.keys().next().value,pts=[];let p=first.split(",").map(Number);for(;;){const k=key(...p),a=next.get(k);if(!a)break;pts.push(p);p=a.pop();if(!a.length)next.delete(k)}if(pts.length>3)loops.push(pts)}return loops};
  const round=pts=>{let q=pts.map((p,i)=>{const n=pts[(i+1)%pts.length];return[(p[0]+n[0])/2,(p[1]+n[1])/2]});
    for(let r=0;r<2;r++){const o=[];q.forEach((p,i)=>{const n=q[(i+1)%q.length];o.push([p[0]*.75+n[0]*.25,p[1]*.75+n[1]*.25],[p[0]*.25+n[0]*.75,p[1]*.25+n[1]*.75])});q=o}return q};
  const offset=(q,d)=>q.map((p,i)=>{const a=q[(i+q.length-1)%q.length],b=q[(i+1)%q.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return[p[0]+dy/l*d,p[1]-dx/l*d]});
  const area=q=>{let a=0;q.forEach((p,i)=>{const n=q[(i+1)%q.length];a+=p[0]*n[1]-n[0]*p[1]});return a/2};
  const inPoly=(pt,q)=>{let c=false;for(let i=0,j=q.length-1;i<q.length;j=i++){const a=q[i],b=q[j];if((a[1]>pt[1])!==(b[1]>pt[1])&&pt[0]<(b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
  // 바깥 윤곽은 모양으로, 안쪽 윤곽(호수·광장 등)은 구멍으로 만든다
  const layer=(inside,top,depth,color,grow)=>{const L=trace(inside).map(pts=>offset(round(pts),grow)),outers=[],holes=[];
    for(const q of L)(area(q)>0?outers:holes).push(q);
    const shapes=outers.map(q=>({q,a:area(q),sh:new THREE.Shape(q.map(([x,y])=>new THREE.Vector2(x,y)))}));
    for(const h of holes){const o=shapes.filter(s=>inPoly(h[0],s.q)).sort((a,b)=>a.a-b.a)[0];if(o)o.sh.holes.push(new THREE.Path(h.map(([x,y])=>new THREE.Vector2(x,y))))}
    for(const s of shapes){const geo=new THREE.ExtrudeGeometry(s.sh,{depth,bevelEnabled:false});geo.rotateX(Math.PI/2);const m=part(scene3,geo,color,[0,top,0],null,false);m.receiveShadow=true}};
  layer((x,y)=>[T.SAND,T.GRASS,T.PATH].includes(tt(x,y)),.012,.2,"#efd39c",.1);
  layer((x,y)=>tt(x,y)===T.GRASS,.022,.2,"#8fd353",.1);
  layer((x,y)=>tt(x,y)===T.PATH,.032,.2,"#d9b57e",.06);
  layer((x,y)=>tt(x,y)===T.DECK,.042,.2,"#c8915a",.05);layer((x,y)=>tt(x,y)===T.PLAZA,.042,.2,"#d8cbb2",.05);layer((x,y)=>tt(x,y)===T.SNOW,.042,.2,"#f2f8ff",.05);
  // 잔디 위 은은한 색 얼룩
  const dm=(c,a)=>M(c,{transparent:true,opacity:a,depthWrite:false}),disc=new THREE.CircleGeometry(1,14).rotateX(-Math.PI/2),spots=[[],[]];
  for(let y=1;y<MH-1;y++)for(let x=1;x<MW-1;x++)if(tt(x,y)===T.GRASS&&rnd()<.07)spots[rnd()<.5?0:1].push([x+rnd(),y+rnd(),.6+rnd()*.9,0,.04]);
  [["#78c444",.5],["#a6e468",.42]].forEach(([c,a],i)=>{const g=new THREE.Group();part(g,disc,dm(c,a),[0,0,0],null,false);instances(g,spots[i])})}
const sea=new THREE.Mesh(new THREE.PlaneGeometry(260,260),new THREE.MeshLambertMaterial({color:"#3fb6e2",transparent:true,opacity:.72,depthWrite:false}));sea.position.set(MW/2,-.62,MH/2);sea.rotation.x=-Math.PI/2;sea.receiveShadow=true;scene3.add(sea);
// 풀밭을 나는 나비
// 굴뚝 연기, 날리는 꽃잎, 바다 위 갈매기와 물결 반짝임
const puffs=[];function buildPuffs(){const sg=new THREE.SphereGeometry(1,8,6);smokes.forEach((s,k)=>{for(let i=0;i<6;i++){const m=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:"#fbfbf8",transparent:true,opacity:0,depthWrite:false}));scene3.add(m);puffs.push({m,s,ph:i/6+k*.13})}})}
const PET=70,petPos=new Float32Array(PET*3),petSeed=[];for(let i=0;i<PET;i++)petSeed.push([rnd()*26,rnd()*10,rnd()*26,.35+rnd()*.5,rnd()*6.28]);
const petGeo=new THREE.BufferGeometry();petGeo.setAttribute("position",new THREE.BufferAttribute(petPos,3));
const petals=new THREE.Points(petGeo,new THREE.PointsMaterial({color:"#ffb8d0",size:.07,transparent:true,opacity:.85,depthWrite:false}));petals.frustumCulled=false;scene3.add(petals);
const gulls=[];{const wg=new THREE.PlaneGeometry(.5,.12);wg.translate(.25,0,0);for(let i=0;i<5;i++){const g=new THREE.Group(),mt=new THREE.MeshBasicMaterial({color:"#ffffff",side:THREE.DoubleSide}),a=new THREE.Mesh(wg,mt),b=new THREE.Mesh(wg,mt);b.rotation.y=Math.PI;g.add(a,b);scene3.add(g);gulls.push({g,a,b,ph:i*1.26,r:1+i*.05})}}
const glints3=[];{const gg=new THREE.OctahedronGeometry(1),gm=new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.85});for(let i=0;i<60;i++){const m=new THREE.Mesh(gg,gm);m.position.set(-12+rnd()*(MW+24),-.58,-12+rnd()*(MH+24));m.scale.setScalar(0);scene3.add(m);glints3.push({m,ph:rnd()*6.28,sp:1+rnd()*2})}}
const flies=[];{const wg=new THREE.PlaneGeometry(.13,.1);wg.translate(.065,0,0);
  const spots=[];for(let y=3;y<MH-3;y+=1)for(let x=3;x<MW-3;x+=1)if(OUT.tiles[ti(x,y)]===T.GRASS&&!OUT.occ[ti(x,y)]&&rnd()<.012)spots.push([x+.5,y+.5]);
  spots.slice(0,16).forEach(([x,z],i)=>{const col=["#ffd84a","#ff8aa8","#ffffff","#9ad0ff"][i%4],g=new THREE.Group(),mt=new THREE.MeshBasicMaterial({color:col,side:THREE.DoubleSide}),a=new THREE.Mesh(wg,mt),b=new THREE.Mesh(wg,mt);b.rotation.y=Math.PI;g.add(a,b);scene3.add(g);flies.push({g,a,b,x,z,ph:i*1.7})})}

// ---------- 나무·풀·바위 ----------
function treeProto(leaf){const g=new THREE.Group();
  part(g,CYL,"#8a5a38",[0,.7,0],[.2,1.4,.2]);
  part(g,BALL,leaf[1],[0,2,0],[.88,.7,.88]);
  for(let i=0;i<8;i++){const a=i/8*6.283;part(g,BALL,leaf[i%3],[Math.cos(a)*.66,1.74+(i%2)*.14,Math.sin(a)*.66],[.42,.4,.42])}
  for(let i=0;i<4;i++){const a=i/4*6.283+.6;part(g,BALL,leaf[(i+1)%3],[Math.cos(a)*.4,2.42,Math.sin(a)*.4],[.4,.38,.4])}
  part(g,BALL,leaf[2],[0,2.72,0],[.42,.4,.42]);return g}
const smokes=[];
const lists={blossom:[],tree:[],apple:[],pine:[],rock:[],bush:[],tuft:[],fl:[[],[],[],[]]};
const statics=new THREE.Group(),dynNodes=[],flags=[];
for(const o of OUT.objs){const x=o.tx+.5,z=o.ty+.6,r=rnd()*6.28,s=.86+rnd()*.24;
  if(o.k==="tree"){(o.v===2?lists.pine:o.v===1?lists.apple:(o.tx*7+o.ty*3)%11===0?lists.blossom:lists.tree).push([x,z,s,r])}
  else if(o.k==="rock")lists.rock.push([x,z,s,r]);
  else if(o.k==="bush")lists.bush.push([x,z,s,r]);
  else if(o.k==="tuft")lists.tuft.push([x,z,s,r]);
  else if(o.k==="pflower")lists.fl[o.c%4].push([x,z,s,r]);
  else if(o.k==="bld")house(o.b);
  else if(o.k==="node")dynNodes.push(nodeMesh(o.n));
  else if(o.k==="flag"){part(statics,CYL,"#8a6a3a",[x,.8,z],[.05,1.6,.05]);flags.push(part(scene3,BOX,["#f5a0ae","#facc56","#5e94cd","#5d9d5b","#9c82c9"][(o.c/2|0)%5],[x+.3,1.4,z],[.55,.36,.05]))}
  else prop(o);
}
const protos={fl:[]};   // 광장에서도 같은 모양을 쓴다
instances(protos.tree=treeProto(["#4fae35","#5fc03d","#74cc47"]),lists.tree);
instances(treeProto(["#f2a0c4","#f8b8d4","#ffd2e4"]),lists.blossom);
{const g=treeProto(["#46a02f","#5ab83a","#6cc644"]);for(let i=0;i<5;i++){const a=i*1.3+.7;part(g,SPH,"#ee6a4a",[Math.cos(a)*1,1.75+(i%3)*.25,Math.sin(a)*1],[.12,.12,.12])}instances(protos.apple=g,lists.apple)}
{const g=new THREE.Group();part(g,CYL,"#7a5238",[0,.35,0],[.16,.7,.16]);[[.86,1,1.05,"#2f7d4a"],[.68,.95,1.65,"#38905a"],[.46,.85,2.2,"#43a263"]].forEach(([w,h,y,c])=>{part(g,CONE,c,[0,y,0],[w,h,w]);part(g,CONE,"#f4faff",[0,y+h*.3,0],[w*.45,h*.42,w*.45])});instances(g,lists.pine)}
{const g=new THREE.Group();part(g,ROCK,"#8f9a9c",[0,.25,0],[.42,.32,.42]);part(g,ROCK,"#a8b2b6",[.25,.14,.2],[.22,.18,.22]);instances(protos.rock=g,lists.rock)}
{const g=new THREE.Group();for(const[x,y,z,s]of[[0,.25,0,.34],[.25,.18,.1,.24],[-.24,.17,-.05,.25]])part(g,BALL,"#4fb040",[x,y,z],[s,s*.85,s]);part(g,SPH,"#ff6b8a",[.1,.5,.2],[.07,.07,.07]);instances(protos.bush=g,lists.bush)}
const blade=new THREE.ConeGeometry(.06,.4,4);blade.translate(0,.2,0);
{const g=new THREE.Group();for(let i=0;i<7;i++){const a=i/7*6.283,m=part(g,blade,"#5cb93a",[Math.cos(a)*.13,0,Math.sin(a)*.13],null,false);m.rotation.set(Math.sin(a)*.55,0,-Math.cos(a)*.55)}instances(protos.tuft=g,lists.tuft);
  // 빈 풀밭에도 덤불을 조금 더 뿌린다(보기만, 충돌 없음)
  const extra=[];for(let y=2;y<MH-2;y++)for(let x=2;x<MW-2;x++)if(OUT.tiles[ti(x,y)]===T.GRASS&&!OUT.occ[ti(x,y)]&&rnd()<.09)extra.push([x+rnd(),y+rnd(),.55+rnd()*.35,rnd()*6]);instances(g,extra)}
["#ff7aa8","#ffffff","#ffd84a","#b58cff"].forEach((c,i)=>{const g=new THREE.Group();part(g,CYL,"#4aa04a",[0,.11,0],[.025,.22,.025],false);part(g,SPH,c,[0,.25,0],[.1,.08,.1],false);part(g,SPH,"#ffd84a",[0,.31,0],[.035,.035,.035],false);instances(protos.fl[i]=g,lists.fl[i])});

// 집 4채는 쓰임새마다 다른 모양이다: 내 집(아늑한 오두막), 요리방(굴뚝 큰 빵집식당), 공방(톱니 지붕 작업장), 상점(차양 아래 진열대)
function gable(g,color,x,y,z,len,w,h){const sh=new THREE.Shape([new THREE.Vector2(-w/2,0),new THREE.Vector2(w/2,0),new THREE.Vector2(0,h)]);
  const geo=new THREE.ExtrudeGeometry(sh,{depth:len,bevelEnabled:false});geo.translate(0,0,-len/2);geo.rotateY(Math.PI/2);return part(g,geo,color,[x,y,z],null)}
function house(b){const g=group(b.tx,0,b.ty,statics),id=b.id,
  roof={home:"#e8794a",kitchen:"#f0a830",workshop:"#6a8ad8",shop:"#d86a9a"}[id]||"#e8794a",wall={workshop:"#e8e4da",shop:"#fff4e4",kitchen:"#fff0d2"}[id]||"#fff0d2",
  dark=c=>"#"+new THREE.Color(c).multiplyScalar(.78).getHexString(),roofDark=dark(roof),H=id==="workshop"?2.3:id==="shop"?2.15:2;
  // 공통: 벽·돌 기초·문·문 옆 등불
  part(g,BOX,wall,[2.5,H/2,1.5],[4.9,H,3]);part(g,BOX,"#a8a39a",[2.5,.13,1.5],[5.04,.26,3.1]);
  part(g,BOX,id==="workshop"?"#7a808a":"#9b6b43",[2.5,.6,3.03],[.9,1.2,.1]);part(g,SPH,"#ffd84a",[2.78,.6,3.1],[.06,.06,.06]);
  part(g,BOX,"#bdb7ac",[2.5,.07,3.3],[1.3,.14,.6],false);part(g,BOX,"#6a4a30",[2.5,.16,3.45],[.9,.03,.4],false);
  part(g,CYL,"#4a4a50",[3.45,1.3,3.1],[.015,.3,.015],false);part(g,SPH,lampMat,[3.45,1.08,3.1],[.1,.12,.1],false);
  const win=(x,w=.95,h=.75,y=1.15)=>{part(g,BOX,"#ffffff",[x,y,3.02],[w,h,.06]);part(g,BOX,winMat,[x,y,3.05],[w-.15,h-.15,.04]);part(g,BOX,"#e8e2d6",[x,y-h/2-.05,3.07],[w+.15,.07,.12],false)};
  const shut=(x,d=.62,y=1.15,c=roofDark)=>{for(const s of[-1,1])part(g,BOX,c,[x+s*d,y,3.04],[.2,.75,.05],false)};
  const boxes=(xs,z=3.55)=>{for(const x of xs){part(g,BOX,"#b07a4a",[x,.16,z],[.6,.3,.4]);part(g,BALL,"#4fb040",[x,.45,z],[.28,.22,.22])}};
  // 집 옆 가로등(밤에 불이 켜진다)과 화단 꽃
  {const lx=5.75,lz=4.5;part(g,CYL,"#3e434b",[lx,.9,lz],[.06,1.8,.06],false);part(g,CYL,"#3e434b",[lx,.1,lz],[.18,.2,.18],false);
    part(g,BOX,"#3e434b",[lx,1.85,lz],[.3,.06,.3],false);part(g,SPH,lampMat,[lx,1.68,lz],[.2,.26,.2],false);
    for(let i=0;i<5;i++){const c=["#ff7b9c","#ffd84a","#ffffff","#b48aff","#ff9a3a"][(i+b.tx)%5];part(g,SPH,c,[.2+i*.22,.22,4.35+((i*7)%3)*.12],[.11,.11,.11],false);part(g,CYL,"#4fb040",[.2+i*.22,.1,4.35+((i*7)%3)*.12],[.02,.2,.02],false)}}
  if(id==="home"){
    // 내 집: 사방 처마의 아늑한 오두막 + 앞 베란다 + 다락 창
    part(g,BOX,roofDark,[2.5,H-.01,1.5],[5.36,.1,3.6],false);
    const rf=part(g,PYR,roof,[2.5,2.85,1.5],null);rf.scale.set(3.75,1.75,2.5);rf.geometry=PYR.clone().rotateY(Math.PI/4);part(g,SPH,"#ffd84a",[2.5,3.76,1.5],[.09,.09,.09],false);
    win(.95);shut(.95);win(4.05);shut(4.05);
    for(const x of[1.75,3.25])part(g,CYL,"#f0e6d0",[x,.75,3.5],[.07,1.5,.07],false);part(g,BOX,roof,[2.5,1.55,3.42],[1.9,.1,.8]);part(g,BOX,roofDark,[2.5,1.48,3.42],[1.95,.06,.85],false);
    const dm=gable(g,roofDark,2.5,2.35,2.1,1.1,1.1,.75);part(g,BOX,winMat,[2.5,2.65,3.0],[.4,.3,.05],false);
    part(g,CYL,"#a85a40",[3.9,3,.9],[.22,.9,.22]);part(g,BOX,"#6a3a2c",[3.9,3.47,.9],[.36,.08,.36],false);smokes.push({x:b.tx+3.9,y:3.6,z:b.ty+.9,ph:smokes.length*.37});
    boxes([.5,1.4,3.6,4.5]);
    // 작은 텃밭 울타리
    for(let i=0;i<5;i++)part(g,BOX,"#f4efe4",[.15+i*.28,.2,3.95],[.08,.4,.05],false);part(g,BOX,"#f4efe4",[.7,.3,3.95],[1.3,.05,.04],false);
  }else if(id==="kitchen"){
    // 요리방: 박공지붕 + 큰 벽돌 굴뚝 + 줄무늬 차양 + 매달린 냄비 간판
    gable(g,roof,2.5,H,1.5,5.4,3.7,1.45);part(g,BOX,roofDark,[2.5,H+.02,1.5],[5.4,.1,3.7],false);
    part(g,BOX,"#b0553c",[4.15,2.95,.95],[.62,1.9,.62]);part(g,BOX,"#8a3a2a",[4.15,3.93,.95],[.74,.1,.74],false);smokes.push({x:b.tx+4.15,y:4.0,z:b.ty+.95,ph:smokes.length*.37});
    for(let i=0;i<8;i++){const aw=part(g,BOX,i%2?"#ffffff":"#e8942a",[.55+i*.55,1.78,3.38],[.55,.07,.75],false);aw.rotation.x=.34}
    win(.95,.95,.7,1.0);win(4.05,.95,.7,1.0);
    part(g,BOX,"#8a5a34",[1.75,2.4,3.1],[.05,.05,.5],false);part(g,CYL,"#444a52",[1.75,2.25,3.35],[.17,.14,.17],false);part(g,BOX,"#444a52",[1.75,2.37,3.35],[.38,.04,.38],false);
    boxes([.5,4.5]);for(const[x,z]of[[3.9,3.6],[4.4,3.5]]){part(g,CYL,"#a8663a",[x,.3,z],[.22,.6,.22],false);part(g,CYL,"#5b4636",[x,.2,z],[.24,.05,.24],false)}
  }else if(id==="workshop"){
    // 공방: 톱니 지붕 + 굵은 금속 굴뚝 + 벽의 큰 톱니바퀴 + 옆 배관
    for(let i=0;i<3;i++){const sh=new THREE.Shape([new THREE.Vector2(-.5,0),new THREE.Vector2(.5,0),new THREE.Vector2(.5,.95),new THREE.Vector2(-.5,.28)]);
      const geo=new THREE.ExtrudeGeometry(sh,{depth:5.2,bevelEnabled:false});geo.translate(0,0,-2.6);geo.rotateY(Math.PI/2);part(g,geo,roof,[2.5,H,.5+i],null);
      part(g,BOX,winMat,[2.5,H+.55,.5+i+.03],[4.6,.3,.04],false)}
    part(g,BOX,roofDark,[2.5,H+.03,1.5],[5.3,.1,3.3],false);
    part(g,CYL,"#5a606a",[4.35,3.2,.75],[.24,1.8,.24]);for(const y of[2.6,3.3,3.9])part(g,CYL,"#3e434b",[4.35,y,.75],[.28,.08,.28],false);part(g,CYL,"#3e434b",[4.35,4.12,.75],[.3,.1,.3],false);smokes.push({x:b.tx+4.35,y:4.2,z:b.ty+.75,ph:smokes.length*.37});
    win(.95,.8,.6,1.35);win(4.05,.8,.6,1.35);
    {const gr=part(g,CYL,"#c9a23a",[2.5,1.95,3.08],[.4,.1,.4],false);gr.rotation.x=Math.PI/2;part(g,CYL,"#6a5420",[2.5,1.95,3.14],[.12,.06,.12],false).rotation.x=Math.PI/2;
      for(let i=0;i<8;i++){const a=i/8*6.283,t=part(g,BOX,"#c9a23a",[2.5+Math.cos(a)*.46,1.95+Math.sin(a)*.46,3.08],[.14,.14,.1],false);t.rotation.z=a}}
    {const pp=part(g,CYL,"#7a808a",[1.2,.5,3.12],[.07,2.4,.07],false);pp.rotation.z=Math.PI/2;part(g,CYL,"#7a808a",[.1,.9,3.12],[.07,.9,.07],false)}
    for(const[x,z,h]of[[4.4,3.55,.5],[4.9,3.4,.4]])part(g,BOX,"#9b7a4a",[x,h/2,z],[.5,h,.5],false);
    part(g,CYL,"#8a8f98",[.5,.3,3.5],[.24,.6,.24],false);part(g,SPH,"#6fd0ea",[.5,.72,3.5],[.12,.12,.12],false);
  }else{
    // 상점: 납작 지붕 위 간판과 깃발 + 큰 줄무늬 차양 + 앞 진열대
    part(g,BOX,roof,[2.5,H+.08,1.5],[5.2,.2,3.3]);part(g,BOX,roofDark,[2.5,H+.2,3.1],[5.2,.14,.12],false);
    part(g,BOX,"#fff4d2",[2.5,H+.7,1.5],[2.6,.9,.12]);for(const[x,c]of[[1.6,"#6fd0ea"],[2.5,"#e86a8a"],[3.4,"#ffd84a"]])part(g,SPH,c,[x,H+.7,1.58],[.17,.17,.05],false);
    part(g,CYL,"#7a5238",[4.7,H+.6,.5],[.04,1.2,.04],false);{const fl=new THREE.Shape([new THREE.Vector2(0,0),new THREE.Vector2(.7,.2),new THREE.Vector2(0,.4)]);part(g,new THREE.ExtrudeGeometry(fl,{depth:.03,bevelEnabled:false}),"#e86a8a",[4.7,H+1.0,.5],null,false)}
    for(let i=0;i<10;i++){const aw=part(g,BOX,i%2?"#ffffff":roof,[.25+i*.5,1.72,3.55],[.5,.07,1.05],false);aw.rotation.x=.3}
    win(.95,1.2,.85,1.0);win(4.05,1.2,.85,1.0);
    for(const[x,c]of[[.55,"#ff6b6b"],[1.05,"#ffd84a"],[3.95,"#6bc16b"],[4.45,"#ff9a3a"]]){part(g,BOX,"#b07a4a",[x,.2,3.7],[.45,.4,.4]);part(g,SPH,c,[x,.5,3.7],[.18,.14,.18],false)}
    part(g,BOX,"#b07a4a",[2.5,.35,4.0],[.7,.15,.15],false);
  }
}
function prop(o,parent=statics){const g=group(o.tx,0,o.ty,parent),w=o.tw,k=o.k;
  if(k==="sign"){part(g,BOX,"#8a5a34",[.5,.4,.6],[.12,.8,.12]);part(g,BOX,"#d4a066",[.5,.85,.62],[.85,.42,.08])}
  else if(k==="board"){part(g,BOX,"#8a5a34",[.15,.5,.5],[.12,1,.12]);part(g,BOX,"#8a5a34",[2.85,.5,.5],[.12,1,.12]);part(g,BOX,"#ffffff",[1.5,1.15,.5],[3,1.1,.12]);["#4a9ee0","#e86a6a","#6bc16b"].forEach((c,i)=>part(g,BOX,c,[1.1+i*.3,1.45-i*.28,.58],[1.2,.07,.03]))}
  else if(k==="labtable"){part(g,BOX,"#b07a4a",[1,.4,.5],[1.9,.12,.8]);for(const x of[.2,1.8])part(g,BOX,"#7a4a24",[x,.18,.5],[.12,.36,.6]);part(g,SPH,"#6fd0ea",[.55,.62,.5],[.17,.17,.17]);part(g,CYL,"#cfe8ff",[1.3,.68,.5],[.1,.45,.1])}
  else if(k==="stage"){part(g,BOX,"#c88a58",[3,.18,1],[6,.36,2]);part(g,BOX,"#e86a8a",[3,2.1,.15],[5.6,.5,.15]);for(const x of[.3,5.7])part(g,CYL,"#8a5a34",[x,1.2,.15],[.1,2.4,.1])}
  else if(k==="notice"){part(g,BOX,"#8a5a34",[1,.7,.5],[2,1,.15]);part(g,BOX,"#fff4d2",[1,.72,.6],[1.75,.78,.05]);for(const x of[.15,1.85])part(g,BOX,"#6a4424",[x,.12,.5],[.12,.3,.12])}
  else if(k==="booth"){part(g,BOX,"#d9b078",[1,.35,.5],[1.9,.7,.8]);for(let i=0;i<4;i++)part(g,BOX,i%2?"#ffffff":"#e8a838",[.25+i*.5,1.5,.5],[.5,.18,1]);for(const x of[.1,1.9])part(g,CYL,"#8a5a34",[x,.75,.9],[.06,1.5,.06]);["#6fd0ea","#e86a8a","#ffd84a"].forEach((c,i)=>part(g,SPH,c,[.45+i*.55,.86,.6],[.14,.16,.14]))}
  else if(k==="strider"){const p=part(g,SPH,"#2a2a34",[1,-.1,.5],[.16,.05,.07]);for(const[x,z]of[[.7,.2],[1.3,.2],[.7,.8],[1.3,.8]])part(g,BOX,"#2a2a34",[x,-.12,z],[.28,.02,.03]);const ring=part(g,new THREE.TorusGeometry(.5,.025,6,24),"#ffffff",[1,-.12,.5],null,false);ring.rotation.x=Math.PI/2}
  else if(k==="plz"&&o.sub==="boat"){part(g,BOX,"#7a4a24",[1,-.34,.72],[1.45,.34,.62]);for(const z of[.38,1.06])part(g,BOX,"#d9a56a",[1,-.12,z],[1.6,.14,.1]);for(const x of[.22,1.78])part(g,BOX,"#d9a56a",[x,-.12,.72],[.14,.14,.76]);part(g,CYL,"#6a4424",[1,.45,.72],[.06,1.2,.06]);part(g,BOX,"#fff4d2",[1.34,.65,.72],[.6,.6,.05]);part(g,BOX,"#e86a6a",[1.34,.93,.72],[.62,.1,.07])}
  else part(g,BOX,"#c8a878",[w/2,.3,.5],[w*.9,.6,.8]);
}
function nodeMesh(n,parent=scene3){const g=group(n.tx+.5,0,n.ty+.5,parent),full=group(0,0,0,g),used=group(0,0,0,g);let spark=null;
  if(n.kind==="cane"){for(const[x,z,h]of[[-.2,0,1.1],[.05,.12,1.35],[.24,-.1,1]]){part(full,CYL,"#8fe068",[x,h/2,z],[.07,h,.07]);part(full,BALL,"#6cc644",[x,h+.05,z],[.14,.18,.14])}part(used,CYL,"#9bd06a",[0,.08,0],[.2,.16,.2])}
  else if(n.kind==="salt"){for(const[x,y,z,s]of[[0,.3,0,.34],[.25,.18,.15,.2],[-.22,.2,-.1,.22]])part(full,ROCK,M("#f4f8ff",{emissive:"#667"}),[x,y,z],[s,s,s]);part(used,ROCK,"#cfd6dc",[0,.08,0],[.28,.12,.28])}
  else if(n.kind==="dig"){part(full,SPH,"#d9b46a",[0,.02,0],[.34,.14,.34]);part(full,BOX,"#a8884a",[.05,.17,0],[.16,.04,.05]);part(used,SPH,"#b8915a",[0,.01,0],[.34,.04,.34])}
  else if(n.kind==="flower"){for(const[x,z]of[[0,0],[.22,.15],[-.2,.1]]){part(full,CYL,"#4aa04a",[x,.2,z],[.03,.4,.03]);part(full,SPH,n.col||"#ff7aa8",[x,.45,z],[.15,.11,.15]);part(full,SPH,"#fff08a",[x,.55,z],[.05,.05,.05])}part(used,SPH,"#6bc16b",[0,.05,0],[.2,.07,.2])}
  else if(n.kind==="ore"){part(full,ROCK,"#8d8278",[0,.3,0],[.44,.36,.42]);part(full,ROCK,"#a59a8e",[-.08,.54,-.02],[.26,.2,.24]);
    for(const[x,y,z,c]of[[-.2,.3,.38,"#b5522f"],[.14,.46,.32,"#d9784a"],[.36,.24,.18,"#b5522f"],[.04,.68,.08,"#d9784a"]])part(full,BOX,c,[x,y,z],[.17,.09,.08]);
    for(const[x,z,s]of[[-.18,.08,.16],[.16,-.06,.13],[.04,.2,.1]])part(used,ROCK,"#8f877c",[x,.07,z],[s,s*.6,s])}
  else if(n.kind==="crystal"){part(g,ROCK,"#4c4560",[0,.14,0],[.48,.2,.44]);const gem=new THREE.OctahedronGeometry(1);
    for(const[x,y,z,w,h,c,t]of[[0,.66,0,.15,.55,"#a99cff",0],[-.26,.45,.08,.1,.34,"#7ac8ff",.32],[.27,.4,.05,.09,.3,"#7ac8ff",-.36],[.08,.36,.26,.07,.22,"#a99cff",-.1]])part(full,gem,M(c,{emissive:"#3a3a6a"}),[x,y,z],[w,h,w]).rotation.z=t;
    spark=part(g,new THREE.OctahedronGeometry(.09),M("#ffffff",{emissive:"#bbbbbb"}),[.22,1.22,.12],null,false);
    for(const[x,z]of[[-.14,.1],[.16,-.02]])part(used,BOX,"#8a82a4",[x,.33,z],[.12,.08,.1])}
  else if(n.kind==="relic"){part(g,BOX,"#a98a58",[0,.015,0],[.96,.03,.96],false);for(const s of[-.46,.46]){part(g,BOX,"#e9dcc0",[s,.07,0],[.04,.04,.96],false);part(g,BOX,"#e9dcc0",[0,.07,s],[.96,.04,.04],false)}
    part(full,BOX,"#c9a972",[0,.045,0],[.78,.04,.78],false);for(const a of[.785,-.785])part(full,BOX,"#8a4a30",[0,.08,0],[.66,.04,.11],false).rotation.y=a;
    spark=part(g,new THREE.OctahedronGeometry(.09),M("#fff08a",{emissive:"#aa8800"}),[.26,.5,-.2],null,false);
    part(used,BOX,"#4a3924",[0,.045,0],[.54,.04,.4],false);part(used,SPH,"#b39463",[.26,.07,-.26],[.2,.11,.18])}
  else if(n.kind==="icecrystal"){const gem=new THREE.OctahedronGeometry(1);
    for(const[x,y,z,w,h,c,t]of[[0,.45,0,.19,.52,"#6fd0ee",0],[-.27,.3,.1,.12,.32,"#9fe4f8",.34],[.26,.28,.06,.11,.29,"#9fe4f8",-.38]])part(full,gem,M(c,{emissive:"#14485a"}),[x,y,z],[w,h,w]).rotation.z=t;
    spark=part(g,new THREE.OctahedronGeometry(.09),M("#ffffff",{emissive:"#bbbbbb"}),[.2,1.05,.1],null,false);
    for(const[x,z,s]of[[-.16,.08,.14],[.15,-.04,.11],[.02,.2,.09]])part(used,ROCK,"#cdeef6",[x,.06,z],[s,s*.5,s])}
  else if(n.kind==="rareice"){const gem=new THREE.OctahedronGeometry(1);
    for(const[x,y,z,w,h,c,t]of[[0,.6,0,.22,.72,"#6f8cf0",0],[-.3,.36,.1,.14,.42,"#9fb4ff",.34],[.28,.32,.06,.13,.36,"#9fb4ff",-.38]])part(full,gem,M(c,{emissive:"#2a3a9a",emissiveIntensity:.7}),[x,y,z],[w,h,w]).rotation.z=t;
    spark=part(g,new THREE.OctahedronGeometry(.1),M("#ffffff",{emissive:"#cfd8ff"}),[.2,1.3,.1],null,false);
    for(const[x,z,s]of[[-.16,.08,.14],[.15,-.04,.11],[.02,.2,.09]])part(used,ROCK,"#c8d6f8",[x,.06,z],[s,s*.5,s])}
  else{const p=part(full,BOX,M("#fff4d2",{emissive:"#776"}),[0,.35,0],[.34,.42,.05]);p.rotation.y=.4;part(full,new THREE.OctahedronGeometry(.1),M("#fff08a",{emissive:"#aa8800"}),[.3,.75,0],null,false)}
  return{n,g,full,used,spark}}
bake(statics);

// ---------- 사람 ----------
function eyes(g,y,z,dx){for(const x of[-dx,dx]){part(g,SPH,"#20252f",[x,y,z],[.045,.055,.045],false);part(g,SPH,M("#ffffff",{emissive:"#888"}),[x+.015,y+.022,z+.04],[.016,.016,.016],false)}}
function person3(o){const g=group(),body=group(0,0,0,g),shirt=new THREE.MeshLambertMaterial({color:o.top});
  const legs=[-.13,.13].map(x=>{const l=group(x,.4,0,body);part(l,CYL,o.bottom,[0,-.18,0],[.09,.36,.09]);part(l,SPH,"#6a3a2a",[0,-.36,.05],[.11,.07,.15]);return l});
  part(body,new THREE.CylinderGeometry(.2,.28,.46,14),shirt,[0,.62,0]);
  if(o.coat)part(body,new THREE.CylinderGeometry(.23,.33,.5,14,1,true),M("#ffffff",{side:THREE.DoubleSide}),[0,.56,0]);
  const arms=[-1,1].map(s=>{const a=group(s*.27,.8,0,body);part(a,CYL,shirt,[s*.04,-.16,0],[.065,.32,.065]);part(a,SPH,"#ffd9b8",[s*.05,-.35,0],[.075,.075,.075]);a.rotation.z=s*.2;return a});
  part(body,SPH,o.skin,[0,1.18,0],[.35,.34,.34]);
  part(body,new THREE.SphereGeometry(1,20,14,0,6.283,0,1.75),o.hair,[0,1.23,-.03],[.38,.37,.38]).rotation.x=-.35;
  eyes(body,1.16,.31,.12);
  if(o.hat){part(body,CYL,"#2a2a34",[0,1.55,0],[.36,.05,.36]);part(body,CYL,"#2a2a34",[0,1.72,0],[.23,.32,.23]);part(body,BOX,"#e8c84a",[0,1.6,0],[.47,.07,.47])}
  else for(const x of[-.12,.12]){const r=part(body,new THREE.TorusGeometry(.09,.025,8,16),"#e8a020",[x,1.42,.29]);r.rotation.x=-.45}
  return{g,body,legs,arms,shirt,phase:0}}
const hero=person3({top:SHIRTS[0],bottom:"#3d5a80",skin:"#ffd9b8",hair:"#7a4a2a"});
const dalton=person3({top:"#3a5aa0",bottom:"#3a3a48",skin:"#f6d5b5",hair:"#d8d8e0",coat:1,hat:1});
// 시점이 돌면 캐릭터가 건물·나무 뒤에 숨을 수 있다. 가려진 부분(몸통·머리)은 밝은 실루엣으로 비쳐 보이게 한다.
{const ghost=new THREE.MeshBasicMaterial({color:"#ffe9a8",depthWrite:false,depthFunc:THREE.GreaterDepth,fog:false});
  hero.g.traverse(o=>{if(o.isMesh)o.renderOrder=2});
  for(const m of hero.body.children.filter(o=>o.isMesh).slice(0,3)){const s=new THREE.Mesh(m.geometry,ghost);s.position.copy(m.position);s.rotation.copy(m.rotation);s.scale.copy(m.scale);s.renderOrder=1;hero.body.add(s)}}
const YAW=[0,-Math.PI/2,Math.PI/2,Math.PI];   // 2D 방향 0아래 1왼 2오른 3위
function animate(c,wx,wy,dir,moving,dt,t,face){
  c.g.position.set(wx/16,0,wy/16);let d=(face==null?YAW[dir]:face)-c.g.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));c.g.rotation.y+=d*Math.min(1,dt*14);
  if(moving)c.phase+=dt*(c===hero&&P.running?17:11);const s=moving?Math.sin(c.phase):0;
  c.legs[0].rotation.x=s*.8;c.legs[1].rotation.x=-s*.8;c.arms[0].rotation.x=-s*.7;c.arms[1].rotation.x=s*.7;c.body.position.y=moving?Math.abs(s)*.06:Math.sin(t*2)*.012}

// ---------- 섬에 내려놓은 장식 ----------
const markGroup=group();let markKey="",markPools=[];
// 레이드 클리어 뒤 광장 입구 근처에 켜지는 승리 등불(index.html 의 clearMarks 가 자리를 정한다)
function syncMarks(){const ms=clearMarks(),k=ms.map(m=>m.tx+"_"+m.ty).join("|");if(k===markKey)return;markKey=k;markGroup.clear();markPools=[];
  for(const m of ms){const g=group(m.tx+.5,0,m.ty+.5,markGroup);
    part(g,CYL,"#3a3f52",[0,.7,0],[.07,1.4,.07]);part(g,CYL,"#b87333",[0,1.42,0],[.22,.05,.22]);
    part(g,BOX,lampMat,[0,1.2,0],[.26,.3,.26],false);part(g,BOX,"#46e6d6",[.2,1.32,0],[.28,.12,.02],false);
    const pool=new THREE.Mesh(new THREE.CircleGeometry(1.9,24).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:"#ffb860",transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));pool.position.y=.04;pool.visible=false;g.add(pool);markPools.push(pool)}}   // 밤에는 등이 밝아지고 바닥에 따뜻한 빛 웅덩이가 생긴다
const decoGroup=group();let decoKey="";
function syncDeco(){const k=S.placed.map(p=>p.id+p.tx+"_"+p.ty).join("|");if(k===decoKey)return;decoKey=k;decoGroup.clear();
  for(const p of S.placed){const g=group(p.tx+.5,0,p.ty+.5,decoGroup);
    if(p.id==="pot"){part(g,new THREE.CylinderGeometry(.28,.2,.35,12),"#c0603a",[0,.18,0]);part(g,BALL,"#4fb040",[0,.52,0],[.24,.22,.24]);part(g,SPH,"#ff7aa8",[.08,.74,.1],[.09,.09,.09])}
    else if(p.id==="bench"){part(g,BOX,"#c08850",[0,.32,.05],[.9,.1,.45]);part(g,BOX,"#d9a56a",[0,.66,-.18],[.9,.35,.08]);for(const x of[-.35,.35])part(g,BOX,"#6a4424",[x,.14,.05],[.08,.28,.38])}
    else if(p.id==="steamlamp"){part(g,CYL,"#b87333",[0,.12,0],[.34,.24,.34]);part(g,CYL,"#d89050",[0,.7,0],[.09,1.1,.09]);part(g,SPH,M("#46e6d6",{emissive:"#1f9a90"}),[0,1.32,0],[.2,.2,.2],false);for(let i=0;i<3;i++)part(g,SPH,M("#c8fff6",{transparent:true,opacity:.55-i*.12}),[.06*i,1.55+i*.2,0],[.13+i*.05,.13+i*.05,.13+i*.05],false)}
    else if(p.id==="gaugepost"){part(g,CYL,"#b87333",[0,.4,0],[.1,.8,.1]);part(g,BOX,"#8a8e96",[0,.05,0],[.5,.1,.5]);const d=part(g,CYL,"#d89050",[0,.95,0],[.62,.1,.62]);d.rotation.x=Math.PI/2;const f=part(g,CYL,"#f4f1e4",[0,.95,.06],[.5,.05,.5],false);f.rotation.x=Math.PI/2;part(g,BOX,"#cc3333",[.07,1.0,.1],[.2,.03,.02],false)}
    else if(p.id==="fireworkfountain"){part(g,CYL,"#8a8e96",[0,.16,0],[.8,.32,.8]);part(g,CYL,"#aab0b8",[0,.34,0],[.64,.06,.64]);part(g,CYL,"#46e6d6",[0,.62,0],[.08,.5,.08]);["#ffd84a","#ff7a7a","#7ad8ff","#9dffa0","#c9a0ff"].forEach((c,i)=>{const a=i/5*6.283;part(g,SPH,M(c,{emissive:c}),[Math.cos(a)*.22,.95+(i%2)*.14,Math.sin(a)*.22],[.07,.07,.07],false)})}
    else if(p.id==="golemstatue"){part(g,BOX,"#8a8e96",[0,.1,0],[.7,.2,.7]);part(g,SPH,M("#e8b838",{emissive:"#4a3000"}),[0,.52,0],[.34,.32,.34]);part(g,CYL,"#ffd860",[0,.8,0],[.36,.08,.36]);for(const x of[-.38,.38])part(g,SPH,"#c89828",[x,.5,0],[.1,.16,.1]);for(const x of[-.11,.11])part(g,SPH,"#4a3326",[x,.56,.31],[.045,.055,.045],false)}
    else{part(g,BOX,"#c08850",[0,.1,0],[.5,.2,.5]);part(g,BOX,M("#ffd89a",{emissive:"#a86a20"}),[0,.55,0],[.42,.65,.42])}}}

// ---------- 구름 ----------
const clouds=[];for(let i=0;i<12;i++){const g=group(rnd()*MW,7+rnd()*4,-14+rnd()*10);for(let j=0;j<4;j++)part(g,BALL,M("#ffffff",{emissive:"#99a"}),[j*1.1-1.6,rnd()*.4,rnd()*.5],[1.1,.7+rnd()*.3,.8],false);clouds.push(g)}

// ---------- 실내(2단계): 방마다 처음 들어갈 때 한 번 만든다. 충돌은 2D 의 CUR.solid 그대로이고, 위쪽 두 줄(벽)은 뒷벽 자리다. ----------
const inScene=new THREE.Scene();inScene.background=new THREE.Color("#2d2a36");
const inHemi=new THREE.HemisphereLight("#fff8ee","#a89070",1.55),inSun=new THREE.DirectionalLight("#fff0d8",1.5);
inSun.castShadow=true;inSun.shadow.mapSize.set(1024,1024);Object.assign(inSun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:45});inSun.shadow.bias=-.0004;inSun.shadow.normalBias=.03;
inScene.add(inHemi,inSun,inSun.target);
const FLOOR={home:["#e8c590","#e0ba82"],kitchen:["#f7f0e0","#e8b8a0"],workshop:["#a4adb8","#939ca8"],shop:["#e3c9a0","#d8bc90"]};
const WALL={home:"#f7e0c4",kitchen:"#fff0cc",workshop:"#d8dde6",shop:"#f6dce0"};
const rooms=new Map();
function furniture(p,f){
  const w=f.tw,k=f.k,wallSide=f.ty===0,d=wallSide?.8:f.th*.8,g=group(f.tx,0,wallSide?1.15:f.ty+(f.th-d)/2,p);
  const top=(h,c="#e0aa70",body="#b07a4a")=>{part(g,BOX,body,[w/2,h/2,d/2],[w*.94,h,d*.92]);part(g,BOX,c,[w/2,h+.05,d/2],[w,.1,d])};
  const flask=(x,y,c,r=.2)=>{part(g,SPH,M(c,{transparent:true,opacity:.9}),[x,y+r,d/2],[r,r,r]);part(g,CYL,"#e8f6ff",[x,y+r*2+.1,d/2],[r*.35,.25,r*.35])};
  if(k==="rug"){part(p,BOX,"#e8909a",[f.tx+w/2,.015,f.ty+f.th/2],[w,.03,f.th],false);part(p,BOX,"#fff0e0",[f.tx+w/2,.035,f.ty+f.th/2],[w-.5,.02,f.th-.5],false);return}
  if(k==="bed"){part(g,BOX,"#b07a4a",[w/2,.2,d/2],[w*.95,.4,d]);part(g,BOX,"#fff4e0",[w/2,.48,d/2],[w*.88,.2,d*.94]);part(g,BOX,"#f08a9a",[w/2,.6,d*.66],[w*.9,.14,d*.62]);part(g,BOX,"#ffffff",[w/2,.66,d*.16],[w*.6,.18,d*.2]);part(g,BOX,"#8a5a34",[w/2,.55,.04],[w,.9,.12])}
  else if(k==="shelf"||k==="shelfshop"){part(g,BOX,"#8a5a34",[w/2,.9,d/2],[w*.96,1.8,d*.7]);const cols=["#e86a6a","#4a9ee0","#f0c040","#6bc16b"];for(let r=0;r<3;r++){part(g,BOX,"#d9a56a",[w/2,.25+r*.55,d*.92],[w*.9,.06,.16]);for(let i=0;i<Math.floor(w*3);i++)part(g,k==="shelf"?BOX:CYL,cols[(i+r)%4],[.2+i*.32,.44+r*.55,d*.9],k==="shelf"?[.12,.32-(i%3)*.04,.14]:[.09,.28,.09])}}
  else if(k==="wardrobe"){part(g,BOX,"#9a6a3a",[w/2,.95,d/2],[w*.92,1.9,d*.8]);for(const s of[-1,1]){part(g,BOX,"#b88050",[w/2+s*w*.22,.95,d*.91],[w*.4,1.7,.06]);part(g,SPH,"#ffd84a",[w/2+s*.07,.95,d*.96],[.06,.06,.06])}}
  else if(k==="table"){part(g,BOX,"#c08850",[w/2,.62,d/2],[w*.95,.12,d]);for(const x of[.18,w-.18])for(const z of[.14,d-.14])part(g,BOX,"#7a4a24",[x,.29,z],[.13,.58,.13]);part(g,CYL,"#e8f4fa",[w/2,.84,d/2],[.12,.32,.12]);part(g,SPH,"#ff7aa8",[w/2,1.1,d/2],[.13,.12,.13])}
  else if(k==="plant"){part(g,new THREE.CylinderGeometry(.26,.19,.4,12),"#c0603a",[.5,.2,d/2]);for(const[x,y,s]of[[.5,.66,.3],[.32,.54,.2],[.7,.56,.21]])part(g,BALL,"#4fb868",[x,y,d/2],[s,s,s])}
  else if(k==="stove"){top(.8,"#e8ecf0","#c8ccd4");for(const x of[.5,1.5]){part(g,CYL,"#3a3e46",[x,.93,d/2],[.28,.05,.28]);part(g,CYL,"#7d8296",[x,1.08,d/2],[.2,.24,.2])}part(g,BOX,"#8a8e96",[w/2,.38,d*.98],[w*.7,.45,.04])}
  else if(k==="sink"){top(.75,"#eef2f4","#d9b078");part(g,BOX,"#9fd0e8",[w/2,.87,d/2],[w*.6,.05,d*.55]);part(g,CYL,"#aab0bc",[w/2,1.1,.12],[.05,.5,.05]);part(g,BOX,"#aab0bc",[w/2,1.34,.3],[.08,.08,.4])}
  else if(k==="beakerbench"){top(.78);flask(.6,.86,"#6fd0ea",.26);flask(1.5,.86,"#ff8aa0",.2);flask(2.45,.86,"#ffd84a",.24);part(g,BOX,"#8a8e96",[3.35,.98,d/2],[.45,.24,.4]);part(g,CYL,"#ff9a4a",[3.35,1.2,d/2],[.07,.2,.07])}
  else if(k==="heatbench"){top(.7,"#d89a62","#9a6a42");part(g,BOX,"#5f6b52",[w/2,.96,d/2],[1.1,.34,.7]);part(g,BOX,"#7d8a6c",[w/2,1.17,d/2],[1.2,.1,.78]);part(g,BOX,"#d8c38a",[w/2,.97,d/2+.36],[.7,.18,.03]);for(let i=0;i<3;i++)part(g,SPH,M("#ffffff",{transparent:true,opacity:.7}),[w/2-.3+i*.3,1.4+i*.16,d/2],[.1,.1,.1],false)}
  else if(k==="craftbench"){top(.76);part(g,BOX,"#8a8e96",[.6,.96,d/2],[.55,.28,.4]);part(g,CYL,"#6a4424",[1.4,.95,d/2],[.06,.5,.06]);part(g,BOX,"#9aa3ad",[1.4,1.22,d/2],[.34,.16,.16]);part(g,BOX,"#cfd6dc",[2.3,.9,d/2],[.7,.06,.45])}
  else if(k==="syrbench"){top(.76);const t=part(g,CYL,M("#cfe8ff",{transparent:true,opacity:.75}),[1.3,1.04,d/2],[.18,1.5,.18]);t.rotation.z=Math.PI/2;const q=part(g,CYL,"#8a8e96",[2.2,1.04,d/2],[.06,.5,.06]);q.rotation.z=Math.PI/2;part(g,BOX,"#8a8e96",[2.47,1.04,d/2],[.07,.4,.3]);part(g,SPH,"#d03a3a",[.45,1.04,d/2],[.1,.1,.1])}
  else if(k==="mixbench"){top(.7);["#4a7ee0","#e85a5a","#e8b830"].forEach((c,i)=>{const x=.5+i*.75;part(g,CYL,c,[x,1.27,d/2],[.25,.95,.25]);part(g,SPH,c,[x,1.75,d/2],[.25,.18,.25]);part(g,CYL,"#cfd6dc",[x,1.98,d/2],[.07,.2,.07])})}
  else if(k==="toolrack"){part(g,BOX,"#8a5a34",[w/2,1.25,.1],[w*.95,1.2,.14]);for(const[x,c,sx,sy]of[[.5,"#9aa3ad",.12,.7],[1.2,"#6a4424",.4,.18],[2.1,"#cfd6dc",.1,.65],[2.9,"#d03a3a",.55,.12],[3.45,"#9aa3ad",.14,.55]])part(g,BOX,c,[x,1.25,.22],[sx,sy,.08]);top(.35,"#a8743f","#7a4a24")}
  else if(k==="tanks"){["#4a7ee0","#e85a5a"].forEach((c,i)=>{const x=.5+i;part(g,CYL,c,[x,.8,d/2],[.36,1.6,.36]);part(g,SPH,c,[x,1.6,d/2],[.36,.22,.36]);part(g,CYL,"#cfd6dc",[x,1.9,d/2],[.09,.24,.09])})}
  else if(k==="counter"){top(.8,"#e8b078");part(g,BOX,"#9aa3ad",[w-1.2,1.05,d/2],[.7,.3,.45]);part(g,BOX,"#6fd0ea",[w-1.2,1.26,d/2],[.4,.12,.3]);for(let i=0;i<4;i++)part(g,SPH,["#ffd84a","#ff8aa0","#6fd0ea","#8fd353"][i],[.8+i*.45,1.02,d/2],[.15,.15,.15])}
  else top(.6);
}
// 방마다 테마에 맞는 벽·바닥 장식(충돌 없는 시각 요소: 벽면과 방 가장자리에만 둔다)
function roomDecor(g,I){
  const W=I.w,H=I.h,id=I.id,z=1.12,glow=c=>M(c,{emissive:c});
  const wall=(c,x,y,w,h,zz=z)=>part(g,BOX,c,[x,y,zz],[w,h,.06],false);
  const sconce=(x,y=1.95)=>{part(g,BOX,"#5a4a3a",[x,y,z+.06],[.12,.3,.1],false);part(g,SPH,glow("#ffd890"),[x,y+.22,z+.14],[.17,.2,.17],false)};
  const clock=(x,y)=>{part(g,CYL,"#6a4424",[x,y,z+.05],[.62,.06,.62],false).rotation.x=Math.PI/2;part(g,CYL,"#fff8e8",[x,y,z+.09],[.5,.03,.5],false).rotation.x=Math.PI/2;part(g,BOX,"#3a3a3a",[x,y+.1,z+.12],[.04,.22,.02],false);part(g,BOX,"#3a3a3a",[x+.08,y,z+.12],[.16,.04,.02],false)};
  const curtain=(wx,c)=>{for(const x of[wx-.05,wx+2.05]){part(g,BOX,c,[x,1.75,z+.1],[.34,1.35,.08],false)}part(g,BOX,"#8a5a34",[wx+1,2.45,z+.1],[2.5,.07,.07],false)};
  if(id==="home"){
    wall("#e9c9a2",W/2,.7,W,.7);                                  // 아래 판넬 벽
    for(const wx of I.win||[])curtain(wx,"#f08a9a");
    for(const[x,y,c]of[[1.4,2.1,"#7ec8e3"],[8.6,2.35,"#f3b95f"],[12.6,2.1,"#9ad28a"]]){part(g,BOX,"#8a5a34",[x,y,z+.06],[.8,.62,.06],false);part(g,BOX,c,[x,y,z+.1],[.64,.46,.04],false);part(g,SPH,"#fff4d2",[x+.1,y+.05,z+.13],[.12,.1,.03],false)}
    sconce(4.6);sconce(.5,1.7);
    for(let i=0;i<9;i++)part(g,BOX,["#ff8aa0","#ffd84a","#7ec8e3","#8fd353"][i%4],[2+i*1.05,2.55-Math.sin(i/8*Math.PI)*.16,z+.08],[.22,.3,.04],false).rotation.z=.2*(i%2?1:-1);
    part(g,CYL,"#c0603a",[.55,.17,H-1.1],[.3,.34,.3],false);part(g,BALL,"#4fb868",[.55,.5,H-1.1],[.28,.26,.28],false);
  }else if(id==="kitchen"){
    for(let x=0;x<W;x++)for(let y=0;y<3;y++)wall((x+y)&1?"#fff8ec":"#f5a85a",x+.5,.62+y*.4,.98,.38,z+.0);   // 타일 벽
    part(g,BOX,"#c8955e",[W/2,1.88,z+.06],[W,.08,.1],false);
    clock(6.4,2.25);sconce(3.4);sconce(11.6);
    part(g,BOX,"#8a5a34",[2.5,2.45,z+.1],[1.9,.06,.06],false);
    for(let i=0;i<4;i++){const x=1.8+i*.45;part(g,BOX,"#8a8e96",[x,2.25,z+.1],[.02,.4,.02],false);part(g,CYL,["#c0c6ce","#d98a4a","#c0c6ce","#6a707a"][i],[x,1.98,z+.1],[.2,.16,.2],false)}
    for(let i=0;i<5;i++){const x=12.3+i*.38;part(g,BOX,"#6a8a4a",[x,2.3,z+.1],[.02,.5,.02],false);part(g,SPH,["#e8523a","#8fd353","#f3b95f","#e8523a","#8fd353"][i],[x,2.0,z+.1],[.13,.2,.13],false)}
  }else if(id==="workshop"){
    wall("#6f7884",W/2,.6,W,.5);                                   // 철판 아랫벽
    for(let x=.6;x<W;x+=1.2)part(g,SPH,"#9aa3ad",[x,.6,z+.04],[.06,.06,.04],false);
    for(const y of[2.5,2.25]){const p=part(g,CYL,"#8a8e96",[W/2,y,z+.12],[.11,W-.6,.11],false);p.rotation.z=Math.PI/2}
    for(const x of[2,5,8.5,12.5])part(g,CYL,"#d03a3a",[x,2.5,z+.18],[.16,.05,.16],false).rotation.x=Math.PI/2;
    for(const[x,y,r,c]of[[3.6,1.9,.5,"#c9a23a"],[9.9,2.0,.62,"#b8892a"],[13.4,2.35,.36,"#c9a23a"]]){const gr=part(g,CYL,c,[x,y,z+.07],[r,.1,r],false);gr.rotation.x=Math.PI/2;part(g,CYL,"#5a4414",[x,y,z+.13],[r*.3,.06,r*.3],false).rotation.x=Math.PI/2;
      for(let i=0;i<8;i++){const a=i/8*6.283;part(g,BOX,c,[x+Math.cos(a)*r,y+Math.sin(a)*r,z+.07],[r*.3,r*.3,.1],false).rotation.z=a}}
    part(g,BOX,"#e8f0ff",[8.7,1.95,z+.04],[.9,.7,.03],false);for(let i=0;i<4;i++)part(g,BOX,"#4a7ee0",[8.7,1.75+i*.12,z+.07],[.7-i*.05,.02,.01],false);
    sconce(5.2);sconce(10.8);
    for(let i=0;i<Math.floor(W-2);i++)part(g,BOX,i%2?"#f0c040":"#2a2a2a",[1+i+.5,.01,H-.9],[.5,.012,.22],false);   // 입구 경고 줄무늬
  }else if(id==="shop"){
    wall("#f0b8c8",W/2,.65,W,.6);
    for(let i=0;i<Math.floor(W-1);i++){const aw=part(g,BOX,i%2?"#ffffff":"#e86a8a",[.5+i+.5,2.38,z+.35],[1,.07,.75],false);aw.rotation.x=.35}
    for(let i=0;i<10;i++)part(g,SPH,["#ff6b6b","#ffd84a","#6fd0ea","#8fd353"][i%4],[1+i*1.2,2.58-Math.sin(i/9*Math.PI)*.1,z+.1],[.1,.14,.04],false);
    part(g,BOX,"#fff4d2",[W/2,1.95,z+.07],[2.4,.6,.06],false);for(const[x,c]of[[W/2-.7,"#6fd0ea"],[W/2,"#e86a8a"],[W/2+.7,"#ffd84a"]])part(g,SPH,c,[x,1.95,z+.12],[.17,.17,.04],false);
    sconce(2.6,1.7);sconce(11.4,1.7);
    for(const[x,c]of[[.5,"#ffb3c6"],[.95,"#b3d9ff"],[13.0,"#d9ffb3"],[13.5,"#ffe0b3"]]){part(g,BOX,c,[x,.22,H-1.3],[.38,.44,.38],false);part(g,BOX,"#e8523a",[x,.46,H-1.3],[.4,.05,.12],false)}
  }
}
function buildRoom(I){
  const root=new THREE.Group(),src=new THREE.Group(),fc=FLOOR[I.id]||FLOOR.home,wc=WALL[I.id]||WALL.home,W=I.w,H=I.h;
  for(let y=1;y<H;y++)for(let x=0;x<W;x++)part(src,BOX,fc[(x+y)&1],[x+.5,-.1,y+.5],[1.002,.2,1.002],false);
  part(src,BOX,wc,[W/2,1.35,.95],[W+.4,2.7,.3]);part(src,BOX,"#c8955e",[W/2,.18,1.13],[W+.4,.36,.1]);
  for(const x of[-.12,W+.12])part(src,BOX,wc,[x,.35,(H+1)/2],[.24,.7,H-.9]);
  const ex=I.ex+.5;part(src,BOX,"#c0504d",[ex,.02,H-.45],[.95,.04,.7],false);part(src,BOX,"#f0c0b0",[ex,.045,H-.45],[.7,.01,.14],false);
  for(const[a,b]of[[0,I.ex],[I.ex+1,W]])if(b>a)part(src,BOX,"#c8955e",[(a+b)/2,.1,H+.08],[b-a,.2,.16]);
  for(const wx of I.win||[]){part(src,BOX,"#ffffff",[wx+1,1.75,1.12],[1.85,1.15,.08]);part(src,BOX,M("#9fdcf3",{emissive:"#2f6a80"}),[wx+1,1.75,1.17],[1.65,.96,.04]);part(src,BOX,"#ffffff",[wx+1,1.75,1.2],[.08,.96,.03]);part(src,BOX,"#ffffff",[wx+1,1.75,1.2],[1.65,.07,.03])}
  roomDecor(src,I);
  for(const f of I.furn)furniture(src,f);
  bake(src,root);inScene.add(root);return root;
}
const keeper=person3({top:"#d98a4a",bottom:"#4a3a2a",skin:"#f0c49a",hair:"#4a3a2a"});inScene.add(keeper.g);
function drawRoom(dt){
  let r=rooms.get(CUR.id);if(!r){r=buildRoom(CUR);rooms.set(CUR.id,r)}
  for(const[id,g]of rooms)g.visible=id===CUR.id;
  if(hero.g.parent!==inScene)inScene.add(hero.g);
  keeper.g.visible=CUR.id==="shop";if(keeper.g.visible)animate(keeper,KEEPER.x,KEEPER.y,0,false,dt,T3+2);
  const W=CUR.w,H=CUR.h,d=Math.max(12.5,W*1.08)*zoom;
  look.set(W/2,.5,H/2+.7);camera.position.set(look.x,look.y+d*.76,look.z+d*.66);camera.lookAt(look);snap=true;
  inSun.position.set(look.x+5,13,look.z+8);inSun.target.position.copy(look);
  renderer.render(inScene,camera);
}
// ---------- 광장(3단계): 평소 광장·대기실·결과 화면. 레이드·연습 전투(4단계)의 몬스터와 공격 패턴은 battle3d.js 가 그린다. ----------
// 레이드섬(화산섬): 해질녘 하늘, 어두운 남색 바위, 구리 설비, 틈에서 비치는 주황빛, 청록 증기. 땅 모양·충돌은 광장 그대로이고 모양만 바꾼다.
const plzSky=document.createElement("canvas");plzSky.width=4;plzSky.height=256;
{const g=plzSky.getContext("2d"),gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,"#0c1230");gr.addColorStop(.55,"#232b5c");gr.addColorStop(.85,"#6a3f66");gr.addColorStop(1,"#d9784a");g.fillStyle=gr;g.fillRect(0,0,4,256)}
const plzSkyTex=new THREE.CanvasTexture(plzSky);plzSkyTex.colorSpace=THREE.SRGBColorSpace;
const plzScene=new THREE.Scene();plzScene.background=plzSkyTex;plzScene.fog=new THREE.Fog("#1c2448",26,62);
const plzTint=new THREE.Color("#a9bcf5"),plzTintGoal=new THREE.Color(),PLZ_TINT={p1:"#a9d4f5",p2:"#f5b496",p3:"#bfa6f7",won:"#b8f0c8",lost:"#7c7c8a"};
const plzHemi=new THREE.HemisphereLight("#a9bcf5","#46344a",1.7),plzSun=new THREE.DirectionalLight("#ffae78",1.9);
plzSun.castShadow=true;plzSun.shadow.mapSize.set(1536,1536);Object.assign(plzSun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:1,far:60});plzSun.shadow.bias=-.0004;plzSun.shadow.normalBias=.03;
plzScene.add(plzHemi,plzSun,plzSun.target);
let plaza=null,battle=null;
// 전투 동작: 쓰러지면 눕고, 구르면 한 바퀴 돌고, 공격하면 팔을 뻗는다(roll 은 0~1, 구르지 않으면 음수)
function pose(c,down,roll=-1,attack=0){const b=c.body;b.rotation.x=0;b.position.z=0;
  if(down){b.rotation.x=-Math.PI/2;b.position.y=.32;b.position.z=.7;c.legs.forEach(l=>l.rotation.x=0)}
  else if(roll>=0){const a=roll*Math.PI*2,h=.72;b.rotation.x=a;b.position.y=h-h*Math.cos(a)*.75;b.position.z=-h*Math.sin(a)}
  else if(attack>0){c.arms[0].rotation.x=-1.5;c.arms[1].rotation.x=-1.5}}
const VOL={[T.GRASS]:["#2c3652","#283250"],[T.SAND]:["#3b4568","#363f61"],[T.PLAZA]:["#394364","#343d5c"],[T.PATH]:["#4d5878","#485371"],[T.DECK]:["#5a4030","#4f382a"]};
const OCT=new THREE.OctahedronGeometry(1),DISC=new THREE.CylinderGeometry(1,1,1,72),RING=(a,b)=>new THREE.RingGeometry(a,b,96).rotateX(-Math.PI/2);
function buildPlaza3(){
  const ground=new THREE.Group(),still=new THREE.Group(),flagList=[],ls={spire:[],rock:[],crys:[],ember:[],peb:[]};
  const at=(x,y)=>x<0||y<0||x>=PW||y>=PH?T.WATER:PLZ.tiles[y*PW+x];
  const crackMat=new THREE.MeshBasicMaterial({color:"#ff7a2a"}),coreMat=new THREE.MeshBasicMaterial({color:"#ffd27a"}),tealMat=new THREE.MeshBasicMaterial({color:"#46e6d6"});
  const copper=M("#b5653f",{emissive:"#2a1208"}),brass=M("#d9a93c",{emissive:"#2a2008"}),iron=M("#3a4156"),dark=M("#262d48");
  for(let y=0;y<PH;y++)for(let x=0;x<PW;x++){
    const t=at(x,y),cx=x+.5,cz=y+.5;if(t===T.WATER)continue;
    const c=VOL[t]||VOL[T.GRASS];
    if(t===T.DECK){part(ground,BOX,c[(x+y)&1],[cx,-.08,cz],[.98,.16,.96],false);part(ground,BOX,"#1e1620",[cx,.004,cz],[.98,.004,.05],false);if((x+y)%2===0)part(ground,CYL,"#2a2030",[cx,-.45,cz],[.12,.7,.12],false);continue}
    part(ground,BOX,c[(x+y)&1],[cx,-.08,cz],[1.002,.16,1.002],false);
    part(ground,BOX,(x+y)&1?"#232a44":"#1f253d",[cx,-.6,cz],[1,.9,1],false);
  }
  bake(ground,plzScene);
  const foam=islandShell(plzScene,PW,PH,at,{land:t=>t!==T.WATER&&t!==T.DECK,seed:131,sea:"#173a5a",seaOp:.88,
    wall:["#2a3350","#262e48","#222a42","#1d243a","#181e32","#12172a"],
    layers:[[t=>t===T.SAND||t===T.GRASS||t===T.PATH||t===T.PLAZA,.012,"#3b4568",.1],[t=>t===T.GRASS,.022,"#2b3552",.1],[t=>t===T.PATH,.032,"#4d5878",.06],[t=>t===T.PLAZA,.042,"#394364",.05]]});
  // ----- 전투 광장: 둥글게 열린 바닥, 주황 테두리, 청록 눈금 -----
  const AC=[24.5,16.6],AR=7.7;
  part(still,DISC,"#36426c",[AC[0],.05,AC[1]],[AR,.04,AR],false);
  part(still,RING(.97,1),crackMat,[AC[0],.075,AC[1]],[AR,1,AR],false);
  part(still,RING(.985,1),coreMat,[AC[0],.078,AC[1]],[AR,1,AR],false);
  const tealRing=new THREE.MeshBasicMaterial({color:"#46e6d6",transparent:true,opacity:.42,depthWrite:false});
  for(const k of[.66,.34])part(still,RING(.99,1),tealRing,[AC[0],.075,AC[1]],[AR*k,1,AR*k],false);
  for(let i=0;i<24;i++){const a=i/24*6.2832,r=AR+.28;const s=part(still,BOX,"#434d70",[AC[0]+Math.cos(a)*r,.11,AC[1]+Math.sin(a)*r],[.62,.22,.42]);s.rotation.y=-a}
  for(let i=0;i<8;i++){const a=i/8*6.2832+.39,r=AR*.52;const s=part(still,BOX,tealRing,[AC[0]+Math.cos(a)*r,.08,AC[1]+Math.sin(a)*r],[AR*.34,.01,.05],false);s.rotation.y=-a}
  // 골렘 받침
  part(still,DISC,"#444d70",[24,.04,12.5],[3.5,.1,3.5],false);part(still,RING(.94,1),M("#c9703f",{emissive:"#4a2208"}),[24,.095,12.5],[3.5,1,3.5],false);
  // ----- 용암 틈: 광장 밖으로 갈라진 주황빛 -----
  const onDock=(x,z)=>x>20.8&&x<28.6&&z>23;
  for(let i=0;i<13;i++){let a=i/13*6.2832+rnd()*.4,x=AC[0]+Math.cos(a)*(AR+.45),z=AC[1]+Math.sin(a)*(AR+.45),n=4+Math.floor(rnd()*4);
    for(let j=0;j<n;j++){const ang=a+(rnd()-.5)*.9,l=.8+rnd()*.9,nx=x+Math.cos(ang)*l,nz=z+Math.sin(ang)*l;
      if(at(Math.floor(nx),Math.floor(nz))===T.WATER||at(Math.floor(nx),Math.floor(nz))===T.DECK||onDock(nx,nz))break;
      const w=.1-j*.008;for(const[m,ww,y_]of[[crackMat,w,.058],[coreMat,w*.38,.061]]){const s=part(still,BOX,m,[(x+nx)/2,y_,(z+nz)/2],[l+.06,.02,ww],false);s.rotation.y=-Math.atan2(nz-z,nx-x)}
      x=nx;z=nz;a=ang}}
  // ----- 구리 설비: 압력계 탑, 증류탑, 배관 -----
  const dial=new THREE.CircleGeometry(.3,32);
  for(const[x,z]of PLZ_FAC.towers){const g=group(x,0,z,still);g.rotation.y=Math.atan2(AC[0]-x,AC[1]-z);
    part(g,CYL,"#2a3048",[0,.17,0],[.78,.34,.78]);part(g,CYL,copper,[0,1.95,0],[.46,3.2,.46]);
    for(const y of[1.0,2.2,3.0])part(g,CYL,brass,[0,y,0],[.52,.07,.52]);
    part(g,SPH,copper,[0,3.62,0],[.5,.42,.5]);part(g,CYL,brass,[0,2.52,.47],[.34,.07,.34]).rotation.x=Math.PI/2;
    const f=new THREE.Mesh(dial,new THREE.MeshBasicMaterial({color:"#efe9da"}));f.position.set(0,2.52,.52);g.add(f);
    part(g,BOX,"#c8432c",[.05,2.57,.525],[.03,.22,.01],false).rotation.z=-.5;
    part(g,CYL,tealMat,[0,3.98,0],[.06,.14,.06],false)}
  const cols=[];
  for(const[x,z,h]of PLZ_FAC.cols){const g=group(x,0,z,still);
    part(g,CYL,"#2a3048",[0,.2,0],[.86,.4,.86]);part(g,CYL,copper,[0,h/2+.2,0],[.6,h,.6]);
    for(const y of[1,h*.5,h-.6])part(g,CYL,brass,[0,y,0],[.66,.08,.66]);
    part(g,SPH,copper,[0,h+.28,0],[.6,.4,.6]);part(g,CYL,iron,[0,h+.62,0],[.07,.5,.07]);part(g,SPH,tealMat,[0,h+.95,0],[.12,.12,.12],false);cols.push([x,z,h]);
    // 수위 유리창, 밸브 바퀴, 난간 고리
    part(g,BOX,tealMat,[0,h*.55,.61],[.12,h*.42,.03],false);for(const y of[h*.34,h*.76])part(g,BOX,brass,[0,y,.6],[.2,.05,.07]);
    for(const sx of[-1,1]){const w=part(g,new THREE.TorusGeometry(.2,.035,8,20),brass,[sx*.66,1.5,0],null);w.rotation.y=Math.PI/2;part(g,CYL,brass,[sx*.62,1.5,0],[.05,.2,.05]).rotation.z=Math.PI/2}
    part(g,BOX,iron,[0,2.9,0],[1.4,.06,1.4],false)}
  const tube=(pts,r,mat=copper)=>{const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),28,r,10,false),mat);m.castShadow=true;still.add(m);return m};
  tube([[20,3,5],[22,3.4,4.6],[24,3.4,4.2]],.11);tube([[24,3.4,4.2],[26,3.4,4.6],[28,3,5]],.11);
  tube([[24,2.2,4.4],[24,1.4,6.4],[24,.9,8.4],[24.1,1.2,10.4],[24.1,2.1,11.5]],.13);
  for(const[x,z]of PLZ_FAC.towers){const z2=z<16?5.4:27;tube([[x,3.2,z],[x+(x<24?2:-2),2.6,(z+z2)/2],[x<24?17:32,.14,z2]],.09)}
  // ----- 증기 분출구 -----
  const puffs=[],puffMat=new THREE.MeshBasicMaterial({color:"#8ff2e4",transparent:true,opacity:.55,depthWrite:false});
  PLZ_FAC.vents.forEach(([x,z],k)=>{part(still,CYL,"#1d2238",[x,.12,z],[.58,.24,.58]);part(still,CYL,tealMat,[x,.245,z],[.38,.02,.38],false);
    for(let i=0;i<6;i++){const m=new THREE.Mesh(SPH,puffMat);plzScene.add(m);puffs.push({m,x,z,ph:i/6+k*.17,y0:.3})}});
  for(const[x,z,h]of PLZ_FAC.cols)for(let i=0;i<5;i++){const m=new THREE.Mesh(SPH,puffMat);plzScene.add(m);puffs.push({m,x,z,ph:i/5+x*.03,y0:h+1.1})}
  // ----- 부두: 어두운 널판과 청록 등불 -----
  for(const x of[22.12,27.88])for(const z of[27.6,29.6,31.4]){part(still,CYL,iron,[x,.55,z],[.045,1.1,.045]);part(still,SPH,tealMat,[x,1.18,z],[.1,.12,.1],false)}
  for(const x of[22.12,27.88])for(const z of[24.6]){part(still,CYL,iron,[x,.55,z],[.045,1.1,.045]);part(still,SPH,tealMat,[x,1.18,z],[.1,.12,.1],false)}
  // 부두 난간과 길의 판석·청록 눈금
  for(const x of[22.12,27.88]){part(still,BOX,iron,[x,.88,29.5],[.04,.04,3.8]);part(still,BOX,iron,[x,.5,29.5],[.03,.03,3.8])}
  for(let y=25;y<=26;y++)for(let x=22;x<=27;x++)part(still,BOX,(x+y)&1?"#566188":"#5d6990",[x+.5,.05,y+.5],[.92,.05,.92],false);
  for(let z=24.7;z<=27;z+=.55)part(still,BOX,tealRing,[25,.085,z],[.1,.01,.28],false);
  // 바다 위로 솟은 검은 바위 기둥(끝이 주황빛)
  for(const[x,z,h]of[[3,3,3.2],[46,5,2.6],[2,26,2.4],[47,28,3],[9,34,2],[41,34.5,2.6],[30,-1.5,2.4],[16,-2,3.4]]){
    part(still,CONE,"#232a45",[x,h/2-.5,z],[.9,h,.9]);part(still,CONE,"#2c3556",[x+.7,h*.3-.5,z+.2],[.55,h*.6,.55]);part(still,CONE,crackMat,[x,h-.62,z],[.1,.34,.1],false)}
  // ----- 바위·수정·불씨 -----
  for(const o of PLZ.objs){const x=o.tx+.5,z=o.ty+.6,r=rnd()*6.28,s=.86+rnd()*.3;
    if(o.k==="tree")ls.spire.push([x,z,s,r]);
    else if(o.k==="rock")ls.rock.push([x,z,s,r]);
    else if(o.k==="bush")ls.crys.push([x,z,s,r]);
    else if(o.k==="tuft")ls.peb.push([x,z,s,r]);
    else if(o.k==="pflower")(o.c%2?ls.ember:ls.crys).push([x,z,s,r]);
    else if(o.k==="flag"){part(still,CYL,iron,[x,.9,z],[.05,1.8,.05]);part(still,SPH,tealMat,[x,1.86,z],[.1,.1,.1],false);flagList.push(part(plzScene,BOX,o.c%4===1?"#b5653f":"#1f6f78",[x+.3,1.5,z],[.5,.3,.04]))}
    else if(o.k==="booth"){const g=group(o.tx+1,0,o.ty+.5,still);
      part(g,BOX,iron,[0,.38,.1],[1.9,.76,.7]);part(g,BOX,copper,[0,.78,.1],[2,.08,.8]);
      for(const sx of[-.92,.92])part(g,CYL,iron,[sx,1.1,-.2],[.05,2.2,.05]);
      const aw=part(g,BOX,copper,[0,2.1,.05],[2.15,.07,1.1]);aw.rotation.x=.28;
      for(let i=-2;i<=2;i+=2)part(g,BOX,"#1f6f78",[i*.38,2.12,.07],[.38,.075,1.12]).rotation.x=.28;
      for(let i=0;i<4;i++)part(g,SPH,i%2?"#46e6d6":"#ff9a4a",[-.7+i*.47,.98,.1],[.13,.17,.13],false);
      part(g,SPH,tealMat,[0,1.9,.62],[.1,.1,.1],false)}
    else if(o.k==="notice"){const g=group(o.tx+1,0,o.ty+.5,still);
      for(const sx of[-.8,.8])part(g,CYL,iron,[sx,.7,0],[.06,1.4,.06]);
      part(g,BOX,copper,[0,1.15,0],[1.8,.9,.08]);part(g,BOX,"#232a45",[0,1.15,.05],[1.66,.76,.04]);
      part(g,BOX,tealMat,[0,1.15,.075],[1.3,.05,.01],false);part(g,BOX,crackMat,[0,.98,.075],[1.0,.04,.01],false);part(g,BOX,crackMat,[0,1.32,.075],[.7,.04,.01],false)}
  }
  const mk=f=>{const g=new THREE.Group();f(g);return g};
  const proto={
    spire:mk(g=>{part(g,CONE,"#262d48",[0,.95,0],[.5,1.9,.5]);part(g,CONE,"#303858",[.34,.55,.12],[.3,1.1,.3]);part(g,CONE,"#232a42",[-.3,.4,-.15],[.24,.8,.24]);part(g,CONE,crackMat,[0,1.74,0],[.07,.34,.07],false)}),
    rock:mk(g=>{part(g,ROCK,"#303852",[0,.22,0],[.42,.34,.38]);part(g,ROCK,"#3a4468",[.3,.12,.1],[.26,.22,.24])}),
    crys:mk(g=>{const m=M("#46e6d6",{emissive:"#1fa89c"});part(g,OCT,m,[0,.3,0],[.15,.42,.15],false);part(g,OCT,m,[.2,.18,.06],[.1,.26,.1],false).rotation.z=-.4;part(g,OCT,m,[-.16,.14,-.04],[.09,.2,.09],false).rotation.z=.4}),
    ember:mk(g=>{part(g,ROCK,"#3a2a2e",[0,.07,0],[.17,.12,.15]);part(g,ROCK,M("#ff9a4a",{emissive:"#ff6a1a"}),[.02,.15,0],[.07,.05,.07],false)}),
    peb:mk(g=>{part(g,ROCK,"#3a4466",[0,.05,0],[.1,.07,.09])})};
  for(const k in proto)instances(proto[k],ls[k],plzScene);
  // 재료 상자
  part(still,BOX,"#b07a4a",[30.5,.4,13.55],[.85,.8,.8]);part(still,BOX,"#d9a56a",[30.5,.84,13.55],[.95,.12,.9]);part(still,BOX,"#8a5a34",[30.5,.4,13.97],[.12,.8,.04]);
  part(still,CYL,"#ffd84a",[30.34,1.08,13.5],[.13,.36,.13]);part(still,BOX,"#cfe8ff",[30.72,1.04,13.62],[.22,.28,.22]);
  bake(still,plzScene);
  // ----- 멀리 보이는 화산: 분화구의 주황빛과 연기 -----
  const volc=group(24,-1,-10,plzScene);
  {const cone=new THREE.Mesh(new THREE.CylinderGeometry(2.6,10.5,14,28,1),new THREE.MeshLambertMaterial({color:"#232a45",flatShading:true}));cone.position.y=6;volc.add(cone);
    const cr=new THREE.Mesh(new THREE.CircleGeometry(2.4,28).rotateX(-Math.PI/2),crackMat);cr.position.y=13.05;volc.add(cr);
    for(let i=0;i<6;i++){const a=i/6*6.2832+.3,s=new THREE.Mesh(new THREE.BoxGeometry(.4,.04,8),crackMat);const r=7;s.scale.set(1,1,.9);s.position.set(Math.cos(a)*(2.6+r*.34),8.2,Math.sin(a)*(2.6+r*.34));s.lookAt(Math.cos(a)*10.5,-1,Math.sin(a)*10.5);volc.add(s)}}
  const smoke=[],smokeMat=new THREE.MeshBasicMaterial({color:"#6a7494",transparent:true,opacity:.38,depthWrite:false});
  for(let i=0;i<9;i++){const m=new THREE.Mesh(SPH,smokeMat);volc.add(m);smoke.push({m,ph:i/9})}
  // 솥 골렘
  const golem=group(24,0,12.5,plzScene),pot=group(0,0,0,golem),{lid,arms,open,shut,eyeMat,body,needle,wheel}=makeGolem(pot,renderer);
  const fire=[...Array(9)].map((_,i)=>{const a=i/9*6.283,f=part(golem,CONE,M("#ff8a3a",{emissive:"#a83a10"}),[Math.cos(a)*1.62,.2,Math.sin(a)*1.2],[.2,.42,.2],false);return f});
  const steamMat=new THREE.MeshLambertMaterial({color:"#ffffff",transparent:true,opacity:.7,emissive:"#777777"});
  const steam=[...Array(10)].map(()=>part(golem,BALL,steamMat,[0,3,0],[.2,.2,.2],false));
  const boat=group(25,-.38,32.6,plzScene);part(boat,BOX,"#a8743f",[0,.16,0],[1.9,.34,.8]);part(boat,BOX,"#d9a56a",[0,.35,0],[2,.08,.9]);part(boat,CYL,"#6a4424",[0,1,0],[.05,1.3,.05]);part(boat,BOX,"#fff4d2",[.34,1.25,0],[.62,.62,.05]);part(boat,BOX,"#e86a6a",[.34,1.5,0],[.63,.14,.06]);
  const doc=person3({top:"#3a5aa0",bottom:"#3a3a48",skin:"#f6d5b5",hair:"#d8d8e0",coat:1,hat:1});plzScene.add(doc.g);
  // 조명과 불씨
  const pl1=new THREE.PointLight("#ff7a3a",2.2,19);pl1.position.set(24.5,1.8,16);plzScene.add(pl1);
  const pl2=new THREE.PointLight("#46e6d6",1.5,15);pl2.position.set(24,3,6.5);plzScene.add(pl2);
  const EMB=90,embPos=new Float32Array(EMB*3),embSeed=Array.from({length:EMB},()=>[rnd()*30+9,rnd(),rnd()*22+5,.12+rnd()*.25,rnd()*6.28]);
  const embGeo=new THREE.BufferGeometry();embGeo.setAttribute("position",new THREE.BufferAttribute(embPos,3));
  const embers=new THREE.Points(embGeo,new THREE.PointsMaterial({color:"#ffa050",size:.09,transparent:true,opacity:.9,depthWrite:false}));embers.frustumCulled=false;plzScene.add(embers);
  return{golem,pot,lid,arms,open,shut,fire,steam,steamMat,eyeMat,body,needle,wheel,boat,flags:flagList,doc,crackMat,pl1,pl2,puffs,smoke,embers,embPos,embSeed,foam};
}
// 다른 참가자: 접속·퇴장에 맞춰 모형을 만들고 지운다. 이름표·이모티콘은 index.html 이 2D 캔버스에 그린다.
const peers=new Map(),SHARED=new Set([BOX,BALL,SPH,CYL,CONE,PYR,ROCK]);
function dropPeer(uid){const p=peers.get(uid);plzScene.remove(p.c.g);p.c.g.traverse(o=>{if(o.isMesh&&!SHARED.has(o.geometry))o.geometry.dispose()});p.c.shirt.dispose();peers.delete(uid)}
function syncPeers(dt){
  for(const[uid,p]of peers)if(!NET.remote[uid]||NET.remote[uid].s!==p.s)dropPeer(uid);
  let i=0;
  for(const uid in NET.remote){const r=NET.remote[uid],s=((r.s|0)%5+5)%5;let p=peers.get(uid);
    if(!p){p={s:r.s,c:person3({top:SHIRTS[s],bottom:"#3d5a80",skin:"#ffd9b8",hair:HAIRS[s%4]})};plzScene.add(p.c.g);p.c.g.position.set(r.x/16,0,r.y/16);peers.set(uid,p)}
    animate(p.c,r.x,r.y,(r.d|0)&3,Math.hypot(r.tx-r.x,r.ty-r.y)>.6,dt,T3+(i++));
    const dn=BT.on&&BT.raidMode&&NET.raid&&NET.raid.bt&&NET.raid.bt.dn;pose(p.c,!!dn&&typeof dn[uid]==="number");
  }
}
function drawPlaza(dt){
  if(!plaza){plaza=buildPlaza3();battle=makeBattle3(plzScene,{M,part,eyes,BOX,SPH,BALL,CONE,CYL})}
  const g=plaza,r=NET.raid,st=r?r.st:"",won=st==="won",lost=st==="lost",lobby=st==="lobby";
  if(hero.g.parent!==plzScene)plzScene.add(hero.g);
  syncPeers(dt);animate(g.doc,27*16+8,21*16+12,0,false,dt,T3+3);
  const beat=lobby?5:won?4:2;
  if(won&&!g.wonAt)g.wonAt=T3;if(!won)g.wonAt=0;
  const cheer=won&&!REDUCE&&T3-g.wonAt<14,hop=cheer?Math.abs(Math.sin(T3*4.5)):0;   // 클리어하면 솥이 통통 뛰고 몸을 흔들며 뚜껑이 들썩인다
  g.pot.position.y=hop*.42;g.pot.rotation.y=cheer?Math.sin(T3*2.2)*.3:0;
  g.pot.scale.set(1+(cheer?(1-hop)*.05:0),1+Math.sin(T3*beat)*.018-(cheer?(1-hop)*.05:0),1+(cheer?(1-hop)*.05:0));
  g.lid.position.y=2.12+(lobby?Math.max(0,Math.sin(T3*9))*.14:0)+(cheer?Math.max(0,Math.sin(T3*9+1))*.2:0);
  g.arms.forEach((a,i)=>a.rotation.z=(i?1:-1)*(won?.85+Math.sin(T3*7)*.25:Math.sin(T3*beat)*.12+(lobby?.25:0)));
  g.open.visible=!won&&!lost;g.shut.visible=won||lost;
  const act=st==="p1"||st==="p2"||st==="p3",d=act?RD.danger:0,fl=RD.flash>0&&!REDUCE?RD.flash/.9:0,fc=({p1:[.45,.85,1],p2:[1,.6,.25],p3:[.72,.55,1],won:[.6,1,.65],lost:[.4,.4,.45]})[RD.flashSt]||[1,1,1];
  g.eyeMat.color.set(lobby?"#ff8a3a":"#ffd84a");g.body.color.set(won?"#a8d8bc":lost?"#74747e":"#ffffff");
  if(act)g.body.color.setRGB(1,1-d*.4,1-d*.48);   // 위험할수록 솥이 달아올라 붉어진다
  // 압력계 바늘은 레이드 위험도를 따라 움직이고, 뒤의 바퀴는 위험할수록 빨리 돈다
  {const d=st==="p1"||st==="p2"||st==="p3"?RD.danger:0;g.needle.rotation.z=2.2-d*4.2+Math.sin(T3*11)*.04*(d+.3);g.wheel.rotation.z=T3*(.4+d*5)}
  g.fire.forEach((f,i)=>{f.visible=!won&&!lost;f.scale.y=(lobby?.62:.4)+Math.sin(T3*9+i*2)*.09});
  g.steamMat.color.set(won?"#a8ffb8":lobby?"#ffe08a":"#aaf4ea");
  g.steam.forEach((s,i)=>{const p=(T3*(lobby||cheer?.9:.45)+i/10)%1,sz=(.12+p*.34)*(cheer?1.5:1);s.visible=!lost;s.position.set(((i*37)%17-8)*.1+Math.sin(T3*2+i)*.14,3.75+p*2.3,((i*23)%11-5)*.1);s.scale.setScalar(sz*(1-p*p))});
  g.boat.position.y=-.38+Math.sin(T3*1.6)*.05;g.flags.forEach((f,i)=>f.rotation.y=Math.sin(T3*3+i)*.35);
  // 화산섬 분위기: 틈의 주황빛 맥박, 불꽃 일렁임, 분출구 증기, 화산 연기, 날리는 불씨
  const ia=PLZ.introAt?(performance.now()-PLZ.introAt)/1000:9,ie=ia<3.6&&!REDUCE?Math.pow(1-ia/3.6,2):0;   // 들어온 직후에는 분출구 증기가 한꺼번에 뿜어 환영하듯 오른다
  // 위험도 d 가 오르면 틈과 불빛이 붉고 세게 뛰고 증기가 많아진다. 단계가 바뀌는 순간(fl)에는 단계 색으로 번쩍이고 증기가 확 뿜는다.
  g.crackMat.color.setRGB(1,(.36+.16*Math.sin(T3*1.9))*(1-d*.62)+fl*.3*fc[1],.1*(1-d*.5)+fl*.3*fc[2]);
  g.pl1.color.setRGB(1-fl*(1-fc[0])*.6,.48-.3*d+fl*(fc[1]-.48)*.6,.23-.1*d+fl*(fc[2]-.23)*.6);
  g.pl1.intensity=2.1+d*1.5+Math.sin(T3*(5+d*9))*(.3+d*.35)+Math.sin(T3*11.3)*.2+fl*3.2;g.pl2.intensity=1.4+Math.sin(T3*2.1)*.25+fl*1.4+ie*1.2;g.foam.opacity=.34+Math.sin(T3*1.3)*.1;
  plzTintGoal.set(PLZ_TINT[st]||"#a9bcf5");plzTint.lerp(plzTintGoal,Math.min(1,dt*2.2));plzHemi.color.copy(plzTint);plzHemi.intensity=1.7+fl*.9;
  g.ph=(g.ph||0)+dt*.32*(1+d*1.3+fl*2.2+ie*3);
  for(const p of g.puffs){const t=(g.ph+p.ph)%1;p.m.position.set(p.x+Math.sin(T3*.8+p.ph*9)*.18*t,p.y0+t*2.8*(1+fl*.5),p.z);p.m.scale.setScalar((.12+t*.46)*(1-t*t*.7)*(1+d*.45+fl*.7+ie*.8))}
  for(const s of g.smoke){const t=(T3*.06+s.ph)%1;s.m.position.set(Math.sin(t*5+s.ph*7)*1.2+t*4,13.6+t*9,Math.cos(t*4)*1);s.m.scale.setScalar(1.5+t*3.4)}
  {const p=g.embPos;g.embSeed.forEach((q,i)=>{const t=(T3*q[3]+q[1])%1;p[i*3]=q[0]+Math.sin(T3*.7+q[4])*.8;p[i*3+1]=.2+t*6;p[i*3+2]=q[2]+Math.cos(T3*.6+q[4])*.6});g.embers.geometry.attributes.position.needsUpdate=true}
  battle.update(g,st,T3);
  follow(dt,plzSun);
  renderer.render(plzScene,camera);
}
// ---------- 섬 껍데기(채굴섬 등): 타일 윤곽을 둥글게 따라 가는 땅 겹, 각진 절벽, 투명한 바다와 물거품 ----------
function islandShell(sc,W,H,tt,cfg){
  const inb=(x,y)=>x>=0&&y>=0&&x<W&&y<H,T_=(x,y)=>inb(x,y)?tt(x,y):T.WATER;
  const trace=inside=>{const next=new Map(),key=(x,y)=>x+","+y,edge=(ax,ay,bx,by)=>{const k=key(ax,ay);if(!next.has(k))next.set(k,[]);next.get(k).push([bx,by])};
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(!inside(x,y))continue;
      if(!inside(x,y-1))edge(x,y,x+1,y);if(!inside(x+1,y))edge(x+1,y,x+1,y+1);if(!inside(x,y+1))edge(x+1,y+1,x,y+1);if(!inside(x-1,y))edge(x,y+1,x,y)}
    const loops=[];while(next.size){const first=next.keys().next().value,pts=[];let p=first.split(",").map(Number);for(;;){const k=key(...p),a=next.get(k);if(!a)break;pts.push(p);p=a.pop();if(!a.length)next.delete(k)}if(pts.length>3)loops.push(pts)}return loops};
  const round=pts=>{let q=pts.map((p,i)=>{const n=pts[(i+1)%pts.length];return[(p[0]+n[0])/2,(p[1]+n[1])/2]});
    for(let r=0;r<2;r++){const o=[];q.forEach((p,i)=>{const n=q[(i+1)%q.length];o.push([p[0]*.75+n[0]*.25,p[1]*.75+n[1]*.25],[p[0]*.25+n[0]*.75,p[1]*.25+n[1]*.75])});q=o}return q};
  const offset=(q,d)=>q.map((p,i)=>{const a=q[(i+q.length-1)%q.length],b=q[(i+1)%q.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return[p[0]+dy/l*d,p[1]-dx/l*d]});
  const area=q=>{let a=0;q.forEach((p,i)=>{const n=q[(i+1)%q.length];a+=p[0]*n[1]-n[0]*p[1]});return a/2};
  const inPoly=(pt,q)=>{let c=false;for(let i=0,j=q.length-1;i<q.length;j=i++){const a=q[i],b=q[j];if((a[1]>pt[1])!==(b[1]>pt[1])&&pt[0]<(b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
  let fs=cfg.seed||211;const fr=()=>(fs=(fs*16807)%2147483647)/2147483647;
  const faceted=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide});
  const foam=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.4,depthWrite:false,side:THREE.DoubleSide});
  const wall=(rings,mat)=>{const pos=[],col=[];const push=(p,y,c)=>{pos.push(p[0],y,p[1]);col.push(c.r,c.g,c.b)};
    for(let r=0;r+1<rings.length;r++){const A=rings[r],B=rings[r+1],ca=new THREE.Color(A.color),cb=new THREE.Color(B.color),n=A.pts.length;
      for(let i=0;i<n;i++){const j=(i+1)%n,sh=mat?1:.92+fr()*.16,c1=ca.clone().multiplyScalar(sh),c2=cb.clone().multiplyScalar(sh);
        push(A.pts[i],A.y[i],c1);push(B.pts[i],B.y[i],c2);push(A.pts[j],A.y[j],c1);push(A.pts[j],A.y[j],c1);push(B.pts[i],B.y[i],c2);push(B.pts[j],B.y[j],c2)}}
    const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("color",new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
    const m=new THREE.Mesh(g,mat||faceted);m.receiveShadow=!mat;if(mat)m.renderOrder=2;sc.add(m)};
  const land=(x,y)=>cfg.land(T_(x,y));
  for(const pts of trace(land)){const q=round(pts),few=q.filter((_,i)=>i%4===0),ring=(d,y,j,color)=>{const o=offset(few,d);return{color,pts:o.map(([x,z])=>[x+(fr()-.5)*j,z+(fr()-.5)*j]),y:o.map(()=>y+(fr()-.5)*j*.5)}};
    const c=cfg.wall;wall([ring(.1,-.1,0,c[0]),ring(.08,-.3,.05,c[1]),ring(.02,-.85,.3,c[2]),ring(-.4,-1.8,.5,c[3]),ring(-1,-3.2,.6,c[4]),ring(-1.8,-4.8,.7,c[5])]);
    const fr2=(d,cc)=>{const o=offset(few,d);return{color:cc,pts:o,y:o.map(()=>-.6)}};wall([fr2(.42,"#ffffff"),fr2(1,"#a8e6f4")],foam)}
  const layer=(inside,top,depth,color,grow)=>{const L=trace(inside).map(pts=>offset(round(pts),grow)),outers=[],holes=[];
    for(const q of L)(area(q)>0?outers:holes).push(q);
    const shapes=outers.map(q=>({q,a:area(q),sh:new THREE.Shape(q.map(([x,y])=>new THREE.Vector2(x,y)))}));
    for(const h of holes){const o=shapes.filter(s=>inPoly(h[0],s.q)).sort((a,b)=>a.a-b.a)[0];if(o)o.sh.holes.push(new THREE.Path(h.map(([x,y])=>new THREE.Vector2(x,y))))}
    for(const s of shapes){const geo=new THREE.ExtrudeGeometry(s.sh,{depth,bevelEnabled:false});geo.rotateX(Math.PI/2);const m=part(sc,geo,color,[0,top,0],null,false);m.receiveShadow=true}};
  for(const[test,top,color,grow]of cfg.layers)layer((x,y)=>test(T_(x,y)),top,.2,color,grow);
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(260,260),new THREE.MeshLambertMaterial({color:cfg.sea||"#3fb6e2",transparent:true,opacity:cfg.seaOp||.72,depthWrite:false}));sea.position.set(W/2,-.62,H/2);sea.rotation.x=-Math.PI/2;sea.receiveShadow=true;sc.add(sea);
  return foam;
}
// ---------- 채굴섬(4단계): 처음 들어갈 때 한 번 만든다. 충돌은 2D 의 MINE.solid 그대로이고 여기서는 모양만 세운다. ----------
const mineScene=new THREE.Scene();mineScene.background=sky3Tex;mineScene.fog=new THREE.Fog("#bfe6ff",34,72);
const mineHemi=new THREE.HemisphereLight("#ffffff","#8fbf6a",1.5),mineSun=new THREE.DirectionalLight("#fff2d6",2.1);
mineSun.castShadow=true;mineSun.shadow.mapSize.set(1536,1536);Object.assign(mineSun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:1,far:60});mineSun.shadow.bias=-.0004;mineSun.shadow.normalBias=.03;
mineScene.add(mineHemi,mineSun,mineSun.target);
let mine3=null;
const STONE=["#b7ab98","#b2a692","#bcb09d","#aea28f"];
function mineProp(o,still,out){
  const x=o.tx,z=o.ty,h=hh(o.tx,o.ty,63);
  if(o.sub==="cliff"){const top=1.7+(h%9)*.13,g=group(x+.5,0,z+.5,still);
    part(g,BOX,"#6f655a",[0,top/2,0],[1.02,top,1]);part(g,BOX,"#a99d8a",[0,top+.07,0],[1.06,.16,1.04]);
    part(g,ROCK,"#857a6c",[-.2+(h%5)*.07,top*.55,.46],[.24,.2,.14]);part(g,ROCK,"#928675",[.24-(h%4)*.08,.2,.5],[.2,.16,.14]);
    if(h%5===0){part(g,BOX,"#b5522f",[.12,top*.34,.52],[.2,.09,.04]);part(g,BOX,"#d9784a",[.26,top*.27,.53],[.1,.07,.04])}
  }else if(o.sub==="cave"){const g=group(x+1.5,0,z,still);
    // 바위 언덕(뒤쪽 빈 칸까지 덮는다) 앞면에 어두운 입구
    part(g,BOX,"#6f655a",[0,1.2,-.05],[3.3,2.4,1.9]);part(g,BOX,"#a99d8a",[0,2.48,-.05],[3.4,.2,2]);
    for(const[a,b,s]of[[-1.25,2.62,.34],[.2,2.7,.46],[1.2,2.6,.3]])part(g,ROCK,"#857a6c",[a,b,-.2],[s,s*.7,s]);
    part(g,BOX,"#2a2434",[0,.7,.92],[1.7,1.4,.06]);part(g,BOX,"#2a2434",[0,1.52,.92],[1.3,.28,.06]);part(g,BOX,"#2a2434",[0,1.74,.92],[.8,.18,.06]);
    for(const s of[-1,1])part(g,BOX,"#4f463e",[s*.95,.8,.96],[.18,1.6,.14]);
    part(g,BOX,"#4f463e",[0,1.65,.96],[2.1,.16,.14]);
    for(const s of[-1,1]){part(g,CYL,"#3e434b",[s*1.15,1.5,1.05],[.03,.4,.03]);part(g,SPH,M("#ffe9b8",{emissive:"#ffb040"}),[s*1.15,1.22,1.05],[.1,.13,.1],false)}
    {const pl=new THREE.PointLight("#8a7cff",1.8,8);pl.position.set(x+1.5,1,z+1.8);mineScene.add(pl);out.cave=pl}
    for(const[a,b,c,k]of[[-.55,.24,"#7ac8ff",.2],[.6,.9,"#a99cff",.17],[.05,.12,"#a99cff",.11]])part(g,new THREE.OctahedronGeometry(1),M(c,{emissive:"#334"}),[a,b,.98],[k*.55,k*1.5,k*.4],false)
  }else if(o.sub==="xtal"){const g=group(x+.5,0,z+.55,still),c=["#58a6ff","#a874ff","#44dcc8"][o.c%3],mt=M(c,{emissive:c,emissiveIntensity:.5});
    part(g,ROCK,"#4d4368",[0,.06,0],[.34,.14,.3]);for(const[a,b,r,k]of[[-.1,.3,.09,.34],[.08,.36,.1,.44],[.17,.22,.07,.24]])part(g,OCT,mt,[a,b,0],[r,k,r*.8],false)
  }else if(o.sub==="post"){const g=group(x+.5,0,z+.6,still);
    part(g,CYL,"#8a5a34",[0,.36,0],[.09,.72,.09]);part(g,CYL,"#d4a066",[0,.74,0],[.11,.06,.11]);part(g,CYL,"#e86a6a",[0,.55,0],[.105,.09,.105])
  }else if(o.sub==="tent"){const g=group(x+1.5,0,z+1,still);
    part(g,BOX,"#d8c7a4",[0,.5,0],[2.8,1,1.7]);
    const roof=part(g,PYR.clone().rotateY(Math.PI/4),"#e9dcc0",[0,1.6,0],[2.18,1.2,1.38]);roof.castShadow=true;
    part(g,BOX,"#4a3a2c",[0,.46,.87],[1,.92,.05]);for(const s of[-1,1])part(g,BOX,"#f2e8d0",[s*.62,.46,.9],[.24,.92,.08]);
    part(g,BOX,"#b07a4a",[0,.34,.98],[.72,.1,.3]);part(g,CYL,"#cfe8ff",[-.14,.56,.98],[.1,.3,.1]);part(g,SPH,"#6fd0ea",[-.14,.5,1],[.09,.09,.09]);
    part(g,CYL,"#6a4424",[0,2.45,0],[.04,.6,.04]);part(g,BOX,"#e86a6a",[.22,2.62,0],[.44,.24,.04]);
    out.lamp=part(mineScene,SPH,new THREE.MeshBasicMaterial({color:"#8ee08e"}),[x+1.72,.52,z+2],[.07,.07,.07],false);
    part(g,CYL,"#4a4a50",[1.05,.7,.95],[.03,1.4,.03],false);part(g,SPH,M("#ffe9b8",{emissive:"#ffb040"}),[1.05,1.35,.95],[.12,.15,.12],false);
    {const pl=new THREE.PointLight("#ffb860",0,7);pl.position.set(x+2.55,1.5,z+1.95);mineScene.add(pl);out.tentLight=pl}
  }else if(o.sub==="cart"){const g=group(x+1,0,z+.55,still);
    part(g,BOX,"#7a5636",[0,.45,0],[1.6,.46,.74]);part(g,BOX,"#b98a5c",[0,.7,0],[1.68,.08,.82]);
    for(const[a,b,s,c]of[[-.45,.8,.24,"#8d8278"],[.02,.9,.32,"#a59a8e"],[.46,.8,.22,"#8d8278"]])part(g,ROCK,c,[a,b,0],[s,s*.8,s]);
    part(g,BOX,"#d9784a",[.04,1.1,.22],[.16,.09,.1]);
    for(const a of[-.55,.55])for(const b of[-.4,.4]){const w=part(g,CYL,"#2f2f36",[a,.19,b],[.19,.1,.19]);w.rotation.x=Math.PI/2}
  }
}
function buildMine3(){
  const ground=new THREE.Group(),still=new THREE.Group(),ls={tree:[],rock:[],bush:[],tuft:[],fl:[[],[],[],[]]},out={nodes:[],lamp:null};
  for(let y=0;y<MIH;y++)for(let x=0;x<MIW;x++){
    const t=mtile(x,y),cx=x+.5,cz=y+.5,h=hh(x,y,61);if(t===T.WATER)continue;
    const c=t===T.PLAZA?STONE[h%4]:(COL[t]||COL[T.GRASS])[(x+y)&1];
    if(t===T.DECK){part(ground,BOX,c,[cx,-.08,cz],[.98,.16,.96],false);if((x+y)%2===0)part(ground,CYL,"#7a4a24",[cx,-.45,cz],[.12,.7,.12],false);continue}
    part(ground,BOX,c,[cx,-.08,cz],[1.002,.16,1.002],false);
    if(t===T.PLAZA&&h%6===0)part(ground,ROCK,"#9c907e",[x+.2+(h%7)*.09,.06,y+.2+((h>>>4)%7)*.09],[.09,.04,.08],false);
  }
  bake(ground,mineScene);
  {const blot=[[],[],[]],disc=new THREE.CircleGeometry(1,14).rotateX(-Math.PI/2);
    for(let y=1;y<MIH-1;y++)for(let x=1;x<MIW-1;x++)if(mtile(x,y)===T.PLAZA&&rnd()<.09)blot[(rnd()*3)|0].push([x+rnd(),y+rnd(),.7+rnd()*1.1,0,.07]);
    [["#8a7e6e",.38],["#cfc3ad",.4],["#a69a88",.3]].forEach(([c,a],i)=>{const g=new THREE.Group();part(g,disc,M(c,{transparent:true,opacity:a,depthWrite:false}),[0,0,0],null,false);instances(g,blot[i],mineScene)})}
  out.foam=islandShell(mineScene,MIW,MIH,mtile,{land:t=>t!==T.WATER&&t!==T.DECK,seed:97,
    wall:["#78c844","#b9a98f","#a39178","#7e6e60","#5f5360","#463e4c"],
    layers:[[t=>t===T.SAND||t===T.GRASS||t===T.PATH||t===T.PLAZA,.012,"#efd39c",.1],[t=>t===T.GRASS,.022,"#8fd353",.1],[t=>t===T.PATH,.032,"#d9b57e",.06],[t=>t===T.PLAZA,.042,"#b5a995",.05]]});
  for(const o of MINE.objs){const x=o.tx+.5,z=o.ty+.6,r=rnd()*6.28,s=.86+rnd()*.24;
    if(o.k==="tree")ls.tree.push([x,z,s,r]);
    else if(o.k==="rock")ls.rock.push([x,z,s,r]);
    else if(o.k==="bush")ls.bush.push([x,z,s,r]);
    else if(o.k==="tuft")ls.tuft.push([x,z,s,r]);
    else if(o.k==="pflower")ls.fl[o.c%4].push([x,z,s,r]);
    else if(o.k==="node")out.nodes.push(nodeMesh(o.n,mineScene));
    else if(o.k==="mn")mineProp(o,still,out);
    else prop(o,still);
  }
  for(const k of["tree","rock","bush","tuft"])instances(protos[k],ls[k],mineScene);
  ls.fl.forEach((l,i)=>instances(protos.fl[i],l,mineScene));
  // 동굴 앞 광차 철길, 나무 상자·통, 광석 더미, 광장 가장자리 등불
  {const g=group(0,0,0,still);
    for(let z=8.3;z<15.5;z+=.5)part(g,BOX,"#6a4a2c",[25.5,.04,z],[1.15,.05,.16],false);
    for(const dx of[-.38,.38])part(g,BOX,"#8a8f98",[25.5+dx,.1,11.9],[.06,.05,7.4],false);
    part(g,BOX,"#c8b08a",[25.5,.07,15.7],[1.4,.1,.12],false);
    const crate=(x,z,r,sc=1)=>{const c=group(x,0,z,still);c.rotation.y=r;part(c,BOX,"#b98a5c",[0,.22*sc,0],[.46*sc,.44*sc,.46*sc]);part(c,BOX,"#7a5636",[0,.22*sc,0],[.5*sc,.06*sc,.5*sc]);part(c,BOX,"#7a5636",[0,.22*sc,0],[.06*sc,.46*sc,.5*sc])};
    crate(22.4,8.7,.3);crate(23.05,8.55,-.2,.8);crate(22.7,9.2,.6,.7);crate(29.2,8.7,-.4);
    const barrel=(x,z)=>{const b=group(x,0,z,still);part(b,CYL,"#8a5a34",[0,.3,0],[.22,.6,.22]);part(b,CYL,"#4a3a2c",[0,.18,0],[.235,.05,.235]);part(b,CYL,"#4a3a2c",[0,.44,0],[.235,.05,.235])};
    barrel(28.5,8.9);barrel(29.8,9.2);
    for(const[x,z,c]of[[21.2,9.4,"#9a7a62"],[30.6,9.6,"#8d8278"],[20.4,12.2,"#a59a8e"]]){const p=group(x,0,z,still);for(let i=0;i<5;i++)part(p,ROCK,c,[(i%3-1)*.16,.1+(i>2?.14:0),(i%2)*.14-.07],[.2,.16,.2]);part(p,ROCK,"#d9784a",[.04,.26,.02],[.08,.06,.06])}
    // 광장 가장자리 등불 기둥
    for(const[x,z]of[[18.6,13.4],[32.4,13.4],[18.6,18.4],[32.4,18.4]]){const l=group(x,0,z,still);part(l,CYL,"#4a4a50",[0,.55,0],[.04,1.1,.04]);part(l,BOX,"#4a4a50",[0,1.12,0],[.2,.05,.2]);part(l,SPH,lampMat,[0,1.0,0],[.11,.14,.11],false);
      const pool=part(mineScene,new THREE.CircleGeometry(1.6,20).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:"#ffd27a",transparent:true,opacity:0,depthWrite:false}),[x,.06,z],null,false);(out.pools=out.pools||[]).push(pool)}
  }
  bake(still,mineScene);
  // 절벽 위 발광 수정 무더기
  {const cg=new THREE.Group(),oct=new THREE.OctahedronGeometry(1);let n=0;
    for(const o of MINE.objs)if(o.k==="mn"&&o.sub==="cliff"&&(o.tx*5+o.ty*3)%5===0&&n++<30){const h2=hh(o.tx,o.ty,63),top=1.7+(h2%9)*.13,c=["#7ac8ff","#a99cff","#8ee0d0"][h2%3];
      for(let i=0;i<3;i++){const k=.12+i*.05;part(cg,oct,M(c,{emissive:c,emissiveIntensity:.55}),[o.tx+.3+i*.22,top+.2+k,o.ty+.55],[k*.55,k*1.6,k*.45],false)}}
    mineScene.add(cg)}
  // 먼지(플레이어 둘레), 바다 반짝임
  {const N_=70,pos=new Float32Array(N_*3);out.dust={pos,seed:Array.from({length:N_},()=>[rnd()*24-12,rnd()*5,rnd()*24-12,.2+rnd()*.5,rnd()*6.28])};
    const gg=new THREE.BufferGeometry();gg.setAttribute("position",new THREE.BufferAttribute(pos,3));out.dust.pts=new THREE.Points(gg,new THREE.PointsMaterial({color:"#e8dcc4",size:.06,transparent:true,opacity:.55,depthWrite:false}));out.dust.pts.frustumCulled=false;mineScene.add(out.dust.pts)}
  {const geo=new THREE.PlaneGeometry(.5,.05).rotateX(-Math.PI/2),mt=new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.7,depthWrite:false});out.glints=[];
    for(let i=0;i<50;i++){const m=new THREE.Mesh(geo,mt.clone());const x=rnd()*MIW,z=rnd()*MIH;if(mtile(Math.floor(x),Math.floor(z))!==T.WATER){i--;continue}m.position.set(x,-.58,z);m.userData.ph=rnd()*6.28;mineScene.add(m);out.glints.push(m)}}
  return out;
}
function drawMine(dt){
  if(!mine3)mine3=buildMine3();
  if(hero.g.parent!==mineScene)mineScene.add(hero.g);
  for(const d of mine3.nodes){const n=d.n,u=(S.nodes[n.id]||0)>=n.max;d.full.visible=!u;d.used.visible=u;
    d.g.position.x=n.tx+.5+(shakeT[n.id]>0?Math.sin(T3*60)*.06:0);if(d.spark){d.spark.visible=!u&&Math.floor(T3*2.5+n.tx)%3===0;d.spark.rotation.y=T3*4}}
  if(mine3.lamp)mine3.lamp.visible=Math.floor(T3*2)%2===0;
  if(mine3.foam)mine3.foam.opacity=.34+Math.sin(T3*1.3)*.1;paintSky3(dayTint());
  {const n=nightAmt();lampMat.emissive.set("#ffb040");lampMat.emissiveIntensity=.25+n*1.6;if(mine3.pools)for(const p of mine3.pools){p.material.opacity=n*.2*(.92+Math.sin(T3*3+p.position.x)*.08);p.visible=n>.02}}
  if(mine3.cave)mine3.cave.intensity=1.5+Math.sin(T3*1.7)*.4;
  if(mine3.tentLight)mine3.tentLight.intensity=nightAmt()*2.2;
  if(mine3.dust){const d=mine3.dust,p=d.pos;d.seed.forEach((q,i)=>{p[i*3]=hero.g.position.x+((q[0]+T3*q[3]*.6+12)%24)-12;p[i*3+1]=.3+((q[1]+T3*q[3]*.2)%4);p[i*3+2]=hero.g.position.z+q[2]+Math.sin(T3*.5+q[4])*.6});d.pts.geometry.attributes.position.needsUpdate=true}
  if(mine3.glints)for(const m of mine3.glints){const k=Math.max(0,Math.sin(T3*2+m.userData.ph));m.material.opacity=.75*k*k}
  light(mineScene,mineHemi,mineSun);follow(dt,mineSun);
  renderer.render(mineScene,camera);
}
// ---------- 수정 동굴: 채굴섬 안쪽. 충돌은 2D 의 CAVE.solid 그대로이고 여기서는 모양만 세운다. ----------
const caveScene=new THREE.Scene();caveScene.background=new THREE.Color("#1b1432");caveScene.fog=new THREE.Fog("#241a40",30,80);
const caveHemi=new THREE.HemisphereLight("#b8a8ff","#3a2c5c",2.1),caveSun=new THREE.DirectionalLight("#e2d8ff",1.1);
caveScene.add(caveHemi,caveSun,caveSun.target);
let cave3=null;
const CV_STONE=["#7a6f93","#74698c","#807598","#6e6384"],CV_GEM=["#58a6ff","#a874ff","#44dcc8"];
function caveLight(c,i,d,x,y,z){const l=new THREE.PointLight(c,i,d);l.position.set(x,y,z);caveScene.add(l);return l}
function caveProp(o,still,out){
  const x=o.tx,z=o.ty,w=o.tw,d=o.th,h=hh(o.tx,o.ty,64),cx=x+w/2,cz=z+d/2;
  switch(o.sub){
  case"xtal":{const g=group(cx,0,cz,still),c=CV_GEM[o.c%3],mt=M(c,{emissive:c,emissiveIntensity:.6});
    part(g,ROCK,"#4d4368",[0,.08,0],[w*.4,.18,d*.4]);
    for(let i=0;i<5;i++){const a=(i/5)*6.28+h,r=i?Math.min(w,d)*.22:0,k=.16+((i*7+h)%5)*.045;part(g,OCT,mt,[Math.cos(a)*r,k*1.5,Math.sin(a)*r],[k*.5,k*1.7,k*.45],false).rotation.z=Math.sin(a)*.25}
    out.gems.push(mt);break}
  case"frame":{const g=group(x+2,0,z+3.1,still);
    part(g,BOX,"#40375a",[0,1.3,-.8],[4.2,2.7,1.5]);part(g,BOX,"#54496e",[0,2.7,-.8],[4.3,.2,1.6]);
    part(g,BOX,"#0a0716",[0,.85,-.02],[1.9,1.7,.2]);part(g,BOX,"#0a0716",[0,1.75,-.02],[1.3,.25,.2]);
    for(const s of[-1,1]){part(g,BOX,"#8a5a34",[s*1.05,.95,0],[.2,1.9,.22]);part(g,CYL,"#3e434b",[s*.8,1.55,.05],[.02,.3,.02],false);part(g,SPH,M("#ffe9b8",{emissive:"#ffb040",emissiveIntensity:1.4}),[s*.8,1.28,.05],[.1,.13,.1],false)}
    part(g,BOX,"#b98a5c",[0,1.95,0],[2.5,.22,.26]);part(g,BOX,"#5b3e26",[0,1.82,0],[2.5,.06,.27]);break}
  case"gantry":{const g=group(x+1,0,z+2,still);
    part(g,BOX,"#8a5a34",[-.78,1.15,0],[.16,2.3,.16]);part(g,BOX,"#8a5a34",[.78,.95,0],[.16,1.9,.16]);part(g,BOX,"#b98a5c",[0,2.25,0],[1.9,.16,.16]);
    part(g,BOX,"#2a2a30",[-.1,1.7,0],[.02,.9,.02],false);part(g,BOX,"#b98a5c",[-.1,1.1,0],[.55,.45,.5]);part(g,OCT,M("#a874ff",{emissive:"#a874ff",emissiveIntensity:.5}),[-.1,1.45,0],[.1,.14,.1],false);break}
  case"tent":{const g=group(cx,0,cz,still);
    part(g,BOX,"#d8c7a4",[0,.5,0],[2.8,1,1.7]);const roof=part(g,PYR.clone().rotateY(Math.PI/4),"#e9dcc0",[0,1.6,0],[2.18,1.2,1.38]);roof.castShadow=true;
    part(g,BOX,"#2a2236",[0,.46,.87],[1,.92,.05]);for(const s of[-1,1])part(g,BOX,"#f2e8d0",[s*.62,.46,.9],[.24,.92,.08]);
    part(g,CYL,"#6a4424",[0,2.45,0],[.04,.6,.04]);part(g,BOX,"#58a6ff",[.22,2.62,0],[.44,.24,.04]);break}
  case"crate":{const g=group(cx,0,cz,still);part(g,BOX,"#b98a5c",[0,.28,0],[.62,.56,.62]);part(g,BOX,"#7a5636",[0,.28,0],[.66,.07,.66]);part(g,BOX,"#7a5636",[0,.28,0],[.07,.58,.66]);break}
  case"labtable":{const g=group(cx,0,cz,still);part(g,BOX,"#b98a5c",[0,.5,0],[.8,.08,.6]);for(const[sx,sz]of[[-.34,-.24],[.34,-.24],[-.34,.24],[.34,.24]])part(g,BOX,"#8a5a34",[sx,.25,sz],[.07,.5,.07]);
    part(g,CYL,M("#a8dcff",{transparent:true,opacity:.7,emissive:"#5aa8ff",emissiveIntensity:.35}),[-.22,.67,0],[.09,.26,.09],false);part(g,CYL,M("#ffe6aa",{transparent:true,opacity:.75}),[.02,.65,.1],[.07,.22,.07],false);
    part(g,OCT,M("#aee0ff",{emissive:"#7cc8ff",emissiveIntensity:.9}),[.24,.66,-.04],[.08,.16,.08],false);break}
  case"barrel":{const g=group(cx,0,cz,still);part(g,CYL,"#8a5a34",[0,.34,0],[.26,.68,.26]);part(g,CYL,"#4a3a2c",[0,.2,0],[.275,.05,.275]);part(g,CYL,"#4a3a2c",[0,.5,0],[.275,.05,.275]);break}
  case"lantern":{const g=group(cx,0,cz,still);part(g,CYL,"#3e434b",[0,.7,0],[.035,1.4,.035]);part(g,BOX,"#3e434b",[0,1.42,0],[.24,.05,.24]);
    out.lamps.push(part(g,SPH,M("#ffe9b8",{emissive:"#ffb040",emissiveIntensity:1.3}),[0,1.25,0],[.12,.16,.12],false));break}
  case"fence":{const g=group(cx,0,cz,still);for(const s of[-.42,.42])part(g,BOX,"#8a5a34",[s,.34,0],[.12,.68,.12]);part(g,BOX,"#b98a5c",[0,.52,0],[1,.09,.07]);part(g,BOX,"#b98a5c",[0,.3,0],[1,.09,.07]);break}
  case"falls":{const g=group(cx,0,z+.15,caveScene);out.falls=[];
    for(let i=0;i<7;i++){const b=part(g,BOX,M("#bfe6ff",{emissive:"#6ec0ff",emissiveIntensity:.8,transparent:true,opacity:.8}),[-.8+i*.27,-.7,0],[.2,1.5,.05],false);b.userData.ph=i*.9;out.falls.push(b)}
    part(g,BOX,M("#ffffff",{emissive:"#aee0ff",emissiveIntensity:.6,transparent:true,opacity:.55}),[0,-1.4,.1],[1.9,.12,.5],false);break}
  case"exitarch":{const g=group(cx,0,z+.4,still);
    part(g,BOX,"#54496e",[0,1.1,-.3],[3.6,2.2,.9]);part(g,BOX,"#fff6d8",[0,.8,.2],[1.6,1.6,.06]);part(g,BOX,"#8d83a6",[0,2.2,-.3],[3.8,.14,1]);
    out.exit=caveLight("#fff2c8",1.5,7,cx,1.2,z+1.5);break}
  case"door":{const g=group(cx,0,z+d+.02,still);
    part(g,BOX,"#6d6285",[0,1.5,-.3],[5.2,3,.8]);part(g,BOX,"#8d83a6",[0,3.05,-.3],[5.3,.2,.9]);part(g,BOX,"#2f2745",[0,1.3,.1],[3.1,2.6,.1]);
    part(g,BOX,"#6a4a30",[0,1.25,.15],[2.7,2.5,.1]);part(g,BOX,"#4a321e",[0,1.25,.21],[.06,2.5,.06]);
    for(const dx of[-1.2,1.2]){const m=M("#ffb840",{emissive:"#ffb840",emissiveIntensity:1});out.runes.push(m);for(let k=0;k<4;k++){part(g,BOX,m,[dx*1.0+(dx>0?.55:-.55),.6+k*.62,.12],[.07,.28,.04],false);part(g,BOX,m,[dx*1.0+(dx>0?.55:-.55),.6+k*.62,.12],[.28,.07,.04],false)}}
    const dm=M("#ffcf70",{emissive:"#ffb840",emissiveIntensity:1.2});out.runes.push(dm);part(g,OCT,dm,[0,1.35,.24],[.5,.7,.06],false);
    out.doorLight=caveLight("#ffb840",2.2,12,cx,2.2,z+d+1.2);break}
  case"pillar":{const g=group(cx,0,z+d+.1,still);part(g,BOX,"#8d83a6",[0,d*.5,0],[.7,d,.7]);part(g,BOX,"#a094b8",[0,d,0],[.9,.16,.9]);part(g,BOX,"#6d6285",[0,.1,0],[.95,.2,.95]);
    const m=M("#ffb840",{emissive:"#ffb840",emissiveIntensity:.9});out.runes.push(m);for(let k=0;k<Math.floor(d*1.2);k++)part(g,BOX,m,[0,.7+k*.7,.36],[.1,.32,.03],false);break}
  case"statue":{const g=group(cx,0,cz,still);part(g,BOX,"#6d6285",[0,.3,0],[1.7,.6,1.1]);part(g,BOX,"#8d83a6",[0,1.3,0],[1.1,1.5,.8]);part(g,BOX,"#8d83a6",[0,2.35,0],[.8,.7,.7]);
    for(const s of[-.45,.45])part(g,BOX,"#8d83a6",[s,1.2,.1],[.25,1.1,.3]);const em=M("#ffcf70",{emissive:"#ffb840",emissiveIntensity:1.4});out.runes.push(em);for(const s of[-.17,.17])part(g,BOX,em,[s,2.4,.37],[.14,.09,.03],false);break}
  case"arch":{const g=group(cx,0,cz,still);part(g,BOX,"#8d83a6",[-1,.9,0],[.6,1.8,.6]);part(g,BOX,"#8d83a6",[1.2,.65,0],[.6,1.3,.6]);part(g,BOX,"#a094b8",[-.2,1.75,0],[1.7,.4,.6]);break}
  case"brazier":{const g=group(cx,0,cz,still);part(g,BOX,"#8d83a6",[0,.3,0],[.6,.6,.6]);part(g,BOX,"#6d6285",[0,.65,0],[.74,.12,.74]);
    const f=part(caveScene,CONE,M("#ffb840",{emissive:"#ff8a2a",emissiveIntensity:1.6}),[cx,.95,cz],[.2,.55,.2],false);out.flames.push(f);break}
  case"stairs":{const g=group(cx,0,cz,still);for(let i=0;i<4;i++)part(g,BOX,i%2?"#7a6f93":"#8d83a6",[0,.03+i*.07,-d/2+.4+i*.6],[w*.98,.07,.55],false);break}
  case"altar":{const g=group(cx,0,cz,still);part(g,BOX,"#6d6285",[0,.35,0],[w*.9,.7,d*.8]);part(g,BOX,"#8d83a6",[0,.74,0],[w*.95,.1,d*.85]);
    const gm=M("#d9a640",{emissive:"#ffb840",emissiveIntensity:.8});out.runes.push(gm);part(g,BOX,gm,[0,1.0,0],[1.2,.45,.7]);part(g,BOX,"#ffe39a",[0,1.25,0],[1.25,.1,.75],false);
    break}
  case"archfire":{const g=group(cx,0,cz,still);part(g,BOX,"#6d6285",[0,1.25,-.1],[w,2.5,d*.8]);part(g,BOX,"#8d83a6",[0,2.55,-.1],[w+.1,.2,d*.85]);part(g,BOX,"#22192e",[0,.9,.32],[w*.62,1.8,.2]);
    for(let i=0;i<4;i++){const f=part(caveScene,CONE,M(i%2?"#ff8a2a":"#ffb840",{emissive:"#ff8a2a",emissiveIntensity:1.5}),[cx-.9+i*.6,.65,cz+.4],[.22,.9,.2],false);out.flames.push(f)}
    out.fireLight=caveLight("#ff9a3a",2.1,9,cx,1.2,cz+1.2);break}
  case"rubble":{const g=group(cx,0,cz,still);part(g,ROCK,"#6d6285",[-.1,.12,.05],[.26,.2,.22]);part(g,ROCK,"#8d83a6",[.18,.1,-.08],[.2,.16,.2]);break}
  }
}
function buildCave3(){
  const ground=new THREE.Group(),still=new THREE.Group(),out={nodes:[],gems:[],lamps:[],flames:[],rune:[]};out.runes=[];
  const land=(x,y)=>landT(ctile(x,y));
  for(let y=0;y<CVH;y++)for(let x=0;x<CVW;x++){
    const t=ctile(x,y),cx=x+.5,cz=y+.5,h=hh(x,y,66);
    if(t===0){   // 허공: 땅 위쪽(북쪽) 벽이 되는 칸만 바위를 세운다
      if(land(x,y+1)){const k=2+(h%5)*.22;part(ground,BOX,"#4a3f68",[cx,k/2-.1,cz],[1.002,k,1.002],false);part(ground,BOX,"#54496e",[cx,k,cz],[1.01,.14,1.01],false)}
      else if(!land(x,y+1)&&(land(x-1,y)||land(x+1,y))&&h%3===0){const k=1.2+(h%4)*.3;part(ground,BOX,"#3a3156",[cx,k/2-.1,cz],[1.002,k,1.002],false)}
      continue}
    if(t===T.DECK){part(ground,BOX,"#a47a50",[cx,-.08,cz],[.98,.16,.96],false);if((x+y)%2===0&&!land(x,y+1))part(ground,CYL,"#5b3e26",[cx,-.7,cz+.3],[.1,1.2,.1],false);
      if(!land(x,y-1)){part(ground,BOX,"#5b3e26",[cx,.3,cz-.46],[1,.08,.06],false);if(x%2)part(ground,BOX,"#8a5a34",[cx,.22,cz-.46],[.1,.46,.1],false)}
      if(!land(x,y+1)){part(ground,BOX,"#5b3e26",[cx,.3,cz+.46],[1,.08,.06],false);if(x%2===0)part(ground,BOX,"#8a5a34",[cx,.22,cz+.46],[.1,.46,.1],false)}continue}
    part(ground,BOX,t===T.PLAZA?CV_STONE[h%4]:"#8a6648",[cx,-.08,cz],[1.002,.16,1.002],false);
    if(!land(x,y+1)||!land(x-1,y)||!land(x+1,y)||!land(x,y-1)){part(ground,BOX,"#4a4065",[cx,-.76,cz],[1.002,1.2,1.002],false);part(ground,BOX,"#2a2140",[cx,-2.4,cz],[1.002,2.2,1.002],false);part(ground,BOX,"#1b1530",[cx,-4,cz],[1.002,1,1.002],false)}
    if(t===T.PLAZA&&h%6===0)part(ground,ROCK,"#9c90b0",[x+.2+(h%7)*.09,.06,y+.2+((h>>>4)%7)*.09],[.09,.04,.08],false);
    if(t===T.PATH){const hz=ctile(x-1,y)===T.PATH||ctile(x+1,y)===T.PATH;
      for(const s of[-.26,.26])hz?part(ground,BOX,"#aab0ba",[cx,.03,cz+s],[1.002,.04,.06],false):part(ground,BOX,"#aab0ba",[cx+s,.03,cz],[.06,.04,1.002],false);
      for(let k=0;k<3;k++)hz?part(ground,BOX,"#5b3e26",[x+.17+k*.33,.01,cz],[.1,.03,.7],false):part(ground,BOX,"#5b3e26",[cx,.01,y+.17+k*.33],[.7,.03,.1],false)}
  }
  bake(ground,caveScene);
  // 허공 바닥과 파란 물웅덩이
  {const deep=new THREE.Mesh(new THREE.PlaneGeometry(120,120),new THREE.MeshBasicMaterial({color:"#0a0716"}));deep.rotation.x=-Math.PI/2;deep.position.set(CVW/2,-4.6,CVH/2);caveScene.add(deep);
    const pool=new THREE.Mesh(new THREE.PlaneGeometry(19,13),new THREE.MeshBasicMaterial({color:"#2a5fe0",transparent:true,opacity:.82}));pool.rotation.x=-Math.PI/2;pool.position.set(22.5,-1.5,25.5);caveScene.add(pool);out.pool=pool;
    const gl=new THREE.PlaneGeometry(.45,.05).rotateX(-Math.PI/2),gm=new THREE.MeshBasicMaterial({color:"#cfeaff",transparent:true,opacity:.7,depthWrite:false});out.glints=[];
    for(let i=0;i<40;i++){const m=new THREE.Mesh(gl,gm.clone());m.position.set(13.5+rnd()*18,-1.45,21.5+rnd()*10);m.userData.ph=rnd()*6.28;caveScene.add(m);out.glints.push(m)}}
  for(const o of CAVE.objs){
    if(o.k==="node")out.nodes.push(nodeMesh(o.n,caveScene));
    else if(o.k==="mn")mineProp(o,still,{});
    else if(o.k==="cv")caveProp(o,still,out);
  }
  bake(still,caveScene);
  // 불빛: 야영지·갱도·다리·유적(문과 불은 위 caveProp 에서)
  out.lights=[caveLight("#ffb860",1.7,10,8,1.8,24),caveLight("#ffb860",1.6,10,9,1.8,8),caveLight("#6a8cff",1.5,12,21.5,1.6,17.5),caveLight("#ffcf70",1.1,10,35,1.2,14)];
  out.hero=caveLight("#ffe0b0",1.0,7,0,2,0);
  // 떠다니는 빛 알갱이
  {const N_=80,pos=new Float32Array(N_*3);out.dust={pos,seed:Array.from({length:N_},()=>[rnd()*24-12,rnd()*5,rnd()*24-12,.2+rnd()*.5,rnd()*6.28])};
    const gg=new THREE.BufferGeometry();gg.setAttribute("position",new THREE.BufferAttribute(pos,3));out.dust.pts=new THREE.Points(gg,new THREE.PointsMaterial({color:"#c9b8ff",size:.07,transparent:true,opacity:.7,depthWrite:false}));out.dust.pts.frustumCulled=false;caveScene.add(out.dust.pts)}
  return out;
}
function drawCave(dt){
  if(!cave3)cave3=buildCave3();
  if(hero.g.parent!==caveScene)caveScene.add(hero.g);
  for(const d of cave3.nodes){const n=d.n,u=(S.nodes[n.id]||0)>=n.max;d.full.visible=!u;d.used.visible=u;
    d.g.position.x=n.tx+.5+(shakeT[n.id]>0?Math.sin(T3*60)*.06:0);if(d.spark){d.spark.visible=!u&&Math.floor(T3*2.5+n.tx)%3===0;d.spark.rotation.y=T3*4}}
  const pu=.5+.5*Math.sin(T3*2);
  for(const m of cave3.gems)m.emissiveIntensity=.5+.25*Math.sin(T3*1.6+m.color.r*9);
  for(const m of cave3.runes)m.emissiveIntensity=.7+.5*pu;

  cave3.flames.forEach((f,i)=>{const k=.8+.35*Math.sin(T3*11+i*2.3)+.15*Math.sin(T3*23+i);f.scale.y=.55*k;f.position.y=.85+.2*k});
  if(cave3.fireLight)cave3.fireLight.intensity=2.1+.5*Math.sin(T3*9);
  if(cave3.doorLight)cave3.doorLight.intensity=2.0+.6*pu;

  if(cave3.falls)for(const b of cave3.falls){const k=Math.sin(T3*5+b.userData.ph);b.scale.y=1.4+.12*k;b.position.y=-.7+.04*k;b.material.opacity=.7+.12*k}
  if(cave3.glints)for(const m of cave3.glints){const k=Math.max(0,Math.sin(T3*2+m.userData.ph));m.material.opacity=.8*k*k}
  cave3.hero.position.set(hero.g.position.x,2,hero.g.position.z+.4);
  if(cave3.dust){const d=cave3.dust,p=d.pos;d.seed.forEach((q,i)=>{p[i*3]=hero.g.position.x+((q[0]+T3*q[3]*.6+12)%24)-12;p[i*3+1]=.3+((q[1]+T3*q[3]*.2)%4);p[i*3+2]=hero.g.position.z+q[2]+Math.sin(T3*.5+q[4])*.6});d.pts.geometry.attributes.position.needsUpdate=true}
  follow(dt,caveSun);
  renderer.render(caveScene,camera);
}
// ---------- 얼음섬: 처음 들어갈 때 한 번 만든다. 모양은 ice3d.js ----------
const iceScene=new THREE.Scene();iceScene.fog=new THREE.Fog("#7fb4c0",34,88);
// 위는 밝은 하늘색, 아래는 깊은 청록으로 번지는 배경(시간대 색을 곱한다)
const iceSky=document.createElement("canvas");iceSky.width=4;iceSky.height=256;
const iceSkyTex=new THREE.CanvasTexture(iceSky);iceSkyTex.colorSpace=THREE.SRGBColorSpace;iceScene.background=iceSkyTex;
let iceSkyKey="";
function paintIceSky(c){
  const key=c.map(v=>v>>2).join();if(key===iceSkyKey)return;iceSkyKey=key;
  const g=iceSky.getContext("2d"),gr=g.createLinearGradient(0,0,0,256),col=(r,gg,b)=>`rgb(${r*c[0]/255|0},${gg*c[1]/255|0},${b*c[2]/255|0})`;
  gr.addColorStop(0,col(168,222,234));gr.addColorStop(.45,col(127,180,192));gr.addColorStop(1,col(72,112,128));
  g.fillStyle=gr;g.fillRect(0,0,4,256);iceSkyTex.needsUpdate=true;
  iceScene.fog.color.setRGB(127/255*c[0]/255,180/255*c[1]/255,192/255*c[2]/255,THREE.SRGBColorSpace);
}
const iceHemi=new THREE.HemisphereLight("#f4ffff","#7fb4bc",1.5),iceSun=new THREE.DirectionalLight("#fff6e4",1.9);
iceSun.castShadow=true;iceSun.shadow.mapSize.set(1536,1536);Object.assign(iceSun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:1,far:60});iceSun.shadow.bias=-.0004;iceSun.shadow.normalBias=.03;
iceScene.add(iceHemi,iceSun,iceSun.target);
let ice3=null;
function drawIce(dt){
  if(!ice3)ice3=makeIce3(iceScene,{M,part,bake,instances,group,nodeMesh,prop,BOX,BALL,SPH,CYL,CONE,ROCK});
  if(hero.g.parent!==iceScene)iceScene.add(hero.g);
  ice3.update(T3);
  light(iceScene,iceHemi,iceSun);
  // 차가운 안개 색으로 바꾼다(시간대의 밝기는 그대로)
  paintIceSky(dayTint());
  iceY+=(ice3.heightAt(P.x/16,P.y/16)-iceY)*Math.min(1,dt*10);hero.g.position.y=iceY;lookY=iceY;
  {const z=zoom;zoom=z*1.45;follow(dt,iceSun);zoom=z}lookY=0;   // 빙산 전체가 보이도록 다른 섬보다 조금 멀리서 본다
  renderer.render(iceScene,camera);
}
const handles=s=>(s==="ice"&&ICE.built)||s==="out"||(s==="plaza"&&PLZ.built)||(s==="mine"&&MINE.built)||(s==="cave"&&CAVE.built)||!!(CUR&&CUR.id===s);
// 전투 중(연습·레이드 참가)에는 시점이 북쪽(2D 와 같은 방향)으로 고정된다: 분사 띠의 방향과 구르기 키가 화면과 맞아야 한다
const fighting=()=>scene==="plaza"&&BT.on;
const outdoor=s=>s==="out"||s==="plaza"||s==="mine"||s==="cave"||s==="ice";
const rotates=s=>outdoor(s)&&handles(s)&&!(s==="plaza"&&BT.on);

// ---------- 시점 ----------
// 섬에서는 카메라가 걷는 방향 뒤를 따라 돈다. 방향키는 화면 기준이고, 키 조합이 바뀌는 순간에만 새 방향을 정하므로 누르고 있으면 곧게 간다.
// V(또는 오른쪽 아래 버튼)로 시점을 고정하면 지금 각도에서 멈추고, 방향키는 그 화면 기준으로만 움직인다.
const view={yaw:0,goal:0,lock:false,sig:null,held:null,face:null,faceDir:-1,fresh:false};
try{view.lock=localStorage.getItem("chemisle_camlock")==="1"}catch(e){}
const turn=(x,y,a)=>[x*Math.cos(a)+y*Math.sin(a),-x*Math.sin(a)+y*Math.cos(a)];
function steer(ax,ay){
  const sx=Math.sign(ax),sy=Math.sign(ay);let w;
  if(view.lock)w=turn(ax,ay,view.yaw);
  else{
    const s=view.sig,same=s&&s[0]===sx&&s[1]===sy,released=s&&!same&&(!sx||sx===s[0])&&(!sy||sy===s[1]);   // 두 키 중 하나만 떼면 가던 방향 유지
    if(!same&&!released){view.held=turn(ax,ay,view.goal);
      if(!view.fresh){const g1=Math.atan2(-view.held[0],-view.held[1]),d=Math.atan2(Math.sin(g1-view.goal),Math.cos(g1-view.goal)),M_=Math.PI*.11;view.goal+=Math.max(-M_,Math.min(M_,d))}}   // 키를 바꿀 때 카메라가 한 번에 도는 각도는 약 20도까지
    view.sig=[sx,sy];view.fresh=false;w=view.held;
  }
  view.face=Math.atan2(w[0],w[1]);view.faceDir=Math.abs(w[0])>=Math.abs(w[1])?(w[0]>0?2:1):(w[1]>0?0:3);   // movePlayer 의 P.dir 판정과 같은 식
  return w;
}
function release(){view.sig=null;view.fresh=false}
// 탱크식 조작(따라가기 모드): 위·아래는 카메라 기준 앞·뒤로 걷고, 왼쪽·오른쪽은 제자리에서 카메라와 캐릭터가 돈다(초당 약 110도).
// 시점을 고정했거나 전투 중에는 쓰지 않고 예전처럼 방향키가 화면 기준으로 움직인다.
const tank=s=>rotates(s)&&!view.lock&&!fighting();
const fwdDir=()=>{const w=[-Math.sin(view.goal),-Math.cos(view.goal)];return Math.abs(w[0])>=Math.abs(w[1])?(w[0]>0?2:1):(w[1]>0?0:3)};
function tankTurn(sx,dt){view.goal-=sx*1.9*Math.min(dt,.05);view.sig=null;view.fresh=false;const w=[-Math.sin(view.goal),-Math.cos(view.goal)];view.face=Math.atan2(w[0],w[1]);view.faceDir=fwdDir();return view.faceDir}
function tankMove(ay){const w=[ay*Math.sin(view.goal),ay*Math.cos(view.goal)];view.sig=null;view.fresh=false;view.face=Math.atan2(w[0],w[1]);view.faceDir=Math.abs(w[0])>=Math.abs(w[1])?(w[0]>0?2:1):(w[1]>0?0:3);return w}
const campill=document.createElement("button");campill.id="campill";campill.type="button";campill.className="pill";
campill.style.cssText="right:10px;bottom:10px;font-family:inherit;cursor:pointer;color:inherit";
document.getElementById("game").appendChild(campill);
const camLabel=()=>{campill.textContent=view.lock?"🔒 시점 고정 (V)":"🎥 시점 따라가기 (V)"};camLabel();
function toggleLock(){
  if(fighting()){toast("⚔ 전투 중에는 시점이 고정돼요.",1800);return}
  view.lock=!view.lock;view.goal=view.yaw;view.sig=null;view.fresh=true;camLabel();
  try{localStorage.setItem("chemisle_camlock",view.lock?"1":"0")}catch(e){}
  toast(view.lock?"🔒 시점을 고정했어요. 방향키는 지금 화면 기준으로 움직여요.":"🎥 시점이 걷는 방향을 따라가요.",2600);
}
campill.onclick=()=>{toggleLock();campill.blur()};

// ---------- 카메라·그리기 ----------
let zoom=1,last=performance.now(),T3=0,lastScene="",war=0;   // war: 전투 시점으로 옮겨 간 정도(0~1)
addEventListener("wheel",e=>{if(handles(scene)&&!curWin)zoom=Math.min(1.5,Math.max(.65,zoom+Math.sign(e.deltaY)*.08))},{passive:true});
const look=new THREE.Vector3(),v=new THREE.Vector3();let snap=true;
// 시간대 색: 2D 의 dayTint 를 빛의 색과 세기에 반영
function light(sc,h,s){const c=dayTint(),k=[c[0]/255,c[1]/255,c[2]/255];h.color.setRGB(k[0],k[1],k[2]);s.color.setRGB(k[0],k[1]*.95,k[2]*.84);
  const dim=(k[0]+k[1]+k[2])/3;h.intensity=.55+dim*.95;s.intensity=Math.max(.35,(dim-.35)*3.2);if(sc.background.isColor){sc.background.setRGB(.38*k[0],.72*k[1],k[2]);sc.fog.color.copy(sc.background)}}
let lookY=0,iceY=0;   // 얼음섬의 계단식 지형: 캐릭터와 카메라가 계단 높이를 따라 부드럽게 오르내린다
function follow(dt,s){
  const fight=fighting(),goal=fight?0:view.goal,turnBy=Math.atan2(Math.sin(goal-view.yaw),Math.cos(goal-view.yaw));{const ease=turnBy*Math.min(1,dt*(fight?6:6)),cap=fight?9:2.2*dt;view.yaw+=fight?ease:Math.max(-cap,Math.min(cap,ease))}   // 따라가기: 천천히, 초당 약 80도까지만 돈다
  war=snap?+fight:war+((+fight)-war)*Math.min(1,dt*4);
  // 전투 시점: 더 위에서 내려다보고, 골렘 쪽으로 화면을 조금 당겨 날아오는 공격이 보이게 한다
  const gx=clamp((BT_GOLEM[0]-P.x)/16*.25,-2.5,2.5)*war,gz=clamp((BT_GOLEM[1]-P.y)/16*.45,-3.4,2.2)*war,back=12.4-.2*war,up=9.6+3.8*war;
  const sn=Math.sin(view.yaw),cs=Math.cos(view.yaw),target=v.set(P.x/16-sn*.6+gx,.7+lookY,P.y/16-cs*.6+gz);if(snap||look.distanceTo(target)>8){look.copy(target);snap=false}else look.lerp(target,Math.min(1,dt*7));
  // 섬 진입 연출: 들어온 직후에는 멀리서 높이 내려다보며 한 바퀴 돌듯 천천히 다가온다(PLZ.introAt 은 index.html 의 enterPlaza 가 적는다)
  const ia=scene==="plaza"&&PLZ.introAt&&!fight?(performance.now()-PLZ.introAt)/1000:9,ie=ia<3.6&&!REDUCE?Math.pow(1-ia/3.6,2.2):0,y2=view.yaw+ie*1.1,sn2=Math.sin(y2),cs2=Math.cos(y2),kk=1+ie*.85;
  camera.position.set(look.x+sn2*back*zoom*kk,look.y+up*zoom*(1+ie*1.1),look.z+cs2*back*zoom*kk);camera.lookAt(look);
  if(fight&&BT.shake>0&&!REDUCE){const k=Math.min(1.3,BT.shake/.18)*.12;camera.position.x+=(Math.random()-.5)*k*2;camera.position.y+=(Math.random()-.5)*k*2}   // 피격·큰 공격에 짧게 흔들린다
  camera.updateMatrixWorld();
  s.position.set(look.x+9,18,look.z+7);s.target.position.copy(look);
}
function draw(){
  const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;T3+=dt;
  const open=outdoor(scene);
  if(scene!==lastScene){lastScene=scene;if(!view.lock)view.yaw=view.goal=0;view.sig=null;view.fresh=true;view.faceDir=-1;snap=true}   // 장소가 바뀌면 기본 방향에서 시작
  hero.shirt.color.set(SHIRTS[S.shirt%SHIRTS.length]);
  const fight=fighting();if(fight){view.sig=null;view.fresh=true;view.faceDir=-1;if(!view.lock)view.goal=0}
  campill.style.display=open&&!fight?"":"none";
  const roll=fight&&BT.roll>0?1-BT.roll/BT_CFG.rollT:-1;
  animate(hero,P.x,P.y,P.dir,P.moving&&!busy(),dt,T3,roll>=0?Math.atan2(BT.rdx,BT.rdy):open&&view.faceDir===P.dir?view.face:null);
  pose(hero,fight&&BT.down>0,roll,fight&&BT.raidMode?BT.attackT:0);
  hero.g.visible=!(fight&&BT.hp>0&&BT.invul>0&&BT.roll<=0&&Math.floor(time*14)%2);   // 피격 직후 깜빡임
  if(scene==="plaza"){drawPlaza(dt);return}
  if(scene==="mine"){drawMine(dt);return}
  if(scene==="cave"){drawCave(dt);return}
  if(scene==="ice"){drawIce(dt);return}
  if(scene!=="out"){view.sig=null;view.fresh=true;view.faceDir=-1;drawRoom(dt);return}   // 실내는 정면 고정
  if(hero.g.parent!==scene3)scene3.add(hero.g);
  animate(dalton,D.x,D.y,D.dir,D.moving,dt,T3+1);
  for(const d of dynNodes){const u=(S.nodes[d.n.id]||0)>=d.n.max;d.full.visible=!u;d.used.visible=u;if(d.n.kind==="note"&&!u)d.full.position.y=Math.sin(T3*3+d.n.tx)*.06}
  bridge.visible=!!S.unlock.bridge;bridgeBroken.visible=!S.unlock.bridge;syncDeco();syncMarks();
  flags.forEach((f,i)=>f.rotation.y=Math.sin(T3*3+i)*.35);
  clouds.forEach((c,i)=>{c.position.x+=dt*(.2+i*.015);if(c.position.x>MW+20)c.position.x=-20});
  for(const f of flies){const t=T3*.5+f.ph;f.g.position.set(f.x+Math.sin(t*1.3)*1.8,.55+Math.sin(T3*2.2+f.ph)*.18,f.z+Math.cos(t)*1.6);f.g.rotation.y=-Math.atan2(Math.cos(t*1.3),-Math.sin(t))+Math.PI/2;const w=Math.sin(T3*16+f.ph)*.9;f.a.rotation.z=w;f.b.rotation.z=-w}
  foam3.opacity=.34+Math.sin(T3*1.3)*.1;paintSky3(dayTint());
  {const n=nightAmt();winMat.emissive.set(n>.05?"#ffc860":"#245468");winMat.emissiveIntensity=n>.05?.35+n*1.1:1;lampMat.emissive.set("#ffb040");lampMat.emissiveIntensity=.25+n*1.6;for(const p of markPools){p.material.opacity=n*.42*(.92+Math.sin(T3*3+p.parent.position.x)*.08);p.visible=n>.02}}
  if(!puffs.length)buildPuffs();
  for(const p of puffs){const u=(T3*.2+p.ph)%1;p.m.position.set(p.s.x+u*.7+Math.sin(u*6+p.ph*9)*.08,p.s.y+u*2.4,p.s.z-u*.2);p.m.scale.setScalar(.14+u*.45);p.m.material.opacity=Math.sin(u*Math.PI)*.36}
  {const px=P.x/16,pz=P.y/16,w=(v,c)=>((v-c+13)%26+26)%26-13+c;for(let i=0;i<PET;i++){const s=petSeed[i];petPos[i*3]=w(s[0]+Math.sin(T3*.5+s[4])*.9+T3*.3,px);petPos[i*3+1]=10-((s[1]+T3*s[3])%10);petPos[i*3+2]=w(s[2]+Math.cos(T3*.4+s[4])*.7,pz)}petGeo.attributes.position.needsUpdate=true}
  for(const g of gulls){const t=T3*.12+g.ph,cx=MW/2,cz=MH/2,rx=MW*.62*g.r,rz=MH*.7*g.r;g.g.position.set(cx+Math.cos(t)*rx,5.5+Math.sin(T3*.7+g.ph)*.8,cz+Math.sin(t)*rz);g.g.rotation.y=-t-Math.PI/2;const f=Math.sin(T3*5+g.ph*3)*.5;g.a.rotation.z=f;g.b.rotation.z=-f}
  for(const g of glints3)g.m.scale.setScalar(Math.max(0,Math.sin(T3*g.sp+g.ph))**4*.09);
  light(scene3,hemi,sun);follow(dt,sun);
  renderer.render(scene3,camera);
}
// 2D 좌표(px)와 높이(칸) → 960×600 화면 좌표. 이름표·행동 안내를 3D 위치에 맞춰 그릴 때 쓴다.
const pv=new THREE.Vector3();
function project(wx,wy,h=0){pv.set(wx/16,h,wy/16).applyMatrix4(camera.matrixWorldInverse);if(pv.z>-.2)return[-999,-999];   // 카메라 뒤는 화면 밖
  pv.applyMatrix4(camera.projectionMatrix);return[(pv.x+1)*480,(1-pv.y)*300]}
function show(on){const d=on?"block":"none";if(!on)campill.style.display="none";if(el.style.display!==d){el.style.display=d;if(on)snap=true}
  if(on){const s=cv.style;el.style.width=s.width||"960px";el.style.height=s.height||"600px";el.style.transform=s.transform||""}}
window.VIEW3D={draw,project,show,handles,rotates,steer,release,tank,tankTurn,tankMove,fwdDir,toggleLock,view,renderer,camera};
toast("🏝️ 3D 보기예요. 휠로 확대·축소, V 시점 고정. (2D 로 보려면 주소 뒤에 ?3d=0)",4500);
