// ---------- 솥 골렘(3D): 무쇠 솥 몸통 · 뚜껑 · 노란 눈 · 배의 압력계 · 구리 팔다리 ----------
// 외부 모델 파일 없이 도형과 캔버스 질감으로만 만든다. view3d.js 와 battle3d.js 가 움직이는 부위(pot, lid, arms, open, shut, eyeMat, body)는 이름을 그대로 돌려준다.
import * as THREE from "three";
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js";

const rand=(seed=>()=>(seed=(seed*16807)%2147483647)/2147483647)(7);
function canvasTex(w,h,draw){const c=document.createElement("canvas");c.width=w;c.height=h;draw(c.getContext("2d"),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
// 금속 표면: 바탕색 위에 얼룩, 녹, 긁힌 자국, 찍힌 점
const metalTex=(base,light,dark,rust)=>canvasTex(512,512,(x,w,h)=>{
  x.fillStyle=base;x.fillRect(0,0,w,h);
  const blot=(col,n,r0,r1,a)=>{for(let i=0;i<n;i++){const px=rand()*w,py=rand()*h,r=r0+rand()*(r1-r0),g=x.createRadialGradient(px,py,0,px,py,r);
    g.addColorStop(0,col);g.addColorStop(1,"rgba(0,0,0,0)");x.globalAlpha=a;x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2)}x.globalAlpha=1};
  blot(light,100,10,60,.32);blot(dark,130,8,55,.4);if(rust){blot(rust,70,6,38,.55);blot(rust,240,2,7,.65)}
  for(let i=0;i<420;i++){const px=rand()*w,py=rand()*h,a=rand()*6.283,l=3+rand()*20;x.strokeStyle=rand()<.55?light:dark;x.globalAlpha=.18+rand()*.35;x.lineWidth=.6+rand();
    x.beginPath();x.moveTo(px,py);x.lineTo(px+Math.cos(a)*l,py+Math.sin(a)*l*.5);x.stroke()}
  for(let i=0;i<260;i++){const px=rand()*w,py=rand()*h,r=.8+rand()*2.2;x.globalAlpha=.5;x.fillStyle=dark;x.beginPath();x.arc(px,py,r,0,6.283);x.fill();x.fillStyle=light;x.beginPath();x.arc(px-r*.4,py-r*.4,r*.45,0,6.283);x.fill()}
  x.globalAlpha=1;
});
const gaugeTex=()=>canvasTex(256,256,(x)=>{
  x.fillStyle="#efe9da";x.fillRect(0,0,256,256);x.translate(128,128);
  x.strokeStyle="#d0573c";x.lineWidth=14;x.beginPath();x.arc(0,0,92,-.25,.75);x.stroke();
  x.strokeStyle="#2e2a26";for(let i=0;i<=40;i++){const a=Math.PI*.75+i/40*Math.PI*1.5,big=i%5===0;x.lineWidth=big?5:2;x.beginPath();x.moveTo(Math.cos(a)*(big?80:90),Math.sin(a)*(big?80:90));x.lineTo(Math.cos(a)*104,Math.sin(a)*104);x.stroke()}
  x.fillStyle="#2e2a26";x.font="bold 26px sans-serif";x.textAlign="center";x.textBaseline="middle";
  ["0","1","2","3","4"].forEach((n,i)=>{const a=Math.PI*.75+i/4*Math.PI*1.5;x.fillText(n,Math.cos(a)*60,Math.sin(a)*60)});
  x.font="18px sans-serif";x.fillText("atm",0,44);
});

// pot: 골렘 묶음(숨쉬기·떨림은 바깥 코드가 pot 에 적용한다), renderer: 금속 반사용 환경을 한 번 굽는 데 쓴다
export function makeGolem(pot,renderer){
  const pm=new THREE.PMREMGenerator(renderer),env=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();
  const std=(o)=>new THREE.MeshStandardMaterial(Object.assign({envMap:env,envMapIntensity:.85,metalness:.7,roughness:.46},o));
  const ironMap=metalTex("#77706a","#b9b0a4","#3f3a37","#8a4e2c"),darkMap=metalTex("#5a544f","#968d83","#2b2826","#7a4326"),copperMap=metalTex("#b5653f","#f0aa7c","#6e351f","#4d7a66");
  const body=std({map:ironMap}),dark=std({map:darkMap,roughness:.52}),copper=std({map:copperMap,metalness:.85,roughness:.32}),
    brass=std({color:"#d9a93c",metalness:.95,roughness:.24}),steel=std({color:"#b7b0a6",map:darkMap.clone(),metalness:.9,roughness:.3});
  steel.map=null;

  const mesh=(p,geo,mat,x=0,y=0,z=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;p.add(m);return m};
  const grp=(p,x=0,y=0,z=0)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);return g};
  const ball=(r,s=24)=>new THREE.SphereGeometry(r,s,Math.round(s*.7));
  const cyl=(a,b,h,s=28)=>new THREE.CylinderGeometry(a,b,h,s);
  const ring=(r,t,arc=Math.PI*2)=>new THREE.TorusGeometry(r,t,14,56,arc);
  const tube=(pts,r)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),32,r,14,false);
  const rivets=(p,n,r,y,size,mat)=>{const geo=ball(size,10);for(let i=0;i<n;i++){const a=i/n*Math.PI*2;mesh(p,geo,mat,Math.sin(a)*r,y,Math.cos(a)*r)}};

  const rig=grp(pot);rig.scale.setScalar(1.4);
  // 몸통: 옆선을 돌려 만든 둥근 솥
  const profile=[[0,.33],[.45,.34],[.74,.44],[.94,.64],[1.05,.92],[1.09,1.22],[1.08,1.55],[1.04,1.85],[.99,2.06],[.96,2.14]].map(([r,y])=>new THREE.Vector2(r,y));
  mesh(rig,new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(48),72,Math.PI),body);
  mesh(rig,ring(1.082,.028),dark,0,1.14,0).rotation.x=Math.PI/2;
  mesh(rig,ring(1.074,.014),steel,0,1.085,0).rotation.x=Math.PI/2;
  rivets(rig,20,1.095,1.19,.026,steel);
  // 뚜껑
  const lid=grp(rig,0,2.12,0);
  mesh(lid,cyl(1.07,1.05,.13,64),dark,0,.065,0);
  mesh(lid,ring(1.062,.028),steel,0,.13,0).rotation.x=Math.PI/2;mesh(lid,ring(1.052,.022),steel,0,0,0).rotation.x=Math.PI/2;
  rivets(lid,26,1.075,.065,.022,steel);
  const dome=mesh(lid,new THREE.SphereGeometry(.93,48,20,0,Math.PI*2,0,Math.PI/2),body,0,.12,0);dome.scale.y=.46;
  mesh(lid,cyl(.22,.25,.06),dark,0,.555,0);mesh(lid,cyl(.085,.1,.14),brass,0,.64,0);
  mesh(lid,ball(.22),brass,0,.75,0).scale.y=.46;mesh(lid,ring(.2,.024),brass,0,.73,0).rotation.x=Math.PI/2;
  mesh(lid,cyl(.035,.035,.14),dark,.72,.33,.34);mesh(lid,ball(.085),dark,.72,.42,.34);

  // 눈: 금속 테 + 빛나는 유리. 눈 색(eyeMat)은 상태에 따라 바깥에서 바꾼다
  const eyeGlow=canvasTex(256,128,(x,w,h)=>{x.fillStyle="#b98a3a";x.fillRect(0,0,w,h);const g=x.createRadialGradient(w*.25,h*.42,4,w*.25,h*.5,h*.62);g.addColorStop(0,"#ffffff");g.addColorStop(.55,"#fff1c8");g.addColorStop(1,"#b98a3a");x.fillStyle=g;x.fillRect(0,0,w,h)});
  const eyeMat=new THREE.MeshBasicMaterial({color:"#ffd84a",map:eyeGlow,toneMapped:false}),glint=new THREE.MeshBasicMaterial({color:"#fffdf0",transparent:true,opacity:.85});
  const shade=new THREE.MeshBasicMaterial({color:"#2a2620"}),open=grp(rig),shut=grp(rig);
  for(const s of[-1,1]){
    const x=s*.42,y=1.62,yaw=Math.asin(x/1.075),at=grp(rig,x,y,Math.cos(yaw)*1.045);at.rotation.y=yaw;
    mesh(at,cyl(.27,.29,.12,40),dark,0,0,0).rotation.x=Math.PI/2;
    mesh(at,ring(.245,.048),steel,0,0,.075);
    const o=grp(open,x,y,Math.cos(yaw)*1.045);o.rotation.y=yaw;
    mesh(o,ball(.215,32),eyeMat,0,0,.055).scale.z=.42;
    mesh(o,ball(.045,14),glint,-.07,.075,.14).scale.z=.3;
    const c=grp(shut,x,y,Math.cos(yaw)*1.045);c.rotation.y=yaw;
    mesh(c,ball(.215,32),shade,0,0,.055).scale.z=.42;mesh(c,cyl(.028,.028,.36,12),steel,0,0,.16).rotation.z=Math.PI/2;
  }
  // 배의 압력계
  const gauge=grp(rig,0,.73,.99);gauge.rotation.x=.12;
  mesh(gauge,cyl(.33,.35,.16,48),steel,0,0,0).rotation.x=Math.PI/2;
  mesh(gauge,ring(.3,.045),steel,0,0,.09);mesh(gauge,ring(.338,.022),brass,0,0,.06);
  mesh(gauge,new THREE.CircleGeometry(.275,48),new THREE.MeshBasicMaterial({map:gaugeTex()}),0,0,.085);
  const needle=grp(gauge,0,0,.1);mesh(needle,new THREE.BoxGeometry(.022,.23,.012),shade,0,.08,0);mesh(needle,new THREE.BoxGeometry(.03,.07,.012),shade,0,-.04,0);
  mesh(gauge,cyl(.038,.038,.04,20),brass,0,0,.115).rotation.x=Math.PI/2;
  mesh(gauge,cyl(.075,.09,.12,20),copper,0,-.39,-.03);

  // 양옆의 밸브 손잡이
  for(const s of[-1,1]){
    mesh(rig,cyl(.105,.105,.3),copper,s*1.14,1.72,0).rotation.z=Math.PI/2;
    mesh(rig,cyl(.14,.14,.07),dark,s*1.08,1.72,0).rotation.z=Math.PI/2;
    const cap=grp(rig,s*1.29,1.72,0);cap.rotation.z=Math.PI/2;
    mesh(cap,cyl(.21,.21,.11,32),dark);mesh(cap,ring(.19,.028),steel,0,-s*.055,0).rotation.x=Math.PI/2;mesh(cap,cyl(.085,.085,.16),steel);
  }
  // 팔: 어깨를 축으로 흔들린다
  const arms=[-1,1].map(s=>{const a=grp(rig,s*1.02,1.42,.08);
    const pts=[[0,0,0],[s*.2,-.1,.05],[s*.28,-.32,.1],[s*.27,-.52,.12]];
    mesh(a,tube(pts,.095),copper);
    const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)));
    for(const t of[.3,.62]){const m=mesh(a,ring(.1,.018),copper);m.position.copy(curve.getPointAt(t));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),curve.getTangentAt(t))}
    mesh(a,cyl(.14,.15,.13),steel,s*.27,-.56,.12);mesh(a,ring(.14,.02),dark,s*.27,-.5,.12).rotation.x=Math.PI/2;
    mesh(a,ball(.14),dark,s*.27,-.67,.12).scale.set(1,.95,.85);
    const R0=.13,ARC=Math.PI*1.4,ROT=-Math.PI*.2;   // 벌어진 쪽이 아래
    mesh(a,ring(R0,.062,ARC),dark,s*.27,-.79,.13).rotation.z=ROT;
    for(const t of[ROT,ROT+ARC])mesh(a,ball(.066,14),dark,s*.27+Math.cos(t)*R0,-.79+Math.sin(t)*R0,.13);
    return a});
  // 다리와 발
  for(const s of[-1,1]){
    mesh(rig,cyl(.11,.11,.34),copper,s*.46,.3,.05);mesh(rig,ring(.12,.025),dark,s*.46,.2,.05).rotation.x=Math.PI/2;
    mesh(rig,cyl(.15,.19,.13),dark,s*.47,.16,.06);
    const toe=mesh(rig,new THREE.SphereGeometry(.24,28,14,0,Math.PI*2,0,Math.PI/2),dark,s*.49,.035,.14);toe.scale.set(1,.65,1.25);
    mesh(rig,cyl(.245,.255,.06),steel,s*.49,.03,.14).scale.z=1.25;
  }
  // 뒤쪽 구리 배관과 바퀴
  mesh(rig,tube([[-.6,.75,-.82],[-.78,1.35,-1.02],[-.45,1.95,-1.0],[-.3,2.05,-.85]],.085),copper);
  mesh(rig,tube([[.65,.9,-.8],[.95,1.3,-.78],[.8,1.75,-.95],[.35,1.7,-1.02]],.07),copper);
  const wheel=grp(rig,0,1.3,-1.16);mesh(wheel,ring(.24,.038),brass);for(let i=0;i<3;i++)mesh(wheel,cyl(.022,.022,.46,10),brass).rotation.z=i*Math.PI/3;mesh(wheel,cyl(.06,.06,.14),dark,0,0,.05).rotation.x=Math.PI/2;
  return{lid,arms,open,shut,eyeMat,body,needle,wheel};
}
