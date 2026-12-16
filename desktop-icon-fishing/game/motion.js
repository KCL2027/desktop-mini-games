// Coordinates are in the 1670 × 941 lake painting. All poses use the same contact points.
'use strict';
const Motion = (() => {
  const {min,max,sin,cos,sqrt,hypot,atan2,PI} = Math;
  const rad=PI/180, tau=2*PI;
  const add=([x,y],[a,b])=>[x+a,y+b], sub=([x,y],[a,b])=>[x-a,y-b];
  const mul=([x,y],n)=>[x*n,y*n], len=([x,y])=>hypot(x,y);
  const rot=([x,y],r)=>[x*cos(r)-y*sin(r),y*cos(r)+x*sin(r)];
  const ortho=([x,y])=>[y,-x], unit=p=>mul(p,1/max(.001,len(p)));
  const clamp=x=>max(0,min(1,x));
  function ease(a,b,t){const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
  const span=(t,a,b,c,d)=>ease(a,b,t)*(1-ease(c,d,t));
  const mix=([x,y],[a,b],u,h=0)=>[x+(a-x)*u,y+(b-y)*u-4*h*u*(1-u)];
  // time, hip offsets, torso and head pitch, grip reach and height, rod elevation and load
  const start=[0,0,0,-14,-2,85,6,28,11];
  const cast=[start,
    [.10,3,-5,-4,0,66,-20,59,5],
    [.208,7,-12,9,6,58,-70,111,-12],
    [.30,3,-11,1,0,66,-77,76,-22],
    [.43,-6,-3,-23,-8,113,-18,28,-17],
    [.54,-9,0,-29,-10,118,8,11,18],
    [.69,-7,0,-25,-6,116,10,19,3],
    [.93,-1,0,-18,-5,99,9,20,12],
    [1.3,0,0,-16,-5,90,9,22,9],
    [2.10,0,0,-18,-8,94,11,21,9],
    [2.41,-5,-3,-25,-11,102,17,17,14],
    [2.52,-4,-5,-19,-7,110,-4,28,29],
    [2.79,6,-14,12,7,87,-64,66,78],
    [2.96,7,-9,8,7,101,-46,59,74],
    [3.17,-7,-14,-12,0,117,-5,37,57],
    [3.4,-27,-24,-32,-8,127,3,16,39]];
  const land=[...cast.slice(-2),
    [3.65,-34,-32,-42,-12,124,5,12,28],
    [3.89,-15,-22,-20,-6,116,-3,39,56],
    [4.29,7,-9,13,7,92,-61,67,86],
    [4.46,6,-8,11,5,92,-55,63,79],
    [4.92,-2,-2,-15,-9,105,0,33,50],
    [5.25,-17,-12,-31,-15,107,17,18,35],
    [5.54,-53,-17,-43,-20,94,-39,55,74],
    [5.97,-87,-51,-55,-22,120,-29,74,108],
    [6.27,-94,-56,-58,-25,123,-33,79,115],
    [6.51,-77,-40,-45,-21,115,-31,63,80],
    [6.82,-11,-4,-12,-15,98,5,30,8],
    [7.04,0,0,-6,-13,102,43,2,6],
    [7.36,1,-6,2,7,102,43,2,6],
    [7.48,0,0,-7,-5,102,43,2,6],
    [7.72,-8,0,-29,-16,97,13,16,9],
    [7.86,-3,0,-21,-9,89,9,23,10], [8,...start.slice(1)]];
  const lose=[...cast.slice(-2),
    [3.47,-27,-24,-32,-8,130,3,25,-13],
    [3.57,-14,-16,-19,0,114,-22,44,10],
    [3.82,6,-4,14,11,62,-65,75,-7],
    [4.11,4,0,4,3,83,-15,48,9],
    [4.63,-1,0,-12,-9,92,8,30,8],
    [5.04,-3,0,-25,-21,103,24,18,7],
    [5.54,-2,0,-16,-13,96,15,26,7],
    [5.92,0,0,-12,-8,93,12,25,8],
    [6.58,0,0,-19,-18,99,17,20,9],
    [7.2,0,0,-26,-24,102,22,16,8], [8,...start.slice(1)]];
  const tangent=(a,b)=>a*b<=0?0:2*a*b/(a+b);
  // Monotone Hermite segments avoid overshoot when the direction changes.
  function stance(t,lost) {
    const k=t<3.4?cast:lost?lose:land;
    let i=0;
    while(i<k.length-2 && k[i+1][0]<t)++i;
    const a=k[max(0,i-1)],b=k[i],c=k[i+1],d=k[min(i+2,k.length-1)];
    const h=c[0]-b[0],u=clamp((t-b[0])/h),s=1-u;
    return b.map((v,j)=>{
      const m=(c[j]-v)/h;
      const p=tangent((v-a[j])/max(.001,b[0]-a[0]),m);
      const q=tangent(m,(d[j]-c[j])/max(.001,d[0]-c[0]));
      return v+(c[j]-v)*u*u*(3-2*u)+h*s*u*(s*p-u*q);
    });
  }
  // Two-bone limb solved from the shoulder and the actual equipment anchor.
  function joint(a,b,upper,lower,side=1){
    const v=sub(b,a),l=max(1,len(v)),proj=max(0,min(l,(upper*upper-lower*lower+l*l)/(2*l)));
    return add(add(a,mul(v,proj/l)),mul(ortho(v),side*sqrt(max(0,upper*upper-proj*proj))/l));
  }
  function legs(hip,t,lost){
    // The near boot takes one step BEFORE moving the hips. The back boot braces beside the box.
    const step=lost?0:span(t,5.51,5.96,6.58,7.02);
    const lift=sin(PI*step);
    const foot=[1197-80*step,754+4*step-lift*24];
    const back=[1272,724];
    const nearHip=add(hip,[-10,4]), farHip=add(hip,[3,-10]);
    const front=joint(nearHip,foot,127,135,-1);
    const rear=joint(farHip,back,120,118,-1);
    return [
      {hip:farHip,knee:rear,ankle:back,lift:0,angle:0},
      {hip:nearHip,knee:front,ankle:foot,lift,angle:lift*(t<6?1:-1)*.12}
    ];
  }
  // Fixed lengths in the seated character's model space. Depth is signed towards
  // the camera. Only the projection changes when an elbow moves out of plane.
  const armSize={upper:80,lower:65,palm:16};
  function armModel(near,open,reach){
    const k=near?1:.96;
    const upperZ=near?18+10*open-7*reach:-18+6*reach;
    const lowerZ=near?-21+48*open+15*reach:18-5*reach;
    const upper=sqrt(armSize.upper**2-upperZ**2)*k;
    const lower=sqrt(armSize.lower**2-lowerZ**2)*k;
    return {k,upperZ,lowerZ,upper,lower,palm:armSize.palm*k};
  }
  function arm(a,contact,model,bend){
    const {upper,lower,palm}=model;
    // The wrist can turn while keeping the palm on the grip. Solve the triangle
    // elbow–wrist–grip first, then place the elbow from the shoulder.
    const reach=hypot(lower+palm*cos(bend),palm*sin(bend));
    const elbow=joint(a,contact,upper,reach);
    const v=sub(elbow,contact);
    const forward=atan2(v[1],v[0])-atan2(palm*sin(bend),lower+palm*cos(bend));
    const handAngle=forward+bend;
    const wrist=add(contact,rot([palm,0],handAngle));
    return {...model,shoulder:a,elbow,wrist,contact,handAngle};
  }
  const sweep=w=>[528+164*sin(w*1.30),515+41*cos(w*1.30)];
  const freeFish=w=>[474+154*sin(w*.62-.26),557+40*cos(w*.91)];
  function solve(t,lost,w,aim,from,active,target){
    const [,x,y,lean,neckPitch,reach,lift,angle,bend]=stance(t,lost);
    const breathe=sin(w*2.5)*(1-span(t,0,.1,7.75,8)+span(t,.9,1.2,2.15,2.43));
    const rise=max(span(t,3.1,3.42,3.68,4),lost?0:span(t,5.25,5.52,6.51,6.84));
    const hip=[1379+x,644+y*(.14+.86*rise)],body=(lean+.55*breathe)*rad,head=(neckPitch+.6*breathe)*rad;
    const local=p=>add(hip,rot(p,body));
    const neck=local([-5,-134]),shoulder=local([-22,-97]),far=local([-5,-107]);
    const reachPlane=lost?0:span(t,5.22,5.46,7.74,7.98);
    const power=span(t,2.53,3.08,3.75,4.19)+span(t,5.35,5.84,6.55,6.95);
    const inner=armModel(false,0,power);
    const feet=legs(hip,t,lost);
    const put=lost?0:span(t,6.73,7.04,7.45,7.71);
    // Lay the rod further back across the lap while the near hand lifts the net.
    const grip=mix(add(local([-18,-105]),[-reach-5,lift-17+1.6*breathe]),[1281,581],put);
    const pitch=(angle+1.2*breathe)*rad,load=bend*rad;
    const rod=[grip],projection=1-.457*ease(30,83,angle);
    for(let i=1;i<=40;i++) {
      const u=(i-.5)/40,a=pitch-load*u*u;
      rod[i]=add(rod[i-1],[-cos(a)*15.6,-sin(a)*projection*15.6]);
    }
    const tip=rod[40],dir=unit(sub(rod[1],grip));
    const reel=add(grip,add(mul(dir,25),mul(ortho(dir),29)));
    const crank=(lost?0:ease(4.29,5.24,t)*tau*2)+ease(.7,1.15,t)*tau;
    const knob=add(reel,[10*cos(crank),11*sin(crank)]);
    const smile=lost?0:span(t,6.87,7.04,7.55,7.7);
    const celebrate=lost?0:span(t,7.035,7.235,7.42,7.6);
    const right=mix(grip,add(far,[-96,-56+8*sin(28*t)]),celebrate);
    const pass=lost?0:span(t,5.46,6.17,6.32,6.95),show=lost?0:span(t,6.32,6.95,7.39,7.70);
    const clear=lost?0:span(t,5.46,5.69,5.72,6.09);
    const net=[1250-133*pass-29*show-28*clear,694-33*pass-134*show-49*clear];
    const netAngle=(-32+7*pass+30*show+18*clear)*rad,hoop=add(net,rot([-169,0],netAngle));
    const free=add(shoulder,[-106,51]);
    const send=span(t,.04,.23,.65,.94),letGo=span(t,3,3.4,3.76,4.24);
    let left=mix(knob,add(shoulder,[-78,22]),send);
    left=mix(left,add(shoulder,[-108,31]),letGo);
    const scratch=lost?span(t,5.01,5.56,6.43,6.98):0;
    const open=max(span(t,.12,.24,.65,.81),span(t,3.06,3.24,3.9,4.13),lost?span(t,4.6,4.9,6.94,7.42):0);
    if(lost){
      left=mix(left,free,span(t,4.28,4.87,6.91,7.57));
      left=mix(left,add(neck,[-14+3*sin(23*t),-14+3*cos(23*t)]),scratch);
    } else left=mix(left,net,span(t,5.21,5.46,7.71,7.99));
    const outer=armModel(true,open,reachPlane);
    // Bring both hands and the reel towards the angler instead of scaling either arm.
    const follow=span(t,.70,.94,3.00,3.38)+span(t,3.76,4.24,5.21,5.46);
    for(const [anchor,target,model] of [[shoulder,left,outer],[far,right,inner]]){
      const v=sub(target,anchor);
      const excess=len(v)-(model.upper+model.lower+model.palm-4);
      if(excess<=0)continue;
      const shift=mul(unit(v),excess);
      for(const p of [...rod,reel,knob,right,left]){p[0]-=shift[0];p[1]-=shift[1]}
    }
    const rodAngle=atan2(-dir[1],-dir[0]);
    const innerBend=(-32+22*ease(20,105,rodAngle/rad))*(1-celebrate)*rad;
    const outerBend=(6*follow-8*reachPlane+4*scratch)*rad;
    const farArm=arm(far,right,inner,innerBend),nearArm=arm(shoulder,left,outer,outerBend);
    const nearElbow=nearArm.elbow,farElbow=farArm.elbow;
    const bob=mix(add(tip,[-27+9*sin(w*3),104+3*sin(w*4)]),aim,clamp((t-.3)/.35),136);
    bob[1]+=ease(.66,.8,t)*(3*sin(w*5.4)+9*span(t,1.42,1.54,1.56,1.7)
      +14*span(t,1.8,1.9,1.94,2.07)+45*ease(2.25,2.43,t));
    const scale=target?Fishery.size(target):1;
    const approach=target&&from[0]>aim[0]?-1:1;
    const away=[265,485],turn=add(aim,[-64,15]),bite=add(aim,[-87*scale*approach,16]);
    let fish=mix(from,bite,ease(0,2.48,t),-28),alpha=1,face=1-2*span(t,2.56,2.87,3.49,3.86);
    if(target){
      const enter=ease(0,.44,t);
      face=(1-enter)*target.face+enter*(approach<0?-1+2*ease(3.49,3.86,t):face);
      alpha=target.alpha+(1-target.alpha)*enter;
    }
    fish[1]+=sin(w*3.7)*6*span(t,.15,.6,2.35,2.5);
    if(t>2.48)fish=mix(bite,turn,ease(2.48,2.76,t),25);
    if(t>2.76)fish=mix(turn,away,ease(2.76,3.65,t),52);
    if(lost && t>3.4){
      const off=mix(turn,away,ease(2.76,3.65,3.4),52);
      fish=mix(off,[32,650],clamp((t-3.4)/1.35),63);
      face=-1;alpha=1-ease(3.61,4.49,t);
      if(t>5.8){fish=freeFish(w);face=1;alpha=ease(5.8,7.72,t)}
    }else if(!lost){
      if(t>=3.65)fish=mix(away,[892,682],ease(3.65,5.98,t),31);
      if(t>=5.98)fish=mix([892,682],add(hoop,[0,-7]),ease(5.98,6.32,t),19);
      alpha=1-ease(7.43,7.78,t);
      if(t>7.78){fish=freeFish(w);alpha=ease(7.78,8,t)}
    }
    fish[1]+=3*sin(w*14)*span(t,2.54,2.8,5.8,6.23);
    if(!active)fish=freeFish(w);
    const mouthOffset=96*scale*(1-.3*span(t,6.06,6.43,7.78,7.79));
    return {t,lost,w,aim,active,hip,feet,body,head,neck,shoulder,far,nearElbow,farElbow,nearArm,farArm,open,grip,dir,rod,tip,reel,crank,knob,smile,
      right,left,net,netAngle,hoop,bob,fish,alpha,face,mouth:add(fish,[mouthOffset*face,-3])};
  }
  return {add,sub,mul,len,rot,ortho,unit,mix,clamp,ease,span,rad,tau,joint,sweep,freeFish,solve};
})();
