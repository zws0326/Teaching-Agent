import { useState } from 'react'
import { ArrowRight, BookOpenText, Check, Clock3, FolderSearch, Radio, RefreshCcw, RotateCcw } from 'lucide-react'
import { actions } from '../teaching/state'
import { Paths } from '../reading/Paths'
import type { Scene,SceneProps } from '../extension'
import { PlateIcon } from './Loop'
import { MemoryPrint } from './MemoryPrint'

const levels=[
  {id:'learn.context',title:'当前上下文',example:'看到报错，临时改路',how:'这一轮就能用',storage:'示例、状态、检索结果',later:'新会话里缺少这条线索'},
  {id:'learn.artifact',title:'外部产物',example:'把正确路径写进说明',how:'下次加载时可用',storage:'知识、指令、程序',later:'加载后，能读到正确路径'},
  {id:'learn.weights',title:'模型参数',example:'用同类案例训练模型',how:'训练、评估、部署',storage:'模型权重',later:'部署后可迁移到类似任务'},
]
function Learning({active,paused}:SceneProps){
  const [next,setNext]=useState(false)
  const [loaded,setLoaded]=useState(false)
  const change=(value:boolean)=>{
    actions.clear()
    setNext(value)
    setLoaded(false)
  }
  return <div className="learning drawing">
    <div className="experience-map" data-next={next}>
      <Paths paused={paused} edges={levels.map((row,i)=>({from:'failure',to:row.id,route:'y',active:active===row.id||next&&(i===2||i===1&&loaded),soft:next,accent:next?'green':'ink'}))}/>
      <div className="source-lesson" data-pin="failure"><FolderSearch size={20}/>同一次失败 · 原目录里找不到文件</div>
      {levels.map(({id,title,example,how,storage,later},i)=><button key={id} data-target={id} data-pin={id}
        className={'learning-lane'+(next&&i===0?' faded':'')+(next&&i===1&&!loaded?' stored':'')+(next&&(i===2||i===1&&loaded)?' retained':'')} onClick={()=>actions.choose(id)}>
        <MemoryPrint place={i}/>
        <strong data-mark-box="">{title}</strong>
        <small>{storage}</small>
        <span>{example}</span>
        <em key={String(next)+'-'+String(i===1&&loaded)}>{!next?how:i===1&&!loaded?'说明还没有加载':later}</em>
      </button>)}
    </div>
    <div className="inline-toolbar">
      <button onClick={()=>change(!next)}>{next?<RotateCcw size={16}/>:<Clock3 size={16}/>}{next?'回到这一次':'明天，新开一次会话'}{!next&&<ArrowRight size={15}/>}</button>
      {next&&<button disabled={loaded} onClick={()=>{actions.choose('learn.artifact');setLoaded(true)}}>{loaded?<Check size={15}/>:<BookOpenText size={15}/>}{loaded?'已加载项目说明':'加载项目说明'}</button>}
    </div>
  </div>
}
export const learning:Scene={
  action:'比较三个位置',
  Render:Learning,
  intro:'沿同一次失败，找出三种不同的保存位置。',
  steps:[
    {id:'learn.context',label:'上下文适应',caption:'看到“文件不存在”，它换一个目录试试。这次立刻有效，换个会话可能就忘了。'},
    {id:'learn.artifact',label:'外部产物',caption:'把路径记进项目说明，明天再把说明交给模型。你随时可以检查和修订。'},
    {id:'learn.weights',label:'参数更新',caption:'许多这样的案例还能用于训练。要影响新的任务，需要先完成评估和部署。'},
  ]
}
function Hosting({active,paused}:SceneProps){
  const local=active!=='host.service'
  const [turn,setTurn]=useState(0)
  const stage=turn%3
  const steps=local?['查东盟成员名单','查入盟日期','查迁都法令']:['搜索首都坐标','枚举 45 对城市','计算大圆距离']
  const owner=local?'客户端':'服务端'
  const toggle=(client:boolean)=>{
    setTurn(0)
    actions.choose(client?'host.client':'host.service')
  }
  return <div className="hosting drawing">
    <div role="group" aria-label="选择循环位置" className="binary">
      <button data-target="host.client" aria-pressed={local} onClick={()=>toggle(true)}>客户端循环</button>
      <button data-target="host.service" aria-pressed={!local} onClick={()=>toggle(false)}>服务端托管</button>
    </div>
    <div className={'host-map'+(local?' client':' server')} data-turn={stage}>
      <div className="host-boundary"><span>{owner} · 组织循环</span></div>
      <Paths paused={paused} edges={[
        {from:'caller',to:'host',active:!local||stage===0,route:'x'},
        {from:'host',to:'model',active:stage!==2,route:'x'},
        {from:'model',to:'request',active:stage!==0,route:'y'},
        {from:'dispatch',to:'tool',active:stage!==0,route:'x'},
        {from:'tool',to:'dispatch',exit:'bottom',enter:'bottom',route:'under',active:stage!==0,accent:'green'},
        {from:'received',to:'context',exit:'top',enter:'bottom',route:'y',active:stage!==0,accent:'green'},
      ]}/>
      <div className="host-caller" data-pin="caller"><Radio size={23}/><b>提交任务</b><span>{local?'核查成员与首都':'找最近的两座首都'}</span></div>
      <div className="host-scheduler" data-pin="host"><PlateIcon kind="tool"/><b>Harness</b><span>追加结果，再调模型</span><i data-pin="context"/></div>
      <div className="host-model" data-pin="model"><PlateIcon kind="model"/><b>{local?'Kimi K3':'qwen3.7-plus'}</b><span key={steps[stage]}>{steps[stage]}</span></div>
      <div className="host-evidence" data-pin="dispatch"><i data-pin="request"/><i data-pin="received"/><b>调度工具，接收回执</b><span>{local?'取回检索资料':'取回坐标或计算结果'}</span></div>
      <div className="host-tool" data-pin="tool"><PlateIcon kind="store"/><b>{local?'Formula 服务':stage===0?'web_search':'code_interpreter'}</b><span>{local?'执行网络搜索':stage===0?'托管搜索':'托管代码执行'}</span></div>
    </div>
    <div className="inline-toolbar">
      <button onClick={()=>{actions.choose(local?'host.client':'host.service');setTurn(v=>v+1)}}>{stage===2?<RefreshCcw size={15}/>:<ArrowRight size={15}/>}{stage===2?'重新追踪':'下一次调用'}</button>
      <span>{local?'客户端拿到结果，再把证据交给模型。':'服务端衔接搜索与计算，客户端接收报告。'}</span>
    </div>
  </div>
}
export const hosting:Scene={
  action:'对照两种循环',
  Render:Hosting,
  intro:'模型选下一步，谁负责再调一次模型？',
  steps:[
    {id:'host.client',label:'客户端循环',caption:'模型提出搜索。客户端把请求交给 Formula 服务，再带着资料发起下一次调用。'},
    {id:'host.service',label:'服务端托管',caption:'同样需要搜索和计算，服务端把各次工具返回交给模型，客户端等待最终报告。'}
  ]
}
