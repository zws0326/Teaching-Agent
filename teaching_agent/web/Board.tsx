import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, BookOpenText, ChevronLeft, PencilLine, Square, X } from 'lucide-react'
import { useField, useStore } from '../../frontend/src/store'
import { clearSelection, reader } from '../../frontend/src/reader'
import { pageOnly } from '../../frontend/src/data'
import { room, rowFor, port, type Row } from './surface'
import { Answer, IconPin } from './Bubble'
import { Text } from './Prose'
import { delivery } from './delivery'
import { Notes } from './Notes'
import { pick,unpick } from './figures'
import { outcome } from './outcome'
import { ask, stop } from './session'
import '../../frontend/src/pages/teacher-board.css'

const labels={
  quote:'问问选中的这句话…',follow:'继续追问…',ask:'输入问题…',
  drawing:'问问图中选中的部分…',
  partName:(name:string)=>`问问「${name}」…`,
  free:'想先聊点什么？',lesson:'从哪里开始讲？',review:'课堂回看',teacher:'老师板书',
  board:'板书',history:'回看',bottom:'回到底部',
}

function Recall({rows}:{rows:Row[]}) {
  const ref=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{if(ref.current)ref.current.scrollTop=ref.current.scrollHeight},[])
  return <div ref={ref} className="ta-history" role="region" aria-label="文字讲解">
    {rows.map(r=><section key={r.id}>
      <h3>{r.question}</h3>
      {r.at.selection && <blockquote>{r.at.selection}</blockquote>}
      {r.answer && <Text value={r.answer} live={r.status==='running'}/>}
      {r.answer && r.status!=='running' && <IconPin id={r.id}/>}
      {r.status==='interrupted' && <span className="ta-end">已停止</span>}
      {(r.status==='failed'||r.status==='partial') && <span className="ta-end">{outcome(r)}</span>}
    </section>)}
  </div>
}

function Composer() {
  const [question,write]=useState('')
  const area=useRef<HTMLTextAreaElement>(null)
  const {current,pending,connected,notice,review,rows}=useStore(room)
  const last=rows.at(-1)
  const quote=useField(reader,'quote')
  const paced=useField(delivery,'writing')
  const {part,figureId}=useStore(pick)
  const picture=part&&room.current.pins.find(p=>p.id===figureId)?.figure
  const diagram=picture && picture.family==='diagram'?picture:undefined
  const edge=diagram?.edges.find(e=>e.id===part)
  const titleOf=(key:string)=>diagram?.nodes.find(n=>n.id===key)?.label
  const name=titleOf(part)||diagram?.groups?.find(g=>g.id===part)?.label||edge?.label||
    (edge && [titleOf(edge.from),titleOf(edge.to)].filter(Boolean).join(' → '))
  const drawing=name?labels.partName(name):labels.drawing
  const active=pending || !!current || (paced && room.current.reply===delivery.current.turn && !room.current.review)
  useLayoutEffect(()=>{if(!matchMedia('(pointer:coarse)').matches)area.current?.focus({preventScroll:true})},[])
  useLayoutEffect(()=>{
    const el=area.current
    if(el) {el.style.height='auto';el.style.height=el.scrollHeight+'px'}
  },[question])
  const submit=()=>{
    if(ask(question)) {write('');area.current?.focus({preventScroll:true})}
  }
  const placeholder=quote ? labels.quote : part ? drawing : room.current.rows.length ? labels.follow : labels.ask
  return <div className="ta-compose">
    {notice && <div className="ta-issue" role="alert">{notice}</div>}
    {!notice && !pending && !review && last?.status==='partial' &&
      <div className="ta-issue ta-outcome" role="status">{outcome(last)}</div>}
    {quote && <div className="ta-quote"><span>{quote}</span><button title="取消引用" aria-label="取消引用" onClick={clearSelection}><X size={17}/></button></div>}
    {name&&question&&<div className="ta-quote"><span>{name}</span><button title="取消点选" aria-label="取消点选" onClick={unpick}><X size={17}/></button></div>}
    <form onSubmit={e=>{e.preventDefault();submit()}}>
      <textarea ref={area} aria-label="输入问题" value={question} onChange={e=>write(e.target.value)} placeholder={placeholder}
        rows={1} maxLength={20000} spellCheck={false} onKeyDown={e=>{
          if (e.key==='Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.nativeEvent.keyCode!==229) {e.preventDefault();submit()}
        }}/>
      {active && <button type="button" aria-label="停止回答" title="停止回答" onClick={stop}><Square size={14} fill="currentColor"/></button>}
      {(!active || question.trim()) && <button aria-label="发送问题" title="发送问题" type="submit" disabled={!connected || pending || !question.trim()}><ArrowUp size={23}/></button>}
    </form>
  </div>
}

function Welcome() {
  const line=pageOnly?labels.free:labels.lesson
  return <div className="ta-welcome">
    <svg aria-hidden="true" viewBox="0 0 188 90" fill="none" stroke="currentColor" strokeLinecap="round">
      <path strokeWidth="1.6" d="M29 70 C63 51 58 84 97 61 S121 37 131 48 S105 86 154 64" strokeDasharray="3 5"/>
      <g transform="rotate(-14 85 40)" strokeWidth="2">
        <path d="M68 52 112 16 Q116 13 119 17 L123 22 Q125 26 121 29 L77 64 59 69Z" fill="var(--surface)"/>
        <path d="M68 52 77 64 M71 56 115 20 M75 60 119 25 M108 20 117 32"/>
        <path d="M64 61 68 66 59 69Z" fill="currentColor"/>
      </g>
      <path d="M43 23v14m-7-7h14M138 17v8m-4-4h8" stroke="var(--stroke)" strokeWidth="2.4"/>
    </svg>
    <p>{line}</p>
  </div>
}

function Desk() {
  const {rows,reply,review,pins,current,notice}=useStore(room)
  const latest=rowFor(reply)
  const visible=latest && (latest.answer || latest.status==='running' || latest.status==='interrupted')
  const [up,back]=useState(false)
  useLayoutEffect(()=>{
    const el=port()
    if(!el) return
    const check=()=>back(el.scrollTop+el.clientHeight+32<el.scrollHeight)
    const resize=new ResizeObserver(check)
    resize.observe(el);check()
    el.addEventListener('scroll',check)
    return ()=>{resize.disconnect();el.removeEventListener('scroll',check)}
  },[pins,review])
  return <>
    <div className="board-heading">
      <h2><PencilLine strokeWidth={1.7}/>{review?labels.review:labels.teacher}</h2>
      <div className="board-actions">
        {!review && pins.length>0 && up && <button title={labels.bottom} aria-label={labels.bottom} onClick={()=>port()?.scrollTo({top:port()!.scrollHeight,behavior:'smooth'})}><ArrowDown size={18}/></button>}
        {rows.length>0 && <button className="read-toggle" onClick={()=>room.update({review:!review})}>
          {review?<ChevronLeft size={19}/>:<BookOpenText size={19}/>}{review?labels.board:labels.history}
        </button>}
      </div>
    </div>
    <div className="ta-field" data-pinned={!!pins.length} data-review={review}>
      <Notes pins={pins}/>
      {review ? <Recall rows={rows}/> : visible && latest ? <Answer row={latest} key={latest.id}/> :
        !pins.length && !current && !notice && <Welcome/>}
    </div>
    <Composer/>
  </>
}

export function TeacherBoard({open}:{open:boolean}) {
  return <aside className="teacher-leaf agent-v2" aria-label="老师板书" aria-hidden={!open} inert={!open}>
    {open && <Desk/>}
  </aside>
}
