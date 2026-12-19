import {useLayoutEffect,useRef,type CSSProperties} from 'react'
import {hue,type Diagram} from './figures'
import {positions,connectors,type Shape} from './diagramLayout'
import {inkFrame} from './inkFrame'
import {ReadLine} from './ReadLine'
import {ComponentInk,Dense,Frames} from './Components'

type InkTiming=CSSProperties&{'--lag':string;'--duration':string}
const timing=(start:number,length:number):InkTiming=>({'--lag':start+'ms','--duration':length+'ms'})

function Outline({shape:s}:{shape:Shape}){
  const kind=s.node.shape
  if(kind==='text')return null
  if(kind==='point')return <circle r={s.w/2} style={{fill:'currentColor'}}/>
  if(s.plate&&kind!=='circle')return <path key={s.plate.path} d={s.plate.path}
    transform={'scale('+s.scale+') translate(-90 -77)'} strokeWidth={3/s.scale}
    pathLength={1} className="ta-trace"/>
  const {line,echo,hatch}=inkFrame(s.node.id,s.w,s.h,kind==='ellipse'||kind==='circle')
  return <>
    <path key={line} d={line} className="ta-trace ta-frame" pathLength={1}/>
    <g fill="none" className="ta-finish" pointerEvents="none">
      <path d={echo} strokeWidth="1.25" opacity=".72"/>
      {hatch&&<path d={hatch} strokeWidth="1.1" opacity=".38"/>}
    </g>
  </>
}

function Label({lines,x,y,font,edge=false}:{lines:string[];x:number;y:number;font:number;edge?:boolean}){
  const length=Math.max(1,...lines.map(line=>Array.from(line).reduce((n,c)=>n+(c.charCodeAt(0)<128?.58:1),0)))
  const w=length*font+6,h=lines.length*font*1.18
  return <foreignObject x={x-w/2} y={y-h/2} width={w} height={h}
    className={edge?'ta-relation':'ta-node-label'} style={{fontSize:font}}>
    <div className="ta-hand-label">{lines.map((line,i)=><ReadLine key={i} value={line}/>)}</div>
  </foreignObject>
}
function Node({s,ink,dims}:{s:Shape;ink:InkTiming;dims?:number[]}){
  const {node,x,y,font,lines}=s
  const style={...ink,transform:'translate('+x+'px,'+y+'px)',color:hue(node.color)}
  return <g style={style} className="ta-vertex" data-part={node.id} data-shape={node.shape}>
    <g transform={'rotate('+(node.rotate||0)+')'} className="ta-outline">
      {node.shape==='layer'||node.shape==='stack'||node.shape==='matrix'?
        <ComponentInk s={s} dims={dims}/>:<Outline shape={s}/>}
    </g>
    {!!lines.length&&<Label x={0} y={s.labelY} lines={lines} font={font} key={node.label}/>}
    {s.detail&&<text className="ta-measure ta-finish" x={0} y={s.bottomLabel} fill="currentColor"
      fontSize="20" textAnchor="middle">{s.detail}</text>}
  </g>
}

function Tip({x,y,angle}:{x:number;y:number;angle:number}){
  return <g className="ta-arrow-tip" transform={'translate('+x+' '+y+') rotate('+angle+')'}>
    <path fill="currentColor" stroke="currentColor" strokeWidth="1.55"
      d="M-19 -8 Q-8 -4 .8 0 Q-8 1.6 -18 8.6 Q-13 3.4 -5 0 Q-14 -3 -19 -8 Z"/>
  </g>
}
function Connection({wire,ink}:{wire:ReturnType<typeof connectors>[number];ink:InkTiming}){
  const {edge,path,p,q,head,tail,label,font}=wire
  return <g data-part={edge.id} data-from={edge.from} data-to={edge.to} className="ta-wire"
    style={ink} color={hue(edge.color||'ink')}>
    <path d={path} className="ta-hit"/>
    <path d={path} fill="none" stroke="currentColor" strokeWidth="3.1"
      className={edge.dashed?'ta-dashed':'ta-trace'} pathLength={edge.dashed?undefined:1}/>
    {edge.arrow!=='none'&&<Tip {...q} angle={head}/>}
    {edge.arrow==='both'&&<Tip {...p} angle={tail}/>}
    {edge.label&&<Label edge x={label.x} y={label.y} lines={[edge.label]} font={font}/>}
  </g>
}

export function DiagramDrawing({diagram}:{diagram:Diagram}){
  const ref=useRef<SVGSVGElement>(null)
  useLayoutEffect(()=>{
    const descriptions=new Map(diagram.nodes.map(n=>[n.id,n.label||n.id]))
    for(const group of diagram.groups||[])descriptions.set(group.id,group.label||group.id)
    for(const e of diagram.edges)descriptions.set(e.id,[descriptions.get(e.from),e.label,descriptions.get(e.to)].filter(Boolean).join(' → '))
    for(const g of ref.current!.querySelectorAll<SVGGElement>('[data-part]')){
      g.setAttribute('role','button')
      g.setAttribute('aria-label',descriptions.get(g.dataset.part!)!)
      g.tabIndex=0
    }
  },[diagram])
  const layout=positions(diagram)
  const wires=connectors(diagram,layout)
  const count=layout.shapes.size,unit=Math.min(575,1450/(count+wires.length*.65))
  // A tall board can scroll. Shrinking every row into the first viewport
  // made a long column look complete even when it was unreadable.
  const fonts=Array.from(layout.shapes.values()).filter(s=>s.lines.length).map(s=>s.font)
  const readable=fonts.length ? Math.ceil(layout.height*17/Math.min(...fonts)) : 0
  return <svg ref={ref} className="ta-diagram" viewBox={'0 0 '+layout.width+' '+layout.height} data-dense={count>5}
    onKeyDown={event=>{
      if(event.key!=='Enter'&&event.key!==' ')return
      event.preventDefault();event.stopPropagation()
      event.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))
    }}
    style={{'--readable-height':readable+'px'} as CSSProperties}>
    {diagram.groups&&<Frames groups={diagram.groups} shapes={layout.shapes} width={layout.width}/>}
    {wires.map((w,i)=>{
      const from=layout.shapes.get(w.edge.from)!,to=layout.shapes.get(w.edge.to)!
      const ink=timing((count+i*.65)*unit,Math.max(130,unit*.65))
      if(w.edge.dense&&from.node.shape==='layer'&&to.node.shape==='layer')
        return <Dense key={w.edge.id} edge={w.edge} from={from} to={to} ink={ink}/>
      return <Connection key={w.edge.id+'/'+w.edge.from+'/'+w.edge.to} wire={w} ink={ink}/>
    })}
    {Array.from(layout.shapes.values(),(s,i)=><Node s={s} key={s.node.id}
      dims={diagram.sizes?.[s.node.id]}
      ink={timing(i*unit,Math.max(145,unit))}/>)}
  </svg>
}
