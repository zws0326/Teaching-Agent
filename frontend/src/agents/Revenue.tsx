import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowRight, ArrowRightLeft, BadgeCheck, Check, ChevronDown, ChevronUp, CornerDownRight, FileCheck2, RefreshCcw, Sigma, Wallet } from 'lucide-react'
import type { Scene, SceneProps } from '../extension'
import { getLesson } from '../data'
import { actions, stage } from '../teaching/state'
import { useField, useStore } from '../store'
import { Paths, type Edge } from '../reading/Paths'
import { experimentState, lab, ledger, quarters, formatInt } from './lab'
import './revenue.css'
import './receipts.css'

const isQ1=(id:string|null)=>id==='fx.q1'
function termIndex(rows:ReturnType<typeof ledger>['rows'],target:string|null){
  return target?rows.findIndex(row=>row.id===target||row.receipt===target):-1
}
type LedgerRows=ReturnType<typeof ledger>['rows']
/** Each piece moves from the measured return cell. Formula entries retain
 * their actual values, focus order and quarter even while the sheet reflows. */
function SumPaper({rows,mean,highlighted,onPoint,onTrace}:{
  rows:LedgerRows;mean:boolean;highlighted:number
  onPoint:(index:number|null)=>void;onTrace:(index:number)=>void
}){
  const ref=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const host=ref.current!,stage=host.closest('.revenue')!
    if(matchMedia('(prefers-reduced-motion:reduce)').matches)return
    const cards=Array.from(host.querySelectorAll<HTMLElement>('.sum-ticket'))
    const journeys=cards.map((card,i)=>{
      const from=stage.querySelector('[data-pin="usd'+i+'"] .amount')!.getBoundingClientRect()
      const to=card.getBoundingClientRect()
      const x=from.x+from.width/2-to.x-to.width/2
      const y=from.y+from.height/2-to.y-to.height/2
      return {x,y,card}
    })
    const flips=journeys.map(({x,y,card},i)=>card.animate([
      {transform:'translate('+x+'px,'+y+'px) rotate(0) scale(.53)',opacity:0,offset:0},
      {transform:'translate('+(x*.94+10)+'px,'+(y*.8)+'px) rotate(4deg) scale(.65)',opacity:.7,offset:.22},
      {transform:'translate('+(x*.22)+'px,'+(y*.08-10)+'px) rotate(-3deg) scale(1.015)',opacity:1,offset:.75},
      {transform:'translate(0,0) rotate(0) scale(1)',opacity:1}
    ],{duration:590,delay:90*i,fill:'backwards',easing:'cubic-bezier(.26,.4,.23,1)'}))
    return ()=>flips.forEach(m=>m.cancel())
  },[])
  return <div className={'sum-proof'+(mean?' divide':'')} ref={ref}>
    <div className="formula-terms" aria-label={rows.map(r=>r.usd).join(' + ')}>
      {rows.map((row,i)=><span key={row.id}>{i!==0&&<i>+</i>}
        <span className="term-slot" data-pin={'term'+i}><button className={'sum-ticket'+(i===highlighted?' used':'')+(row.currency==='USD'?' untouched':'')}
          aria-label={quarters[i]+'计入求和的 '+row.usd+' 美元'} title={'回看'+quarters[i]}
          onPointerMove={event=>{if(event.pointerType==='mouse'&&(event.movementX||event.movementY))onPoint(i)}} onPointerLeave={()=>onPoint(null)}
          onFocus={()=>onPoint(i)} onBlur={()=>onPoint(null)} onClick={()=>onTrace(i)}>
          <span aria-hidden="true" data-ticket={'Q'+(i+1)+' · '+(row.currency==='USD'?'原值':'回执')}/>
          {row.usd}
        </button></span>
      </span>)}
    </div>
    {mean&&<div className="denominator"><span><b>{rows.length}</b> 个季度</span></div>}
  </div>
}
function Prediction(){
  const {guess,divisor,showChange:open,q1Currency}=useStore(experimentState)
  const changed=q1Currency==='EUR',submitted=changed
  const counts=ledger(true)
  const reset=()=>{
    actions.clear()
    experimentState.update({showChange:false,q1Currency:'USD',guess:null,divisor:null})
    actions.sendState()
  }
  function test(){
    actions.clear()
    experimentState.update({q1Currency:'EUR'})
    actions.sendState()
  }
  return <div className="predict" data-change={changed}>
    {changed?<button className="variant-link" onClick={reset}><RefreshCcw size={15}/>还原教材数值</button>:open?null:
      <button className="variant-link" aria-expanded={open} onClick={()=>{
        if(stage.current.timed)actions.stop()
        experimentState.update({showChange:!open,guess:null,divisor:null})
      }}>如果第一季度也改成欧元呢？{open?<ChevronUp size={17}/>:<ChevronDown size={17}/>}</button>}
    {open&&<div className="prediction-panel" data-quiz={!submitted?getLesson('fx.q1')?.id:undefined} data-practice={!submitted?getLesson('fx.q1')?.id:undefined}>
      {!submitted?<div className="prediction-input">
        <p>第一季度改为欧元，数值不变。仍按季度逐笔换算，先猜猜看。</p>
        {(['换汇几笔','求平均除以几'] as const).map((q,i)=><div key={q} className="guess-row" role="group" aria-label={q}>
          <span>{q}</span>
          <div>{[1,2,3,4].map(n=><button key={n} aria-pressed={(i?divisor:guess)===n}
            onClick={()=>experimentState.update(i?{divisor:n}:{guess:n})}>{n}</button>)}</div>
        </div>)}
        <div className="prediction-submit"><button className="variant-link" onClick={reset}>还原教材数值</button>
          <button className="primary" onClick={test} disabled={!guess||!divisor}>换成欧元，核对结果<ArrowRight size={15}/></button>
        </div>
      </div>:<div className="change-result" role="status">
        <b>{guess===counts.count&&divisor===counts.rows.length?<><Check size={18}/>两处都对了</>:'再沿着第一行看一遍'}</b>
        <p>{guess===counts.count?'这次四笔都要换成美元。':'你预测换 '+guess+' 笔。第一季度原先能直接计入，现在也要换算，所以一共换四笔。'}
          {divisor===counts.rows.length?'求平均仍除以四，因为有四个季度。':'你选了除以 '+divisor+'。分母数的是季度，即使换汇次数变了也要除以四。'}</p>
        <p>第一季度现在是 {formatInt(counts.rows[0].amount)} ÷ {lab.eurPerUsd} ≈ {counts.rows[0].usd} 美元。其余三笔沿用教材回执。</p>
        <button onClick={()=>actions.choose('fx.q1',null,true)}>回看新的求和式<CornerDownRight size={15}/></button>
      </div>}
    </div>}
  </div>
}
function Revenue({active,compare,preview,paused}:SceneProps){
  const changed=useField(experimentState,'q1Currency')==='EUR'
  const predicting=useField(experimentState,'showChange')&&!changed
  const trail=useField(stage,'trail')
  const {rows,mean,total,count}=ledger(changed||predicting)
  const [showCall,setShowCall]=useState(false)
  const [pointed,setPointed]=useState<number|null>(null)
  useLayoutEffect(()=>setPointed(null),[active,compare])
  const target=compare||active
  const prior=trail.slice().reverse().find(id=>termIndex(rows,id)!==-1)
  const summing=active==='fx.sum'||['fx.sum','fx.mean','react.round2','react.round3','react.receipt'].includes(target||'')
  const converting=active==='react.round1'||target==='react.round1'
  // Once a whole round reaches the sum, there is no privileged receipt.
  // Preserve a specific trace only if the student requested one.
  const combined=summing&&pointed===null&&((active==='fx.sum'&&!compare&&trail.at(-2)==='react.round1')||target==='fx.mean')
  const highlighted=combined?-1:summing&&pointed!==null?pointed:termIndex(rows,summing?prior||null:target)
  const origin=termIndex(rows,active)
  const other=termIndex(rows,compare)
  const selected=rows[highlighted]
  const amountId=selected?.callId
  const traceable=selected&&selected.currency!=='USD'
  const moneyReceipts=!!compare&&origin===other
  const answer=target==='react.round3'||target==='react.receipt'
  const forward=active==='fx.mean'||compare==='fx.mean'
  const paths:Edge[]=[]
  const activeRow=(i:number)=>summing?highlighted===i:origin===i||other===i||highlighted===i
  const probe=termIndex(rows,preview)
  rows.forEach((row,i)=>{
    const convert=row.currency!=='USD'
    const lit=activeRow(i)||converting&&convert||combined
    paths.push({from:row.id,to:'via'+i,active:lit,arrow:false,dashed:!convert})
    paths.push({from:'via'+i,to:'usd'+i,active:lit&&(moneyReceipts||summing||!convert||target===row.receipt||converting||row.change),accent:convert?'green':'ink',dashed:!convert})
    paths.push({from:'usd'+i,to:'total',id:'join-'+i,active:summing?highlighted<0||answer:lit&&moneyReceipts,exit:'right',enter:'right',route:'out-right',arrow:i===0||lit,soft:!lit,accent:i===highlighted?'green':'ink'})
  })
  const choose=(id:string,withId?:string|null)=>{setShowCall(false);actions.choose(id,withId)}
  const traceItem=(i:number)=>{
    const row=rows[i]
    choose('fx.sum',row.receipt||row.id)
  }
  const tracing=summing&&!answer&&!predicting&&highlighted>=0
  return <>
    <div className={'revenue drawing'+(changed?' variant':'')+(predicting?' predicting':'')} data-stage="" data-flow={predicting?'predict':forward?'divide':summing?'total':converting?'exchange':selected?'single':'rest'} data-joined={combined||undefined} data-tracing={tracing||undefined} data-total={predicting?undefined:total} data-mean={predicting?undefined:mean}>
      {tracing&&<Paths paused={paused} key={highlighted} edges={[{
        id:'term-'+highlighted,from:'usd'+highlighted,to:'term'+highlighted,
        enter:'top',route:'right-to-top',active:true,accent:'green'
      }]}/>}
      {(changed||predicting)&&<div className="variant-banner">课堂变式 · 第一季度改用欧元</div>}
      <div className="ledger-head">
        <span><Wallet size={16}/>季度收入</span>
        <button data-target="react.round1" onClick={()=>choose('react.round1')}><ArrowRightLeft size={16}/><span>第一轮 · </span>换汇 {predicting?'？':count} 笔</button>
        <span><Sigma size={17}/>计入求和（美元）</span>
      </div>
      <div className="ledger-lines">
        <Paths edges={paths} paused={paused}/>
        {rows.map((row,i)=>{
          const lit=activeRow(i)
          const direct=row.currency==='USD'
          const receipt=row.receipt
          const ordinal=row.callId?.split('_').at(-1)
          return <div key={row.id} className={'ledger-row'+(lit?' picked':'')+(converting&&!direct?' convert':'')+(probe===i?' tentative':'')} style={{'--row':i} as CSSProperties}>
            <button className="raw" data-target={row.id} data-pin={row.id} data-primary="" aria-label={quarters[i]+' '+formatInt(row.amount)+' '+row.currency}
              onClick={()=>choose(row.id,receipt)}>
              <span className="quarter"><span>{quarters[i]}</span><abbr>Q{i+1}</abbr></span>
              <span className="amount">{formatInt(row.amount)}</span><span className={'currency '+row.currency}>{row.currency}</span>
            </button>
            <button className={'conversion'+(direct?' direct':'')} data-pin={'via'+i}
              title={row.callId||undefined} onClick={()=>{choose(row.id,receipt);setShowCall(!!receipt)}}>
              {direct?'直接计入':row.change?predicting?'？':'新请求':<><span>请求</span><i>#{ordinal}</i></>}
            </button>
            <button className={'converted'+(lit&&(moneyReceipts||summing)?' linked':'')} data-target={receipt||undefined} data-pin={'usd'+i}
              aria-label={predicting&&row.change?'第一季度待换算':quarters[i]+(direct?'原值 ':'回执 ')+row.usd+' 美元'}
              onClick={()=>choose(receipt||row.id,receipt?row.id:null)}>
              <span className="plus">{i!==0?'+':''}</span><span className="amount" data-mark-box="">{predicting&&row.change?'待核对':row.usd}</span>
            </button>
          </div>
        })}
        <div className={'ledger-total'+(summing?' sum-lit':'')}>
          <button className="round-name" data-target="react.round2" onClick={()=>choose('react.round2')}>第二轮 <span>· 汇总</span></button>
          <span className="ledger-caption">全年合计</span>
          <button className="sum" data-target="fx.sum" data-pin="total" data-primary="" aria-label={predicting?'全年合计待算':'全年合计 '+total+' 美元'} onClick={()=>choose('fx.sum')}>
            <span>=</span><strong data-mark-box="">{predicting?'—':total}</strong>
          </button>
        </div>
      </div>
      <div className={'ledger-mean'+(forward?' averaging':'')}>
        <span className="round-name receipt-stub" aria-hidden="true">└<span>同一次计算</span></span>
        <span className="ledger-caption">季度平均</span>
        <button data-target="fx.mean" className="mean" aria-label={predicting?'季度平均待算':'季度平均 '+mean+' 美元'} onClick={()=>choose('fx.mean')}>
          <span>÷ {predicting?'？':rows.length}</span><strong data-mark-box="">{predicting?'—':mean}</strong>
        </button>
      </div>
      <div className="receipt-readout">
        {predicting?null:answer?<div className="receipt-message"><BadgeCheck size={17}/><span>计算回执 · 全年 {total} 美元，季均 {mean} 美元</span></div>:
          summing?<SumPaper rows={rows} mean={forward} highlighted={highlighted} onPoint={setPointed} onTrace={traceItem}/>:
          traceable&&amountId?<div className="receipt-evidence" key={selected.id}>
          <button className="receipt-detail" onClick={()=>setShowCall(!showCall)} aria-expanded={showCall}>
            <span className="paper-proof"><FileCheck2 size={21}/><span>
              <code>{amountId}</code>
              <span>{formatInt(selected.amount)} {selected.currency}{selected.quarter===2?' ÷ '+lab.eurPerUsd+' ≈ ':' → '}<b>{selected.usd} USD</b></span>
            </span></span>
            <span>{showCall?'收起':'核对编号'}{showCall?<ChevronUp size={15}/>:<ChevronDown size={15}/>}</span>
          </button>
          <button className="trace-item" onClick={()=>traceItem(highlighted)}>在算式中看<CornerDownRight size={15}/></button>
        </div>:converting?<div className="currency-count">
          {rows.map((row,i)=><span key={row.id} className={row.currency==='USD'?'keep':''} style={{'--row':i} as CSSProperties}>
            <b>{row.currency}</b>{row.currency==='USD'?'直接计入':<><ArrowRight size={13}/>USD</>}
          </span>)}<strong><em>{count}</em> 笔换汇</strong>
        </div>:<div className="receipt-message"><span>{isQ1(target)?changed?'新增换汇 · '+formatInt(rows[0].amount)+' EUR ÷ '+lab.eurPerUsd:'第一季度的收入已经是美元。':'美元直接计入，其他币种先换汇。'}</span></div>}
      </div>
      {!summing&&traceable&&amountId&&showCall&&<div className="receipt-ledger">
        <div><b>请求</b><code>id = {amountId}</code><span>{formatInt(selected.amount)} {selected.currency}</span></div>
        <div><b>回执</b><code>tool_call_id = {amountId}</code><span>{selected.usd} USD</span></div>
      </div>}
    </div>
    <div className="ledger-answer" data-predicting={predicting}>
      <button data-target="react.round3" onClick={()=>choose('react.round3')}>第三轮 · 回答</button>
      <button data-target="react.receipt" onClick={()=>choose('react.receipt')}>查看计算回执<ChevronUp size={14}/></button>
      <Prediction/>
    </div>
  </>
}
export const revenue:Scene={
  action:'追踪一笔收入',
  question:'四个季度，为什么只换了三次钱？',
  Render:Revenue,targets:['fx.q3','fx.q4','fx.gbp','fx.jpy','react.round2','react.round3'],
  intro:'沿第二季度，核对一笔请求和一笔回执。',
  steps:[
    {id:'fx.q1',label:'第一季度原值',get caption(){return experimentState.current.q1Currency==='USD'?'先找美元。第一季度可以直接参加求和，留下三笔要换。':'现在第一季度也用欧元。原来直接进求和式的数，这次先要换汇。'}},
    {id:'fx.q2',label:'第二季度的欧元',caption:'第二季度收到 210 万欧元。先找到它发出去的换汇请求。'},
    {id:'fx.eur',with:'fx.q2',label:'欧元换汇回执',caption:'请求和回执的编号相同。把欧元数除以 0.92，得到 2,282,608.70 美元。'},
    {id:'react.round1',label:'第一轮换汇',get caption(){return experimentState.current.q1Currency==='USD'?'另外两笔是英镑和日元。三次换汇互相独立，同一轮就能提出。':'四笔换汇互不依赖。即使前两季都用欧元，逐季处理也要分别换算。'}},
    {id:'fx.sum',label:'全年收入',get caption(){return experimentState.current.q1Currency==='USD'?'现在看加法。三笔回执加上第一季度的美元原值，正好四项。':'求和式的四项都来自换汇。对比原来的四项，只有第一项发生变化。'}},
    {id:'fx.mean',label:'季度平均',caption:'分母数的是季度。无论换汇多少次，都用全年收入除以四。'},
    {id:'react.receipt',label:'计算回执',get caption(){return experimentState.current.q1Currency==='USD'?'核对计算结果后再作答。换汇和汇总用掉四次工具调用，模型一共作了三轮决定。':'按课堂变式，四次换汇加上一次汇总，共五次工具调用。'}},
  ]
}
