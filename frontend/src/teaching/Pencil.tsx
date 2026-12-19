import {useLayoutEffect,useRef} from 'react'
import {penState,stage} from './state'
import './pencil.css'

/** One physical tip for all ink on the lesson surfaces. Coordinates are in
 * CSS pixels, so moving the paper under the pen also moves its point. */
let pencil:SVGSVGElement|null=null
let owner:Element|null=null
let priority=0
let lastFrame=0
let lifted=0,drain=0
let angle=-43
let last={x:0,y:0}
export function touch(ownerEl:Element,x:number,y:number,pressure:number,rank=3){
  const el=pencil
  if(!el||!Number.isFinite(x+y))return
  const now=performance.now()
  if(ownerEl!==owner&&rank<priority&&now-lastFrame<65)return
  if(ownerEl!==owner){
    if(ownerEl.closest('[aria-hidden=true]:not(svg),[data-off]')||getComputedStyle(ownerEl).visibility==='hidden')return
    owner=ownerEl
    priority=rank
    last={x,y}
  }
  clearTimeout(lifted)
  clearTimeout(drain)
  if(!penState.current.busy)penState.update({busy:true})
  const lean=Math.max(-1,Math.min(1,(x-last.x)*.055+(y-last.y)*.012))
  angle+=(-44+lean*6-angle)*.37
  lastFrame=now
  last={x,y}
  const scale=Math.min(1.15,Math.max(.79,innerWidth/1400))*(1+.017*(1-pressure))
  const degrees=x>innerWidth-78&&y>90?angle-83:angle
  el.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) rotate('+degrees.toFixed(2)+'deg) scale('+scale.toFixed(3)+')'
  el.dataset.down=''
}
export function lift(ownerEl:Element){
  if(owner!==ownerEl)return
  priority=0
  owner=null
  clearTimeout(lifted)
  drain=window.setTimeout(()=>{if(!owner&&penState.current.busy)penState.update({busy:false})},174)
  lifted=window.setTimeout(()=>{
    if(pencil&&!owner)delete pencil.dataset.down
  },34)
}
export function followStroke(path:SVGPathElement){
  let raf=0
  const turn=stage.current.turn
  const tick=()=>{
    if(!path.isConnected||turn!==stage.current.turn||path.closest('[data-dry]')||
       document.documentElement.classList.contains('cut-motion')){lift(path);return}
    const style=getComputedStyle(path)
    const u=1-parseFloat(style.strokeDashoffset)
    if(u>=.999||!Number.isFinite(u)||style.animationName==='none'){lift(path);return}
    if(u>=0&&!stage.current.paused&&path.getAttribute('d')&&style.visibility==='visible'){
      const m=path.getScreenCTM()
      if(m){
        const p=path.getPointAtLength(path.getTotalLength()*u).matrixTransform(m)
        touch(path,p.x,p.y,Math.sin(u*Math.PI),2)
      }
    }
    raf=requestAnimationFrame(tick)
  }
  raf=requestAnimationFrame(tick)
  return ()=>{cancelAnimationFrame(raf);lift(path)}
}
export function Pencil(){
  const ref=useRef<SVGSVGElement>(null)
  useLayoutEffect(()=>{
    pencil=ref.current
    return ()=>{clearTimeout(lifted);clearTimeout(drain);pencil=null;owner=null;priority=0;penState.update({busy:false})}
  },[])
  return <svg className="lesson-pencil" ref={ref} aria-hidden="true" viewBox="0 -12 83 24" fill="none" strokeLinejoin="round">
    <g className="wood-case">
      <path d="M0 0L19-7H77Q82-6 82 0Q82 6 77 7H19Z" fill="var(--surface)" stroke="var(--surface)" strokeWidth="4"/>
      <path d="M0 0L20-6.7L25 0L20 6.7Z" fill="#f3c37c" stroke="#975730" strokeWidth="1.1"/>
      <path d="M0 0L19 .4L21 6.1Z" fill="#dc9355"/>
      <path d="M0 0L7-2.4L8-.2L7 2.4Z" fill="#192849"/>
      <path d="M19-6.9H66V6.9H19L20.8 2.2L19 .1L21-3.6Z" fill="#244bb5" stroke="#0b2d85" strokeWidth="1.05"/>
      <path d="M20.4-5.8H65V-2.7H21.1Z" fill="#7295ed"/>
      <path d="M20.9 2.3H65V6H19.9Z" fill="#112f80"/>
      <path d="M22-5.6H62" stroke="#c8d9ff" strokeWidth=".95"/>
      <path d="M69-6.9H76.4Q81-6.6 81 0Q81 6.6 76.4 6.9H69Z" fill="#f36a45" stroke="#9d4028" strokeWidth="1"/>
      <path d="M70-4H78" stroke="#ffd1ab" strokeWidth="1.6"/>
      <path d="M63-7L71-7.3V7.3L63 7Z" fill="#edb85a" stroke="#946025"/>
      <path d="M64-4L70-4" stroke="#fff2cd" strokeWidth="2.3"/>
      <path d="M64 5H70" stroke="#c98934" strokeWidth="2.2"/>
    </g>
  </svg>
}
