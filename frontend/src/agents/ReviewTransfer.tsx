import { useState } from 'react'
import { ArrowRight, BadgeCheck, CircleHelp, RotateCcw, Ticket } from 'lucide-react'
import { read, save } from '../data'
import './transfer.css'

const scenarios=[
  {topic:'差旅报销',unit:'张车票',currency:'CNY',name:'元',rows:[['68','CNY'],['19','EUR'],['42','CNY'],['35','USD'],['26','EUR']]},
  {topic:'书店进货',unit:'笔货款',currency:'USD',name:'美元',rows:[['180','USD'],['390','USD'],['97','EUR'],['64','GBP'],['265','USD'],['120','USD']]},
  {topic:'旅行住宿',unit:'晚房费',currency:'EUR',name:'欧元',rows:[['86','EUR'],['127','EUR'],['78','EUR']]},
]
type TaskResult={index:number;exchange:number;divisor:number;solved:boolean}
function Picker({title,min,count,value,onChange}:{title:string;min:number;count:number;value:number|null;onChange:(n:number)=>void}){
  return <div className="transfer-pick" role="group" aria-label={title}>
    <span>{title}</span>
    <div>{Array.from({length:count-min+1},(_,i)=>i+min).map(n=><button key={n} aria-pressed={value===n} onClick={()=>onChange(n)}>{n}</button>)}</div>
  </div>
}
export function Transfer(){
  const [saved,store]=useState(()=>read<TaskResult|null>('transfer',null))
  const [index,change]=useState(saved?.index??0)
  const [exchange,setExchange]=useState<number|null>(saved?.exchange??null)
  const [divisor,setDivisor]=useState<number|null>(saved?.divisor??null)
  const [result,setResult]=useState(!!saved)
  const scenario=scenarios[index]||scenarios[0]
  const {rows,currency,name,topic,unit}=scenario
  const count=rows.length,required=rows.filter(row=>row[1]!==currency).length
  const right=exchange===required&&divisor===count
  const submit=()=>{
    if(exchange==null||divisor==null)return
    const item={index,exchange,divisor,solved:right}
    save('transfer',item)
    store(item)
    setResult(true)
  }
  const reset=(advance=false)=>{
    setResult(false);setExchange(null);setDivisor(null)
    if(advance)change((index+1)%scenarios.length)
  }
  return <div className="transfer">
    <div className="transfer-label"><Ticket size={19}/><span>换一道试试</span><b>{topic}</b></div>
    <p>这次有 {count} {unit}，统一换算成{currency==='CNY'?'人民币':name}（{currency}）。逐笔处理，最后求每{unit.slice(0,1)}的平均金额。</p>
    <div className="tickets">
      {rows.map(([amount,kind],i)=><div className={'ticket'+(result?kind===currency?' keep':' change':'')} key={i+'-'+amount} style={{animationDelay:i*55+'ms'}}>
        <span>{amount} <b>{kind}</b></span>
        {result&&<small>{kind===currency?'原值计入':'需要换算'}</small>}
      </div>)}
    </div>
    {!result?<><Picker title="要换算几笔？" count={count} min={0} value={exchange} onChange={setExchange}/>
      <Picker title="求平均时除以几？" count={count} min={1} value={divisor} onChange={setDivisor}/>
      <button className="primary" disabled={exchange===null||divisor===null} onClick={submit}>核对我的判断<ArrowRight size={15}/></button></>:
      <div className="transfer-verdict" role="status">
        <strong>{right?<><BadgeCheck size={18}/>两处都对了</>:<><CircleHelp size={17}/>再看看两种计数</>}</strong>
        <p>{exchange===required?required===0?'每笔都是目标币种，不用换汇。':'币种不同的 '+required+' 笔需要换算。':(
          '你选了 '+exchange+' 笔。'+(required===0?'全部都是 '+currency+'，直接把原值相加即可。':(
            '先排除 '+(count-required)+' 笔 '+currency+'，还剩 '+required+' 笔要换算。'
          )))}
          {divisor===count?'每一笔都要计入平均，所以除以 '+count+'。':'你选了除以 '+divisor+'。现在求的是全部 '+count+' '+unit+'的平均金额，分母要把没换汇的也算进去。'}</p>
        <div><button onClick={()=>reset()}><RotateCcw size={15}/>重试</button>
        <button onClick={()=>reset(true)}>换一道<ArrowRight size={15}/></button></div>
      </div>}
  </div>
}
