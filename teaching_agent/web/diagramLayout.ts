import {tracks} from '../../frontend/src/teaching/diagram-layout'
import {primitive,onBoundary,type Primitive} from '../../frontend/src/teaching/primitives'
import type {Diagram,Vertex,Edge} from './figures'

export type Point={x:number;y:number}
export type Shape=Point&{
  node:Vertex;w:number;h:number;lines:string[];plate?:Primitive;scale:number;font:number
  half:number;up:number;down:number;labelY:number;outer:boolean
  detail?:string;bottomLabel?:number
}
const point=(x:number,y:number)=>({x,y})
const tau=2*Math.PI
const len=(s:string)=>Array.from(s).reduce((n,c)=>n+(c.charCodeAt(0)<128?.58:1),0)
const row=(i:number,n:number)=>n===1?.5:i/(n-1)

// Follow arrows instead of array order, so an inserted step joins its neighbours.
function ringOf(d:Diagram){
  const {nodes,edges}=d
  if(nodes.length<3||edges.length!==nodes.length||edges.some(e=>e.arrow!=='end'))return
  const next=new Map(edges.map(e=>[e.from,e.to]))
  const ring:string[]=[]
  let at=nodes[0].id
  while(at && !ring.includes(at)){
    ring.push(at);at=next.get(at)!
  }
  if(at===ring[0] && ring.length===nodes.length)return ring
}
function grid(ids:string[],cols:number){
  const rows=Math.ceil(ids.length/cols)
  const slots=new Map<string,Point>()
  ids.forEach((id,i)=>{
    const r=Math.floor(i/cols)
    const n=Math.min(cols,ids.length-r*cols)
    slots.set(id,point(row(i%cols,n),row(r,rows)))
  })
  return {slots,cols,rows}
}
function flow(ids:string[],cols:number){
  const bands=grid(ids,cols)
  ids.forEach((id,i)=>{
    const slot=bands.slots.get(id)!
    if(Math.floor(i/cols)%2)slot.x=1-slot.x
  })
  return bands
}
function topology(d:Diagram){
  const {nodes,edges,layout}=d
  const ids=nodes.map(n=>n.id),count=ids.length
  if(layout==='grid')return grid(ids,Math.ceil(Math.sqrt(count)))
  const ring=ringOf(d)
  if((layout==='cycle'||layout==='auto'&&ring)&&count>=3){
    const slots=new Map<string,Point>()
    const order=ring||ids,offset=count===4?-tau*3/8:-tau/4
    const pts=order.map((_,i)=>point(Math.cos(offset+i*tau/count),Math.sin(offset+i*tau/count)))
    const unit=(k:'x'|'y',p:Point)=>{
      const values=pts.map(q=>q[k]),lo=Math.min(...values)
      return (p[k]-lo)/(Math.max(...values)-lo)
    }
    pts.forEach((p,i)=>slots.set(order[i],point(unit('x',p),unit('y',p))))
    return {slots,cols:Math.min(5,Math.max(2,Math.ceil(count/2))),rows:Math.max(3,Math.ceil(count/2)),ring:true}
  }
  if(layout==='row'||layout==='column')return grid(ids,layout==='row'?count:1)
  // Flipping a single arrow must not swap its two endpoints on the page.
  if(count<=2||!edges.length)return grid(ids,count<=3?count:Math.ceil(Math.sqrt(count)))
  // Reuse the original pure fork/join and entry-loop-exit layout.
  const pattern=tracks(nodes.map(n=>({id:n.id,text:n.label||'',kind:'node',turn:''})),
    edges.map(e=>({id:e.id,from:e.from,to:e.to,arrow:e.arrow!=='none',turn:''})))
  if(pattern)return pattern
  const incoming=new Map(ids.map(id=>[id,edges.filter(e=>e.to===id && e.from!==id).length]))
  const layers:string[][]=[]
  while(incoming.size){
    const current=[...incoming.keys()].filter(id=>!incoming.get(id))
    if(!current.length)break
    layers.push(current)
    for(const id of current){
      incoming.delete(id)
      for(const e of edges)if(e.from===id&&incoming.has(e.to))incoming.set(e.to,incoming.get(e.to)!-1)
    }
  }
  // Layer the remaining feedback paths from their entry points. Cycles
  // do not invalidate the already established hierarchy above them.
  while(incoming.size){
    const prev=layers.at(-1)||[]
    let band=[...incoming.keys()].filter(id=>edges.some(e=>prev.includes(e.from)&&e.to===id))
    if(!band.length){
      const min=Math.min(...incoming.values())
      band=[...incoming.keys()].filter(id=>incoming.get(id)===min).slice(0,1)
    }
    layers.push(band)
    for(const id of band)incoming.delete(id)
  }
  if(layers.length===1)return grid(ids,count<=3?count:Math.ceil(Math.sqrt(count)))
  const cols=Math.max(...layers.map(l=>l.length))
  if(cols===1&&count<=3)return grid(layers.flat(),count)
  if(cols===1&&count>4)return flow(layers.flat(),3)
  const slots=new Map<string,Point>()
  layers.forEach((l,i)=>l.forEach((id,j)=>slots.set(id,point(row(j,l.length),row(i,layers.length)))))
  return {slots,cols,rows:layers.length}
}

const segmenter=new Intl.Segmenter('zh',{granularity:'word'})
function lines(label:string,limit:number){
  const result:string[]=[]
  for(const block of label.split('\n')){
    const cuts=Array.from(segmenter.segment(block)).map(t=>t.index).filter(i=>i>0)
    const choices=cuts.map(i=>[block.slice(0,i).trim(),block.slice(i).trim()])
      .filter(([a,b])=>a&&b&&Math.max(len(a),len(b))<=limit+1)
      .map(([a,b])=>{
        const atBreak='·：: /'.includes(a.at(-1)!)||'（(【'.includes(b[0])
        const cost=Math.abs(len(a)-len(b))-(atBreak?5:0)+('·、，。）)]'.includes(b[0])?15:0)
        return {a,b,cost}
      }).sort((a,b)=>a.cost-b.cost)
    if(len(block)>limit&&choices.length){
      result.push(choices[0].a,choices[0].b)
      continue
    }
    let line=''
    for(const {segment} of segmenter.segment(block)){
      for(const piece of len(segment)>limit?Array.from(segment):[segment]){
        if(line.trim() && len(line+piece)>limit){
          result.push(line.trim());line=''
        }
        line+=piece
      }
    }
    if(line.trim())result.push(line.trim())
  }
  return result
}

export const representatives=(n:number)=>n<=6?n:7
export function neurons(s:Shape){
  const total=s.node.units||4
  const visible=representatives(total)
  const pitch=s.h/visible
  return Array.from({length:visible},(_,i)=>(i-(visible-1)/2)*pitch)
    .filter((_,i)=>total<=6 || i!==3)
}

function measure(node:Vertex,cols:number,rows:number,count:number,dims?:number[]):Shape{
  const single=count===1, dense=count>4
  const kind=node.shape, size=node.size||1
  const box=kind==='card'||kind==='rectangle'||kind==='square'
  const component=kind==='layer'||kind==='matrix'||kind==='stack'
  const plate=box||component?undefined:primitive(kind==='hexagon'?'polygon':kind,kind==='hexagon'?6:node.sides)
  const words=lines(node.label||'',single?12:cols<=2?8:6)
  const letters=Math.max(1,...words.map(len))
  const font=Math.min(single?40:count===2?34:dense?26:29,(cols>=3?145:single?360:192)/letters)*Math.min(1,size)
  const scale=(single?1.36:rows===1?.97:rows<=2?.76:.63)*size
  const lineHeight=font*1.18, textHeight=words.length*lineHeight, textWidth=letters*font*1.04
  if(component){
    const cells=node.cells||[[]]
    const stackSize=dims?Math.max(68,Math.min(124,38+Math.log2(Math.max(dims[0],dims[1]))*15)):98
    const pitch=kind==='matrix'?cells.reduce((m,rr)=>rr.reduce<number>((n,v)=>Math.max(n,14+len(String(v))*21),m),40):44
    const detail=kind==='stack'&&dims?dims.join(' × '):kind==='layer'&&(node.units||0)>6?'× '+node.units:undefined
    const w=(kind==='layer'?40:kind==='stack'?stackSize+28:cells[0].length*pitch+18)*size
    const h=(kind==='layer'?representatives(node.units||4)*pitch:kind==='stack'?stackSize:cells.length*40)*size
    const rad=(node.rotate||0)*Math.PI/180
    const a=Math.abs(Math.sin(rad)),b=Math.abs(Math.cos(rad))
    const half=Math.max((w*b+h*a)/2,textWidth/2,detail?len(detail)*11:0)
    const up=(h*b+w*a)/2,labelY=up+10+textHeight/2,bottomLabel=up+textHeight+29
    return {node,x:0,y:0,w,h,scale:size,lines:words,font,half,up,down:up+textHeight+12+(detail?24:0),
      labelY,outer:true,detail,bottomLabel}
  }
  let w=(single?236:cols>=3?112:count===2?166:130)*size
  let h=(single?132:dense?62:80)*size
  if(plate){
    const xs=plate.points.map(p=>p.x),ys=plate.points.map(p=>p.y)
    w=(plate.radius?plate.radius*2:Math.max(...xs)-Math.min(...xs))*scale
    h=(plate.radius?plate.radius*2:Math.max(...ys)-Math.min(...ys))*scale
  }
  if(kind==='point')w=h=14*size
  const outer=!!words.length && (kind==='point'||(node.labelPosition?node.labelPosition!=='inside':
    !!plate&&kind!=='circle'))
  if(!plate&&!outer&&words.length){
    const oval=kind==='ellipse'
    w=Math.max(w,textWidth+(oval?58:32))
    h=Math.max(h,textHeight+(oval?32:22))
  }
  if(kind==='text'){w=textWidth+10;h=textHeight+6}
  if(kind==='square')w=h=Math.max(Math.min(w,135*size),h,!outer?textWidth+26:0)
  if(plate&&words.length&&!outer){
    const factor=kind==='circle'?Math.max(1,Math.hypot(textWidth+22,textHeight+14)/w):
      Math.max(1,(textWidth+18)/w,(textHeight+16)/h)
    w*=factor;h*=factor
  }
  const angle=(node.rotate||0)*Math.PI/180
  const co=Math.abs(Math.cos(angle)),si=Math.abs(Math.sin(angle))
  const half=Math.max((w*co+h*si)/2,textWidth/2),vertical=(w*si+h*co)/2
  const above=node.labelPosition==='above'
  const labelY=outer?(vertical+9+textHeight/2)*(above?-1:1):0
  return {node,x:0,y:0,w,h,plate,lines:words,scale:plate?.radius?w/(plate.radius*2):scale,font,
    half,up:vertical+(outer&&above?9+textHeight:0),down:vertical+(outer&&!above?9+textHeight:0),labelY,outer}
}

// A dense layer is one editable component even when it draws many units.
// Place parallel feature sources in the same column, with separate label space.
function network(d:Diagram){
  if(!d.edges.some(e=>e.dense)||d.nodes.some(n=>n.x!==undefined)||
    !['auto','row'].includes(d.layout))return
  const left=new Set(d.nodes.map(n=>n.id))
  const columns:Shape[][]=[]
  while(left.size){
    const layer=d.nodes.filter(n=>left.has(n.id)&&!d.edges.some(e=>e.to===n.id&&left.has(e.from)))
    if(!layer.length)return
    columns.push(layer.map(n=>measure(n,d.nodes.length,1,d.nodes.length,d.sizes?.[n.id])))
    layer.forEach(n=>left.delete(n.id))
  }
  const space=40,margin=d.groups?.length?54:32
  const heights=columns.map(col=>col.reduce((s,v)=>s+v.up+v.down+space,-space))
  const widths=columns.map(col=>Math.max(...col.map(v=>2*v.half)))
  const rows=Math.max(...columns.map(col=>col.length))
  const height=Math.max(...heights)+margin*2
  const width=Math.max(640,widths.reduce((s,v)=>s+v,0)+2*margin+86*(columns.length-1))
  const gap=(width-2*margin-widths.reduce((s,v)=>s+v,0))/Math.max(1,columns.length-1)
  const shapes=new Map<string,Shape>()
  let x=margin
  columns.forEach((layer,i)=>{
    let y=(height-heights[i])/2
    for(const s of layer){
      s.x=x+widths[i]/2;s.y=y+s.up
      shapes.set(s.node.id,s)
      y+=s.up+s.down+space
    }
    x+=widths[i]+gap
  })
  return {width,height,shapes,rows,ring:false}
}

function arrange(d:Diagram,layout:ReturnType<typeof topology>){
  const {slots,cols,rows}=layout
  const ring='ring' in layout, manual=d.nodes.some(n=>n.x!==undefined)
  const nodes=d.nodes.map(n=>{
    const p=slots.get(n.id)!
    return {node:n,x:n.x===undefined?p.x:n.x/100,y:n.y===undefined?p.y:n.y/100}
  })
  // Coordinates describe intent, not fixed pixel boxes. Compute the space
  // for each band from the actual text and outline, including outer labels.
  const bands:{y:number;items:typeof nodes}[]=[]
  for(const n of nodes.slice().sort((a,b)=>a.y-b.y)){
    const last=bands.at(-1)
    if(last && n.y-last.y<.075)last.items.push(n)
    else bands.push({y:n.y,items:[n]})
  }
  const columns=Math.max(...bands.map(b=>b.items.length))
  const shapes=new Map(d.nodes.map(n=>[n.id,measure(n,columns,bands.length,nodes.length,d.sizes?.[n.id])]))
  const linked=(a:string,b:string)=>d.edges.find(e=>e.from===a&&e.to===b||e.to===a&&e.from===b)
  const pad=d.groups?.length?46:d.edges.some(e=>e.from===e.to)?85:23
  const groups=bands.map(b=>{
    const row=b.items.sort((a,b)=>a.x-b.x).map(p=>({u:p.x,shape:shapes.get(p.node.id)!}))
    const gaps=row.map(({shape},i)=>{
      if(!i)return 0
      const link=linked(row[i-1].shape.node.id,shape.node.id)
      return link?Math.max(74,Math.min(188,42+len(link.label||'')*23)):30
    })
    const up=Math.max(...row.map(i=>i.shape.up))
    const down=Math.max(...row.map(i=>i.shape.down))
    const span=row.reduce((sum,item,i)=>sum+item.shape.half*2+gaps[i],0)
    return {row,gaps,up,down,span,y:b.y}
  })
  const width=Math.max(640,...groups.map(g=>g.span+pad*2))
  const column=columns===1&&groups.length>1
  const inter=d.groups?.length?105:column?(d.edges.some(e=>e.label)?48:40):groups.length>3?(d.edges.some(e=>e.label)?83:57):ring?65:80
  const minH=groups.reduce((s,g)=>s+g.up+g.down,0)+(groups.length-1)*inter+pad*2
  const height=Math.max(minH,manual?380:ring?390:groups.length===1?226:groups.length===2?300:354)
  const free=height-minH
  let cursor=pad
  for(const g of groups){
    const mid=cursor+g.up+g.y*free
    cursor+=g.up+g.down+inter
    let left=pad,remaining=g.span
    for(const [i,{shape:s,u}] of g.row.entries()){
      left+=g.gaps[i];remaining-=g.gaps[i]
      const inset=Math.max(s.half+pad,cols<3?126:89)
      s.x=Math.max(left+s.half,Math.min(width-pad-remaining+s.half,inset+u*(width-2*inset)))
      s.y=mid
      left=s.x+s.half;remaining-=s.half*2
    }
  }
  return {width,height,shapes,ring,rows}
}

export function positions(d:Diagram){
  const net=network(d)
  if(net)return net
  const arrangement=topology(d)
  const initial=arrange(d,arrangement)
  if(initial.rows!==1 || d.nodes.some(n=>n.x!==undefined || n.y!==undefined))return initial
  // Compare the rendered label sizes in a typical half-page viewport.
  // Wrap a long flow in reading order, keeping the end of one line next
  // to the beginning of the next. Explicit coordinates stay untouched.
  const fit=(p:ReturnType<typeof arrange>)=>
    Math.min(640/p.width,465/p.height)*Math.min(...Array.from(p.shapes.values(),s=>s.font))
  if(fit(initial)>=17)return initial
  const ids=[...initial.shapes.values()].sort((a,b)=>a.x-b.x).map(s=>s.node.id)
  let best=initial
  for(let cols=2;cols<ids.length;cols++){
    const option=arrange(d,flow(ids,cols))
    if(fit(option)>fit(best))best=option
  }
  return best
}
function anchor(s:Shape,toward:Point,pad:number){
  const dx=toward.x-s.x,dy=toward.y-s.y
  if(s.outer){
    const tx=s.half/(Math.abs(dx)||.0001)
    const ty=(dy>0?s.down:s.up)/(Math.abs(dy)||.0001)
    const amount=Math.min(tx,ty)+pad/(Math.hypot(dx,dy)||1)
    return point(s.x+dx*amount,s.y+dy*amount)
  }
  const angle=(s.node.rotate||0)*Math.PI/180
  const cos=Math.cos(angle),sin=Math.sin(angle)
  const vector=point(dx*cos+dy*sin,dy*cos-dx*sin)
  const reach=Math.hypot(dx,dy)||1
  if(s.plate){
    const contact=onBoundary(s.plate,vector)
    const x=(contact.x-90)*s.scale,y=(contact.y-77)*s.scale
    return point(s.x+x*cos-y*sin+pad*dx/reach,s.y+x*sin+y*cos+pad*dy/reach)
  }
  const u=2*vector.x/s.w,v=2*vector.y/s.h
  const oval=s.node.shape==='ellipse'||s.node.shape==='point'
  const ratio=1/(oval?Math.hypot(u,v):Math.max(Math.abs(u),Math.abs(v)))+pad/reach
  return point(s.x+dx*ratio,s.y+dy*ratio)
}
const str=(p:Point)=>p.x.toFixed(1)+' '+p.y.toFixed(1)

type Bounds={l:number;r:number;t:number;b:number}
const intersects=(a:Bounds,b:Bounds)=>a.l<=b.r&&a.r>=b.l&&a.t<=b.b&&a.b>=b.t
const minus=(a:Point,b:Point)=>point(a.x-b.x,a.y-b.y)
const mix=(a:Point,b:Point,t:number)=>point(a.x*(1-t)+b.x*t,a.y*(1-t)+b.y*t)
function route(start:Shape,end:Shape,e:Edge,bend:number){
  const {x:dx,y:dy}=minus(end,start)
  const m=mix(start,end,.5)
  const self=e.from===e.to
  const angleOfLoop=Math.round(bend*2)*Math.PI/2
  const u=point(Math.sin(angleOfLoop),-Math.cos(angleOfLoop))
  const side=point(-u.y,u.x)
  const reach=Math.abs(u.x)*start.half+(u.y<0?start.up:start.down)*Math.abs(u.y)+115
  const control=self?point(m.x+u.x*reach,m.y+u.y*reach):point(m.x-dy*bend,m.y+dx*bend)
  const p=anchor(start,control,e.arrow==='both'?7:5)
  const q=anchor(end,control,e.arrow==='none'?5:7)
  if(self){p.x-=18*side.x;p.y-=18*side.y;q.x+=18*side.x;q.y+=18*side.y}
  const a=mix(p,control,.666),b=mix(q,control,.666)
  if(self){a.x-=54*side.x;a.y-=54*side.y;b.x+=54*side.x;b.y+=54*side.y}
  const sample=(u:number)=>{
    const f=mix(a,b,u)
    return mix(mix(mix(p,a,u),f,u),mix(f,mix(b,q,u),u),u)
  }
  const path='M'+str(p)+' C'+[a,b,q].map(str).join(' ')
  const angle=(p:Point,q:Point)=>Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI
  return {path,sample,p,q,head:angle(b,q),tail:angle(a,p)}
}

// Longer return paths may need a clear lane around an entire row of boxes.
function around(start:Shape,end:Shape,e:Edge,lane:number,band:Shape[]){
  const sign=Math.sign(end.y-start.y)
  const clearance=Math.max(...band.map(s=>sign>0?s.y+s.down-start.y:start.y-s.y+s.up))
  const y=start.y+sign*(clearance+17)
  const u=point(start.x+Math.sign(lane-start.x)*start.w*.57,y)
  const p=anchor(start,u,e.arrow==='both'?7:5)
  const q=anchor(end,point(lane,end.y),e.arrow==='none'?5:7)
  const knots=[p,u,point(lane,y),point(lane,end.y),q]
  const lengths=knots.slice(1).map((pt,i)=>Math.hypot(pt.x-knots[i].x,pt.y-knots[i].y))
  const total=lengths.reduce((a,b)=>a+b)
  let path='M'+str(p)
  for(let i=1;i<knots.length-1;i++){
    const a=mix(knots[i],knots[i-1],Math.min(.45,18/lengths[i-1]))
    const b=mix(knots[i],knots[i+1],Math.min(.45,18/lengths[i]))
    path+=' L'+str(a)+' Q'+str(knots[i])+' '+str(b)
  }
  path+=' L'+str(q)
  const sample=(t:number)=>{
    let left=t*total
    for(const [i,l] of lengths.entries()){
      if(left<=l)return mix(knots[i],knots[i+1],left/(l||1))
      left-=l
    }
    return q
  }
  return {p,q,path,sample,tail:Math.atan2(p.y-u.y,p.x-u.x)*180/Math.PI,head:q.x>lane?0:180}
}

export function connectors(d:Diagram,layout:ReturnType<typeof positions>){
  const {width,height,shapes,ring}=layout
  const occupied:Bounds[]=[]
  const ink:Point[]=[]
  const obstacles=Array.from(shapes.values(),s=>({id:s.node.id,
    l:s.x-s.half-6,r:s.x+s.half+11,t:s.y-s.up-6,b:s.y+s.down+12}))
  const framePenalty=(r:Bounds)=> r.l<3||r.t<3||r.b>height-3||r.r>width-3 ? 3000 : 0
  const routed=d.edges.map(e=>{
    const from=shapes.get(e.from)!,to=shapes.get(e.to)!
    const both=d.edges.some(l=>l.from===e.to && l.to===e.from)
    const prefer=e.bend??(both?.34:ring?-.14:-.095)
    const free=obstacles.filter(r=>r.id!==e.from&&r.id!==e.to)
    const choices=[prefer,-prefer,0,-.23,.23,-.5,.5,-.84,.84].map(bend=>({
      r:route(from,to,e,bend),penalty:30*Math.abs(bend-prefer)
    }))
    if(Math.abs(from.y-to.y)>from.h/2+to.h/2+124){
      const band=Array.from(shapes.values()).filter(s=>Math.abs(s.y-from.y)<(s.h+from.h)/2)
      for(const lane of [width-13,13])choices.push({r:around(from,to,e,lane,band),penalty:42})
    }
    const options=choices.map(({r,penalty})=>{
      let score=penalty
      const samples=Array.from({length:30},(_,i)=>r.sample((i+1)/31))
      for(const p of samples){
        const hit={l:p.x,r:p.x,t:p.y,b:p.y}
        score+=framePenalty(hit)
        if(free.some(b=>intersects(b,hit)))score+=1000
        if(ink.some(q=>Math.abs(p.x-q.x)<7&&Math.abs(p.y-q.y)<7))score+=90
      }
      return {r,score,samples}
    })
    const {r,samples}=options.sort((a,b)=>a.score-b.score)[0]
    ink.push(...samples)
    if(Math.hypot(r.p.x-r.q.x,r.p.y-r.q.y)>160){
      for(let j=0;j<=80;j++)ink.push(r.sample(j/80))
    }
    return {r,e}
  })
  // All routes must exist before placing the first relationship label.
  return routed.map(({r,e})=>{
    const font=Math.max(16,Math.min(23,168/Math.max(1,len(e.label||''))))
    let label=r.sample(.5),cost=Infinity,bounds:Bounds|undefined
    if(e.label){
      const xPad=len(e.label)*font/2+6,yPad=font*.59+2
      for(const t of [.5,.4,.6,.3,.7,.2,.8,.12,.88]){
        const center=r.sample(t),v=minus(r.sample(t+.03),r.sample(t-.03))
        const length=Math.hypot(v.x,v.y)||1
        const nx=v.y/length,ny=-v.x/length
        const off=Math.abs(nx)*xPad+Math.abs(ny)*yPad+4
        for(const gap of [off,-off,off+9,-off-9,off+19,-off-19,off+35,-off-35,0]){
          const x=center.x+nx*gap,y=center.y+ny*gap
          const rect={l:x-xPad,r:x+xPad,t:y-yPad,b:y+yPad}
          const penalty=framePenalty(rect)+Math.abs(t-.5)*45+(gap===0?120:Math.abs(gap)-off)+
            obstacles.filter(a=>intersects(a,rect)).length*1200+
            occupied.filter(a=>intersects(a,rect)).length*600+
            (ink.some(p=>p.x>x-xPad-1&&p.x<x+xPad+1&&p.y>y-yPad-1&&p.y<y+yPad+1)?260:0)
          if(penalty<cost){label=point(x,y);bounds=rect;cost=penalty}
        }
      }
      if(bounds)occupied.push(bounds)
    }
    return {edge:e,...r,label,font}
  })
}
