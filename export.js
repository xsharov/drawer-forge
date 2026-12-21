const Print = (() => {
  const encoder=new TextEncoder()
  function zip(files){
    const table=Array.from({length:256},(_,c)=>{
      for(let n=0;n<8;n++)c=(c>>>1)^((c&1)?0xedb88320:0)
      return c
    })
    let offset=0,dir=0
    const body=[],index=[]
    for(const [filename,data] of files){
      const name=encoder.encode(filename)
      let crc=0xffffffff
      for(const v of data)crc=(crc>>>8)^table[(crc^v)&255]
      crc^=0xffffffff
      const local=new Uint8Array(30),central=new Uint8Array(46)
      for(const [buf,k] of [[local,0],[central,2]]){
        const v=new DataView(buf.buffer)
        v.setUint32(0,k?0x02014b50:0x04034b50,true)
        if(k){v.setUint16(4,20,true);v.setUint32(42,offset,true)}
        v.setUint16(4+k,20,true)
        v.setUint16(12+k,0x5821,true)
        v.setUint32(14+k,crc,true)
        v.setUint32(18+k,data.length,true)
        v.setUint32(22+k,data.length,true)
        v.setUint16(26+k,name.length,true)
      }
      body.push(local,name,data)
      index.push(central,name)
      offset+=local.length+name.length+data.length
      dir+=central.length+name.length
    }
    const last=new Uint8Array(22),v=new DataView(last.buffer)
    v.setUint32(0,0x06054b50,true)
    v.setUint16(8,files.length,true);v.setUint16(10,files.length,true)
    v.setUint32(12,dir,true);v.setUint32(16,offset,true)
    return new Blob([...body,...index,last],{type:'application/zip'})
  }

  function bundle(doc,g){
    const {plan,meshes}=Model.build(doc,g)
    const scale=900/Math.max(g.W,g.D)
    const width=scale*g.W,height=scale*g.D
    const svg=['<svg xmlns="http://www.w3.org/2000/svg" width="'+(width+56)+'" height="'+(height+100)+'" font-family="Arial,sans-serif" text-anchor="middle" fill="#204d42">','<rect width="100%" height="100%" fill="white"/>','<g transform="translate(28 36)">']
    const notes=['Print flat side down at 100% scale with supports off. The drawer front is at the bottom of the diagram.',
      'Place the trays as shown in assembly.svg. Adjacent trays have a 0.5 mm gap.',
      'Dimensions in mm are width × depth × height, including tabs.','']
    const files=[]
    for(const group of plan.groups){
      const m=group.m
      const x=m.x*scale,y=m.y*scale
      svg.push(`<g transform="translate(${x} ${y})">`)
      svg.push(`<path d="${G.outline(0,0,m.w*scale,m.h*scale,9*scale,m.corners)}" fill="#f3f6f3" stroke="#326c5f" stroke-width="2"/>`)
      for(const c of m.cells)svg.push(`<path d="${G.outline((c.x-m.x)*scale,(c.y-m.y)*scale,c.w*scale,c.h*scale,7*scale,c.corners)}" fill="#dbebe4" stroke="#84ae9c"/>`)
      for(const seam of group.seams){
        const points=Joints.line(seam,1,0).map(([a,b])=>[a*scale,b*scale].join(',')).join(' ')
        svg.push(`<polyline points="${points}" stroke="#d76229" stroke-width="2.5" fill="none"/>`)
      }
      notes.push('Tray '+(group.index+1))
      for(const part of group.parts){
        const mesh=meshes[part.index],num=String(part.index+1).padStart(2,'0')
        const name='part-'+num+'.stl'
        const w=mesh.max[0]-mesh.min[0],h=mesh.max[1]-mesh.min[1]
        const size=Math.min(22,w*scale/5,h*scale/3)
        svg.push(`<g transform="translate(${(mesh.min[0]+w/2)*scale} ${(mesh.min[1]+h/2)*scale})"><rect rx="5" x="${-size*1.6}" y="${-size}" width="${3.2*size}" height="${size*2}" fill="#214d42"/><text fill="white" font-size="${size}" y="${size*.34}">${num}</text></g>`)
        notes.push(name+'    '+[w,h,m.height].map(v=>String(Math.round(v*100)/100)).join(' × '))
        files.push([name,Model.stl([mesh])])
      }
      svg.push('</g>')
    }
    if(plan.count){
      const test=Model.coupon(doc.p)
      test.forEach((m,i)=>files.push(['Test/fit-'+(i+1)+'.stl',Model.stl([m])]))
      notes.unshift('Align the tabs and slots and lower the parts together on a flat surface. Empty the tray before lifting it.')
      notes.unshift('Check the fit with the pair in the Test folder before printing. Joint clearance is '+G.fmt(doc.p.fit)+' mm.','')
    }
    svg.push(`<text x="${width/2}" y="${height+38}" font-size="17">FRONT · ${G.fmt(g.W)} mm</text></g></svg>`)
    files.push(['assembly.svg',encoder.encode(svg.join(''))],['assembly.txt',encoder.encode('\uFEFF'+notes.join('\r\n'))],['layout.json',encoder.encode(JSON.stringify(doc,null,2))])
    return zip(files)
  }
  return {bundle}
})()
