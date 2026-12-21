const Preview=(()=>{
  const surface=document.createElement('canvas')
  const ctx=surface.getContext('2d')
  surface.style.cssText='display:block;width:100%;height:100%;pointer-events:none'
  let waiting=false
  const colors=[[127,190,170],[247,170,103],[119,164,203],[185,160,214],[219,208,129],[175,190,183]]
  function render(container,doc,g,ui,fast){
    if(waiting)return
    let result
    try{result=Model.build(doc,g)}
    catch(e){
      if(e.message.includes('is loading')){
        waiting=true
        Model.ready().then(()=>{waiting=false;draw()}).catch(()=>{waiting=false;message('Could not load the 3D model.')})
        return
      }
      container.textContent=''
      const note=document.createElement('div')
      note.className='modelError'
      note.textContent=e.message
      container.appendChild(note)
      return
    }
    const ratio=fast?.8:Math.min(2,Math.max(1.45,devicePixelRatio))
    const w=surface.width=Math.max(1,Math.round(container.clientWidth*ratio))
    const h=surface.height=Math.max(1,Math.round(container.clientHeight*ratio))
    const buffer=ctx.createImageData(w,h),pixels=buffer.data
    const depth=new Float32Array(w*h).fill(-1e8)
    const {W,D}=g,H=doc.p.tray
    const ca=Math.cos(ui.angle),sa=Math.sin(ui.angle),cp=Math.cos(ui.pitch),sp=Math.sin(ui.pitch)
    const burst=ui.exploded?.23:0
    const sw=(Math.abs(ca)*W+Math.abs(sa)*D)*(1+burst)
    const sh=(Math.abs(sa)*W+Math.abs(ca)*D)*(1+burst)*sp+H*cp
    const k=Math.max(.02,Math.min((w-54*ratio)/sw,(h-198*ratio)/sh))*ui.zoom
    const mx=w/2+ui.dx*ratio,my=h/2+ui.dy*ratio
    for(const m of result.meshes){
      const v=m.vertices,tf=new Float32Array(v.length),faces=m.faces
      const x0=m.x-W/2+burst*(m.x+(m.min[0]+m.max[0])/2-W/2)
      const y0=m.y-D/2+burst*(m.y+(m.min[1]+m.max[1])/2-D/2)
      for(let i=0;i<v.length;i+=3){
        const x=v[i]+x0,y=v[i+1]+y0,z=v[i+2]-H/2,r=x*sa+y*ca
        tf[i]=mx+(x*ca-y*sa)*k
        tf[i+1]=my+(r*sp-z*cp)*k
        tf[i+2]=(r*cp+z*sp)*k
      }
      const col=colors[m.color]
      for(let i=0;i<faces.length;i+=3){
        const a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3
        const x=tf[a],y=tf[a+1],z=tf[a+2],x1=tf[b],y1=tf[b+1],x2=tf[c],y2=tf[c+1]
        const ux=x1-x,uy=y1-y,uz=tf[b+2]-z,vx=x2-x,vy=y2-y,vz=tf[c+2]-z
        const nz=ux*vy-vx*uy
        if(nz<=.000001)continue
        const nx=uy*vz-vy*uz,ny=uz*vx-vz*ux
        const norm=1/Math.sqrt(nx*nx+ny*ny+nz*nz)
        const light=.71+.36*(-.45*nx-.5*ny+.72*nz)*norm
        const top=(nz*sp-ny*cp)*norm
        const bright=top>.95&&v[a+2]>doc.p.floor+1?26:0
        const red=col[0]*light+bright,green=col[1]*light+bright,blue=col[2]*light+bright
        const xMin=Math.max(0,Math.ceil(Math.min(x,x1,x2))),xMax=Math.min(w-1,Math.floor(Math.max(x,x1,x2)))
        const yMin=Math.max(0,Math.ceil(Math.min(y,y1,y2))),yMax=Math.min(h-1,Math.floor(Math.max(y,y1,y2)))
        for(let iy=yMin;iy<=yMax;iy++){
          let l=(xMin-x)*vy-(iy-y)*vx,r=ux*(iy-y)-uy*(xMin-x)
          for(let ix=xMin;ix<=xMax;ix++,l+=vy,r-=uy){
            if(l<-.00001||r<-.00001||l+r>nz+.00001)continue
            const d=z+(l*uz+r*vz)/nz,idx=iy*w+ix
            if(d<=depth[idx])continue
            depth[idx]=d
            const j=idx*4
            pixels[j]=red;pixels[j+1]=green;pixels[j+2]=blue;pixels[j+3]=255
          }
        }
      }
    }
    if(!fast){
      const offsets=[1,3,7,14].map(r=>Math.ceil(r*ratio))
      for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
        const i=y*w+x,z=depth[i]
        if(z< -1e7)continue
        let shade=0
        for(const r of offsets){
          if(x<r||x+r>=w||y<r||y+r>=h)continue
          const t=z+r*1.35
          shade+=(depth[i-r]>t)+(depth[i+r]>t)+(depth[i-r*w]>t)+(depth[i+r*w]>t)
        }
        const q=1-shade*.042
        pixels[4*i]*=q;pixels[4*i+1]*=q;pixels[4*i+2]*=q
      }
    }
    ctx.putImageData(buffer,0,0)
    if(surface.parentNode!==container)container.replaceChildren(surface)
  }
  return {render}
})()
