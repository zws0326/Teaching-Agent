import {memo, useLayoutEffect, useRef, type CSSProperties, type PointerEvent} from 'react'
import {GripVertical, PinOff, Eraser} from 'lucide-react'
import {stage} from '../../frontend/src/teaching/state'
import {Writing, inkDuration} from '../../frontend/src/teaching/Writing'
import {manual} from './session'
import {room, rowFor, byId, port, type Pin as Note} from './surface'
import {linesOf, lineId} from './layout'
import {Text} from './Prose'
import {Illustration} from './Illustration'
import './notes.css'

function drag(e:PointerEvent<HTMLButtonElement>,note:Note) {
  const area=port()
  const paper=byId(note.id)
  if (!area || !paper || e.button!==0) return
  e.preventDefault()
  const handle=e.currentTarget, start=e.clientX, top=e.clientY, offset=area.scrollTop
  const rect=area.getBoundingClientRect()
  const origin=paper.getBoundingClientRect()
  handle.setPointerCapture(e.pointerId)
  function move(p:globalThis.PointerEvent) {
    if (!area || !paper) return
    if (p.clientY<rect.top+24) area.scrollTop-=14
    if (p.clientY>rect.bottom-24) area.scrollTop+=14
    paper.style.transform='translate('+(p.clientX-start)+'px,'+(p.clientY-top+area.scrollTop-offset)+'px)'
    paper.dataset.dragging='true'
  }
  function finish(p:globalThis.PointerEvent) {
    handle.removeEventListener('pointermove',move)
    handle.removeEventListener('pointerup',finish)
    handle.removeEventListener('pointercancel',finish)
    handle.removeEventListener('lostpointercapture',finish)
    if (!area || !paper) return
    delete paper.dataset.dragging
    paper.style.transform=''
    if (p.type!=='pointerup' || Math.abs(p.clientX-start)+Math.abs(p.clientY-top)<4) return
    const x=origin.x+origin.width/2+p.clientX-start-rect.left-rect.width/2
    const side=Math.abs(p.clientX-start)<10 ? note.side : x < -14 ? 'left' : x > 14 ? 'right' : 'center'
    const before=Array.from(area.querySelectorAll<HTMLElement>('[data-note-id]')).find(el=>{
      const b=el.getBoundingClientRect()
      return el!==paper && p.clientY<b.top+b.height/2
    })?.dataset.noteId || 'end'
    manual({action:'move',id:note.id,side,before:Math.abs(p.clientY-top)<18 ? undefined : before})
  }
  handle.addEventListener('pointermove',move)
  handle.addEventListener('pointerup',finish)
  handle.addEventListener('pointercancel',finish)
  handle.addEventListener('lostpointercapture',finish)
}


const erase='擦除这条板书'
const unpin='取消固定'
const help='从板上移除，保留在回看里'
const levelIndex={top:0,middle:1,bottom:2}

function keyboard(e:React.KeyboardEvent,note:Note) {
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return
  e.preventDefault()
  e.stopPropagation()
  const pins=room.current.pins, i=pins.indexOf(note)
  const before=e.key==='ArrowUp'?pins[i-1]?.id:e.key==='ArrowDown'?pins[i+2]?.id || 'end':undefined
  const side=e.key==='ArrowLeft'?'left':e.key==='ArrowRight'?'right':undefined
  manual({action:'move',id:note.id,before,side})
  byId(note.id)?.scrollIntoView({block:'nearest'})
}

function Ink({note,delay,duration}:{note:Note;delay?:number;duration?:number}) {
  const value=note.text!
  return <div className="ta-ink-body" data-color={note.color || 'blue'} data-mark={note.mark}>
    {delay!==undefined ? <Writing value={value} delay={delay} duration={duration}/> :
      <span className="writing">{value}</span>}
    {note.mark && note.mark!=='none' && <svg aria-hidden="true" viewBox="0 0 200 80" preserveAspectRatio="none"
      data-color={note.markColor || 'orange'} style={{animationDelay:((delay||0)+(duration||0))+'ms'}}>
      <path pathLength="1" d={note.mark==='underline'?'M7 72 Q82 63 192 70 Q117 68 24 75':
        'M74 5 C37 4 5 13 4 40 C2 67 63 78 128 74 C174 71 199 57 196 34 C193 12 142 0 62 7'}/>
    </svg>}
  </div>
}

function Piece({note,delay,duration}:{note:Note;delay?:number;duration?:number}) {
  const ink=note.text!==undefined
  const mark=ink || !!note.figure
  return <section data-note-id={note.id} data-side={note.side} data-ink={ink||undefined} data-figure={note.figure?.family}>
    <button className="ta-grip" title="拖动笔记，也可使用方向键" aria-label="移动笔记"
      onPointerDown={e=>drag(e,note)} onKeyDown={e=>keyboard(e,note)}><GripVertical size={19}/></button>
    {note.figure?<Illustration id={note.id} figure={note.figure}/>:ink?<Ink note={note} delay={delay} duration={duration}/>:<Text value={rowFor(note.id)?.answer || ''}/>}
    <button className="ta-unpin" title={mark?erase:help} aria-label={mark?erase:unpin}
      onClick={()=>manual({action:'remove',id:note.id})}>
      {mark?<Eraser size={16}/>:<PinOff size={16}/>}
    </button>
  </section>
}

// The entire batch is placed before painting. One pen then travels from
// piece to piece. Old ink and manual moves never replay a writing animation.
function strokes(pins:Note[]) {
  const change=room.current.change
  const times=new Map<string,{delay:number;duration:number}>()
  if(!stage.current.turn || !change || !['write','edit'].includes(change.action))return times
  const jobs=change.ids.map(id=>pins.find(p=>p.id===id)).filter((p):p is Note=>!!p?.text)
  const durations=jobs.map(p=>inkDuration(p.text!))
  const scale=Math.min(1,4700/Math.max(1,durations.reduce((a,b)=>a+b,0)))
  let delay=0
  jobs.forEach((item,i)=>{
    const duration=durations[i]*scale
    times.set(item.id,{duration,delay})
    delay+=duration+55
  })
  return times
}

export const Notes=memo(function Notes({pins}:{pins:Note[]}) {
  const area=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const sheet=area.current!
    const pen=document.querySelector<HTMLElement>('.ta-pen-window')
    if(!pen)return
    const place=()=>{
      const r=sheet.getBoundingClientRect()
      pen.style.clipPath='inset('+[r.top-8,innerWidth-r.right-20,innerHeight-r.bottom-5,r.left-15].map(v=>v+'px').join(' ')+')'
    }
    const observer=new ResizeObserver(place)
    observer.observe(sheet);place()
    return ()=>observer.disconnect()
  },[])
  const groups=linesOf(pins)
  const times=strokes(pins)
  const hasInk=pins.some(item=>item.text!==undefined || !!item.figure)
  return <div ref={area} className="ta-notes" data-notes="" data-sheet={hasInk} role="region" aria-label="板书内容" tabIndex={0}>
    {groups.map((group,i)=>{
      const level=group[0].level
      const prev=groups[i-1]?.[0].level
      const gap=level ? Math.max(0,levelIndex[level]-(prev ? levelIndex[prev]+1 : i ? levelIndex[level] : 0)) : 0
      const style={'--columns':group.length,'--gap':gap} as CSSProperties
      return <div key={lineId(group[0])} className="ta-line" data-level={level} data-shared={group.length>1} style={style}>
        {group.map(note=><Piece key={note.id} note={note} {...times.get(note.id)}/>)}
      </div>
    })}
  </div>
})
