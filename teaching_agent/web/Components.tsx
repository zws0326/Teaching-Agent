import type {CSSProperties} from 'react'
import {hue,type Group,type Edge} from './figures'
import {neurons,type Shape} from './diagramLayout'

type Ink=CSSProperties
const paper='var(--fig-paper)'
const ink='currentColor'
const seq=(n:number)=>Array.from({length:n},(_,i)=>i)
const tint=(pct:number)=>'color-mix(in srgb, currentColor '+pct+'%, '+paper+')'

function Planes({s,dims}:{s:Shape;dims?:number[]}){
  const count=dims?Math.min(5,1+Math.ceil(Math.log2(dims[2])*.7)):3
  const front=s.w*.63,h=s.h*.81,shear=s.h*.16
  const pitch=count===1?0:(s.w-front)/(count-1)
  const grid=6
  const outline='M0 0 L'+front+' '+(-shear)+' l0 '+h+' L0 '+h+'Z'
  const lines=seq(grid-1).map(i=>{
    const t=(i+1)/grid
    return 'M0 '+h*t+'l'+front+' '+(-shear)+'M'+(front*t)+' '+(-shear*t)+'v'+h
  }).join(' ')
  return <g className="ta-stack">
    {seq(count).reverse().map(i=><g key={i} transform={'translate('+((count-1)*pitch/2-front/2-i*pitch)+' '+((shear-h)/2-i*.6)+')'}>
      <path d={outline} fill={tint(i===0?7:12+i*3)} strokeWidth="2.3" className="ta-trace" pathLength={1}/>
      {i===0&&<g className="ta-finish">
        <path d={lines} strokeWidth="1.2" fill="none" opacity=".55"/>
        <g transform={'matrix(1 '+(-shear/front)+' 0 1 0 0)'} stroke="none">
          <rect x={front/6} y={h/6} width={front/2} height={h/2} fill={ink} opacity=".16"/>
          {[[1,3],[2,2],[3,1],[3,2]].map(([x,y])=>
            <rect key={x+'-'+y} x={x*front/6+1} y={y*h/6+1} width={front/6-2} height={h/6-2} fill={ink} opacity=".62"/>)}
          <rect x={front/6} y={h/6} width={front/2} height={h/2} stroke={ink} strokeWidth="2.25" fill="none"/>
        </g>
      </g>}
    </g>)}
  </g>
}

function Matrix({s}:{s:Shape}){
  const cells=s.node.cells!
  const w=s.w-18*s.scale,h=s.h,dx=w/cells[0].length,dy=h/cells.length
  const [r,c,k]=s.node.region||[0,0,0]
  return <g className="ta-matrix" transform={'translate('+(-w/2)+' '+(-h/2)+')'}>
    <path d={'M4 -1H-6V'+(h+1)+'H4 M'+(w-4)+' -1h10V'+(h+1)+'h-10'}
      className="ta-trace" fill="none" pathLength={1}/>
    <g className="ta-finish">
      {k>0&&<rect x={(c-1)*dx} y={(r-1)*dy} width={dx*k} height={dy*k}
        rx="5" strokeWidth="2.2" stroke={ink} fill={tint(13)} data-window={s.node.region?.join(',')}/>}
      {cells.map((rr,i)=>rr.map((v,j)=><text key={i+'-'+j} x={dx*(j+.5)} y={dy*(i+.5)}
        textAnchor="middle" dominantBaseline="central" fontSize={22*s.scale} fill={ink} stroke="none">{v}</text>))}
    </g>
  </g>
}

function NeuronLayer({s}:{s:Shape}){
  return <g className="ta-neurons">
    {neurons(s).map((y,i)=><g key={i} transform={'translate(0 '+y+')'}>
      <circle r={15*s.scale} fill={tint(9)} strokeWidth="2.5" className="ta-trace" pathLength={1}/>
      <circle r={5*s.scale} stroke="none" fill={ink} opacity=".76" className="ta-finish"/>
    </g>)}
    {(s.node.units||0)>6&&[-8,0,8].map(y=><circle key={y} cy={y*s.scale} r={2.1*s.scale} stroke="none" fill={ink}/>)}
  </g>
}

export function ComponentInk({s,dims}:{s:Shape;dims?:number[]}){
  return <>
    <rect x={-s.w/2} y={-s.h/2} width={s.w} height={s.h} fill="transparent" stroke="none"/>
    {s.node.shape==='matrix'?<Matrix s={s}/>:s.node.shape==='layer'?<NeuronLayer s={s}/>:<Planes s={s} dims={dims}/>}
  </>
}

export function Dense({edge,from,to,ink:timing}:{edge:Edge;from:Shape;to:Shape;ink:Ink}){
  const tips:string[]=[]
  const head=(x:number,y:number,u:number,v:number,radius:number)=>{
    const angle=Math.atan2(v-y,u-x),a=Math.cos(angle),b=Math.sin(angle)
    const p=u-a*radius,q=v-b*radius
    tips.push('M'+p+' '+q+'l'+(-7*a+3*b)+' '+(-7*b-3*a)+'l'+(-6*b)+' '+(6*a)+'Z')
  }
  const line=neurons(from).flatMap(a=>neurons(to).map(b=>{
    const x=from.x,y=from.y+a,u=to.x,v=to.y+b
    if(edge.arrow!=='none')head(x,y,u,v,17*to.scale)
    if(edge.arrow==='both')head(u,v,x,y,17*from.scale)
    return 'M'+x+' '+y+' L'+u+' '+v
  })).join(' ')
  const halfX=(from.x+to.x)/2
  const top=Math.min(from.y-from.up,to.y-to.up)
  return <g className="ta-wire ta-dense" data-part={edge.id} data-from={edge.from} data-to={edge.to}
    style={timing} color={hue(edge.color||'blue')}>
    <path d={line} className="ta-hit"/>
    <path d={line} stroke={ink} fill="none" strokeWidth="1.7" opacity=".49"
      className={edge.dashed?'ta-dashed':'ta-trace'} pathLength={edge.dashed?undefined:1}/>
    {!!tips.length&&<path className="ta-arrow-tip" d={tips.join(' ')} fill={ink} opacity=".73"/>}
    {edge.label&&<text x={halfX} y={top+5} fill={ink} textAnchor="middle" fontSize="19">{edge.label}</text>}
  </g>
}

export function Frames({groups,shapes,width}:{groups:Group[];shapes:Map<string,Shape>;width:number}){
  const boxes=new Map([...shapes].map(([id,s])=>[id,{l:s.x-s.half,r:s.x+s.half,t:s.y-s.up,b:s.y+s.down}]))
  const frames=groups.map(group=>{
    const members=group.members.map(id=>boxes.get(id)!)
    const l=Math.min(...members.map(m=>m.l))-15,r=Math.max(...members.map(m=>m.r))+15
    const t=Math.min(...members.map(m=>m.t))-18,b=Math.max(...members.map(m=>m.b))+15
    const crossings=members.filter(m=>m.t<t+36).map(m=>(m.l+m.r)/2).sort((a,b)=>a-b)
    const stations=[Math.max(0,l-35),...crossings,Math.min(width,r+35)]
    const gaps=stations.slice(1).map((x,i)=>{
      const start=stations[i]+(i?24:3)
      const end=x-(i===stations.length-2?3:24)
      const mid=(start+end)/2
      return {space:end-start,mid}
    })
    const gap=gaps.sort((a,b)=>b.space-a.space)[0]
    boxes.set(group.id,{l,r,t:t-12,b})
    return <g key={group.id} className="ta-enclosure" data-part={group.id} color={hue(group.color)}>
      <rect x={l} y={t} width={r-l} height={b-t} rx="16" stroke={ink}
        strokeDasharray="6 6" strokeWidth="1.9" fill={ink} fillOpacity=".033"/>
      {group.label&&<text x={gap.mid} y={t+6} fontSize="19" fill={ink} textAnchor="middle"
        textLength={Math.max(1,Math.min(group.label.length*19,gap.space))} lengthAdjust="spacingAndGlyphs">{group.label}</text>}
    </g>
  })
  return <>{frames.reverse()}</>
}
