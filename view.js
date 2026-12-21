const palette=[
  ['#cee4dc','#9abcb1','#305f56','Mint'],
  ['#f8debf','#dab791','#86552f','Peach'],
  ['#cfdfed','#9eb7cc','#395d79','Blue'],
  ['#e4d9f1','#b9a7ce','#614c7a','Lilac'],
  ['#ece8b9','#c9bf7e','#696128','Lemon'],
  ['#e5e8e7','#bfc9c6','#4c635b','Gray']
]
const textAt=(x,y,s,size=13,c='#60716a',extra='')=>`<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" fill="${c}" font-size="${size}" font-weight="550" ${extra}>${s}</text>`
function thumbnail(count) {
  const {cells}=G.layout({p:G.defaults,root:G.preset(count)})
  return '<svg viewBox="-8 -8 321 392"><rect x="-2" y="-2" width="309" height="380" rx="33" fill="#758e86"/>'+cells.map(c=>`<path d="${G.outline(c.x+4,c.y+4,c.w-8,c.h-8,15,c.corners)}" fill="${count===1?'#f8faf8':palette[c.n.color][0]}"/>`).join('')+'</svg>'
}
function diagram(doc,g,ui,vw,vh) {
  const {W,D,t}=g
  const {zoom,dx,dy,sel,tool}=ui
  const small=vw<560,mobile=innerWidth<=800
  const top=mobile?80:96,bottom=mobile?110:86
  const scale=Math.max(.02,Math.min((vw-(small?83:140))/W,(vh-top-bottom-30)/D))*zoom
  const ox=(vw-W*scale)/2+(small?13:10)+dx,oy=(vh+top-bottom+26-D*scale)/2+dy
  const w=W*scale,h=D*scale
  const px=x=>ox+scale*x,py=y=>oy+scale*y
  const rect=(x,y,w,h,r,fill,attr='')=>`<rect x="${x}" y="${y}" width="${Math.max(0,w)}" height="${Math.max(0,h)}" rx="${Math.max(0,Math.min(r,w/2,h/2))}" fill="${fill}" ${attr}/>`
  const dim=(len,n,tm)=>`<g transform="${tm}" pointer-events="none"><path d="M0 -5V6 M${len} -5V6 M0 0H${len} M-3 3L3 -3 M${len-3} 3l6 -6" stroke="#8c9e96" stroke-width="1"/>${rect(len/2-36,-10,72,20,5,'#f5f7f5')}${textAt(len/2,0,G.fmt(n)+' mm',12,'#61726a')}</g>`
  const base=`<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="0 0 ${vw} ${vh}" font-family="Segoe UI,Arial,sans-serif" style="user-select:none">`
  let svg=base+`<defs><filter id="shade" x="-35%" y="-35%" width="170%" height="180%"><feDropShadow dx="0" dy="6" stdDeviation="9" flood-color="#213831" flood-opacity=".14"/><feDropShadow dx="0" dy="2" stdDeviation="1.5" flood-color="#092b21" flood-opacity=".12"/></filter><filter id="gripShadow" x="-70%" y="-80%" width="240%" height="260%"><feDropShadow dx="0" dy="1.2" stdDeviation="1.5" flood-color="#713618" flood-opacity=".22"/></filter>`+
    palette.map(([fill,edge],i)=>`<linearGradient id="t${i}" x1="0" y1="0" x2="0.22" y2="1"><stop stop-color="${edge}" stop-opacity=".36"/><stop offset=".08" stop-color="${fill}" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity=".13"/></linearGradient>`).join('')+'</defs>'

  const offset=small?20:26
  svg+=dim(w,W,`translate(${ox} ${oy-offset})`)+dim(h,D,`translate(${ox-offset} ${oy+h}) rotate(-90)`)
  const edge=Math.max(1.5,Math.min(3,scale*1.1))
  const rad=Math.min(16,scale*7)
  svg+=rect(ox-edge,oy-edge,w+edge*2,h+edge*2,rad+4,'#fff','stroke="#899992" stroke-width="1.2" filter="url(#shade)"')
  let labels=''
  for(const c of g.cells){
    const x=px(c.x),y=py(c.y),cw=c.w*scale,ch=c.h*scale
    const [fill,border,ink]=palette[c.n.color],active=sel===c.id
    const inset=Math.min(.85,cw*.04,ch*.04)
    const shape=(f,attrs)=>`<path d="${G.outline(x+inset,y+inset,cw-2*inset,ch-2*inset,rad,c.corners)}" fill="${f}" ${attrs}/>`
    svg+='<g data-cell="'+c.id+'" style="cursor:'+(tool==='select'?'pointer':'crosshair')+'">'+shape(fill,'')+shape('url(#t'+c.n.color+')',`stroke="${active?'#e67539':border}" stroke-width="${active?2.2:1.15}"`)+'</g>'
    const mid=x+cw/2,cy=y+ch/2
    const sep=' × ',line=G.fmt(c.w)+sep+G.fmt(c.h)
    const size=Math.max(10,Math.min(16,11+cw/60,11+ch/45))
    if(cw>line.length*size*.53+8&&ch>size+8)labels+=textAt(mid,cy,line,size,ink)
    else if(cw>35&&ch>35&&cw>Math.max(G.fmt(c.w).length,G.fmt(c.h).length+2)*5.7+4){
      labels+=textAt(mid,cy-7,G.fmt(c.w),11,ink)+textAt(mid,cy+7,'× '+G.fmt(c.h),11,ink)
    }
  }
  svg+='<g pointer-events="none">'+labels+'</g>'
  if(!ui.print)for(const b of [...g.bars].sort((a,b)=>(a.id===sel?1:0)-(b.id===sel?1:0))){
    const vertical=b.n.axis==='x',start=vertical?py(b.y):px(b.x),cross=vertical?px(b.at):py(b.at)
    const length=(vertical?b.h:b.w)*scale,selected=sel===b.id
    const tf=vertical?`translate(${cross} ${start}) rotate(90)`:`translate(${start} ${cross})`
    const thickness=Math.max(3,scale*b.thick)
    const hit=tool==='select'?Math.max(thickness+6,matchMedia('(pointer:coarse)').matches?22:14):thickness+2
    svg+=`<g data-bar="${b.id}" transform="${tf}" style="cursor:${vertical?'ew':'ns'}-resize">`
    svg+=rect(0,-hit/2,length,hit,0,'transparent')
    if((b.n.loose||b.auto)&&!selected)svg+=rect(0,-.8,length,1.6,0,'#819a8e')
    if(selected){
      svg+=rect(-1,-thickness/2-0.4,length+2,thickness+.8,2,'#ee793d')
      for(const x of [0,length])svg+=`<circle cx="${x}" r="4.3" stroke="#e77132" fill="#fff" stroke-width="2.1"/>`
    }
    const mid=length/2
    if(length>36){
      if(selected)svg+=rect(mid-17,-8,34,16,8,'#ed7436','stroke="white" stroke-width="1.5" filter="url(#gripShadow)"')
      else svg+=rect(mid-12,-4,24,8,4,'#fff','stroke="#b0bdb5" stroke-width=".8"')
      for(const x of [-4,0,4])svg+=`<circle cx="${mid+x}" cy="0" r="${selected?1.35:1.1}" fill="${selected?'white':'#7f938a'}"/>`
    }
    svg+='</g>'
  }
  if(ui.preview){
    const {id,axis,pos}=ui.preview,c=g.byId.get(id)
    if(c&&!c.n.axis){
      const vx=axis==='x',a=px(c.x),b=py(c.y),cw=c.w*scale,ch=c.h*scale
      const width=G.newWidth(c,t)
      const x=vx?a+(pos+width/2)*scale:a,y=vx?b:b+(pos+width/2)*scale
      const span=(vx?c.w:c.h)-width
      svg+=`<g pointer-events="none">${rect(a,b,cw,ch,rad,'#fff','opacity=".8"')}<path d="M${x} ${y}l${vx?0:cw} ${vx?ch:0}" stroke="#e36b29" stroke-width="3" stroke-dasharray="6 3"/>`
      const m=vx?y+ch/2:x+cw/2
      const label=G.fmt(pos)+'  /  '+G.fmt(span-pos)+' mm'
      const lx=vx?x:m,ly=vx?m:y
      svg+=rect(lx-63,ly-14,126,28,8,'#204d42')+textAt(lx,ly,label,12,'white')+'</g>'
    }
  }
  if(!small&&h>130)svg+=textAt(ox+w/2,oy+h+20,'FRONT',10,'#81928b','letter-spacing="2"')
  return {svg:svg+'</svg>',ox,oy,scale}
}
