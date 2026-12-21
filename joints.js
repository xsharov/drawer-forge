const Joints=(()=>{
  function stops(len,bed,preferred){
    if(len<=bed+1e-5)return [0,len]
    const n=Math.ceil((len-13)/(bed-13))
    if(n===2&&preferred&&Math.max(preferred,len-preferred)+13<=bed)return [0,preferred,len]
    return Array.from({length:n+1},(_,i)=>i===0?0:i===n?len:Math.min(len*i/n,(bed-13)*i))
  }
  function locks(m,axis,at,start,end){
    const vx=axis==='x',len=end-start
    const profiles=[1,.8,.6,.45]
    const options=[]
    for(const scale of profiles){
      const size=12*scale,reach=13*scale
      const intervals=[]
      for(const c of m.cells){
        const x=vx?c.x-m.x:c.y-m.y,y=vx?c.y-m.y:c.x-m.x
        const w=vx?c.w:c.h,h=vx?c.h:c.w
        if(vx?at<x+2||at+reach>x+w-2:at> x+w-2||at-reach<x+2)continue
        const a=Math.max(start+size+4,y+size+Math.min(7,h*.14)),b=Math.min(end-size-4,y+h-size-Math.min(7,h*.14))
        if(b>=a)intervals.push([a,b])
      }
      const target=Math.max(1,Math.round(len/47))
      const centers=[]
      if(intervals.length===1){
        const [a,b]=intervals[0]
        const n=Math.min(target,1+Math.floor((b-a)/(size*2+5)))
        const margin=Math.max(a-start,end-b,Math.min(34,len*.27))
        const l=Math.max(a,Math.min(start+margin,b)),r=Math.min(b,Math.max(end-margin,a))
        const first=r-l>=(n-1)*(size*2+5)?l:a,last=r-l>=(n-1)*(size*2+5)?r:b
        for(let i=0;i<n;i++)centers.push(n===1?(a+b)/2:first+(last-first)*i/(n-1))
      }else for(const [a,b] of intervals){
        const n=Math.max(1,Math.round((b-a+size*2)/50))
        for(let i=0;i<n;i++)centers.push(a+(b-a)*(i+.5)/n)
      }
      if(centers.length){
        centers.sort((a,b)=>a-b)
        options.push({scale,centers})
        break
      }
    }
    return options[0]
  }
  function seam(m,axis,at,start,end){
    const hit=locks(m,axis,at,start,end)
    if(!hit)return null
    return {axis,at,start,end,...hit}
  }
  function corners(path,radii){
    const out=[path[0]]
    for(let i=1;i<path.length-1;i++){
      const p=path[i],r=radii[i-1]
      const unit=q=>{const x=q[0]-p[0],y=q[1]-p[1],l=Math.hypot(x,y);return [x/l,y/l]}
      const a=unit(path[i-1]),b=unit(path[i+1])
      const angle=Math.acos(G.clamp(a[0]*b[0]+a[1]*b[1],-1,1))/2
      const d=r/Math.tan(angle),u=r/Math.sin(angle)/Math.hypot(a[0]+b[0],a[1]+b[1])
      const x=p[0]+(a[0]+b[0])*u,y=p[1]+(a[1]+b[1])*u
      const alpha=Math.atan2(p[1]+a[1]*d-y,p[0]+a[0]*d-x)
      const delta=(Math.PI-2*angle)*Math.sign(b[0]*a[1]-b[1]*a[0])
      for(let j=0;j<=8;j++)out.push([x+r*Math.cos(alpha+delta*j/8),y+r*Math.sin(alpha+delta*j/8)])
    }
    out.push(path.at(-1))
    return out
  }
  function line(s,sign,fit,start=s.start,end=s.end){
    const k=s.scale,t=sign*fit/2,offset=t*(Math.hypot(13,4)+4)/13
    const path=[[-t,start]],radii=[]
    for(const v of s.centers){
      path.push([-t,v-8*k+offset],[13*k-t,v-12*k+offset],[13*k-t,v+12*k-offset],[-t,v+8*k-offset])
      radii.push(2*k+t,2*k-t,2*k-t,2*k+t)
    }
    path.push([-t,end])
    return corners(path,radii).map(([a,b])=>s.axis==='x'?[s.at+a,b]:[b,s.at-a])
  }
  function plan(g,p){
    const parts=[],seams=[],groups=[]
    for(const m of g.modules){
      if(!G.fits(m.w,m.h,p.bed)&&m.cells.length>1)throw Error('Allow room for two walls and a 0.5 mm gap. Move the dividers apart or reduce wall thickness.')
      const xs=stops(m.w,p.bed),ys=stops(m.h,p.bed,Math.abs(m.h-275.5)<.01?139.25:0).reverse().map(v=>m.h-v)
      if(parts.length+(xs.length-1)*(ys.length-1)>500)throw Error('Too many parts for one archive.')
      const group={m,parts:[],seams:[],index:groups.length}
      groups.push(group)
      const shared=new Map()
      function adjust(axis,list,others){
        const vx=axis==='x'
        for(let i=1;i<list.length-1;i++){
          const first=list[i-1]+Math.max(20,list[i+1]-list[i-1]-p.bed+(vx?i<list.length-2?13:0:13))
          const last=Math.min(list[i+1]-20,list[i-1]+p.bed-(vx?13:i>1?13:0))
          const valid=v=>others.slice(1).every((end,j)=>locks(m,axis,v,others[j],end))
          if(valid(list[i]))continue
          for(let d=1;d<=Math.max(list[i]-first,last-list[i]);d++){
            const v=[list[i]-d,list[i]+d].find(v=>v>=first&&v<=last&&valid(v))
            if(v!==undefined){list[i]=v;break}
          }
        }
      }
      adjust('x',xs,ys)
      adjust('y',ys,xs)
      function boundary(axis,i,j){
        const key=axis+i+':'+j
        if(!shared.has(key)){
          const vx=axis==='x',a=vx?xs:ys,b=vx?ys:xs
          const s=seam(m,axis,a[i],b[j],b[j+1])
          if(!s)throw Error('This long bin is too narrow for a dovetail. Move a divider to make it wider.')
          shared.set(key,s);group.seams.push(s);seams.push(s)
        }
        return shared.get(key)
      }
      for(let j=0;j<ys.length-1;j++)for(let i=0;i<xs.length-1;i++){
        const l=i?boundary('x',i,j):null,r=i<xs.length-2?boundary('x',i+1,j):null
        const a=j?boundary('y',j,i):null,b=j<ys.length-2?boundary('y',j+1,i):null
        const t=p.fit/2,x=xs[i]+(l?t:0),y=ys[j]+(a?t:0),x1=xs[i+1]-(r?t:0),y1=ys[j+1]-(b?t:0)
        const outline=[...(a?line(a,1,p.fit,x,x1):[[x,y],[x1,y]]),
          ...(r?line(r,1,p.fit,y,y1).slice(1):[[x1,y1]]),
          ...(b?line(b,-1,p.fit,x,x1).reverse().slice(1):[[x,y1]]),
          ...(l?line(l,-1,p.fit,y,y1).reverse().slice(1,-1):[])]
        const part={outline,index:parts.length,group:group.index,x:m.x+x,y:m.y+y,w:x1-x+(r?13*r.scale:0),h:y1-y+(a?13*a.scale:0)}
        if(part.w>p.bed+.0001||part.h>p.bed+.0001)throw Error('The joint extends beyond the bed. Split the tray or use a larger bed.')
        parts.push(part);group.parts.push(part)
      }
    }
    return {parts,groups,seams,count:seams.reduce((n,s)=>n+s.centers.length,0)}
  }
  return {plan,line}
})()
