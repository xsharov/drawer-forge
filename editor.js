const $=s=>document.querySelector(s)
const $$=s=>[...document.querySelectorAll(s)]
const icons={
  pen:'M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4',
  folder:'M3 19V5h7l3 3h8v3M3 19l3-8h16l-3 8z',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  down:'M6 9l6 6 6-6',close:'M6 6l12 12M6 18 18 6',
  box:'M12 2 3 7v10l9 5 9-5V7L12 2Zm0 10 9-5M3 7l9 5v10M7.5 4.5l9 5',
  width:'M3 6v12M21 6v12M3 12h18m-4-4 4 4-4 4M7 8l-4 4 4 4',
  height:'M6 3h12M6 21h12M12 3v18m-4-4 4 4 4-4M8 7l4-4 4 4',
  depth:'M4 20 20 4M4 13v7h7M13 4h7v7',
  settings:'M3 7h3m5 0h10M3 17h10m5 0h3M6 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M13 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2.2Q12 12.5 12 14M12 17h.01',
  keyboard:'M2 5h20v14H2zM5 9h.1m3.4 0h.1M12 9h.1m3.4 0h.1M19 9h.1M5 12h.1m3.4 0h.1M12 12h.1m3.4 0h.1M16 12h.1M19 12h.1M8 15h8',
  cursor:'M4 3l6 18 3-8 8-3z',vertical:'M3 4h18v16H3zM12 4v16',horizontal:'M3 4h18v16H3zM3 12h18',
  undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
  redo:'M15 5l6 6-6 6m6-6H10a6 6 0 0 0-6 6v2',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',fit:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  trash:'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7',
  check:'M4 12l5 5 11-11',save:'M4 4h13l3 3v13H4zM8 4v6h8V4M8 20v-6h8v6',
  grid:'M3 3h18v18H3zM12 3v18M3 12h18',
  image:'M3 4h18v16H3zM3 17l5-5 4 4 4-5 5 6M8 8h.1'
}
const icon=(key,s=18)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[key]}"/></svg>`
for(const e of $$('[data-icon]'))e.insertAdjacentHTML('afterbegin',icon(e.dataset.icon,e.tagName==='I'||e.dataset.act==='rename'?16:18))
Model.ready().catch(()=>message('Could not load the 3D engine'))
const canvas=$('#canvas'),modal=$('#modal'),cache='lotok.editor.v1'
let doc={title:'My organizer',p:{...G.defaults},root:G.preset(5)}
try {const saved=localStorage.getItem(cache);if(saved)doc=G.validate(JSON.parse(saved))}catch{}
const ui={view:'2',zoom:1,dx:0,dy:0,sel:'r',tool:'select',preview:null,angle:-.35,pitch:.94}
const past=[],future=[]
let g,frame,drag=null,noticeTimer,confirmAction,space=false
const names={width:'Width',depth:'Depth',height:'Height',gapX:'Width clearance',gapY:'Depth clearance',tray:'Tray height',wall:'Wall thickness',floor:'Jointed base',bed:'Bed size',fit:'Joint clearance'}
const num=(key,val,min,max,step=.1)=>`<span class="num"><input type="number" inputmode="decimal" aria-label="${names[key]||'Divider position'}" data-key="${key}" min="${min}" max="${max}" step="${step}" value="${G.round(val)}">mm</span>`
const fields=keys=>keys.map(k=>`<label class="field"><span>${icons[k]?icon(k,17):''}${names[k]}</span>${num(k,doc.p[k],...G.limits[k])}</label>`).join('')
$('#sizeFields').innerHTML=fields(['width','depth','height'])
$('#extra').innerHTML=fields(['gapX','gapY','tray','wall','floor','bed','fit'])
$('#templates').innerHTML=[1,5,19].map((n,i)=>`<button data-count="${n}">${thumbnail(n)}${['Blank','5 bins','19 bins'][i]}</button>`).join('')
function message(s){
  clearTimeout(noticeTimer)
  $('#toast').textContent=s
  $('#toast').hidden=false
  noticeTimer=setTimeout(()=>$('#toast').hidden=true,3500)
}
function storeDoc(){
  try{
    localStorage.setItem(cache,JSON.stringify(doc))
    $('#saved').innerHTML=icon('check',16)+'Saved locally'
  }catch{$('#saved').textContent='Save as JSON'}
}
function snapshot(){return JSON.stringify(doc)}
function commit(before){
  if(before!==snapshot()){
    past.push(before)
    if(past.length>100)past.shift()
    future.length=0
    storeDoc()
  }
  render()
}
function mutate(fn){
  const before=snapshot()
  try{fn();G.validate(doc);commit(before)}
  catch(e){doc=JSON.parse(before);render();message(e.message)}
}
function history(back){
  const src=back?past:future,dst=back?future:past
  if(!src.length)return
  dst.push(snapshot())
  doc=JSON.parse(src.pop())
  ui.preview=null
  render()
  storeDoc()
}
function reset(){Object.assign(ui,{dx:0,dy:0,zoom:1,angle:-.35,pitch:.94,preview:null})}
function draw(){
  g=G.layout(doc)
  $('#explode').hidden=ui.view!=='3'
  $('#explode').textContent=ui.exploded?'Assemble parts':'Explode parts'
  if(ui.view==='3')Preview.render(canvas,doc,g,ui,!!drag)
  else {
    frame=diagram(doc,g,ui,canvas.clientWidth,canvas.clientHeight)
    canvas.innerHTML=frame.svg
  }
  $('#zoomVal').textContent=Math.round(ui.zoom*100)+'%'
  const n=g.cells.length,ending=n===1?'bin':'bins'
  $('#hint').innerHTML=ui.view==='3'?'Drag to rotate':ui.tool!=='select'?'Click a bin to split it':`<b>${n} ${ending}</b><strong>·</strong><span>Dimensions in mm</span>`
  canvas.style.cursor=ui.view==='3'||space?'grab':ui.tool!=='select'?'crosshair':'default'
}
function selectPanel(){
  const o=g.byId.get(ui.sel)
  let html=''
  if(o?.n.axis){
    const vx=o.n.axis==='x'
    html=`<h2>Divider</h2><p>${vx?'From the left wall':'From the back wall'} of this section</p>
    <div class="nudges"><button data-act="nudgeDown" title="Decrease by 1 mm">${icon('minus')}</button>${num('pos',o.pos,o.lo,o.hi)}<button data-act="nudgeUp" title="Increase by 1 mm">${icon('plus')}</button></div>
    <label class="loose"><input type="checkbox" id="loose" ${o.n.loose?'checked':''}>Always print separately</label>
    ${o.auto?'<p>Split along this divider to fit the print bed.</p>':''}
    <button class="delete" data-act="delete">${icon('trash',16)}Remove divider</button>`
  }else if(o){
    html=`<h2 class="cell">Bin</h2><div class="dim">${G.fmt(o.w)} × ${G.fmt(o.h)} mm</div><div class="colors">${palette.map(([fill,,,label],i)=>`<button data-color="${i}" title="${label}" style="background:${fill}" class="${i===o.n.color?'active':''}"></button>`).join('')}</div>
    <div class="pair"><button data-half="x" title="Split into equal columns">${icon('vertical')}Halve</button><button data-half="y" title="Split into equal rows">${icon('horizontal')}Halve</button></div>`
  }else html='<h2>Edit layout</h2><p>Select a bin or drag a divider. To add a divider, choose a direction above the layout.</p>'
  $('#selection').innerHTML=html
}
function sizeTitle(){
  const el=$('#title')
  const ctx=document.createElement('canvas').getContext('2d')
  ctx.font='550 15px "Segoe UI", Arial'
  el.style.width=Math.max(45,ctx.measureText(el.value).width+14)+'px'
}
function render(){
  draw()
  if(!g.byId.has(ui.sel))ui.sel=null
  $('#title').value=doc.title
  sizeTitle()
  for(const el of $$('input[data-key]'))if(el.dataset.key!=='pos')el.value=doc.p[el.dataset.key]
  $('#overall').innerHTML='<span>Insert</span><strong>'+[g.W,g.D,doc.p.tray].map(G.fmt).join(' × ')+' mm</strong>'
  for(const b of $$('[data-tool]'))b.classList.toggle('active',b.dataset.tool===ui.tool&&ui.view==='2')
  for(const b of $$('[data-view]'))b.classList.toggle('active',b.dataset.view===ui.view)
  for(const b of $$('[data-count]'))b.classList.toggle('active',JSON.stringify(G.preset(+b.dataset.count))===JSON.stringify(doc.root))
  $('[data-act=undo]').disabled=!past.length
  $('[data-act=redo]').disabled=!future.length
  selectPanel()
}
function tool(mode){
  if(ui.view==='3')reset()
  Object.assign(ui,{tool:mode,view:'2',preview:null})
  if(mode!=='select')ui.sel=null
  render()
}
function split(cell,axis,pos){
  mutate(()=>{G.divide(doc,cell,axis,pos);ui.sel=cell.id;ui.preview=null})
}
function moveTo(n){
  const o=g.byId.get(ui.sel)
  if(o?.n.axis)mutate(()=>G.move(doc,o,n,G.anchors(g,o)))
}
function remove(){
  const o=g.byId.get(ui.sel)
  if(!o?.n.axis)return
  const {a,b}=o.n
  const apply=()=>mutate(()=>{
    G.replace(doc,o.id,a.axis||!b.axis?a:b)
    ui.sel=o.id
    ui.preview=null
  })
  if(a.axis&&b.axis)confirmBox('Merge sections?', 'Keep the dividers '+(o.n.axis==='x'?'on the left':'at the back')+'. The other dividers in this section will be removed.',apply)
  else apply()
}
function zoom(f,x=canvas.clientWidth/2,y=canvas.clientHeight/2){
  const v=G.clamp(ui.zoom*f,.35,6),ratio=v/ui.zoom
  ui.dx=(ui.dx+canvas.clientWidth/2-x)*ratio+x-canvas.clientWidth/2
  ui.dy=(ui.dy+canvas.clientHeight/2-y)*ratio+y-canvas.clientHeight/2
  ui.zoom=v;ui.preview=null;draw()
}
function point(e){
  const r=canvas.getBoundingClientRect()
  return {x:(e.clientX-r.left-frame.ox)/frame.scale,y:(e.clientY-r.top-frame.oy)/frame.scale}
}
function targetAt(e){
  const {x,y}=point(e)
  return g.cells.find(c=>x>=c.x&&x<=c.x+c.w&&y>=c.y&&y<=c.y+c.h)
}
function preview(e){
  const c=targetAt(e)
  if(!c)return null
  const {x,y}=point(e)
  const pos=G.cutPos(c,ui.tool,x,y,g.t)
  return pos==null?null:{id:c.id,axis:ui.tool,pos}
}
canvas.addEventListener('pointerdown',e=>{
  if(drag||e.button===2)return
  if($('#sidebar').classList.contains('show')){$('#sidebar').classList.remove('show');return}
  canvas.focus({preventScroll:true})
  const bar=e.target.closest('[data-bar]')?.dataset.bar
  const cell=ui.view==='2'?targetAt(e):null
  const state={id:e.pointerId,x:e.clientX,y:e.clientY,before:snapshot(),start:{...ui}}
  ui.preview=null
  if(space||e.button===1)drag={...state,mode:'pan'}
  else if(ui.view==='3')drag={...state,mode:'spin'}
  else if(bar){
    ui.sel=bar
    const o=g.byId.get(bar)
    drag={...state,mode:'move',axis:o.n.axis,pos:o.pos,fixed:G.anchors(g,o)}
  }else if(cell&&ui.tool!=='select'){
    const a=preview(e)
    if(!a){message('This bin is too small to split here.');return}
    drag={...state,mode:'create',cell}
    ui.preview=a
  }else if(cell){ui.sel=cell.id;render();return}
  else {ui.sel=null;drag={...state,mode:'pan'}}
  canvas.setPointerCapture(e.pointerId)
  render()
})
canvas.addEventListener('pointermove',e=>{
  if(!drag){
    if(ui.tool!=='select'&&ui.view==='2'){
      const a=preview(e)
      if(JSON.stringify(a)!==JSON.stringify(ui.preview)){ui.preview=a;draw()}
    }
    return
  }
  if(e.pointerId!==drag.id)return
  const x=e.clientX-drag.x,y=e.clientY-drag.y
  if(drag.mode==='pan'){
    ui.dx=drag.start.dx+x;ui.dy=drag.start.dy+y
  }else if(drag.mode==='spin'){
    ui.angle=drag.start.angle+x*.009
    ui.pitch=G.clamp(drag.start.pitch-y*.008,.18,1.53)
  }else if(drag.mode==='create'){
    ui.preview=preview(e)
  }else{
    const o=g.byId.get(ui.sel)
    const raw=drag.pos+(drag.axis==='x'?x:y)/frame.scale
    G.move(doc,o,e.shiftKey?Math.round(raw/5)*5:G.round(raw),drag.fixed)
    const input=$('[data-key=pos]')
    if(input)input.value=G.round(o.n.r*o.span)
  }
  draw()
})
function stopDrag(e,cancel=false){
  if(!drag||e&&e.pointerId!==drag.id)return
  const d=drag
  drag=null
  if(canvas.hasPointerCapture(d.id))canvas.releasePointerCapture(d.id)
  const a=ui.preview
  ui.preview=null
  if(cancel){doc=JSON.parse(d.before);Object.assign(ui,d.start,{preview:null});render();return}
  if(d.mode==='create'&&a)split(g.byId.get(a.id),a.axis,a.pos)
  else commit(d.before)
}
canvas.addEventListener('pointerup',e=>stopDrag(e))
canvas.addEventListener('pointercancel',e=>stopDrag(e,true))
canvas.addEventListener('lostpointercapture',e=>stopDrag(e,true))
canvas.addEventListener('pointerleave',()=>{if(!drag&&ui.preview){ui.preview=null;draw()}})
canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  if(drag)return
  const r=canvas.getBoundingClientRect()
  zoom(e.deltaY<0?1.12:1/1.12,e.clientX-r.left,e.clientY-r.top)
},{passive:false})
document.addEventListener('change',e=>{
  const el=e.target,key=el.dataset.key
  if(el.id==='title')mutate(()=>doc.title=el.value.trim()||'My organizer')
  if(el.id==='loose'){
    const o=g.byId.get(ui.sel)
    const apply=()=>mutate(()=>G.toggleModule(g,o.id))
    if(o.n.loose&&g.bars.some(b=>b!==o&&b.n.loose&&b.id.startsWith(o.id))||!o.n.loose&&g.bars.some(b=>b!==o&&o.id.startsWith(b.id)&&!b.n.loose)){
      el.checked=!!o.n.loose
      confirmBox('Change tray boundaries?',o.n.loose?'Nested sections will share walls in a single tray when they fit the bed.':'To lift this section out, the surrounding dividers must also become tray boundaries.',apply)
    }else apply()
    return
  }
  if(!key)return
  const val=el.valueAsNumber
  if(!Number.isFinite(val)){render();return}
  if(key==='pos'){moveTo(val);return}
  const [l,h]=G.limits[key]
  if(val<l||val>h){message('Enter a value between '+G.fmt(l)+' and '+G.fmt(h)+' mm');render();return}
  mutate(()=>{
    const p=doc.p
    if(key==='height')p.tray=G.clamp(G.round(p.tray*val/p.height),5,G.round(val))
    p[key]=G.round(val)
    reset()
  })
})
$('#title').addEventListener('input',sizeTitle)
function popup(title,html){
  $('.modalTitle h2').textContent=title
  $('#modalBody').innerHTML=html
  modal.showModal()
}
function confirmBox(title,body,cb){
  confirmAction=cb
  popup(title,'<p>'+body+'</p><div class="actions"><button data-act="close">Cancel</button><button data-act="confirm" class="primary">Apply</button></div>')
}
function exportPanel(){
  let summary,error,errorText
  try{
    const plan=Joints.plan(g,doc.p)
    summary='Trays '+plan.groups.length+' · parts '+plan.parts.length+' · joints '+plan.count
    errorText=plan.count?'Only oversized bins need joints. The ZIP includes a test pair with a clearance of '+G.fmt(doc.p.fit)+' mm.':'All trays fit the print bed. No joints needed.'
  }catch(e){error=e.message;summary='Check layout'}
  const lines=[
    ['json','save','Project · JSON','Keep editing on another device'],
    ['svg','image','Drawing · SVG','Top view with internal dimensions'],
    ['parts','grid','Printable parts · ZIP',summary],
    ['stl','box','Uncut assembly · STL',G.fmt(g.W)+' × '+G.fmt(g.D)+' × '+G.fmt(doc.p.tray)+' mm'+(Math.max(g.W,g.D)>doc.p.bed?' · exceeds bed size':'')]
  ]
  popup('Export',lines.map(([k,ic,t,s])=>`<button data-save="${k}" ${k==='parts'&&error?'disabled':''}>${icon(ic,23)}<span>${t}<small>${s}</small></span></button>`).join('')+'<p>'+(error||'Print bed '+G.fmt(doc.p.bed)+' × '+G.fmt(doc.p.bed)+' mm. '+errorText)+'</p>')
}
async function download(k){
  if(k==='parts'||k==='stl'){
    await Model.ready()
    await new Promise(resolve=>requestAnimationFrame(resolve))
  }
  let data,ext=k
  if(k==='json')data=JSON.stringify(doc,null,2)
  if(k==='svg'){
    const copy={...ui,view:'2',sel:null,preview:null,zoom:1,dx:0,dy:0,print:true}
    const svg=diagram(doc,g,copy,Math.max(900,g.W*4+200),Math.max(880,g.D*4+220)).svg
    data=new Blob([svg],{type:'image/svg+xml'})
  }
  if(k==='stl')data=Model.stl(Model.build(doc,g,true).meshes)
  if(k==='parts'){data=Print.bundle(doc,g);ext='zip'}
  const a=document.createElement('a')
  a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:k==='json'?'application/json':'application/octet-stream'}))
  a.download=doc.title.replace(/[^\p{L}\p{N} _.-]/gu,'_')+'.'+ext
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  modal.close()
}
$('#file').onchange=async e=>{
  const f=e.target.files[0]
  e.target.value=''
  if(!f)return
  try{
    if(f.size>2e6)throw Error('File is too large')
    const project=G.validate(JSON.parse(await f.text()))
    mutate(()=>{doc=project;reset();ui.sel='r';ui.view='2';ui.tool='select'})
    $('#sidebar').classList.remove('show')
  }catch{message('Could not load the project. Choose a JSON file exported from Drawer Forge.')}
}
const actions={
  explode:()=>{ui.exploded=!ui.exploded;draw()},
  open:()=>$('#file').click(),rename:()=>$('#title').select(),export:exportPanel,
  close:()=>modal.close(),confirm:()=>{modal.close();confirmAction?.()},
  undo:()=>history(true),redo:()=>history(false),delete:remove,
  plus:()=>zoom(1.2),minus:()=>zoom(1/1.2),resetZoom:()=>{reset();draw()},fit:()=>{reset();draw()},
  nudgeDown:()=>moveTo(G.round(g.byId.get(ui.sel).pos-1)),nudgeUp:()=>moveTo(G.round(g.byId.get(ui.sel).pos+1)),
  panel:()=>$('#sidebar').classList.toggle('show'),
  options:()=>{$('#extra').hidden=!$('#extra').hidden;$('#options').setAttribute('aria-expanded',!$('#extra').hidden)},
  help:()=>popup('How to use','<p>1. Enter the inside dimensions of your drawer. Clearance is the total space left across each axis. Set the usable side of your square print bed under Clearance and printing.</p><p>2. Choose Vertical or Horizontal and click inside a bin. Hold and drag to adjust placement. The tool stays active for repeated splits.</p><p>3. Choose Select to drag a divider or enter its position. Measurements show clear space inside the bin. Select a bin to change its color or divide it in half.</p><p>4. Trays split along dividers first, with a 0.5 mm gap. Oversized bins get dovetails. Unsplit trays have a base 0.4 mm thinner than the jointed base, with a minimum of 0.6 mm.</p><p>5. In 3D, choose Explode parts to inspect the joints. Export Printable parts for individual STLs, or save a JSON project for later.</p>'),
  keys:()=>popup('Keyboard shortcuts','<dl><dt>Select</dt><dd>V or Esc</dd><dt>Vertical divider</dt><dd>X</dd><dt>Horizontal divider</dt><dd>Y</dd><dt>Move 1 mm</dt><dd>Arrow keys</dd><dt>Move in 5 mm steps</dt><dd>Shift</dd><dt>Remove divider</dt><dd>Delete</dd><dt>Undo / redo</dt><dd>Ctrl Z / Ctrl Y</dd><dt>Pan</dt><dd>Space + drag</dd><dt>Fit to view</dt><dd>0</dd><dt>Save JSON</dt><dd>Ctrl S</dd></dl>')
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||drag)return
  const d=b.dataset
  try{
    if(d.act)actions[d.act]()
    if(d.tool)tool(d.tool)
    if(d.view){reset();ui.view=d.view;ui.tool='select';render()}
    if(d.count){
      mutate(()=>{doc.root=G.preset(+d.count);reset();ui.view='2';ui.tool='select';ui.sel='r'})
      $('#sidebar').classList.remove('show')
    }
    if(d.color)mutate(()=>g.byId.get(ui.sel).n.color=+d.color)
    if(d.half){
      const o=g.byId.get(ui.sel)
      split(o,d.half,((d.half==='x'?o.w:o.h)-G.newWidth(o,g.t))/2)
      $('#sidebar').classList.remove('show')
    }
    if(d.save){
      b.disabled=true
      download(d.save).catch(e=>{modal.close();message(e.message)}).finally(()=>b.disabled=false)
    }
  }catch(err){modal.close();message(err.message)}
})
document.addEventListener('keydown',e=>{
  if(modal.open)return
  if(e.target.tagName==='INPUT'){
    if(e.key==='Escape'){render();e.target.blur()}
    if(e.key==='Enter')e.target.blur()
    return
  }
  if(e.key==='Escape'){
    if(drag)stopDrag(null,true)
    else {$('#sidebar').classList.remove('show');tool('select')}
    return
  }
  if(drag)return
  const k=e.code,ctrl=e.ctrlKey||e.metaKey
  if(ctrl){
    if(!['KeyZ','KeyY','KeyS'].includes(k))return
    e.preventDefault()
    if(k==='KeyS')download('json')
    else history(k==='KeyZ'&&!e.shiftKey)
    return
  }
  if(k==='Space'){space=true;e.preventDefault()}
  if(k==='KeyV')tool('select')
  if(k==='KeyX')tool('x')
  if(k==='KeyY')tool('y')
  if(k==='Digit0')actions.fit()
  if(k==='Delete'||k==='Backspace'){e.preventDefault();remove()}
  if(k.startsWith('Arrow')&&g.byId.get(ui.sel)?.n.axis){
    e.preventDefault()
    moveTo(G.round(g.byId.get(ui.sel).pos+(['ArrowLeft','ArrowUp'].includes(k)?-1:1)*(e.shiftKey?5:1)))
  }
})
window.addEventListener('keyup',e=>{if(e.code==='Space'){space=false;draw()}})
window.addEventListener('blur',()=>{space=false;if(drag)stopDrag(null,true)})
modal.addEventListener('click',e=>{if(e.target===modal)modal.close()})
new ResizeObserver(draw).observe(canvas)
render()
storeDoc()
