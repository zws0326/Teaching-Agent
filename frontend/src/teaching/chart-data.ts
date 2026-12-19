export type Pair=[number,number]
export type Series={name?:string}&(
  {expr:string;samples:(number|null)[]}|{points:Pair[]}|{values:number[]}
)
export type ChartData={
  kind:'xy'|'line'|'scatter'|'bar'|'pie'|'histogram'
  xRange:Pair;yRange:Pair;xLabel:string;yLabel:string
  series:Series[];categories:string[];marks:{x:number;y:number;label?:string}[]
}

const numeric=(v:unknown):v is number=>typeof v==='number'&&Math.abs(v)<=1e9
const pair=(v:unknown):v is Pair=>Array.isArray(v)&&v.length===2&&v.every(numeric)
const bounds=(v:unknown)=>pair(v)&&v[0]<v[1]
const label=(v:unknown)=>typeof v==='string'&&v.trim().length>0&&v.length<=64
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)

/** Charts contain measured values. No expression, markup or path from
 * the wire is ever executed by the browser. */
export function validChart(data:unknown):data is ChartData{
  if(!record(data))return false
  const {kind,categories,marks,series}=data
  if(typeof kind!=='string'||!['xy','line','scatter','pie','histogram','bar'].includes(kind)||
     !bounds(data.xRange)||!bounds(data.yRange)||!label(data.xLabel)||!label(data.yLabel)||
     !Array.isArray(categories)||categories.length>24||!categories.every(label)||
     !Array.isArray(marks)||marks.length>16||!marks.every(m=>record(m)&&numeric(m.x)&&numeric(m.y)&&(m.label===undefined||label(m.label)))||
     !Array.isArray(series)||series.length>5||!series.length&&kind!=='xy')return false
  if(['bar','pie','histogram'].includes(kind)&&!categories.length)return false
  if(['pie','histogram'].includes(kind)&&series.length!==1)return false
  return series.every(s=>{
    if(!record(s)||s.name!==undefined&&!label(s.name))return false
    if(categories.length){
      return !('samples' in s||'points' in s)&&Array.isArray(s.values)&&s.values.length===categories.length&&
        s.values.every(numeric)&&(!['pie','histogram'].includes(kind)||s.values.every(v=>v>=0)&&s.values.some(v=>v>0))
    }
    if('points' in s)return !('samples' in s||'values' in s)&&Array.isArray(s.points)&&s.points.length>0&&s.points.length<=160&&s.points.every(pair)
    return kind==='xy'&&label(s.expr)&&Array.isArray(s.samples)&&s.samples.length===121&&
      s.samples.every(v=>v===null||numeric(v))
  })
}
