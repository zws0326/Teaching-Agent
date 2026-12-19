import { useState, type ReactNode } from 'react'
import { ArrowRight, Check, ChevronDown, FileCode2 } from 'lucide-react'
import { Table } from '../reading/Diagram'
import { lab } from './lab'
import {read,save} from '../data'
import { PrecisionExample } from './Ablation'
import { Transfer } from './ReviewTransfer'
import './notes.css'

function Aside({title,children}:{title:string;children:ReactNode}){
  return <details className="aside">
    <summary>{title}<ChevronDown size={17}/></summary>
    <div className="aside-body">{children}</div>
  </details>
}
export function Weather(){
  const steps=[
    {label:'声明',line:<><b>get_weather</b>(city: string)</>,explain:'提供工具名和城市参数。此时没有选择城市，也没有实时天气。'},
    {label:'请求',line:<><b>get_weather</b>(city=<i>"北京"</i>){'  '}id = <mark>call_1</mark></>,explain:'模型选了查询工具，填入北京。运行系统检查参数，再发给天气服务。'},
    {label:'回执',line:<>tool_call_id = <mark>call_1</mark>{'\n'}temp = <i>28</i>  sky = <i>"晴"</i></>,explain:'编号相同，这就是北京那次调用的回执。数值来自教材中的天气记录。'},
    {label:'答复',line:<>北京今天 <i>28°C</i>，晴。</>,explain:'模型读过有效的工具结果，现在有依据组织回答。'},
  ]
  const [at,setAt]=useState(()=>Math.min(steps.length-1,Math.max(0,read('weather-step',1))))
  return <div className="weather-code">
    <div className="code-label"><FileCode2 size={17}/>查询北京天气 <span>消息简写</span></div>
    <div className="weather-sequence" data-reading-controls="">{steps.map((s,i)=><button key={s.label} onClick={()=>{setAt(i);save('weather-step',i)}} aria-pressed={i===at}>{i+1} {s.label}</button>)}</div>
    <pre><code>{steps[at].line}</code></pre>
    <p>{steps[at].explain}</p>
  </div>
}
function HistoryScale(){
  return <Aside title="每轮都带上历史，会多读多少？">
    <p>先忽略固定前缀。假设每一轮都新增一段同样长的消息，而且每次都把历史从头读到尾。</p>
    <HistoryStrip/>
  </Aside>
}
export function HistoryStrip(){
  const [n,setN]=useState(()=>Math.min(12,Math.max(2,read('history-count',4))))
  return <>
    <div className="history-calc">
      <label>调用 <b>{n}</b> 轮<input type="range" min={2} max={12} value={n} aria-label="模型调用轮数" onChange={e=>{setN(+e.target.value);save('history-count',+e.target.value)}}/></label>
      <div className="history-columns" aria-hidden="true">{Array.from({length:n},(_,i)=><div key={i}>
        {Array.from({length:i+1},(_,j)=><i key={j}/>)}<span>{i+1}</span>
      </div>)}</div>
      <output>{Array.from({length:n},(_,i)=>i+1).join(' + ')} = <strong>{n*(n+1)/2} 段</strong></output>
    </div>
    <p>最后一轮只有 {n} 段，累计已读 {n*(n+1)/2} 段。缓存可以复用相同前缀的计算，压缩会重写较早的内容，裁剪则直接舍去一部分。要先想好哪一张回执绝不能丢。</p>
  </>
}
function ControlLoop(){
  return <Aside title="看一段 ReAct 循环的伪代码">
    <p>在基础循环里，历史里既要写入模型的决定，也要写入每个工具的返回。删掉最后一行，想一想下一轮还剩什么。</p>
    <pre><code>history = [user_request]{'\n'}<b>repeat</b>{':\n'}{'    '}context = stable_prefix + history{'\n'}{'    '}decision = <b>Model</b>(context){'\n'}{'    '}history.append(decision){'\n'}{'    '}<b>if</b> decision has no tool call:{'\n'}{'        '}<b>return</b> decision.answer{'\n'}{'    '}<b>for</b> call in decision.tool_calls:{'\n'}{'        '}checked = Harness.validate(call){'\n'}{'        '}result = Harness.dispatch(checked){'\n'}{'        '}<mark>history.append(result)</mark></code></pre>
    <p>求和与平均由同一次计算完成，计算回执对应 <code>{lab.calcCallId}</code>。第三轮依据这张回执组织回答。</p>
  </Aside>
}
export function RefundTimeout(){
  const [choice,setChoice]=useState<number|null>(()=>read('refund-choice',null))
  const complete=choice===1
  return <div className="refund">
    <div className="refund-top"><span>退款申请</span><b>提交退款后，页面超时了。</b></div>
    <div className="refund-evidence">
      <div><span>本地记录</span><b>请求已发出</b></div><ArrowRight size={18}/>
      <div><span>交易服务</span><b>{complete?'已退款 · ¥ 68.00':'状态待查'}</b></div>
    </div>
    <div className="test-options">
      {['立即重发','先查原交易','宣布退款失败'].map((x,i)=>
        <button key={x} aria-pressed={choice===i} onClick={()=>{setChoice(i);save('refund-choice',i)}}>{x}</button>)}
    </div>
    {choice!==null&&<p className={'feedback'+(complete?' correct':'')} role="status">
      {complete?<><Check size={17}/>查到了原交易的成功回执。把它记入进度，避免重复退款。</>:choice===0?'超时前交易可能已经成功。再提交一次，有重复执行的风险。':'你知道的是回执还没到。先查交易状态，才能判断退款是否失败。'}
    </p>}
  </div>
}
const appendix:Record<string,()=>ReactNode>={
  k02:()=> <Aside title="为什么有两种 Agent 公式？">
    <p>用「模型、上下文、工具」可以解释能力从哪里来。用「Model + Harness」看一遍同样的过程，则能找到程序里承担每项工作的部件。</p>
    <Table columns={['要问的问题','功能要素','代码里的分工']} rows={[
      ['谁选下一步？','大语言模型','Model 依据当前信息做决定'],
      ['依据在哪里？','上下文','Harness 组织任务、历史与新证据'],
      ['怎样落实？','工具与适配器','Harness 调度，工具在环境中执行'],
    ]}/>
    <p>用强化学习的术语作粗略类比，可以把选择下一步理解为策略，已有证据理解为观测与历史，把工具理解为收发观测和动作的接口。</p>
  </Aside>,
  k03:()=> <Aside title="换成编程、代办与科研任务">
    <Table columns={['案例','关键观测','动作和验收']} rows={[
      ['Cursor 修函数','代码、测试输出','编辑后重跑测试。失败信息决定下一次修改。'],
      ['Deep Research 调研','搜索结果、正文与引用','补查空缺，把结论与原文对上。'],
      ['Manus 与 OpenClaw','获准访问的文件、网页或消息','根据接入的环境选择工具，查证实际状态。'],
      ['Pine AI 协商账单','用户预算、客服回应','电话协商后核对下一期账单。'],
      ['Multica 工单协作','同事交来的差额与来源','核查完一笔差额，整单仍由负责人验收。'],
      ['AlphaEvolve 搜索算法','候选程序的运行结果','先验证乘积正确，再比较标量乘法次数。'],
    ]}/>
    <p>工具能接受开放的搜索词和代码，动作组合很难一一列完。每一次动作仍受输入、权限和执行环境限制。</p>
  </Aside>,
  k04:()=> <><Weather/><Aside title="通用工具与专用工具怎样选择？">
    <p>模型按约定格式提交工具名和参数，常称为函数调用（Function Calling）。统一工具发现和调用方式的 MCP，全称是 Model Context Protocol。</p>
    <p>四则运算可以交给计算器。还需清洗表格、统计和绘图时，可以考虑受限的代码解释器，同时约束文件、网络、执行时间和输出大小。付款等有明确权限边界的操作，更适合单独检查参数与授权。</p>
  </Aside></>,
  k05:()=> <Aside title="能力进步以后，Harness 还做什么？">
    <p>预训练带来语言能力和世界知识。通过后训练，模型可以学会何时调用工具、填什么参数，以及拿到结果后怎样继续。常说的「模型即 Agent」，指的是越来越多这类决策由模型承担。</p>
    <p>模型能稳定处理一类判断时，原先固定写下的编排可以缩短。业务规则、用户的最新偏好和执行权限仍会变，程序还得维护状态、执行权限检查和验证结果。</p>
  </Aside>,
  k07:HistoryScale,
  k09:()=>lab?.contrast?<PrecisionExample/>:null,
  k10:()=>lab?.calcCallId?<ControlLoop/>:null,
  k11:()=> <Aside title="工具能接收一段自由文本吗？">
    <p>普通函数工具按约定的 JSON 结构接收参数。自由格式工具也可以直接接收一段代码或查询文本，省去多行字符串的转义。两者都要明确谁负责接收、校验、执行和回传结果。</p>
  </Aside>,
  k12:RefundTimeout,
  k13:()=> <Aside title="固定模型，单改运行方式会怎样？">
    <p>教材记录了 LangChain 在 Terminal Bench 2.0 上的一组对照。固定 GPT-5.2-Codex，调整完成前自检、重复操作检测、环境信息和推理预算后，分数从 52.8% 提升到 66.5%。这个差值只对应那次测试的模型、任务与设置。</p>
  </Aside>,
  k14:()=> <Aside title="给工具设计一个不容易填错的接口">
    <p>设计 Agent—计算机接口（ACI）时，先用直观的名字说明用途，再用例子指定参数和单位。让换汇工具明确接收欧元数值，约束币种选项，在回执里写清目标单位和舍入规则。这样更容易定位前面那笔精度误差。</p>
    <p>评估模型还要看交付条件。托管服务能否提供所需接口？部署开放权重模型时，许可、数据范围和运行成本是否合适？比较时让不同方案做同一件事，核对完整结果。</p>
  </Aside>,
  k16:()=> <Aside title="查阅教材中的编排框架与平台">
    <Table columns={['框架或平台','编排方式','常见用途']} rows={[
      ['Codex Harness','自主循环','脚本、应用集成、会话与审批'],
      ['Claude Agent SDK','自主循环','复用工具、循环和上下文管理'],
      ['LangChain / LangGraph','工作流与自主循环','持久状态、检查点与恢复'],
      ['n8n','工作流与 Agent 节点','可视化服务连接'],
      ['Dify','工作流、对话与 Agent 节点','知识库和业务应用'],
      ['CrewAI','Crews 与 Flows','角色分工与团队协作'],
      ['OpenClaw','自主循环与事件驱动','多渠道个人助手'],
      ['DeepSeek Harness','可组合的循环与插件','运行机制定制'],
      ['Pi','自主循环与扩展','工具与编程助手'],
    ]}/>
  </Aside>,
  k17:()=> <Aside title="看一条订单怎样经过三处检查">
    <p>上下文层标明订单说明来自客服邮件，防止邮件里的命令式句子被当成授权。执行层按工具、参数和身份决定能否发起查询。数据层把可读范围限定在当前账户的记录里。交付结果前，还要核对返回字段，避免把无关个人信息写进回复。</p>
  </Aside>,
  k18:()=> <Aside title="一项跨会话任务如何接续？">
    <p>先设定环境、任务清单和完成标准。每次只推进明确的一步，结束时留下进度、可检查的产物和测试结果。下一次从这些记录继续。若先前的授权已经过期，接续前就要重新确认。</p>
  </Aside>,
  k19:()=> <Aside title="从五种做法回查一条政策改动">
    <Table columns={['设计模式','回查时要找的证据']} rows={[
      ['提议者与审核者','独立核对所用的原条款'],
      ['渐进式披露','先查目录，再加载的具体条文'],
      ['只增不改','带有来源的变更记录'],
      ['边界集与保留集','这次要修好的案例与不能退步的旧题'],
      ['小步修改与回滚','改动范围、上一个版本和外部补偿计划'],
    ]}/>
  </Aside>,
  k20:Transfer,
}
export function extraReading(id:string){
  const Component=Object.hasOwn(appendix,id)?appendix[id]:null
  return Component?<Component/>:null
}
