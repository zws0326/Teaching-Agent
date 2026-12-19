import {box,rectBox,type Box} from './geometry'

/** Locate a literal, unique substring across inline wrappers. Omit the teacher's
 * decoration and every private control. Do not use a fuzzy match on a replay. */
export function exactRange(el:Element|null|undefined,literal:string|undefined){
  if(!el||!literal||typeof literal!=='string'||literal.length>160)return null
  const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
  const nodes:{node:Text;start:number;end:number}[]=[]
  let all=''
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    if(!node.textContent||node.parentElement?.closest('input,textarea,form,[data-private],[data-board-slot],.writing-tip,.graph-outline,.ink-picture'))continue
    const start=all.length
    all+=node.textContent
    nodes.push({node:node as Text,start,end:all.length})
  }
  const start=all.indexOf(literal)
  if(start<0||all.lastIndexOf(literal)!==start)return null
  const end=start+literal.length
  const a=nodes.find(n=>n.end>start),b=nodes.find(n=>n.end>=end)
  if(!a||!b)return null
  const range=new Range()
  range.setStart(a.node,start-a.start);range.setEnd(b.node,end-b.start)
  return range
}
export function rangeLines(range:Range){
  const lines:Box[]=[]
  for(const r of range.getClientRects()){
    if(r.width<.7||r.height<2)continue
    const p=rectBox(r)
    const last=lines.at(-1)
    if(last&&Math.abs(last.cy-p.cy)<Math.max(last.height,p.height)*.51){
      lines[lines.length-1]=box(Math.min(p.left,last.left),Math.min(p.top,last.top),Math.max(p.right,last.right),Math.max(p.bottom,last.bottom))
    }else lines.push(p)
  }
  return lines
}
export function ellipse(r:Box){
  const short=r.width<r.height*.95
  const rx=short?Math.max(r.width*.68,r.height*.36)+3:r.width*.5+Math.min(21,Math.max(8,r.height*.4))
  const ry=short?rx*1.08:r.height*.49+9
  const {cx:x,cy:y}=r
  const pt=(a:number,b:number)=>(x+a*rx).toFixed(1)+' '+(y+b*ry).toFixed(1)
  return 'M'+pt(-.35,-.93)+' C'+pt(-.82,-.81)+' '+pt(-1.04,-.41)+' '+pt(-1,.09)+
    ' C'+pt(-.96,.75)+' '+pt(-.43,1.05)+' '+pt(.04,.99)+
    ' C'+pt(.53,.94)+' '+pt(1.04,.58)+' '+pt(1,-.11)+
    ' C'+pt(.93,-1.06)+' '+pt(.09,-1.18)+' '+pt(-.54,-.84)
}
export function swoosh(r:Box){
  return 'M'+(r.left-2)+' '+(r.bottom+5)+' Q'+(r.cx-4)+' '+(r.bottom-2.5)+' '+(r.right+2)+' '+(r.bottom+1)
}
