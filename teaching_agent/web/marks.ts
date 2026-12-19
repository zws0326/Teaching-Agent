import {currentPage,deck,pageAnchor} from '../../frontend/src/pages/catalogue'
import {reader} from '../../frontend/src/reader'
import {stage} from '../../frontend/src/teaching/state'
import {box,rectBox,type Box} from '../../frontend/src/teaching/geometry'
import {ellipse,rangeLines,swoosh} from '../../frontend/src/teaching/ranges'
import {connector,pad,overlap} from '../../frontend/src/teaching/freefall'
import {hue,partsOf,type Figure,type Color} from './figures'

export type MarkSpec={
  kind:'circle'|'underline'|'highlight'|'point'|'connect'|'clear'
  id?:string;anchor?:string;quote?:string;occurrence?:number;source?:string;part?:string;color?:Color
}
export type Receipt={status:string;affected?:string[];detail?:string}
type Mark=MarkSpec&{id:string}
type Resolved={lines:Box[];origin?:Box;source?:string}
const svgNS='http://www.w3.org/2000/svg'
const layer=document.createElementNS(svgNS,'svg')
const sheets=new Map<string,Mark[]>()
const groups=new Map<string,SVGGElement>()
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const article=()=>document.querySelector<HTMLElement>('main>article')
const sheet=()=>sheets.get(currentPage()?.id||'')||[]
// A number can occur in several rows. Expose the actual rendered table
// including its headers, without guessing which occurrence a student means.
function tables(){
  return Array.from(article()?.querySelectorAll('table')||[],(table,t)=>
    Array.from(table.rows,(row,r)=>Array.from(row.cells,(cell,c)=>({
      anchor:'table.'+(t+1)+'.'+(r+1)+'.'+(c+1),cell
    }))))
}
export function tableSnapshot(){
  const grid=tables()
  if(!grid.length)return undefined
  return grid.map(rows=>rows.map(row=>row.map(({anchor,cell})=>({
    anchor, value:cell.innerText.trim()
  }))))
}
const errors={
  ambiguous_quote:'原文出现多次。请给更精确的短语、anchor 或 occurrence。',
  quote_not_found:'没有找到这段连续原文，请核对本页正文与可见锚点。',
  unknown_anchor:'目标在本页没有可见元素，请核对当前锚点。',
  source_not_found:'没有找到右侧对象。请核对板书 id 和图中部件 id。',
  ambiguous_source:'有多个同名图中部件，请同时给出右板对象 id。',
  outside_view:'目标在视野以外，未显示连线。可先定位相应板书。',
  page_covered:'当前课堂有弹窗或页面未就绪。',
}
type Problem=keyof typeof errors

// A quote is a literal tool argument. Keep offsets across digits, emphasis and
// nested spans, excluding inputs, answer keys and auxiliary controls.
function literal(root:Element,value:string,occurrence?:number):Range|Problem{
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  const chunks:{start:number;end:number;node:Node}[]=[]
  let contents=''
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    const parent=node.parentElement
    if(!node.textContent||!parent||parent.closest('form,textarea,input,[hidden],[inert],[data-private],.playbar,[data-board-slot]')||
       !parent.getClientRects().length||getComputedStyle(parent).visibility==='hidden')continue
    const start=contents.length
    contents+=node.textContent
    chunks.push({start,end:contents.length,node})
  }
  let at=contents.indexOf(value)
  if(at<0)return 'quote_not_found'
  if(!occurrence && contents.lastIndexOf(value)!==at)return 'ambiguous_quote'
  for(let i=1;i<(occurrence||1);i++){
    at=contents.indexOf(value,at+value.length)
    if(at<0)return 'quote_not_found'
  }
  const a=chunks.find(c=>c.end>at),b=chunks.find(c=>c.end>=at+value.length)
  if(!a||!b)return 'quote_not_found'
  const range=document.createRange()
  range.setStart(a.node,at-a.start)
  range.setEnd(b.node,at+value.length-b.start)
  return range
}

function target(m:MarkSpec):Box[]|Problem{
  const el=m.anchor?pageAnchor(m.anchor)??tables().flat(2).find(p=>p.anchor===m.anchor)?.cell:
    article()?.querySelector('[data-page]')
  if(!el)return 'unknown_anchor'
  if(m.quote){
    const match=literal(el,m.quote,m.occurrence)
    if(typeof match==='string')return match
    const lines=rangeLines(match)
    return lines.length?lines:'quote_not_found'
  }
  if(!m.anchor)return 'unknown_anchor'
  if(el.matches('p,th,td,.page-key,.page-term,.deck-title span,.deck-title em')){
    const range=document.createRange()
    range.selectNodeContents(el)
    const lines=rangeLines(range)
    if(lines.length)return lines
  }
  return [rectBox(el.getBoundingClientRect())]
}
function origin(m:MarkSpec):{origin:Box;source:string}|Problem{
  const notes=Array.from(document.querySelectorAll<HTMLElement>('[data-notes] [data-note-id]'))
  const owners=notes.filter(note=>!m.source||note.dataset.noteId===m.source)
  const matches=owners.flatMap<{note:HTMLElement;item:Element}>(note=>{
    if(m.part)return Array.from(note.querySelectorAll<SVGGraphicsElement>('[data-part]'))
      .filter(item=>item.dataset.part===m.part).map(item=>({note,item}))
    const item=note.querySelector('.ta-ink-body,.ta-figure,.ta-prose')||note
    return [{note,item}]
  })
  if(!matches.length)return 'source_not_found'
  if(matches.length!==1)return 'ambiguous_source'
  const {note,item}=matches[0]
  const viewport=note.closest('[data-notes]')!.getBoundingClientRect()
  const r=item.getBoundingClientRect()
  if(getComputedStyle(note).visibility==='hidden'||!r.width||r.bottom<=viewport.top||r.top>=viewport.bottom)return 'outside_view'
  return {source:note.dataset.noteId!,origin:box(r.left,Math.max(r.top,viewport.top),r.right,Math.min(viewport.bottom,r.bottom))}
}
export const covered=()=>!!(reader.current.toc || reader.current.settings || document.querySelector('dialog[open]'))
function locate(m:MarkSpec,reveal=false):Resolved|Problem{
  const root=article()
  if(!root || !stage.current.opened || !deck.current.ready || covered())return 'page_covered'
  const lines=target(m)
  if(typeof lines==='string')return lines
  const frame=root.getBoundingClientRect()
  const head=lines[0],tail=lines.at(-1)!
  if(!head.width || !head.height)return 'outside_view'
  if(reveal && (head.top<frame.top || tail.bottom>frame.bottom)){
    const before=root.scrollTop
    root.scrollTop+=head.cy-(frame.top+frame.height*.38)
    if(root.scrollTop!==before)return locate(m)
  }
  if(head.top<frame.top-1 || tail.bottom>frame.bottom+1 || head.left<frame.left-1 || head.right>frame.right+1)return 'outside_view'
  if(m.kind!=='connect')return {lines}
  const start=origin(m)
  return typeof start==='string'?start:{lines,...start}
}

// For inline type keep the two ends in the tiny gap between adjacent glyphs.
// The extra hand-drawn flourish goes above and below, never through a neighbour.
function wordLoop(b:Box){
  if(b.height>b.width*1.65 || b.height>82)return ellipse(b)
  const x=b.left-2,y=b.top-5,w=b.width+4,h=b.height+10
  const p=(u:number,v:number)=>[x+w*u,y+h*v].map(n=>n.toFixed(1)).join(' ')
  return 'M'+p(.33,.01)+' C'+p(.08,.02)+' '+p(.002,.12)+' '+p(0,.49)+
    ' C'+p(-.015,.91)+' '+p(.16,1.02)+' '+p(.48,.995)+
    ' C'+p(.83,1.02)+' '+p(1.01,.92)+' '+p(1,.48)+
    ' C'+p(1,.03)+' '+p(.79,-.09)+' '+p(.23,.035)
}
function shapes(mark:Mark,r:Resolved) {
  const {lines}=r
  if(mark.kind==='circle')return lines.map(wordLoop)
  if(mark.kind==='underline')return lines.map(swoosh)
  if(mark.kind==='highlight')return lines.map(b=>'M'+(b.left-2)+' '+(b.cy+2)+' Q'+b.cx+' '+(b.cy-1)+' '+(b.right+2)+' '+b.cy)
  const goal=lines.reduce((a,b)=>b.right>a.right?b:a)
  const viewport=article()!.getBoundingClientRect()
  const side=goal.right+90<viewport.right?1:-1
  const x=(side>0?goal.right:goal.left)+side*Math.min(90,viewport.width*.14)
  const y=goal.cy+(goal.top-viewport.top>65?-44:44)
  const start=r.origin || box(x-2,y-2,x+2,y+2)
  const end=pad(goal,Math.min(9,goal.height*.2))
  const avoid=Array.from(document.querySelectorAll(
    '.deck-copy,.deck-title,.ta-vertex,.ta-ink-body,.ta-legend,.ta-fig-title'))
    .flatMap(el=>{
      if(!el.matches('.deck-copy'))return [rectBox(el.getBoundingClientRect())]
      const range=document.createRange()
      range.selectNodeContents(el)
      return rangeLines(range)
    }).filter(b=>!overlap(b,start))
  const bounds=box(5,viewport.top+5,innerWidth-5,innerHeight-5)
  const inline=goal.height<82&&avoid.some(b=>overlap(b,goal)>0)
  const clearance=avoid.filter(b=>!overlap(b,goal))
  const space=inline?avoid:clearance
  // Land below or above the marked span. Include the whole text line in
  // obstacle scoring so the incoming shaft can't run across the next word.
  const targets=inline?[1,-1].map(sign=>({...end,port:()=>({
    x:goal.cx+Math.sign(start.cx-goal.cx)*goal.width*.22,
    y:sign>0?goal.bottom+10:goal.top-10,
  })})):[end]
  const routes=targets.map(target=>connector(start,target,false,2.9,space,!!r.origin,bounds))
    .filter(line=>line!==null)
  const scored=routes.map(line=>({line,cost:line.corridor().reduce(
    (n,p)=>n+space.reduce((s,b)=>s+overlap(b,p),0),0)}))
  const route=scored.sort((a,b)=>a.cost-b.cost)[0]?.line
  return route?[route.body,route.head]:[]
}

let animatingUntil=0
function paint(mark:Mark,measure:Resolved,animate:boolean){
  const paths=shapes(mark,measure)
  if(!paths.length)return false
  let group=groups.get(mark.id)
  if(!group){
    group=document.createElementNS(svgNS,'g')
    group.dataset.marker=mark.id
    group.dataset.kind=mark.kind
    group.dataset.page=currentPage()!.id
    layer.append(group)
    groups.set(mark.id,group)
  }
  group.setAttribute('stroke',mark.color?hue(mark.color):mark.kind==='highlight'?'#ffac23':'#f05027')
  const wash=mark.kind==='highlight'
  group.setAttribute('stroke-width',String(wash?measure.lines[0].height*.78:mark.kind==='underline'?3.6:2.9))
  group.setAttribute('opacity',wash?'.32':'1')
  while(group.children.length>paths.length)group.lastElementChild!.remove()
  paths.forEach((d,index)=>{
    let path=group.children[index] as SVGPathElement|undefined
    if(!path){
      path=document.createElementNS(svgNS,'path')
      path.setAttribute('pathLength','1')
      group!.append(path)
    }
    if(path.getAttribute('d')!==d)path.setAttribute('d',d)
    if(animate&&!reduced.matches){
      const nib=index===1&&(mark.kind==='connect'||mark.kind==='point')
      const delay=nib?395:index*115,duration=nib?115:460
      path.animate([{strokeDasharray:'0 1'},{strokeDasharray:'1 1'}],{duration,delay,fill:'backwards',easing:'ease-out'})
      animatingUntil=performance.now()+duration+delay+780
    }
  })
  return true
}

function discard(id:string){
  groups.get(id)?.remove()
  groups.delete(id)
}
export const remainingInk=()=>Math.max(0,animatingUntil-performance.now())
export function markSnapshot(){
  return sheet().map(mark=>({...mark,color:mark.color||(mark.kind==='highlight'?'amber':'orange'),visible:groups.has(mark.id)}))
}
export function applyMark(spec:MarkSpec):Receipt{
  const page=currentPage()!.id
  const marks=sheet()
  if(spec.kind==='clear'){
    const erased=marks.filter(m=>!spec.id||m.id===spec.id)
    if(spec.id&&!erased.length)return {status:'unknown_mark'}
    for(const mark of erased)discard(mark.id)
    sheets.set(page,marks.filter(m=>!erased.includes(m)))
    return {status:erased.length?'applied':'unchanged',affected:erased.map(m=>m.id)}
  }
  const measured=locate(spec,true)
  if(typeof measured==='string')return {status:measured,detail:errors[measured]}
  const {kind,anchor,quote,occurrence,part,color}=spec
  const source=measured.source
  const found=marks.find(m=>m.kind===kind&&m.anchor===anchor&&m.quote===quote&&m.occurrence===occurrence&&m.source===source&&m.part===part)
  const id=found?.id||'m'+crypto.randomUUID().slice(0,8)
  const mark={id,kind,anchor,quote,occurrence,source,part,color}
  if(!paint(mark,measured,true))return {status:'no_clear_path'}
  if(found)marks[marks.indexOf(found)]=mark
  else marks.push(mark)
  sheets.set(page,marks)
  return {status:'applied',affected:[id]}
}

let pending=0
function reflow(){
  pending=0
  const live=new Set<string>()
  for(const m of sheet()){
    const r=locate(m)
    if(typeof r!=='string' && paint(m,r,false))live.add(m.id)
  }
  for(const id of groups.keys())if(!live.has(id))discard(id)
}
export function refreshInk(){
  if(!pending&&(groups.size||sheet().length))pending=requestAnimationFrame(reflow)
}
export function removeSources(pins:{id:string;figure?:Figure}[]){
  const present=new Map(pins.map(item=>[item.id,item]))
  for(const [page,marks] of sheets){
    sheets.set(page,marks.filter(m=>{
      if(!m.source)return true
      const owner=present.get(m.source)
      return !!owner&&(!m.part||!!owner.figure&&partsOf(owner.figure).some(p=>p.id===m.part))
    }))
  }
  refreshInk()
}
export function mountInk(){
  layer.classList.add('ta-lesson-ink')
  layer.setAttribute('aria-hidden','true')
  document.body.append(layer)
  let rev=deck.current.revision
  deck.subscribe(()=>{
    if(rev!==deck.current.revision || !deck.current.ready){
      rev=deck.current.revision
      for(const id of groups.keys())discard(id)
      animatingUntil=0
    }
    refreshInk()
  })
  const resize=new ResizeObserver(refreshInk)
  for(const el of document.querySelectorAll('main>article,.spread,.teacher-leaf'))resize.observe(el)
  document.addEventListener('scroll',refreshInk,true)
  addEventListener('resize',refreshInk)
  for(const event of ['animationend','transitionend','selectionchange'])document.addEventListener(event,refreshInk,true)
  document.fonts.addEventListener('loadingdone',refreshInk)
  reader.subscribe(refreshInk)
  stage.subscribe(refreshInk)
}
