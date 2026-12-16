'use strict';
function lakePainter(canvas,art) {
  const scene=canvas.getContext('2d',{alpha:false});
  let c=scene;
  const {min,max,abs,hypot,sin,cos,atan2,PI}=Math;
  const {add,sub,mul,len,rot,ortho,unit,mix,clamp,ease,span,rad,tau,joint,sweep}=Motion;
  const cream='#fff8d0',gold='#ffcf76',ink='#112e33';
  let r, look;
  const original={person:0,hat:0,coat:0,rod:0};
  function line(a,b,color,width=1,alpha=1) {
    c.globalAlpha=alpha;c.beginPath();c.moveTo(...a);c.lineTo(...b);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();c.globalAlpha=1;
  }
  function dot(p,size,color,opacity=1){
    c.globalAlpha=opacity;c.fillStyle=color;c.beginPath();c.arc(...p,size,0,tau);c.fill();c.globalAlpha=1;
  }
  function ring(p,x,y,color,alpha,begin=0,run=tau,size=1.5){
    if(alpha<=0)return;
    c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=size;
    c.beginPath();c.ellipse(...p,x,y,0,begin,begin+run);c.stroke();c.globalAlpha=1;
  }
  function shadow(p,x,y,opacity){
    c.save();c.translate(...p);c.scale(x,y);
    const g=c.createRadialGradient(0,0,.2,0,0,1);
    g.addColorStop(0,'rgba(10,19,28,'+opacity+')');g.addColorStop(1,'rgba(4,30,34,0)');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  // Only the atlas source rectangle changes between costume pieces. Pivots are defined in atlas pixels.
  function part(img,[x,y,w,h],pivot,at,angle,sx,sy,alpha=1) {
    c.save();c.translate(...at);c.rotate(angle);c.scale(sx,sy);c.globalAlpha=alpha;
    c.drawImage(img,x,y,w,h,x-pivot[0],y-pivot[1],w,h);c.restore();
  }
  // The far limbs have less reflected sunset light. Cache a shaded layer once.
  function shaded(img,amount) {
    const sheet=document.createElement('canvas');
    sheet.width=img.naturalWidth;sheet.height=img.naturalHeight;
    const p=sheet.getContext('2d');
    p.drawImage(img,0,0);p.globalCompositeOperation='source-atop';
    p.fillStyle='rgba(26,27,41,'+amount+')';p.fillRect(0,0,sheet.width,sheet.height);
    return sheet;
  }
  const shadePants=shaded(art.angler,.39),shadeArms=shaded(art.arms,.18),inner=shaded(art.palm,.10);
  // Trim the registration tabs of the two right-wrist sprites to overlapping,
  // feathered sockets. Square ends would poke out on the outside of a bend.
  function socket(layer,x,y,r,box){
    const p=layer.getContext('2d');
    const falloff=p.createRadialGradient(x,y,r*.54,x,y,r);
    falloff.addColorStop(0,'rgba(0,0,0,0)');
    falloff.addColorStop(.72,'rgba(0,0,0,.12)');
    falloff.addColorStop(1,'rgba(0,0,0,1)');
    p.save();p.globalCompositeOperation='destination-out';
    p.fillStyle=falloff;p.fillRect(...box);p.restore();
  }
  socket(inner,348,254,86,[150,20,198,360]);
  socket(inner,1244,756,101,[1244,450,210,506]);
  const shadeRain=art.rain&&shaded(art.rain,.16);
  function bone(img,crop,start,end,a,b,girth){
    const axis=sub(end,start),ab=sub(b,a),vertical=abs(axis[1])>abs(axis[0]);
    const i=vertical?1:0,j=1-i;
    const length=Math.sqrt(max(1,len(ab)**2-(axis[j]*girth)**2))/abs(axis[i]);
    const sx=vertical?girth:length,sy=vertical?length:girth;
    part(img,crop,start,a,atan2(ab[1],ab[0])-atan2(axis[1]*sy,axis[0]*sx),sx,sy);
  }
  function leg(near){
    const {hip,knee,ankle,angle,lift}=r.feet[near?1:0];
    const img=near?art.angler:shadePants,k=near?1:.915;
    shadow([ankle[0]-14,ankle[1]+41*k+lift*24],61*k,10,.72-lift*.43);
    part(img,[1190,678,315,225],[1410,740],ankle,angle,.305*k,.282*k);
    bone(img,[950,552,202,427],[1055,611],[1031,935],knee,ankle,.33*k);
    bone(img,[444,614,473,260],[847,743],[535,766],hip,knee,.326*k);
  }
  // The camera sees the back of the left hand and the palm of the right hand.
  // Curl the distal fingers and thumb over the shaft, with the palm behind it.
  const fingers=new Path2D('M 774,490 L 1148,490 L 1104,594 Q 1032,651 970,646 L 953,669 Q 983,680 980,719 Q 1031,729 1009,785 Q 1064,785 1056,834 Q 1080,868 1040,886 L 778,919 Z');
  function gripHand(front){
    const {contact,handAngle,palm}=r.farArm;
    const held=len(sub(contact,r.grip))<12;
    if(front&&!held)return;
    const s=palm/258;
    c.save();
    c.translate(...contact);
    c.rotate(handAngle-.127);
    c.scale(s,s);
    c.translate(-1006,-720);
    if(front)c.clip(fingers);
    c.drawImage(inner,775,480,675,468,775,480,675,468);
    c.restore();
  }
  function arm(near){
    const {shoulder,elbow,wrist,contact,k,handAngle,palm}=near?r.nearArm:r.farArm;
    // Both sleeve sections share the exact skeleton used by the bare arms.
    if(look.coat){
      const cloth=near?art.rain:shadeRain;
      bone(cloth,[884,90,644,415],[1388,262],[1015,365],shoulder,elbow,.171*k);
      bone(cloth,[910,542,616,352],[1390,716],[970,770],elbow,wrist,.155*k);
    }else bone(near?art.arms:shadeArms,[356,17,824,338],[1024,179],[494,224],shoulder,elbow,.151*k);
    if(!near){
      if(!look.coat)bone(inner,[178,26,1253,382],[1240,220],[314,254],elbow,wrist,.093);
      gripHand(false);
      return;
    }
    // The hand keeps its own scale when the arm is foreshortened.
    const open=r.open>.5;
    if(open){
      if(!look.coat)bone(art.arms,[520,675,856,320],[1220,830],[549,840],elbow,wrist,.128);
      part(art.arms,[139,675,439,320],[424,840],contact,handAngle,palm/125,palm/125);
    }else{
      if(!look.coat)bone(art.arms,[491,371,848,295],[1192,522],[513,544],elbow,wrist,.128);
      part(art.arms,[279,422,265,232],[392,541],contact,handAngle-.025,palm/121,palm/121);
    }
  }
  function face(){
    if(!look.person&&!look.hat){
      part(art.angler,[26,112,304,318],[232,372],r.neck,r.head,.318,.318);
      if(r.smile>.001)part(art.angler,[402,110,306,318],[602,369],r.neck,r.head,.318,.318,r.smile);
      return;
    }
    const col=look.person?1+look.hat:0;
    const x=[333,832,1330][col],s=look.person?.202:.213;
    part(art.faces,[col*512,0,512,512],[x,435],r.neck,r.head,s,s);
    if(r.smile>.001)part(art.faces,[col*512,512,512,512],[x,947],r.neck,r.head,s,s,r.smile);
  }
  function body(){
    const originalCap=!look.person&&!look.hat&&!look.coat;
    if(!originalCap)face();
    if(look.coat)part(art.rain,[25,40,573,958],[309,882],r.hip,r.body,.211,.19);
    else part(art.angler,[759,45,308,442],[910,444],r.hip,r.body,.373,.391);
    if(originalCap)face();
    if(look.person){
      // Anchor the plait at the nape. Its tip trails the bend of the back over the hood.
      const root=add(r.neck,rot([look.hat?18:19,-21],r.head));
      const arc=r.body*.82-.10+sin(r.w*3.4)*.032+sin(r.t*10)*.065*span(r.t,0,.1,7.6,8);
      part(art.rain,[606,28,266,978],[711,148],root,arc,.13,.133);
      // Let the braid come out from under the knot instead of painting its point over the hair.
      c.save();c.beginPath();c.arc(root[0]-3,root[1]-7,12,0,tau);c.clip();
      face();c.restore();
    }
  }
  function rod(){
    const {grip,rod,dir,reel,knob,crank,t,w,lost}=r,n=ortho(dir),heel=add(grip,mul(dir,-43));
    const colors=typeof Outfitter==='undefined'?['#792015','#eb4825',gold]:Outfitter.rods[look.rod].paint;
    const trim=look.rod===4?'#97eacb':gold;
    const at=(u,v=0)=>add(add(heel,mul(dir,u)),mul(n,v));
    const wrap=['#815632','#b67b3c','#523630','#783224','#244656'][look.rod];
    line(heel,rod[5],'#241c1d',9);
    line(heel,rod[5],wrap,6.6);line(at(1,-2),at(104,-2),trim,1.5,.8);
    for(let i=6;i<104;i+=look.rod===1?8:4.5)line(at(i,-2.8),at(i+2.6,2.8),ink,1,.55);
    for(const u of [0,24,62,96,101]){
      line(at(u),at(u+1.3),'#352522',9.4);
      line(at(u,-3.4),at(u,3.4),trim,1.75);
    }
    line(at(68),reel,'#271e24',6);line(at(68),reel,trim,2.5);
    for(let i=4;i<40;i++){
      const a=rod[i],b=rod[i+1],v=unit(sub(b,a)),d=ortho(v),k=8-i*.157;
      line(a,b,colors[0],k+1);line(a,b,colors[1],k);
      line(sub(a,mul(d,k*.32)),sub(b,mul(d,k*.32)),colors[2],max(.8,k*.22));
    }
    let last=reel;
    for(const i of [5,14,22,29,35,40]){
      const a=rod[i],v=unit(sub(a,rod[i-1])),n=ortho(v),p=add(a,mul(n,6));
      line(add(a,mul(v,-2)),add(a,mul(v,2)),gold,8-i*.11);
      if(look.rod>=2)line(add(a,mul(v,-8)),add(a,mul(v,-6)),colors[2],8-i*.11);
      ring(add(a,mul(n,4)),3.3,3.3,gold,.95,0,tau,1.2);
      line(last,p,cream,1.05,.8);last=p;
    }
    const brass=c.createLinearGradient(reel[0]-6,reel[1]-15,reel[0]+7,reel[1]+15);
    brass.addColorStop(0,cream);brass.addColorStop(.28,trim);brass.addColorStop(.58,'#765037');brass.addColorStop(.85,trim);brass.addColorStop(1,'#9a5329');
    dot(add(reel,[2,1]),16,'#281d21');dot(reel,15,brass);dot(reel,12,colors[0]);
    ring(reel,13,13,cream,.86,3,2.6,1);
    ring(reel,10,10,trim,.74,0,tau,.85);
    for(let i=0;i<7;i++){
      const p=add(reel,rot([7.7,0],crank+i*tau/7));
      dot(p,1.75,'#0b1920');dot(add(p,[0,-.55]),1.08,brass);
    }
    dot(reel,4.6,brass);line(reel,knob,'#331d1c',4.2);line(reel,knob,trim,2.3);
    dot(reel,2.6,brass);dot(knob,4.4,ink);dot(add(knob,[-.7,-1]),2.7,wrap);
    const hook=span(t,2.34,2.51,lost?3.4:6.3,lost?3.78:6.9);
    const off=mix(add(r.aim,[-64,15]),[265,485],ease(2.76,3.65,3.4),52);
    const contact=lost&&t>3.4?add(off,[-96,-3]):r.mouth;
    const end=mix(r.bob,contact,hook);
    const slack=(1-hook)*(8+28*span(t,.3,.52,.85,1.6)+100*span(t,3.4,3.54,3.95,4.38));
    c.beginPath();c.moveTo(...last);c.quadraticCurveTo(...mix(last,end,.5,-slack*2),...end);
    c.lineWidth=1.6;c.strokeStyle='#ffeab7';c.stroke();
    if(hook<.99){
      const a=span(t,.17,.48,.65,.9)*1.3+.08*sin(w*5);
      const onWater=t>=.65&&t<2.5;
      c.save();
      if(onWater){
        ring(r.aim,29+7*sin(9*t),7,gold,.67);
        c.beginPath();c.rect(0,0,1670,r.aim[1]+4);c.clip();
      }
      part(art.gear,[1389,44,84,916],[1429,487],end,a,.22,.098,1-hook);c.restore();
    }
  }
  function net(front){
    part(art.gear,front?[45,706,689,270]:[46,638,1300,340],[1279,697],r.net,r.netAngle,.19,.20);
  }
  function cradle(){
    // Foreground dock support: the handle rests here independently of the character's shins.
    shadow([1252,816],32,6,.54);
    const g=c.createLinearGradient(1244,0,1256,0);
    g.addColorStop(0,'#db9548');g.addColorStop(.2,'#965833');g.addColorStop(.55,'#623827');g.addColorStop(1,'#2c2521');
    line([1250,712],[1250,810],'#372221',16);
    line([1250,712],[1250,810],g,13);
    for(const y of [715,719,723,797,801]){
      line([1241,y],[1259,y+1],'#3e2721',5);
      line([1241,y],[1259,y+1],'#bb804c',3);
      line([1242,y],[1248,y],'#ffcb78',1.3);
    }
    for(const dx of [-1,1]){
      line([1250,706],[1250+9*dx,690],ink,5);
      line([1249,706],[1249+9*dx,690],'#c88c52',1.5);
    }
  }
  function fish(info,position=r){
    const {t,w,face,alpha,fish}=position;
    const grade=info?.grade||0,scale=info?Fishery.size(info):1;
    const [source,sx,sy,sw,sh]=info?Fishery.sprite(art,info.kind):[art.gear,12,130,1305,351];
    if(alpha<.001)return;
    const landed=r.lost?0:span(t,6.06,6.43,7.78,7.781),size=scale+(.73-scale)*landed;
    const wave=(1-.8*landed)*(13+9*span(t,2.62,2.84,3.6,5.7));
    const turn=abs(face),width=194*size*(.14+.86*turn),height=56*size;
    if(landed<.8)shadow(add(fish,[10,30]),92*turn+10,15,.38*alpha*(1-landed));
    c.save();c.translate(...fish);
    // Keep the body marking legible and give the tail a larger excursion.
    c.rotate((face>=0?1:-1)*(-.08+.047*sin(4*w)+.88*(1-turn)));
    if(face<0)c.scale(-1,1);
    c.globalAlpha=alpha;
    if(grade===2){
      for(let i=0;i<3;i++){
        const y=(i-1)*15;
        c.beginPath();c.moveTo(-width*.22,y);
        c.bezierCurveTo(-width*.42,20*sin(6*w+i),-width*.54,17*cos(5*w)+y,-width*.68,y+12*sin(w*5+i));
        c.lineWidth=2.5-i*.4;c.strokeStyle=gold;c.globalAlpha=.78*alpha;c.stroke();
      }
      c.globalAlpha=alpha;
    }
    if(grade>0){
      for(let j=0;j<11;j++){
        const u=(w*.84+j/11)%1;
        dot([-width*(.25+.51*u),sin(j*72+w*2)*23],1.5+j%3,cream,alpha*(1-u));
      }
      c.globalAlpha=alpha;
    }
    const slices=position===r?42:27;
    for(let j=0;j<slices;j++){
      const u=j/slices,v=1-u,bob=wave*(v*v*sin(9*w-u*5)+.1*v*sin(6*w));
      c.drawImage(source,sx+sw*u,sy,sw/slices+1,sh,width*(u-.5),bob-height/2,width/slices+.64,height);
    }
    c.restore();
    if(landed<.8)for(let i=0;i<3;i++){
      const u=(w*1.4+i/3)%1;
      ring(add(fish,[(-48-60*u)*face,2+u*5]),50+u*57,7+14*u,gold,.54*(1-u)*alpha,face>=0?1.31:-1.84,3.65);
    }
  }
  function splash(p,t,k) {
    if(t<0||t>1.2)return;
    for(let i=0;i<3;i++){
      const u=clamp((t-.08*i)/.94);
      if(u>0)ring(p,(19+98*u)*k,(6+20*u)*k,i===1?gold:cream,.81*(1-u));
    }
    for(let i=0;i<26;i++){
      const u=t/(.29+.51*(.5+.5*sin(i*7.83)));
      if(u>=1)continue;
      const v=[93*sin(32.1*i),22*cos(i*47.53)];
      const b=mix(p,add(p,mul(v,k)),u,(12+55*abs(sin(i*2.25)))*k);
      line(b,add(b,mul([v[0]*.047,(u-.5)*12],k)),i%3===0?gold:cream,1.15+k*1.85,1-u);
    }
  }
  function gleam(x,y,r,intensity){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'rgba(255,249,189,'+intensity+')');g.addColorStop(.27,'rgba(255,186,60,'+intensity*.64+')');
    g.addColorStop(1,'rgba(244,115,13,0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function shore(level,w){
    if(!level)return;
    const sheet=art.lotus;
    function drift(box,x,y,width,h,phase){
      const dy=1.5*sin(phase+w*1.48),pos=y+dy;
      shadow([x+width/2,pos+h*.91],width*.57,h*.32,.55);
      c.save();c.globalAlpha=.21;c.translate(x,pos+h*1.78);c.scale(1,-.8);
      c.drawImage(sheet,...box,0,0,width,h);c.restore();
      c.drawImage(sheet,...box,x,pos,width,h);
      ring([x+width*.46,pos+h*.87],width*.56,h*.19,cream,.33,0,1.2);
      ring([x+width*.49,pos+h*.92],width*.37,h*.16,gold,.4,.86,1.44);
    }
    if(level===2){
      // Moving streaks follow the bend, leaving the casting lanes visible.
      c.save();c.globalCompositeOperation='multiply';
      for(let i=10;i>0;i--){
        c.beginPath();c.moveTo(407,262);
        c.bezierCurveTo(1185,283,1250,353,719,393);
        c.bezierCurveTo(194,422,365,517,-45,553);
        c.strokeStyle='rgba(10,66,164,.057)';c.lineWidth=32+i*12;c.stroke();
      }
      c.restore();
      for(let i=0;i<78;i++){
        const u=(w*.064+i*.618)%1,v=1-u;
        const x=1100*v+154*u+55*sin(7*u),y=358+194*u*u+18*sin(6.28*u)+31*sin(13.2*i);
        line([x,y],[x-(12+4*sin(i)),y+2.8*u],i%3?'#79daca':cream,1.4,(.13+.08*cos(w*2+i))*sin(u*PI));
      }
      for(let i=0;i<3;i++){
        const a=[1116,1318,1461,1540][i],b=[1116,1318,1461,1540][i+1];
        const y=[118,185,204,184][i],end=[185,204,184][i];
        let prev=[a,y];
        for(let j=1;j<=18;j++){
          const t=j/18,p=[a+(b-a)*t,y+(end-y)*t+31*4*t*(1-t)];
          line(prev,p,'#302623',2.4);prev=p;
          if(j%6===3){
            const [x,py]=p,h=py+13+sin(w+i)*1.2;
            line(p,[x,h-3],'#37221b',3);gleam(x,h,28,.77);
            dot([x,h],5,'#ffb848');dot([x-1,h-1],3.5,'#fffacd');
            for(let k=0;k<5;k++)line([x-7,284+k*6],[x+5,284+k*6],gold,1.6,(1-k*.16)*(.3+sin(w*3+k)*.11));
          }
        }
      }
      drift([27,652,912,296],1179,311,292,94,1.4);
      // The front step tucks underneath the original timber platform.
      shadow([1008,848],142,19,.47);
      c.drawImage(art.detail,53,333,1465,323,866,768,307,88);
    }
    drift([16,130,897,278],-89,546,343,108,0);
    drift([953,109,558,293],225,708,143,77,2.5);
    drift([16,130,897,278],495,721,382,120,1);
    drift([953,109,558,293],796,728,150,78,3.7);
    function lamp(x,y,height){
      shadow([x,y],height*.41,8,.76);
      c.drawImage(sheet,1093,469,282,528,x-height*.267,y-height,height*.534,height);
      gleam(x,y-height*.62,height*.58,.57+.04*sin(w*4));
    }
    lamp(1531,740,121);
    if(level===2)lamp(966,820,91);
  }
  function marker(p,w){
    ring(p,39,10,ink,.52,0,tau,4.8);
    ring(p,39,10,cream,.99,0,tau,2.7);ring(p,49+sin(w*3)*5,14,gold,.65);
    dot(p,5,ink,.74);dot(p,3.5,cream);
  }
  function water(){
    c.drawImage(art.cove,0,0,1670,941);
    const {w}=r;
    for(let i=0;i<132;i++){
      const f=sin(w*(.65+i%3)+i*7.73),p=[90+(i*269)%1113+f*12,298+(i*73)%406];
      line(p,add(p,[7+i%31,.2]),i%3===0?cream:gold,1.35,(.02+(i%4)*.021)*(f+1));
    }
    for(let i=0;i<18;i++){
      const x=(i*829+w*7)%1670,y=330+(i*203)%484+sin(w*.8+i)*17;
      dot([x,y],1.8,gold,.36+.35*sin(w*1.4+3*i));
    }
    shore(look.level||0,w);
    if(look.school){
      const respawn=r.lost?ease(5.8,7.72,r.t):ease(7.78,8,r.t);
      for(const f of look.school){
        const opacity=f.lane===look.target?.lane?respawn:r.active?.66:1;
        if(opacity>0)fish(f,{t:0,w:w+f.lane*.65,fish:f.point,face:f.face,alpha:f.alpha*opacity});
      }
      if(!r.active&&!look.preview)marker(Fishery.sweep(look.level,w),w);
    }else if(!r.active)marker(sweep(w),w);
    if(look.box)c.drawImage(art.detail,look.box===1?168:865,662,499,350,1280,644,233,166);
    shadow([1373,670],88,19,.75*clamp(1+(r.hip[1]-644)/36));
  }
  return function draw(pose,outfit=original,zoom=1,portrait=null){
    r=pose;look=outfit;
    if(portrait){
      c=portrait.getContext('2d');
      c.resetTransform();c.clearRect(0,0,portrait.width,portrait.height);
      c.setTransform(1.75,0,0,1.75,-2162,-742);
      body();arm(true);c=scene;return;
    }
    const sx=canvas.width/1670,sy=canvas.height/941;
    // In the fitting room the camera moves closer without changing the pose.
    c.setTransform(sx*zoom,0,0,sy*zoom,(1-zoom)*sx*1580,(1-zoom)*sy*657);
    c.lineCap='round';c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium';
    water();leg(false);
    arm(false);leg(true);cradle();
    const inNet=!r.lost&&r.t>=6.04&&r.t<7.78;
    const showTarget=!look.school||(r.active&&r.t<(r.lost?5.8:7.78));
    if(!inNet&&showTarget)fish(look.target);
    if(inNet)rod();
    net(false);
    if(inNet){fish(look.target);net(true)}
    if(!inNet)rod();
    gripHand(true);
    body();arm(true);
    splash(r.aim,r.t-.65,.68);splash(r.aim,r.t-2.45,.86);
    if(r.lost)splash([300,465],r.t-3.39,1.33);
    else {splash([273,488],r.t-3.51,1.03);splash([941,733],r.t-6.06,1.04)}
  };
}
