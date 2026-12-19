import {useId} from 'react'
import type {Pair} from '../../frontend/src/teaching/chart-data'
import {hue,type Plot,type Color} from './figures'
import {ReadLine} from './ReadLine'

const fmt=(v:number)=>String(Number(v.toPrecision(5)))
const clamp=(x:number,l:number,h:number)=>Math.min(h,Math.max(l,x))
function ticks([a,b]:Pair,count:number){
  const size=(b-a)/count,scale=10**Math.floor(Math.log10(size))
  const step=scale*([1,2,2.5,5,10].find(n=>n*scale>=size) || 10)
  const start=Math.ceil(a/step-1e-9)
  return Array.from({length:Math.max(0,Math.floor(b/step+1e-9)-start+1)},(_,i)=>Number(((start+i)*step).toPrecision(11)))
}
function equation(expr:string){
  return 'y = '+expr.replaceAll('**','^').replace(/(\d)\*(?=x\b)/g,'$1').replaceAll('*','·')
    .replace(/\^2\b/g,'²').replace(/\^3\b/g,'³').replaceAll('-','−')
}
export function Legend({plot}:{plot:Plot}){
  return <div className="ta-legend">{plot.series.map(s=>{
    const name='expr' in s?equation(s.expr):s.name
    return name && <button key={s.id} data-key={s.id} style={{color:hue(s.color)}}>
      <i/><ReadLine value={name}/>
    </button>
  })}</div>
}

const sliceColors:Color[]=['blue','orange','green','purple','red','ink']
function Pie({plot}:{plot:Plot}){
  const row=plot.series[0]
  if(!('values' in row))return null
  const sum=row.values.reduce((a,b)=>a+b,0)
  const at=(angle:number)=>[180+147*Math.sin(angle),190-147*Math.cos(angle)].join(' ')
  const gap=Math.min(43,344/row.values.length)
  let cursor=0
  return <svg viewBox="0 0 640 380" className="ta-plot" data-chart="pie">
    <g data-part={row.id}>
      {row.values.map((v,i)=>{
        const fraction=v/sum,from=cursor
        cursor+=Math.PI*2*fraction
        return <g key={i} fill={hue(sliceColors[i%sliceColors.length])}>
          {fraction===1?<circle cx="180" cy="190" r="147"/>:fraction>0 &&
            <path d={['M180 190 L',at(from),'A147 147 0',fraction>.5?1:0,1,at(cursor),'Z'].join(' ')} stroke="white" strokeWidth="3"/>}
          <g transform={'translate(374 '+(197+(i-(row.values.length-1)/2)*gap)+')'} fontSize={Math.min(22,gap*.82)}>
            <circle cy="-7" r="6"/><text x="16" className="ta-scale">{plot.categories[i]}</text>
            <text x="251" textAnchor="end">{fmt(100*fraction)}%</text>
          </g>
        </g>
      })}
    </g>
  </svg>
}
type Samples=Array<Pair|null>
// Clip segments to the actual graph before timing the stroke. Undefined
// samples and jumps across poles start a fresh subpath.
function pathOf(pts:Samples,top:number,bottom:number,sampled:boolean){
  let previous:Pair|null=null,connected=false,d=''
  for(const p of pts){
    const a=previous
    previous=p
    if(!a||!p){connected=false;continue}
    const dy=p[1]-a[1],dx=p[0]-a[0]
    if(Math.max(a[1],p[1])<top || Math.min(a[1],p[1])>bottom || sampled&&Math.abs(dy)>(bottom-top)*2){
      connected=false;continue
    }
    const clip=(v:number)=>{
      const y=clamp(v,top,bottom)
      const x=a[0]+(dy?dx*(y-a[1])/dy:0)
      return x.toFixed(2)+' '+y.toFixed(2)
    }
    if(!connected)d+='M'+clip(a[1])
    d+='L'+(dy?clip(p[1]):p[0].toFixed(2)+' '+p[1].toFixed(2))
    connected=p[1]>=top && p[1]<=bottom
  }
  return d
}
const labelWidth=(value:string)=>Array.from(value).reduce((a,c)=>a+(c.charCodeAt(0)<128?11.5:21),0)
function Axes({plot}:{plot:Plot}){
  const uid=useId()
  const {kind,categories,xRange,yRange,series}=plot
  const n=categories.length
  const [a,b]=n?[0,n]:xRange,[c,d]=yRange
  const top=34,bottom=355
  const equal=kind==='xy' && b-a===d-c
  const left=equal?159.5:56,right=equal?480.5:590
  const x=(v:number)=>left+(v-a)*(right-left)/(b-a)
  const y=(v:number)=>bottom-(v-c)*(bottom-top)/(d-c)
  const xo=clamp(x(0),left,right),yo=clamp(y(0),top,bottom)
  const span=(right-left)/Math.max(1,n)
  const bar=kind==='bar'||kind==='histogram'
  const bw=span*(kind==='histogram'?1:.64)/Math.max(1,series.length)
  const curves:Samples[]=series.map(s=>{
    if('samples' in s)return s.samples.map((v,i)=>v===null?null:[x(a+(b-a)*i/(s.samples.length-1)),y(v)])
    if('points' in s)return s.points.map(([u,v])=>[x(u),y(v)])
    return s.values.map((v,i)=>[x(i+.5),y(v)])
  })
  const labels:{x:number;y:number;w:number}[]=[]
  const marks=plot.marks.map(m=>[x(m.x),y(m.y)])
  const marked=(u:number,v:number)=>marks.some(([px,py])=>Math.abs(px-u)<13 && Math.abs(py-v)<13)
  const ys=ticks(yRange,7),xs=n?[]:ticks(xRange,equal?7:10)
  const xName=plot.xLabel,yName=plot.yLabel
  const points=plot.marks.map((m,i)=>{
      const [px,py]=marks[i],name=m.label||'('+fmt(m.x)+', '+fmt(m.y)+')'
      const w=labelWidth(name)
      const choices=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sy])=>{
        const tx=px+sx*15,ty=py+(sy>0?28:-14)
        const l=sx>0?tx:tx-w
        let cost=l<4||l+w>636||ty<23||ty>392?900:0
        if(xo>l-6&&xo<l+w+6||yo>ty-23&&yo<ty+8)cost+=50
        for(const pts of curves)for(const p of pts)if(p&&p[0]>l-4&&p[0]<l+w+4&&Math.abs(ty-7-p[1])<15)cost+=5
        if(labels.some(q=>q.x<l+w+5&&q.x+q.w>l-5&&Math.abs(q.y-ty)<27))cost+=180
        if(marks.some(([u,v])=>u>l-7&&u<l+w+7&&Math.abs(v-ty+7)<19))cost+=150
        return {cost,tx,ty,sx,l}
      })
      const best=choices.sort((a,b)=>a.cost-b.cost)[0]
      labels.push({x:best.l,y:best.ty,w})
      return <g key={m.id} data-part={m.id} data-point={[m.x,m.y].join(',')} color={hue(m.color || 'red')} className="ta-dot">
        <path d={'M'+xo+' '+py+'H'+px+'V'+yo} stroke="currentColor" fill="none" strokeDasharray="5 5" opacity=".64"/>
        <circle cx={px} cy={py} r="7" fill="currentColor" stroke="white" strokeWidth="2.5"/>
        <text x={best.tx} y={best.ty} textAnchor={best.sx===1?'start':'end'}>{name}</text>
      </g>
    })
  const occupied=(px:number,py:number)=>labels.some(q=>px>q.x-11 && px<q.x+q.w+11 && Math.abs(q.y-py)<19)
  return <svg className="ta-plot" viewBox={'0 0 640 '+(n&&xName!=='x'?432:398)} data-chart={kind}>
    <defs><clipPath id={uid}><rect x={left-5} y={top-5} width={right-left+10} height={bottom-top+10}/></clipPath></defs>
    <g className="ta-axis">
      {ys.map(t=><g key={t} transform={'translate(0 '+y(t)+')'}>
        <path className="ta-grid" d={'M'+left+' 0H'+right}/><path d={'M'+(xo-4)+' 0h8'}/>
        {t!==0 && !marked(xo,y(t))&&!occupied(xo-16,y(t)+6)&&<text x={xo-10} y="6" textAnchor="end">{fmt(t)}</text>}
      </g>)}
      {xs.map(t=><g key={t} transform={'translate('+x(t)+' 0)'}>
        <path className="ta-grid" d={'M0 '+top+'V'+bottom}/><path d={'M0 '+(yo-4)+'v8'}/>
        {t!==0 && !marked(x(t),yo)&&!occupied(x(t),yo+24)&&<text y={yo+24} textAnchor="middle">{fmt(t)}</text>}
      </g>)}
      <path d={'M'+left+' '+yo+'H'+(right+12)+'l-9 -5m9 5l-9 5 M'+xo+' '+bottom+'V'+(top-10)+'l-5 9m5 -9l5 9'}/>
      {a<=0&&b>=0&&c<=0&&d>=0&&!marked(xo,yo)&&!occupied(xo-10,yo+22)&&<text x={xo-10} y={yo+22} textAnchor="end">0</text>}
      {!n&&<text className="ta-axis-name" x={xName.length>2?right:right+22} y={xName.length>2?yo-13:yo+6} textAnchor={xName.length>2?'end':'start'}>{xName}</text>}
      {(!n||yName!=='y')&&<text className="ta-axis-name" x={xo+(xo>480?-12:12)} y={top-10} textAnchor={xo>480?'end':'start'}>{yName}</text>}
      {categories.map((v,i)=><text key={i} x={x(i+.5)} y={bottom+29} textAnchor="middle"
        fontSize={Math.min(22,(span-3)*21/Math.max(21,labelWidth(v)))}>{v}</text>)}
      {!!n && xName!=='x' && <text x={right} y={419} textAnchor="end">{xName}</text>}
    </g>
    {series.map((s,i)=>{
      const tint=hue(s.color),pts=curves[i]
      if(bar && 'values' in s)return <g key={s.id} data-part={s.id} fill={tint}>
        {s.values.map((v,j)=>{
          const px=x(j+.5)+(i-(series.length-1)/2)*bw,py=y(v)
          return <g key={j}>
            <rect x={px-bw/2+.65} width={Math.max(1,bw-1.3)} y={Math.min(yo,py)} height={Math.abs(py-yo)}
              rx={kind==='bar'?5:0} opacity=".89" className="ta-bar"/>
            {bw>27&&<text x={px} y={py+(v<0?21:-9)} textAnchor="middle" fontSize="19">{fmt(v)}</text>}
          </g>
        })}
      </g>
      const expr='expr' in s?s.expr:undefined
      const line=pathOf(pts,top,bottom,!!expr)
      return <g key={s.id} data-part={s.id} data-expr={expr} clipPath={'url(#'+uid+')'} color={tint}>
        {kind!=='scatter'&&line&&<g key={line}>
          <path d={line} className="ta-hit"/>
          <path d={line} pathLength={1} className="ta-curve ta-trace"/>
        </g>}
        {!expr && pts.map((p,j)=>p && <circle key={j} cx={p[0]} cy={p[1]} r="5.5" stroke="white" strokeWidth="2" fill="currentColor"/>)}
      </g>
    })}
    {points}
  </svg>
}
export function PlotDrawing({plot}:{plot:Plot}){
  return plot.kind==='pie'?<Pie plot={plot}/>:<Axes plot={plot}/>
}
