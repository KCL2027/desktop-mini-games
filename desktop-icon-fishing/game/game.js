'use strict';
(async function(){
  const host=window.chrome?.webview;
  const elements=new Map([...document.querySelectorAll('[id]')].map(node=>[node.id,node]));
  const el=id=>elements.get(id);
  const pond=el('pond'), canvas=el('lake'), hud=el('hud');
  const cast=el('cast'), label=cast.querySelector('b');
  const hint=el('hint'), panel=el('control');
  const art={};
  try {
    await Promise.all(['Cove','Angler','Arms','Palm','Tackle','Faces','Rain','Shoal','Lotus','Detail'].map(async name=>{
      const img=new Image();
      img.src='art/'+name+'.png';
      await img.decode();
      art[name.toLowerCase()]=img;
    }));
  } catch {
    el('loading').textContent='没有找到湖畔素材，请先解压整个文件夹再打开。';return;
  }
  art.gear=art.tackle;
  await LakeExtras.icons(art);
  const draw=lakePainter(canvas,art);
  let clock=0, round=null, last=null, idle=false, paused=false, slow=false;
  let now=performance.now(), nextPaint=now, noteUntil=0, message='', current='', previousMode=false;
  let mini=false;
  const seated=Motion.solve(0,false,0,[0,0],[0,0],false);
  const shop=Outfitter.create(el,(cv,look)=>draw(seated,look,1,cv),render,()=>!!round);
  const seed=Math.floor(Math.random()*1e7)*3;
  const currentLevel=()=>round?.level??shop.save.level;
  const views=lakeUI(el,art,shop,render,currentLevel,inform);
  const extras=LakeExtras.create(el,shop,()=>!round&&!idle,render);
  let titleLevel=-1;
  function title(){
    titleLevel=currentLevel();
    document.title=Fishery.levels[currentLevel()].name+' · 桌面图标钓鱼';
  }
  title();el('trial').hidden=!Outfitter.demo;
  if(!shop.save.total)inform('等水圈靠近鱼头，点一下湖面抛竿',6);
  pond.addEventListener('pointerdown',LakeExtras.unlock);
  pond.addEventListener('keydown',LakeExtras.unlock);
  function inform(text,seconds=2.5){message=text;noteUntil=clock+seconds}
  // Store the result exactly once per cast. The controls below can replay without awarding a second fish.
  function begin(kind='live') {
    if(kind==='live' && round)return;
    const preview=kind!=='live';
    if(!idle)LakeExtras.unlock();
    if(preview && round && !round.preview){inform('等这一竿收完再回放');return}
    if(kind==='replay'&&!last)kind='land';
    const level=shop.save.level;
    let spec=last;
    if(kind!=='replay'){
      const look=shop.worn(),auto=idle&&!preview;
      const school=Fishery.swim(level,seed,clock);
      const guide=Fishery.sweep(level,clock);
      const target=Fishery.select(school,guide,auto);
      const aim=auto?target.nose:guide;
      const dist=Motion.len(Motion.sub(aim,target.nose));
      const base=Outfitter.rods[look.rod].rate/100;
      const chance=auto?base:dist<=73?1:dist<=176?Math.min(.95,base+.15):base-.15;
      const lost=preview?kind==='miss':Math.random()>=chance;
      spec={aim,from:target.point,target,level,lost,look,start:clock,wait:auto?10+Math.random()*12:0};
    }
    last=spec;
    round={...spec,preview,age:0,paid:false};
    paused=false;noteUntil=0;
  }
  // Add idle time only to waiting for a bite. A skipped browser frame never restarts a cast.
  function clipTime(){
    if(!round)return 0;
    const a=round.age;
    return a-Math.max(0,Math.min(round.wait,a-1.15));
  }
  function advance(seconds,single=false){
    if(paused&&!single)return;
    let dt=seconds*(slow&&!single ? .25 : 1);
    while(dt>1e-9){
      if(!round){
        if(!idle){clock+=dt;break}
        begin();
      }
      const before=clipTime();
      const step=Math.min(dt,Math.max(0,8+round.wait-round.age));
      clock+=step; round.age+=step;dt-=step;
      if(seconds<1&&!single&&!round.preview){
        const t=clipTime();
        if(before<.65&&t>=.65)LakeExtras.cue('land');
        if(before<2.43&&t>=2.43)LakeExtras.cue('bite');
        if(before<3.4&&t>=3.4&&round.lost)LakeExtras.cue('lose');
      }
      if(!round.paid&&clipTime()>=6.5-1e-7){
        round.paid=true;
        if(!round.preview&&!round.lost){
          const balance=shop.save.coins;
          inform(shop.award(round),2.6);
          extras.catchFish(round.target,shop.save.coins-balance);
          if(seconds<1)LakeExtras.cue('win');
          views.update(round.target.kind);
        }
      }
      if(round.age>=8+round.wait-1e-7){
        round=null;views.update();title();
        if(single)break;
      }
    }
  }
  function describe(t){
    if(paused)return '已暂停';
    if(!round)return idle?'等候':'抛竿';
    if(t<.65)return '抛竿';
    if(t<2.43)return '候漂';
    if(t<2.75)return '扬竿';
    if(t<3.4)return '放线';
    if(round.lost)return t<4?'脱钩':'溜走了';
    if(t<3.65)return '放线';
    if(t<4.35)return '提竿';
    if(t<5.25)return '收线';
    if(t<6.5)return '抄鱼';
    return round.preview?'入网':'鱼获 +1';
  }
  function render(){
    const t=clipTime();
    const wave=round?round.start+round.age:clock;
    if(titleLevel!==currentLevel())title();
    if(shop.open){shop.preview(draw);return}
    if(extras.visible)extras.stats();
    if(views.preview){
      const level=shop.save.level+1;
      const school=Fishery.swim(level,seed,clock);
      // The sample is isolated from the real catch and stock. Show what can enter the new lane.
      Object.assign(school.at(-1),{kind:Fishery.levels[level].species-1,grade:2,cm:94,face:1,alpha:1,point:[848,level===2?396:460]});
      draw(Motion.solve(0,false,clock,[0,0],[0,0],false),{...shop.worn(),level,school,preview:true});
      return;
    }
    const level=currentLevel();
    const pose=Motion.solve(t,round?.lost||false,wave,round?.aim||[0,0],round?.from||[0,0],!!round,round?.target);
    draw(pose,{...(round?.look||shop.worn()),level,school:Fishery.swim(level,seed,wave),target:round?.target});
    const caption=describe(t);
    if(caption!==current){current=caption;label.textContent=caption}
    const busy=!!round||idle||paused;
    if(cast.disabled!==busy){cast.disabled=busy;pond.classList.toggle('busy',busy)}
    const info=clock<noteUntil?message:round?.preview?'回放  ·  '+(round.lost?'脱钩':'成功入网')+(slow?'  ×¼':''):slow?'慢放 ×¼':'';
    if(hint.textContent!==info)hint.textContent=info;
    if(el('pause').firstChild.nodeValue!==(paused?'继续 ':'暂停 '))el('pause').firstChild.nodeValue=paused?'继续 ':'暂停 ';
  }
  function tick(){
    const time=performance.now();
    const dt=(time-now)/1000;now=time;
    advance(dt);
    // Avoid redrawing the lake at the display's full refresh rate while waiting or paused.
    if((!paused||shop.open) && time>=nextPaint-1){
      render();
      const period=1000/((shop.open?shop.moving:round)?60:30);
      nextPaint=Math.max(time,nextPaint+period);
    }
    requestAnimationFrame(tick);
  }
  function resize(){
    // Keep the drawing buffer sharp on high DPI screens and small in a floating window.
    const width=Math.min(2304,Math.max(480,Math.round(canvas.clientWidth*(window.devicePixelRatio||1))));
    if(width!==canvas.width){canvas.width=width;canvas.height=Math.round(width*941/1670);render()}
  }
  new ResizeObserver(resize).observe(canvas);
  function menu(show){
    panel.hidden=!show;el('menu').setAttribute('aria-expanded',String(show));
  }
  function applyLayout(small){
    mini=small;
    document.body.classList.toggle('mini',small);
    el('pop').title=small?'返回全屏  ·  W':'置顶小窗  ·  W';
    el('pop').setAttribute('aria-label',small?'返回全屏':'置顶小窗');
    el('pop').querySelector('use').setAttribute('href',small?'#expand':'#window');
    resize();
  }
  function setLayout(small){
    menu(false);
    if(host)host.postMessage(small?'mini':'full');
    else applyLayout(small);
  }
  host?.addEventListener('message',({data})=>{
    if(data==='mini'||data==='full')applyLayout(data==='mini');
  });
  el('drag').addEventListener('pointerdown',event=>{
    if(event.button===0&&mini){event.preventDefault();host?.postMessage('drag')}
  });
  el('drag').addEventListener('dblclick',()=>setLayout(false));
  function restore(){setLayout(false)}
  function toggleWindow(){setLayout(!mini)}
  function mode(auto) {
    if(auto===idle)return;
    idle=auto;
    el('manual').setAttribute('aria-pressed',String(!idle));
    el('auto').setAttribute('aria-pressed',String(idle));
    if(idle){
      extras.start();previousMode=!!mini;
      if(!round)begin();
      if(!mini)toggleWindow();
    }else{
      inform(extras.finish(),3.2);
      if(mini&&!previousMode)restore();
    }
  }
  function action(id){
    switch(id){
      case 'options':menu(false);extras.open();break;
      case 'journal':case 'improve':menu(false);views.open(id);break;
      case 'store':menu(false);shop.show();break;
      case 'cast': if(!idle&&!paused)begin();break;
      case 'auto':mode(true);break;
      case 'manual':mode(false);break;
      case 'quit':host?.postMessage('close');break;
      case 'pop':toggleWindow();break;
      case 'full':restore();break;
      case 'menu':menu(panel.hidden);break;
      case 'close':menu(false);break;
      case 'pause':paused=!paused;break;
      case 'slow':slow=!slow;el('slow').setAttribute('aria-pressed',String(slow));break;
      case 'again':begin('replay');break;
      case 'catch':begin('land');break;
      case 'miss':begin('miss');break;
      case 'step':if(!round)begin('replay');paused=true;advance(1/60,true);break;
      case 'stop':
        if(round?.preview){round=null;views.update()}
        paused=slow=false;el('slow').setAttribute('aria-pressed','false');menu(false);break;
      case 'hide':menu(false);hud.hidden=!hud.hidden;break;
    }
    render();
  }
  function keys(e){
    if(e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
    if(shop.open){shop.keys(e);return}
    if(views.visible){views.keys(e);return}
    if(extras.visible){extras.keys(e);return}
    const id={KeyO:'options',KeyG:'journal',KeyE:'improve',KeyB:'store',Space:'cast',Digit1:'catch',Digit2:'miss',KeyA:idle?'manual':'auto',
      KeyW:'pop',KeyF:'pop',KeyT:'menu',KeyH:'hide',KeyS:'slow',KeyR:'again',KeyP:'pause',
      ArrowRight:'step',Escape:hud.hidden?'hide':!panel.hidden?'close':mini?'full':'pop'}[e.code];
    if(!id)return;
    e.preventDefault();action(id);
  }
  document.querySelectorAll('#hud button').forEach(b=>b.addEventListener('click',()=>action(b.id)));
  canvas.addEventListener('click',()=>{if(shop.open||views.visible||extras.visible)return;if(!panel.hidden)menu(false);else action('cast')});
  pond.addEventListener('contextmenu',e=>{e.preventDefault();if(!shop.open&&!views.visible&&!extras.visible)action('hide')});
  window.addEventListener('keydown',keys);
  el('loading').hidden=true;
  applyLayout(false);tick();
  host?.postMessage('ready');
})();
