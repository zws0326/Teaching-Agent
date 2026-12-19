/**
 * Web port of FreefallCore/DrawGeometry.swift (edgePoint, arrowControl,
 * headAngle, headCorners, placeCard) and FreefallClient/UI/DrawLayer.swift
 * (connector, head), with measured DOM boxes instead of AppKit coordinates.
 * Copyright (c) 2026 Freefall contributors. MIT license. The full notice and
 * permission are included in public/licenses/Freefall-MIT.txt and in dist.
 */
import {box,type Box} from './geometry'
export type Point={x:number;y:number}
export type PortBox=Box&{port?:(target:Point,padding:number)=>Point}
export const center=(b:Box)=>({x:b.cx,y:b.cy})
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
export const pad=(r:Box,n:number)=>box(r.left-n,r.top-n,r.right+n,r.bottom+n)
export const overlap=(a:Box,b:Box,p=0)=>Math.max(0,Math.min(a.right,b.right+p)-Math.max(a.left,b.left-p))*
  Math.max(0,Math.min(a.bottom,b.bottom+p)-Math.max(a.top,b.top-p))
export const boundsAt=(x:number,y:number,width:number,height:number,area:Box)=>{
  const left=clamp(Math.round(x),area.left,area.right-width)
  const top=clamp(Math.round(y),area.top,area.bottom-height)
  return box(left,top,left+width,top+height)
}

export function edgePoint(rect:Box,p:Point,c=center(rect)){
  const dx=p.x-c.x,dy=p.y-c.y
  if(!dx&&!dy)return c
  const tx=dx===0?Infinity:rect.width/2/Math.abs(dx)
  const ty=dy===0?Infinity:rect.height/2/Math.abs(dy)
  const t=Math.min(tx,ty,1)
  return {x:c.x+dx*t,y:c.y+dy*t}
}
export function arrowControl(a:Point,b:Point,straight=false){
  if(straight)return null
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)
  if(d<=1)return null
  let nx=-dy/d,ny=dx/d
  if(ny>0||ny===0&&nx>0){nx=-nx;ny=-ny}
  const bend=Math.min(d*.2,80)
  return {x:(a.x+b.x)/2+nx*bend,y:(a.y+b.y)/2+ny*bend}
}
function headAngle(a:Point,b:Point,control:Point|null){
  const from=control||a
  return Math.atan2(b.y-from.y,b.x-from.x)
}
function headCorners(tip:Point,angle:number,size=14){
  const spread=Math.PI/7
  return [-spread,spread].map(delta=>({
    x:tip.x-Math.cos(angle+delta)*size,
    y:tip.y-Math.sin(angle+delta)*size
  }))
}
export function placeCard(width:number,height:number,anchor:Box|null,bounds:Box,margin=16,topInset=40){
  const area=box(bounds.left+margin,bounds.top+topInset,bounds.right-margin,bounds.bottom-margin)
  let x=area.right-width,y=area.top
  if(anchor){
    const right=[anchor.right+14,anchor.top],left=[anchor.left-14-width,anchor.top],below=[anchor.left,anchor.bottom+14]
    ;[x,y]=[right,left,below].find(([x,y])=>x>=area.left&&x+width<=area.right&&y>=area.top&&y<=area.bottom)||right
  }
  return boundsAt(x,y,width,height,area)
}

const xy=(p:Point)=>p.x.toFixed(1)+' '+p.y.toFixed(1)
function cap(a:Point,b:Point,control:Point|null,width:number){
  const angle=headAngle(a,b,control)
  const [l,r]=headCorners(b,angle,Math.min(11+width*1.6,Math.max(5,Math.hypot(b.x-a.x,b.y-a.y)*.64)))
  // A deliberately open nib leaves the end of the target visible.
  return 'M'+xy(l)+' Q'+xy({x:(b.x+l.x)/2+.5,y:(b.y+l.y)/2})+' '+xy(b)+' L'+xy(r)
}
/** A returning edge uses two independent ports and a rounded outer lane.
 * It cannot end on top of the outbound line, including in a two-node loop. */
export function returnConnector(a:PortBox,b:PortBox,area:Box,others:Box[],slot=0,alternate=false){
  const safe=others.filter(r=>overlap(r,area)>0)
  const horizontal=Math.abs(a.cx-b.cx)>Math.abs(a.cy-b.cy)
  const options=horizontal?['bottom','top','left','right']:['left','right','bottom','top']
  if(alternate)options.unshift(...options.splice(1,1))
  for(const side of options){
    const h=side==='bottom'||side==='top',sign=side==='bottom'||side==='right'?1:-1
    const port=(r:Box)=>({x:h?r.cx:r.cy,y:sign*(h?(sign>0?r.bottom:r.top):(sign>0?r.right:r.left))})
    const {x:x0,y:y0}=port(a),{x:x1,y:y1}=port(b)
    const span=Math.abs(x0-x1)
    if(span<26)continue
    const dir=Math.sign(x1-x0)
    const bound=sign*(h?(sign>0?area.bottom:area.top):(sign>0?area.right:area.left))
    const floor=Math.max(y0,y1)
    if(bound-floor<28)continue
    const to=(x:number,y:number):Point=>h?{x,y:y*sign}:{x:y*sign,y:x}
    for(const depth of [Math.min(94,Math.max(49,span*.185))+slot*17,38,24]){
      const lane=Math.min(floor+depth,bound-9)
      const radius=Math.min(31,span*.21,(lane-floor)*.54)
      const firstBend=to(x0,lane),lastBend=to(x1,lane)
      const first=a.port?.(firstBend,6)??to(x0,y0+5)
      const end=b.port?.(lastBend,6)??to(x1,y1+5)
      const pathPoints=[first,firstBend,lastBend,end]
      const corridor=pathPoints.slice(1).map((p,k)=>{
        const q=pathPoints[k]
        return box(Math.min(p.x,q.x)-5,Math.min(p.y,q.y)-5,Math.max(p.x,q.x)+5,Math.max(p.y,q.y)+5)
      })
      if(corridor.some(segment=>safe.some(r=>overlap(r,segment)>0)))continue
      const body='M'+xy(first)+' L'+xy(to(x0,lane-radius))+' Q'+xy(firstBend)+' '+xy(to(x0+dir*radius,lane))+
        ' L'+xy(to(x1-dir*radius,lane))+' Q'+xy(lastBend)+' '+xy(to(x1,lane-radius))+' L'+xy(end)
      const points=[.5,.35,.65,.22,.78].map(t=>to(x0+(x1-x0)*t,lane))
      return {body,head:cap(lastBend,end,null,2.9),mid:points[0],points,distance:span+lane*2-y0-y1,
        corridor:()=>corridor}
    }
  }
  return connector(a,b,false,2.9,others,true,area,alternate)
}
export function connector(card:PortBox,target:PortBox,straight=false,thickness=2.7,obstacles:Box[]=[],curved=false,bounds?:Box,alternate=false){
  const gap=Math.hypot(Math.max(0,Math.abs(card.cx-target.cx)-(card.width+target.width)/2),
    Math.max(0,Math.abs(card.cy-target.cy)-(card.height+target.height)/2))
  const inset=Math.min(7,Math.max(1,(gap-9)*.28))
  const port=(r:PortBox,p:Point,d:number)=>{
    // Extend the ray to the far side of the sheet before intersecting the
    // outline. A tight turn may put its control point inside a card.
    const far={x:r.cx+8*(p.x-r.cx),y:r.cy+8*(p.y-r.cy)}
    return r.port?.(far,d)??edgePoint(pad(r,d),far)
  }
  const start=port(card,center(target),inset),end=port(target,center(card),inset+1)
  const distance=Math.hypot(end.x-start.x,end.y-start.y)
  if(distance<=3)return null
  const control=arrowControl(start,end,straight||distance<14)
  const middle={x:(start.x+end.x)/2,y:(start.y+end.y)/2}
  const normal={x:-(end.y-start.y)/distance,y:(end.x-start.x)/distance}
  if(normal.y>0||normal.y===0&&normal.x>0){normal.x=-normal.x;normal.y=-normal.y}
  const bendBy=(amount:number)=>({x:middle.x+normal.x*amount,y:middle.y+normal.y*amount})
  const lift=Math.max(23,Math.min(102,distance*.6))
  // Directed opposing curves use opposite sides, so an incoming nib
  // cannot share the exit port of the next edge on a moved node.
  const wanted=curved?(end.x<start.x?-lift:lift):control?Math.hypot(control.x-middle.x,control.y-middle.y):0
  const evaluate=(amount:number)=>{
    const bend=bendBy(amount)
    const a=amount?port(card,bend,inset):start
    const b=amount?port(target,bend,inset+1):end
    const sample=(t:number)=>{
      const c=1-t
      return {x:a.x*c*c+2*c*t*bend.x+t*t*b.x,y:a.y*c*c+2*c*t*bend.y+t*t*b.y}
    }
    let penalty=0
    for(let t=.03;t<=.99;t+=.042){
      const p=sample(t)
      if(bounds&&(p.x<bounds.left-1||p.x>bounds.right+1||p.y<bounds.top-1||p.y>bounds.bottom+1))penalty+=4
      if(obstacles.some(r=>p.x>r.left-5&&p.x<r.right+5&&p.y>r.top-5&&p.y<r.bottom+5))penalty++
    }
    return {a,b,bend,sample,penalty}
  }
  let path=evaluate(alternate?-(wanted||lift):wanted)
  if(path.penalty){
    const options=curved?[-wanted,wanted*.62,-wanted*.62]:[0,-wanted]
    for(const amount of [...options,55,-55,104,-104,165,-165,235,-235,310,-310]){
      if(amount===wanted)continue
      const route=evaluate(amount)
      if(route.penalty<path.penalty)path=route
      if(!path.penalty)break
    }
  }
  const {a,b,bend,sample}=path
  return {body:'M'+xy(a)+' Q'+xy(bend)+' '+xy(b),head:cap(a,b,bend,thickness),
    mid:sample(.5),points:[.23,.35,.5,.65,.77].map(sample),distance,
    corridor:()=>{ // Called only for diagrams with a return lane.
      const n=Math.min(82,Math.max(4,Math.ceil(distance/10)))
      return Array.from({length:n+1},(_,k)=>{
        const p=sample(k/n),d=k>=n-1?8:4.6
        return box(p.x-d,p.y-d,p.x+d,p.y+d)
      })
    }}
}
