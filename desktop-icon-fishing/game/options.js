'use strict';
const LakeExtras=(()=>{
  const suffix=Outfitter.demo?'.demo':'';
  const iconKey='iconpond.local-icons.v1'+suffix,soundKey='iconpond.sfx'+suffix;
  const system=window.LakeDesktop?.icons||[];
  let uploads=[],soundOn=false,audio;
  try{
    const list=JSON.parse(localStorage.getItem(iconKey));
    if(Array.isArray(list))uploads=list.filter(x=>typeof x==='string'&&x.startsWith('data:image/png;base64,')).slice(0,24);
    soundOn=localStorage.getItem(soundKey)==='yes';
  }catch{}
  async function imageFor(url){
    const img=new Image();img.src=url;await img.decode();return img;
  }
  async function icons(art){
    const known=new Set();
    for(const url of [...uploads,...system]){
      try{
        const img=await imageFor(url);
        // Only the fingerprint links a record to the same icon on a later visit.
        const bytes=new TextEncoder().encode(url);
        let a=2166136261,b=5381;
        for(const x of bytes){a=Math.imul(a^x,16777619);b=Math.imul(b,33)^x}
        const stamp=[a,b].map(n=>(n>>>0).toString(16).padStart(8,'0')).join('');
        if(known.has(stamp))continue;
        known.add(stamp);
        const texture=document.createElement('canvas');texture.width=740;texture.height=171;
        const c=texture.getContext('2d');
        c.drawImage(art.detail,8,0,1510,326,0,0,740,171);
        const k=95/Math.max(img.width,img.height),w=img.width*k,h=img.height*k;
        c.shadowColor='#052440';c.shadowBlur=7;c.shadowOffsetY=2;
        c.drawImage(img,473-w/2,88-h/2,w,h);
        Fishery.species.push({stamp,texture,name:'图标鱼 '+String(known.size).padStart(2,'0'),level:0,
          mark:'我的图标',lore:'认出它了吗？你的图标已经游到了湖里。'});
      }catch{ /* skip an unusable icon, keeping the lake playable */ }
    }
  }
  async function normalize(file){
    if(file.size>4*1024*1024||!/[.](png|ico|jpe?g|webp)$/i.test(file.name))throw Error('请选择 4 MB 以内的图标或图片');
    const url=URL.createObjectURL(file);
    try{
      const im=await imageFor(url),cv=document.createElement('canvas');
      const k=96/Math.max(im.width,im.height);
      cv.width=Math.max(1,Math.round(im.width*k));cv.height=Math.max(1,Math.round(im.height*k));
      cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);
      return cv.toDataURL('image/png');
    }finally{URL.revokeObjectURL(url)}
  }
  function unlock(){
    if(!soundOn||!window.AudioContext)return;
    try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}
  }
  function cue(type){
    if(!soundOn||audio?.state!=='running')return;
    const themes={land:[85,210],bite:[380,250],win:[523,659,784,1047],lose:[330,247],save:[660,880]};
    themes[type].forEach((f,i)=>{
      const t=audio.currentTime+i*(type==='win'?.105:.09);
      const osc=audio.createOscillator(),vol=audio.createGain();
      osc.type='sine';osc.frequency.setValueAtTime(f,t);
      if(type==='land'||type==='bite')osc.frequency.exponentialRampToValueAtTime(f*1.65,t+.09);
      vol.gain.setValueAtTime(0,t);vol.gain.linearRampToValueAtTime(.052,t+.015);
      vol.gain.exponentialRampToValueAtTime(.0001,t+.44);
      osc.connect(vol).connect(audio.destination);osc.start(t);osc.stop(t+.47);
    });
  }
  function create(el,shop,canChange,redraw){
    const prefs=el('prefs'),form=el('confirmBar'),status=el('feedback');
    let commit=null,session=null,lastTime=-1;
    const feedback=s=>{status.textContent=s};
    function cancel(){
      commit=null;form.hidden=true;prefs.querySelector('.desk').inert=false;
    }
    function confirm(text,fn){
      feedback('');commit=fn;form.hidden=false;el('question').textContent=text;
      prefs.querySelector('.desk').inert=true;el('cancelChange').focus();
    }
    function store(key,json){
      if(Outfitter.demo){feedback('体验模式不修改本机存档');return}
      if(!canChange()){feedback('请等本竿完成，切回手动模式');return}
      try{localStorage.setItem(key,json);window.location.reload()}
      catch{feedback('本机存储不可用或空间不足，进度未替换')}
    }
    const bestName=()=>session.best?Fishery.species[session.best.kind].name+' · '+Fishery.ranks[session.best.grade]+' · '+session.best.cm.toFixed(1)+' cm':'';
    function start(){session={start:Date.now(),amount:0,count:0,best:null}}
    function catchFish(f,amount){
      if(!session||session.end)return;
      session.count++;session.amount+=amount;
      if(!session.best||session.best.cm<f.cm)session.best=f;
      lastTime=-1;
    }
    function finish(){
      if(!session)return '';
      session.end=Date.now();lastTime=-1;
      return '挂机收获  '+session.count+' 尾 · '+session.amount+' 金币';
    }
    function stats(){
      const t=session?Math.max(0,Math.floor(((session.end||Date.now())-session.start)/1000)):0;
      if(lastTime===t)return;
      lastTime=t;
      el('elapsed').textContent=Math.floor(t/60)+' 分 '+t%60+' 秒';
      el('sessionTotal').textContent=(session?.count||0)+' 尾';
      el('earnings').textContent=(session?.amount||0)+' 金币';
      el('sessionBest').textContent=session?.best?'最长  '+bestName():'开启挂机后，这里会记录你的收获。';
    }
    const soundLabel=()=>el('sound').textContent=soundOn?'音效已开':'音效已关';
    const iconUrls=[...uploads,...system];
    el('iconInfo').textContent=iconUrls.length?'已加入 '+(Fishery.species.length-Fishery.builtin)+' 种个人图标鱼，钓获后记入鱼谱。':'让自己的图标游进湖里，钓上来后收进鱼谱。';
    for(const url of iconUrls.slice(0,7)){const img=new Image();img.src=url;el('icons').append(img)}
    if(!iconUrls.length)el('icons').textContent='PNG  ·  ICO  ·  JPG  ·  WebP';
    const request=(id)=>{
      if(Outfitter.demo){feedback('请从正式入口管理存档和图案');return}
      if(canChange())el(id).click();
      else feedback('请在手动模式收竿后再更换图案或导入进度');
    };
    el('browse').onclick=()=>request('pick');
    el('pick').onchange=async e=>{
      const files=[...e.target.files];e.target.value='';if(!files.length)return;
      if(files.length>24){feedback('一次最多选择 24 张图片');return}
      try{
        const icons=[];
        for(const f of files)icons.push(await normalize(f));
        if(!prefs.hidden)confirm('用选中的 '+icons.length+' 张图替换手动导入的图案？',()=>store(iconKey,JSON.stringify([...new Set(icons)])));
      }catch{feedback('图片无法读取，请检查格式和文件大小')}
    };
    el('forget').disabled=!uploads.length;
    if(Outfitter.demo)for(const id of ['backup','restore','browse','forget'])el(id).disabled=true;
    el('forget').onclick=()=>confirm('清除手动导入的图片，保留鱼获纪录？',()=>store(iconKey,'[]'));
    el('sound').onclick=()=>{
      soundOn=!soundOn;soundLabel();unlock();cue('save');
      try{localStorage.setItem(soundKey,soundOn?'yes':'no')}catch{feedback('本次声音选择仅在本次游戏有效')}
    };
    el('backup').onclick=()=>{
      const json=JSON.stringify({game:'DesktopIconFishing',version:1,save:shop.save});
      const href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
      const a=document.createElement('a');a.href=href;a.download='桌面图标钓鱼-'+new Date().toISOString().slice(0,10)+'.json';
      a.click();setTimeout(()=>URL.revokeObjectURL(href),15000);
    };
    el('restore').onclick=()=>request('readSave');
    el('readSave').onchange=async e=>{
      const file=e.target.files[0];e.target.value='';if(!file)return;
      try{
        if(file.size>1048576)throw Error();
        const data=JSON.parse(await file.text());
        if(!['DesktopIconFishing','IconPond'].includes(data.game)||data.version!==1)throw Error();
        const s=Outfitter.validate(data.save);
        if(!prefs.hidden)confirm('用 '+Fishery.levels[s.level].name+' · '+s.total+' 尾 · '+s.coins+' 金币覆盖当前进度？',()=>store(Outfitter.key,JSON.stringify(s)));
      }catch{feedback('无法识别此存档，原进度保留')}
    };
    el('cancelChange').onclick=cancel;
    el('confirmChange').onclick=()=>{const fn=commit;cancel();if(fn)fn()};
    function open(){
      el('hud').hidden=true;prefs.hidden=false;soundLabel();lastTime=-1;stats();
      feedback(Outfitter.demo?'体验模式不保存进度，管理图标和存档请打开正式版':shop.volatile?'无法在本机保存进度，请导出存档':'');el('returnLake').focus();
    }
    function close(){
      cancel();prefs.hidden=true;el('hud').hidden=false;el('options').focus();redraw();
    }
    el('returnLake').onclick=close;
    function keys(e){
      if(e.code==='Escape'||e.code==='KeyO'){
        e.preventDefault();if(commit)cancel();else close();
      }else if(e.code==='Tab'){
        const items=[...(commit?form:prefs).querySelectorAll('button:enabled')].filter(b=>b.getClientRects().length);
        const i=items.indexOf(prefs.ownerDocument.activeElement);
        e.preventDefault();items[(i+(e.shiftKey?-1:1)+items.length)%items.length].focus();
      }
    }
    return {open,keys,start,finish,catchFish,stats,get visible(){return !prefs.hidden}};
  }
  return {create,icons,unlock,cue};
})();
