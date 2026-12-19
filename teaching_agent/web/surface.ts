import {arrange, type Command, type Change, type Pin, type View} from './layout'
export type {Command,Change,Pin} from './layout'
import { Store } from '../../frontend/src/store'
import { deck, currentPage, pageAnchors } from '../../frontend/src/pages/catalogue'
import { reader } from '../../frontend/src/reader'
import { pageOnly, scope } from '../../frontend/src/data'
import {delivery} from './delivery'
import {lessonSnapshot} from './lesson'
import {pick} from './figures'

export type Row = {
  id: string; question: string; answer: string
  status: 'running' | 'interrupted' | 'failed' | 'partial' | 'done'
  confirmed?:string;fault?:string
  at: {selection?: string; page?: [string, number, string]}
}
export const room = new Store({
  rows: [] as Row[], pins: [] as Pin[], change: null as Change | null,
  contentRev: 1, current: '', reply: '', review: false,
  connected: false, notice: '', sheet: '', draft: '', pending: false,
})
export const rowFor = (id: string) => room.current.rows.find(r => r.id === id)
export const port = () => document.querySelector<HTMLElement>('[data-notes]')

// Record pages actually displayed in this tab. Page visits never imply mastery.
const visited=new Set<string>()
export function trackPages(){
  const key='teaching-agent:visits:'+JSON.stringify([scope.course,scope.chapter,scope.revision])
  try{
    const prior=JSON.parse(sessionStorage.getItem(key)||'[]')
    if(Array.isArray(prior))for(const id of prior)if(typeof id==='string')visited.add(id)
  }catch{ /* In-memory tracking also works when storage is disabled. */ }
  let last=''
  const capture=()=>{
    const page=currentPage()
    if(!page || page.id===last)return
    last=page.id
    visited.delete(last)
    visited.add(last)
    try{sessionStorage.setItem(key,JSON.stringify([...visited]))}catch{ /* Optional storage. */ }
  }
  capture()
  deck.subscribe(capture)
}
export const byId = (id: string) =>
  Array.from(port()?.querySelectorAll<HTMLElement>('[data-note-id]') ?? []).find(el => el.dataset.noteId === id)

export function boardView():View {
  const area=port()
  const rect=area?.getBoundingClientRect()
  const visible=new Set<string>()
  let middle:string|undefined
  let nearest=Infinity
  if (area && rect){
    for(const el of area.querySelectorAll<HTMLElement>('[data-note-id]')){
      const edge=el.getBoundingClientRect()
      if(edge.bottom<=rect.top || edge.top>=rect.bottom)continue
      const id=el.dataset.noteId!
      visible.add(id)
      const d=Math.abs(edge.top+edge.bottom-rect.bottom-rect.top)
      if(d<nearest){nearest=d;middle=id}
    }
  }
  const ids=Array.from(visible)
  return {first:ids[0],middle,last:ids.at(-1),bottom:!area || area.scrollTop+area.clientHeight>=area.scrollHeight-4,
    width:Math.max(0,(area?.clientWidth || 0)-26),visible}
}

// A failed operation leaves the array and revision untouched. Measurements
// reported in the receipt come from the next committed layout.
export function apply(command:Command,source:Change['source']) {
  const result=arrange(room.current.pins,command,boardView(),id=>rowFor(id)?.answer)
  if(typeof result==='string')return {status:result,affected:[] as string[]}
  if(result.status==='applied'){
    const {pins,affected}=result
    const change={action:command.action,source,id:affected.at(-1),ids:affected}
    room.update({pins,change,contentRev:room.current.contentRev+1})
  }
  return result
}

// When either edge of a note is cropped, the title can be entirely outside
// the viewport. Find the first and last readable glyph, without
// walking every character of a long answer.
function clipping(head:boolean,foot:boolean) {
  return head && foot ? 'clipped_both' : head ? 'clipped_top' : foot ? 'clipped_bottom' : 'full'
}

function textInFrame(note:HTMLElement, top:number, bottom:number) {
  const body=note.querySelector('.ta-prose,.ta-ink-body')
  if(!body)return {screenText:'',textVisibility:'unknown'}
  const walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT)
  const range=document.createRange()
  let content='', paragraph:Element|null=null
  let head=false,foot=false
  // A font's line box includes blank leading. Disregard that thin edge.
  const leading = parseFloat(getComputedStyle(body).fontSize) * .15
  top-=leading
  bottom+=leading
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    const value=node.textContent ?? ''
    if(!value.length)continue
    if(node.parentElement?.style.opacity==='0')continue
    range.selectNodeContents(node)
    const box=range.getBoundingClientRect()
    head ||= box.top < top
    foot ||= box.bottom > bottom
    if(box.top>=bottom)break
    if(box.bottom<=top || content.length>=3200)continue
    const boundary=(condition:(rect:DOMRect)=>boolean)=>{
      let low=0,high=value.length
      while(low<high){
        const mid=(low+high)>>>1
        range.setStart(node,mid)
        range.setEnd(node,mid+1)
        if(condition(range.getBoundingClientRect()))high=mid
        else low=mid+1
      }
      return low
    }
    const start=box.top>=top?0:boundary(r=>r.top>=top)
    const end=box.bottom<=bottom?value.length:boundary(r=>r.bottom>bottom)
    const line=node.parentElement?.closest('p,h4,pre') || null
    if(line!==paragraph && content)content+='\n'
    paragraph=line
    content+=value.slice(start,end)
  }
  return {screenText:content.trim().slice(0,3200),textVisibility:content.trim()?clipping(head,foot):'out_of_view'}
}

// A graph's logical coordinates are only layout hints. Report the geometry
// of the SVG that actually landed on the board, including rerouted loops.
function diagramMap(drawing:HTMLElement){
  const svg=drawing.querySelector<SVGSVGElement>('svg.ta-diagram')
  if(!svg)return undefined
  const {width,height}=svg.viewBox.baseVal
  const percent=(x:number,y:number)=>[Math.round(100*x/width),Math.round(100*y/height)]
  const nodes=new Map<string,number[]>()
  for(const vertex of svg.querySelectorAll<SVGGElement>('.ta-vertex')){
    const transform=new DOMMatrix(vertex.style.transform)
    nodes.set(vertex.dataset.part!,percent(transform.e,transform.f))
  }
  const links=Array.from(svg.querySelectorAll<SVGGElement>('.ta-wire'),wire=>{
    const path=wire.querySelector<SVGPathElement>('.ta-hit')!
    const p=path.getPointAtLength(path.getTotalLength()/2)
    const mid=percent(p.x,p.y)
    const origin=nodes.get(wire.dataset.from!)
    let loopSide:string|undefined
    if(origin&&wire.dataset.from===wire.dataset.to){
      const dx=mid[0]-origin[0],dy=mid[1]-origin[1]
      loopSide=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'above':'below')
    }
    return [wire.dataset.part!,{mid,stroke:wire.querySelector('.ta-dashed')?'dashed':'solid',loopSide}]
  })
  return {coordinates:'percentXYFromTopLeft',centers:Object.fromEntries(nodes),links:Object.fromEntries(links)}
}

function pictureInFrame(note:HTMLElement,top:number,bottom:number) {
  const drawing=note.querySelector<HTMLElement>('.ta-figure')!
  const parts=new Set<string>()
  const frame=drawing.getBoundingClientRect()
  const sizes:number[]=[]
  for(const el of drawing.querySelectorAll<SVGGraphicsElement>('.ta-node-label,.ta-relation')){
    const r=el.getBoundingClientRect()
    const scale=el.getScreenCTM()?.a
    if(scale && r.top<bottom && r.bottom>top)sizes.push(scale*parseFloat(getComputedStyle(el).fontSize))
  }
  for(const part of drawing.querySelectorAll<SVGGraphicsElement|HTMLElement>('[data-part]')){
    const r=part.getBoundingClientRect()
    if((r.width || r.height) && r.top<bottom && r.bottom>top && r.right>frame.left && r.left<frame.right)
      parts.add(part.dataset.part!)
  }
  return {rendered:[...parts],selectedPart:drawing.dataset.selected || undefined,diagramMap:diagramMap(drawing),
    smallestLabelPx:sizes.length?Math.round(Math.min(...sizes)):undefined,
    textVisibility:clipping(frame.top<top,frame.bottom>bottom),
    screenText:Array.from(drawing.querySelectorAll('text,.ta-hand-label,.ta-fig-title,.ta-legend')).filter(el=>{
      const r=el.getBoundingClientRect()
      return r.top>=top && r.bottom<=bottom
    }).map(el=>el.textContent).join(' ').slice(0,1200)}
}

function surface() {
  const {contentRev, pins, change, review} = room.current
  const view = port()
  const box = view?.getBoundingClientRect()
  const visible = []
  const outside: Record<string,string> = {}
  const shown = view && box && box.height > 0 && !review && !document.querySelector('dialog[open],.ta-answer[data-full=true]')
  if (shown) {
    const frameTop = Math.max(0,box.top)
    const frameEnd = Math.min(innerHeight,box.bottom)
    for (const el of view.querySelectorAll<HTMLElement>('[data-note-id]')) {
      const id = el.dataset.noteId!
      const r = el.getBoundingClientRect()
      if (!r.height || r.bottom <= frameTop || r.top >= frameEnd) {
        outside[id] = r.bottom <= frameTop ? 'above' : 'below'
        continue
      }
      const head = r.top < frameTop - 1
      const foot = r.bottom > frameEnd + 1
      const visibility = clipping(head,foot)
      const center = ((Math.max(r.top,frameTop)+Math.min(r.bottom,frameEnd))/2-frameTop)/Math.max(1,frameEnd-frameTop)
      visible.push({id,side:el.dataset.side,visibility,painting:!!el.querySelector('[data-painting]'),
        fitsInViewport:r.height<=frameEnd-frameTop,position:center<1/3?'top':center<2/3?'middle':'bottom',
        ...(el.dataset.figure?pictureInFrame(el,frameTop,frameEnd):textInFrame(el,frameTop,frameEnd)),
        top:Math.round((r.top-frameTop)*100/box.height),bottom:Math.round((r.bottom-frameTop)*100/box.height)})
    }
  }
  const items=pins.map(({figure,...pin})=>figure?{...pin,figureVersion:figure.revision}:pin)
  const picked=pick.current
  const selected=picked.part?{id:picked.figureId,selectedPart:picked.part}:undefined
  return {items,contentRev,change,visible,outside,selected,surface:shown?'board':review?'history':'hidden',
    scroll:Math.round(view?.scrollTop || 0),height:Math.round(box?.height || 0),scrollHeight:view?.scrollHeight}
}

let last = ''
let viewRev = 0
export function snapshot() {
  const board = surface()
  const view = JSON.stringify([board.surface,board.visible,board.scroll,board.height])
  if (view !== last) { last = view; viewRev++ }
  const displayedAnswer=document.querySelector<HTMLElement>('[data-answer]')?.dataset.answer
  const {turn,shown,stopped}=delivery.current
  const shownChars=turn===displayedAnswer?Array.from(rowFor(turn)?.answer.slice(0,shown) || '').length:undefined
  const shared = {board:{...board,viewRev}, displayedAnswer,shownChars,stopped}
  if (pageOnly) return {...shared, sheet:room.current.sheet}
  const frame = document.querySelector('main>article')?.getBoundingClientRect()
  const targets = new Set(pageAnchors())
  const onScreen = new Set<string>()
  if (frame && !reader.current.toc) {
    for (const el of document.querySelectorAll<HTMLElement>('main>article [data-target]')) {
      const r = el.getBoundingClientRect()
      if (!r.height || r.bottom <= frame.top || r.top >= frame.bottom) continue
      for (const id of el.dataset.target!.split(' ')) if (targets.has(id)) onScreen.add(id)
    }
  }
  return {...shared,lesson:lessonSnapshot(),visited:[...visited],page:currentPage()?.id,pageRev:deck.current.revision,edition:scope.revision,
          onScreen:[...onScreen],selection:reader.current.quote || null}
}
