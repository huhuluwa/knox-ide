'use strict'
// 建模工具。静止的零件在本地坐标系内合并，旋转关节留在组外。
const Art = (function(T){
  const {PI,sin,cos}=Math,TAU=PI*2
  const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  const group=(parent,x=0,y=0,z=0)=>{
    const g=new T.Group()
    g.position.set(x,y,z)
    if(parent)parent.add(g)
    return g
  }
  function random(seed){
    return ()=>{ seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296 }
  }
  const geometries=new Map(),materials=new Map()
  const cache=(key,make)=>{
    if(!geometries.has(key))geometries.set(key,make())
    return geometries.get(key)
  }
  function paint(c){
    if(typeof c==='object')return c
    if(!materials.has(c)){
      const lit=typeof c!=='string'||c[0]!=='!'
      const color=lit?c:c.slice(1)
      materials.set(c,lit?new T.MeshLambertMaterial({color}):new T.MeshBasicMaterial({color}))
    }
    return materials.get(c)
  }
  function mesh(g,geo,c,x=0,y=0,z=0){
    const m=new T.Mesh(geo,paint(c))
    m.position.set(x,y,z)
    if(g)g.add(m)
    return m
  }
  function box(g,x,y,z,w,h,d,c,rz=0,ry=0){
    const m=mesh(g,cache('box',()=>new T.BoxGeometry()),c,x,y,z)
    m.scale.set(w,h,d);m.rotation.set(0,ry,rz);return m
  }
  function ball(g,x,y,z,w,h,d,c,n=12){
    const m=mesh(g,cache('ball'+n,()=>new T.SphereGeometry(1,n,Math.max(5,Math.round(n*.66)))),c,x,y,z)
    m.scale.set(w,h,d);return m
  }
  function gem(g,x,y,z,w,h,d,c){
    const m=mesh(g,cache('gem',()=>new T.DodecahedronGeometry(1)),c,x,y,z)
    m.scale.set(w,h,d);return m
  }
  function cyl(g,x,y,z,rt,rb,h,c,n=12,rz=0){
    const r=Math.max(rt,rb),a=rt/r,b=rb/r
    const geo=cache('c'+[a,b,n],()=>new T.CylinderGeometry(a,b,1,n))
    const m=mesh(g,geo,c,x,y,z);m.scale.set(r,h,r);m.rotation.z=rz;return m
  }
  const up=vec(0,1,0)
  function beam(g,a,b,r,c,r2=r,n=8){
    const delta=vec().subVectors(b,a)
    const m=cyl(g,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,r2,r,delta.length(),c,n)
    m.quaternion.setFromUnitVectors(up,delta.normalize());return m
  }
  function strut(g,a,b,w,d,c){
    const delta=vec().subVectors(b,a)
    const m=box(g,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,w,delta.length(),d,c)
    m.quaternion.setFromUnitVectors(up,delta.normalize());return m
  }
  function hoop(g,x,y,z,r,thick,c,n=40,arc=TAU){
    const geo=cache('hoop'+[r,thick,n,arc],()=>new T.TorusGeometry(r,thick,8,n,arc))
    return mesh(g,geo,c,x,y,z)
  }
  function tube(g,coords,r,c,n=14,sides=7){
    const line=new T.CatmullRomCurve3(coords.map(p=>vec(...p)))
    return mesh(g,new T.TubeGeometry(line,n,r,sides,false),c)
  }
  function sheet(g,vertices,indices,c){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices)
    geo.computeVertexNormals()
    return mesh(g,geo,c)
  }
  function badge(g,x,y,z,points,r,inner,d,c,bevel=.025){
    const path=new T.Shape()
    for(let i=0;i<points*2;i++){
      const a=PI/2+i*PI/points,len=i%2?inner:r
      path[i?'lineTo':'moveTo'](cos(a)*len,sin(a)*len)
    }
    path.closePath()
    const shape=cache('badge'+[points,r,inner,d,bevel],()=>new T.ExtrudeGeometry(path,{depth:d,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2}))
    return mesh(g,shape,c,x,y,z-d/2)
  }
  // 同一材质用顶点色保留配色。合并一次之后，就不再逐个遍历木板和窗框。
  const opaque=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const bright=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  let joined=0
  function bake(root){
    const batches=[[],[]],rest=[]
    root.updateWorldMatrix(true,true)
    const inv=root.matrixWorld.clone().invert()
    root.traverse(o=>{
      if(!o.isMesh)return
      if(o.material.map||o.material.transparent||o.material.vertexColors){rest.push(o);return}
      batches[o.material.isMeshBasicMaterial?1:0].push(o)
    })
    for(const obj of rest)root.attach(obj)
    for(const child of [...root.children])if(!rest.includes(child))root.remove(child)
    for(const [mode,parts] of batches.entries()){
      if(!parts.length)continue
      let count=0,tri=0
      for(const o of parts){
        const geo=o.geometry
        count+=geo.attributes.position.count
        tri+=geo.index?geo.index.count:geo.attributes.position.count
      }
      const pos=new Float32Array(count*3),nor=new Float32Array(pos.length),col=new Float32Array(pos.length)
      const ids=count<65535?new Uint16Array(tri):new Uint32Array(tri)
      const mat=new T.Matrix4(),p=vec(),n=vec()
      let a=0,k=0
      for(const o of parts){
        const geo=o.geometry,c=o.material.color,atts=geo.attributes
        mat.multiplyMatrices(inv,o.matrixWorld)
        const nm=mat.clone().invert().transpose()
        for(let i=0;i<atts.position.count;i++){
          p.fromBufferAttribute(atts.position,i).applyMatrix4(mat).toArray(pos,3*(a+i))
          n.fromBufferAttribute(atts.normal,i).transformDirection(nm).toArray(nor,3*(a+i))
          c.toArray(col,(a+i)*3)
        }
        if(geo.index){for(const id of geo.index.array)ids[k++]=id+a}
        else for(let i=0;i<atts.position.count;i++)ids[k++]=i+a
        a+=atts.position.count
      }
      const merged=new T.BufferGeometry()
      merged.setAttribute('position',new T.BufferAttribute(pos,3))
      merged.setAttribute('normal',new T.BufferAttribute(nor,3))
      merged.setAttribute('color',new T.BufferAttribute(col,3))
      merged.setIndex(new T.BufferAttribute(ids,1))
      mesh(root,merged,mode?bright:opaque)
      joined+=parts.length-1
    }
    return root
  }
  // 透明渐变仅绘制一次并复用，用于接触阴影和光晕。
  function texture(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h
    draw(c.getContext('2d'),w,h)
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
    return tex
  }
  function radial(){
    return cache('halo',()=>texture(128,128,ctx=>{
      const grad=ctx.createRadialGradient(64,64,0,64,64,64)
      for(const [p,c] of [[0,1],[.28,.74],[.62,.27],[1,0]])grad.addColorStop(p,'rgba(255,255,255,'+c+')')
      ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
    }))
  }
  function glow(g,x,y,z,w,h,c,opacity=.55){
    const m=new T.Sprite(new T.SpriteMaterial({map:radial(),color:c,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false}))
    m.position.set(x,y,z);m.scale.set(w,h,1);g.add(m);return m
  }
  function shade(g,x,y,z,w,d,opacity=.45){
    const m=mesh(g,cache('patch',()=>new T.PlaneGeometry()),new T.MeshBasicMaterial({color:0x232249,map:radial(),opacity,transparent:true,depthWrite:false}),x,y,z)
    m.rotation.x=-PI/2;m.scale.set(w,d,1);return m
  }
  return {PI,TAU,sin,cos,vec,group,random,cache,paint,mesh,box,ball,gem,cyl,beam,strut,hoop,tube,sheet,badge,bake,texture,glow,shade,get joined(){return joined}}
})(THREE)
