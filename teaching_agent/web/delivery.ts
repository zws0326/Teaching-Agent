import {caption, visibleLines, type Caption,type Space} from './captions'
import {project,type Piece,type Projection} from './markdown'
import { Store } from '../../frontend/src/store'

// The provider, the browser applying a command, and the reader have independent clocks.
// Only this presentation store is paced. Never delay a tool or a history write.
export type Activity = {
  key:string; verb:string; page?:number; ok?:boolean
}
type Phase='empty'|'seed'|'flow'|'rest'|'wipe'|'gone'
const reset = {
  turn:'', shown:0, waiting:false, writing:false, instant:false, stopped:false,
  activity:null as Activity|null, pendingPin:false,
  phase:'empty' as Phase, lines:[] as Piece[][], page:0,
}
export const delivery = new Store({...reset})
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
export const SEED=285, GLYPH=18
const WIPE=120, SEPARATION=55
let contents='',generating=false,held=false
let clock=0,wait=0,tail=0,stamp=0
let at=0,from=0,count=0,last=0
let page:Caption | undefined
let documentView:Projection|undefined
let space:Space={width:16,rows:3}

function layout(continuing=false){
  documentView??=project(contents,generating)
  return caption(documentView,from,space,generating,continuing?page?.glyphs.slice(0,count):undefined)
}

export function fitCaptions(next:Space){
  if(next.width===space.width&&next.rows===space.rows)return
  space=next
  const {phase,instant,stopped}=delivery.current
  if(!page||instant||stopped||phase==='gone'||phase==='wipe')return
  page=layout()
  if(phase==='rest'||phase==='flow'){
    count=Math.min(count,page.glyphs.length)
    delivery.update({lines:visibleLines(page,count)})
    if(phase==='rest'&&count<page.glyphs.length){
      at=performance.now()-GLYPH*count
      delivery.update({phase:'flow',writing:true})
    }
  }
  schedule()
}

function schedule(){
  if(!clock)clock=requestAnimationFrame(tick)
}

function open(now:number,initial=false) {
  count=0
  page=layout()
  at=now+(initial?-30:SEPARATION)
  delivery.update({phase:'seed',page:from,lines:[],waiting:false,writing:true})
  schedule()
}

function tick(now:number) {
  clock=0
  const d=delivery.current
  if(!d.turn || d.stopped || d.instant || !page)return
  if(reduced.matches){seeAll();return}
  if(d.phase==='wipe'){
    if(now-at<WIPE){schedule();return}
    if(page.end<contents.length) {
      from=page.end
      open(now)
    } else delivery.update({phase:'gone',writing:false})
    return
  }
  if(d.phase==='rest'){
    if(!held && !d.activity)at+=Math.min(72,now-last)
    last=now
    const more=page.end<contents.length
    const block=page.glyphs[0]?.part.atom
    const reading=block&&block.type!=='inlineMath'?3400:Math.max(1400,Math.min(5200,count*73+380))
    if(at>=reading+(more?0:1950)) {
      at=now
      delivery.update({phase:'wipe'})
    }
    schedule()
    return
  }
  if(d.phase==='seed'){
    if(now<at+SEED){schedule();return}
    at=now-GLYPH
    delivery.update({phase:'flow'})
  }
  // Consume a burst of deltas at the display clock. A finished page stays
  // still while the next paragraph or a closing delimiter arrives.
  const repaint=!documentView&&!page.sealed
  if(repaint)page=layout(true)
  const n=Math.min(page.glyphs.length,Math.floor((now-at)/GLYPH))
  if(n>0 && (n>count||repaint)){
    count=n
    delivery.update({shown:page.glyphs[n-1].end,lines:visibleLines(page,n)})
  }
  if(count<page.glyphs.length){schedule();return}
  if(!page.glyphs.length&&!generating){
    delivery.update({phase:'gone',writing:false,shown:contents.length})
    return
  }
  if(!generating || page.sealed){
    last=now;at=0
    delivery.update({phase:'rest',shown:page.end,writing:page.end<contents.length || generating})
    schedule()
  }else{
    // Wait for the next packet without accumulating a backlog of animation time.
    at=now-GLYPH*count
  }
}

export function startReading(turn:string) {
  resetReading()
  generating=true
  delivery.update({turn,instant:reduced.matches})
  wait=window.setTimeout(()=>{
    if(generating && !contents && !delivery.current.activity)delivery.update({waiting:true})
  },240)
}

export function received(value:string) {
  contents=value
  documentView=undefined
  clearTimeout(wait)
  delivery.update({waiting:false})
  if(delivery.current.activity?.ok!==undefined && performance.now()-stamp>=960)delivery.update({activity:null})
  if(delivery.current.stopped)return
  if(delivery.current.instant){seeAll();return}
  if(!page){open(performance.now(),true);return}
  schedule()
}

export function activity(event:Activity) {
  if(delivery.current.stopped)return
  clearTimeout(wait);clearTimeout(tail)
  if(event.ok===undefined) {
    stamp=performance.now()
    delivery.update({activity:event,waiting:false})
    return
  }
  if(event.key!==delivery.current.activity?.key)return
  delivery.update({activity:event})
  tail=window.setTimeout(()=>{
    delivery.update({activity:null,waiting:generating && !contents})
  },Math.max(530,960-(performance.now()-stamp)))
}

export function finishReading() {
  generating=false
  documentView=undefined
  clearTimeout(wait)
  if(performance.now()-stamp>=960)delivery.update({activity:null})
  delivery.update({waiting:false})
  if(delivery.current.instant){seeAll();return}
  schedule()
}

export function pauseReading(value:boolean){held=value}
export function seeAll() {
  cancelAnimationFrame(clock);clock=0
  delivery.update({instant:true,shown:contents.length,writing:false,waiting:false})
}

export function stopReading() {
  cancelAnimationFrame(clock);clock=0
  clearTimeout(wait);clearTimeout(tail)
  generating=false
  delivery.update({waiting:false,writing:false,stopped:true,pendingPin:false,activity:null})
}

export function resetReading() {
  stopReading()
  page=undefined
  documentView=undefined
  from=count=0;contents='';held=false
  delivery.update({...reset})
}
