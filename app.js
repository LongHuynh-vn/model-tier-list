'use strict';
const $=id=>document.getElementById(id);
function el(tag,cls='',text=''){const e=document.createElement(tag);e.className=cls;e.textContent=text;return e}
const encode=s=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);
function icon(n){const i=el('img','icon');i.src=encode(icons[n]);i.alt='';i.draggable=false;return i}
for(const b of document.querySelectorAll('[data-icon]')){b.prepend(icon(b.dataset.icon));if(b.title)b.setAttribute('aria-label',b.title)}
function button(text,action,cls='',i){const b=el('button',cls,text);b.type='button';b.onclick=action;if(i)b.prepend(icon(i));return b}
function option(label,value){return new Option(label,value)}
const board=$('board'),tray=$('tray'),dialog=$('dialog'),form=$('form'),catalog=$('catalog'),results=$('results');
const refNames=original.flatMap(t=>t[2]);
const widths=new Map(refNames.map((x,i)=>[x,refWidths[i]]));
const base=groups.flatMap(([brand,company,ns])=>ns.split('|').map(name=>({brand,company,name:name==='Kimi K2.8'?'Kimi K2.8 Preview':name,id:name})));
const items=new Map(base.map(v=>[v.id,v]));
const companies=new Map(groups.map(([id,c])=>[id,c]));
companies.set('','Other');
const emptyRows=()=>original.map(([label,color])=>[label,color,[]]);
const fresh=()=>({version:2,rows:emptyRows(),pool:[],edits:{}});
function loadBoard(saved){
 if(!saved?.rows?.length||!Array.isArray(saved.pool)||!saved.edits)return fresh();
 // Clear only untouched defaults from the first release. Keep personal boards.
 if(!saved.version&&!Object.keys(saved.edits).length){
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if((same(saved.rows,original)&&!saved.pool.length)||
     (same(saved.rows,emptyRows())&&same(saved.pool,refNames)))return fresh();
 }
 return {...saved,version:2}
}
const key='model-ranking-lh-1';
let data=fresh(),undo=[],redo=[],lastSaved=true,toastTimer;
try{data=loadBoard(JSON.parse(localStorage.getItem(key)))}catch{}
function model(id){return data.edits[id]||items.get(id)}
function all(){return [...new Set([...refNames,...Object.keys(data.edits),...items.keys()])]}
function save(){try{localStorage.setItem(key,JSON.stringify(data));lastSaved=true}catch{lastSaved=false}}
function change(fn){undo.push(JSON.stringify(data));if(undo.length>80)undo.shift();redo=[];fn();save();render()}
function historyMove(from,to){if(!from.length)return;to.push(JSON.stringify(data));data=JSON.parse(from.pop());save();render()}
function toast(s){clearTimeout(toastTimer);$('message').textContent=s;$('message').hidden=false;toastTimer=setTimeout(()=>$('message').hidden=true,2200)}
function tint(hex){let [r,g,b]=hex.slice(1).match(/../g).map(s=>parseInt(s,16));return r*.299+g*.587+b*.114<135?'#fff':'#000'}
function logo(brand){if(!logos[brand])return null;const i=el('img',brand);i.alt='';i.src=encode(logos[brand]);i.draggable=false;return i}
const metric=document.createElement('canvas').getContext('2d');
function measure(s){metric.font='800 46.5px Inter, Arial, sans-serif';metric.letterSpacing='-2.1px';return metric.measureText(s).width}
function widthOf(m){return widths.get(m.name)??Math.max(145,Math.ceil(measure(m.name)+(logos[m.brand]?165:74)))}
function tile(id,list=false){
 const m=model(id),b=button('',()=>pick(id),list?'item':'tile');b.dataset.id=id;b.title=m.name+' · '+companies.get(m.brand);b.setAttribute('aria-label',m.name);
 const img=logo(m.brand);if(img)b.append(img);b.append(el('span','',m.name));
 if(!list)b.style.width=widthOf(m)/200+'em';
 b.onpointerdown=e=>begin(e,b,id);b.ondragstart=e=>e.preventDefault();return b
}
function fit(){
 for(const n of document.querySelectorAll('.tile:not(.ghost) span')){
  const w=n.parentNode.getBoundingClientRect().right-n.getBoundingClientRect().left-parseFloat(getComputedStyle(n.parentNode).paddingRight);
  n.style.transform='scaleX('+Math.min(1.05,Math.max(.15,w/(n.offsetWidth||1)))+')'
 }
}
new ResizeObserver(fit).observe(board);
document.fonts.load('800 46.5px Inter').catch(()=>{});
document.fonts.ready.then(()=>{render();fit()});
function render(){
 board.replaceChildren();
 data.rows.forEach(([label,color,ids],i)=>{
  const row=el('div','row'),zone=el('div','zone'),b=button('',()=>tier(i),'rank');
  row.dataset.row=i;b.title='Edit tier '+label;b.style.background=color;b.style.color=tint(color);
  const t=el('span','',label);t.style.fontSize=Math.min(.48,1.3/(label.length+.55))+'em';b.append(t);
  zone.append(...ids.map(id=>tile(id)));row.append(b,zone);board.append(row)
 });
 tray.replaceChildren(...data.pool.map(id=>tile(id)));tray.hidden=$('trayLabel').hidden=!data.pool.length;
 $('trayLabel').textContent='Unranked · '+data.pool.length;
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
 $('hint').textContent=lastSaved?'Drag to rank · Click a model or tier to edit':'Your browser is blocking autosave';
 if(!catalog.hidden)showList();
 requestAnimationFrame(fit)
}
function remove(id){for(const row of data.rows)row[2]=row[2].filter(v=>v!==id);data.pool=data.pool.filter(v=>v!==id)}
function put(id,i,target=null,after=false){
 if(target===id)return;
 change(()=>{remove(id);const a=i<0?data.pool:data.rows[i][2],idx=a.indexOf(target);
 a.splice(idx<0?a.length:idx+Number(after),0,id)})
}
function getRank(id){return data.rows.findIndex(t=>t[2].includes(id))}
function simple(s){return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'')}
const months=['All months','January','February','March','April','May','June','July','August','September','October','November','December'];
let scope='cn',visibleIds=[];
const inScope=(id,s)=>s==='all'||(releaseData.has(id)&&(s==='year'||chinaBrands.has(releaseData.get(id)[1])));
function releaseInfo(id){
 const rec=releaseData.get(id);
 if(!rec)return null;
 const [month,brand,source,kind]=rec;
 return {month,brand,source:releaseSources[source],kind,date:months[month]+' 2026'}
}
function matches(s,f,month,mainOnly,query){
 const q=simple(query);
 const ids=all().filter(id=>{
  if(!inScope(id,s))return false;
  const m=model(id),info=releaseInfo(id);
  if(month&&info?.month!==month||mainOnly&&info?.kind!=='Release')return false;
  const company=companies.get(info?.brand??m.brand)||'';
  const aliases={zhipu:'zai zhipu glm',kimi:'moonshot kimi',bytedance:'doubao seed',hunyuan:'tencent hunyuan',muse:'muse meta',claude:'anthropic claude',grok:'xai grok'};
  if(q&&![company,m.name,id,aliases[m.brand]||'',company+' '+m.name].some(v=>simple(v).includes(q)))return false;
  return f==='*'||f===(info?.brand??m.brand)||f==='ref'&&refNames.includes(id)||f==='pool'&&getRank(id)<0||f==='custom'&&!items.has(id)
 });
 if(s!=='all')ids.sort((a,b)=>releaseData.get(b)[0]-releaseData.get(a)[0]||companies.get(releaseData.get(a)[1]).localeCompare(companies.get(releaseData.get(b)[1]))||model(a).name.localeCompare(model(b).name,'en',{numeric:true}));
 return ids
}
function setScope(s){
 scope=s;
 for(const v of ['cn','year','all'])$(v).setAttribute('aria-pressed',String(v===s));
 const brand=$('filter').value;
 const choices=[option('All providers','*'),option('Unranked','pool')];
 if(s==='all')choices.push(option('12 original models','ref'),option('Custom models','custom'));
 const allowed=new Set([...releaseData].filter(([id])=>inScope(id,s)).map(([,row])=>row[1]));
 for(const [id,title] of groups)if(s==='all'||allowed.has(id))choices.push(option(title,id));
 $('filter').replaceChildren(...choices);
 $('filter').value=choices.some(o=>o.value===brand)?brand:'*';
 $('month').hidden=s==='all';$('releaseTools').hidden=s==='all';
 $('month').value='0';$('only').checked=false;
 $('caption').textContent=s==='all'?'All years, including custom models':'Jan 1 – Dec 17, 2026 · Newest month first';
 showList();results.scrollTop=0
}
function showList(){
 const ids=matches(scope,$('filter').value,+$('month').value,$('only').checked,$('search').value);
 visibleIds=ids;
 $('count').textContent=ids.length+' '+(ids.length===1?'model':'models');
 const frag=document.createDocumentFragment();
 let prev=0;
 for(const id of ids){
  const info=releaseInfo(id);
  if(scope!=='all'&&info.month!==prev){
   frag.append(el('h3','period',info.date));prev=info.month
  }
  const b=tile(id,true),i=getRank(id);
  if(info){
   const year=scope==='all'?' · '+info.date:'';
   const extra=info.kind==='Release'||model(id).name.toLowerCase().includes(info.kind.toLowerCase())?'':' · '+info.kind;
   b.children[b.children.length-1].append(el('span','byline',companies.get(info.brand)+year+extra));
   b.title+=' · '+info.date;
  }
  if(i>=0){const s=el('small','',data.rows[i][0]);s.style.color=data.rows[i][1];b.append(s)}
  frag.append(b)
 }
 if(!ids.length)frag.append(el('p','muted','No matches. Try another provider, month or search term.'));
 results.replaceChildren(frag);
 const n=ids.filter(id=>getRank(id)<0&&!data.pool.includes(id)).length;
 $('queue').disabled=!n;$('queue').textContent=n?'Add '+n+' to Unranked':'Nothing to add'
}
$('month').append(...months.map((m,i)=>option(m,String(i))));
for(const s of ['cn','year','all'])$(s).onclick=()=>setScope(s);
$('queue').onclick=()=>{
 const add=visibleIds.filter(id=>getRank(id)<0&&!data.pool.includes(id));
 if(!add.length)return;
 change(()=>data.pool.push(...add));toggle(false);tray.scrollIntoView({block:'start',behavior:'smooth'});
 toast(add.length+' added to Unranked')
};
setScope('cn');
function toggle(open){
 catalog.hidden=!open;document.body.classList.toggle('browsing',open);$('browse').setAttribute('aria-expanded',open);
 if(open){showList();if(innerWidth>840)$('search').focus({preventScroll:true})}
 requestAnimationFrame(fit)
}
for(const id of ['search','filter','month','only'])$(id).oninput=()=>{showList();results.scrollTop=0};
$('browse').onclick=()=>{if(catalog.hidden)setScope('all');toggle(catalog.hidden)};
$('china').onclick=()=>{$('search').value='';$('filter').value='*';setScope('cn');toggle(true)};$('close').onclick=()=>toggle(false);
$('undo').onclick=()=>historyMove(undo,redo);$('redo').onclick=()=>historyMove(redo,undo);
$('dismiss').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog){let r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}};
function modal(title,...children){$('heading').textContent=title;form.className='';form.replaceChildren(...children);form.onsubmit=e=>e.preventDefault();if(!dialog.open)dialog.showModal()}
function field(label,input){const l=el('label','',label);l.append(input);return l}
function entry(v,max=45){const n=el('input');n.value=v;n.maxLength=max;n.required=true;n.pattern='.*\\S.*';n.autocomplete='off';n.oninput=()=>n.setCustomValidity('');return n}
function submit(label,fn){const b=el('button','primary',label);b.type='submit';form.onsubmit=e=>{e.preventDefault();fn()};form.append(b)}
function pick(id){
 const m=model(id),i=getRank(id),choices=el('div','tiers');
 data.rows.forEach(([label,c],j)=>{
 const b=button(label,()=>{dialog.close();if(j!==i)put(id,j);if(innerWidth<=840)toggle(false)},i===j?'chosen':'');
 b.style.background=c;b.style.color=tint(c);choices.append(b)});
 modal(m.name,el('p','muted','Choose a tier'),choices,button('Edit name and logo',()=>edit(id),'','pencil'));
 const info=releaseInfo(id);
 if(info){
  const line=el('div','evidence'),a=el('a','','Source');
  a.href=info.source;a.target='_blank';a.rel='noopener noreferrer';
  line.append(el('small','',companies.get(info.brand)+' · '+info.date+' · '+info.kind),a);form.append(line)
 }
 if(i>=0)form.append(button('Move to Unranked',()=>{dialog.close();put(id,-1)}));
 if(i>=0||data.pool.includes(id))form.append(button('Return to library',()=>{dialog.close();change(()=>remove(id))}));
 if(!items.has(id))form.append(button('Delete model',()=>{dialog.close();change(()=>{remove(id);delete data.edits[id]})},'danger','trash'));
}
function edit(id){
 const m=id?model(id):null,name=entry(m?.name??(catalog.hidden?'':$('search').value.trim()),42),brand=el('select'),dest=el('select');
 name.placeholder='Model name';brand.append(option('No logo',''),...groups.filter(v=>v[0]).map(([k,c])=>option(c,k)));
 brand.value=m?.brand||'';dest.append(option('Unranked','-1'),...data.rows.map(([s],i)=>option(s,i)));
 if(!id){let auto=true;brand.onchange=()=>auto=false;name.addEventListener('input',()=>{if(auto){let key=simple(name.value);if(key.length>1)brand.value=key.startsWith('claude')?'claude':base.find(m=>simple(m.name).startsWith(key)||key.startsWith(simple(m.name).replace(/[0-9].*/,'')))?.brand||''}})}
 modal(m?'Edit model':'Add model',field('Model name',name),field('Logo',brand));
 if(!id)form.append(field('Place in',dest));
 submit('Save',()=>{
  let v=name.value.trim();if(all().some(k=>k!==id&&model(k).name.toLowerCase()===v.toLowerCase())){name.setCustomValidity('A model with this name already exists.');name.reportValidity();return}
  let k=id||'custom-'+Date.now();dialog.close();
  change(()=>{data.edits[k]={name:v,brand:brand.value,id:k};if(!id)(dest.value<0?data.pool:data.rows[+dest.value][2]).push(k)});
  if(!id){toggle(false);if(dest.value<0)tray.scrollIntoView({block:'nearest'})}
 });name.focus();name.select()
}
function tier(index){
 const old=data.rows[index],name=entry(old?.[0]||'',7),color=el('input'),pos=el('select');
 name.placeholder='e.g. S+';color.type='color';color.value=old?.[1]||'#efa6cd';
 for(let i=0;i<data.rows.length+(old?0:1);i++)pos.add(option(String(i+1),i));
 pos.value=old?index:data.rows.length;
 modal(old?'Edit tier':'Add tier',field('Tier name',name),field('Color',color),field('Position from top',pos));
 submit('Save',()=>{dialog.close();change(()=>{if(old)data.rows.splice(index,1);data.rows.splice(+pos.value,0,[name.value.trim(),color.value,old?.[2]||[]])})});
 if(old&&data.rows.length>1)form.append(button('Delete tier',()=>{dialog.close();change(()=>{data.pool.push(...old[2]);data.rows.splice(index,1)})},'danger','trash'));
 name.focus();name.select()
}
function loadPreset(blank){dialog.close();toggle(false);change(()=>{data.rows=structuredClone(original);data.pool=blank?[...refNames]:[];for(const id of refNames)delete data.edits[id];if(blank)data.rows.forEach(r=>r[2]=[])});toast(blank?'12 models ready to rank':'Example ranking loaded')}
function clearBoard(){
 dialog.close();toggle(false);
 if(data.pool.length||data.rows.some(row=>row[2].length)){
  change(()=>{data.pool=[];data.rows.forEach(row=>row[2]=[])});
  toast('Board cleared · Undo to restore')
 }
}
$('start').onclick=clearBoard;
$('options').onclick=()=>{
 modal('Board settings',button('Rank the 12 original models',()=>loadPreset(true),'','layout-grid'),
 button('Load Theo’s ranking',()=>loadPreset(false),'','restore'),
 button('Move all models to Unranked',()=>{dialog.close();change(()=>{for(let r of data.rows)data.pool.push(...r[2].splice(0))})}),
 button('Clear board and keep tiers',clearBoard),
 el('p','muted','Click a tier label to edit its color or position. Changes are saved in this browser. Press ⌘Z or Ctrl+Z to undo.'));form.className='tools'
};
$('newTier').onclick=()=>tier(-1);$('add').onclick=$('create').onclick=()=>edit();
function focusMode(on){document.body.classList.toggle('focus',on);$('exit').hidden=!on;if(on){toggle(false);scrollTo(0,0)}requestAnimationFrame(fit)}
$('view').onclick=()=>focusMode(true);$('exit').onclick=()=>focusMode(false);
document.addEventListener('keydown',e=>{if(dialog.open)return;
 if(e.key==='Escape'){if(active)stop(false);else if(!catalog.hidden)toggle(false);else focusMode(false);return}
 if(e.target.matches('input,select'))return;
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}
 if(e.key==='/'){e.preventDefault();focusMode(false);if(catalog.hidden)setScope('all');toggle(true);$('search').focus()}
});
let active=null,blockClick=false;
function begin(e,b,id){
 if(e.button!==0||active||!e.isPrimary)return;
 active={id,b,p:e.pointerId,x:e.clientX,y:e.clientY,mx:e.clientX,my:e.clientY};
 b.setPointerCapture(e.pointerId)
}
function updateDrop(){
 if(!active?.ghost)return;
 const a=active,{mx:x,my:y}=a,ghost=a.ghost;
 ghost.style.left=(x-ghost.offsetWidth*.46)+'px';ghost.style.top=(y-ghost.offsetHeight*.52)+'px';
 document.querySelectorAll('.drop,.before,.after').forEach(n=>n.classList.remove('drop','before','after'));
 const at=document.elementFromPoint(x,y),row=at?.closest('.row,#tray'),other=at?.closest('.tile');
 a.dest=undefined;a.target=null;
 if(row){row.classList.add('drop');a.dest=row===tray?-1:+row.dataset.row;
  if(other){let r=other.getBoundingClientRect();a.after=x>r.left+r.width/2;a.target=other.dataset.id;if(other!==a.b)other.classList.add(a.after?'after':'before')}}
}
function scrollDuringDrag(){
 if(!active?.ghost)return;
 const y=active.my;if(y<55||y>innerHeight-55){let old=scrollY;scrollBy(0,y<55?-13:13);if(old!==scrollY)updateDrop()}
 requestAnimationFrame(scrollDuringDrag)
}
window.addEventListener('pointermove',e=>{
 const a=active;if(!a||e.pointerId!==a.p)return;a.mx=e.clientX;a.my=e.clientY;
 if(!a.ghost&&Math.hypot(a.mx-a.x,a.my-a.y)>5){
 const g=tile(a.id);g.classList.add('ghost');g.style.fontSize=getComputedStyle(board).fontSize;
 a.b.classList.add('dragging');a.ghost=g;document.body.append(g);document.body.classList.add('moving');requestAnimationFrame(scrollDuringDrag)
 }updateDrop()
});
function stop(commit){
 const a=active;active=null;if(!a?.ghost)return;
 blockClick=true;setTimeout(()=>blockClick=false,100);a.ghost.remove();a.b.classList.remove('dragging');document.body.classList.remove('moving');
 document.querySelectorAll('.drop,.before,.after').forEach(n=>n.classList.remove('drop','before','after'));
 if(commit&&a.dest!==undefined)put(a.id,a.dest,a.target,a.after)
}
window.addEventListener('click',e=>{if(blockClick){e.preventDefault();e.stopImmediatePropagation();blockClick=false}},true);
window.addEventListener('pointerup',e=>{if(active?.p===e.pointerId)stop(true)});
window.addEventListener('pointercancel',e=>{if(active?.p===e.pointerId)stop(false)});
window.addEventListener('blur',()=>stop(false));
async function poster(){
 await document.fonts.ready;
 const images={};
 await Promise.all([...new Set(data.rows.flatMap(r=>r[2].map(id=>model(id).brand)))].filter(b=>logos[b]).map(async b=>{const img=logo(b);await img.decode();images[b]=img}));
 let H=19;
 const rows=data.rows.map(([label,color,ids])=>{
  let x=233,y=0;
  let cards=ids.map(id=>{const m=model(id),w=Math.min(1798,widthOf(m));if(x+w>2034){x=233;y+=161}
   const card={x,y,w,m};x+=w+14;return card});
  let r={label,color,top:H,h:y+200,cards};H+=r.h+6;return r
 });
 H+=13;
 const canvas=document.createElement('canvas'),s=Math.min(1,15900/H);
 canvas.width=Math.round(2048*s);canvas.height=Math.round(H*s);
 const c=canvas.getContext('2d');c.scale(s,s);c.fillStyle='#000';c.fillRect(0,0,2048,H);
 c.imageSmoothingQuality='high';
 function word(str,cx,cy,weight,size,kern,space,center=false){
  c.font=weight+' '+size+'px Inter,Arial,sans-serif';c.letterSpacing=kern+'px';
  const dim=c.measureText(str),cap=c.measureText('H'),scale=Math.min(center?1:1.07,space/dim.width);
  c.save();c.translate(cx,cy);c.scale(scale,1);
  c.fillText(str,center?-dim.width/2:0,cap.actualBoundingBoxAscent/2);
  c.restore()
 }
 for(let r of rows){
  c.fillStyle='#141414';c.fillRect(218,r.top,1830,r.h);c.fillStyle=r.color;c.fillRect(21,r.top,197,r.h);
  c.fillStyle=tint(r.color);word(r.label,119.5,r.top+r.h/2,900,98,-4,168,true);
  for(const {x,y,w,m} of r.cards){
   const cy=r.top+y+100,b=m.brand;
   c.fillStyle='#000';c.beginPath();c.roundRect(x,cy-73.5,w,147,10);c.fill();
   let left=x+37;
   if(images[b]){let size=b==='openai'?45:68;c.drawImage(images[b],x+71-size/2,cy-size/2,size,size);left=x+128}
   c.fillStyle='#fff';word(m.name,left,cy,800,46.5,-1.9,x+w-left-37)
  }
 }
 return canvas
}
$('png').onclick=async()=>{
 const b=$('png');b.disabled=true;
 try{const c=await poster();const blob=await new Promise(r=>c.toBlob(r,'image/png'));if(!blob)throw Error('PNG');
 const a=el('a');a.href=URL.createObjectURL(blob);a.download='model-tier-list.png';document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),30000);toast('PNG created · '+c.width+' × '+c.height)
 }catch(err){console.error(err);toast('Couldn’t export the image. Please try again.')}finally{b.disabled=false}
};
render();
