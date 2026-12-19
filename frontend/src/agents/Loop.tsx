import { useLayoutEffect,useRef,useState } from 'react'
import { ArrowDownRight, ArrowUpLeft, Check, CircleHelp, RefreshCcw } from 'lucide-react'
import type { Scene, SceneProps } from '../extension'
import { Paths } from '../reading/Paths'
import { actions, stage } from '../teaching/state'
import './loop.css'
import './blueprint.css'

type Icon='model'|'tool'|'pages'|'store'
export function PlateIcon({kind}:{kind:Icon}){
  const dots=Array.from({length:6},(_,i)=>[40+Math.cos((i*60+30)*Math.PI/180)*27,40+Math.sin((i*60+30)*Math.PI/180)*27])
  return <svg className="plate-icon" viewBox="0 0 80 80" aria-hidden="true" stroke="currentColor" fill="none" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
    {kind==='model'&&<>
      <circle cx="40" cy="40" r="34" strokeDasharray="1 4" opacity=".48"/>
      {dots.map(([x,y],i)=><g key={i}>
        <path d={'M'+x+' '+y+'L'+dots[(i+1)%6].join(' ')+'L'+dots[(i+3)%6].join(' ')} opacity=".64" strokeWidth="1.3"/>
        <path d={'M40 40L'+x+' '+y}/>
      </g>)}
      {dots.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="4.2" fill="var(--surface)"/>)}
      <circle cx="40" cy="40" r="9.5" fill="currentColor"/><circle cx="40" cy="40" r="4.3" stroke="var(--surface)"/>
    </>}
    {kind==='pages'&&<>
      {[16,8,0].map(n=><g key={n} transform={'translate('+-n/2+' '+n+')'}><rect x="22" y="6" width="44" height="52" rx="3" fill="var(--surface)"/><path d="M31 19H55M31 26H57M31 33H49M31 43H42"/><path d="M48 44L53 49L61 38" strokeWidth="2.5"/></g>)}
    </>}
    {kind==='tool'&&<>
      <path d="M11 27H45M11 53H30M43 53H69M58 27H69" strokeWidth="3"/>
      <rect x="42" y="17" width="16" height="20" rx="5" fill="var(--hint)" strokeWidth="2.5"/>
      <rect x="26" y="43" width="16" height="20" rx="5" fill="var(--hint)" strokeWidth="2.5"/>
    </>}
    {kind==='store'&&<>
      <path d="M10 19V55C10 69 63 69 63 55V19" fill="var(--surface)"/>
      <path d="M10 32C10 46 63 46 63 32M10 46C10 60 63 60 63 46"/>
      <ellipse cx="36.5" cy="19" rx="26.5" ry="10.5" fill="var(--wash)"/>
      <ellipse cx="36.5" cy="19" rx="19" ry="5.5" strokeDasharray="2 3" opacity=".6"/>
      <path d="M15 26V35M15 39V49M15 53V60M19 28V37M19 42V51M19 55V62" strokeWidth="1" opacity=".48"/>
      <circle cx="54" cy="48" r="15" fill="var(--surface)" strokeWidth="2.7"/>
      <path d="M65 60L75 72" strokeWidth="6"/>
      <circle cx="54" cy="48" r="10.5" fill="var(--good-wash)" stroke="none"/><path d="M47 47Q48 41 55 41"/>
    </>}
  </svg>
}
function Courier({step,failed}:{step:string|null;failed:boolean}){
  const ref=useRef<HTMLDivElement>(null)
  const receipt=step==='loop.observation'||step==='loop.context'
  useLayoutEffect(()=>{
    const el=ref.current!,drawing=el.parentElement!
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const bounds=drawing.getBoundingClientRect()
    const queue:Record<string,[string,number,number,number][]>={
      'loop.request':[['model-go',0,0,70],['request',-14,-28,35],['request',39,-24,9],['tool',-77,-23,0]],
      'loop.harness':[['model-go',5,0,75],['request',4,-27,28],['request',52,-24,6],['tool',-87,-25,0],['tool',-22,-17,-6]],
      'loop.tool':[['request',51,-22,0],['tool',-97,-25,-5],['tool',1,-17,-4]],
      'loop.environment':[['tool',48,-16,0],['tool',130,-20,3],['query',-50,-22,-9],['query',1,-26,-53],['service-go',0,-16,-87]],
      'loop.observation':[['service-return',3,5,-6],['observation',0,25,-12],['observation',-55,20,-9],['context',87,27,8],['context',22,18,-4],['context',-96,24,-9],['next',49,23,-8],['next',0,29,-13],['model-return',0,20,-10]],
      'loop.context':[['context',-73,23,-3],['next',48,22,-8],['next',-3,22,-9],['model-return',4,18,-5]],
    }
    const route=step&&queue[step]
    if(!route)return
    const frames=route.map(([pin,dx,dy,angle],i)=>{
      const r=drawing.querySelector('[data-pin="'+pin+'"]')!.getBoundingClientRect()
      const x=r.left+r.width/2-bounds.left+dx
      const y=r.top+r.height/2-bounds.top+dy
      const edge=!i||i===route.length-1
      return {transform:'translate('+(x-17)+'px,'+(y-17)+'px) rotate('+angle+'deg) scale('+(edge?.6:1)+')',opacity:edge?0:1}
    })
    const flight=el.animate(frames,{duration:receipt?1180:850,easing:'cubic-bezier(.25,.18,.21,1)',fill:'both',delay:50})
    return ()=>flight.cancel()
  },[step,receipt])
  return <div ref={ref} className="courier" aria-hidden="true">
    <svg viewBox="0 0 38 38" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {receipt?<g stroke="#126051" strokeWidth="1.65">
        <path d="M7 3H31V34L26 31L22 34L18 31L13 34L7 31Z" fill="#f8fff9"/>
        <path d="M12 9H26M12 14H22M12 19H17"/>
        <path d={failed?'M18 21L25 28M18 28L25 21':'M16 24L20 28L27 20'} stroke={failed?'#b6462e':'#0e9176'} strokeWidth="3"/>
      </g>:<g stroke="#172e74" strokeWidth="1.35">
        <path d="M3 3L35 18L3 34L9 19Z" fill="#fffdf1"/>
        <path d="M9 19L35 18L14 23L3 34Z" fill="#f3a566"/><path d="M9 19L35 18L2 3" strokeWidth="1.4"/>
      </g>}
    </svg>
  </div>
}
function Loop({active,compare,paused}:SceneProps){
  const [answer,setAnswer]=useState<number|null>(null)
  const [open,setOpen]=useState(false)
  const fail=open&&answer!==null
  const pick=(id:string)=>actions.choose('loop.'+id)
  const hit=(...keys:string[])=>keys.some(k=>[active,compare].includes('loop.'+k))
  const leaving=hit('request','harness','environment','tool')
  const running=hit('environment','tool')
  const back=hit('observation','context')
  const teaching=leaving||back||hit('model')
  return <>
    <div className={'agent-loop drawing'+(teaching?' showing':'')+(fail?' failure':'')} data-stage="" data-flow={back?'back':running?'search':leaving?'dispatch':teaching?'decide':'rest'}>
      <Courier step={active} failed={fail}/>
      <div className="system-edge"><span>Agent</span></div>
      <div className="outside-edge"><span>环境</span></div>
      <Paths paused={paused} edges={[
        {from:'model-go',to:'request',route:'y',active:leaving,arrow:false},
        {from:'request',to:'tool',active:leaving},
        {from:'tool',to:'query',active:running,arrow:false},
        {from:'query',to:'service-go',enter:'bottom',exit:'top',route:'y',active:running},
        {from:'service-return',to:'observation',exit:'top',enter:'bottom',route:'y',active:back,arrow:false,accent:fail?'amber':'green'},
        {from:'observation',to:'context',exit:'left',enter:'right',active:back,accent:fail?'amber':'green'},
        {from:'context',to:'next',exit:'left',enter:'right',active:back,arrow:false,accent:fail?'amber':'green'},
        {from:'next',to:'model-return',route:'y',active:back,accent:fail?'amber':'green'}
      ]}/>
      <div className={'actor model'+(back?' receiving':'')} data-pin="model">
        <i data-pin="model-return"/>
        <button className="actor-core" data-target="loop.model" onClick={()=>pick('model')}>
          <PlateIcon kind="model"/><strong>模型</strong><span>{back?fail?'改用别的查询':'追问是否激活':'决定查条款'}</span>
        </button>
        <i data-pin="model-go"/>
      </div>
      <button className={'context node'+(back?' receives':'')} data-pin="context" data-target="loop.context" onClick={()=>pick('context')}>
        <PlateIcon kind="pages"/>
        <span><strong>上下文</strong><small>{back?fail?'任务与超时信息':'任务与查回的条款':'任务、规则、证据'}</small></span>
      </button>
      <button className="harness" data-target="loop.harness" onClick={()=>pick('harness')}>
        <strong>Harness</strong><small>检查权限，调度工具</small>
      </button>
      <button className={'interface node'+(leaving?' dispatching':'')} data-target="loop.tool" data-pin="tool" onClick={()=>pick('tool')}>
        <PlateIcon kind="tool"/><span><strong>工具接口</strong><small>检索店铺手册</small></span>
      </button>
      <div className="actor service">
        <i data-pin="service-return"/>
        <button className="actor-core" data-target="loop.environment" onClick={()=>pick('environment')}>
          <PlateIcon kind="store"/><strong>检索服务</strong><span>{fail?'没有及时回应':'实际读取手册'}</span>
        </button>
        <i data-pin="service-go"/>
      </div>
      <button className={'path-end request'+(leaving?' outward':'')} data-pin="request" data-target="loop.request" onClick={()=>pick('request')}>
        <ArrowDownRight size={15}/><span>发出请求</span>
      </button>
      <button className={'path-end query'+(running?' outward':'')} data-pin="query" onClick={()=>pick('environment')}>执行查询</button>
      <button className={'path-end observation'+(back?' inward':'')} data-pin="observation" data-target="loop.observation" onClick={()=>pick('observation')}>
        <ArrowUpLeft size={15}/><span>{fail?'返回超时':'返回条款'}</span>
      </button>
      <button className={'path-end next'+(back?' inward':'')} data-pin="next" onClick={()=>pick('context')}>带入下一轮</button>
    </div>
    <div className="micro-test">
      <button className="experiment-toggle" onClick={()=>{
        if(stage.current.timed)actions.stop()
        setOpen(!open);setAnswer(null)
        if(open)actions.clear()
      }} aria-expanded={open}>{open?<RefreshCcw size={15}/>:<CircleHelp size={16}/>}{open?'还原正常查询':'如果检索服务超时了呢？'}</button>
      {open&&<div className="test-body">
        <p>检索请求超时后，模型能确定什么？</p>
        <div className="test-options">
          {['手册里没有退货条款','还没拿到这条证据','店铺一定不让退'].map((label,i)=>
            <button key={label} aria-pressed={answer===i} onClick={()=>{
              setAnswer(i)
              actions.choose('loop.observation','loop.context')
            }}>{label}</button>)}
        </div>
        {answer!==null&&<p className={'feedback'+(answer===1?' correct':'')} role="status">{answer===1?<><Check size={17}/>对。下一轮知道本次请求超时了，还得补查条款。</>:answer===0?'服务没有按时回应。只凭这一点，还不能判断手册里写了什么。':'超时只说明暂时拿不到结果。要判断能不能退，仍需查到这家店的条款。'}</p>}
      </div>}
    </div>
  </>
}
export const loop:Scene={
  action:'追踪一次查询',
  question:'模型决定查资料，究竟是谁去查的？',
  Render:Loop,targets:['loop.tool'],intro:'从查退货政策开始，走一遍请求和返回的路径。',
  steps:[
    {id:'loop.model',label:'模型',caption:'助手没读过这家店的条款。模型决定先查店铺政策。'},
    {id:'loop.request',label:'发出请求',caption:'它写下要查什么。此时有了查询请求，手里还没有条款。'},
    {id:'loop.harness',label:'调度请求',caption:'Harness 接住请求，检查参数和权限，调度检索工具。'},
    {id:'loop.environment',label:'检索服务',caption:'真正从手册里读出相关段落的，是环境中的检索服务。'},
    {id:'loop.observation',label:'返回观测',caption:'条款沿返回路径送回。Harness 把原文和出处加入上下文。'},
    {id:'loop.context',label:'下一轮上下文',caption:'如果条款还要区分是否激活，模型读到这一条，才知道该向你追问什么。'}
  ]
}
