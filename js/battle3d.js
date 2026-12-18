// 광장 전투(연습 전투·레이드 1~3단계)의 3D 그리기. 판정·이동·보상은 index.html 의 BT 가 그대로 계산하고, 여기서는 BT 의 목록을 읽어 그리기만 한다.
// 2D 에서 몸통 높이(발 위 6px)로 맞는 투사체는, 3D 에서는 실제로 맞는 발 위치(y+6)에 그려서 보이는 곳과 맞는 곳이 같게 한다.
import * as THREE from "three";

export function makeBattle3(plzScene,{M,part,eyes,BOX,SPH,BALL,CONE,CYL}){
  const root=new THREE.Group();plzScene.add(root);
  const DISC=new THREE.CircleGeometry(1,40).rotateX(-Math.PI/2),RING=new THREE.RingGeometry(.9,1,48).rotateX(-Math.PI/2),
    PLANE=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),TRI=new THREE.CircleGeometry(1,3).rotateX(-Math.PI/2),
    HOOP=new THREE.TorusGeometry(1,.035,8,56).rotateX(Math.PI/2);
  // 바닥 표시는 조명·시간대의 영향을 받지 않아 밤에도 또렷하다
  const flat=(m,color,opacity=1,extra)=>{const mt=new THREE.MeshBasicMaterial(Object.assign({color,transparent:true,opacity,depthWrite:false,fog:false,side:THREE.DoubleSide},extra));m.own.push(mt);return mt};
  const mesh=(p,geo,mat,order=0)=>{const x=new THREE.Mesh(geo,mat);x.renderOrder=order;p.add(x);return x};
  const model=()=>({g:new THREE.Group(),own:[]});
  const ball=(p,mat,pos,s)=>part(p,SPH,mat,pos,[s,s,s],false);
  const glow=(c,e)=>M(c,{emissive:e||c});
  const white=M("#ffffff",{emissive:"#cccccc"});
  // 목록의 항목마다 모형 하나: 새 항목은 만들고, 사라진 항목은 지운다
  function pool(make){const live=new Map();let tick=0;
    return(list,upd)=>{tick++;
      for(const o of list){let e=live.get(o);if(!e){e={m:make(o)};live.set(o,e);root.add(e.m.g)}e.tick=tick;upd(e.m,o)}
      for(const[o,e]of live)if(e.tick!==tick){root.remove(e.m.g);for(const mt of e.m.own)mt.dispose();live.delete(o)}}}

  // ----- 몬스터 -----
  const mons=pool(o=>{const m=model(),b=new THREE.Group();m.g.add(b);m.body=b;
    const sh=mesh(m.g,DISC,flat(m,"#000000",.22));sh.position.y=.02;sh.scale.setScalar(o.k==="e"?.62:o.k==="w"?.26:.38);
    if(o.k==="s"){part(b,SPH,"#76b9db",[0,.34,0],[.42,.34,.42]);part(b,SPH,"#a9e5f3",[-.06,.44,.05],[.3,.24,.3],false);eyes(b,.38,.38,.13);part(b,BOX,"#31506a",[0,.24,.41],[.12,.04,.04],false);for(const x of[-.44,.44])ball(b,M("#c8f3ff"),[x,.16,.1],.09)}
    else if(o.k==="w"){part(b,SPH,"#ffe39a",[0,.55,0],[.24,.28,.24]);const c=part(b,CONE,"#f2b85d",[0,.92,-.04],[.16,.38,.16],false);c.rotation.x=-.35;eyes(b,.56,.22,.09);for(let i=1;i<=3;i++)ball(b,M("#fff0c2",{transparent:true,opacity:.75-i*.17}),[0,.45-i*.08,-.2*i],.14-i*.025)}
    else{part(b,SPH,"#ce8050",[0,.55,0],[.66,.56,.62]);for(const x of[-.52,.52])part(b,SPH,"#a64e37",[x,.46,.12],[.24,.24,.24]);eyes(b,.62,.58,.2);part(b,BOX,"#593124",[0,.36,.6],[.34,.08,.06],false);
      for(const x of[-.4,.4]){const h=part(b,CONE,"#fff0c2",[x,1.05,0],[.14,.42,.14]);h.rotation.z=-x*1.1}
      part(b,CYL,"#ffd85c",[0,1.14,0],[.24,.12,.24]);for(let i=0;i<5;i++){const a=i/5*6.283;part(b,CONE,glow("#ffd85c","#7a5a10"),[Math.cos(a)*.2,1.29,Math.sin(a)*.2],[.06,.18,.06],false)}}
    m.skin=b.children.filter(c=>c.isMesh).map(c=>[c,c.material]);
    const r=o.k==="e"?.82:o.k==="w"?.4:.55;m.ice=mesh(m.g,BOX,flat(m,"#aee2ff",.45),4);m.ice.scale.set(r*1.6,r*1.7,r*1.6);m.ice.position.y=r*.85;m.ice.rotation.y=o.ph;return m});
  const monUp=(m,o)=>{m.g.position.set(o.x/16,0,o.y/16);m.body.rotation.y=Math.atan2(P.x-o.x,P.y-o.y);
    const frz=BT.raidMode&&BT.iceOn;m.ice.visible=frz;m.body.position.y=frz?0:Math.abs(Math.sin(BT.t*(o.k==="w"?9:6)+o.ph))*(o.k==="e"?.08:.14);
    const hit=o.hit>0;if(m.wasHit!==hit){m.wasHit=hit;for(const[c,mt]of m.skin)c.material=hit?white:mt}};

  // ----- 골렘 장판·1단계 응축 폭발 -----
  const R_=BT_CFG.hzR/16;
  const haz=pool(o=>{const m=model();
    m.dark=mesh(m.g,DISC,flat(m,"#19162a",.3),1);m.dark.position.y=.02;m.dark.scale.setScalar(R_);
    m.fill=mesh(m.g,DISC,flat(m,"#ff4c34",.3),2);m.fill.position.y=.03;
    m.ring=mesh(m.g,RING,flat(m,"#ff684f"),3);m.ring.position.y=.045;
    m.mark=new THREE.Group();m.g.add(m.mark);const mk=flat(m,"#fff5d4",.95);mesh(m.mark,BOX,mk,3).scale.set(.1,.34,.1);m.mark.children[0].position.y=.38;mesh(m.mark,BOX,mk,3).scale.set(.1,.1,.1);m.mark.children[1].position.y=.1;
    m.burst=new THREE.Group();m.g.add(m.burst);const bm=flat(m,"#ffffff",.9);m.bm=bm;
    for(let i=0;i<9;i++){const a=i/8*6.283,x=mesh(m.burst,BALL,bm,4),r=i<8?R_*.7:0;x.position.set(Math.cos(a)*r,0,Math.sin(a)*r);x.userData.k=i}
    if(o.ch){const b=m.blob=new THREE.Group();m.g.add(b);part(b,SPH,M("#96d7f5",{transparent:true,opacity:.92,emissive:"#255a70"}),[0,0,0],[1,.9,1],false);eyes(b,.1,.92,.34)}
    return m});
  const hazUp=(m,o)=>{const C=BT_CFG,warn=o.t<C.hzWarn,p=clamp(o.t/C.hzWarn,0,1),blink=Math.floor(o.t*8)%2,q=clamp((o.t-C.hzWarn)/C.hzBurst,0,1);
    m.g.position.set(o.x/16,0,o.y/16);const hs=(o.r||C.hzR)/C.hzR;m.g.scale.set(hs,1,hs);
    m.dark.visible=m.mark.visible=warn;m.ring.visible=warn;
    m.ring.scale.setScalar(R_+.1+Math.sin(BT.t*8)*.05);m.ring.material.color.set(blink?"#fff0a0":"#ff684f");
    m.fill.scale.setScalar(Math.max(.01,warn?R_*p:R_));m.fill.material.color.set(warn?"#ff4c34":o.t<C.hzWarn+C.hzBurst?"#ffd08a":"#ffffff");m.fill.material.opacity=warn?.18+.32*p:o.t<C.hzWarn+C.hzBurst?.95-.4*q:.18;
    m.mark.scale.setScalar(.8+.5*p);
    m.burst.visible=!warn&&o.t<C.hzWarn+C.hzBurst;
    if(m.burst.visible){m.bm.opacity=.9*(1-q*.8);for(const b of m.burst.children){const k=b.userData.k;b.position.y=.2+q*(.6+(k%3)*.35)+(k===8?.5:0);b.scale.setScalar((k===8?.55:.28)*(1+q*.6))}}
    if(m.blob){m.blob.visible=warn;const s=.16+.3*p;m.blob.scale.setScalar(s);m.blob.position.set(Math.sin(o.t*40)*p*.08,.2+s,0)}};

  // ----- 2단계 교차 분사 띠 -----
  const bands=pool(o=>{const m=model(),h=o.axis==="h",len=(h?PW:PH)-2,w=o.half*2/16;
    m.h=h;m.len=len;m.w=w;
    m.area=mesh(m.g,PLANE,flat(m,"#ff4632",.3),1);m.area.position.y=.016;m.area.scale.set(h?len:w,1,h?w:len);
    m.core=mesh(m.g,PLANE,flat(m,"#ffbe6e",.9),2);m.core.position.y=.03;m.core.scale.set(h?len:w*.55,1,h?w*.55:len);
    const em=m.em=flat(m,"#ffeba0",.95);
    for(const s of[-1,1]){const e=mesh(m.g,PLANE,em,3);e.position.set(h?0:s*(w/2-.05),.04,h?s*(w/2-.05):0);e.scale.set(h?len:.1,1,h?.1:len)}
    const am=flat(m,"#fff8d6",.9);m.arrows=[...Array(Math.ceil(len/2)+1)].map(()=>{const a=mesh(m.g,TRI,am,3);a.scale.setScalar(Math.min(.34,w*.24));a.rotation.y=h?(o.dir>0?0:Math.PI):(o.dir>0?-Math.PI/2:Math.PI/2);return a});
    m.puffs=new THREE.Group();m.g.add(m.puffs);const pm=flat(m,"#ffffff",.75);for(let i=0;i<Math.ceil(len/1.3);i++)mesh(m.puffs,BALL,pm,4);
    const lm=flat(m,"#fff3aa",.9);m.lid=mesh(m.g,SPH,lm,4);
    return m});
  const bandUp=(m,o)=>{const h=m.h,mid=(h?PW:PH)/2,pos=o.pos/16,warn=o.t<o.warn,fire=!warn&&o.t<o.warn+o.burst,pr=clamp(o.t/o.warn,0,1),blink=Math.floor(o.t*(pr>.7?12:6))%2;
    m.g.position.set(h?mid:pos,0,h?pos:mid);
    m.area.material.color.set(warn?(blink?"#ff9632":"#ff4632"):"#ffffff");m.area.material.opacity=warn?.2+.28*pr:fire?.92:.18;
    m.core.visible=fire;m.em.color.set(blink?"#ffeba0":"#ff6046");
    const off=((o.t*70*o.dir)%32+32)%32;
    m.arrows.forEach((a,i)=>{const q=i*32+off;a.visible=warn&&q<=m.len*16;const d=q/16-m.len/2;a.position.set(h?d:0,.045,h?0:d)});
    m.puffs.visible=fire;if(fire)m.puffs.children.forEach((p,i)=>{const d=((i*1.3+o.t*14*o.dir)%m.len+m.len)%m.len-m.len/2,s=.2+((i*7)%5)*.06;p.scale.setScalar(s);p.position.set(h?d:((i%3)-1)*m.w*.22,.35+((i*3)%4)*.12,h?((i%3)-1)*m.w*.22:d)});
    m.lid.visible=warn&&!!o.fired;if(m.lid.visible){const[tx,ty]=btP2LidTarget(o);m.lid.position.set(tx/16-m.g.position.x,.14,ty/16-m.g.position.z);m.lid.scale.setScalar(.2+(Math.floor(BT.t*10)%2)*.07)}};

  // ----- 골렘의 투사체 -----
  const shots=pool(o=>{const m=model(),b=new THREE.Group();m.g.add(b);m.body=b;
    const sh=m.sh=mesh(m.g,DISC,flat(m,o.k===undefined?"#2a1c30":o.c,o.k===undefined?.3:.5),2);sh.position.y=.025;sh.scale.setScalar((o.r||6)/16);
    if(o.kind==="steam"){ball(b,M("#d9f8ff",{emissive:"#4a90b0"}),[0,0,0],.34);for(let i=1;i<=3;i++)m["t"+i]=ball(b,M("#97def8",{transparent:true,opacity:.7-i*.15,emissive:"#336a80"}),[0,0,-i*.28],.3-i*.05)}
    else if(o.kind==="lid"){const l=m.lid=new THREE.Group();b.add(l);part(l,CYL,"#8592ae",[0,0,0],[.7,.14,.7]);part(l,SPH,"#d5def2",[0,.06,0],[.52,.18,.52]);part(l,BOX,"#6c7592",[0,.28,0],[.14,.2,.14]);part(l,SPH,glow("#fff0a8","#8a7a20"),[0,.42,0],[.1,.1,.1],false);part(l,BOX,"#302a3b",[.52,.08,0],[.28,.08,.14])}
    else if(o.k===undefined){ball(b,glow("#ff8a3a","#a84010"),[0,0,0],.2);ball(b,glow("#ffe0a0","#c89040"),[0,.08,.08],.1)}
    else{const mt=glow(o.c,o.k===2?"#8a6a00":o.k===1?"#701818":"#123a70");
      if(o.k===0)ball(b,mt,[0,0,0],.25);
      else if(o.k===1){const c=part(b,BOX,mt,[0,0,0],[.4,.4,.4],false);c.rotation.set(.4,.6,0)}
      else{part(b,BOX,mt,[0,0,0],[.66,.18,.18],false);part(b,BOX,mt,[0,0,0],[.18,.66,.18],false);part(b,BOX,mt,[0,0,0],[.18,.18,.66],false)}}
    return m});
  const shotUp=(m,o)=>{const x=o.x/16;
    if(o.targetX!==undefined){   // 솥에서 표식까지 포물선으로 날아가 표식에 떨어진다
      const gx=BT_GOLEM[0],gy=BT_GOLEM[1]-7,all=Math.hypot(o.targetX-gx,o.targetY-gy)||1,p=clamp(1-Math.hypot(o.targetX-o.x,o.targetY-o.y)/all,0,1),z=(o.y+6*(1-p))/16;
      m.g.position.set(x,0,z);m.body.position.y=2.5*(1-p)+.4*p+Math.sin(p*Math.PI)*1.1;m.sh.scale.setScalar((o.r/16)*(.5+.5*p));
      m.body.rotation.y=Math.atan2(o.vx,o.vy);if(m.lid){m.lid.rotation.y=o.spin||0;m.lid.rotation.z=Math.sin((o.spin||0)*2)*.25}
    }else{m.g.position.set(x,0,(o.y+6)/16);m.body.position.y=.55;
      if(o.k===undefined)m.body.scale.setScalar(1+Math.sin(BT.t*14+o.x)*.08);else m.body.rotation.y=BT.t*(o.k===2?5:3)}};

  // ----- 거품탄·드롭·입자 -----
  const bolts=pool(()=>{const m=model();ball(m.g,glow("#e8fbff","#7fd0ea"),[0,0,0],.14);m.tail=ball(m.g,M("#a0e1ff",{transparent:true,opacity:.65,emissive:"#336a80"}),[0,0,0],.1);return m});
  const boltUp=(m,o)=>{m.g.position.set(o.x/16,.62,(o.y+6)/16);m.tail.position.set(-o.vx*.02/16*1.4,0,-o.vy*.02/16*1.4)};
  const drops=pool(o=>{const m=model(),b=new THREE.Group();m.g.add(b);m.body=b;
    const sh=mesh(m.g,DISC,flat(m,"#000000",.2));sh.position.y=.02;sh.scale.setScalar(.22);
    if(o.k==="sol"){part(b,BOX,glow("#ffd84a","#8a6a00"),[0,0,0],[.3,.3,.3],false);part(b,BOX,"#fff3c4",[0,.17,0],[.18,.05,.18],false)}
    else{ball(b,M("#a0e1ff",{transparent:true,opacity:.9,emissive:"#2f6a90"}),[0,0,0],.2);ball(b,white,[-.06,.08,.12],.05)}
    return m});
  const dropUp=(m,o)=>{m.g.position.set(o.x/16,0,(o.y+4)/16);m.body.position.y=.38+Math.sin(o.t*5)*.1;m.body.rotation.y=o.t*2.4};
  // 2D 입자의 세로 움직임(y)은 3D 의 높이로 바꾼다
  const bits=pool(o=>{const m=model();m.y0=o.y;m.mt=flat(m,o.dust?"#ffffff":"#aae1ff",1);mesh(m.g,BALL,m.mt,4).scale.setScalar(o.dust?.13:.09);return m});
  const bitUp=(m,o)=>{if(o.dust){m.g.position.set(o.x/16,.1+o.t*.8,o.y/16);m.mt.opacity=clamp(.65-o.t*1.7,0,1)}else{m.g.position.set(o.x/16,clamp(.45+(m.y0-o.y)/16,.05,4),(m.y0+4)/16);m.mt.opacity=clamp(1-o.t*2,0,1)}};

  // ----- 골렘 둘레: 3단계 예고 색 고리, 발사 동작, 위험 구역 -----
  const tell=new THREE.Mesh(HOOP,new THREE.MeshBasicMaterial({color:"#ffffff",fog:false}));plzScene.add(tell);
  const auraM=new THREE.MeshBasicMaterial({color:"#ffffff",transparent:true,opacity:.2,depthWrite:false,fog:false,blending:THREE.AdditiveBlending});
  const aura=mesh(plzScene,DISC,auraM,1);aura.position.set(24,.02,13);aura.scale.setScalar(2.6);
  const dangerM=new THREE.MeshBasicMaterial({color:"#ff4632",transparent:true,opacity:.4,depthWrite:false,fog:false});
  const danger=new THREE.Group();danger.position.set(24,.035,13);plzScene.add(danger);
  for(let i=0;i<18;i++){const a=i/18*6.283,s=mesh(danger,PLANE,dangerM,2);s.position.set(Math.cos(a)*3.1,0,Math.sin(a)*3.1);s.rotation.y=Math.PI/2-a;s.scale.set(.55,1,.14)}
  const spout=new THREE.Group();spout.position.set(24,0,12.5);plzScene.add(spout);
  const spoutM=new THREE.MeshLambertMaterial({color:"#d2f6ff",transparent:true,opacity:.8,emissive:"#4a7a8a"});
  for(let i=0;i<5;i++)part(spout,BALL,spoutM,[0,0,0],[.3,.3,.3],false);

  // 얼음 폭탄으로 멈춘 솥: 둘레의 얼음 결정
  const crystals=new THREE.Group();crystals.position.set(24,0,13);plzScene.add(crystals);
  const iceM=new THREE.MeshLambertMaterial({color:"#c4ecff",emissive:"#3f7ea8",transparent:true,opacity:.86});
  for(let i=0;i<16;i++){const a=i/16*6.283,h=.5+(i*7%5)*.17,x=part(crystals,CONE,iceM,[Math.cos(a)*2.35,h/2,Math.sin(a)*1.8],[.22,h,.22],false);x.rotation.z=-Math.cos(a)*.35;x.rotation.x=Math.sin(a)*.35}

  // ----- 클리어 폭죽: 솥의 정령이 진정되면 한동안 섬 하늘에 색색 폭죽이 터진다(연출만, 판정과 무관) -----
  const FW_N=20,FW_P=34,FW_COLS=[[1,.85,.3],[1,.45,.45],[.45,.85,1],[.6,1,.62],[.78,.62,1],[1,.7,.38]];
  const fwSprite=(()=>{const c=document.createElement("canvas");c.width=c.height=64;const x=c.getContext("2d"),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,"rgba(255,255,255,1)");g.addColorStop(.35,"rgba(255,255,255,.75)");g.addColorStop(1,"rgba(255,255,255,0)");x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
  const fwPos=new Float32Array(FW_N*FW_P*3),fwCol=new Float32Array(FW_N*FW_P*3),fwGeo=new THREE.BufferGeometry();
  fwGeo.setAttribute("position",new THREE.BufferAttribute(fwPos,3));fwGeo.setAttribute("color",new THREE.BufferAttribute(fwCol,3));
  const fwPts=new THREE.Points(fwGeo,new THREE.PointsMaterial({size:.5,map:fwSprite,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
  fwPts.frustumCulled=false;fwPts.visible=false;plzScene.add(fwPts);
  // 색종이: 클리어하는 동안 아레나 위로 천천히 떨어진다
  const CF=170,cfPos=new Float32Array(CF*3),cfCol=new Float32Array(CF*3),cfSeed=[],cfGeo=new THREE.BufferGeometry();
  for(let i=0;i<CF;i++){const c=FW_COLS[i%FW_COLS.length];cfCol.set([c[0],c[1],c[2]],i*3);cfSeed.push({x:24+(Math.random()-.5)*20,z:12+Math.random()*9,ph:Math.random(),sp:.55+Math.random()*.5,sw:Math.random()*6.28})}
  cfGeo.setAttribute("position",new THREE.BufferAttribute(cfPos,3));cfGeo.setAttribute("color",new THREE.BufferAttribute(cfCol,3));
  const cfPts=new THREE.Points(cfGeo,new THREE.PointsMaterial({size:.4,map:fwSprite,vertexColors:true,transparent:true,depthWrite:false,fog:false}));cfPts.frustumCulled=false;cfPts.visible=false;plzScene.add(cfPts);
  let cfT=0;
  const fwLight=new THREE.PointLight("#ffffff",0,22);fwLight.position.set(24,4.5,16.5);plzScene.add(fwLight);   // 터질 때마다 아레나 바닥이 그 색으로 번쩍인다
  const fw={fl:0,b:new Array(FW_N).fill(null),wonT:0,next:0,last:performance.now(),n:0};
  function fwUpdate(won){
    const now=performance.now(),dt=Math.min(.1,Math.max(0,(now-fw.last)/1000));fw.last=now;
    const shoot=(x,y,z,delay)=>{
      const v=new Float32Array(FW_P*3),R=2.6+Math.random()*1.4,c=FW_COLS[Math.random()*FW_COLS.length|0],c2=FW_COLS[Math.random()*FW_COLS.length|0];
      for(let i=0;i<FW_P;i++){const u=Math.random()*2-1,a=Math.random()*6.283,s=Math.sqrt(1-u*u),k=(i<FW_P/2?.45:.8)+Math.random()*.2;v[i*3]=Math.cos(a)*s*R*k;v[i*3+1]=u*R*k;v[i*3+2]=Math.sin(a)*s*R*k}
      fw.b[fw.n++%FW_N]={x,y,z,age:-delay,rise:delay,c,c2,v}};   // 먼저 아래에서 쏘아 올린 뒤(age<0) 터진다. 안쪽 고리는 다른 색
    if(won){fw.wonT+=dt;const T=REDUCE?6:13;
      if(fw.wonT<T){fw.next-=dt;if(fw.next<=0){fw.next=REDUCE?1.2:.4+Math.random()*.4;shoot(24+(Math.random()-.5)*15,2.6+Math.random()*2.2,15.5+Math.random()*4.5,.55)}}
      if(!REDUCE&&!fw.fin&&fw.wonT>T-2.2){fw.fin=true;for(let k=0;k<5;k++)shoot(24+(k-2)*3.4+(Math.random()-.5),3+Math.random()*2,16+Math.random()*3,.45+k*.08)}   // 마지막에 한꺼번에 터뜨린다
    }else{fw.wonT=0;fw.next=.3;fw.fin=false}
    let alive=false;
    for(let j=0;j<FW_N;j++){const b=fw.b[j];
      if(b&&(b.age+=dt)>1.9){fw.b[j]=null}
      const live=fw.b[j];
      if(live&&live.age>=0&&!live.popped){live.popped=true;fw.fl=Math.min(1.4,fw.fl+.8);fwLight.color.setRGB(live.c[0],live.c[1],live.c[2])}
      for(let i=0;i<FW_P;i++){const o=(j*FW_P+i)*3;
        if(!live){fwCol[o]=fwCol[o+1]=fwCol[o+2]=0;continue}
        alive=true;
        if(live.age<0){   // 올라가는 불꽃: 하나만 빛나며 올라간다
          if(i>0){fwCol[o]=fwCol[o+1]=fwCol[o+2]=0;continue}
          const q=1+live.age/live.rise;fwPos[o]=live.x;fwPos[o+1]=.3+(live.y-.3)*q*q*(2-q);fwPos[o+2]=live.z;fwCol[o]=1;fwCol[o+1]=.9;fwCol[o+2]=.6;continue}
        const e=(1-Math.exp(-2.6*live.age))/2.6,f=Math.pow(Math.max(0,1-live.age/1.9),1.3),cc=i<FW_P/2?live.c2:live.c;
        fwPos[o]=live.x+live.v[i*3]*e;fwPos[o+1]=live.y+live.v[i*3+1]*e-1.7*live.age*live.age;fwPos[o+2]=live.z+live.v[i*3+2]*e;
        fwCol[o]=cc[0]*f;fwCol[o+1]=cc[1]*f;fwCol[o+2]=cc[2]*f}}
    {const on=won&&fw.wonT<(REDUCE?7:15);cfPts.visible=on;
      if(on){cfT+=dt*(REDUCE?.6:1);for(let i=0;i<CF;i++){const s=cfSeed[i],t=(cfT*.16*s.sp+s.ph)%1;cfPos[i*3]=s.x+Math.sin(cfT*1.6*s.sp+s.sw)*.6;cfPos[i*3+1]=7.5-t*7.3;cfPos[i*3+2]=s.z+Math.cos(cfT*1.2+s.sw)*.5}cfGeo.attributes.position.needsUpdate=true}}
    fw.fl*=Math.exp(-5*dt);fwLight.intensity=fw.fl*(REDUCE?1.2:3.6);
    fwPts.visible=alive;if(alive){fwGeo.attributes.position.needsUpdate=true;fwGeo.attributes.color.needsUpdate=true}
  }

  // g: 광장의 골렘 모형. view3d 의 기본 동작 위에 전투·위험도 연출을 덧씌운다.
  function update(g,st,t){
    fwUpdate(st==="won");
    const on=BT.on,act=st==="p1"||st==="p2"||st==="p3",d=act?RD.danger:0,frozen=act&&NET.ok&&iceLeft()>0,rs=frozen?0:REDUCE?.3:1;
    crystals.visible=frozen;
    if(frozen){for(const s of g.steam)s.visible=false;for(const f of g.fire)f.visible=false}
    const none=[];
    mons(on?BT.mons:none,monUp);haz(on?BT.haz:none,hazUp);bands(on?BT.bands:none,bandUp);shots(on?BT.shots:none,shotUp);
    bolts(on?BT.bolts:none,boltUp);drops(on?BT.drops:none,dropUp);bits(on?BT.fx.filter(f=>f.pop||f.dust):none,bitUp);
    tell.visible=on&&!!BT.pcol&&BT.stage==="p3";
    if(tell.visible){const p=Math.floor(BT.t*10)%2;tell.position.set(BT_GOLEM[0]/16,.12,(BT_GOLEM[1]+10)/16);tell.scale.set(2.55+p*.12,2.5,1.85+p*.1);tell.material.color.set(BT.pcol)}
    const raidAtk=!frozen&&on&&BT.raidMode&&BT.stage===st&&BT.cur&&!BT.rec,pulse=raidAtk?(REDUCE?.5:.5+.5*Math.sin(t*25)):0;
    const hot=on&&!BT.raidMode&&(BT.haz.length>0||BT.wState==="fight"&&BT.wave>=2)&&!BT.win;
    g.pot.position.x=act?Math.sin(t*28)*(.5+2.4*d)*rs/16+(raidAtk?Math.sin(t*48)*2.5*rs/16:0):0;
    g.lid.rotation.z=0;if(raidAtk)g.lid.position.y=2.12+(2+3*pulse)/16;
    let eye=null;
    if(act){eye={p1:"#6fd0ea",p2:"#ff6a4a",p3:"#b58cff"}[st];
      if(raidAtk&&Math.floor(t*(REDUCE?2:8))%2)eye="#fff2a6";else if(d>.7&&Math.floor(t*(REDUCE?1:4))%2)eye="#ff4a3a"}
    if(hot&&Math.floor(t*(REDUCE?1:4))%2)eye="#ff4a3a";
    if(on&&BT.pcol)eye=BT.pcol;
    if(frozen)eye="#d8f4ff";
    if(eye)g.eyeMat.color.set(eye);
    if(raidAtk)g.arms.forEach((a,i)=>a.rotation.z=(i?1:-1)*(.55+.35*pulse));
    let rgb=null;
    if(act){let[r,gr,b]=steamRGB(d);const dv=st==="p2"&&NET.raid&&NET.ok?p2Devices(NET.raid):null;
      if(dv&&dv.pumps){r=Math.round(r*.55+140*.45);gr=Math.round(gr*.55+215*.45);b=Math.round(b*.55+255*.45)}
      if(frozen){r=190;gr=232;b=255}
      rgb=`rgb(${r},${gr},${b})`;g.steamMat.color.set(rgb);g.fire.forEach((f,i)=>f.scale.y=.45+d*.45+Math.sin(t*11+i*2)*.1)}
    aura.visible=act||st==="lobby"||st==="won";if(aura.visible){auraM.color.set(rgb||(st==="won"?"#a8ffb8":"#f0f8ff"));auraM.opacity=act?.05+.22*d:.05}
    danger.visible=act&&d>.45&&!frozen;if(danger.visible){dangerM.opacity=.25+.45*(d-.45)/.55;danger.rotation.y=REDUCE?0:t*.35;const s=1+(REDUCE?0:Math.sin(t*3)*.03);danger.scale.set(s,1,s)}
    // 솥의 발사 동작: 증기는 솥에서 솟고, 뚜껑은 튀어 오른다
    spout.visible=false;
    if(on&&BT.raidMode&&BT.bossAnimT>0){const p=clamp(BT.bossAnimT/(BT.bossAnimKind==="lid"?.72:.48),0,1);
      if(BT.bossAnimKind==="steam"){spout.visible=true;spout.children.forEach((b,i)=>{const q=1-p+i*.18;b.position.set(Math.sin(BT.t*18+i*1.7)*.18,2.8+i*.32+q*.5,0);b.scale.setScalar(.42-i*.05)})}
      else{g.lid.position.y=2.12+(1-p)*.85;g.lid.rotation.z=Math.sin(BT.t*24)*.22+(1-p)*.16}}
  }
  return{update,root};
}
