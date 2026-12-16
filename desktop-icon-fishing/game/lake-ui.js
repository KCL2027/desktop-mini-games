'use strict';
function lakeUI(el,art,shop,redraw,currentLevel,notify){
  const {levels,species,ranks,sprite}=Fishery,{save}=shop;
  const bank=el('renovate'),book=el('field'),hud=el('hud');
  const text=(id,s)=>el(id).textContent=s,fmt=n=>n.toLocaleString('zh-CN');
  const pressed=(node,active)=>node.setAttribute('aria-pressed',String(active));
  let overlay=null,selected=0,preview=false,lastSeen=-1;
  function illustrate(cv,i){
    const c=cv.getContext('2d'),[sheet,x,y,w,h]=sprite(art,i);
    c.clearRect(0,0,cv.width,cv.height);
    const fit=Math.min(cv.width/w,cv.height/h);
    c.drawImage(sheet,x,y,w,h,(cv.width-w*fit)/2,(cv.height-h*fit)/2,w*fit,h*fit);
  }
  if(species.length>Fishery.builtin)el('entries').classList.add('many');
  const entries=species.map((s,i)=>{
    const b=document.createElement('button');
    b.innerHTML='<canvas width="234" height="80"></canvas><span>'+s.name+'</span><small></small>';
    illustrate(b.firstChild,i);b.onclick=()=>{selected=i;describe()};
    el('entries').append(b);return b;
  });
  const odds=ranks.map((rank,i)=>{
    const row=document.createElement('div');
    row.innerHTML='<canvas width="224" height="76"></canvas><span>'+rank+'</span><b></b>';
    illustrate(row.firstChild,[1,2,0][i]);el('odds').append(row);return row;
  });
  function updateHUD(){
    const count=species.filter((_,i)=>Fishery.entry(save,i)).length;
    text('seen',count+'/'+species.length);
    text('lakeName',levels[currentLevel()].name);
    text('lakeLink',currentLevel()<levels.length-1?'升级 ↑':'已修整 ✓');
    text('completion','已收集  '+count+' / '+species.length);
  }
  function describe(){
    const s=species[selected],entry=Fishery.entry(save,selected),home=levels[s.level].name;
    entries.forEach((b,i)=>{
      const record=Fishery.entry(save,i),unlocked=save.level>=species[i].level;
      b.classList.toggle('known',!!record);
      b.classList.toggle('locked',!unlocked);
      b.lastChild.textContent=record?fmt(record.count)+' 尾':unlocked?'待钓获':levels[species[i].level].name+'解锁';
      pressed(b,i===selected);
    });
    illustrate(el('sample'),selected);
    text('folio','图鉴  '+String(selected+1).padStart(2,'0')+'   /   '+s.mark);
    text('fishName',s.name);text('lore',s.lore);
    text('best',entry?'最高品质 · '+ranks[entry.best]:s.level>save.level?'尚未解锁':'未入谱');
    text('quantity',entry?fmt(entry.count)+' 尾':'0 尾');
    text('longest',entry?entry.max.toFixed(1)+' cm':'—');
    text('origin',entry?levels[entry.origin].name:'—');
    text('first',entry?'首次钓获于 '+new Date(entry.first).toLocaleDateString('zh-CN')+'   ·   '+home+'起出没':
      (save.level<s.level?'修整到'+home+'就能遇见它':'从'+home+'起出没，钓到后记录首获日期和长度'));
  }
  function compare(){
    const here=levels[save.level],next=levels[save.level+1],view=preview&&next?next:here;
    const changing=view!==here,waiting=currentLevel()!==save.level;
    text('funds',fmt(save.coins));el('prospect').hidden=!next||waiting;
    pressed(el('present'),!changing);pressed(el('prospect'),changing);
    el('forecast').hidden=!changing;
    text('stage',changing?here.name+'  →  '+next.name:here.name+' · '+(waiting?'即将启用':'当前'));
    text('habitat',view.route+'   ·   '+view.species+' 种鱼');
    text('changes',view.detail);
    odds.forEach((row,i)=>row.lastChild.textContent=here.odds[i]+'%'+(changing?'  →  '+view.odds[i]+'%':''));
    const short=changing?next.price-save.coins:0;
    el('upgrade').hidden=!changing;
    el('upgrade').disabled=short>0;
    text('difference',waiting?'本竿结束后启用新塘景':!changing?(next?'可预览下一阶段的岸景与鱼群':'鱼塘已修整至最高阶段'):
      short>0?'还差 '+fmt(short)+' 金币':'升级后剩余 '+fmt(-short)+' 金币');
    if(changing)text('upgrade','确认升级 · '+fmt(next.price)+' 金币');
  }
  function change(value){
    preview=!!value&&!!levels[save.level+1]&&currentLevel()===save.level;
    compare();redraw();
  }
  function open(id){
    hud.hidden=true;
    overlay=id==='journal'?book:bank;overlay.hidden=false;
    updateHUD();
    if(overlay===book){
      if(lastSeen>=0)selected=lastSeen;
      lastSeen=-1;el('journal').classList.remove('fresh');
      describe();entries[selected].focus();
    }else{
      change(true);el(preview?'prospect':'present').focus();
    }
  }
  function close(){
    const wasBook=overlay===book;
    overlay.hidden=true;overlay=null;preview=false;hud.hidden=false;
    el(wasBook?'journal':'improve').focus();redraw();
  }
  for(const view of [book,bank])view.querySelector('.leave').onclick=close;
  el('present').onclick=()=>change(false);el('prospect').onclick=()=>change(true);
  el('upgrade').onclick=()=>{
    if(overlay!==bank||!preview||save.level!==currentLevel())return;
    const next=save.level+1;
    if(!shop.improve(next))return;
    updateHUD();
    notify(levels[next].name+(next===currentLevel()?' · 新鱼路已开放':' · 下一竿生效')+(shop.volatile?' · 仅本次有效':''));
    close();
  };
  function update(kind){
    updateHUD();
    if(kind!==undefined&&overlay!==book){
      lastSeen=kind;el('journal').classList.add('fresh');
    }
    if(overlay===bank)compare();
    if(overlay===book)describe();
  }
  function keys(e){
    if(e.code==='Escape'||(overlay===bank?e.code==='KeyE':e.code==='KeyG')){
      e.preventDefault();close();
    }else if(overlay===book&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){
      e.preventDefault();
      const delta=['ArrowUp','ArrowLeft'].includes(e.code)?-1:1;
      selected=(selected+entries.length+delta)%entries.length;describe();entries[selected].focus();
    }else if(e.code==='Tab'){
      const list=[...overlay.querySelectorAll('button:enabled')].filter(b=>b.getClientRects().length);
      const idx=list.indexOf(overlay.ownerDocument.activeElement);
      e.preventDefault();list[(idx+(e.shiftKey?-1:1)+list.length)%list.length].focus();
    }
  }
  updateHUD();
  return {open,keys,update,get visible(){return !!overlay},get preview(){return overlay===bank&&preview}};
}
