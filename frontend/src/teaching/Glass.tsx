import {useLayoutEffect,useRef} from 'react'
import {stage} from './state'
import type {Tint} from './scene'
import './glass.css'

export const glassTime=(s:string)=>Math.min(1460,Array.from(s).reduce((t,c)=>t+(/[\p{Script=Han}]/u.test(c)?34:/[，！？。,.?!]/.test(c)?36:18),0))
export const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches

/** The full sentence determines its final footprint once. Only the visible
 * part of the glass and the tip grow, following the browser's line breaks.
 * No timer determines when the next spoken line can arrive. */
export function Glass({text,color='ink',persist=false,part=0,stream=false}:{text:string;color?:Tint;persist?:boolean;part?:number;stream?:boolean}){
  const el=useRef<HTMLDivElement>(null)
  const prior=useRef('')
  const played=useRef(0)
  const priorPart=useRef(part)
  const inkAt=useRef(0)
  useLayoutEffect(()=>{
    const root=el.current!
    const plate=root.querySelector<HTMLElement>('.speech-paper')!
    const copy=root.querySelector<HTMLElement>('.speech-text')!
    const dot=root.querySelector<HTMLElement>('.speech-tip')!
    // Reserve the real line breaks with a transparent suffix. Moving the
    // boundary between two Text nodes keeps pending glyphs out of the ink
    // even while the glass is being repositioned on a different surface.
    const spoken=document.createTextNode('')
    const future=document.createElement('span')
    future.style.visibility='hidden'
    future.setAttribute('aria-hidden','true')
    copy.replaceChildren(spoken,future)
    const turn=stage.current.turn
    const same=part===priorPart.current
    const continuing=same&&text.startsWith(prior.current)
    const shrinking=same&&prior.current.startsWith(text)
    const from=continuing||shrinking?Math.min(played.current,text.length):
      prior.current?Array.from(text).slice(0,Math.min(4,Math.max(1,played.current))).join('').length:0
    priorPart.current=part
    prior.current=text
    const tail=text.slice(from)
    const end=glassTime(tail)
    const segments=Array.from(tail.matchAll(/./gsu),m=>m.index!+from+m[0].length)
    let frame=0,last=performance.now(),finished=false
    // Carry a fraction of a character across fast streaming deltas. A
    // fresh packet must never reset an unfinished letter's clock.
    let clock=continuing&&from<text.length&&inkAt.current?Math.min(45,last-inkAt.current):0
    if(!continuing||!inkAt.current)inkAt.current=last
    const run=new Range()
    const paint=(count:number,done=false,snap=false)=>{
      // On a missed frame, ink and its white backing must catch up together.
      // Keep tint transitions even when geometry must snap immediately.
      const oldWidth=plate.getBoundingClientRect().width
      const font=parseFloat(getComputedStyle(root).fontSize)
      if(spoken.data.length!==count||!future.firstChild){
        spoken.data=text.slice(0,count)
        future.textContent=text.slice(count)
      }
      played.current=count
      const rect=root.getBoundingClientRect()
      const line=copy.getBoundingClientRect()
      const padX=line.left-rect.left,padY=line.top-rect.top
      run.selectNodeContents(spoken)
      const runs=Array.from(run.getClientRects()).filter(r=>r.height&&r.width)
      const lastRune=runs.at(-1)
      const px=lastRune?lastRune.right-rect.left:padX
      const py=lastRune?lastRune.y+lastRune.height/2-rect.top:padY+font*.69
      const track=(x:number,y:number)=>{dot.style.transform='translate3d('+x+'px,'+y+'px,0)'}
      const first=!done&&rect.width>0&&count===0
      const far=Math.max(px,...runs.map(r=>r.right-rect.left))
      const w=first?font*1.25:Math.min(rect.width,Math.ceil(far+padX+(done?0:font*.22)))
      const h=done?rect.height:first?font*1.25:Math.min(rect.height,Math.ceil(py+font*.685+padY))
      const shrinkingFast=oldWidth>w+font
      // A transition may run for longer than the gap between two deltas.
      // The current baseline and final glyph are a hard floor for the
      // backing, even on the very first frame of a new line.
      plate.style.minWidth=(first?0:Math.min(w,Math.ceil(far+font*(done?.25:.69))))+'px'
      plate.style.minHeight=(first?0:Math.min(h,Math.ceil((lastRune?.bottom||rect.top)-rect.top+font*.21)))+'px'
      plate.style.transitionProperty=snap&&w>oldWidth+font*2?'background, box-shadow':''
      plate.style.setProperty('--paper-time',shrinkingFast?'164ms':'36ms')
      plate.style.width=w+'px';plate.style.height=h+'px'
      if(done){
        track(w+font*.71,py)
        root.dataset.progress='done'
        return
      }
      track(first?w/2:Math.min(px+font*.45,w-font*.39),first?h/2:py)
      root.dataset.progress=first?'seed':'flow'
    }
    const complete=()=>{finished=true;inkAt.current=0;paint(text.length,true)}
    // Streaming speech is already revealed by the provider, often only
    // two or three characters per delta. A second typewriter would lag
    // behind the voice and could drop the end of an interrupted clause.
    if(stream||reduced()||!segments.length)complete()
    else paint(from)
    const tick=(now:number)=>{
      if(turn!==stage.current.turn||document.documentElement.classList.contains('cut-motion')){complete();return}
      const elapsed=Math.max(0,now-last)
      if(!stage.current.paused&&!document.documentElement.classList.contains('hearing'))clock+=elapsed
      last=now
      if(clock>=end){complete();return}
      const n=Math.floor(clock/end*segments.length)
      const pos=n?segments[n-1]:from
      if(played.current!==pos){
        inkAt.current=now-(clock-n*end/segments.length)
        paint(pos,false,elapsed>75)
      }
      frame=requestAnimationFrame(tick)
    }
    if(!finished)frame=requestAnimationFrame(tick)
    const resize=new ResizeObserver(()=>{if(finished)paint(text.length,true);else paint(played.current)})
    resize.observe(root)
    return ()=>{cancelAnimationFrame(frame);resize.disconnect()}
  },[text,part,stream])
  return <div ref={el} className="speech-glass" data-color={color} data-standing={persist||undefined}>
    <div className="speech-paper" aria-hidden="true"/>
    <span className="speech-text" aria-label={persist?text:undefined}/>
    <i aria-hidden="true" className="speech-tip"/>
  </div>
}
