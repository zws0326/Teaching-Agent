import { course } from '../data'
import { Store } from '../store'
/** Only this course extension knows the currency experiment's shape. */
export interface LabData {
  model:string;date:string;maxRounds:number;eurPerUsd:string
  calcCallId:string;totalUsd:string;meanUsd:string
  inputs:{id:string;quarter:number;currency:string;amount:string;usd:string;callId:string|null;receipt:string|null}[]
  runs:{id:string;condition:string;roundCount:number;toolCount:number;outcome:string;explanation:string}[]
  contrast:{model:string;date:string;totalUsd:string;shortUsd:string}
}
export const lab = course.lab as LabData
export const experimentState = new Store({
  q1Currency:'USD' as 'USD'|'EUR',
  condition:'exp.full',
  expandRuns:false,
  showChange:false,
  guess:null as number|null,divisor:null as number|null,
})
export const money=(v:number|string)=>Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
export const formatInt=(v:string)=>Number(v).toLocaleString('en-US')
export const quarters=['第一季度','第二季度','第三季度','第四季度']
// Work in cents. Round each conversion before summing, just as the tool does.
export function ledger(variant:boolean) {
  const rows=[...lab.inputs].sort((a,b)=>a.quarter-b.quarter).map(item=>{
    const change=variant&&item.quarter===1
    const rate=lab.eurPerUsd
    const scale=10**(rate.split('.')[1]?.length||0)
    const divisor=Math.round(Number(rate)*scale)
    const cents=change?Math.floor((Number(item.amount)*scale*100+divisor/2)/divisor):Math.round(Number(item.usd)*100)
    return {...item,currency:change?'EUR':item.currency,usd:money(cents/100),cents,change}
  })
  const cents=rows.reduce((total,row)=>total+row.cents,0)
  const mean=Math.round(cents/rows.length)
  return {rows,total:money(cents/100),mean:money(mean/100),count:rows.filter(r=>r.currency!=='USD').length}
}
