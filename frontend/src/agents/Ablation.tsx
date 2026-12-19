import { Paths } from '../reading/Paths'
import { useState, useRef, useLayoutEffect, type PointerEvent } from 'react'
import { ArrowRight, BadgeCheck, Check, ChevronDown, ChevronUp, CopyMinus, FileCheck2, FileMinus2, GripVertical, RefreshCcw, SendHorizontal, Wrench } from 'lucide-react'
import type { Scene,SceneProps } from '../extension'
import { actions,stage } from '../teaching/state'
import { useField } from '../store'
import { experimentState,lab,formatInt,money } from './lab'
import './ablation.css'
import './slips.css'

const titles:Record<string,string>={
  'exp.full':'完整输入','exp.reason':'去掉历史推理','exp.def':'去掉工具定义',
  'exp.result':'去掉工具结果','exp.history':'去掉全部历史'
}
const teaching:Record<string,string>={
  'exp.full':'请求与返回金额配对，下一轮能拿着金额求和。',
  'exp.reason':'上轮怎么想的被拿掉了。请求和数字还在，可以重新推算。',
  'exp.def':'系统不再提供工具。连第一笔请求都发不出。',
  'exp.result':'看得见请求，读不到美元金额。缺的这一项从哪里补？',
  'exp.history':'请求和回执一起消失。下一轮连已查过哪一笔都不知道。'
}
const prediction:Record<string,string>={
  'exp.full':'输入完整时，三张回执已经给出了要求和的数。',
  'exp.reason':'只移除历史推理，仍能重新推理。先检查记录里的金额是否还在。',
  'exp.def':'缺少工具定义，连第一次换汇请求都没有发出去。',
  'exp.result':'这次请求还在，结果却不在。重查能得到一条新回执，但下一轮又看不到它。',
  'exp.history':'工具仍可使用，但上一轮留下的进度全丢了。每轮都像从头开始。'
}
const options=['完成汇总','报告缺少工具','重复调用直到上限']
function BarCount({value,max,tool=false}:{value:number;max:number;tool?:boolean}){
  return <span className={'count'+(tool?' tools':'')}>
    <i aria-hidden="true"><em style={{width:(value/max*100)+'%'}}/></i>{value}
  </span>
}
function RunTable({selected,other}:{selected:string;other:string|null}){
  const maximum=Math.max(...lab.runs.map(r=>r.toolCount))
  return <div className="run-sheet">
    <header><strong>{lab.model}</strong><span>{lab.date.replaceAll('-','.')}</span><span>每组至多 {lab.maxRounds} 轮</span></header>
    <table>
      <thead><tr><th scope="col">输入条件</th><th scope="col">模型轮数</th><th scope="col">工具调用</th><th scope="col">结果</th></tr></thead>
      <tbody>
        {lab.runs.map(r=><tr key={r.id} className={selected===r.id?'picked':other===r.id?'versus':''}>
          <th scope="row"><button onClick={()=>actions.choose(r.id)}>{titles[r.id]||r.condition}</button></th>
          <td><BarCount value={r.roundCount} max={lab.maxRounds}/></td>
          <td><BarCount value={r.toolCount} max={maximum} tool/></td>
          <td>{r.outcome}</td>
        </tr>)}
      </tbody>
    </table>
  </div>
}
function Challenge({condition}:{condition:string}){
  const [answers,setAnswers]=useState<Record<string,number>>({})
  const expanded=useField(experimentState,'expandRuns')
  const current=lab.runs.find(run=>run.id===condition)!
  const other=useField(stage,'compare')
  const answered=answers[condition]
  const right=current.outcome==='完成'?0:current.toolCount===0?1:2
  const [hint,setHint]=useState(false)
  const guess=(i:number)=>{
    if(stage.current.timed)actions.stop()
    setAnswers({...answers,[condition]:i})
    experimentState.update({expandRuns:true})
    setHint(false)
  }
  const open=expanded||!!other&&other.startsWith('exp.')
  return <div className="micro-test ablation-challenge">
    {condition!=='exp.full'&&<>
      <p className="guess-title">在教材这次运行中，{titles[condition]}会怎样？</p>
      <div className="test-options">
        {options.map((option,i)=><button key={option} aria-pressed={answered===i} onClick={()=>guess(i)}>{option}</button>)}
      </div>
      {answered!=null&&<p role="status" className={'feedback'+(right===answered?' correct':'')}>
        {right===answered?<><Check size={17}/>判断正确。</>:'再看这一列。'}{prediction[condition]}这次用了 {current.roundCount} 轮，调用工具 {current.toolCount} 次。
      </p>}
    </>}
    <button className="experiment-toggle" aria-expanded={open} onClick={()=>{
      if(other)actions.clear()
      if(!open&&condition!=='exp.full'&&answered==null&&!hint){setHint(true);return}
      experimentState.update({expandRuns:!open})
      setHint(false)
    }}>
      {open?'收起教材记录':hint?'直接看教材记录':'查看教材的五组记录'}{open?<ChevronUp size={16}/>:<ChevronDown size={16}/>}
    </button>
    {hint&&!open&&<span className="hint">可以先猜一次，再对照结果。</span>}
    {open&&<RunTable selected={condition} other={other}/>}
  </div>
}

function Ablation({active,compare,paused}:SceneProps){
  const condition=useField(experimentState,'condition')
  const compareRun=!!compare&&compare.startsWith('exp.')
  const row=lab.inputs.find(r=>r.currency==='EUR')!
  const amount=money(row.usd)
  const pairId=row.callId
  const missingDef=condition==='exp.def'
  const noCalls=condition==='exp.history'||missingDef
  const noResult=noCalls||condition==='exp.result'
  const showing=active?.startsWith('exp.')||active?.startsWith('ctx.')
  const selectedRun=lab.runs.find(r=>r.id===condition)!
  const place=useRef<HTMLDivElement>(null),tray=useRef<HTMLDivElement>(null)
  const resultOutside=condition==='exp.result'||condition==='exp.history'
  const drag=useRef<{start:number;id:number;startOffset:number;limit:number;dy:number;moving:boolean}|null>(null)
  const clicked=useRef(false)
  function grab(e:PointerEvent<HTMLButtonElement>){
    if(e.button!==0||!e.isPrimary||missingDef||condition==='exp.history')return
    clicked.current=false
    const card=e.currentTarget
    const top=place.current!.getBoundingClientRect().top
    const startOffset=resultOutside?card.getBoundingClientRect().top-top:0
    const limit=startOffset||card.closest('.context-slip')!.getBoundingClientRect().bottom-top+19
    drag.current={start:e.clientY,id:e.pointerId,startOffset,limit,dy:0,moving:false}
    card.setPointerCapture(e.pointerId)
  }
  function move(e:PointerEvent<HTMLButtonElement>){
    const d=drag.current
    if(!d||d.id!==e.pointerId)return
    const card=e.currentTarget
    const dy=e.clientY-d.start
    if(Math.abs(dy)<4&&!d.moving)return
    if(!d.moving&&stage.current.timed)actions.pause()
    d.moving=true
    d.dy=dy
    const offset=Math.min(Math.max(0,d.startOffset+dy),d.limit)
    card.dataset.dragging=''
    card.style.transform='translateY('+offset+'px) rotate('+Math.min(4,Math.max(-4,dy*.042))+'deg)'
    place.current!.dataset.pulling=String(resultOutside?dy<-36:dy>36)
  }
  function drop(e:PointerEvent<HTMLButtonElement>,cancel=false){
    const d=drag.current
    if(!d||d.id!==e.pointerId)return
    const card=e.currentTarget
    const moved=resultOutside?d.dy<-36:d.dy>36
    drag.current=null
    if(card.hasPointerCapture(e.pointerId))card.releasePointerCapture(e.pointerId)
    clicked.current=d.moving
    delete card.dataset.dragging
    delete place.current!.dataset.pulling
    card.style.removeProperty('transform')
    if(!cancel&&d.moving&&moved)actions.choose(resultOutside?'exp.full':'exp.result')
  }
  useLayoutEffect(()=>{
    const card=place.current!
    const measure=()=>{
      const delta=tray.current?tray.current.getBoundingClientRect().top-card.getBoundingClientRect().top:0
      card.style.setProperty('--offset',(delta+10)+'px')
    }
    measure()
    const resize=new ResizeObserver(measure)
    resize.observe(card.closest('.ablation')!)
    return ()=>resize.disconnect()
  },[resultOutside])
  return <>
    <div className="ablation drawing" data-stage="" data-condition={condition}>
      <div className="ablation-choices" role="group" aria-label="这一次移除什么">
        {lab.runs.map(r=><button key={r.id} data-target={r.id} data-primary="" aria-pressed={r.id===condition} onClick={()=>actions.choose(r.id)}>
          {titles[r.id]||r.condition}
        </button>)}
      </div>
      <div className="context-slip">
        <div className="slip-head">
          <b>下一轮的输入</b><span>第二季度 · 消息对照</span>
          <button className="revise" onClick={()=>actions.choose(noResult?'exp.full':'exp.result')}>
            {noResult?<RefreshCcw size={15}/>:<CopyMinus size={15}/>}{noResult?'恢复完整输入':'拿掉工具结果'}
          </button>
        </div>
        <button className={'tool-row changed'+(missingDef?' absent':'')} data-target="ctx.def" onClick={()=>actions.choose('ctx.def')}>
          <Wrench size={16}/><b>工具定义</b><span>{missingDef?'未提供换汇工具':'给定金额和币种，换算成美元'}</span>
        </button>
        <div className="receipts-map">
          <Paths paused={paused} edges={[
            {from:'call',to:'result',active:!noResult&&(showing||false),accent:'green',dashed:noResult,arrow:!noResult},
            ...(condition==='exp.result'?[{from:'result',to:'call',route:'under' as const,exit:'bottom' as const,enter:'bottom' as const,active:true,accent:'amber' as const}]:[])
          ]}/>
          <button data-target="ctx.call" data-pin="call" data-primary="" className={'slip-card changed'+(noCalls?' absent':'')} onClick={()=>actions.choose('ctx.call')}>
            <span><SendHorizontal size={17}/>调用记录</span>
            {noCalls?<><b>{missingDef?'未发出请求':'请求已移除'}</b><small>没有调用编号</small></>:
              <><b><span data-mark-box="">{formatInt(row.amount)} EUR</span></b><small>请求换成美元</small></>}
          </button>
          <div className="slip-link">{noCalls?'未配对':noResult?'缺回执':'同一编号'}</div>
          <div className="receipt-place" ref={place}>
            <div className={'receipt-space'+(noResult?' missing-space':'')} data-pin="result">
              {!noResult&&<div className="paper-imprint" aria-hidden="true"><span>少了哪个数？</span></div>}
              {noResult&&<button className="empty-ticket" data-evidence={condition==='exp.result'?'exp.result':undefined} onClick={()=>actions.choose('exp.full')}>
                <span><FileMinus2 size={17}/>工具结果</span>
                <b className="hole">{missingDef?'未生成回执':'返回金额已移除'}</b>
                <small>{missingDef?'没有发出请求':'这里缺少可用的美元数'}</small>
              </button>}
            </div>
            <button className={'slip-card receipt-ticket'+(resultOutside?' parked':'')+(missingDef?' absent':'')} data-target="ctx.result" data-primary=""
              data-evidence={condition==='exp.result'?'exp.full':undefined}
              onPointerDown={grab} onPointerMove={move} onPointerUp={e=>drop(e)} onPointerCancel={e=>drop(e,true)} onLostPointerCapture={e=>drop(e,true)}
              onClick={e=>{if(e.detail&&clicked.current){clicked.current=false;return}actions.choose(noResult?'exp.full':'ctx.result')}}
              aria-label={noResult?'放回返回金额':'查看工具结果'} title={resultOutside?'点一下或向上拖回':'向下拖出这张回执'}>
              {condition!=='exp.history'&&<GripVertical className="card-grip" size={18}/>}
              <span><FileCheck2 size={17}/>{noResult?'原记录 · 本轮不可见':'工具结果'}</span>
              <b data-mark-box="">{amount} USD</b><small>{noResult?'放回回执':'可以加入求和式'}</small>
            </button>
          </div>
        </div>
        <div className={'call-match'+(noResult?' missing':'')}>
          <span>{noCalls?(missingDef?'无法调用工具':'没有查询进度'):noResult?'已发出请求，缺少同一编号的回执':<><BadgeCheck size={16}/>请求与回执已配对</>}</span>
          {!noCalls&&<code>{pairId}</code>}
        </div>
      </div>
      {resultOutside&&<div className="ticket-tray" ref={tray}>
        <div><b>移出本轮</b><span>{condition==='exp.history'?'请求和金额都没有进入下一轮。':'拿走的是金额，原请求仍在。'}</span></div>
      </div>}
      <div className="ablation-outcome">
        <span>{teaching[condition]}</span>
        {showing&&compareRun&&<b>{lab.model} · {selectedRun.roundCount} 轮，{selectedRun.toolCount} 次调用</b>}
      </div>
    </div>
    <Challenge condition={condition}/>
  </>
}
export const ablation:Scene={
  question:'它明明已经查过了，为什么还要再查？',
  Render:Ablation,targets:['ctx.def','ctx.call','ctx.result'],
  action:'逐项拿掉信息',intro:'把一笔请求和它的回执分开放。',
  steps:[
    {id:'exp.full',label:'完整输入',caption:'先看完整输入。第二季度发出换汇请求，回执给出了可以相加的美元金额。'},
    {id:'exp.result',label:'拿掉工具结果',caption:'看右边。美元金额移出了本轮输入，左边的换汇请求还在。'},
    {id:'ctx.call',label:'调用记录',caption:'只知道“查过”不够。请求写着 210 万欧元，求和需要的是换回的美元数。'},
    {id:'exp.full',with:'exp.result',label:'放回回执',caption:'放回结果后，调用编号重新配上了，求和又有了依据。'},
    {id:'exp.def',label:'去掉工具定义',caption:'这次移除的是工具定义。模型没有可用工具，第一轮就报告了缺失。'},
    {id:'exp.history',label:'去掉全部历史',caption:'消息历史全丢了，连已经查过什么也不知道。教材这次五轮调用了十五次工具。'},
    {id:'exp.reason',label:'去掉历史推理',caption:'保留请求和金额，即使拿掉历史推理，这次仍能重建计算。'}
  ]
}
export function LabTask(){
  return <div className="experiment-one"><p>用换汇工具把四季收入统一为美元，再用计算工具求全年总额和季度平均数，都保留两位小数。</p>
    <div className="lab-samples">{[...lab.inputs].sort((a,b)=>a.quarter-b.quarter).map(r=><span key={r.id}><b>Q{r.quarter}</b> {formatInt(r.amount)} {r.currency}</span>)}</div>
    <p>每组都保留系统提示和当前任务，最多运行 {lab.maxRounds} 轮。试着拿掉一类信息，看看下一轮还剩什么。</p>
  </div>
}
export function PrecisionExample(){
  const [choice,setChoice]=useState<string>()
  return <div className="precision">
    <h3>少算的 {money(lab.contrast.shortUsd)} 美元去了哪里？</h3>
    <p>{lab.contrast.model} 在 {lab.contrast.date.replaceAll('-','.')} 的这次对照中，去掉历史推理后也用了三轮、四次调用，全年合计却只有 {money(lab.contrast.totalUsd)} 美元。</p>
    <div className="test-options">
      {['先除以一百万','直接传入原金额'].map((label,i)=><button key={label} aria-pressed={choice===label} onClick={()=>setChoice(label)}>{i===0?'2.1':'2,100,000'} EUR <ArrowRight size={14}/>{label}</button>)}
    </div>
    {choice&&<div className="precision-work">
      {choice==='先除以一百万'?<><code>2.1 ÷ 0.92 ≈ 2.28</code><code>2.28 × 1,000,000 = 2,280,000.00</code><p>只算这一笔，就少了 2,608.70 美元。工具按欧元计价，先舍入到分，再放大会把误差也放大。</p></>:
       <><code>2,100,000 ÷ 0.92 ≈ 2,282,608.70</code><p>直接传原金额，最后再按分舍入。若直接乘已经舍入的逆向汇率 1.087，又会相差 91.30 美元。</p></>}
      <p>另两笔也采用了百万单位，全年差额是三笔合计的影响。</p>
    </div>}
  </div>
}
