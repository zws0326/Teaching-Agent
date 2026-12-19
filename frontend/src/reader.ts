import { firstNode, read, save, nodes, getLesson, allTargets } from './data'
import { Store } from './store'
import {currentPage,deck,paged,pagePort,pageFor,pageToken} from './pages/catalogue'

export interface Typography { face:'serif'|'sans'; size:number; paper:'ivory'|'plain'|'night' }
export interface ReadingAnchor { id: string; node:string; offset: number; scroll: number; width: number; height:number; nearby?:string[] }
export interface Mark { anchor:ReadingAnchor; node:string; text:string }
interface SelectionMark { id:string; node:string; selected:string|null; start:number; text:string }
const defaults: Typography = { face:'serif', size:19, paper:'ivory' }
export const reader = new Store({
  node:firstNode, percent:0, passed:0, scrolled:false, selected:null as string|null, quote:'',
  zoom:null as string|null, font:read('font',defaults),
  marks: read<Mark[]>('marks',[]), toc:false, settings:false, following:true,
})
let selection: Range|null = null
let activeScroll = 0
let frame = 0
let initialized = false
let lastAnchor:ReadingAnchor|undefined
let anchors:HTMLElement[] = []
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const margin = () => innerWidth < 650 ? 72 : 94
export const dockTop = () => {
  if(paged())return document.querySelector('.deck-nav')?.getBoundingClientRect().top??innerHeight-83
  if(document.documentElement.classList.contains('with-exposition')){
    if(innerWidth>=1131)return innerHeight-10
    return document.querySelector<HTMLElement>('.exposition')?.getBoundingClientRect().top??innerHeight*.62
  }
  return document.querySelector<HTMLElement>('.tutor.expanded')?.getBoundingClientRect().top??innerHeight-20
}
export const readTop = () => Math.min(180, Math.max(margin(), innerHeight * .21))
export const setTypography = (font:Typography) => {
  document.documentElement.dataset.face = font.face
  document.documentElement.dataset.paper = font.paper
  document.documentElement.style.setProperty('--reading-size', font.size+'px')
  document.documentElement.style.setProperty('--page-scale', String(font.size/19))
  reader.update({font})
  save('font',font)
}
export function targetElements(id:string) {
  if(!allTargets.has(id)) return []
  return Array.from(document.querySelectorAll<HTMLElement>('[data-target~="'+id+'"]')).filter(el=>el.getClientRects().length)
}
export function bestTarget(id:string, preferGraph = false) {
  const els = targetElements(id)
  const top = margin(), bottom = dockTop()
  const score = (el:HTMLElement) => {
    const box = el.getBoundingClientRect()
    const point = (box.top + box.bottom)/2
    const visible = box.bottom > top && box.top < bottom
    const direct=visible&&el.hasAttribute('data-inspect')&&reader.current.selected===id
    return (visible ? 500 : 0) + (direct?1100:0) + (el.closest('figure') ? (preferGraph ? 900 : 100) : 0) + (el.hasAttribute('data-primary') ? 20 : 0) - Math.min(100, Math.abs(point - (top + bottom)/2)/20)
  }
  return els.sort((a,b)=>score(b)-score(a))[0] || null
}
// Match a literal inside the requested lesson only. Prefer the longest wording,
// then the visible occurrence. This also works for courses without an extension.
export function literalRange(el:HTMLElement,request:string){
  const groups=el.matches('[data-lesson]')?Array.from(el.querySelectorAll<HTMLElement>(':scope > [data-paragraph] > .prose')):[el.querySelector<HTMLElement>('.prose')||el]
  const tokens=request.slice(0,240).split(/(?:在这|请帮我|帮我|用笔|老师|轻轻|直接|加个|给我|就是|这里|一下|这个|那笔|画个|圈起来|圈出来|标出来|标一下|划一下|标注|圈住|划线|下划线|划个|为什么|怎么|把|请|圈|画|着|的|\s+|[，“”「」。！？…、,.!?])/).filter(s=>s.length>=2)
  let best='',subject:Text|undefined
  const visible=(node:HTMLElement)=>{
    const r=node.getBoundingClientRect()
    return Number(r.top<innerHeight-65&&r.bottom>margin())
  }
  for(const group of groups.sort((a,b)=>visible(b)-visible(a))){
    const walk=document.createTreeWalker(group,NodeFilter.SHOW_TEXT)
    for(let n=walk.nextNode();n;n=walk.nextNode()){
      if(n.parentElement?.closest('[data-board-slot]'))continue
      const text=n.textContent||''
      for(const token of tokens){
        for(let size=Math.min(48,token.length);size>Math.max(best.length,1);size--){
          let found=false
          for(let i=0;i<=token.length-size;i++){
            const word=token.slice(i,i+size)
            if(text.includes(word)){best=word;subject=n as Text;found=true;break}
          }
          if(found)break
        }
      }
    }
  }
  if(!best||!subject)return null
  const range=document.createRange()
  const start=subject.data.indexOf(best)
  range.setStart(subject,start)
  range.setEnd(subject,start+best.length)
  return range
}
export function pageState(step:string|null) {
  const {node,selected,quote} = reader.current
  const top = margin(), bottom = dockTop()
  const visible = new Set<string>()
  let primary:string|null=null,weight=0
  for (const el of document.querySelectorAll('[data-target]')) {
    const box=el.getBoundingClientRect()
    if (box.bottom <= top || box.top >= bottom || !box.width || !box.height || box.right < 0 || box.left > innerWidth) continue
    if(el.tagName==='FIGURE'){
      const height=Math.min(box.bottom,bottom)-Math.max(box.top,top)
      if(height>Math.min(155,box.height*.42)&&height>weight){primary=el.id;weight=height}
    }
    for(const id of (el.getAttribute('data-target') || '').split(' ')) if(allTargets.has(id)) visible.add(id)
  }
  const local=(id:string|null)=>id&&(visible.has(id)||getLesson(id)?.id===node)?id:null
  return {node,visible:[...visible],selected:quote?selected:local(selected),step:local(step),...(primary?{figure:primary}:{}),...(quote?{quote:quote.slice(0,160)}:{}),...pageToken()}
}
export function readingAnchor():ReadingAnchor {
  const p=currentPage()
  if(p){
    const pos=nodes.findIndex(n=>n.id===p.node)
    const nearby=[nodes[pos-1],nodes[pos+1]].filter(Boolean).map(n=>n.id)
    const offset=document.querySelector('main>article')?.scrollTop||0
    return {id:p.id,node:p.node,offset,scroll:offset,width:innerWidth,height:innerHeight,nearby}
  }
  const line = readTop()
  let id = 'start', offset = -scrollY
  for(const el of anchors) {
    const box = el.getBoundingClientRect()
    if (!box.height) continue
    if (box.top > line) break
    id=el.id
    offset=box.top
  }
  const node=reader.current.node
  const index=nodes.findIndex(n=>n.id===node)
  const nearby=[nodes[index-1],nodes[index+1],nodes[index-2],nodes[index+2]].filter(Boolean).map(n=>n.id)
  return {id, node, offset, scroll:scrollY, width:innerWidth, height:innerHeight,nearby}
}
export function restoreAnchor(anchor:ReadingAnchor, animate=false) {
  if(paged()){
    const target=pageFor(anchor.id)||pageFor(anchor.node)||anchor.nearby?.map(pageFor).find(Boolean)
    if(!target)return
    if(target.id!==currentPage()?.id)pagePort.go(target.id,false,'restore')
    const surface=document.querySelector('main > article')
    if(surface)surface.scrollTop=target.id===anchor.id?Math.max(0,anchor.offset||0):0
    return
  }
  const exact = document.getElementById(anchor.id)
  const el = exact || document.getElementById(anchor.node) || anchor.nearby?.map(id=>document.getElementById(id)).find(Boolean)
  const dy = anchor.width === innerWidth ? anchor.offset : Math.min(readTop(),Math.max(-100,anchor.offset))
  const dest = el && el.getClientRects().length ? scrollY + el.getBoundingClientRect().top - (exact?dy:margin()) : anchor.nearby?0:anchor.scroll
  move(dest,animate?360:0)
}
export function stopScroll() {
  cancelAnimationFrame(activeScroll)
  activeScroll=0
}
export function move(dest:number, duration=320) {
  stopScroll()
  const start=scrollY, startTime=performance.now()
  const delta=Math.min(document.documentElement.scrollHeight - innerHeight, Math.max(0,dest))-start
  if(!duration || reduce() || Math.abs(delta)<4) { window.scrollTo(0,start+delta); return }
  const tick=(now:number)=>{
    const t=Math.min(1,Math.max(0,(now-startTime)/duration))
    window.scrollTo(0,start+delta*(1-Math.pow(1-t,3.5)))
    activeScroll=t<1?requestAnimationFrame(tick):0
  }
  activeScroll=requestAnimationFrame(tick)
}
export function reveal(el:Element, immediate=false) {
  if(paged()){
    const container=el.closest('main > article')
    if(container){
      const r=el.getBoundingClientRect(),b=container.getBoundingClientRect()
      const shift=r.height>=b.height?0:r.top<b.top? r.top-b.top-15:r.bottom>b.bottom?r.bottom-b.bottom+15:0
      if(shift!==0)container.scrollBy({top:shift,behavior:immediate||reduce()?'instant':'smooth'})
    }
    return
  }
  const top = margin(), bottom = dockTop() - 20, room=bottom-top
  const box = el.getBoundingClientRect()
  const enclosing=el.closest('.drawing, [data-stage], .diagram-head, figure')?.getBoundingClientRect()
  const desired = enclosing && enclosing.height <= room ? enclosing : box
  if (desired.top >= top - 4 && desired.bottom <= bottom + 4) return
  if (box.top > top && box.bottom < bottom && desired.height > room*.9) return
  if (desired.height>room && desired.top <= top && desired.bottom >= bottom) return
  // A word just behind the dock should only move as far as needed. Bringing
  // it all the way to the centre would cost the student the preceding lines.
  const seen=Math.min(bottom,desired.bottom)-Math.max(top,desired.top)
  if(desired.height<=room&&seen>desired.height*.52){
    const offset=desired.top<top?desired.top-top:desired.bottom-bottom
    move(scrollY+offset,immediate?0:Math.min(260,115+Math.abs(offset)*.65))
    return
  }
  const form=el.matches('[data-quiz]')&&el.closest('figure')&&desired.height<=room
  const dest = form&&desired.bottom>bottom ? scrollY+desired.bottom-bottom : scrollY + desired.top - top - Math.max(0,room-desired.height)*.44
  move(dest,immediate?0:Math.abs(dest-scrollY)>innerHeight*1.2?230:285)
}
export function goTo(id:string, smooth=true, push=true) {
  if(paged()){pagePort.go(id,push);return}
  const el=document.getElementById(id) ?? bestTarget(id,true)
  if (!el) return
  if(push && location.hash.slice(1)!==id) history.pushState(null,'','#'+id)
  clearSelection()
  reader.update({toc:false,settings:false,following:true})
  const delta = el.getBoundingClientRect().top-margin()
  const dest = id === 'start' ? 0 : scrollY+delta
  move(dest,smooth ? Math.min(450,235+Math.abs(delta)/35) : 0)
  if (el instanceof HTMLElement && el.tabIndex < 0) {
    el.setAttribute('tabindex','-1')
    el.focus({preventScroll:true})
  }
}
export function adjustFont(patch:Partial<Typography>) {
  const a=readingAnchor()
  setTypography({...reader.current.font,...patch})
  restoreAnchor(a)
  requestMeasure()
}
function updateHighlight(range:Range|null) {
  if ('highlights' in CSS && typeof Highlight !== 'undefined') {
    if (range) CSS.highlights.set('quote',new Highlight(range))
    else CSS.highlights.delete('quote')
  }
}
function persistSelection(){
  if(inLesson())return
  const {selected,quote,node}=reader.current
  if(!selection){
    save('selection',selected?{id:'',node,selected,start:0,text:''}:null)
    return
  }
  const origin=selection.startContainer.parentElement
  let anchor=origin?.closest<HTMLElement>('[data-paragraph], [data-lesson], figure, #start')
  if(anchor&&!anchor.contains(selection.endContainer))anchor=anchor.closest<HTMLElement>('[data-lesson]')
  if(!anchor?.contains(selection.endContainer)||!quote)return
  const prefix=document.createRange()
  prefix.selectNodeContents(anchor)
  prefix.setEnd(selection.startContainer,selection.startOffset)
  save<SelectionMark>('selection',{id:anchor.id,node:anchor.closest<HTMLElement>('[data-lesson]')?.dataset.lesson||node,selected,start:prefix.toString().length,text:quote})
}
// Only quote lesson material. An extended browser selection can begin in a
// paragraph and end in another while crossing an answer or an editable field.
const privateRegion='input,textarea,select,form,dialog,[contenteditable],[data-private],.answer,.note-editor,.note,.rubric,.user-note,.tutor,.exposition,.slate'
function lessonRange(range:Range){
  const article=document.querySelector('main > article')
  if(!article?.contains(range.commonAncestorContainer))return false
  const common=range.commonAncestorContainer
  const root=common instanceof Element?common:common.parentElement
  if(!root||root.closest(privateRegion))return false
  if(common.nodeType===Node.TEXT_NODE)return true
  for(const node of root.querySelectorAll(privateRegion))if(range.intersectsNode(node))return false
  return true
}
export function restoreQuote(mark:SelectionMark|null) {
  if(!mark)return
  const selected=mark.selected&&allTargets.has(mark.selected)?mark.selected:null
  if(!mark.text){reader.update({selected});return}
  const element=document.getElementById(mark.id) || document.getElementById(mark.node)
  if(!element)return
  const content=element.textContent||''
  const here=content.slice(mark.start,mark.start+mark.text.length)===mark.text
  const offset=here?mark.start:content.indexOf(mark.text)
  if(offset<0||!here&&offset!==content.lastIndexOf(mark.text))return
  let at=0
  const iter=document.createTreeWalker(element,NodeFilter.SHOW_TEXT)
  const range=document.createRange()
  let hasStart=false
  for(let n=iter.nextNode();n;n=iter.nextNode()){
    const end=at+(n.textContent||'').length
    if(!hasStart&&offset<end){range.setStart(n,offset-at);hasStart=true}
    if(hasStart&&offset+mark.text.length<=end){
      range.setEnd(n,offset+mark.text.length-at)
      if(!lessonRange(range))return
      selection=range
      reader.update({quote:mark.text,selected})
      updateHighlight(range)
      return
    }
    at=end
  }
}
export function clearSelection() {
  selection = null
  updateHighlight(null)
  if (document.getSelection()?.toString()) document.getSelection()?.removeAllRanges()
  reader.update({selected:null,quote:''})
  persistSelection()
}
export function selectTarget(id:string) {
  clearSelection()
  reader.update({selected:id})
  persistSelection()
}
export function savedSelection() {
  const {quote,selected,node}=reader.current
  const parent=selection?.startContainer.parentElement?.closest<HTMLElement>('[data-paragraph],figure,[data-lesson]')
  let bookmark:SelectionMark|undefined
  if(selection&&parent&&quote&&parent.contains(selection.endContainer)){
    const prefix=new Range()
    prefix.selectNodeContents(parent);prefix.setEnd(selection.startContainer,selection.startOffset)
    bookmark={id:parent.id,node,selected,text:quote,start:prefix.toString().length}
  }
  return {range:selection?.cloneRange() ?? null,quote,selected,bookmark}
}
export function restoreSelection(snapshot:Omit<ReturnType<typeof savedSelection>,'bookmark'>&{bookmark?:SelectionMark}) {
  if(snapshot.bookmark&&(!snapshot.range?.startContainer.isConnected||snapshot.range.collapsed||snapshot.range.toString().trim()!==snapshot.quote)){
    restoreQuote(snapshot.bookmark)
    return
  }
  selection=snapshot.range
  reader.update({selected:snapshot.selected,quote:snapshot.quote})
  updateHighlight(selection)
  persistSelection()
  if (selection?.startContainer.isConnected) {
    const sel=document.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(selection)
  }
}
function rememberSelection() {
  const sel=document.getSelection()
  if (!sel?.rangeCount || sel.isCollapsed) return
  const range=sel.getRangeAt(0)
  const origin=range.startContainer.parentElement
  if(!origin||origin.closest('button')||!lessonRange(range))return
  if(selection&&range.startContainer===selection.startContainer&&range.endContainer===selection.endContainer&&
    range.startOffset===selection.startOffset&&range.endOffset===selection.endOffset)return
  const text=range.toString().trim().slice(0,160)
  if(!text)return
  const nearest=origin.closest<HTMLElement>('[data-target]')
  const targets = Array.from(document.querySelectorAll<HTMLElement>('article [data-target]')).filter(el => range.intersectsNode(el) && el.textContent?.trim() && text.includes(el.textContent.trim()))
  const selected=(targets[0] || nearest)?.dataset.target?.split(' ')[0] ?? null
  selection=range.cloneRange()
  stopScroll()
  reader.update({following:false})
  updateHighlight(selection)
  reader.update({selected,quote:text})
  persistSelection()
}
export function onThisPage(m:Mark){
  return paged()?(pageFor(m.anchor.id)||pageFor(m.node))?.id===currentPage()?.id:m.node===reader.current.node
}
export function toggleMark() {
  const {marks,node}=reader.current
  const found=marks.find(onThisPage)
  const text=reader.current.quote||currentPage()?.title||nodes.find(n=>n.id===node)?.title||''
  const next=found?marks.filter(m=>!onThisPage(m)):[...marks,{anchor:readingAnchor(),node,text:text.slice(0,40)}]
  reader.update({marks:next})
  save('marks',next)
}
let saveTimer=0
let inLesson:()=>boolean=()=>false
function measure() {
  frame=0
  if(paged()){
    const {pages,index}=deck.current
    const node=pages[index].node
    const passed=nodes.findIndex(n=>n.id===node)
    reader.update({node,passed,percent:Math.round(100*index/Math.max(1,pages.length-1)),scrolled:index>0})
    if(initialized&&!inLesson())save('place',readingAnchor())
    return
  }
  if(initialized&&lastAnchor&&lastAnchor.width!==innerWidth&&!activeScroll){
    restoreAnchor(lastAnchor)
  }
  const el=document.documentElement
  const percent=Math.round(100*scrollY/Math.max(1,el.scrollHeight-innerHeight))
  let node=firstNode
  const y=Math.min(innerHeight*.36, Math.max(readTop(),(dockTop()+margin())*.37))
  for (const n of nodes) {
    if ((document.getElementById(n.id)?.getBoundingClientRect().top ?? Infinity)>y) break
    node=n.id
  }
  const passed=nodes.findIndex(n=>n.id===node)
  reader.update({percent:Math.min(100,Math.max(0,percent)),node,passed,scrolled:scrollY>240})
  lastAnchor=readingAnchor()
  if(!inLesson() && initialized) {
    clearTimeout(saveTimer)
    saveTimer=window.setTimeout(()=>{if(!inLesson())save('place',readingAnchor())},300)
  }
}
export function requestMeasure() {
  if (!frame) frame=requestAnimationFrame(measure)
}
export function initializeReader(isTeaching:()=>boolean, navigate:(id:string)=>void) {
  inLesson=isTeaching
  history.scrollRestoration='manual'
  anchors=Array.from(document.querySelectorAll<HTMLElement>('article :is(#start,#review,[data-lesson],[data-paragraph],figure,.lab,.review-row)[id]'))
  const manual=(e?:Event)=>{
    if(e?.target instanceof Element&&e.target.closest('.tutor,.exposition,dialog,.settings'))return
    stopScroll()
    reader.update({following:false})
  }
  if(!paged())window.addEventListener('wheel',manual,{passive:true})
  window.addEventListener('touchmove',manual,{passive:true})
  window.addEventListener('keydown',e=>{
    if (e.target instanceof HTMLElement && e.target.closest('input,textarea,[contenteditable]')) return
    if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key))manual(e)
  })
  window.addEventListener('pointerdown',e=>{
    if (!(e.target instanceof HTMLElement)) return
    if(e.target.closest('article') && !e.target.closest('button,a,select,details,input,textarea,figure')) {
      if(!inLesson()||reader.current.quote)clearSelection()
    }
    if(e.clientX>=document.documentElement.clientWidth) manual()
  })
  window.addEventListener('scroll',requestMeasure,{passive:true})
  window.addEventListener('resize',requestMeasure,{passive:true})
  document.addEventListener('selectionchange',rememberSelection)
  window.addEventListener('pagehide',()=>{if(initialized && !inLesson())save('place',readingAnchor())})
  window.addEventListener('popstate',()=>paged()?pagePort.go(location.hash.slice(1)||'start',false):navigate(location.hash.slice(1)||'start'))
  new ResizeObserver(requestMeasure).observe(document.querySelector('article')!)
  let id=''
  try{id=decodeURIComponent(location.hash.slice(1))}catch{/* ignore malformed URL fragments */}
  const initial=read<ReadingAnchor|null>('place',null)
  const quote=read<SelectionMark|null>('selection',null)
  if(paged()){
    measure()
    if(initial&&initial.id===currentPage()?.id){
      restoreAnchor(initial)
      if(quote&&(quote.node===currentPage()?.node||quote.node===currentPage()?.id))restoreQuote(quote)
    }
    const surface=document.querySelector('main>article')!
    surface.addEventListener('scroll',requestMeasure,{passive:true})
    surface.addEventListener('wheel',manual,{passive:true})
    initialized=true
    return
  }
  const place=()=>{
    if(id && (allTargets.has(id)||['start','review'].includes(id)))goTo(id,false,false)
    else {
      if (initial) restoreAnchor(initial)
      if(quote)restoreQuote(quote)
    }
    measure()
  }
  place()
  document.fonts.ready.then(()=>{
    if(!initialized) place()
    initialized=true
  })
}
export const currentLesson=()=>getLesson(reader.current.node) || nodes[0]
