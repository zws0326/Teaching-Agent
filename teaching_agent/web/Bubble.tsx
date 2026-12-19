import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { BookOpen, Check, ChevronsRight, Maximize2, Minimize2, PencilLine, Pin, X } from 'lucide-react'
import { useStore } from '../../frontend/src/store'
import { penState } from '../../frontend/src/teaching/state'
import { room, type Row } from './surface'
import { manual } from './session'
import { delivery, GLYPH, SEED, pauseReading, seeAll, fitCaptions, type Activity } from './delivery'
import {captionSpace} from './captions'
import { usePlacement } from './placement'
import { Text,CaptionLine } from './Prose'
import './bubble.css'

const words={
  pin:'固定到板书',pending:'回答结束后固定，点击取消',pinned:'在板上查看',
  fast:'立即看全文',max:'展开讲解',min:'还原讲解',close:'收起回答',
  thinking:'让我想想…',longWait:['这个问题还需要一会儿，','请稍等。'],fail:'这步没有完成',to:'翻到第 ',page:' 页',
}
const verbs:Record<string,string>={
  circle:'圈出重点',underline:'画下划线',highlight:'标记重点',point:'指向课文',connect:'关联板书与课文',
  clearMarks:'擦除标注',demonstrate:'演示课件',
  diagram:'绘制示意图',plot:'绘制图表',drawing:'查阅图例',
  observe:'查看课堂',navigate:'翻页',pin:'固定讲解',move:'移动板书',
  show:'定位笔记',remove:'擦除板书',clear:'清空板书',write:'书写板书',edit:'修改板书',
}
function Action({event}:{event:Activity}) {
  const pen=useStore(penState)
  const marking=['write','edit'].includes(event.verb)
  const confirmed=marking && pen.busy ? undefined : event.ok
  const label=event.page ? words.to+event.page+words.page : verbs[event.verb]
  const Icon=confirmed===true?Check:confirmed===false?X:event.page?BookOpen:PencilLine
  return <span key={event.key} role="status" className="ta-action" data-confirmed={confirmed}>
    <Icon size={17}/>{confirmed===false?words.fail:label}
  </span>
}

export function IconPin({id}:{id:string}) {
  const pinned=room.current.pins.some(p=>p.id===id)
  const pending=delivery.current.pendingPin && room.current.current===id
  const label=pinned?words.pinned:pending?words.pending:words.pin
  return <button className="ta-pin" aria-label={label} aria-pressed={pending||pinned} title={label}
    onClick={()=>manual({action:pinned?'show':'pin',id})}>
    {pinned||pending?<Check size={17}/>:<Pin size={17}/>}
  </button>
}

type Play=Pick<typeof delivery.current,'lines'|'phase'|'stopped'>

function Caption({play}:{play:Play}) {
  const ref=useRef<HTMLDivElement>(null)
  const seeded=play.phase==='seed'
  const atRest=play.phase==='rest'||play.phase==='wipe'||play.stopped
  useLayoutEffect(()=>{
    const el=ref.current!
    if(seeded)return
    const rows=el.querySelectorAll<HTMLElement>('.ta-clause')
    const last=rows[rows.length-1]
    if(!last)return
    const measure=()=>{
      const em=parseFloat(getComputedStyle(el).fontSize)
      const widest=Math.max(...Array.from(rows,r=>r.getBoundingClientRect().width))
      const end=last.getBoundingClientRect().width
      const detach=end+em*.58>widest
      const width=Math.max(widest+em*1.62, end+em*(atRest?1.62:2.18))
      el.dataset.detach=String(detach)
      el.style.setProperty('--paper-w',width+'px')
      el.style.setProperty('--paper-h',el.offsetHeight+'px')
      el.style.setProperty('--tip-x',end+em*1.37+'px')
      el.style.setProperty('--tip-y',(last.offsetTop+last.offsetHeight/2)+'px')
    }
    measure()
    const observer=new ResizeObserver(measure)
    observer.observe(el)
    return ()=>observer.disconnect()
  },[play.lines,seeded,atRest])
  return <div ref={ref} className="ta-caption" data-seed={seeded} data-rest={atRest}>
    <div className="ta-skin" aria-hidden="true"/>
    <div className="ta-prose ta-fragment">
      {play.lines.map((pieces,i)=><CaptionLine key={i} pieces={pieces}/>)}
    </div>
    <span className="ta-tip" key={play.lines.length} aria-hidden="true"/>
  </div>
}

// This temporary cue has no turn, page or entry in the transcript.
function Thinking() {
  const [extra,setExtra]=useState(false)
  const [count,setCount]=useState(0)
  useLayoutEffect(()=>{
    const timer=window.setTimeout(()=>setExtra(true),10000)
    return ()=>clearTimeout(timer)
  },[])
  const lines=extra?[words.thinking,...words.longWait]:[words.thinking]
  const size=lines.join('').length
  useLayoutEffect(()=>{
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){setCount(size);return}
    const offset=extra?words.thinking.length:0
    const start=performance.now()+(extra?0:SEED)
    let frame=requestAnimationFrame(reveal)
    function reveal(now:number) {
      const n=Math.max(offset,Math.min(size,offset+1+Math.floor((now-start)/GLYPH)))
      if(n)setCount(n)
      if(n<size)frame=requestAnimationFrame(reveal)
    }
    return ()=>cancelAnimationFrame(frame)
  },[size,extra])
  const phase=count===size?'rest':count?'flow':'seed'
  let left=count
  const visible=lines.map(line=>{const s=line.slice(0,left);left-=s.length;return s}).filter(Boolean)
  return <div className="ta-wait" role="status" aria-label={lines.join('')}>
    <Caption play={{phase,lines:visible.map(value=>[{value,style:{}}]),stopped:false}}/>
  </div>
}

function FullText({value,live}:{value:string;live:boolean}) {
  return <div className="ta-balloon"><div className="ta-words" tabIndex={0}><Text value={value} live={live}/></div></div>
}

export function Answer({row}:{row:Row}) {
  const play=useStore(delivery)
  const live=row.id===play.turn
  const compact=live && !play.instant
  const action=live && play.activity
  const stopped=live && play.stopped
  const [full,expand]=useState(false)
  const shell=useRef<HTMLElement>(null)
  const onBoard=room.current.pins.length>0
  const label=compact?words.fast:full?words.min:words.max
  const show=compact?play.lines.length>0:!!row.answer
  const forming=compact && play.phase==='seed' && !stopped
  useLayoutEffect(()=>{
    const el=shell.current,field=el?.parentElement
    if(!el||!field||!compact)return
    const fit=()=>fitCaptions(captionSpace(field,parseFloat(getComputedStyle(el).fontSize)))
    fit()
    const observer=new ResizeObserver(fit)
    observer.observe(field)
    return ()=>observer.disconnect()
  },[compact,onBoard])
  usePlacement(shell,room.current.pins,full,!compact && show)
  useLayoutEffect(()=>{
    if(compact && play.phase==='gone' && !stopped && room.current.reply===row.id)room.update({reply:''})
  },[compact,play.phase,stopped,row.id])
  useLayoutEffect(()=>{
    const el=shell.current
    const sync=()=>{
      const sel=document.getSelection()
      pauseReading(!!el && (el.matches(':hover,:focus-within') || !!(sel && !sel.isCollapsed && el.contains(sel.anchorNode))))
    }
    document.addEventListener('selectionchange',sync)
    return ()=>{pauseReading(false); document.removeEventListener('selectionchange',sync)}
  },[])
  const disclose=()=>{
    if(compact)seeAll()
    if(onBoard)expand(!full)
  }
  let content:ReactNode
  if(forming || show)content=<div className="ta-message" data-compact={compact}
    data-wipe={compact && play.phase==='wipe'} key={compact?play.page:'all'}
    onMouseEnter={()=>pauseReading(true)}
    onMouseLeave={()=>{if(!shell.current?.matches(':focus-within') && document.getSelection()?.isCollapsed)pauseReading(false)}}
    onClick={e=>{
      if(compact && !(e.target as HTMLElement).closest('button,a') && document.getSelection()?.isCollapsed)disclose()
    }}>
    {compact?<Caption play={play}/>:<FullText value={row.answer} live={row.status==='running'}/>}
    {show && <IconPin id={row.id}/>}
    {show && <div className="ta-controls">
      {(compact || onBoard) && <button title={label} aria-label={label} onClick={disclose}>
        {compact?<ChevronsRight size={18}/>:full?<Minimize2 size={16}/>:<Maximize2 size={16}/>}
      </button>}
      <button aria-label={words.close} title={words.close} onClick={()=>room.update({reply:''})}><X size={17}/></button>
    </div>}
  </div>
  return <section ref={shell} className="ta-answer" aria-label="当前讲解" data-answer={row.id}
    data-animating={live&&play.writing} data-status={row.status} data-full={full}
    onMouseLeave={()=>{if(!shell.current?.matches(':focus-within') && document.getSelection()?.isCollapsed)pauseReading(false)}}
    onFocus={()=>pauseReading(true)} onBlur={()=>pauseReading(false)}>
    {live && play.waiting && !action && <Thinking/>}
    {content}
    {action && <Action event={action}/>}
    {stopped && row.status!=='failed' && row.status!=='partial' && <span className="ta-end">已停止</span>}
  </section>
}
