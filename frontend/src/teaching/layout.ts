import {box,type Box,rectBox} from './geometry'
import {boundsAt,clamp,overlap,pad,placeCard} from './freefall'
import {dockTop} from '../reader'
import type {Item,Link,Zone} from './scene'

export const measure=(el:Element)=>rectBox(el.getBoundingClientRect())
export const within=(r:Box,limit:Box)=>r.width>1&&r.height>1&&overlap(r,limit)>4
const zoneCenter=(area:Box,zone:Zone)=>{
  const x=zone.endsWith('w')?.183:zone.endsWith('e')?.817:.5
  const compact=area.height<370
  const y=zone.startsWith('n')?(compact?.121:.137):zone.startsWith('s')?(compact?.883:.85):(compact?.476:.5)
  return {x:area.left+x*area.width,y:area.top+y*area.height}
}
type Size={width:number;height:number}
export function workspace(){
  const plane=document.querySelector('.board-plane')
  if(plane){
    const r=measure(plane)
    if(r.width>40)return box(Math.round(r.left+4),Math.round(r.top+3),Math.round(r.right-4),Math.round(Math.max(r.top+50,r.bottom-5)))
  }
  const margin=innerWidth<850?15:24
  const top=(document.querySelector('.masthead')?.getBoundingClientRect().bottom||0)+margin*.65
  let right=document.documentElement.clientWidth-margin
  let bottom=dockTop()-12
  const aside=document.querySelector('.exposition,.with-exposition .tutor.expanded')
  if(aside&&innerWidth>=1131)right=Math.min(right,measure(aside).left-28)
  return box(margin,top,right,Math.max(top+96,bottom))
}
export type Placement={area:Box;hard:Box[];soft:Box[];tiered?:boolean}
export function protect(area:Box,independent=false){
  const hard:Box[]=[],soft:Box[]=[]
  const find=(selector:string,into:Box[])=>{
    for(const node of document.querySelectorAll<HTMLElement>(selector)){
      if(independent&&node.closest('.course-leaf'))continue
      if(node.offsetWidth<2||getComputedStyle(node).visibility==='hidden')continue
      const r=measure(node)
      if(within(r,area)&&r.width*r.height<area.width*area.height*.72)into.push(r)
    }
  }
  find('.tutor,.exposition,.teacher-margin,.slate,[data-ink],[data-candidate],.share-consent,.settings,.playbar',hard)
  find('[data-vision-item],.drawing button,.prose [data-target],article figure>figcaption,.diagram-head',soft)
  return {hard,soft,area} as Placement
}
const dist=(p:Box,x:number,y:number)=>Math.hypot(p.cx-x,p.cy-y)
export function placePiece(
  {width,height}:Size,space:Placement,zone:Zone='auto',target?:Box|null,old?:Box,
  type:'bubble'|'note'|'node'|'sheet'='note'
){
  const {area,hard,soft}=space
  const natural=type==='bubble'?'n':type==='note'?'nw':'center'
  const requested=zone==='auto'?natural:zone
  const {x,y:preferredY}=zoneCenter(area,requested)
  const y=space.tiered&&!requested.startsWith('n')?area.top+area.height*(requested.startsWith('s')?.87:.465):preferredY
  const preferred=target?placeCard(width,height,target,area,0,0):null
  const options:Box[]=[]
  const push=(x:number,y:number)=>options.push(boundsAt(x,y,width,height,area))
  if(old)push(old.cx-width/2,old.cy-height/2)
  if(preferred)options.push(preferred)
  push(x-width/2,y-height/2)
  if(target){
    const gap=type==='bubble'?42:29
    for(const tx of [target.right+gap,target.left-width-gap]){
      push(tx,target.cy-height/2)
      push(tx,target.top-height/2)
    }
    for(const ty of [target.top-height-gap,target.bottom+gap]){
      push(target.cx-width/2,ty)
      push(x-width/2,ty)
    }
  }
  // Search the actual available area, not nine reserved cells. Group anchors
  // and the edge of an existing label are just more candidate coordinates.
  const xs=[area.left,area.right-width,area.cx-width/2,x-width/2]
  const ys=[area.top,area.bottom-height,area.cy-height/2,y-height/2]
  for(const b of [...hard,...soft].slice(0,40)){
    xs.push(b.left-width-21,b.right+21)
    ys.push(b.top-height-17,b.bottom+17)
  }
  for(const ix of xs)for(const iy of ys.slice(0,4))push(ix,iy)
  for(const iy of ys)for(const ix of xs.slice(0,4))push(ix,iy)
  let best=options[0],score=Infinity
  const size=Math.max(1,width*height)
  for(const p of options){
    const delta=dist(p,x,y)
    let cost=delta*(zone!=='auto'?1.3:target?.22:.63)
    if(old)cost+=dist(p,old.cx,old.cy)*1.95
    if(target){
      const dx=Math.max(0,Math.abs(p.cx-target.cx)-(p.width+target.width)/2)
      const dy=Math.max(0,Math.abs(p.cy-target.cy)-(p.height+target.height)/2)
      const gap=Math.hypot(dx,dy)
      if(overlap(p,target,9)>0)cost+=1000000
      if(gap<19)cost+=380
      if(zone==='auto')cost+=Math.abs(gap-(type==='bubble'?61:36))*.97+dist(p,target.cx,target.cy)*.28
    }
    if(cost>=score)continue
    for(const obstacle of hard){
      const hit=overlap(p,obstacle,10)
      if(hit>0)cost+=28000+55000*hit/size
    }
    if(cost>=score)continue
    for(const obstacle of soft){
      const hit=overlap(p,obstacle,5)
      if(hit>0)cost+=hit/Math.min(size,Math.max(1,obstacle.width*obstacle.height))*(type==='sheet'?130:670)
    }
    if(cost<score){score=cost;best=p}
  }
  return best
}

type NodeSize={item:Item;size:Size}
type Column=NodeSize[]
/** Directed longest-path columns make splits and joins read left-to-right.
 * Cycles get a stable order and a returning arrow. A long unbranched chain
 * folds back like a line of handwriting, instead of overflowing the screen. */
function ranks(nodes:NodeSize[],links:Link[],limit:number):Column[]{
  const todo=new Set(nodes.map(n=>n.item.id))
  const edges=links.filter(l=>todo.has(l.from)&&todo.has(l.to))
  const depth=new Map<string,number>()
  for(let pass=0;todo.size&&pass<nodes.length;pass++){
    let moved=false
    for(const id of todo){
      const before=edges.filter(l=>l.to===id).map(l=>l.from)
      if(before.some(p=>todo.has(p)))continue
      depth.set(id,before.length?Math.max(...before.map(k=>depth.get(k)??0))+1:0)
      todo.delete(id);moved=true
    }
    if(!moved){const id=todo.values().next().value!;depth.set(id,0);todo.delete(id)}
  }
  const n=Math.max(...depth.values())+1
  const layer=Array.from({length:n},()=>[] as Column)
  nodes.forEach(node=>layer[depth.get(node.item.id)??0].push(node))
  if(n<=limit&&n>1&&Math.max(...layer.map(g=>g.length))<=4)return layer
  const cols=Math.max(1,Math.min(limit,nodes.length))
  const folded=Array.from({length:cols},()=>[] as Column)
  nodes.forEach((node,i)=>folded[Math.floor(i/cols)%2?cols-1-i%cols:i%cols].push(node))
  return folded
}

export function suggestedColumns(n:number,area:Box){
  const pitch=n>10?123:n>6?148:174
  const fit=clamp(Math.floor((area.width+31)/pitch),1,n>10?5:4)
  return Math.min(n,fit)
}
type MeasuredGroup={members:NodeSize[];links:Link[];cycle:boolean;natural:number;turnback:number}
/** Apportion the board by the measured text and drawings in each connected
 * component, with a separate return lane for directed loops. Long labels in a
 * split can use a wider column than the node they merge into. */
export function eachGraph(groups:NodeSize[][],edges:Link[],returns:Set<string>,area:Box){
  const split=groups.length>1
  const gap=split?Math.min(30,area.height/groups.length*.107):0
  const measured:MeasuredGroup[]=groups.map(members=>{
    const ids=new Set(members.map(n=>n.item.id))
    const links=edges.filter(e=>ids.has(e.from)&&ids.has(e.to))
    const cycle=links.some(e=>returns.has(e.id))
    const turnback=cycle?Math.min(82,Math.max(35,area.height/groups.length*.227)):0
    const columns=ranks(members,links.filter(l=>!returns.has(l.id)),suggestedColumns(members.length,area))
    const columnHeight=columns.map(c=>c.reduce((sum,n)=>sum+n.size.height,0)+Math.max(0,c.length-1)*30)
    const natural=Math.max(46,...columnHeight)+turnback+(split?12:26)
    return {members,links,cycle,natural,turnback}
  })
  const total=measured.reduce((size,row)=>size+row.natural,0)
  let y=area.top
  const space=area.height-Math.max(0,groups.length-1)*gap
  return measured.map(row=>{
    const h=space*row.natural/total
    const sheet=box(area.left,y,area.right,y+h)
    const reserve=Math.min(h*.325,Math.max(row.turnback?28:0,row.turnback*Math.min(1,space/total)))
    const field=box(sheet.left,sheet.top,sheet.right,sheet.bottom-reserve)
    y+=h+gap
    return {...row,sheet,field}
  })
}
function paperSpace(space:Placement,width:number,height:number){
  const {area,hard}=space
  if(!hard.length)return area
  const choices:Box[]=[]
  let best=area,score=0
  const add=(left:number,top:number,right:number,bottom:number)=>{
    if(right-left<120||bottom-top<72)return
    choices.push(box(left,top,right,bottom))
  }
  add(area.left,area.top,area.right,area.bottom)
  for(const obstacle of hard.slice(0,15)){
    const snapshot=choices.splice(0)
    for(const r of snapshot){
      if(!overlap(obstacle,r,9)){choices.push(r);continue}
      add(r.left,r.top,r.right,obstacle.top-12)
      add(r.left,obstacle.bottom+12,r.right,r.bottom)
      add(r.left,r.top,obstacle.left-12,r.bottom)
      add(obstacle.right+12,r.top,r.right,r.bottom)
    }
    choices.sort((a,b)=>b.width*b.height-a.width*a.height)
    choices.splice(18)
  }
  for(const r of choices){
    const zoom=Math.min(r.width/width,r.height/height,1)
    const weight=zoom+.035*r.width*r.height/(area.width*area.height)
    if(weight>score){best=r;score=weight}
  }
  return score>.43?best:area
}
export function arrangeGraph(
  nodes:NodeSize[],links:Link[],space:Placement,prior:Map<string,Box>,previous:Box|null,board=false
){
  const area=space.area
  const limit=suggestedColumns(nodes.length,area)
  const columns=ranks(nodes,links,limit)
  const cx=columns.length
  // Honour a requested side by turning the whole reading order first.
  // Otherwise the first node can land in its neighbours' column, forcing
  // both links and the return arrow to use the very same corridor.
  let orientation=0
  for(const [index,column] of columns.entries())for(const {item} of column){
    const side=item.zone?.endsWith('w')?-1:item.zone?.endsWith('e')?1:0
    orientation+=side*(index-(cx-1)/2)
  }
  if(orientation<0)columns.reverse()
  const labeled=links.some(l=>!!l.label)
  const lateral=labeled?(board&&cx<=2?145:119):117
  const outer=board?Math.min(16,area.width*.019,area.height*.048):19
  const widths=columns.map(c=>Math.max(...c.map(n=>n.size.width),1))
  const heights=columns.map(c=>c.reduce((sum,n)=>sum+n.size.height,0))
  const sumWidth=widths.reduce((sum,w)=>sum+w,0)
  const rows=Math.max(...columns.map(c=>c.length))
  const hGap=clamp((area.width-outer*2-sumWidth)/Math.max(1,cx-1),labeled?45:32,lateral)
  const vGap=clamp(Math.min(...columns.map((c,k)=>c.length>1?
    (area.height-outer*2-heights[k])/(c.length-1):Infinity)),rows>3?18:23,board&&rows===2?99:62)
  // Give a longer verb more of the available inter-column space without
  // changing the total width, or moving unrelated components of the graph.
  const gaps=Array<number>(Math.max(0,cx-1)).fill(hGap)
  if(labeled&&board&&gaps.length>1&&hGap>48){
    const column=new Map(columns.flatMap((cells,i)=>cells.map(n=>[n.item.id,i] as const)))
    const needs=gaps.map(()=>4)
    for(const edge of links){
      const a=column.get(edge.from),b=column.get(edge.to)
      if(!edge.label||a===undefined||b===undefined||Math.abs(a-b)!==1)continue
      const weight=Array.from(edge.label).reduce((n,c)=>n+(/[A-Za-z0-9 ]/.test(c)?.6:1),0)
      const gap=Math.min(a,b)
      needs[gap]=Math.max(needs[gap],Math.min(97,Math.ceil(weight*20)-28))
    }
    const total=needs.reduce((sum,n)=>sum+n,0)
    const part=Math.min(1,(hGap-48)*gaps.length/total)
    for(let i=0;i<gaps.length;i++)gaps[i]=hGap+(needs[i]-total/gaps.length)*part
  }
  const innerWidth=sumWidth+hGap*(cx-1)
  const innerHeight=Math.max(...columns.map((c,k)=>heights[k]+vGap*(c.length-1)))
  const width=innerWidth+2*outer,height=innerHeight+2*outer
  const available=board?paperSpace(space,width,height):area
  const scale=Math.min(1,available.width/width,available.height/height)
  const size={width:Math.floor(width*scale),height:Math.floor(height*scale)}
  const explicit=nodes.filter(n=>n.item.zone&&n.item.zone!=='auto')
  const suggested=explicit.length===nodes.length&&explicit.every(n=>n.item.zone===explicit[0].item.zone)?explicit[0].item.zone:'auto'
  const unchanged=previous&&nodes.every(n=>prior.has(n.item.id))&&nodes.every(n=>{
    const old=prior.get(n.item.id)!
    return old.left>=area.left&&old.right<=area.right&&old.top>=area.top&&old.bottom<=area.bottom&&
      Math.abs(old.width-n.size.width*scale)<10&&Math.abs(old.height-n.size.height*scale)<10
  })
  const kept=unchanged&&nodes.map(n=>prior.get(n.item.id)!)
  if(unchanged&&kept&&!kept.some((r,i)=>kept.slice(i+1).some(p=>overlap(r,p,8)))&&!space.hard.some(r=>overlap(previous,r,4))){
    const result=new Map(nodes.map(n=>[n.item.id,prior.get(n.item.id)!]))
    return {sheet:previous,result,scale}
  }
  const sheet=placePiece(size,{...space,area:available},suggested,null,previous||undefined,'sheet')
  const result=new Map<string,Box>()
  const taken:Box[]=[]
  const candidates:{n:NodeSize;cx:number;cy:number}[]=[]
  let along=sheet.left+outer*scale
  for(let col=0;col<columns.length;col++){
    const cells=columns[col]
    const x=along+widths[col]*scale/2
    along+=(widths[col]+(gaps[col]||0))*scale
    let down=sheet.cy-(heights[col]+(cells.length-1)*vGap)*scale/2
    for(const node of cells){
      const y=down+node.size.height*scale/2
      candidates.push({n:node,cx:x,cy:y})
      down+=(node.size.height+vGap)*scale
    }
  }
  // With the same footprint keep earlier positions before considering newly
  // added or resized siblings. Never replay a stable node's drawing.
  const priority=({n}:{n:NodeSize})=>n.item.zone&&n.item.zone!=='auto'?2:prior.has(n.item.id)?1:0
  candidates.sort((a,b)=>priority(b)-priority(a))
  for(const {n,cx,cy} of candidates){
    const id=n.item.id
    const w=n.size.width*scale,h=n.size.height*scale
    const from=prior.get(id)
    const old=from&&previous?boundsAt(
      sheet.cx+from.cx-previous.cx-w/2,sheet.cy+from.cy-previous.cy-h/2,w,h,sheet
    ):null
    const allocated=box(cx-w/2,cy-h/2,cx+w/2,cy+h/2)
    const same=!!previous&&Math.abs(previous.width-sheet.width)<6&&Math.abs(previous.height-sheet.height)<6
    let chosen=same&&old&&Math.abs(old.cx-cx)<15&&Math.abs(old.cy-cy)<15?old:allocated
    if(n.item.zone&&n.item.zone!=='auto'&&suggested==='auto'){
      const frame=board?available:sheet
      const zone=zoneCenter(frame,n.item.zone)
      const tx=clamp(zone.x,frame.left+w/2+9,frame.right-w/2-9)
      const ty=clamp(zone.y,frame.top+h/2+9,frame.bottom-h/2-9)
      const custom=box(tx-w/2,ty-h/2,tx+w/2,ty+h/2)
      if(!taken.some(b=>overlap(b,custom,16)))chosen=custom
    }
    if(taken.some(b=>overlap(b,chosen,12))){
      // A moved node vacates its old slot. Reuse the nearest free slot
      // before resorting to a dense packing search that pinches the arrows.
      const frame=board?available:sheet
      const candidatesByDistance=candidates.map(p=>boundsAt(p.cx-w/2,p.cy-h/2,w,h,frame))
        .filter(r=>!taken.some(b=>overlap(b,r,26)))
        .sort((r,s)=>dist(r,cx,cy)-dist(s,cx,cy))
      chosen=candidatesByDistance[0]||placePiece({width:w,height:h},{area:frame,hard:taken.map(b=>pad(b,5)),soft:[]},'auto',null,chosen,'node')
    }
    result.set(id,chosen);taken.push(chosen)
  }
  return {sheet,result,scale}
}

export function labelNear(source:Box,destination:Box,points:{x:number;y:number}[],size:Size,occupied:Box[],area:Box,ink:Box[]=[]){
  // The middle of the actual line can be far from the midpoint between
  // cards, especially for a returning arrow or differently sized cards.
  const x0=points.reduce((n,p)=>n+p.x,0)/points.length
  const y0=points.reduce((n,p)=>n+p.y,0)/points.length
  const horizontal=Math.abs(source.cx-destination.cx)>Math.abs(source.cy-destination.cy)
  let best:Box|undefined,score=Infinity
  const consider=(x:number,y:number,penalty:number)=>{
    const r=boundsAt(x-size.width/2,y-size.height/2,size.width,size.height,area)
    const cost=Math.hypot((r.cx-x0)*(horizontal?2.1:1),(r.cy-y0)*(horizontal?1:2.1))+penalty
    if(cost>=score||occupied.some(b=>overlap(r,b,4))||ink.some(b=>overlap(r,b,1)))return
    best=r;score=cost
  }
  for(const point of [{x:x0,y:y0},...points]){
    for(const side of [-1,1]){
      const penalty=side>0?4:0
      const dx=horizontal?0:side*(size.width/2+8)
      const dy=horizontal?side*(size.height/2+7):0
      consider(point.x+dx,point.y+dy,penalty)
      for(const r of [source,destination]){
        // If the word is longer than the gap, keep it centred on the
        // connector but just beyond the two cards, never over a random box.
        if(horizontal)consider(point.x,side<0?r.top-7-size.height/2:r.bottom+7+size.height/2,penalty+4)
        else consider(side<0?r.left-8-size.width/2:r.right+8+size.width/2,point.y,penalty+4)
      }
    }
  }
  if(best)return best
  const local=boundsAt(x0-size.width/2,y0-size.height/2,size.width,size.height,area)
  return placePiece(size,{area,hard:occupied,soft:ink},'auto',undefined,local,'node')
}
