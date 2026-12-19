import type {Item,Link} from './scene'
import {box,type Box} from './geometry'
import {boundsAt,clamp,overlap,type Point} from './freefall'
import {placePiece,type Placement} from './layout'

type Size={width:number;height:number}
type Measured={item:Item;size:Size}
type Tracks={kind:'loop'|'fork';slots:Map<string,Point>;cols:number;rows:number;bands?:string[][]}
export type TrackSpace={kind:Tracks['kind'];area:Box;horizontal:boolean;label:number;width:number}

/** Strip the two acyclic ends of a process to reveal its retry loop.
 * Entry and exit paths may include an independent result of the decision.
 * Keep those paths intact on separate rows instead of folding either back
 * through the cycle. No edge, condition or step text is synthesized here. */
function processLoop(ids:string[],links:Link[],out:Map<string,string[]>):Tracks|undefined{
  const core=new Set(ids)
  let previous=0
  while(previous!==core.size){
    previous=core.size
    for(const id of core)if(!out.get(id)!.some(to=>core.has(to))||
      !links.some(l=>l.to===id&&core.has(l.from)))core.delete(id)
  }
  if(core.size<3||core.size===ids.length)return
  const incoming=links.filter(l=>!core.has(l.from)&&core.has(l.to))
  const outgoing=links.filter(l=>core.has(l.from)&&!core.has(l.to))
  if(incoming.length>1||outgoing.length>1)return
  const enter=incoming[0]?.to,leave=outgoing[0]?.from
  const next=(id:string)=>out.get(id)!.find(to=>core.has(to))!
  const start=enter||(leave?next(leave):undefined)
  if(!start)return
  const ring=[start]
  while(ring.length<core.size){
    const id=next(ring.at(-1)!)
    if(ring.includes(id))return
    ring.push(id)
  }
  if(next(ring.at(-1)!)!==start)return
  const upper=Math.ceil(ring.length/2)
  if(leave&&ring.indexOf(leave)<upper)return
  const outer=ids.filter(id=>!core.has(id))
  const adjacent=(id:string)=>outer.filter(v=>out.get(id)!.includes(v)||out.get(v)!.includes(id))
  const chain=(pin:string|undefined,x:number)=>{
    if(!pin)return []
    const members=new Set([pin])
    for(const id of members)for(const neighbor of adjacent(id))members.add(neighbor)
    if(members.size>4)return []
    const end=outer.find(id=>members.has(id)&&adjacent(id).length<=1)
    if(!end)return []
    const row=[end]
    while(row.length<members.size){
      const after=adjacent(row.at(-1)!).find(id=>!row.includes(id))
      if(!after)return []
      row.push(after)
    }
    // Mirror an arm if it places the endpoint nearer its entry/exit.
    const t=row.indexOf(pin)/Math.max(1,row.length-1)
    if(Math.abs(1-t-x)<Math.abs(t-x))row.reverse()
    return row
  }
  const high=ring.slice(0,upper),low=ring.slice(upper).reverse()
  const before=chain(incoming[0]?.from,0)
  const exitX=leave&&low.length>1?low.indexOf(leave)/(low.length-1):0
  const after=chain(outgoing[0]?.to,exitX)
  const bands=[before,high,low,after].filter(row=>row.length)
  const slots=new Map<string,Point>()
  for(const [index,band] of bands.entries())for(const [i,id] of band.entries()){
    const x=band.length>1?i/(band.length-1):band===before?0:band===after?exitX:.5
    slots.set(id,{x,y:index/(bands.length-1)})
  }
  if(slots.size!==ids.length)return
  return {kind:'loop',slots,cols:Math.max(...bands.map(b=>b.length)),rows:bands.length,bands}
}

/** Trace directed relationships. Insertion order is only a tie-breaker for
 * which arm to read first. In particular, never fold the two parallel arms
 * onto opposite ends of one row. Unrelated graphs use the general layout. */
export function tracks(items:Item[],edges:Link[]):Tracks|undefined{
  const count=items.length
  if(count<4||items.some(i=>i.kind!=='node'||i.ref||i.box))return
  const ids=items.map(i=>i.id)
  const links=edges.filter(l=>ids.includes(l.from)&&ids.includes(l.to))
  if(links.length!==count||links.some(l=>l.arrow===false||l.fromText||l.toText))return
  const out=new Map(ids.map(id=>[id,[] as string[]]))
  const into=new Map(ids.map(id=>[id,0]))
  for(const l of links){
    out.get(l.from)!.push(l.to)
    into.set(l.to,into.get(l.to)!+1)
  }
  const slots=new Map<string,Point>()
  const roots=ids.filter(id=>!into.get(id))
  if(roots.length||ids.some(id=>out.get(id)!.length!==1)){
    const process=processLoop(ids,links,out)
    if(process)return process
  }
  if(!roots.length){
    if(ids.some(id=>out.get(id)!.length!==1))return
    // Clockwise walk round a rectangle. An odd last row has fewer members
    // but both vertical ends remain aligned with the first row.
    const rows=Math.max(2,Math.floor(count/4)+1)
    const across=count-2*(rows-2)
    const cols=Math.ceil(across/2),lower=across-cols
    let at=ids[0]
    const step=(x:number,y:number)=>{
      slots.set(at,{x,y})
      at=out.get(at)![0]
    }
    for(let i=0;i<cols;i++)step(i/(cols-1),0)
    for(let i=1;i<rows-1;i++)step(1,i/(rows-1))
    for(let i=0;i<lower;i++)step(1-i/(lower-1),1)
    for(let i=rows-2;i>0;i--)step(0,i/(rows-1))
    if(slots.size===count&&at===ids[0])return {kind:'loop',slots,cols,rows}
    return
  }
  if(roots.length!==1||ids.some(id=>into.get(id)!>2||out.get(id)!.length>2))return
  const seen=new Set<string>()
  const walk=(first:string,arm=false)=>{
    const path:string[]=[]
    let id:string|undefined=first
    while(id&&!seen.has(id)&&!(arm&&into.get(id)===2)){
      path.push(id);seen.add(id)
      const next:string[]=out.get(id)!
      if(next.length!==1)break
      id=next[0]
    }
    return path
  }
  const prefix=walk(roots[0])
  const branches=out.get(prefix.at(-1)!)!
  if(branches.length!==2)return
  const arms=branches.map(start=>walk(start,true))
  if(arms.some(arm=>!arm.length||out.get(arm.at(-1)!)!.length!==1))return
  const join=out.get(arms[0].at(-1)!)![0]
  if(join!==out.get(arms[1].at(-1)!)![0]||seen.has(join))return
  const suffix=walk(join)
  if(seen.size!==count||out.get(suffix.at(-1)!)!.length)return
  const middle=Math.max(arms[0].length,arms[1].length)
  const rows=prefix.length+middle+suffix.length
  const set=(id:string,x:number,y:number)=>slots.set(id,{x,y:y/(rows-1)})
  prefix.forEach((id,i)=>set(id,.5,i))
  arms.forEach((arm,side)=>arm.forEach((id,i)=>
    set(id,side,prefix.length-1+(i+1)*(middle+1)/(arm.length+1))))
  suffix.forEach((id,i)=>set(id,.5,prefix.length+middle+i))
  // Measure aligned branches one level at a time. The split and join each
  // occupy a single row even when their captions span several lines. Keep
  // the evenly spaced, fractional stops of unequal arms on their own layout.
  const bands=Array.from({length:rows},()=>[] as string[])
  for(const [id,point] of slots){
    const row=point.y*(rows-1)
    if(Math.abs(row-Math.round(row))>.001)return {kind:'fork',slots,cols:2,rows}
    bands[Math.round(row)].push(id)
  }
  return {kind:'fork',slots,cols:2,rows,bands}
}

export function trackType(pattern:Tracks,area:Box){
  const horizontal=pattern.kind==='fork'&&area.width>area.height*1.84||
    pattern.kind==='loop'&&pattern.cols>pattern.rows&&area.width/pattern.cols<178&&area.height>330
  const cols=horizontal?pattern.rows:pattern.cols
  const rows=horizontal?pattern.cols:pattern.rows
  const w=area.width/cols,h=area.height/rows
  // Layered processes take the type size from their lane. Tightening the
  // space between layers must never also make their words smaller.
  const size=Math.floor(clamp(pattern.bands&&pattern.kind==='loop'?w*.126:Math.min(w*.126,h*.263),21,32))
  const span=Math.floor(clamp(w*(cols>2?.73:.71),90,238))
  const label=Math.floor(clamp(Math.min(size*.77,area.width*.045),17,25))
  const width=Math.floor(clamp(area.width*(pattern.kind==='loop'?.309:.334),96,220))
  return {horizontal,size,span,label,width}
}

// Use the tallest card in each layer and only the space needed for arrows
// and their labels. Longer text can still extend the roll at full size.
const layerGap=38
const trackPadding=(loop:boolean,width:number,height:number)=>clamp(Math.min(width,height)*(loop?.029:.041),8,26)
export function processHeight(pattern:Tracks,items:Item[],links:Link[],width:number,room:number,ideal:number){
  if(!pattern.bands||ideal<=room)return ideal
  const {horizontal,size,span,label,width:legend}=trackType(pattern,box(0,0,width,room))
  if(horizontal&&pattern.kind==='loop')return ideal
  const lines=(text:string,em:number,span:number)=>{
    const length=Array.from(text).reduce((n,c)=>n+(/[a-zA-Z0-9 ]/.test(c)?.62:1),0)
    return Math.max(1,Math.ceil(length/Math.max(1,Math.floor(span/em))))
  }
  const card=new Map(items.map(i=>{
    const rows=lines(i.text,size,span-Math.max(22,size)-2)
    return [i.id,Math.ceil(size*(2.06+1.23*(rows-1)))]
  }))
  const rows=horizontal?pattern.cols:pattern.bands.length
  const ink=horizontal?rows*Math.max(...card.values()):
    pattern.bands.reduce((sum,row)=>sum+Math.max(...row.map(id=>card.get(id)!)),0)
  const gap=Math.max(horizontal?47:layerGap,...links.map(l=>l.label?lines(l.label,label,legend-12)*label*1.26+6:0))
  const natural=ink+(rows-1)*gap
  // On a short display, let the actual DOM measurement fit a small excess
  // in the current view. Do not grow the band just to increase type size
  // again, pushing the first card behind the upper clip. Large diagrams
  // and fine print retain the normal scrollable treatment.
  if(pattern.kind==='fork'){
    const fit=(room-2*trackPadding(false,width,room))/natural
    if(fit>=Math.min(1,Math.max(.85,22/size)))return room
  }
  const need=Math.ceil(natural/(1-2*.029))
  return Math.min(ideal,Math.max(room,need))
}

/** Use measured local card sizes and the actual free rectangle. Leave space
 * both for readable labels between rows and for the branches' arrowheads. */
export function arrangeTracks(pattern:Tracks,nodes:Measured[],space:Placement){
  const {area}=space
  const {horizontal,label,width}=trackType(pattern,area)
  const loop=pattern.kind==='loop'
  const w=Math.max(...nodes.map(n=>n.size.width)),h=Math.max(...nodes.map(n=>n.size.height))
  const cols=horizontal?pattern.rows:pattern.cols
  const rows=horizontal?pattern.cols:pattern.rows
  const pad=trackPadding(loop,area.width,area.height)
  const availableX=area.width-2*pad,availableY=area.height-2*pad
  const sizes=new Map(nodes.map(n=>[n.item.id,n.size]))
  const heights=horizontal?undefined:pattern.bands?.map(row=>Math.max(...row.map(id=>sizes.get(id)!.height)))
  const rowHeight=heights?heights.reduce((s,n)=>s+n,0):rows*h
  const scale=Math.min(1,availableX/(cols*w+Math.max(1,cols-1)*51),
    availableY/(rowHeight+Math.max(1,rows-1)*(heights?layerGap:loop?64:47)))
  if(scale<.68)return
  const cardW=w*scale,cardH=h*scale
  const maxX=availableX-cardW,maxY=availableY-cardH
  const spanX=loop?Math.min(maxX,(cols-1)*(cardW+Math.min(157,area.width*.245))):
    horizontal?maxX:Math.min(maxX,area.width*.52)
  const spanY=loop?Math.min(maxY,(rows-1)*(cardH+clamp(area.height*.225,82,119))):
    horizontal?Math.min(maxY,area.height*.52):Math.min(maxY,(rows-1)*Math.max(164,cardH*2.6))
  const widths=spanX+cardW,height=heights?Math.min(availableY,rowHeight*scale+(rows-1)*110):spanY+cardH
  const zone=nodes[0].item.zone||'auto'
  const unified=nodes.every(({item})=>(item.zone||'auto')===zone)
  const sheet=placePiece({width:widths,height},space,unified?zone:'center',null,undefined,'sheet')
  const rowY=new Map<string,number>()
  if(pattern.bands&&heights){
    // One multi-line decision must not force every other row to be just
    // as tall. Share the remaining height equally between transitions.
    let top=sheet.top
    const gap=(height-rowHeight*scale)/(rows-1)
    for(const [i,row] of pattern.bands.entries()){
      row.forEach(id=>rowY.set(id,top+heights[i]*scale/2))
      top+=heights[i]*scale+gap
    }
  }
  const result=new Map<string,Box>()
  for(const {item,size} of nodes){
    const point=pattern.slots.get(item.id)!
    const x=sheet.cx+spanX*((horizontal?point.y:point.x)-.5)
    const y=rowY.get(item.id)??sheet.cy+spanY*((horizontal?point.x:point.y)-.5)
    const dx=size.width*scale/2,dy=size.height*scale/2
    result.set(item.id,box(x-dx,y-dy,x+dx,y+dy))
  }
  // A request to move an individual card must not shuffle its siblings.
  for(const {item} of nodes){
    if(unified||!item.zone||item.zone==='auto')continue
    const hard=[...space.hard,...[...result].filter(([id])=>id!==item.id).map(([,r])=>r)]
    result.set(item.id,placePiece(result.get(item.id)!,{...space,hard},item.zone))
  }
  const occupied=[...result.values()]
  if(occupied.some((a,i)=>space.hard.some(b=>overlap(a,b,3))||
    occupied.slice(i+1).some(b=>overlap(a,b,5))))return
  return {sheet,result,scale,track:{kind:pattern.kind,area,horizontal,label,width}}
}

// A two-line label needs only its longest balanced line. Reserving the
// unused end of its original box can push the opposite legend onto an arrow.
export function trackLabelWidth(text:string,a:Box,b:Box,track:TrackSpace){
  let limit=track.width
  if(track.kind==='loop'){
    const separation=Math.abs(a.cx-b.cx)
    const straight=Math.abs(a.cy-b.cy)<2
    if(straight)limit=Math.min(limit,separation-(a.width+b.width)/2-17)
    else if(separation<2)limit=Math.min(limit,Math.abs(track.area.cx-a.cx)-20)
  }
  const units=Array.from(text).reduce((n,c)=>n+(/[a-zA-Z0-9 ]/.test(c)?.62:1),0)
  // Allow for browser font hinting and the nib at both ends of the line.
  const em=track.label*1.035
  const columns=Math.max(2,Math.floor((limit-11)/em))
  const rows=Math.max(1,Math.ceil(units/columns))
  return Math.ceil(Math.ceil(units/rows)*em+13)
}

/** Set the words off the line on its outward side. For a circuit, the two
 * vertical labels face inwards and the horizontal labels face outwards.
 * Find a local alternative along the same stroke before reducing type size. */
export function labelOnTrack(a:Box,b:Box,points:Point[],size:Size,track:TrackSpace,avoid:Box[],ink:Box[]){
  const {area,horizontal,kind}=track
  const middle=points[Math.floor(points.length/2)]
  const first=points[0],last=points.at(-1)!
  const dx=last.x-first.x,dy=last.y-first.y
  const length=Math.hypot(dx,dy)||1
  const nx=-dy/length,ny=dx/length
  const preferred=kind==='loop'?
    (Math.abs(dx)>Math.abs(dy)?ny*(middle.y-area.cy):nx*(area.cx-middle.x)):
    (horizontal?ny*(middle.y-area.cy):nx*(middle.x-area.cx))
  const sign=preferred>0?1:-1
  let best:{r:Box;scale:number;cost:number}|undefined
  for(const scale of [1,.92,.84]){
    const w=size.width*scale,h=size.height*scale
    const radius=Math.abs(nx)*w/2+Math.abs(ny)*h/2+10
    for(const side of [sign,-sign])for(const point of points){
      const shifts=[[nx*radius,ny*radius],[nx*(radius+9),ny*(radius+9)]]
      if(Math.abs(nx)>.48)shifts.push([radius/nx,0])
      if(Math.abs(ny)>.48)shifts.push([0,radius/ny])
      // A label longer than its connector can sit just beyond its two
      // endpoints, still centred on the stroke. The card sizes may differ.
      if(Math.abs(dy)<2){
        const outside=ny*side>0?Math.max(a.bottom,b.bottom)+8+h/2:Math.min(a.top,b.top)-8-h/2
        shifts.push([0,(outside-point.y)*side])
      }
      if(Math.abs(dx)<2){
        const outside=nx*side>0?Math.max(a.right,b.right)+8+w/2:Math.min(a.left,b.left)-8-w/2
        shifts.push([(outside-point.x)*side,0])
      }
      for(const [i,[ox,oy]] of shifts.entries()){
        const r=boundsAt(point.x+ox*side-w/2,point.y+oy*side-h/2,w,h,area)
        const cost=Math.hypot(r.cx-middle.x,r.cy-middle.y)+(side===sign?0:38)+i*3+
          Math.hypot(point.x-middle.x,point.y-middle.y)*.27
        if(best&&cost>=best.cost)continue
        if(avoid.some(b=>overlap(r,b,6))||ink.some(p=>overlap(r,p,1)))continue
        best={r,scale,cost}
      }
    }
    if(best)return best
  }
}
