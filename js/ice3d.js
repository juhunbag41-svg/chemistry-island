// 얼음섬의 3D 모양. 충돌은 2D 의 ICE.solid 그대로이고 여기서는 모양만 세운다.
// k 는 view3d.js 의 공용 도구(재료·도형·굽기 함수)다.
import * as THREE from "three";

export function makeIce3(scene,k){
  const{M,part,bake,instances:instances0,group:group0,nodeMesh,prop:prop0,BOX,BALL,SPH,CYL,CONE,ROCK}=k;
  const ground=new THREE.Group(),still=new THREE.Group(),nodes=[],gate=new THREE.Group();
  const HEX=new THREE.CylinderGeometry(1,1,1,6),GEM=new THREE.OctahedronGeometry(1);
  const snow=["#eefbfb","#e8f7f8"],path=["#d5edf1","#cfe9ee"];
  const at=(x,y)=>itile(x,y);
  // 계단식 지형: 섬마다 높이 단계(0·1·2)를 주고, 이웃한 섬 사이 얼음 다리에서는 단계가 한 칸씩 오른다.
  // 걷는 판정은 그대로(2D 타일)이고, 3D 에서만 땅·소품·캐릭터의 높이가 달라진다.
  const STEP=.55,LV=[0,0,1,2,1,2],lvl=new Int8Array(ICW*ICH).fill(-1);
  for(let y=0;y<ICH;y++)for(let x=0;x<ICW;x++){const t=at(x,y);if(t===T.WATER)continue;if(t===T.DECK){lvl[y*ICW+x]=0;continue}
    let num=0,den=0;ICE_FLOES.forEach(([cx,cy,rx,ry],i)=>{const dx=(x+.5-cx)/rx,dy=(y+.5-cy)/ry,d2=dx*dx+dy*dy,w=1/(d2*d2*d2+1e-4);num+=w*LV[i];den+=w});
    lvl[y*ICW+x]=Math.round(num/den)}
  const Ht=(x,z)=>{const i=Math.floor(x),j=Math.floor(z);if(i<0||j<0||i>=ICW||j>=ICH)return 0;const v=lvl[j*ICW+i];return v>0?v*STEP:0};
  const hs=(i,j)=>{if(i<0||j<0||i>=ICW||j>=ICH)return null;const v=lvl[j*ICW+i];return v<0?null:v*STEP};
  const heightAt=(x,z)=>{const fx=x-.5,fz=z-.5,i=Math.floor(fx),j=Math.floor(fz),u=fx-i,w=fz-j;let sum=0,ws=0;
    for(const[di,dj,wt]of[[0,0,(1-u)*(1-w)],[1,0,u*(1-w)],[0,1,(1-u)*w],[1,1,u*w]]){const h=hs(i+di,j+dj);if(h!==null){sum+=h*wt;ws+=wt}}return ws>0?sum/ws:0};
  const pondH=Ht(ICE_POND[0],ICE_POND[1]);
  const group=(x,y,z,p)=>group0(x,y+Ht(x,z),z,p);
  const instances=(p,list,t)=>instances0(p,list.map(([x,z,sc,r])=>[x,z,sc,r,Ht(x,z)]),t);
  const prop=(o,parent)=>{const tmp=new THREE.Group();prop0(o,tmp);tmp.position.y=Ht(o.tx+.5,o.ty+.5);parent.add(tmp)};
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
    for(let r=0;r<3;r++){const o=[];q.forEach((p,i)=>{const n=q[(i+1)%q.length];o.push([p[0]*.75+n[0]*.25,p[1]*.75+n[1]*.25],[p[0]*.25+n[0]*.75,p[1]*.25+n[1]*.75])});q=o}return q};
  // d>0 이면 바깥으로, d<0 이면 안으로 (경계는 진행 방향의 왼쪽이 바깥이다)
  const offset=(q,d)=>q.map((p,i)=>{const a=q[(i+q.length-1)%q.length],b=q[(i+1)%q.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return[p[0]+dy/l*d,p[1]-dx/l*d]});
  const slab=(q,top,depth,color,bevel=0)=>{const sh=new THREE.Shape(q.map(([x,y])=>new THREE.Vector2(x,y)));
    const geo=new THREE.ExtrudeGeometry(sh,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelOffset:-bevel,bevelSegments:2});geo.rotateX(Math.PI/2);
    part(ground,geo,color,[0,top-bevel,0],null,false)};
  // 빙산: 눈 덮개 아래로 각진 얼음 절벽이 내려가고, 물속에는 섬마다 큰 얼음 덩어리가 잠겨 있다
  let fs=97;const fr=()=>(fs=(fs*16807)%2147483647)/2147483647;
  const faceted=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide,emissive:new THREE.Color("#2f9aa8"),emissiveIntensity:.32});
  // rings: [{y, color, pts:[[x,z]...]}] 를 위에서 아래로 이어 각진 벽을 만든다
  const wall=(rings,mat)=>{const pos=[],col=[];const push=(p,y,c)=>{pos.push(p[0],y,p[1]);col.push(c.r,c.g,c.b)};
    for(let r=0;r+1<rings.length;r++){const A=rings[r],B=rings[r+1],ca=new THREE.Color(A.color),cb=new THREE.Color(B.color),n=A.pts.length;
      for(let i=0;i<n;i++){const j=(i+1)%n,s=.92+fr()*.16,c1=ca.clone().multiplyScalar(s),c2=cb.clone().multiplyScalar(s);
        push(A.pts[i],A.y[i],c1);push(B.pts[i],B.y[i],c2);push(A.pts[j],A.y[j],c1);
        push(A.pts[j],A.y[j],c1);push(B.pts[i],B.y[i],c2);push(B.pts[j],B.y[j],c2)}}
    const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("color",new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
    const m=new THREE.Mesh(g,mat||faceted);m.receiveShadow=!mat;if(mat)m.renderOrder=2;scene.add(m);return m};
  loops.forEach(pts=>{const q=round(pts);
    slab(offset(q,.2),0,.2,"#f4fdfd",.08);
    slab(offset(q,.3),-.2,.2,"#d2f4f2",.08);
    const few=q.filter((_,i)=>i%5===0),ring=(d,y,j,color)=>{const o=offset(few,d);return{color,pts:o.map(([x,z])=>[x+(fr()-.5)*j,z+(fr()-.5)*j]),y:o.map(()=>y+(fr()-.5)*j*.5)}};
    wall([ring(.24,-.34,0,"#bdefec"),ring(.55,-1.05,.45,"#93dcdc"),ring(.2,-1.9,.5,"#6cc4cc"),ring(-.5,-2.7,.6,"#4a9fae")])});
  // 위쪽 단: 높이 k 이상인 칸의 윤곽마다 눈 덮개와 얼음 단면을 한 겹씩 쌓는다
  for(const k of[1,2]){const y0=k*STEP;
    for(const pts of trace((x,y)=>(lvl[y*ICW+x]>=k&&x>=0&&y>=0&&x<ICW&&y<ICH))){const q=round(pts),few=q.filter((_,i)=>i%5===0),rg=(d,y,c)=>{const o=offset(few,d);return{color:c,pts:o,y:o.map(()=>y)}};
      slab(offset(q,.2),y0,.2,"#f4fdfd",.08);slab(offset(q,.26),y0-.2,.2,"#d2f4f2",.06);
      wall([rg(.22,y0-.3,"#cdf1f0"),rg(.3,y0-STEP-.1,"#9fdcde")])}}
  const foamMat=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.4,depthWrite:false,side:THREE.DoubleSide});
  const foams=[];loops.forEach(pts=>{const q=round(pts),few=q.filter((_,i)=>i%4===0),r=(d,c)=>{const o=offset(few,d);return{color:c,pts:o,y:o.map(()=>-1.66)}};foams.push(wall([r(.4,"#ffffff"),r(.95,"#9fdde6")],foamMat))});
  for(const[cx,cy,rx,ry]of ICE_FLOES){const n=14,turn=fr();
    const ring=(f,y,j,color)=>{const p=[],h=[];for(let i=0;i<n;i++){const a=(i+turn)/n*6.2832,w=f*(1+(fr()-.5)*j);p.push([cx+Math.cos(a)*rx*w,cy+Math.sin(a)*ry*w]);h.push(y+(fr()-.5)*.6)}return{color,pts:p,y:h}};
    wall([ring(.8,-1.2,.08,"#8fdada"),ring(.98,-2.9,.28,"#62bcc8"),ring(.68,-4.8,.4,"#3f8f9f"),ring(.12,-7,.5,"#2c6a7a")])}
  // 눈 위에 얇게 덮는 얼어붙은 못
  for(const q of trace((x,y)=>at(x,y)===T.POND)){const r=round(q);slab(offset(r,.22),pondH+.016,.05,"#c3e8ee");slab(offset(r,0),pondH+.026,.05,"#6fb4cc")}
  for(let y=0;y<ICH;y++)for(let x=0;x<ICW;x++){
    const t=at(x,y),cx=x+.5,cz=y+.5,h=hh(x,y,71);
    if(t===T.SNOW&&h%17===3&&[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>at(x+a,y+b)===T.WATER))part(ground,ROCK,"#c9f1ee",[cx,-.4+Ht(cx,cz),cz],[.44,.34,.44],false);
  }
  bake(ground,scene);
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(260,260),new THREE.MeshLambertMaterial({color:"#4f93a2",transparent:true,opacity:.58,depthWrite:false}));sea.position.set(ICW/2,-1.7,ICH/2);sea.rotation.x=-Math.PI/2;sea.receiveShadow=true;scene.add(sea);
  // 못 둘레의 각진 얼음 바위 띠: 걷는 칸을 가리지 않게 못 안쪽에 세운다
  {const tones=["#bfe2ea","#a6d2de","#d6f0f3","#93c4d4"].map(c=>M(c,{flatShading:true})),rock=new THREE.DodecahedronGeometry(1,0);
    for(const loop of trace((x,y)=>at(x,y)===T.POND)){const q=offset(round(loop),-.22);
      for(let i=0;i<q.length;i+=4){const[x,z]=q[i],h=.22+fr()*.42,m=part(ground,rock,tones[(i/4)%4|0],[x+(fr()-.5)*.15,h*.45+pondH,z+(fr()-.5)*.15],[.3+fr()*.18,h,.3+fr()*.18]);m.rotation.set(fr()*.3,fr()*6.3,fr()*.3)}}}
  // 빙산 주위를 떠다니는 납작한 얼음 조각
  const floes=[];
  for(let y=-3;y<ICH+4;y++)for(let x=-4;x<ICW+4;x++){const h=hh(x+9,y+9,75);
    if(h%13||[[0,0],[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>at(x+a,y+b)!==T.WATER))continue;
    const s=.25+(h%9)*.07,m=part(scene,HEX,"#d8f4f4",[x+.5,-1.62,y+.5],[s,.14,s*.8],false);m.rotation.y=h%60/10;floes.push(m)}
  // 빙산 가장자리에서 떨어져 나온 각진 얼음 조각 무더기
  {let n=7;const r=()=>(n=(n*16807)%2147483647)/2147483647;
    const shard=[0,1,2].map(i=>{const g=new THREE.CylinderGeometry(1,1,1,4+i);g.rotateY(.4+i);return g});
    loops.forEach(pts=>pts.forEach((p,i)=>{if(i%11!==4)return;const a=pts[(i+pts.length-1)%pts.length],b=pts[(i+1)%pts.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;
      for(let j=0;j<4;j++){const d=.9+r()*1.8,x=p[0]+dy/l*d+(r()-.5)*1.6,z=p[1]-dx/l*d+(r()-.5)*1.6;
        if(at(Math.floor(x),Math.floor(z))!==T.WATER||(x>38.5&&x<43.5&&z>29&&z<38))continue;
        const sz=.2+r()*.6,m=part(scene,shard[j%3],"#d8f4f4",[x,-1.6,z],[sz,.12,sz*(.6+r()*.5)],false);m.rotation.y=r()*6;floes.push(m)}}))}
  // 눈 위 반짝임
  const glints=[];{let n=0;for(let tries=0;tries<900&&n<44;tries++){const x=Math.floor(fr()*ICW),y=Math.floor(fr()*ICH);if(at(x,y)!==T.SNOW||ICE.solid[y*ICW+x])continue;
    const m=part(scene,GEM,M("#ffffff",{emissive:"#ffffff"}),[x+.15+fr()*.7,.12+fr()*.1+Ht(x+.5,y+.5),y+.15+fr()*.7],[.07,.07,.07],false);glints.push({m,ph:fr()*6.28,sp:1.2+fr()*1.6});n++}}
  // 바다 위를 흐르는 옅은 안개
  const mists=[];{const mg=new THREE.CircleGeometry(1,20),mm=new THREE.MeshBasicMaterial({color:"#eaffff",transparent:true,opacity:.16,depthWrite:false});
    for(let i=0;i<16;i++){const a=i/16*6.28+fr()*.4,d=24+fr()*16,m=new THREE.Mesh(mg,mm);m.rotation.x=-Math.PI/2;m.position.set(ICW/2+Math.cos(a)*d*1.2,-1.55,ICH/2+Math.sin(a)*d*.9);const s=5+fr()*7;m.scale.set(s*1.6,s,1);m.renderOrder=1;scene.add(m);mists.push({m,ph:fr()*6.28,x:m.position.x})}}
  // 오두막 굴뚝 연기: 둥근 연기 덩이가 천천히 올라가며 커지고 사라진다
  const smoke=[];{const cab=ICE.objs.find(o=>o.sub==="cabin");if(cab){const sx=cab.tx+1.5+.95,sz=cab.ty+1-.3,sy=2.35+Ht(cab.tx+1.5,cab.ty+1),sg=new THREE.SphereGeometry(1,8,6);
    for(let i=0;i<8;i++){const m=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:"#f4fbfc",transparent:true,opacity:0,depthWrite:false}));scene.add(m);smoke.push({m,sx,sy,sz,ph:i/8})}}}
  // 발자국: 걸을 때마다 눈 위에 번갈아 찍히고 몇 초 뒤 사라진다
  const prints=[];{const pg=new THREE.CircleGeometry(1,10);for(let i=0;i<28;i++){const m=new THREE.Mesh(pg,new THREE.MeshBasicMaterial({color:"#8fb8c6",transparent:true,opacity:0,depthWrite:false}));m.rotation.x=-Math.PI/2;m.scale.set(.09,.14,1);m.renderOrder=1;m.visible=false;scene.add(m);prints.push({m,born:-99})}}
  let pi=0,lastX=-99,lastZ=-99,side=1;
  const fires=[],ls={pine:[],boulder:[],flower:[],drift:[],grass:[],round:[],red:[],slim:[]};
  let seed=31;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(const o of ICE.objs){const x=o.tx+.5,z=o.ty+.6,h=hh(o.tx,o.ty,74),r=rnd()*6.28,s=.85+rnd()*.3;
    if(o.k==="node"){const d=nodeMesh(o.n,scene);d.g.position.y=Ht(o.tx+.5,o.ty+.5);nodes.push(d);continue}
    if(o.k==="sign"){prop(o,still);continue}
    if(o.k!=="ic")continue;
    if(o.sub==="flower"){if(h%2===0)ls.flower.push([x,z,s,r])}
    else if(o.sub==="pine"){ls[h%9===0?"red":o.v===1?"round":o.v===2?"slim":"pine"].push([x,z,s,r])}
    else if(o.sub==="boulder"||o.sub==="drift"||o.sub==="grass")ls[o.sub].push([x,z,s,r]);
    else if(o.sub==="cabin"){const g=group(o.tx+1.5,0,o.ty+1,still);
      part(g,BOX,"#b5523a",[0,.72,0],[2.8,1.44,1.7]);for(let i=-3;i<=3;i++)part(g,BOX,"#96402e",[i*.4,.72,.86],[.05,1.44,.02]);
      part(g,BOX,"#f4fdfd",[0,1.53,0],[3.05,.2,1.95]);part(g,BOX,"#e3f4f6",[0,1.7,0],[2.5,.18,1.5]);
      for(const a of[-.85,.85]){part(g,BOX,"#ffffff",[a,.85,.88],[.58,.52,.04]);part(g,BOX,M("#bfe6ff",{emissive:"#2f6a80"}),[a,.85,.91],[.46,.4,.03])}
      part(g,BOX,"#6a3a28",[0,.5,.89],[.55,1,.05]);part(g,BOX,"#7a5238",[.95,2,-.3],[.3,.55,.3]);part(g,BOX,"#f4fdfd",[.95,2.31,-.3],[.36,.08,.36])}
    else if(o.sub==="snowman"){const g=group(x,0,o.ty+.55,still);g.rotation.y=(h%7-3)*.2;part(g,BALL,"#fbffff",[0,.03,0],[.42,.1,.42],false);part(g,BALL,"#f6fdfd",[0,.3,0],[.34,.3,.34]);part(g,BALL,"#ffffff",[0,.72,0],[.24,.22,.24]);
      part(g,CONE,"#ff8a3a",[0,.72,.24],[.04,.2,.04],false).rotation.x=Math.PI/2;for(const a of[-.08,.08])part(g,SPH,"#2a3540",[a,.78,.2],[.025,.025,.025],false);
      part(g,CYL,"#3a4a78",[0,.93,0],[.2,.05,.2],false);part(g,CYL,"#3a4a78",[0,1.02,0],[.12,.16,.12],false);part(g,BOX,"#d85a5a",[0,.55,0],[.3,.06,.3],false);
      for(const a of[-1,1]){const arm=part(g,CYL,"#8a5a34",[a*.32,.5,0],[.025,.4,.025],false);arm.rotation.z=a*1.0}}
    else if(o.sub==="fire"){const g=group(x,0,o.ty+.55,still);
      for(let i=0;i<5;i++){const a=i/5*6.28,l=part(g,CYL,"#6a4424",[Math.cos(a)*.2,.1,Math.sin(a)*.2],[.06,.46,.06],false);l.rotation.z=Math.PI/2;l.rotation.y=-a}
      for(let i=0;i<6;i++){const a=i/6*6.28;part(g,ROCK,"#a9bfc8",[Math.cos(a)*.34,.08,Math.sin(a)*.34],[.1,.08,.1],false)}
      const fl=group(x,0,o.ty+.55,scene);part(fl,CONE,M("#ff9a3a",{emissive:"#ff7a20"}),[0,.34,0],[.2,.55,.2],false);part(fl,CONE,M("#ffd860",{emissive:"#ffc040"}),[0,.3,0],[.12,.38,.12],false);
      const lt=new THREE.PointLight("#ffa850",2.2,7,1.6);lt.position.set(x,.8+Ht(x,o.ty+.55),o.ty+.55);scene.add(lt);fires.push({fl,lt,ph:o.tx})}
    else if(o.sub==="stall"){const g=group(o.tx+1,0,o.ty+.5,still);
      for(const a of[-.85,.85])for(const b of[-.4,.4])part(g,CYL,"#8a5a34",[a,.7,b],[.06,1.4,.06]);
      const roof=part(g,BOX,"#f0d470",[0,1.48,0],[2.1,.12,1.15]);roof.rotation.x=.12;for(let i=-2;i<=2;i+=2){const m=part(g,BOX,"#f8e8a8",[i*.4,1.5,0],[.38,.12,1.17]);m.rotation.x=.12}
      part(g,BOX,"#b07a4a",[0,.42,.1],[1.7,.14,.7]);for(const a of[-.7,.7])part(g,BOX,"#7a4a24",[a,.18,.1],[.12,.36,.6]);part(g,SPH,"#6fd0ea",[-.35,.64,.1],[.15,.15,.15]);part(g,BOX,"#d9a56a",[.35,.62,.1],[.34,.26,.34])}
    else if(o.sub==="crate"){const g=group(x,0,o.ty+.5,still);g.rotation.y=(h%9-4)*.07;part(g,BALL,"#fbffff",[.06,.04,.08],[.5,.14,.46],false);part(g,BOX,"#c8915a",[0,.32,0],[.66,.64,.66]);part(g,BOX,"#8a5a34",[0,.32,0],[.69,.08,.69]);part(g,BOX,"#e0b078",[.04,.78,0],[.4,.3,.4])}
    else if(o.sub==="barrel"){const g=group(x,0,o.ty+.5,still);part(g,BALL,"#fbffff",[.05,.04,.06],[.46,.13,.42],false);part(g,CYL,"#a8663a",[0,.4,0],[.32,.8,.32]);for(const y of[.2,.6])part(g,CYL,"#5b4636",[0,y,0],[.34,.07,.34]);part(g,CYL,"#c88a58",[0,.82,0],[.27,.05,.27])}
    else if(o.sub==="chest"){const g=group(x,0,o.ty+.5,still);part(g,BALL,"#fbffff",[0,.04,.05],[.62,.14,.48],false);part(g,BOX,"#8a5a34",[0,.26,0],[.8,.5,.55]);const lid=part(g,CYL,"#a8743f",[0,.51,0],[.275,.8,.275]);lid.rotation.z=Math.PI/2;for(const a of[-.28,.28])part(g,BOX,"#e8b838",[a,.34,.01],[.09,.66,.58]);part(g,BOX,"#ffd860",[0,.42,.29],[.12,.16,.05])}
    else if(o.sub==="bare"){const g=group(x,0,z,still),t=1.5+(h%6)*.12;part(g,CYL,"#f0f4f4",[0,t/2,0],[.07,t,.07]);
      for(const[y,a,l]of[[.55,.9,.6],[.72,-.8,.5],[.86,.6,.38]]){const b=part(g,CYL,"#e4ecec",[Math.sin(a)*l/2,t*y+Math.cos(a)*l/2,0],[.04,l,.04]);b.rotation.z=-a}
      part(g,BALL,"#fbffff",[0,t+.04,0],[.12,.1,.12])}
    else if(o.sub==="spike"){const g=group(x,0,z,still),t=1.7+(h%10)*.13;
      for(const[dx,dz,w,hh_,lean,c]of[[0,0,.26,t,0,"#3fc0ee"],[.3,.12,.17,t*.66,-.12,"#62d0f4"],[-.27,.16,.14,t*.45,.16,"#8adcf6"]]){
        const m=part(g,HEX,M(c,{emissive:"#0d3a4a"}),[dx,hh_/2,dz],[w,hh_,w]);m.rotation.z=lean;
        part(g,new THREE.ConeGeometry(1,1,6),M("#c8f2ff",{emissive:"#1a4a58"}),[dx-Math.sin(lean)*hh_/2,hh_+.14,dz],[w,.3,w]).rotation.z=lean}}
    else if(o.sub==="gate"){const g=group(x,0,o.ty+.5,gate);
      for(const[a,b,c,w]of[[0,.34,0,.56],[.22,.2,.3,.36],[-.25,.22,-.26,.38],[.05,.78,-.05,.32],[-.12,.2,.34,.28]])part(g,BALL,(a+b)*10%2?"#e3f4f6":"#fbffff",[a,b,c],[w,w*.85,w])}
  }
  {const p=new THREE.Group(),leaf=c=>M(c,{flatShading:true}),egg=new THREE.IcosahedronGeometry(1,1);part(p,CYL,"#7a9a9c",[0,.22,0],[.09,.44,.09]);
    part(p,egg,leaf("#8fd2ce"),[0,.88,0],[.62,.64,.62]);part(p,egg,leaf("#a6deda"),[0,1.42,0],[.47,.56,.47]);part(p,new THREE.ConeGeometry(1,1,7),leaf("#c2ecea"),[0,2.05,0],[.34,.8,.34]);
    instances(p,ls.pine.map(([x,z,sc,r])=>[x,z,sc*1.12,r]),scene)}
  {const p=new THREE.Group();part(p,ROCK,M("#a9cfdd",{flatShading:true}),[0,.34,0],[.62,.5,.58]);part(p,ROCK,M("#d9f0f4",{flatShading:true}),[.1,.66,-.06],[.34,.22,.32]);part(p,ROCK,M("#bfe0ea",{flatShading:true}),[-.36,.18,.26],[.26,.22,.24]);instances(p,ls.boulder,scene)}
  {const p=new THREE.Group(),lf=c=>M(c,{flatShading:true}),ico=new THREE.IcosahedronGeometry(1,1);part(p,CYL,"#8a7a6a",[0,.3,0],[.08,.6,.08]);part(p,ico,lf("#9ee0c4"),[0,.88,0],[.52,.46,.52]);part(p,ico,lf("#b6ecd6"),[.12,1.12,.05],[.32,.28,.32]);instances(p,ls.round,scene)}
  {const p=new THREE.Group(),lf=c=>M(c,{flatShading:true}),ico=new THREE.IcosahedronGeometry(1,0);part(p,CYL,"#7a5a4a",[0,.3,0],[.07,.6,.07]);part(p,ico,lf("#e8734a"),[0,.88,0],[.4,.4,.4]);part(p,ico,lf("#f0905a"),[.06,1.14,0],[.26,.26,.26]);instances(p,ls.red,scene)}
  {const p=new THREE.Group(),lf=c=>M(c,{flatShading:true});part(p,CYL,"#7a9a9c",[0,.2,0],[.07,.4,.07]);for(const[y,w,h,c]of[[.7,.3,.5,"#7ccdd8"],[1.15,.24,.5,"#92d8e2"],[1.6,.17,.5,"#aee4ec"]])part(p,new THREE.ConeGeometry(1,1,6),lf(c),[0,y,0],[w,h,w]);part(p,new THREE.ConeGeometry(1,1,5),lf("#d4f4f8"),[0,2,0],[.1,.5,.1]);instances(p,ls.slim,scene)}
  {const p=new THREE.Group(),blade=new THREE.ConeGeometry(1,1,4);for(const[a,b,t,l,c]of[[0,0,.5,0,"#d8a860"],[.14,.08,.4,-.3,"#c89048"],[-.13,.05,.42,.3,"#e0b870"],[.04,-.14,.34,.1,"#c89048"],[-.06,.16,.3,-.12,"#d8a860"]])part(p,blade,c,[a,t/2,b],[.035,t,.035],false).rotation.z=l;instances(p,ls.grass,scene)}
  {const p=new THREE.Group();for(const[a,b]of[[0,0],[.22,.14],[-.18,.1]]){part(p,CYL,"#5f9a7a",[a,.12,b],[.02,.24,.02],false);part(p,SPH,"#f2c94c",[a,.27,b],[.08,.05,.08],false);part(p,SPH,"#fff6c8",[a,.31,b],[.03,.03,.03],false)}instances(p,ls.flower,scene)}
  {const p=new THREE.Group();part(p,SPH,"#fbffff",[0,0,0],[.26,.09,.2],false);instances(p,ls.drift,scene)}
  bake(still,scene);scene.add(gate);
  // 선착장: 눈(높이 0)보다 살짝 높게 널빤지를 깔아 두 면이 겹쳐 깨지지 않게 한다
  {const d=new THREE.Group();
    for(let i=0;i<8;i++){const z=31.25+i*.5;part(d,BOX,["#c8915a","#bd8750","#d29c66"][(i*2)%3],[41,-.05,z],[2.14,.16,.46],false)}
    for(const x of[39.98,42.02])part(d,BOX,"#8a5a34",[x,-.12,33],[.14,.2,4.1],false);
    for(const x of[39.9,42.1]){for(const z of[31.7,33.3,34.9]){part(d,CYL,"#7a4a24",[x,-.55,z],[.13,1.9,.13]);part(d,CYL,"#e8d0a8",[x,.42,z],[.14,.07,.14]);part(d,SPH,M("#ffe2a0",{emissive:"#ffb050"}),[x,.62,z],[.11,.13,.11],false)}
      for(const z of[32.5,34.1]){const r=part(d,CYL,"#e8d0a8",[x,.26,z],[.025,1.6,.025],false);r.rotation.x=Math.PI/2}}
    const ring=part(d,new THREE.TorusGeometry(.24,.08,8,18),"#f4f4f0",[42.22,.24,34.9]);ring.rotation.y=Math.PI/2;for(const a of[0,Math.PI/2,Math.PI,-Math.PI/2])part(d,BOX,"#e86a6a",[42.22,.24+Math.sin(a)*.24,34.9+Math.cos(a)*.24],[.18,.13,.13]);
    part(d,CYL,"#a8663a",[39.55,.05,32.6],[.26,.6,.26]);part(d,CYL,"#5b4636",[39.55,.2,32.6],[.28,.06,.28]);part(d,BOX,"#c8915a",[39.5,-.02,33.9],[.5,.46,.5]);
    bake(d,scene)}
  // 배: 선착장 끝에서 조금 떨어져 옆으로 댄 뾰족한 돛단배
  const boat=group(41,-.62,36.1,scene);
  {const hull=(w,d,depth,color,y)=>{const sh=new THREE.Shape();sh.moveTo(-w,0);sh.quadraticCurveTo(-w*.5,d,w*.35,d*.9);sh.quadraticCurveTo(w*.85,d*.55,w*1.08,0);sh.quadraticCurveTo(w*.85,-d*.55,w*.35,-d*.9);sh.quadraticCurveTo(-w*.5,-d,-w,0);
      const geo=new THREE.ExtrudeGeometry(sh,{depth,bevelEnabled:false});geo.rotateX(Math.PI/2);part(boat,geo,color,[0,y,0],null)};
    hull(1.15,.55,.34,"#8a5a34",.32);hull(1.22,.6,.09,"#d9a56a",.4);hull(.98,.42,.04,"#b9824e",.43);
    part(boat,CYL,"#6a4424",[-.05,1.25,0],[.05,1.75,.05]);
    const sail=new THREE.Shape();sail.moveTo(0,0);sail.lineTo(.85,.08);sail.lineTo(0,1.25);
    part(boat,new THREE.ExtrudeGeometry(sail,{depth:.04,bevelEnabled:false}),"#fff4d2",[0,.72,-.02],null);
    part(boat,BOX,"#e86a6a",[.12,2.1,0],[.34,.16,.03])}
  // 눈 내림: 플레이어 주변 상자 안에서 천천히 떨어지고 가장자리를 넘으면 반대편으로 돌아온다
  const SN=420,snowPos=new Float32Array(SN*3),snowSeed=[];for(let i=0;i<SN;i++){snowSeed.push([fr()*28,fr()*14,fr()*28,.5+fr()*.7,fr()*6.28])}
  const snowGeo=new THREE.BufferGeometry();snowGeo.setAttribute("position",new THREE.BufferAttribute(snowPos,3));
  const snowPts=new THREE.Points(snowGeo,new THREE.PointsMaterial({color:"#ffffff",size:.1,transparent:true,opacity:.85,depthWrite:false}));snowPts.frustumCulled=false;scene.add(snowPts);
  return{heightAt,update(t){
    {const px=P.x/16,pz=P.y/16,w=(v,c)=>((v-c+14)%28+28)%28-14+c;
      for(let i=0;i<SN;i++){const s=snowSeed[i];snowPos[i*3]=w(s[0]+Math.sin(t*.6+s[4])*.6,px);snowPos[i*3+1]=14-((s[1]+t*s[3]*1.1)%14);snowPos[i*3+2]=w(s[2]+t*.25,pz)}
      snowGeo.attributes.position.needsUpdate=true}
    for(const f of smoke){const u=(t*.22+f.ph)%1;f.m.position.set(f.sx+u*.6+Math.sin(u*6+f.ph*9)*.08,f.sy+u*2.2,f.sz-u*.2);f.m.scale.setScalar(.12+u*.4);f.m.material.opacity=Math.sin(u*Math.PI)*.38}
    {const px=P.x/16,pz=P.y/16;if(P.moving&&Math.hypot(px-lastX,pz-lastZ)>.42&&at(Math.floor(px),Math.floor(pz))!==T.WATER){
      const a=[0,1,2,3][P.dir]*0,dx=px-lastX,dz=pz-lastZ,l=Math.hypot(dx,dz)||1,e=prints[pi++%prints.length];side=-side;
      e.m.position.set(px+(-dz/l)*.12*side,heightAt(px,pz)+.025,pz+(dx/l)*.12*side);e.m.rotation.z=Math.atan2(dx,dz);e.m.visible=true;e.born=t;lastX=px;lastZ=pz}
      else if(!P.moving&&Math.hypot(px-lastX,pz-lastZ)>3){lastX=px;lastZ=pz}}
    for(const e of prints){const age=t-e.born,o=age<0||age>7?0:Math.min(1,age*6)*(1-age/7)*.55;e.m.material.opacity=o;if(age>7)e.m.visible=false}
    for(const g of glints)g.m.scale.setScalar(Math.max(0,Math.sin(t*g.sp+g.ph))**3*.09);
    for(const m of mists)m.m.position.x=m.x+Math.sin(t*.07+m.ph)*3;
    foamMat.opacity=.32+Math.sin(t*1.3)*.1;
    for(const f of fires){const k=1+Math.sin(t*14+f.ph)*.12+Math.sin(t*23+f.ph)*.08;f.fl.scale.set(k,.9+k*.15,k);f.lt.intensity=2+Math.sin(t*11+f.ph)*.5}
    for(const d of nodes){const n=d.n,u=(S.nodes[n.id]||0)>=n.max;d.full.visible=!u;d.used.visible=u;if(d.spark){d.spark.visible=!u&&Math.floor(t*2.5+n.tx)%3===0;d.spark.rotation.y=t*4}}
    gate.visible=!S.flags.iceOpen;boat.position.y=-.62+Math.sin(t*1.6)*.05;boat.rotation.z=Math.sin(t*1.1)*.025;
    floes.forEach((f,i)=>f.position.y=-1.61+Math.sin(t*1.1+i)*.03)}};
}
