import { useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronUp, CornerDownRight, HelpCircle } from 'lucide-react'
import { Frontispiece } from './Frontispiece'
import {paged} from '../pages/catalogue'
import { actions,stage } from '../teaching/state'
import { clearSelection, dockTop, move, reader, selectTarget } from '../reader'
import './first-question.css'

/** The student's statement is fixed. A thread joins it to the exact test the
 * shop applies. Use rectangles so the connection survives a change of font. */
function Correspondence({known}:{known:boolean}){
  const ref=useRef<SVGSVGElement>(null)
  useLayoutEffect(()=>{
    const svg=ref.current!,root=svg.parentElement!
    const from=root.querySelector<HTMLElement>('.shop-quote em')!
    const to=root.querySelector<HTMLElement>('[aria-pressed=true]')!
    const measure=()=>{
      const area=svg.getBoundingClientRect(),a=from.getBoundingClientRect(),b=to.getBoundingClientRect()
      const x=a.left+a.width/2-area.left,y=a.bottom-area.top+3
      const ex=b.left+b.width/2-area.left,ey=b.top-area.top-3
      if(ey-y<21){svg.style.visibility='hidden';return}
      svg.style.visibility=''
      const h=(ey-y)*.58
      const midX=(x+ex)/2,midY=(y+ey)/2
      const path=svg.querySelector('path')!
      path.setAttribute('d',`M${x} ${y} C${x} ${y+h} ${ex} ${ey-h} ${ex} ${ey}`)
      svg.querySelector('.match-sign')!.setAttribute('transform',`translate(${midX} ${midY})`)
      svg.querySelector('.match-end')!.setAttribute('transform',`translate(${ex} ${ey})`)
    }
    const resize=new ResizeObserver(measure)
    for(const el of [root,from,to])resize.observe(el)
    measure()
    return ()=>resize.disconnect()
  },[known])
  return <svg ref={ref} className="word-match" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
    <path className="match-line" pathLength="1"/>
    <g className="match-end"><path d="M-3 -3L0 0L3 -3"/></g>
    <g className="match-sign"><g>
      <circle r="9" fill="var(--surface)" strokeWidth="1.35"/>
      {known?<path d="M-4 0L-1.2 3L4.8 -3"/>:<path d="M-2.6 -2Q-2.1 -5 1 -4Q4 -3 2 -1L0 .8V1.5M0 4V4.1"/>}
    </g></g>
  </svg>
}

/** A counterfactual. The customer's words never change. Only the retrieved clause does. */
export function FirstQuestion(){
  const [show,setShow]=useState(paged())
  const [unboxed,setUnboxed]=useState(false)
  const card=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    if(show&&card.current){
      const end=card.current.getBoundingClientRect().bottom
      const hidden=end+28-dockTop()
      if(hidden>0&&hidden<card.current.offsetHeight+120)move(scrollY+hidden,345)
    }
  },[show])
  useLayoutEffect(()=>{actions.sendState()},[show,unboxed])
  const choose=(next:boolean)=>{
    if(next===unboxed)return
    if(stage.current.timed||stage.current.target)actions.stop()
    selectTarget('loop.context')
    setUnboxed(next)
  }
  return <>
    <button className="open-parcel" data-reading-control="" aria-expanded={show} aria-controls={show?'shop-example':undefined}
      onPointerMove={e=>{
        if(matchMedia('(prefers-reduced-motion:reduce)').matches)return
        const rect=e.currentTarget.getBoundingClientRect()
        e.currentTarget.style.setProperty('--mx',((e.clientX-rect.left)/rect.width-.5)*13+'px')
        e.currentTarget.style.setProperty('--my',((e.clientY-rect.top)/rect.height-.5)*13+'px')
      }}
      onPointerLeave={e=>{e.currentTarget.style.removeProperty('--mx');e.currentTarget.style.removeProperty('--my')}}
      aria-label={show?'收起店规对照':'换一条店规试试'} onClick={()=>{
        if(show&&reader.current.selected==='loop.context'&&!reader.current.quote)clearSelection()
        setShow(!show)
      }}>
      <div className="parcel-print" aria-hidden="true">
        <div className="parcel-paper"/>
        <Frontispiece/>
        <div className="store-ticket"><i/><strong>退货条款</strong>
          <div>耳机<em key={String(unboxed)}>{unboxed?'拆封':'激活'}</em>后</div><div>不支持退货</div>
          <b/>
        </div>
      </div>
      <span>{show?'收起对照':'换一条店规试试'}{show?<ChevronUp size={14}/>:<ChevronDown size={14}/>}</span>
    </button>
    {show&&<div id="shop-example" ref={card} className="shop-example" data-rule={unboxed?'open':'activate'} data-inspect="" data-target="loop.context" aria-label={unboxed?'店规要求核对拆封':'店规要求核对激活'}>
      <div className="shop-quote"><span>你说</span><p>耳机已经<em>拆封</em>了，能退吗？</p></div>
      <Correspondence known={unboxed} key={String(unboxed)}/>
      <div className="shop-rule">
        <span>假设店规</span>
        <div>耳机
          <div role="group" aria-label="切换店规条件" data-reading-controls="">
            {['激活','拆封'].map((term,i)=><button key={term} aria-pressed={unboxed===Boolean(i)}
              onClick={()=>choose(Boolean(i))}><span data-mark-box={unboxed===Boolean(i)?'':undefined}>{term}</span></button>)}
          </div>
          后不支持退货。
        </div>
      </div>
      <div role="status" aria-live="polite" className="shop-inference">
        <span>助手</span>
        <div key={String(unboxed)}>
          <p>{unboxed?'按这条规定，耳机拆封后就不能退了。':'还要确认一下，你的耳机激活过吗？'}</p>
          <small>{unboxed?<><Check size={16}/>店规问的正是「拆封」，信息齐了。</>:<><HelpCircle size={16}/>拆封后不一定激活，还缺一条信息。</>}</small>
        </div>
      </div>
      {!paged()&&<button className="ask-policy" onClick={()=>{selectTarget('loop.context');actions.ask(unboxed?
        '假设店规是耳机拆封后不能退，我已经说拆封了，为什么这次不必追问是否激活？':
        '店规说耳机激活后不能退，我只说已经拆封，为什么还需要追问？',false,unboxed?'为什么这次能直接回答？':'为什么还需要追问？')}}>
        追问老师<CornerDownRight size={14}/>
      </button>}
      <div data-board-slot=""/>
    </div>}
  </>
}
