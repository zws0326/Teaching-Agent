import {memo,useLayoutEffect,useRef,useState} from 'react'
import {Maximize2,X} from 'lucide-react'
import {followStroke} from '../../frontend/src/teaching/Pencil'
import {stage} from '../../frontend/src/teaching/state'
import {useStore} from '../../frontend/src/store'
import {DiagramDrawing} from './Diagram'
import {Legend,PlotDrawing} from './Plot'
import {partsOf,pick,unpick,type Figure} from './figures'
import {ReadLine} from './ReadLine'
import './figure.css'

const labels={plot:'坐标和数据图',diagram:'示意图',open:'放大查看',close:'关闭大图'}
function Drawing({figure}:{figure:Figure}){
  return <>
    <div className="ta-fig-meta">
      {figure.title && <span className="ta-fig-title"><ReadLine value={figure.title}/></span>}
      {figure.family==='plot'&&<Legend plot={figure}/>}
    </div>
    {figure.family==='plot'?<PlotDrawing plot={figure}/>:<DiagramDrawing diagram={figure}/>}
  </>
}
export const Illustration=memo(function Illustration({figure,id:figureId}:{figure:Figure;id:string}){
  const ref=useRef<HTMLDivElement>(null)
  const dialog=useRef<HTMLDialogElement>(null)
  const [large,zoom]=useState(false)
  const selection=useStore(pick)
  const picked=selection.figureId===figureId?selection.part:''
  const chosen=partsOf(figure).some(p=>p.id===picked)?picked:''
  const name=figure.title||labels[figure.family]
  useLayoutEffect(()=>{
    const root=ref.current!
    let end:(()=>void)|undefined
    function trace(e:AnimationEvent) {
      const path=e.target
      if(!['ta-draw','ta-outline-pass'].includes(e.animationName)||!stage.current.turn||!(path instanceof SVGPathElement)||path.closest('dialog'))return
      end?.()
      end=followStroke(path)
    }
    root.addEventListener('animationstart',trace)
    return ()=>{end?.();root.removeEventListener('animationstart',trace)}
  },[])
  useLayoutEffect(()=>{
    if(!chosen && picked)unpick()
    if(large && !dialog.current?.open)dialog.current?.showModal()
    for(const item of ref.current!.querySelectorAll<HTMLElement>('[data-part],[data-key]')){
      const id=item.dataset.part||item.dataset.key!
      item.toggleAttribute('data-accented',chosen?chosen===id:figure.focus.includes(id))
      item.toggleAttribute('data-picked',chosen===id)
    }
  },[chosen,picked,figure,large])
  return <div className="ta-figure" ref={ref} data-figure-rev={figure.revision}
    data-selected={chosen||undefined} role="group" aria-label={name}
    onClick={ev=>{
      const target=(ev.target as Element).closest<HTMLElement>('[data-part],[data-key]')
      if(!target)return
      const id=target.dataset.part||target.dataset.key!
      if(id===chosen)unpick()
      else pick.update({figureId,part:id})
      if(!large&&!matchMedia('(pointer:coarse)').matches)
        document.querySelector<HTMLTextAreaElement>('.ta-compose textarea')?.focus({preventScroll:true})
    }}>
    <Drawing figure={figure}/>
    <button className="ta-zoom" aria-label={labels.open} title={labels.open} onClick={()=>zoom(true)}><Maximize2 size={17}/></button>
    {large&&<dialog ref={dialog} className="ta-large" aria-label={name}
      onKeyDown={e=>e.stopPropagation()} onClose={()=>zoom(false)}>
      <button className="ta-close-large" aria-label={labels.close} onClick={()=>dialog.current?.close()}><X size={23}/></button>
      <Drawing figure={figure}/>
    </dialog>}
  </div>
})
