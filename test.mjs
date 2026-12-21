import { readFileSync } from 'node:fs'
import { runInThisContext } from 'node:vm'
import assert from 'node:assert/strict'
const code = ['geometry.js','joints.js','model.js','export.js'].map(file=>readFileSync(new URL(file,import.meta.url),'utf8')).join('\n')
const {G,Print,Model,Joints}=runInThisContext(code+'\n;({G,Print,Model,Joints})')
const {default:Module}=await import('./vendor/manifold.js')
Model.init(await Module({wasmBinary:readFileSync(new URL('./vendor/manifold.wasm',import.meta.url))}))
const near=(a,b)=>assert(Math.abs(a-b)<.00001,`${a} != ${b}`)
function verifyMesh(data,bed) {
  const view=new DataView(data.buffer)
  const edges=new Map()
  const n=view.getUint32(80,true)
  assert.equal(84+n*50,data.length)
  for(let i=0;i<n;i++){
    const points=[]
    for(let k=0;k<3;k++){
      const v=[0,1,2].map(j=>view.getFloat32(96+50*i+k*12+j*4,true))
      assert(Math.min(...v)>=0&&v[0]<=bed+.001&&v[1]<=bed+.001)
      points.push(v.join(','))
    }
    for(let k=0;k<3;k++){
      const a=points[k],b=points[(k+1)%3]
      assert.notEqual(a,b)
      assert(!edges.has(a+'>'+b))
      edges.set(a+'>'+b,b+'>'+a)
    }
  }
  for(const opposite of edges.values())assert(edges.has(opposite))
}
for(const n of [1,5,19]){
  const doc={title:'Example',p:{...G.defaults},root:G.preset(n)}
  const g=G.layout(G.validate(doc))
  assert.equal(g.cells.length,n)
  assert.equal(g.W,305)
  assert.equal(g.D,376)
  assert.equal(g.cells.flatMap(c=>c.corners).filter(Boolean).length,4)
  assert.equal(g.modules.flatMap(m=>m.corners).filter(Boolean).length,4)
  const {plan,meshes}=Model.build(doc,g)
  for(const [i,m] of g.modules.entries()){
    if(m.y+m.h>=g.D-.001)continue
    for(const mesh of meshes.filter(s=>plan.parts[s.index].group===i)){
      const v=mesh.vertices
      for(let j=2;j<v.length;j+=3){
        if(v[j]>12&&v[j]<m.height-1)assert.fail('Unexpected notch on a shared wall')
      }
    }
  }
  assert.equal(meshes.length,n===1?4:6)
  assert.equal(g.modules.length,n===1?1:n===5?4:5)
  if(n!==1){
    const sizes=n===5?[[146,136.1,64],[146,152.1,64],[158.5,182.5,64],[158.5,92.5,64]]:[[146,137.5,60],[146,137.5,44],[158.5,137.5,60],[158.5,137.5,44]]
    sizes.push([165.35,100,64],[152.35,100,64])
    meshes.forEach((m,i)=>m.max.forEach((v,j)=>near(v-m.min[j],sizes[i][j])))
    const pair=plan.seams.find(s=>s.axis==='x')
    assert.deepEqual(pair.centers.map(G.round),[27,73])
    for(const fit of [.1,.3,.4,.8]){
      const male=Joints.line(pair,1,fit),female=Joints.line(pair,-1,fit)
      near(female[0][0]-male[0][0],fit)
      const coupons=Model.coupon({...doc.p,fit})
      coupons.forEach(m=>verifyMesh(Model.stl([m]),245))
      near(coupons[1].min[0]+13-coupons[0].max[0],fit)
    }
  }
  assert.equal(plan.count,n===5?5:n===19?2:14)
  for(const m of meshes)verifyMesh(Model.stl([m]),245)
  verifyMesh(Model.stl(Model.build(doc,g,true).meshes),376)
  if(n===5){
    const c=g.byId.get('raba')
    assert.equal(g.byId.get('rab').n.loose,true)
    const last=g.byId.get('rab').at
    G.move(doc,c,60,G.anchors(g,c))
    near(G.layout(doc).byId.get('rab').at,last)
    G.toggleModule(g,c.id)
    assert.equal(G.layout(G.validate(doc)).modules.length,5)
    G.toggleModule(g,c.id)
    assert.equal(G.layout(G.validate(doc)).modules.length,4)
  }
}
function layoutCase(root,width,depth,bed=245){
  const project={title:'Validation',root,p:{...G.defaults,width:width+4,depth:depth+7,bed}}
  const before=JSON.stringify(project)
  const geometry=G.layout(G.validate(project))
  const result=Model.build(project,geometry)
  assert.equal(JSON.stringify(project),before)
  for(const {m,parts} of result.plan.groups){
    if(G.fits(m.w,m.h,bed))assert.equal(parts.length,1)
    if(parts.length>1)assert.equal(m.cells.length,1)
  }
  for(const m of result.meshes)verifyMesh(Model.stl([m]),bed)
  return {project,geometry,...result.plan}
}
const pair=(axis,r=.5)=>G.split(axis,r,G.leaf(),G.leaf())
const grid=G.split('y',.5,pair('x',.34),pair('x',.56))
const four=layoutCase(grid,305,376)
assert.equal(four.groups.length,4)
assert.equal(four.count,0)
assert.equal(four.geometry.bars.filter(b=>b.auto).length,3)
near(four.groups[0].m.w+four.groups[1].m.w+.5,305)
near(four.groups[0].m.h+four.groups[2].m.h+.5,376)
assert.equal(layoutCase(grid,305,376,376).parts.length,1)
assert.equal(layoutCase(grid,245,245).parts.length,1)
assert.equal(layoutCase(grid,245.1,200).count,0)
const mixed=layoutCase(G.split('x',.45,pair('y'),G.leaf()),305,376)
assert.deepEqual(mixed.groups.map(g=>g.parts.length),[1,1,2])
assert.equal(mixed.seams.length,1)
assert.equal(mixed.seams[0].axis,'y')
const nested=layoutCase(G.split('x',.4,pair('y'),pair('x')),380,180)
assert.equal(nested.groups.length,2)
assert(nested.groups.every(g=>g.m.cells.length===2))
const forced=layoutCase({...pair('x'),loose:true},200,100)
assert.equal(forced.parts.length,2)
assert.equal(forced.count,0)
const exact=layoutCase(pair('x'),490.5,145)
near(exact.groups[0].m.w,245)
assert.equal(exact.parts.length,2)
const smallBed=layoutCase(G.preset(19),305,376,150)
assert(smallBed.groups.filter(g=>g.parts.length>1).every(g=>g.m.id==='rb'))
assert(smallBed.groups.some(g=>g.m.height===44))
const doc={title:'Test',p:{...G.defaults},root:G.preset(1)}
for(let i=0;i<80;i++){
  const g=G.layout(doc)
  const c=g.cells.sort((a,b)=>b.w*b.h-a.w*a.h)[0]
  G.divide(doc,c,c.w>c.h?'x':'y',Math.max(c.w,c.h)*.43)
  G.validate(doc)
}
const g=G.layout(doc)
assert.equal(g.cells.length,81)
assert.equal(Joints.plan(g,doc.p).count,0)
for(const part of Model.build(doc,g).meshes)verifyMesh(Model.stl([part]),245)
assert.throws(()=>G.validate({...doc,p:{...doc.p,width:30,depth:30}}))
assert.throws(()=>G.validate({...doc,root:{axis:'x',r:-1}}))
console.log('OK: divider-first cuts, bed thresholds, mixed sizes, tray groups, dovetails, presets, movement, 80 splits, STL topology, invalid projects')


