'use strict';
const Outfitter=(()=>{
  const rods=[
    {name:'青竹',price:0,rate:55,mult:1,paint:['#384e25','#91b854','#ffe896']},
    {name:'白蜡',price:150,rate:63,mult:1.5,paint:['#6c4728','#e3b878','#fff3ce']},
    {name:'乌木',price:800,rate:72,mult:2,paint:['#130f1a','#46353d','#ffd389']},
    {name:'赤漆',price:3200,rate:81,mult:3,paint:['#792015','#eb4825','#ffcf76']},
    {name:'归潮',price:9600,rate:90,mult:5,paint:['#081d3d','#0d5568','#86ffed']}
  ];
  const slots={
    hat:[{name:'橙色棒球帽',tone:'#df7726',price:0},{name:'深蓝渔夫帽',tone:'#34415f',price:60}],
    coat:[{name:'林间马甲',tone:'#7c8044',price:0},{name:'暮雨冲锋衣',tone:'#edab2c',price:120}],
    box:[{name:'松绿',tone:'#66804b',price:0},{name:'赤枫',tone:'#ae4030',price:220},{name:'潮蓝',tone:'#24497b',price:450}]
  };
  const demo=location.hash==='#demo';
  const key='iconpond.reed-cove.v1';
  const fmt=n=>n.toLocaleString('zh-CN');
  function validate(value){
    const int=n=>Number.isSafeInteger(n)&&n>=0;
    const valid=value&&int(value.total)&&int(value.coins)&&[0,1].includes(value.person)&&
      Array.isArray(value.owned)&&value.owned.includes(0)&&value.owned.includes(value.rod)&&
      value.owned.every(n=>int(n)&&!!rods[n])&&Array.isArray(value.outfits)&&value.outfits.length===2;
    if(!valid)throw Error('存档格式不正确');
    const boxes=value.boxes||[0];
    if(!Array.isArray(boxes)||!boxes.includes(0)||!boxes.every(i=>int(i)&&!!slots.box[i]))throw Error('钓箱无效');
    const outfits=value.outfits.map(o=>{
      const box=o.box??0;
      if(!boxes.includes(box)||!['hat','coat'].every(k=>o[k]===0||(o[k]===1&&value[k]===true)))throw Error('穿搭无效');
      return {hat:o.hat,coat:o.coat,box};
    });
    const save={total:value.total,coins:value.coins,person:value.person,rod:value.rod,owned:value.owned,
      hat:value.hat===true,coat:value.coat===true,boxes,outfits,level:value.level,journal:value.journal,stamps:value.stamps};
    Fishery.restore(save);return save;
  }
  function load(){
    if(demo)return validate({coins:25000,total:0,person:0,rod:0,owned:[0],outfits:[{hat:0,coat:0},{hat:0,coat:0}]});
    try{return validate(JSON.parse(localStorage.getItem(key)))}catch{
      return validate({coins:0,total:0,person:0,rod:0,owned:[0],outfits:[{hat:0,coat:0},{hat:0,coat:0}]});
    }
  }
  // A round takes a copy of the loadout, never a reference to a fitting-room selection.
  function create(el,portrait,redraw,live){
    const save=load(),shop=el('shop'),rack=el('rack'),stock=el('stock');
    const owns=(slot,i)=>slot==='box'?save.boxes.includes(i):!i||save[slot];
    const worn=()=>({person:save.person,rod:save.rod,...save.outfits[save.person]});
    let draft,wardrobe=true,trial=null,notice=0,volatile=false;
    const people=[...shop.querySelectorAll('[data-person]')];
    const pressed=(b,v)=>b.setAttribute('aria-pressed',String(v));
    const text=(id,str)=>el(id).textContent=str;
    const money=()=>{
      text('coins',fmt(save.coins));text('balance',fmt(save.coins));text('total',save.total);
    };
    function write(){
      if(demo){money();return}
      try{localStorage.setItem(key,JSON.stringify(save));volatile=false}
      catch{volatile=true}
      money();
    }
    function award(round){
      const amount=Fishery.values[round.target.grade]*rods[round.look.rod].mult;
      const summary=Fishery.record(save,round);
      save.coins+=amount;save.total++;write();
      if(!shop.hidden){refresh();note('鱼获入账  +'+amount+' 金币')}
      return summary+'  +'+amount+' 金币'+(volatile?' · 仅本次有效':'');
    }
    function improve(level){
      const next=Fishery.levels[level];
      if(level!==save.level+1||!next||save.coins<next.price)return false;
      save.coins-=next.price;save.level=level;write();
      return true;
    }
    function note(msg){
      text('shopNote',msg);notice=performance.now()+2600;
    }
    function option(parent,html,choose){
      const button=document.createElement('button');
      button.innerHTML=html;
      button.addEventListener('click',()=>{choose();text('shopNote','');refresh();redraw()});
      parent.append(button);return button;
    }
    const clothes=[];
    for(const [slot,items] of Object.entries(slots)){
      const row=document.createElement('div');row.className='pair '+slot;rack.append(row);
      items.forEach(({name,tone},i)=>{
        const b=option(row,'<i style="--fabric:'+tone+'"></i><span>'+name+'</span><small></small>',()=>draft[slot]=i);
        b.dataset[slot]=i;if(slot==='box')b.title=name+'钓箱';clothes.push({slot,i,b});
      });
    }
    const rodButtons=rods.map((rod,i)=>{
      const [edge,base,trim]=rod.paint;
      const b=option(stock,'<i style="--edge:'+edge+';--base:'+base+';--trim:'+trim+'"></i><span>'+rod.name+'竿</span><small></small>',()=>draft.rod=i);
      b.dataset.rod=i;return b;
    });
    // Quotes use the current wallet. Income while browsing never triggers a purchase.
    function quote(){
      if(!wardrobe)return {cost:save.owned.includes(draft.rod)?0:rods[draft.rod].price,same:draft.rod===save.rod};
      const current=save.outfits[save.person];
      const cost=Object.keys(slots).reduce((sum,k)=>sum+(owns(k,draft[k])?0:slots[k][draft[k]].price),0);
      return {cost,same:draft.person===save.person&&draft.hat===current.hat&&draft.coat===current.coat&&draft.box===current.box};
    }
    function refresh(){
      const {cost,same}=quote();
      el('dressing').hidden=!wardrobe;el('fishing').hidden=wardrobe;
      pressed(el('wardrobe'),wardrobe);pressed(el('rods'),!wardrobe);
      if(wardrobe){
        people.forEach((b,i)=>{
          const active=draft.person===i;
          pressed(b,active);b.classList.toggle('wearing',save.person===i);
          portrait(b.querySelector('canvas'),active?draft:{...save.outfits[i],person:i,rod:save.rod});
        });
        for(const {slot,i,b} of clothes){
          const active=draft[slot]===i,equipped=save.outfits[draft.person][slot]===i;
          pressed(b,active);
          b.querySelector('small').textContent=equipped?'✓ 已穿戴':!owns(slot,i)?slots[slot][i].price+' 金币':'已拥有';
        }
      }else{
        rodButtons.forEach((b,i)=>{
          pressed(b,i===draft.rod);
          b.querySelector('small').textContent=i===save.rod?'✓ 已装备':save.owned.includes(i)?'已拥有':fmt(rods[i].price)+' 金币';
        });
        const compare=(key,display)=>{
          const from=display(rods[save.rod]),to=display(rods[draft.rod]);
          text(key,from===to?to:from+'  →  '+to);
        };
        compare('chance',r=>r.rate+'%');compare('multiplier',r=>'×'+r.mult);compare('example',r=>30*r.mult+' 金币');
      }
      const short=cost>save.coins;
      const msg=same?(wardrobe?'每位钓手分别保存搭配':'手动投准有额外加成'):
        short?'还差 '+fmt(cost-save.coins)+' 金币，试用免费':cost?'买后剩余 '+fmt(save.coins-cost)+' 金币':wardrobe?'已拥有，可直接穿戴':'已拥有，可直接装备';
      text('bill',msg);
      text('apply',same?(wardrobe?'已穿戴':'已装备'):cost?(wardrobe?'购买并穿戴':'购买并装备')+' · '+fmt(cost):wardrobe?'保存搭配':'装备鱼竿');
      el('apply').disabled=short||same;el('undo').disabled=same;
    }
    function chooseTab(isWardrobe){
      wardrobe=isWardrobe;draft=worn();text('shopNote','');refresh();
    }
    function apply(){
      const {cost,same}=quote();
      if(same||save.coins<cost)return;
      save.coins-=cost;
      if(wardrobe){
        save.person=draft.person;
        save.outfits[draft.person]={hat:draft.hat,coat:draft.coat,box:draft.box};
        if(!save.boxes.includes(draft.box))save.boxes.push(draft.box);
        for(const k of ['hat','coat'])if(draft[k])save[k]=true;
      }else{
        save.rod=draft.rod;
        if(!save.owned.includes(save.rod))save.owned.push(save.rod);
      }
      write();refresh();
      note((wardrobe?'搭配已保存':'已装备'+rods[save.rod].name+'竿')+(live()?' · 下一竿生效':'')+(volatile?' · 仅本次有效':''));
    }
    function play(active){
      trial=active?performance.now():null;pressed(el('sit'),!active);pressed(el('swing'),active);
    }
    function hide(){
      shop.hidden=true;el('hud').hidden=false;play(false);el('store').focus();
    }
    function show(){
      shop.hidden=false;el('hud').hidden=true;chooseTab(true);play(false);el('wardrobe').focus();
    }
    people.forEach((b,i)=>b.addEventListener('click',()=>{
      if(i===draft.person)return;
      draft={person:i,...save.outfits[i],rod:save.rod};text('shopNote','');refresh();redraw();
    }));
    const actions={wardrobe:()=>chooseTab(true),rods:()=>chooseTab(false),undo:()=>chooseTab(wardrobe),
      apply,exit:hide,sit:()=>play(false),swing:()=>play(true)};
    for(const [id,fn] of Object.entries(actions))el(id).addEventListener('click',()=>{fn();redraw()});
    function keys(e){
      if(e.code==='Escape'||e.code==='KeyB'){
        e.preventDefault();hide();redraw();
      }else if(e.code==='Tab'){
        const available=[...shop.querySelectorAll('button:enabled')].filter(b=>b.getClientRects().length);
        const focused=shop.ownerDocument.activeElement,i=available.indexOf(focused);
        e.preventDefault();
        available[(i+(e.shiftKey?-1:1)+available.length)%available.length].focus();
      }
    }
    function preview(draw){
      const now=performance.now();
      if(now>notice&&el('shopNote').textContent)text('shopNote','');
      if(trial!==null&&now-trial>=8000)play(false);
      const t=trial===null?0:(now-trial)/1000;
      const pose=Motion.solve(t,false,now/1000,[560,497],[337,559],trial!==null);
      draw(pose,{...draft,level:save.level},wardrobe?1.82:1.26);
    }
    money();
    return {worn,award,show,preview,keys,improve,save,get volatile(){return volatile},get open(){return !shop.hidden},get moving(){return trial!==null}};
  }
  return {create,rods,key,validate,demo};
})();
