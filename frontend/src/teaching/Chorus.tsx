import { useLayoutEffect,useRef } from 'react'
import { useField } from '../store'
import { levels,stage } from './state'
import './chorus.css'

/** Nested ink contours. During speech their radii are sampled from the same
 * microphone or playback envelope as the control in the input bar. */
function contour(index:number,time:number,power:number){
  const n=52,phase=index*.54+time
  const p:string[]=[]
  for(let i=0;i<n;i++){
    const angle=Math.PI*2*i/n
    const r=13.2+index*.92+(2.2+power*4.3)*Math.sin(angle*3+phase)+
      (1.3+power*2.4)*Math.sin(angle*2-phase*.8)+1.4*Math.sin(angle*5+time*.4+index*.17)
    const x=28+Math.cos(angle)*r,y=28+Math.sin(angle)*r
    p.push((i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1))
  }
  return p.join('')+'Z'
}
const initial=Array.from({length:9},(_,i)=>contour(i,0,.06))
export function Chorus({cover=false}:{cover?:boolean}){
  const ref=useRef<SVGSVGElement>(null)
  const phase=useField(stage,'phase'),mic=useField(stage,'mic')
  const paused=useField(stage,'paused'),waiting=useField(stage,'recognizing')
  const muted=useField(stage,'muted')
  const audible=useField(stage,'hasAudio')&&!muted
  const active=!cover&&!paused&&(phase==='speaking'||mic==='speech'||waiting||phase==='thinking')
  const hearing=mic==='speech'&&!waiting
  const thinking=waiting||phase==='thinking'
  useLayoutEffect(()=>{
    const svg=ref.current!
    const rings=Array.from(svg.querySelectorAll<SVGPathElement>('.contours path'))
    if(!active||matchMedia('(prefers-reduced-motion: reduce)').matches){
      rings.forEach((ring,i)=>ring.setAttribute('d',initial[i]));return
    }
    let frame=0,prior=0,last=0
    const draw=(time:number)=>{
      if(time-prior>40){
        prior=time
        const amplitude=hearing?levels.mic:audible?levels.speaker:0
        last=.62*last+.38*Math.min(.98,Math.sqrt(amplitude*8))
        rings.forEach((ring,i)=>ring.setAttribute('d',contour(i,time*(thinking?.0028:.00148),last)))
      }
      frame=requestAnimationFrame(draw)
    }
    frame=requestAnimationFrame(draw)
    return ()=>cancelAnimationFrame(frame)
  },[active,audible,hearing,thinking])
  return <svg className={'chorus'+(cover?' cover':'')+(hearing?' hearing':'')} viewBox="0 0 56 56" ref={ref} aria-hidden="true" fill="none">
    <g className="contours" stroke="currentColor" strokeWidth="1.05">
      {initial.map((d,i)=><path key={i} d={d} opacity={.48+.055*i}/>)}
    </g>
    <path d="M28 18Q28 28 37 28Q28 28 28 38Q28 28 19 28Q28 28 28 18Z" fill="var(--spark,#ff794e)" stroke="var(--spark,#ff794e)" strokeWidth="1.8" strokeLinejoin="round"/>
  </svg>
}
