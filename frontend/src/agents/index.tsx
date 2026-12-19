import { ablation, LabTask, PrecisionExample } from './Ablation'
import { extraReading, Weather, HistoryStrip, RefundTimeout } from './ReadingNotes'
import { Transfer } from './ReviewTransfer'
import { learning, hosting } from './Experience'
import { hybrid, budget } from './Flow'
import { Research, Verification, PosterStudy } from './Studies'
import './more-diagrams.css'
import './atlas.css'
import { loop, PlateIcon } from './Loop'
import { revenue } from './Revenue'
import { experimentState,lab } from './lab'
import type { Extension } from '../extension'
import { FirstQuestion } from './FirstQuestion'
import { PartPrint } from './PartPrint'
import './agents.css'
import { useState } from 'react'
import { dockTop, selectTarget } from '../reader'
import { getLesson } from '../data'
import { actions, stage } from '../teaching/state'

function Formula() {
  const [active,setActive]=useState<number|null>(null)
  const roles=[
    {id:'loop.model',name:'LLM',role:'选择行动',example:'用户只说了拆封。模型读完条款，决定先追问一句「耳机激活过吗？」'},
    {id:'loop.context',name:'上下文',role:'提供依据',example:'这轮判断要同时读到两件事。你说「已经拆封」，条款还要求核对是否激活。'},
    {id:'loop.tool',name:'工具',role:'查询或执行',example:'检索工具能把店铺手册中的相关段落查回来。检索失败时，模型也应该知道这次没查到。'}
  ]
  function select(i:number){
    if(stage.current.timed)actions.stop()
    if(active===i){actions.clear();setActive(null);return}
    selectTarget(roles[i].id)
    setActive(i)
    actions.sendState()
  }
  return <div className="formula-wrap">
    <div className="formula" data-reading-controls="" aria-label="Agent 由大语言模型、上下文和工具组成">
      <em>Agent</em>
      {roles.map((role,i)=><span key={role.id} className="operator-pair">
        <b>{i===0?'=':'+'}</b>
        <button onClick={()=>select(i)} data-target={role.id} aria-expanded={active===i}>
          <strong>{role.name}</strong><small>{role.role}</small>
        </button>
      </span>)}
    </div>
    {active!=null&&<div className="formula-example" key={active}>{roles[active].example}</div>}
  </div>
}
export const agents:Extension={
  widgets:{
    formula:Formula,weather:Weather,shop:FirstQuestion,history:HistoryStrip,
    refund:RefundTimeout,precision:()=>lab?.contrast?<PrecisionExample/>:null,transfer:Transfer,
  },
  Illustration:FirstQuestion,
  SectionPrint:PartPrint,
  sketch(id){
    if(id==='loop.model')return <PlateIcon kind="model"/>
    if(id==='loop.context'||id==='loop.observation')return <PlateIcon kind="pages"/>
    if(id==='loop.tool')return <PlateIcon kind="tool"/>
    if(id==='loop.environment')return <PlateIcon kind="store"/>
    if(id==='loop.harness')return <svg viewBox="0 0 40 40" stroke="currentColor" fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="12" y="4.5" width="22" height="30" rx="4" fill="var(--surface)" transform="rotate(6 23 20)"/>
      <rect x="6" y="6" width="23" height="30" rx="4" fill="var(--surface)"/>
      <path d="M12 13H23M12 18H20M12 25L16 29L23 22" />
    </svg>
  },
  scenes:{'f1-1':loop,'f1-2':learning,...(lab?.inputs?{'f1-3':ablation,'f1-4':revenue}:{}),'f1-5':hosting,'f1-6':budget,'f1-7':hybrid},
  experiments:{...(lab?.inputs?{'e1-1':LabTask}:{}),'e1-2':Research,'e1-3':Verification,'e1-4':PosterStudy},
  supplemental(n){return extraReading(n.id)},
  handlesPractice(id){return !!lab?.inputs&&getLesson('fx.q1')?.id===id},
  onTarget(id){
    if(!lab?.runs)return
    if(lab.runs.some(r=>r.id===id))experimentState.update({condition:id})
    if(id==='ctx.result'||id==='ctx.def')experimentState.update({condition:'exp.full'})
  },
  extraState:()=>{
    const rule=document.querySelector<HTMLElement>('#shop-example [data-mark-box]')
    const area=rule?.getBoundingClientRect()
    const shopRule=area&&area.top>=67&&area.bottom<=dockTop()?rule?.closest<HTMLElement>('[data-rule]')?.dataset.rule:null
    return {q1Currency:experimentState.current.q1Currency,...(shopRule?{shopRule}:{})}
  },
  snapshot:()=>({...experimentState.current}),
  restore:s=>{if(s)experimentState.update(s as typeof experimentState.current)},
  partTitles:{part1:'Agent 怎样工作',part2:'上下文与工具调用',part3:'让任务可靠完成',part4:'设计模式与迁移'},
  words:{
    'loop.model':'模型负责','loop.context':'上下文','loop.tool':'工具提供','loop.request':'发起查询','loop.harness':'Harness','loop.environment':'环境','loop.observation':'观测',
    'space.observe':'观测空间','space.act':'动作空间','space.proof':'两种证据',
    'tools.types':'按用途看','tools.call':'调用请求','tools.receipt':'回执','model.plan':'先后依赖','model.call':'原生支持工具调用',
    'learn.context':'上下文适应','learn.artifact':'外部产物','learn.weights':'模型参数',
    'ctx.system':'系统提示词','ctx.def':'工具定义','ctx.user':'用户消息','ctx.call':'模型回复','ctx.result':'工具执行结果','ctx.history':'消息历史',
    'exp.full':'完整输入','exp.reason':'移除历史推理信息','exp.def':'拿走工具定义','exp.result':'拿走工具结果','exp.history':'拿走全部历史',
    'fx.q1':'250 万美元','fx.q2':'210 万欧元','fx.q3':'180 万英镑','fx.q4':'3.8 亿日元','fx.eur':'2,282,608.70 美元','fx.sum':'9,602,895.73 美元','fx.mean':'2,400,723.93 美元',
    'react.round1':'第一轮','react.round2':'第二轮','react.round3':'第三轮','react.receipt':'计算回执',
    'host.client':'自己接收调用','host.service':'服务在内部完成整个循环','host.source':'独立证据',
    'h.context':'上下文管理','h.tool':'工具接口','h.constrain':'约束','h.verify':'验证','h.correct':'纠正',
    'scope.prompt':'改指令','scope.context':'查上下文','scope.harness':'Harness','scope.loop':'Loop 工程','scope.graph':'Graph 工程',
    'design.scope':'用户希望省掉哪一步','design.interface':'参数约束','design.latency':'多花四十秒',
    'flow.fixed':'订票流程','flow.rewrite':'先改写再提交','flow.agent':'更灵活的决策','flow.verify':'验收','flow.budget':'预算','flow.hybrid':'混合方式',
    'guard.context':'标明来源','guard.execution':'实际调用的工具','guard.data':'数据服务',
    'human.pause':'暂停相关操作','human.handoff':'交接记录','human.resume':'检查点',
    'patterns.review':'独立审核者','patterns.reveal':'渐进式披露','patterns.append':'追加新记录','patterns.regression':'保留集','patterns.rollback':'回退',
    'transfer.goal':'预算','transfer.evidence':'回执',
  },
  renderParagraph(text,lesson){
    if(lesson.id!=='k01')return
    if(text.startsWith('先把问题说具体一点。'))return <>助手知道许多商店的常见做法，却还没读过这家店的现行条款。它得先查店铺政策。假如政策说「已激活的耳机不支持退货」，你的一句「拆封了」还不足以让它作出判断。</>
    if(text.includes('Agent = LLM + 上下文 + 工具'))return <>
      把这次查询拆开看，就能分清一个 Agent 需要的三种能力。
      <Formula/>
      <strong data-target="loop.model">大语言模型（LLM）</strong>根据目标和已有信息选择下一步。<strong data-target="loop.context">上下文</strong>是它此刻能读到的任务、规则和证据。<strong data-target="loop.tool">工具</strong>让它能查手册，或向你追问。这里的加号表示三者相互配合。
    </>
  },
  after(block,text) {
    const anchors:Record<string,string>={
      'f1-1':'工程视角','e1-1':'消融实验','f1-3':'消融实验','f1-4':'运行轨迹',
      'f1-5':'客户端','e1-2':'成员名单','e1-3':'行情接口','f1-6':'两条返回路径',
    }
    return Boolean(anchors[block.id] && text.includes(anchors[block.id]))
  }
}
