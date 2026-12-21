const G = (() => {
  const limits = {width:[30,3000],depth:[30,3000],height:[8,1000],gapX:[0,200],gapY:[0,200],tray:[5,1000],wall:[0.8,12],floor:[0.6,12],bed:[50,1000]}
  const defaults = {width:309,depth:383,height:86,gapX:4,gapY:7,tray:64,wall:1.8,floor:2.4,bed:245}
  limits.fit=[.1,.8]
  defaults.fit=.3
  const min = 5
  const clamp = (n,l,h) => Math.max(l,Math.min(n,h))
  const round = n => Math.round(n*10+1e-8)/10
  const fmt = n => String(round(n))
  const leaf = (color=0) => ({color})
  const split = (axis,r,a,b) => ({axis,r,a,b})
  function row(axis,n,color,span,t) {
    if(n===1)return leaf(color)
    const clear=(span-(n-1)*t)/n
    return split(axis,clear/(span-t),leaf(color),row(axis,n-1,color,span-clear-t,t))
  }
  function legacy(count) {
    if (count===1) return leaf()
    const block = (n,c) => split('y',.5,row('x',n,c,c?156.4:143.2,1.8),row('x',n,c,c?156.4:143.2,1.8))
    const left = count===5 ? leaf(0) : split('y',.5,block(1,0),block(3,0))
    const right = count===5 ? row('y',3,1,272.8,1.8) : split('y',.5,block(2,1),block(3,1))
    return split('y',.736,split('x',.478,left,right),leaf(2))
  }
  const separate=(axis,r,a,b)=>({...split(axis,r,a,b),loose:true})
  const fits=(w,h,bed)=>Math.max(w,h)<=bed+1e-5
  const dividerWidth=(t,loose)=>loose?2*t+.5:t
  const newWidth=(cell,t)=>dividerWidth(t,cell.mod.oversized)
  const level=(node,height)=>({...node,level:height})
  function preset(count){
    if(count===1)return leaf()
    const block=(n,c,width,height)=>level(split('y',.5,row('x',n,c,width,1.8),row('x',n,c,width,1.8)),height)
    const left=count===5?leaf():separate('y',.5,block(1,0,142.4,60),block(3,0,142.4,44))
    const right=count===5?separate('y',178.9/267.8,split('y',.5,leaf(1),leaf(1)),leaf(1)):separate('y',.5,block(2,1,154.9,60),block(3,1,154.9,44))
    return separate('y',271.9/368.3,separate('x',142.4/297.3,left,right),leaf(2))
  }
  function validate(doc) {
    if (!doc || typeof doc.title!=='string' || doc.title.length>60) throw Error('Invalid project name')
    const p=doc.p
    if(p&&p.fit===undefined){
      p.fit=.3
      for(const count of [5,19])if(JSON.stringify(doc.root)===JSON.stringify(legacy(count)))doc.root=preset(count)
    }
    for(const [key,[l,h]] of Object.entries(limits)) {
      if (!Number.isFinite(p?.[key]) || p[key]<l || p[key]>h) throw Error('Check the dimensions and print settings.')
    }
    if(p.tray>p.height || p.floor>=p.tray) throw Error('Tray height must exceed the base thickness and fit inside the drawer.')
    let total=0
    function visit(n,depth,inTray=false) {
      if(!n || typeof n!=='object' || ++total>8191 || depth>200) throw Error('Invalid project structure')
      if(n.level!==undefined&&(!Number.isFinite(n.level)||n.level<5||n.level>64))throw Error('Check the section height.')
      if(n.loose!==undefined&&typeof n.loose!=='boolean'||n.loose&&(inTray||!n.axis))throw Error('Check the tray boundaries.')
      if(!n.axis){
        if(![0,1,2,3,4,5].includes(n.color)) throw Error('Unknown color')
        return
      }
      if(!['x','y'].includes(n.axis)|| !Number.isFinite(n.r)||n.r<=0||n.r>=1) throw Error('Check the divider position.')
      visit(n.a,depth+1,!n.loose)
      visit(n.b,depth+1,!n.loose)
    }
    visit(doc.root,0)
    layout(doc)
    return doc
  }
  function outerCorners(x,y,w,h,W,D,margin=0){
    const l=x<=margin+.0001,r=x+w>=W-margin-.0001
    const a=y<=margin+.0001,b=y+h>=D-margin-.0001
    return [r&&b,l&&b,l&&a,r&&a]
  }
  function outline(x,y,w,h,r,corners){
    const [br,bl,tl,tr]=corners.map(on=>on?Math.min(r,w/2,h/2):0)
    return 'M'+(x+tl)+' '+y+'H'+(x+w-tr)+'q'+tr+' 0 '+tr+' '+tr+'V'+(y+h-br)+'q0 '+br+' '+(-br)+' '+br+'H'+(x+bl)+'q'+(-bl)+' 0 '+(-bl)+' '+(-bl)+'V'+(y+tl)+'q0 '+(-tl)+' '+tl+' '+(-tl)+'Z'
  }
  function layout({p,root},fixed) {
    const W=p.width-p.gapX,D=p.depth-p.gapY,t=p.wall
    const cells=[],bars=[],modules=[],byId=new Map(),sizes=new Map()
    const thickness=n=>dividerWidth(t,n.loose)
    function bounds(n) {
      if(!n.axis) return {w:min,h:min}
      const a=bounds(n.a),b=bounds(n.b)
      const m=n.axis==='x'?{w:a.w+b.w+thickness(n),h:Math.max(a.h,b.h)}:{h:a.h+b.h+thickness(n),w:Math.max(a.w,b.w)}
      sizes.set(n,{a,b})
      return m
    }
    const need=bounds(root)
    if(W<need.w+2*t-1e-6||D<need.h+2*t-1e-6) throw Error('This layout needs an insert of at least '+fmt(need.w+2*t)+' × '+fmt(need.h+2*t)+' mm')
    function walk(n,id,x,y,w,h,mod,inheritedHeight=p.tray) {
      const height=n.level===undefined?inheritedHeight:Math.min(p.tray,Math.max(p.floor+.8,round(p.tray*n.level/64)))
      const oversized=!fits(w+2*t,h+2*t,p.bed)
      const horizontal=n.axis==='y',dim=horizontal?'h':'w'
      const auto=!!(n.axis&&!mod&&!n.loose&&oversized)
      const separateHere=auto||n.loose
      const thick=dividerWidth(t,separateHere)
      const room=horizontal?h:w
      const blocked=auto&&room-thick<sizes.get(n).a[dim]+sizes.get(n).b[dim]-1e-6
      if(!mod&&(!separateHere||blocked)){
        mod={id,x:x-t,y:y-t,w:w+2*t,h:h+2*t,height,oversized,cells:[],bars:[]}
        mod.corners=outerCorners(mod.x,mod.y,mod.w,mod.h,W,D)
        modules.push(mod)
      }
      const o={n,id,x,y,w,h,mod,auto:auto&&!blocked}
      byId.set(id,o)
      if(!n.axis){o.corners=outerCorners(x,y,w,h,W,D,t);cells.push(o);mod.cells.push(o);return}
      const width=blocked?t:thick,span=room-width,lo=sizes.get(n).a[dim],hi=span-sizes.get(n).b[dim]
      const desired=fixed?.get(id)
      const pos=clamp(desired===undefined?n.r*span:desired-(horizontal?y:x)-width/2,lo,hi)
      if(desired!==undefined)n.r=pos/span
      Object.assign(o,{span,lo,hi,pos,thick:width,at:(horizontal?y:x)+pos+width/2})
      bars.push(o)
      mod?.bars.push(o)
      if(horizontal) {
        walk(n.a,id+'a',x,y,w,pos,mod,height)
        walk(n.b,id+'b',x,y+pos+width,w,span-pos,mod,height)
      } else {
        walk(n.a,id+'a',x,y,pos,h,mod,height)
        walk(n.b,id+'b',x+pos+width,y,span-pos,h,mod,height)
      }
    }
    walk(root,'r',t,t,W-2*t,D-2*t)
    return {W,D,t,cells,bars,byId,modules}
  }
  function toggleModule(g,id){
    const loose=!g.byId.get(id).n.loose
    for(const b of g.bars){
      if(loose&&id.startsWith(b.id))b.n.loose=true
      if(!loose&&b.id.startsWith(id))delete b.n.loose
    }
  }
  function anchors(g,bar){
    return new Map(g.bars.filter(b=>b!==bar&&b.id.startsWith(bar.id)&&b.n.axis===bar.n.axis).map(b=>[b.id,b.at]))
  }
  function move(doc,bar,position,fixed){
    bar.n.r=clamp(position,bar.lo,bar.hi)/bar.span
    if(fixed.size)layout(doc,fixed)
  }
  function replace(doc,id,node){
    if(id==='r') doc.root=node
    else {
      let parent=doc.root
      for(const k of id.slice(1,-1))parent=parent[k]
      parent[id.at(-1)]=node
    }
  }
  function divide(doc,cell,axis,distance){
    const width=newWidth(cell,doc.p.wall)
    const span=(axis==='x'?cell.w:cell.h)-width
    if(span<2*min-1e-6)throw Error('Two bins require at least '+fmt(2*min+width)+' mm')
    const node=split(axis,clamp(distance,min,span-min)/span,leaf(cell.n.color),leaf(cell.n.color))
    if(cell.n.level)node.level=cell.n.level
    replace(doc,cell.id,node)
  }
  function cutPos(cell,axis,x,y,t){
    t=newWidth(cell,t)
    const v=axis==='x',s=(v?cell.w:cell.h)-t
    if(s<2*min-1e-6)return null
    const d=(v?x-cell.x:y-cell.y)-t/2
    return clamp(Math.abs(s/2-d)<Math.min(3,s*.08)?s/2:round(d),min,s-min)
  }
  return {limits,outline,defaults,clamp,round,fmt,leaf,split,preset,layout,validate,replace,divide,cutPos,anchors,move,toggleModule,newWidth,fits}
})()
