import { useState } from 'react'
import { CalendarDays, Check, ChevronsRight, FileCheck2, Flag, Hand, ListChecks, Mail, MessageCircle, Mic, PenLine, RefreshCcw, RotateCcw, Send, ShieldCheck, TriangleAlert } from 'lucide-react'
import { Paths } from '../reading/Paths'
import { actions } from '../teaching/state'
import type { Scene, SceneProps } from '../extension'
import { PlateIcon } from './Loop'

const maxRounds=3
type Attempt='failed'|'missing'|'complete'
const resultText={
  failed:'未收到工具结果。记下这次超时和原请求，先核对状态，再决定是否重试。',
  missing:'准备交付时，验收发现缺少出票凭证。把具体缺项带回下一轮。',
  complete:'订单号、出票状态和行程一致。验收通过，可以交付。'
}
function LoopBudget({active,paused}:SceneProps){
  const [runs,record]=useState<Attempt[]>([])
  const last=runs.at(-1)
  const exhausted=runs.length>=maxRounds&&last!=='complete'
  const done=last==='complete'
  const failed=last==='failed'&&!done
  const verifying=last==='missing'||done
  const hit=(key:string)=>active==='flow.'+key
  const tryStep=(attempt:Attempt)=>{
    if(exhausted||done)return
    actions.clear()
    record([...runs,attempt])
  }
  const reset=()=>{actions.clear();record([])}
  return <>
    <div className="budget drawing">
      <div className="budget-graph">
        <Paths paused={paused} edges={[
          {from:'budget',to:'decision',route:'y',active:!exhausted&&(hit('agent')||!!last)},
          {from:'budget',to:'stop',active:exhausted,accent:'amber'},
          {from:'decision',to:'act',route:'y',active:failed||hit('agent')},
          {from:'decision',to:'check',route:'y',active:verifying||hit('verify')},
          {from:'act',to:'observe',route:'y',active:failed||hit('agent')},
          {from:'observe',to:'budget',exit:'left',enter:'left',route:'out-left',active:failed,accent:'amber'},
          {from:'check',to:'done',route:'y',active:done,accent:'green'},
          {from:'check',to:'feedback-return',exit:'right',enter:'center',route:'feedback',active:last==='missing',accent:'amber'}
        ]}/>
        <button className="gate budget-gate" data-target="flow.budget" data-pin="budget" onClick={()=>actions.choose('flow.budget')}>
          <span className="punches" aria-hidden="true">
            {Array.from({length:maxRounds},(_,i)=><i key={i} data-spent={i<runs.length}/>)}
          </span>
          <span><b>检查预算</b><small>还剩 {maxRounds-runs.length} 轮</small></span>
          <i aria-hidden="true" className="feedback-return" data-pin="feedback-return"/>
        </button>
        <div className={'gate budget-stop'+(exhausted?' warn':'')} data-pin="stop"><Hand size={20}/><span><b>保存进度</b><small>报告未完成项</small></span></div>
        <button className="gate budget-model" data-target="flow.agent" data-pin="decision" onClick={()=>actions.choose('flow.agent')}><ChevronsRight size={20}/>模型选择下一步</button>
        <div className={'gate budget-do'+(failed?' warn':'')} data-pin="act"><ListChecks size={20}/>调用工具</div>
        <div className={'gate budget-see'+(failed?' warn':'')} data-pin="observe">{failed?<TriangleAlert size={19}/>:<MessageCircle size={19}/>}{failed?'记录超时':'结果进入上下文'}</div>
        <button className={'gate budget-check'+(last==='missing'?' warn':'')} data-target="flow.verify" data-pin="check" onClick={()=>actions.choose('flow.verify')}>
          <ShieldCheck size={20}/>{last==='missing'?'缺少出票凭证':'验收交付物'}
        </button>
        <div className={'gate budget-done'+(done?' pass':'')} data-pin="done">{done?<Check size={19}/>:<Flag size={18}/>}交付结果</div>
      </div>
      <div className="budget-options">
        <span>这次订票遇到了什么？</span>
        {(['failed','missing','complete'] as const).map((choice,i)=><button disabled={exhausted||done} key={choice} onClick={()=>tryStep(choice)}>{['工具超时','验收缺项','凭证齐全'][i]}</button>)}
        <button className="icon" data-no-control="" aria-label="重置预算" title="重置预算" onClick={reset}><RotateCcw size={17}/></button>
      </div>
      <p className="budget-response" role="status">
        {exhausted?'已用完三轮预算。保存尝试过的请求和待核实的出票状态，先停下来交接。':last?resultText[last]:'假设最多能尝试三轮。选一次结果，看下一步走哪条路。'}
      </p>
    </div>
  </>
}
export const budget:Scene={
  action:'跟着反馈走',
  Render:LoopBudget,
  intro:'沿两条回路看，工具失败和验收缺项怎样改变下一步。',
  steps:[
    {id:'flow.budget',label:'检查预算',caption:'每次重新开始前都要看轮数和错误上限。耗尽时保存进度。'},
    {id:'flow.agent',label:'模型决策',caption:'信息不够就调工具。即使报错，也要把这个结果带回下一轮。'},
    {id:'flow.verify',label:'验收交付物',caption:'模型想给出答案时还要验收。缺少出票凭证，就带着这个缺项再检查预算。'}
  ]
}

const sample=[
  {prompt:'明天上午有空吗？',voice:true,tool:'calendar',reply:'查看日程空档'},
  {prompt:'会议地址在邮件里吗？',voice:false,tool:'mail',reply:'找出邮件原文'},
]
function Hybrid({active,paused}:SceneProps){
  const [choice,setChoice]=useState(0)
  const [tool,selectTool]=useState<string|null>(null)
  const task=sample[choice]
  const activeTool=tool||(active==='flow.hybrid'?task.tool:null)
  const change=(i:number)=>{
    actions.clear()
    setChoice(i)
    selectTool(null)
  }
  const tryTool=(name:string)=>{
    actions.choose('flow.hybrid',null)
    selectTool(name)
  }
  return <div className="hybrid drawing">
    <div className="binary" aria-label="选择消息">
      {sample.map((s,i)=><button key={s.tool} onClick={()=>change(i)} aria-pressed={i===choice}>
        {s.voice?<Mic size={17}/>:<PenLine size={17}/>}{s.prompt}
      </button>)}
    </div>
    <div className="hybrid-map">
      <Paths paused={paused} edges={[
        {from:'telegram',to:'classify',active:true},
        {from:'classify',to:'asr',active:task.voice,soft:!task.voice},
        {from:'asr',to:'agent',active:task.voice,soft:!task.voice},
        {from:'classify',to:'agent',exit:'top',enter:'top',route:'over',active:!task.voice,soft:task.voice},
        {from:'agent',to:'reply',active:activeTool===task.tool,accent:'green'},
        {from:'agent',to:'mail',route:'y',dashed:true,active:activeTool==='mail',accent:task.tool==='mail'?'green':'amber'},
        {from:'agent',to:'calendar',route:'y',dashed:true,active:activeTool==='calendar',accent:task.tool==='calendar'?'green':'amber'}
      ]}/>
      <div className="flow-part" data-pin="telegram"><Send size={17}/>Telegram</div>
      <div className="flow-part" data-pin="classify">消息类型</div>
      <div className={'flow-part'+(!task.voice?' unused':'')} data-pin="asr">
        <span className="sound-note" aria-hidden="true" key={choice}>{[5,10,16,9,19,13,8,12,4].map((y,i)=><i key={i} style={{height:y+'px',animationDelay:i*.045+'s'}}/>)}</span>语音转写</div>
      <button className="flow-part agent-step" data-target="flow.hybrid" data-pin="agent" onClick={()=>actions.choose('flow.hybrid')}><PlateIcon kind="model"/>Agent</button>
      <div className="flow-part" data-pin="reply"><FileCheck2 size={17}/>发回回复</div>
      <button aria-pressed={activeTool==='mail'} data-correct={activeTool==='mail'?task.tool==='mail':undefined} className="flow-part destination" data-pin="mail" onClick={()=>tryTool('mail')}><Mail size={24}/>Gmail</button>
      <button aria-pressed={activeTool==='calendar'} data-correct={activeTool==='calendar'?task.tool==='calendar':undefined} className="flow-part destination" data-pin="calendar" onClick={()=>tryTool('calendar')}><CalendarDays size={24}/>日历</button>
      <div className="flow-legend"><span><i/>程序预设</span><span><i/>模型选择</span></div>
    </div>
    <div className="hybrid-feedback" role="status">
      {!activeTool?'消息已经送到 Agent。要回答这句话，应该先查哪个工具？':
        activeTool===task.tool?<><Check size={17}/>先{task.reply}。{task.voice?'语音先转成文字，':'文字消息直接送入 Agent，'}最后都从 Telegram 发回回复。</>:
          <>{task.tool==='calendar'?'邮件能说明受邀情况，要找空档还得核对日历。':'日历不一定收录原邮件的内容。要证明地址写在哪，先找原邮件。'}<button onClick={()=>change(choice)}><RefreshCcw size={14}/>再试</button></>}
    </div>
  </div>
}
export const hybrid:Scene={Render:Hybrid,targets:['flow.hybrid'],steps:[]}
