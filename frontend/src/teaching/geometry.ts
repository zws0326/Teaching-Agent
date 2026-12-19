import type { Anchor } from './annotations'
import { bestTarget } from '../reader'
import { exactRange } from './ranges'

export type Box={left:number;top:number;right:number;bottom:number;width:number;height:number;cx:number;cy:number}
export function box(left:number,top:number,right:number,bottom:number):Box{
  return {left,top,right,bottom,width:right-left,height:bottom-top,cx:(left+right)/2,cy:(top+bottom)/2}
}
const rect=(b:DOMRect)=>box(b.left,b.top,b.right,b.bottom)
const f=(n:number)=>Number(n.toFixed(1))
const xy=(x:number,y:number)=>f(x)+','+f(y)
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(n,max))

/** Merge individual glyph-run rectangles belonging to one line, not the whitespace
 * on either side of a wrapped selection. The same Range survives changes to font size. */
export function boxes(anchor:Anchor):Box[]{
  let el=anchor.element
  if(!el.isConnected){
    if(anchor.fixed)return []
    el=bestTarget(anchor.id)
    if(!el)return []
    anchor.element=el
  }
  let range=anchor.range
  if(anchor.literal&&(!range||range.collapsed||!range.startContainer.isConnected||range.toString()!==anchor.literal)){
    // A reflow may replace the Text node. Keep the selected literal or
    // withdraw the mark. Never widen it to an unrelated paragraph.
    range=exactRange(el,anchor.literal)
    if(!range)return []
    anchor.range=range
  }else if(range?.collapsed||!range?.startContainer.isConnected)range=null
  if(!range&&el.matches('[data-paragraph],h2,h3,.prose [data-target],.generic-diagram p,.slip-cell,.review-question')){
    range=document.createRange()
    range.selectNodeContents(el.matches('[data-paragraph]')?el.querySelector('.prose')||el:el)
  }
  if(!range) {
    const target=el.querySelector('[data-mark-box]')||el
    const r=target.getBoundingClientRect()
    return r.width>1&&r.height>1?[rect(r)]:[]
  }
  const pieces=Array.from(range.getClientRects()).filter(r=>r.width>.3&&r.height>3).map(rect)
    .sort((a,b)=>Math.abs(a.cy-b.cy)<6?a.left-b.left:a.top-b.top)
  const lines:Box[]=[]
  for(const part of pieces){
    const last=lines.at(-1)
    if(last&&Math.abs(last.cy-part.cy)<Math.max(last.height,part.height)*.42&&part.left<=last.right+12){
      lines[lines.length-1]=box(Math.min(last.left,part.left),Math.min(last.top,part.top),Math.max(last.right,part.right),Math.max(last.bottom,part.bottom))
    } else lines.push(part)
  }
  return lines
}
export function freeCircle(r:Box,text=false){
  const horizontal=text?1.75:Math.max(5,Math.min(r.width*.079,11))
  const L=r.left-horizontal,R=r.right+horizontal,T=r.top-(text?1.5:3.5),B=r.bottom+(text?1.5:3.2)
  const h=B-T,w=R-L,rx=Math.min(w*.41,Math.max(14,h*.8)),x=r.cx,y=r.cy
  // A loose crossed stroke near the upper left gives this the shape of a pen loop.
  return 'M'+xy(L+rx*1.24,T+.7)+' C'+xy(L+rx*.48,T-1.1)+' '+xy(L-1,T+h*.16)+' '+xy(L,y+1)+
    ' C'+xy(L+.9,B+1.5)+' '+xy(L+rx*.88,B+.9)+' '+xy(x,B)+
    ' C'+xy(R-rx*.54,B-.8)+' '+xy(R+.5,B+1)+' '+xy(R,y-1)+
    ' C'+xy(R-1,T-3)+' '+xy(R-rx*.65,T-1)+' '+xy(x,T)+
    ' Q'+xy(L+rx*.93,T-.5)+' '+xy(L+rx*.62,T+2.3)
}
export function underline(r:Box){
  const y=r.bottom+1.4
  return 'M'+xy(r.left-1,y+.7)+' Q'+xy(r.cx,y-1.4)+' '+xy(r.right+1,y+.4)
}
export function arrowPath(a:Box,b:Box,container:Box){
  const dx=b.cx-a.cx,dy=b.cy-a.cy,dir=dx>=0?1:-1
  const horizontal=Math.abs(dy)<Math.max(a.height,b.height)*.67
  const gap=Math.abs(dx)-(a.width+b.width)/2
  if(horizontal&&gap>=20){
    const start=dir>0?a.right+11:a.left-11,end=dir>0?b.left-6:b.right+6
    const bend=clamp(gap*.25,14,45)
    // The gap between the rows is used for the arc, keeping tool labels readable.
    const y=Math.min(a.cy,b.cy)-bend
    return 'M'+xy(start,a.cy-1)+' C'+xy(start+dir*gap*.24,y)+' '+xy(end-dir*gap*.24,y)+' '+xy(end,b.cy-1)
  }
  if(horizontal){
    const y=Math.min(a.top,b.top)-12
    return 'M'+xy(a.cx,a.top-5)+' C'+xy(a.cx,y-7)+' '+xy(b.cx,y-7)+' '+xy(b.cx,b.top-4)
  }
  const sign=dy>0?1:-1
  const fromY=sign>0?a.bottom+5:a.top-5, toY=sign>0?b.top-5:b.bottom+5
  if(Math.abs(dx)<45 && Math.abs(dy)<a.height+b.height+55){
    const x=Math.max(a.right,b.right)+22
    return 'M'+xy(a.right+8,a.cy)+' C'+xy(x+10,a.cy)+' '+xy(x+10,b.cy)+' '+xy(b.right+5,b.cy)
  }
  if(Math.abs(dy)<145 && gap>70) {
    const fromX=dir>0?a.right+9:a.left-9,toX=dir>0?b.left-6:b.right+6
    const mid=(fromX+toX)/2
    return 'M'+xy(fromX,a.cy)+' C'+xy(mid,a.cy)+' '+xy(mid,b.cy)+' '+xy(toX,b.cy)
  }
  const right=container.right-Math.max(a.right,b.right)<Math.min(a.left,b.left)-container.left+70
  const edge=right?Math.min(innerWidth-12,container.right+18):Math.max(10,container.left-18)
  const reach=right?1:-1
  const start=right?a.right-3:a.left+3,end=right?b.right-3:b.left+3
  return 'M'+xy(start,fromY)+' Q'+xy(start+reach*9,fromY+sign*1.4)+' '+xy(edge-reach*11,fromY)+
    ' Q'+xy(edge,fromY)+' '+xy(edge,fromY+sign*12)+' L'+xy(edge,toY-sign*12)+
    ' Q'+xy(edge,toY)+' '+xy(edge-reach*12,toY)+' Q'+xy(end+reach*10,toY-sign*2)+' '+xy(end,toY)
}
export function region(el:HTMLElement){
  return rect((el.closest('figure,[data-lesson],article')||el).getBoundingClientRect())
}
export function placeNote(r:Box,parent:Box,width:number,height:number,blockers:Box[],top:number,bottom:number){
  const valid=(p:Box)=> p.left>10&&p.right<innerWidth-10&&p.top>=top&&p.bottom<=bottom&&
    !blockers.some(b=>b.left-6<p.right&&b.right+6>p.left&&b.top-7<p.bottom&&b.bottom+7>p.top)
  const y=clamp(r.cy-height/2,top+3,bottom-height-3)
  for(const offset of [0,-height-12,height+12,-height*2-24,height*2+24]){
    for(const x of [parent.right+24,parent.left-24-width]){
      const note=box(x,y+offset,x+width,y+offset+height)
      if(valid(note))return note
    }
  }
  return null
}
export const rectBox=rect
