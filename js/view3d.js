// 본섬(scene "out")의 3D 보기. 게임 규칙·충돌·저장은 index.html 의 2D 좌표(타일 16px)를 그대로 쓰고, 여기서는 그리기만 한다.
// 켜는 법: 주소 뒤에 ?3d=1. 불러오지 못하면 기존 2D 화면이 그대로 쓰인다.
// 좌표: 2D (px, py) → 3D (x = px/16, z = py/16). 걷는 땅의 높이는 0(2D 지도와 충돌이 같도록 평평하게 둔다).
import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";

const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setSize(960,600,false);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const el=renderer.domElement;el.id="cv3d";el.style.cssText="position:absolute;left:0;top:0;width:960px;height:600px;display:none";
cv.parentNode.insertBefore(el,cv);
const scene3=new THREE.Scene();scene3.background=new THREE.Color("#a9dcff");scene3.fog=new THREE.Fog("#bfe6ff",30,58);
const camera=new THREE.PerspectiveCamera(36,1.6,.1,160);
const hemi=new THREE.HemisphereLight("#ffffff","#8fbf6a",1.5),sun=new THREE.DirectionalLight("#fff2d6",2.1);
sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:1,far:60});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;
scene3.add(hemi,sun,sun.target);

const mats=new Map(),M=(c,o={})=>{const k=c+JSON.stringify(o);if(!mats.has(k))mats.set(k,new THREE.MeshLambertMaterial(Object.assign({color:c},o)));return mats.get(k)};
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
function instances(proto,list){if(!list.length)return;const d=new THREE.Object3D();
  for(const{geo,mat,cast}of merged(proto)){const im=new THREE.InstancedMesh(geo,mat,list.length);im.castShadow=cast;im.receiveShadow=true;im.frustumCulled=false;
    list.forEach(([x,z,s=1,r=0],i)=>{d.position.set(x,0,z);d.scale.setScalar(s);d.rotation.set(0,r,0);d.updateMatrix();im.setMatrixAt(i,d.matrix)});scene3.add(im)}}
let seed=99;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

// ---------- 지형 ----------
const COL={[T.SAND]:["#efd39c","#ead096"],[T.GRASS]:["#8fd353","#87cb4d"],[T.PATH]:["#d9b57e","#d3ae77"],[T.SNOW]:["#f2f8ff","#e8f1fc"],[T.PLAZA]:["#d8cbb2","#cfc1a6"],[T.DECK]:["#c8915a","#bd8750"]};
const land=new THREE.Group(),water=new THREE.Group(),bridge=group(),bridgeBroken=group();
for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){
  const t=OUT.tiles[ti(x,y)],cx=x+.5,cz=y+.5;
  if(t===T.WATER)continue;
  if(t===T.RIVER||t===T.POND){part(land,BOX,"#b8905e",[cx,-.65,cz],[1,.5,1],false);part(water,BOX,M(t===T.POND?"#bfeaf8":"#4fc0ea",{transparent:true,opacity:.88}),[cx,-.2,cz],[1,.12,1],false);continue}
  if(t===T.BRIDGE){part(land,BOX,"#b8905e",[cx,-.65,cz],[1,.5,1],false);part(water,BOX,M("#4fc0ea",{transparent:true,opacity:.88}),[cx,-.2,cz],[1,.12,1],false);
    const ok=new THREE.Group();part(bridge,BOX,"#b57b45",[cx,-.06,cz],[.96,.12,1]);part(bridge,BOX,"#8a5a34",[cx,.1,y%2?cz+.46:cz-.46],[1,.2,.08]);
    part(bridgeBroken,BOX,"#8a6a4a",[cx+(rnd()-.5)*.4,-.14,cz+(rnd()-.5)*.3],[.35,.08,.5]);continue}
  const c=COL[t]||COL[T.GRASS];
  part(land,BOX,c[(x+y)&1],[cx,-.08,cz],[1.002,.16,1.002],false);
  part(land,BOX,(x+y)&1?"#d9a66b":"#c8915a",[cx,-.6,cz],[1,.9,1],false);
  // 바다를 향한 절벽 가장자리의 늘어진 잔디
  if(t===T.GRASS)for(const[dx,dz]of[[0,1],[1,0],[-1,0]])if(!inb(x+dx,y+dz)||OUT.tiles[ti(x+dx,y+dz)]===T.WATER)for(let i=-1;i<=1;i++)part(land,BALL,"#6fbb3f",[cx+dx*.47+(dz?i*.33:0),-.14,cz+dz*.47+(dx?i*.33:0)],[.19,.14,.19],false);
}
bake(land);bake(water);
const sea=part(scene3,new THREE.PlaneGeometry(260,260),"#4fc3e8",[MW/2,-.62,MH/2],null,false);sea.rotation.x=-Math.PI/2;

// ---------- 나무·풀·바위 ----------
function treeProto(leaf){const g=new THREE.Group();
  part(g,CYL,"#8a5a38",[0,.7,0],[.2,1.4,.2]);
  part(g,BALL,leaf[1],[0,2,0],[.88,.7,.88]);
  for(let i=0;i<8;i++){const a=i/8*6.283;part(g,BALL,leaf[i%3],[Math.cos(a)*.66,1.74+(i%2)*.14,Math.sin(a)*.66],[.42,.4,.42])}
  for(let i=0;i<4;i++){const a=i/4*6.283+.6;part(g,BALL,leaf[(i+1)%3],[Math.cos(a)*.4,2.42,Math.sin(a)*.4],[.4,.38,.4])}
  part(g,BALL,leaf[2],[0,2.72,0],[.42,.4,.42]);return g}
const lists={tree:[],apple:[],pine:[],rock:[],bush:[],tuft:[],fl:[[],[],[],[]]};
const statics=new THREE.Group(),dynNodes=[],flags=[];
for(const o of OUT.objs){const x=o.tx+.5,z=o.ty+.6,r=rnd()*6.28,s=.86+rnd()*.24;
  if(o.k==="tree"){(o.v===2?lists.pine:o.v===1?lists.apple:lists.tree).push([x,z,s,r])}
  else if(o.k==="rock")lists.rock.push([x,z,s,r]);
  else if(o.k==="bush")lists.bush.push([x,z,s,r]);
  else if(o.k==="tuft")lists.tuft.push([x,z,s,r]);
  else if(o.k==="pflower")lists.fl[o.c%4].push([x,z,s,r]);
  else if(o.k==="bld")house(o.b);
  else if(o.k==="node")dynNodes.push(nodeMesh(o.n));
  else if(o.k==="flag"){part(statics,CYL,"#8a6a3a",[x,.8,z],[.05,1.6,.05]);flags.push(part(scene3,BOX,["#f5a0ae","#facc56","#5e94cd","#5d9d5b","#9c82c9"][(o.c/2|0)%5],[x+.3,1.4,z],[.55,.36,.05]))}
  else prop(o);
}
instances(treeProto(["#4fae35","#5fc03d","#74cc47"]),lists.tree);
{const g=treeProto(["#46a02f","#5ab83a","#6cc644"]);for(let i=0;i<5;i++){const a=i*1.3+.7;part(g,SPH,"#ee6a4a",[Math.cos(a)*1,1.75+(i%3)*.25,Math.sin(a)*1],[.12,.12,.12])}instances(g,lists.apple)}
{const g=new THREE.Group();part(g,CYL,"#7a5238",[0,.35,0],[.16,.7,.16]);[[.86,1,1.05,"#2f7d4a"],[.68,.95,1.65,"#38905a"],[.46,.85,2.2,"#43a263"]].forEach(([w,h,y,c])=>{part(g,CONE,c,[0,y,0],[w,h,w]);part(g,CONE,"#f4faff",[0,y+h*.3,0],[w*.45,h*.42,w*.45])});instances(g,lists.pine)}
{const g=new THREE.Group();part(g,ROCK,"#8f9a9c",[0,.25,0],[.42,.32,.42]);part(g,ROCK,"#a8b2b6",[.25,.14,.2],[.22,.18,.22]);instances(g,lists.rock)}
{const g=new THREE.Group();for(const[x,y,z,s]of[[0,.25,0,.34],[.25,.18,.1,.24],[-.24,.17,-.05,.25]])part(g,BALL,"#4fb040",[x,y,z],[s,s*.85,s]);part(g,SPH,"#ff6b8a",[.1,.5,.2],[.07,.07,.07]);instances(g,lists.bush)}
const blade=new THREE.ConeGeometry(.06,.4,4);blade.translate(0,.2,0);
{const g=new THREE.Group();for(let i=0;i<7;i++){const a=i/7*6.283,m=part(g,blade,"#5cb93a",[Math.cos(a)*.13,0,Math.sin(a)*.13],null,false);m.rotation.set(Math.sin(a)*.55,0,-Math.cos(a)*.55)}instances(g,lists.tuft);
  // 빈 풀밭에도 덤불을 조금 더 뿌린다(보기만, 충돌 없음)
  const extra=[];for(let y=2;y<MH-2;y++)for(let x=2;x<MW-2;x++)if(OUT.tiles[ti(x,y)]===T.GRASS&&!OUT.occ[ti(x,y)]&&rnd()<.09)extra.push([x+rnd(),y+rnd(),.55+rnd()*.35,rnd()*6]);instances(g,extra)}
["#ff7aa8","#ffffff","#ffd84a","#b58cff"].forEach((c,i)=>{const g=new THREE.Group();part(g,CYL,"#4aa04a",[0,.11,0],[.025,.22,.025],false);part(g,SPH,c,[0,.25,0],[.1,.08,.1],false);part(g,SPH,"#ffd84a",[0,.31,0],[.035,.035,.035],false);instances(g,lists.fl[i])});

function house(b){const g=group(b.tx,0,b.ty,statics),roof={home:"#e8794a",kitchen:"#f0a830",workshop:"#6a8ad8",shop:"#d86a9a"}[b.id]||"#e8794a",wall={workshop:"#e8e4da",shop:"#fff4e4"}[b.id]||"#fff0d2";
  part(g,BOX,wall,[2.5,1,1.5],[4.9,2,3]);part(g,BOX,"#c8a878",[2.5,.1,1.5],[5,.2,3.08]);
  const rf=part(g,PYR,roof,[2.5,2.85,1.5],null);rf.scale.set(3.75,1.75,2.5);rf.geometry=PYR.clone().rotateY(Math.PI/4);
  part(g,BOX,"#9b6b43",[2.5,.6,3.03],[.9,1.2,.1]);part(g,SPH,"#ffd84a",[2.78,.6,3.1],[.06,.06,.06]);
  for(const x of[.95,4.05]){part(g,BOX,"#ffffff",[x,1.15,3.02],[.95,.75,.06]);part(g,BOX,M("#9fdcf3",{emissive:"#245468"}),[x,1.15,3.05],[.8,.6,.04])}
  part(g,CYL,"#a85a40",[3.9,3,.9],[.22,.9,.22]);
  for(const x of[.5,1.4,3.6,4.5]){part(g,BOX,"#b07a4a",[x,.16,3.55],[.6,.3,.4]);part(g,BALL,"#4fb040",[x,.45,3.55],[.28,.22,.22])}
  part(g,BOX,"#d9b57e",[2.5,.02,3.55],[1,.05,.9],false)}
function prop(o){const g=group(o.tx,0,o.ty,statics),w=o.tw,k=o.k;
  if(k==="sign"){part(g,BOX,"#8a5a34",[.5,.4,.6],[.12,.8,.12]);part(g,BOX,"#d4a066",[.5,.85,.62],[.85,.42,.08])}
  else if(k==="board"){part(g,BOX,"#8a5a34",[.15,.5,.5],[.12,1,.12]);part(g,BOX,"#8a5a34",[2.85,.5,.5],[.12,1,.12]);part(g,BOX,"#ffffff",[1.5,1.15,.5],[3,1.1,.12]);["#4a9ee0","#e86a6a","#6bc16b"].forEach((c,i)=>part(g,BOX,c,[1.1+i*.3,1.45-i*.28,.58],[1.2,.07,.03]))}
  else if(k==="labtable"){part(g,BOX,"#b07a4a",[1,.4,.5],[1.9,.12,.8]);for(const x of[.2,1.8])part(g,BOX,"#7a4a24",[x,.18,.5],[.12,.36,.6]);part(g,SPH,"#6fd0ea",[.55,.62,.5],[.17,.17,.17]);part(g,CYL,"#cfe8ff",[1.3,.68,.5],[.1,.45,.1])}
  else if(k==="stage"){part(g,BOX,"#c88a58",[3,.18,1],[6,.36,2]);part(g,BOX,"#e86a8a",[3,2.1,.15],[5.6,.5,.15]);for(const x of[.3,5.7])part(g,CYL,"#8a5a34",[x,1.2,.15],[.1,2.4,.1])}
  else if(k==="notice"){part(g,BOX,"#8a5a34",[1,.7,.5],[2,1,.15]);part(g,BOX,"#fff4d2",[1,.72,.6],[1.75,.78,.05]);for(const x of[.15,1.85])part(g,BOX,"#6a4424",[x,.12,.5],[.12,.3,.12])}
  else if(k==="booth"){part(g,BOX,"#d9b078",[1,.35,.5],[1.9,.7,.8]);for(let i=0;i<4;i++)part(g,BOX,i%2?"#ffffff":"#e8a838",[.25+i*.5,1.5,.5],[.5,.18,1]);for(const x of[.1,1.9])part(g,CYL,"#8a5a34",[x,.75,.9],[.06,1.5,.06]);["#6fd0ea","#e86a8a","#ffd84a"].forEach((c,i)=>part(g,SPH,c,[.45+i*.55,.86,.6],[.14,.16,.14]))}
  else if(k==="strider"){const p=part(g,SPH,"#2a2a34",[1,-.1,.5],[.16,.05,.07]);for(const[x,z]of[[.7,.2],[1.3,.2],[.7,.8],[1.3,.8]])part(g,BOX,"#2a2a34",[x,-.12,z],[.28,.02,.03]);const ring=part(g,new THREE.TorusGeometry(.5,.025,6,24),"#ffffff",[1,-.12,.5],null,false);ring.rotation.x=Math.PI/2}
  else part(g,BOX,"#c8a878",[w/2,.3,.5],[w*.9,.6,.8]);
}
function nodeMesh(n){const g=group(n.tx+.5,0,n.ty+.5),full=group(0,0,0,g),used=group(0,0,0,g);
  if(n.kind==="cane"){for(const[x,z,h]of[[-.2,0,1.1],[.05,.12,1.35],[.24,-.1,1]]){part(full,CYL,"#8fe068",[x,h/2,z],[.07,h,.07]);part(full,BALL,"#6cc644",[x,h+.05,z],[.14,.18,.14])}part(used,CYL,"#9bd06a",[0,.08,0],[.2,.16,.2])}
  else if(n.kind==="salt"){for(const[x,y,z,s]of[[0,.3,0,.34],[.25,.18,.15,.2],[-.22,.2,-.1,.22]])part(full,ROCK,M("#f4f8ff",{emissive:"#667"}),[x,y,z],[s,s,s]);part(used,ROCK,"#cfd6dc",[0,.08,0],[.28,.12,.28])}
  else if(n.kind==="dig"){part(full,SPH,"#d9b46a",[0,.02,0],[.34,.14,.34]);part(full,BOX,"#a8884a",[.05,.17,0],[.16,.04,.05]);part(used,SPH,"#b8915a",[0,.01,0],[.34,.04,.34])}
  else if(n.kind==="flower"){for(const[x,z]of[[0,0],[.22,.15],[-.2,.1]]){part(full,CYL,"#4aa04a",[x,.2,z],[.03,.4,.03]);part(full,SPH,n.col||"#ff7aa8",[x,.45,z],[.15,.11,.15]);part(full,SPH,"#fff08a",[x,.55,z],[.05,.05,.05])}part(used,SPH,"#6bc16b",[0,.05,0],[.2,.07,.2])}
  else{const p=part(full,BOX,M("#fff4d2",{emissive:"#776"}),[0,.35,0],[.34,.42,.05]);p.rotation.y=.4;part(full,new THREE.OctahedronGeometry(.1),M("#fff08a",{emissive:"#aa8800"}),[.3,.75,0],null,false)}
  return{n,g,full,used}}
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
const YAW=[0,-Math.PI/2,Math.PI/2,Math.PI];   // 2D 방향 0아래 1왼 2오른 3위
function animate(c,wx,wy,dir,moving,dt,t){
  c.g.position.set(wx/16,0,wy/16);let d=YAW[dir]-c.g.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));c.g.rotation.y+=d*Math.min(1,dt*14);
  if(moving)c.phase+=dt*11;const s=moving?Math.sin(c.phase):0;
  c.legs[0].rotation.x=s*.8;c.legs[1].rotation.x=-s*.8;c.arms[0].rotation.x=-s*.7;c.arms[1].rotation.x=s*.7;c.body.position.y=moving?Math.abs(s)*.06:Math.sin(t*2)*.012}

// ---------- 섬에 내려놓은 장식 ----------
const decoGroup=group();let decoKey="";
function syncDeco(){const k=S.placed.map(p=>p.id+p.tx+"_"+p.ty).join("|");if(k===decoKey)return;decoKey=k;decoGroup.clear();
  for(const p of S.placed){const g=group(p.tx+.5,0,p.ty+.5,decoGroup);
    if(p.id==="pot"){part(g,new THREE.CylinderGeometry(.28,.2,.35,12),"#c0603a",[0,.18,0]);part(g,BALL,"#4fb040",[0,.52,0],[.24,.22,.24]);part(g,SPH,"#ff7aa8",[.08,.74,.1],[.09,.09,.09])}
    else if(p.id==="bench"){part(g,BOX,"#c08850",[0,.32,.05],[.9,.1,.45]);part(g,BOX,"#d9a56a",[0,.66,-.18],[.9,.35,.08]);for(const x of[-.35,.35])part(g,BOX,"#6a4424",[x,.14,.05],[.08,.28,.38])}
    else{part(g,BOX,"#c08850",[0,.1,0],[.5,.2,.5]);part(g,BOX,M("#ffd89a",{emissive:"#a86a20"}),[0,.55,0],[.42,.65,.42])}}}

// ---------- 구름 ----------
const clouds=[];for(let i=0;i<12;i++){const g=group(rnd()*MW,7+rnd()*4,-14+rnd()*10);for(let j=0;j<4;j++)part(g,BALL,M("#ffffff",{emissive:"#99a"}),[j*1.1-1.6,rnd()*.4,rnd()*.5],[1.1,.7+rnd()*.3,.8],false);clouds.push(g)}

// ---------- 카메라·그리기 ----------
let zoom=1,last=performance.now(),T3=0;
addEventListener("wheel",e=>{if(scene==="out"&&!curWin)zoom=Math.min(1.5,Math.max(.65,zoom+Math.sign(e.deltaY)*.08))},{passive:true});
const look=new THREE.Vector3(),v=new THREE.Vector3();let snap=true;
function draw(){
  const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;T3+=dt;
  hero.shirt.color.set(SHIRTS[S.shirt%SHIRTS.length]);
  animate(hero,P.x,P.y,P.dir,P.moving&&!busy(),dt,T3);animate(dalton,D.x,D.y,D.dir,D.moving,dt,T3+1);
  for(const d of dynNodes){const u=(S.nodes[d.n.id]||0)>=d.n.max;d.full.visible=!u;d.used.visible=u;if(d.n.kind==="note"&&!u)d.full.position.y=Math.sin(T3*3+d.n.tx)*.06}
  bridge.visible=!!S.unlock.bridge;bridgeBroken.visible=!S.unlock.bridge;syncDeco();
  flags.forEach((f,i)=>f.rotation.y=Math.sin(T3*3+i)*.35);
  clouds.forEach((c,i)=>{c.position.x+=dt*(.2+i*.015);if(c.position.x>MW+20)c.position.x=-20});
  // 시간대 색: 2D 의 dayTint 를 빛의 색과 세기에 반영
  const c=dayTint(),k=[c[0]/255,c[1]/255,c[2]/255];hemi.color.setRGB(k[0],k[1],k[2]);sun.color.setRGB(k[0],k[1]*.95,k[2]*.84);
  const dim=(k[0]+k[1]+k[2])/3;hemi.intensity=.55+dim*.95;sun.intensity=Math.max(.35,(dim-.35)*3.2);scene3.background.setRGB(.38*k[0],.72*k[1],k[2]);scene3.fog.color.copy(scene3.background);
  const target=v.set(P.x/16,.7,P.y/16-.6);if(snap||look.distanceTo(target)>8){look.copy(target);snap=false}else look.lerp(target,Math.min(1,dt*7));
  camera.position.set(look.x,look.y+9.6*zoom,look.z+12.4*zoom);camera.lookAt(look);
  sun.position.set(look.x+9,18,look.z+7);sun.target.position.copy(look);
  renderer.render(scene3,camera);
}
// 2D 좌표(px)와 높이(칸) → 960×600 화면 좌표. 이름표·행동 안내를 3D 위치에 맞춰 그릴 때 쓴다.
const pv=new THREE.Vector3();
function project(wx,wy,h=0){pv.set(wx/16,h,wy/16).project(camera);return[(pv.x+1)*480,(1-pv.y)*300]}
function show(on){const d=on?"block":"none";if(el.style.display!==d){el.style.display=d;if(on)snap=true}
  if(on){const s=cv.style;el.style.width=s.width||"960px";el.style.height=s.height||"600px";el.style.transform=s.transform||""}}
window.VIEW3D={draw,project,show,renderer,camera};
toast("🏝️ 3D 보기(시험 단계): 본섬만 3D예요. 실내와 광장은 아직 2D예요. 휠로 확대·축소.",4500);
