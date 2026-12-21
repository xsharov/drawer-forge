const Model=(()=>{
  let cad,cache
  const init=lib=>{lib.setup();cad=lib}
  const ready=async()=>{
    if(cad)return
    if(!globalThis.manifoldReady)throw Error('Open the built index.html file.')
    init(await globalThis.manifoldReady)
  }
  function inScope(fn){
    const live=[]
    const use=s=>{live.push(s);return s}
    try{return fn(use)}finally{for(const obj of live.reverse())obj.delete()}
  }
  function loft(use,w,h,levels,corners,exposed){
    const vertices=[],faces=[],segments=12,count=4+corners.filter(Boolean).length*segments
    for(const [z,d,r,rim] of levels){
      for(const [q,x,y] of [[0,w-d-r,h-d-r],[1,d+r,h-d-r],[2,d+r,d+r],[3,w-d-r,d+r]]){
        if(!corners[q]){
          const right=q===0||q===3,front=q<=1
          const dx=!rim||exposed[right?0:1]?d:0,dy=!rim||exposed[front?2:3]?d:0
          vertices.push(right?w-dx:dx,front?h-dy:dy,z)
          continue
        }
        for(let i=0;i<=segments;i++){
          const a=(q+i/segments)*Math.PI/2
          vertices.push(x+r*Math.cos(a),y+r*Math.sin(a),z)
        }
      }
    }
    const last=count*(levels.length-1)
    for(let i=1;i<count-1;i++)faces.push(0,i+1,i,last,last+i,last+i+1)
    for(let k=0;k<last;k+=count)for(let i=0;i<count;i++){
      const a=k+i,b=k+(i+1)%count
      faces.push(a,b,b+count,a,b+count,a+count)
    }
    return use(new cad.Manifold(new cad.Mesh({numProp:3,vertProperties:new Float32Array(vertices),triVerts:new Uint32Array(faces)})))
  }
  function shell(use,m,p,g){
    const {w,h,height:H}=m,t=p.wall
    const base=m.oversized?p.floor:Math.min(p.floor,Math.max(.6,p.floor-.4))
    const exterior=(rect,margin)=>[
      rect.x+rect.w>=g.W-margin-.0001,rect.x<=margin+.0001,
      rect.y+rect.h>=g.D-margin-.0001,rect.y<=margin+.0001
    ]
    const radius=Math.min(Math.max(9,t+1),t+Math.min(...m.cells.map(c=>Math.min(c.w,c.h)))*.46)
    const bevel=Math.min(.4,t*.25,base*.4)
    const edge=Math.min(.55,t*.32,(H-base)*.2)
    const rim=Array.from({length:6},(_,i)=>{
      const a=i*Math.PI/10
      return [H-edge+edge*Math.sin(a),edge*(1-Math.cos(a))]
    })
    const outer=loft(use,w,h,[[0,bevel,radius-bevel],[bevel,0,radius],...rim.map(([z,d])=>[z,d,radius-d,true])],m.corners,exterior(m,0))
    const subtract=[]
    function notch(x,y,width){
      const size=width>180?[44,20]:width>=100?[33,16]:width>60?[21,12]:[15,9]
      const k=Math.min(1,(width-2*(radius-t)-2)/(size[0]*2),(H-base)*.55/size[1])
      if(k<.24)return
      const r=size[0]*k,d=size[1]*k
      const cylinder=use(cad.Manifold.cylinder(t+.6,r,r,96))
      const cut=use(cylinder.rotate([-90,0,0]))
      subtract.push(use(cut.translate([x,y-.3,H+r-d])))
    }
    for(const c of m.cells){
      const x=c.x-m.x,y=c.y-m.y
      const r=radius-t
      const fillet=Math.min(m.cells.length>=2&&m.height<p.tray?6:3,r*.91,(H-base)*.6)
      const levels=[]
      for(let j=0;j<=8;j++){
        const a=j*Math.PI/16,d=fillet*(1-Math.sin(a))
        levels.push([base+fillet*(1-Math.cos(a)),d,r-d])
      }
      levels.push(...rim.map(([z,d])=>[z,-d,r+d,true]),[H+2,-edge,r+edge,true])
      const pocket=loft(use,c.w,c.h,levels,c.corners,exterior(c,t))
      subtract.push(use(pocket.translate([x,y,0])))
      if(Math.abs(c.y+c.h+t-g.D)<.0001)notch(x+c.w/2,y+c.h,c.w+2*t)
    }
    return use(cad.Manifold.difference([outer,...subtract]))
  }
  function mask(use,path,H){
    const cross=use(new cad.CrossSection([path],'EvenOdd'))
    const contour=cross.toPolygons()[0],inset=Math.min(.32,H*.3)
    const slopes=contour.map(([x,y],i)=>{
      const unit=([a,b])=>{
        const length=Math.hypot(a-x,b-y)
        return [(a-x)/length,(b-y)/length]
      }
      const [ax,ay]=unit(contour[(i+contour.length-1)%contour.length])
      const [bx,by]=unit(contour[(i+1)%contour.length])
      const scale=inset/(1-ax*bx-ay*by)
      return [x,y,(ay-by)*scale,(bx-ax)*scale]
    })
    const lower=slopes.map(([x,y,a,b])=>[x+a,y+b])
    const points=[],indices=[],n=contour.length
    for(const [ring,z] of [[lower,0],[contour,inset],[contour,H+1]]){
      for(const [x,y] of ring)points.push(x,y,z)
    }
    for(const [a,b,c] of cad.triangulate([lower]))indices.push(c,b,a)
    for(const [a,b,c] of cad.triangulate([contour]))indices.push(2*n+a,2*n+b,2*n+c)
    for(let i=0;i<2*n;i++){
      const j=(i+1)%n===0?i+1-n:i+1
      indices.push(i,j,j+n,i,j+n,i+n)
    }
    return use(new cad.Manifold(new cad.Mesh({numProp:3,vertProperties:new Float32Array(points),triVerts:new Uint32Array(indices)})))
  }
  function mesh(use,body,m,part,p){
    const s=use(use(body.asOriginal()).simplify(.001))
    const pieces=s.decompose()
    pieces.forEach(use)
    if(s.status()!=='NoError'||pieces.length!==1||s.volume()<=0)throw Error('Invalid tray geometry. Adjust the divider position.')
    const {min,max}=s.boundingBox()
    if(part&&(max[0]-min[0]>p.bed+.001||max[1]-min[1]>p.bed+.001))throw Error('This part exceeds the print bed with its tabs.')
    const raw=s.getMesh()
    const vertices=raw.vertProperties,faces=raw.triVerts
    return {vertices,faces,x:m.x,y:m.y,min,max,color:m.cells[0].n.color,index:part?.index}
  }
  function build(doc,g,whole=false){
    if(!cad)throw Error('The geometry engine is loading')
    const key=JSON.stringify(doc)+whole
    if(cache?.key===key)return cache.result
    const p=doc.p,plan=whole?{groups:g.modules.map(m=>({m,parts:[null]}))}:Joints.plan(g,p)
    const meshes=[]
    for(const group of plan.groups)inScope(use=>{
      const body=shell(use,group.m,p,g)
      for(const part of group.parts){
        const cut=group.parts.length===1?body:use(body.intersect(mask(use,part.outline,group.m.height)))
        meshes.push(mesh(use,cut,group.m,part,p))
      }
    })
    const result={plan,meshes}
    cache={key,result}
    return result
  }
  function coupon(p){
    return inScope(use=>{
      const h=p.floor,body=use(cad.Manifold.cube([56,36,h]))
      const seam={axis:'x',at:22,start:0,end:36,centers:[18],scale:1}
      return [1,-1].map(sign=>{
        const edge=sign===1?-1:57
        const path=[...Joints.line(seam,sign,p.fit),[edge,36],[edge,0]]
        const piece=use(body.intersect(mask(use,path,h)))
        return mesh(use,piece,{x:0,y:0,cells:[{n:{color:0}}]},null,p)
      })
    })
  }
  function stl(meshes){
    const total=meshes.reduce((s,m)=>s+m.faces.length/3,0)
    const data=new DataView(new ArrayBuffer(84+50*total))
    data.setUint32(80,total,true)
    const x0=Math.min(...meshes.map(m=>m.x+m.min[0])),y1=Math.max(...meshes.map(m=>m.y+m.max[1]))
    let off=84
    for(const m of meshes){
      const f=m.faces,v=m.vertices
      function point(i){const j=f[i]*3;return [Math.max(0,v[j]+m.x-x0),Math.max(0,y1-m.y-v[j+1]),Math.max(0,v[j+2])]}
      for(let i=0;i<f.length;i+=3){
        const a=point(i),b=point(i+2),c=point(i+1)
        const u=b.map((x,j)=>x-a[j]),q=c.map((x,j)=>x-a[j])
        const n=[u[1]*q[2]-u[2]*q[1],u[2]*q[0]-u[0]*q[2],u[0]*q[1]-u[1]*q[0]]
        const length=Math.hypot(...n)
        if(!length)throw Error('Degenerate face. Move the divider by 0.1 mm.')
        for(const tuple of [n.map(k=>k/length),a,b,c])for(const x of tuple){data.setFloat32(off,x,true);off+=4}
        off+=2
      }
    }
    return new Uint8Array(data.buffer)
  }
  return {init,ready,build,coupon,stl}
})()
