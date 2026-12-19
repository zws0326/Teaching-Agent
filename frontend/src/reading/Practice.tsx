import { useState, useId } from 'react'
import { ArrowUpRight, Check, ChevronRight, RotateCcw, MessageCircle } from 'lucide-react'
import { read, review, save, contentKey, type Lesson } from '../data'
import { useField } from '../store'
import { actions,stage } from '../teaching/state'
import { follow } from './Navigation'
import { extension } from '../extension'

type Answer = {text:string;submitted:boolean;key:string}
export function AnswerField({question,rubric,id,showTitle=true}:{question:string;rubric:string;id:string;showTitle?:boolean}) {
  const label=useId()
  const online=useField(stage,'online')
  const key=contentKey(question)
  const [answer,setAnswer]=useState<Answer>(()=>{
    const old=read<Record<string,Answer>>('answers',{})[id]
    return old?.key===key?old:{text:'',submitted:false,key}
  })
  const update=(patch:Partial<Answer>)=>{
    const next={...answer,...patch}
    setAnswer(next)
    save('answers',{...read('answers',{}),[id]:next})
  }
  return <div className="answer" data-private="" data-practice={!answer.submitted?id:undefined}>
    <label className={showTitle?'':'visually-hidden'} htmlFor={label}>{question}</label>
    <textarea id={label} value={answer.text} readOnly={answer.submitted} maxLength={2000} placeholder="写下你的判断和理由…" onChange={e=>update({text:e.target.value})}/>
    {answer.submitted?<div className="rubric">
      <span><Check size={16}/>对照要点</span>
      <p>{rubric}</p>
      <button onClick={()=>update({submitted:false})}><RotateCcw size={14}/>修改回答</button>
    </div>:<div className="review-actions">
      <button className="primary" disabled={!answer.text.trim()} onClick={()=>update({submitted:true})}>对照要点<ChevronRight size={15}/></button>
      {online&&answer.text.trim()&&<button className="consult" disabled={answer.text.trim().length>1400}
        title={answer.text.trim().length>1400?'请把给老师的回答缩短到 1400 字内':'把这份回答发给老师'}
        onClick={()=>actions.sendAnswer(id,answer.text)}><MessageCircle size={16}/>请老师看</button>}
    </div>}
  </div>
}
export function Checkpoint({lesson}:{lesson:Lesson}) {
  const quiz=useField(stage,'quiz')
  if(!lesson.check||!lesson.answer||extension.handlesPractice?.(lesson.id))return null
  if(quiz!==lesson.id)return null
  return <div className="checkpoint" data-quiz={lesson.id}>
    <b>想一想</b><AnswerField question={lesson.check} rubric={lesson.answer} id={lesson.id}/>
  </div>
}
function Question({q,index}:{q:typeof review[number];index:number}) {
  const quiz=useField(stage,'quiz')
  const [open,setOpen]=useState(false)
  const [answered,setAnswered]=useState(()=>Boolean(read<Record<string,Answer>>('answers',{})[q.id]?.submitted))
  const expanded=quiz===q.id || open
  return <div id={q.id} data-target={q.id} className="review-row">
    <button className="review-question" aria-expanded={expanded} onClick={()=>{
      if(quiz===q.id)stage.update({quiz:null})
      setOpen(!expanded)
      setAnswered(Boolean(read<Record<string,Answer>>('answers',{})[q.id]?.submitted))
    }}>
      <span>{answered?<Check size={18}/>:(index+1).toString().padStart(2,'0')}</span>{q.question}<ChevronRight size={19}/>
    </button>
    {expanded&&<><AnswerField question={q.question} rubric={q.rubric} id={q.id}/>
      <button className="read-again" onClick={()=>follow(q.node)}>回看这一节<ArrowUpRight size={15}/></button></>}
    <div data-board-slot=""/>
  </div>
}
export function Review(){
  if(!review.length)return null
  return <section id="review" className="review"><h2>思考题</h2>
    {review.map((q,i)=><Question key={q.id} q={q} index={i}/>)}
  </section>
}
