// 얼음섬의 3D 모양. 충돌은 2D 의 ICE.solid 그대로이고 여기서는 모양만 세운다.
// k 는 view3d.js 의 공용 도구(재료·도형·굽기 함수)다.
import * as THREE from "three";

export function makeIce3(scene,k){
  const{M,part,bake,instances,group,nodeMesh,prop,BOX,BALL,SPH,CYL,CONE,ROCK}=k;
  const ground=new THREE.Group(),still=new THREE.Group(),nodes=[],gate=new THREE.Group();
  const HEX=new THREE.CylinderGeometry(1,1,1,6),GEM=new THREE.OctahedronGeometry(1);
  const snow=["#eefbfb","#e8f7f8"],path=["#d5edf1","#cfe9ee"];
  const at=(x,y)=>itile(x,y);
  // 빙산 윤곽: 땅 타일의 바깥 경계를 따라간 뒤 모서리를 둥글린다. 걷는 판정은 타일 그대로라 윤곽을 조금 넓혀 발이 뜨지 않게 한다
  const trace=inside=>{
    const next=new Map(),key=(x,y)=>x+","+y,edge=(ax,ay,bx,by)=>{const k=key(ax,ay);if(!next.has(k))next.set(k,[]);next.get(k).push([bx,by])};
    for(let y=0;y<ICH;y++)for(let x=0;x<ICW;x++){if(!inside(x,y))continue;
      if(!inside(x,y-1))edge(x,y,x+1,y);if(!inside(x+1,y))edge(x+1,y,x+1,y+1);if(!inside(x,y+1))edge(x+1,y+1,x,y+1);if(!inside(x-1,y))edge(x,y+1,x,y)}
    const loops=[];
    while(next.size){const first=next.keys().next().value,pts=[];let p=first.split(",").map(Number);
      for(;;){const k=key(...p),a=next.get(k);if(!a)break;pts.push(p);p=a.pop();if(!a.length)next.delete(k)}
      if(pts.length>3)loops.push(pts)}
    return loops};
  const loops=trace((x,y)=>{const t=at(x,y);return t!==T.WATER&&t!==T.DECK});
  const round=pts=>{let q=pts.map((p,i)=>{const n=pts[(i+1)%pts.length];return[(p[0]+n[0])/2,(p[1]+n[1])/2]});
    for(let r=0;r<2;r++){const o=[];q.forEach((p,i)=>{const n=q[(i+1)%q.length];o.push([p[0]*.75+n[0]*.25,p[1]*.75+n[1]*.25],[p[0]*.25+n[0]*.75,p[1]*.25+n[1]*.75])});q=o}return q};
  // d>0 이면 바깥으로, d<0 이면 안으로 (경계는 진행 방향의 왼쪽이 바깥이다)
  const offset=(q,d)=>q.map((p,i)=>{const a=q[(i+q.length-1)%q.length],b=q[(i+1)%q.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return[p[0]+dy/l*d,p[1]-dx/l*d]});
  const slab=(q,top,depth,color,bevel=0)=>{const sh=new THREE.Shape(q.map(([x,y])=>new THREE.Vector2(x,y)));
    const geo=new THREE.ExtrudeGeometry(sh,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelOffset:-bevel,bevelSegments:2});geo.rotateX(Math.PI/2);
    part(ground,geo,color,[0,top-bevel,0],null,false)};
  loops.forEach((pts,i)=>{const q=round(pts);
    slab(offset(q,.2),0,.2,"#eefbfb",.06);
    slab(offset(q,.3),-.24,.46,"#a9e4e2",.08);
    slab(offset(q,.14),-.7,.8+(i%3)*.12,"#74c4ca");
    slab(offset(q,-.55),-1.4,1,"#5aaab6",.2)});
  // 눈 위에 얇게 덮는 다져진 길과 얼어붙은 못
  for(const q of trace((x,y)=>at(x,y)===T.PATH))slab(offset(round(q),.08),.008,.05,"#dcf0f3");
  for(const q of trace((x,y)=>at(x,y)===T.POND)){const r=round(q);slab(offset(r,.22),.016,.05,"#c3e8ee");slab(offset(r,0),.026,.05,"#6fb4cc")}
  for(let y=0;y<ICH;y++)for(let x=0;x<ICW;x++){
    const t=at(x,y),cx=x+.5,cz=y+.5,h=hh(x,y,71);
    if(t===T.DECK){part(ground,BOX,(x+y)&1?"#c8915a":"#bd8750",[cx,-.08,cz],[.98,.16,.96],false);if((x+y)%2===0)part(ground,CYL,"#7a4a24",[cx,-.55,cz],[.12,.9,.12],false)}
    else if(t===T.SNOW&&h%11===0)part(ground,CYL,"#e4f5f7",[cx,-.04,cz],[.5+(h%4)*.1,.086,.4+(h%3)*.1],false);
    if(t===T.SNOW&&h%17===3&&[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>at(x+a,y+b)===T.WATER))part(ground,ROCK,"#c9f1ee",[cx,-.4,cz],[.44,.34,.44],false);
  }
  bake(ground,scene);
  const sea=part(scene,new THREE.PlaneGeometry(260,260),"#3f7c89",[ICW/2,-1.7,ICH/2],null,false);sea.rotation.x=-Math.PI/2;
  // 빙산 주위를 떠다니는 납작한 얼음 조각
  const floes=[];
  for(let y=-3;y<ICH+4;y++)for(let x=-4;x<ICW+4;x++){const h=hh(x+9,y+9,75);
    if(h%13||[[0,0],[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>at(x+a,y+b)!==T.WATER))continue;
    const s=.25+(h%9)*.07,m=part(scene,HEX,"#d8f4f4",[x+.5,-1.62,y+.5],[s,.14,s*.8],false);m.rotation.y=h%60/10;floes.push(m)}
  const ls={pine:[],boulder:[],flower:[],drift:[]};
  let seed=31;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(const o of ICE.objs){const x=o.tx+.5,z=o.ty+.6,h=hh(o.tx,o.ty,74),r=rnd()*6.28,s=.85+rnd()*.3;
    if(o.k==="node"){nodes.push(nodeMesh(o.n,scene));continue}
    if(o.k==="sign"){prop(o,still);continue}
    if(o.k!=="ic")continue;
    if(o.sub==="flower"){if(h%2===0)ls.flower.push([x,z,s,r])}
    else if(o.sub==="pine"||o.sub==="boulder"||o.sub==="drift")ls[o.sub].push([x,z,s,r]);
    else if(o.sub==="spike"){const g=group(x,0,z,still),t=1.7+(h%10)*.13;
      for(const[dx,dz,w,hh_,lean,c]of[[0,0,.26,t,0,"#3fc0ee"],[.3,.12,.17,t*.66,-.12,"#62d0f4"],[-.27,.16,.14,t*.45,.16,"#8adcf6"]]){
        const m=part(g,HEX,M(c,{emissive:"#0d3a4a"}),[dx,hh_/2,dz],[w,hh_,w]);m.rotation.z=lean;
        part(g,new THREE.ConeGeometry(1,1,6),M("#c8f2ff",{emissive:"#1a4a58"}),[dx-Math.sin(lean)*hh_/2,hh_+.14,dz],[w,.3,w]).rotation.z=lean}}
    else if(o.sub==="gate"){const g=group(x,0,o.ty+.5,gate);
      for(const[a,b,c,w]of[[0,.34,0,.56],[.22,.2,.3,.36],[-.25,.22,-.26,.38],[.05,.78,-.05,.32],[-.12,.2,.34,.28]])part(g,BALL,(a+b)*10%2?"#e3f4f6":"#fbffff",[a,b,c],[w,w*.85,w])}
  }
  {const p=new THREE.Group();part(p,CYL,"#7a9a9c",[0,.22,0],[.09,.44,.09]);
    [[.5,.62,.6,"#9ad8d4"],[.4,.5,1.15,"#aee2de"],[.26,.4,1.6,"#c4ece8"]].forEach(([w,h,y,c])=>part(p,BALL,c,[0,y,0],[w,h,w]));instances(p,ls.pine,scene)}
  {const p=new THREE.Group();part(p,ROCK,"#a9cfdd",[0,.28,0],[.5,.4,.48]);part(p,ROCK,"#d9f0f4",[.08,.52,-.05],[.28,.18,.26]);instances(p,ls.boulder,scene)}
  {const p=new THREE.Group();for(const[a,b]of[[0,0],[.22,.14],[-.18,.1]]){part(p,CYL,"#5f9a7a",[a,.12,b],[.02,.24,.02],false);part(p,SPH,"#f2c94c",[a,.27,b],[.08,.05,.08],false);part(p,SPH,"#fff6c8",[a,.31,b],[.03,.03,.03],false)}instances(p,ls.flower,scene)}
  {const p=new THREE.Group();part(p,SPH,"#fbffff",[0,0,0],[.26,.09,.2],false);instances(p,ls.drift,scene)}
  bake(still,scene);scene.add(gate);
  // 선착장의 배
  const boat=group(41,-.45,35.4,scene);part(boat,BOX,"#a8743f",[0,.16,0],[1.9,.34,.8]);part(boat,BOX,"#d9a56a",[0,.35,0],[2,.08,.9]);part(boat,CYL,"#6a4424",[0,1,0],[.05,1.3,.05]);part(boat,BOX,"#fff4d2",[.34,1.25,0],[.62,.62,.05]);part(boat,BOX,"#e86a6a",[.34,1.5,0],[.63,.14,.06]);
  return{update(t){
    for(const d of nodes){const n=d.n,u=(S.nodes[n.id]||0)>=n.max;d.full.visible=!u;d.used.visible=u;if(d.spark){d.spark.visible=!u&&Math.floor(t*2.5+n.tx)%3===0;d.spark.rotation.y=t*4}}
    gate.visible=!S.flags.iceOpen;boat.position.y=-.45+Math.sin(t*1.6)*.05;
    floes.forEach((f,i)=>f.position.y=-1.62+Math.sin(t*1.1+i)*.03)}};
}
