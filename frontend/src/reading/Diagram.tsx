import { PlayerBar } from './PlayerBar'
import { memo } from 'react'
import { ZoomIn, ZoomOut } from 'lucide-react'
import { type Figure, figures, type Experiment, experiments, pageURL, entry } from '../data'
import { reader, reveal } from '../reader'
import { useField } from '../store'
import { extension, type SceneProps, type Scene } from '../extension'
import { stage } from '../teaching/state'
import { experimentNumber, figureNumber } from './Navigation'

export function Table({columns,rows,unit}:{columns:string[]; rows:(string|number)[][]; unit?:string}){
  return <div className="table-wrap" tabIndex={0}>
    <table>{unit&&<caption>单位 · {unit}</caption>}
      <thead><tr>{columns.map((name,i)=><th scope="col" key={i}>{name}</th>)}</tr></thead>
      <tbody>{rows.map((row,i)=><tr key={i}>
        {row.map((cell,j)=>j?<td key={j}>{cell}</td>:<th key={j} scope="row">{cell}</th>)}
      </tr>)}</tbody>
    </table>
  </div>
}
const GenericDiagram=memo(function GenericDiagram({figure:f}:{figure:Figure}){
  const steps=f.steps || f.labels || []
  return <div className="generic-diagram drawing">
    {f.table&&<Table {...f.table}/>}
    {!!steps.length&&<ol>
      {steps.map((step,i)=><li key={i} data-target={typeof step==='string'?undefined:step.id}>
        {typeof step==='string'?step:<><strong>{step.label}</strong>{step.description&&<p>{step.description}</p>}</>}
      </li>)}
    </ol>}
    <p>{f.alt||f.caption||(!steps.length&&!f.table?f.teaching:'')}</p>
  </div>
})
const Drawing=memo(function Drawing({scene,...props}:SceneProps & {scene:Scene}){
  return <scene.Render {...props}/>
})
export function Diagram({figure:f}:{figure:Figure}){
  const zoomed=useField(reader,'zoom')===f.id
  const target=useField(stage,'target')
  const compare=useField(stage,'compare')
  const preview=useField(stage,'preview')
  const sight=useField(stage,'sight')
  const paused=useField(stage,'paused')
  const scene=extension.scenes?.[f.id]
  const here=(id:string|null)=>id&&(f.id===id||scene?.targets?.includes(id)||scene?.steps.some(s=>s.id===id||s.with===id))?id:null
  const focused=sight?null:here(target)
  const compared=sight?null:here(compare)
  const zoomLabel=zoomed?'恢复原图':'放大图示'
  return <figure className={'plate'+(zoomed?' enlarged':'')} id={f.id} data-target={f.id}>
    <figcaption><b>{figureNumber(f.id,figures.indexOf(f),f.number)}</b><span data-target={f.id+'.title'}>{f.title}</span>
      {entry.pdf && f.pdf&&<a href={pageURL(f.pdf)} target="_blank" rel="noreferrer" title="查看教材原图">原图</a>}
      <button className="icon" onClick={e=>{
        const parent=e.currentTarget.closest('figure')!
        reader.update({zoom:zoomed?null:f.id})
        requestAnimationFrame(()=>reveal(parent))
      }} aria-label={zoomLabel} aria-pressed={zoomed} title={zoomLabel}>
        {zoomed?<ZoomOut size={18}/>:<ZoomIn size={18}/>}
      </button>
    </figcaption>
    {scene?<Drawing scene={scene} id={f.id} active={focused} compare={compared} preview={here(preview)} paused={!!(focused||compared)&&paused}/>:<GenericDiagram figure={f}/>}
    <div data-board-slot=""/>
    {scene&&<PlayerBar id={f.id} scene={scene}/>}
  </figure>
}
export function Lab({experiment:x}:{experiment:Experiment}){
  const Component=extension.experiments?.[x.id]
  return <section className="lab" id={x.id} data-target={x.id}>
    <h3><b>{experimentNumber(x.id,experiments.indexOf(x),x.number)}</b>{x.title}</h3>
    {Component?<Component experiment={x}/>:<p>{x.lesson}</p>}
    <div data-board-slot=""/>
  </section>
}
