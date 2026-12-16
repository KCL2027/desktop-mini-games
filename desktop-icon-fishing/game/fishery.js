'use strict';
// A swim lane has an unchanging seed. Inspecting the guide or previewing a
// different shore never consumes a random roll or replaces a live fish.
const Fishery=(()=>{
  const levels=[
    {name:'芦湾',price:0,odds:[80,20,0],species:3,route:'近岸浅滩',detail:'浅滩横游，留意鱼头前的水圈。'},
    {name:'荷汀',price:600,odds:[68,27,5],species:5,route:'荷叶水道',detail:'点亮栈桥灯，荷叶间开始出现鱼王。'},
    {name:'镜潭',price:3800,odds:[52,36,12],species:7,route:'深水弯道',detail:'松下悬灯，深水鱼群沿弯道入湾。'}
  ];
  const ranks=['普通','珍稀','鱼王'],values=[10,30,80];
  const species=[
    {name:'藏金锦鲤',mark:'文件夹',level:0,lore:'一身靛蓝，金鳞像夹着两页纸。'},
    {name:'流弦红鲤',mark:'音符',level:0,lore:'红尾翻动，白色音符跟着波光起落。'},
    {name:'回澜银鲤',mark:'旋纹',level:0,lore:'转身时，青色涡纹与湖面的水圈相接。'},
    {name:'纸鸢蓝鲤',mark:'纸飞机',level:1,lore:'背上藏着一架纸飞机，顺着荷叶间的风穿行。'},
    {name:'弦月紫鲤',mark:'新月',level:1,lore:'细长的月牙在荷花倒影里闪着金光。'},
    {name:'青邮鳞',mark:'信封',level:2,lore:'翡翠鳞片上，带着一封来自湖心的信。'},
    {name:'留光金鲤',mark:'相机',level:2,lore:'它把最后一抹晚霞收进了琥珀色的鳞片。'}
  ];
  const builtin=species.length;
  const entry=(save,kind)=>kind<builtin?save.journal[kind]:save.stamps[species[kind].stamp];
  function random(seed){
    let s=seed|0;
    return ()=>{
      s=(s+0x6D2B79F5)|0;
      let t=Math.imul(s^s>>>15,1|s);
      t^=t+Math.imul(t^t>>>7,61|t);
      return ((t^t>>>14)>>>0)/4294967296;
    };
  }
  function make(level,kind,generator){
    const n=generator()*100,odds=levels[level].odds;
    const grade=n<odds[0]?0:n<odds[0]+odds[1]?1:2;
    const cm=Math.round(([22,42,74][grade]+generator()*[18,28,44][grade])*10)/10;
    return {kind,grade,cm};
  }
  const size=f=>[.93,1.09,1.35][f.grade]+(f.cm-[31,56,96][f.grade])*.0023;
  const sweep=(level,t)=>[570+(206+level*26)*Math.sin(t*1.23),546-level*22+(71+level*24)*Math.cos(t*1.23)];
  function swim(level,seed,t){
    const school=[],count=level+2,cycle=t*.127;
    // A new group enters as the previous fish turns into deep water.
    for(let lane=0;lane<count;lane++){
      const u=cycle+lane/count+.29;
      const pass=Math.floor(u),phase=(u-pass)*Math.PI;
      const dir=pass%2?-1:1;
      const rng=random(seed+lane*71339+pass*3719);
      const cycleIndex=pass-Math.floor(lane/count+.29),extra=species.length-builtin;
      const kind=extra&&lane%2===0?builtin+(cycleIndex+lane/2)%extra:
        (lane+cycleIndex+Math.abs(seed%levels[level].species))%levels[level].species;
      const f=make(level,kind,rng);
      const x=565-dir*(267-15*lane)*Math.cos(phase);
      const y=[538,631,450,348][lane]+[14,-16,13,14][lane]*Math.sin(phase*2+.59*lane)
        +(lane===3?24*Math.sin(phase):0);
      const turn=Motion.ease(0,.24,Math.sin(phase));
      const face=dir*(.22+.78*turn);
      const point=[x,y],nose=[x+face*size(f)*88,y-6];
      school.push({...f,point,nose,face,alpha:turn,lane});
    }
    return school;
  }
  function select(school,aim,auto){
    const choices=school.filter(f=>f.alpha>.42);
    if(auto)return choices[Math.floor(Math.random()*choices.length)];
    const distance=f=>Motion.len(Motion.sub(f.nose,aim));
    return choices.reduce((best,f)=>distance(f)<distance(best)?f:best);
  }
  function record(save,round){
    const {kind,grade,cm}=round.target,prev=entry(save,kind);
    const records=kind<builtin?save.journal:save.stamps;
    const first=!prev,larger=prev&&prev.max<cm,higher=prev&&prev.best<grade;
    records[species[kind].stamp??kind]={count:(prev?.count||0)+1,max:Math.max(prev?.max||0,cm),best:Math.max(prev?.best||0,grade),
      first:prev?.first||new Date().toISOString(),origin:prev?.origin??round.level};
    const tag=first?'首次入谱':higher?'品质新高':larger?'长度新高':ranks[grade];
    return tag+' · '+species[kind].name+' '+cm.toFixed(1)+' cm';
  }
  function restore(save){
    if(!Number.isInteger(save.level)||!levels[save.level])save.level=0;
    function normalize(item){
      if(!item||!Number.isSafeInteger(item.count)||item.count<=0||!Number.isFinite(item.max)||item.max<=0
        ||!Number.isInteger(item.best)||!ranks[item.best]||!Number.isInteger(item.origin)||!levels[item.origin]
        ||typeof item.first!=='string'||!Number.isFinite(Date.parse(item.first)))return null;
      return {count:item.count,max:item.max,best:item.best,first:item.first,origin:item.origin};
    }
    save.journal=Array.from({length:builtin},(_,i)=>normalize(save.journal?.[i]));
    const stamps={};
    for(const [key,rec] of Object.entries(save.stamps||{})){
      if(/^[a-f0-9]{16}$/.test(key)&&normalize(rec))stamps[key]=normalize(rec);
    }
    save.stamps=stamps;
  }
  function sprite(art,kind){
    if(kind>=builtin)return [species[kind].texture,0,0,740,171];
    if(!kind)return [art.gear,12,130,1305,351];
    const i=kind-1;
    return [art.shoal,(i%2)*751+10,[78,386,696][Math.floor(i/2)],748,245];
  }
  return {levels,ranks,values,species,builtin,entry,size,swim,sweep,select,record,restore,sprite};
})();
