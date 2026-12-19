import { useId, useLayoutEffect, useRef } from 'react'

type Side='top'|'bottom'|'left'|'right'|'center'
export type Edge={
  id?:string;from:string;to:string;exit?:Side;enter?:Side
  route?:'x'|'y'|'return'|'straight'|'out-left'|'out-right'|'over'|'under'|'feedback'|'right-to-top'
  active?:boolean;soft?:boolean;dashed?:boolean;arrow?:boolean;accent?:'green'|'ink'|'amber'
}
type Point={x:number;y:number}
function anchor(el:Element,parent:DOMRect,side:Side) {
  const box=el.getBoundingClientRect()
  const x=(side==='left'?box.left:side==='right'?box.right:box.left+box.width*.5)-parent.left
  const y=(side==='top'?box.top:side==='bottom'?box.bottom:box.top+box.height*.5)-parent.top
  return {x:Math.round(x*10)/10,y:Math.round(y*10)/10}
}
function route(a:Point,b:Point,r:Edge['route'],width:number,height:number){
  const start='M'+a.x+','+a.y+' '
  const end=b.x+','+b.y
  const x=(a.x+b.x)*.5,y=(a.y+b.y)*.5
  if(r==='straight')return start+'L'+end
  if(r==='right-to-top'){
    const side=width-12,above=b.y-14
    const radius=Math.min(8,Math.max(1,(side-a.x)/2),(side-b.x)/2)
    return start+'H'+(side-radius)+'Q'+side+','+a.y+' '+side+','+(a.y+radius)+
      'V'+(above-radius)+'Q'+side+','+above+' '+(side-radius)+','+above+
      'H'+(b.x+radius)+'Q'+b.x+','+above+' '+b.x+','+(above+radius)+'V'+(b.y-3)
  }
  if(r==='feedback'){
    const edge=width-8,mid=b.y+10
    return start+'H'+(edge-10)+'q10 0 10 -10V'+(mid+9)+'q0 -9 -9 -9H'+(b.x+6)+'q-6 0 -6 -6V'+b.y
  }
  if(r==='return'||r==='out-left'||r==='out-right'){
    const turn=r==='out-left'?8:width-8
    const sign=turn<a.x?-1:1, down=b.y>a.y?1:-1
    const rad=Math.min(15,Math.abs(a.x-turn)*.6,Math.abs(b.x-turn)*.6,Math.abs(a.y-b.y)*.32)
    return start+'H'+(turn-sign*rad)+'Q'+turn+','+a.y+' '+turn+','+(a.y+down*rad)+'V'+(b.y-down*rad)+'Q'+turn+','+b.y+' '+(turn-sign*rad)+','+b.y+'H'+b.x
  }
  if(r==='over'||r==='under'){
    const turn=r==='over'?9:height-9, down=r==='over'?-1:1,sign=b.x>a.x?1:-1
    const rad=Math.min(14,Math.abs(a.y-turn)*.6,Math.abs(b.y-turn)*.6,Math.abs(a.x-b.x)*.3)
    return start+'V'+(turn-down*rad)+'Q'+a.x+','+turn+' '+(a.x+sign*rad)+','+turn+'H'+(b.x-sign*rad)+'Q'+b.x+','+turn+' '+b.x+','+(turn-down*rad)+'V'+b.y
  }
  if(r==='y')return start+'C'+a.x+','+y+' '+b.x+','+y+' '+end
  return start+'C'+x+','+a.y+' '+x+','+b.y+' '+end
}
/**
 * The SVG and all of its endpoints share one local coordinate system.
 * No reference to viewport pixels crosses the WebSocket boundary.
 */
export function Paths({edges,paused=false}:{edges:Edge[];paused?:boolean}){
  const ref=useRef<SVGSVGElement>(null)
  const uid='path'+useId().replace(/[^a-zA-Z0-9]/g,'')
  useLayoutEffect(()=>{
    const svg=ref.current!,parent=svg.parentElement!
    const pins=new Map(Array.from(parent.querySelectorAll<HTMLElement>('[data-pin]')).map(e=>[e.dataset.pin,e]))
    const groups=Array.from(svg.querySelectorAll('g[data-link]'))
    let frame=0,alive=true
    const measure=()=>{
      frame=0
      if(!alive)return
      const rect=svg.getBoundingClientRect()
      const paths=edges.map(edge=>{
        const first=pins.get(edge.from),last=pins.get(edge.to)
        if(!first||!last||!first.getClientRects().length||!last.getClientRects().length)return ''
        const vertical=edge.route==='y'
        const a=anchor(first,rect,edge.exit||(vertical?'bottom':'right'))
        const b=anchor(last,rect,edge.enter||(vertical?'top':'left'))
        return route(a,b,edge.route,rect.width,rect.height)
      })
      paths.forEach((path,i)=>{
        const group=groups[i]
        if(!group || group.getAttribute('data-d')===path)return
        group.setAttribute('data-d',path)
        group.querySelectorAll('path').forEach(el=>el.setAttribute('d',path))
      })
    }
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure)}
    const observer=new ResizeObserver(schedule)
    observer.observe(parent)
    pins.forEach(el=>observer.observe(el))
    document.fonts.ready.then(schedule)
    window.addEventListener('resize',schedule)
    parent.addEventListener('scroll',schedule,true)
    measure()
    return ()=>{alive=false;observer.disconnect();cancelAnimationFrame(frame);window.removeEventListener('resize',schedule);parent.removeEventListener('scroll',schedule,true)}
  },[edges])
  return <svg ref={ref} aria-hidden="true" className={'paths'+(paused?' paused':'')} focusable="false">
    <defs>
      {['idle','green','ink','amber'].map(tone=><marker key={tone} id={uid+tone} markerWidth="8" markerHeight="8" refX="6.6" refY="4" orient="auto" markerUnits="userSpaceOnUse">
        <path d="M1 1 L6.5 4 L1 7" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" className={'tip '+tone}/>
      </marker>)}
    </defs>
    {edges.map(e=><g key={e.id||e.from+'-'+e.to} data-link={e.id||e.from+'-'+e.to}
      className={(e.active?'lit ':'')+(e.soft?'faint ':'')+(e.dashed?'dashed ':'')+(e.accent||'ink')}>
      <path className="wire" fill="none" markerEnd={e.arrow===false?undefined:'url(#'+uid+(e.active?e.accent||'ink':'idle')+')'}/>
      <path className="stroke" fill="none" pathLength="1"/>
      {e.active&&<path className="travel" pathLength="1" fill="none"/>}
    </g>)}
  </svg>
}
