import {flushSync} from 'react-dom'
import {currentPage,deck,pageAnchor,pagePort} from '../../frontend/src/pages/catalogue'
import {extension,type Step} from '../../frontend/src/extension'
import {actions,blankInk,stage} from '../../frontend/src/teaching/state'
import {applyMark,covered,markSnapshot,tableSnapshot,mountInk,refreshInk,remainingInk,type MarkSpec,type Receipt} from './marks'
import './lesson.css'

export type PageAction=Partial<MarkSpec>&{page?:string;step?:string;position?:number;reset?:boolean}
const wait=(ms:number)=>new Promise<void>(done=>setTimeout(done,ms))
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const article=()=>document.querySelector<HTMLElement>('main>article')
const face=()=>article()?.querySelector<HTMLElement>('[data-page]')
let generation=0
let activeStep:Step|undefined

function plan(){
  const page=currentPage()
  const id=page?.figure
  const scene=id && extension.scenes?.[id]
  const steps:Step[]=scene?scene.steps:(page?.anchors||[]).filter(a=>a.kind==='step')
    .map(a=>({id:a.id,label:a.label||a.text,caption:a.text}))
  return {steps,id,scene,art:page?.art}
}

export function lessonSnapshot(){
  const {steps}=plan()
  return {marks:markSnapshot(),tables:tableSnapshot(),steps,activeStep:activeStep?.id,ready:deck.current.ready && !covered()}
}

function resetDemo(){
  generation++
  activeStep=undefined
  face()?.querySelectorAll('[data-lesson-step]').forEach(el=>el.removeAttribute('data-lesson-step'))
  pagePort.close()
  stage.update({...blankInk,autoplay:false,paused:false,segment:''})
}

function positionStep(item:Step,auto:boolean){
  const {id,scene,art}=plan()
  if(!id)return
  const sheet=face()
  sheet?.querySelectorAll('[data-lesson-step]').forEach(el=>el.removeAttribute('data-lesson-step'))
  activeStep=item
  if(art){
    pagePort.step(id,item.id)
  }else if(scene){
    extension.onTarget?.(item.id,item.with??null)
    stage.update({target:item.id,compare:item.with||null,step:item.id,scene:id,segment:item.caption,autoplay:auto,paused:false})
  }
}

function stepTarget(item:Step){
  const {scene,id,art}=plan()
  const target=pageAnchor(item.id)
  if(target)return target
  if(scene && stage.current.target===item.id && id)return pageAnchor(id)
  if(art && deck.current.step===item.id && id)return pageAnchor(id)
}

async function present(item:Step,valid:()=>boolean,auto:boolean):Promise<Receipt>{
  if(!valid())return {status:'page_changed'}
  flushSync(()=>positionStep(item,auto))
  await wait(24)
  if(!valid()||activeStep!==item)return {status:'step_interrupted'}
  const target=stepTarget(item)
  const view=article()
  if(!target || !view || !target.getClientRects().length)return {status:'step_unconfirmed'}
  const {art,scene}=plan()
  target.dataset.lessonStep=item.id
  const rect=target.getBoundingClientRect(),clip=view.getBoundingClientRect()
  if(rect.top<clip.top || rect.bottom>clip.bottom){
    view.scrollTop+=rect.top-clip.top-(clip.height-rect.height)/2
  }
  if(!scene && !art && !reduced.matches){
    target.animate([{transform:'translateX(-8px)',opacity:.45},{transform:'translateX(0)',opacity:1}],
      {duration:420,easing:'ease-out'})
  }
  refreshInk()
  // Let the authored motion or reading beat finish, without blocking the UI.
  const motions=art ? face()?.querySelector('.concept-art')?.getAnimations({subtree:true})||[]:[]
  const duration=motions.map(a=>Number(a.effect?.getComputedTiming().endTime)).filter(Number.isFinite)
  await wait(reduced.matches?780:Math.max(1390,...duration))
  if(!valid()||activeStep!==item)return {status:'step_interrupted'}
  const shown=stepTarget(item)?.getBoundingClientRect()
  if(!shown || !shown.width || !shown.height || shown.top>=clip.bottom || shown.bottom<=clip.top)return {status:'step_unconfirmed'}
  return {status:'applied',affected:[item.id]}
}

export function stopPresentation(){
  generation++
  if(activeStep)resetDemo()
}

export function mountLesson(){
  mountInk()
  let revision=deck.current.revision
  deck.subscribe(()=>{
    if(deck.current.revision===revision)return
    revision=deck.current.revision
    activeStep=undefined
    generation++
    stage.update({autoplay:false,paused:false,segment:''})
  })
  actions.clear=resetDemo
  actions.choose=(id,withId)=>{
    const planNow=plan()
    const step=planNow.steps.find(s=>s.id===id&&(!withId||s.with===withId))
    if(planNow.art){
      generation++
      activeStep=step
      return
    }
    if(step){
      generation++
      positionStep(step,false)
    }else stage.update({target:id,compare:withId||null})
  }
  actions.step=(id,direction)=>{
    const playlist=plan()
    if(playlist.id!==id)return
    const index=playlist.steps.findIndex(s=>s.id===activeStep?.id)
    const next=playlist.steps[index+direction]
    if(next){generation++;positionStep(next,false)}
  }
  actions.play=(id,start=0)=>{
    const playlist=plan()
    if(playlist.id!==id)return
    const token=++generation
    const valid=()=>token===generation && !covered()
    void (async()=>{
      for(const item of playlist.steps.slice(start)){
        if(!valid())break
        const receipt=await present(item,valid,true)
        if(receipt.status!=='applied')break
        while(valid()&&stage.current.paused)await wait(90)
      }
      if(token===generation)stage.update({autoplay:false,paused:false})
    })()
  }
  actions.pause=()=>stage.update({paused:true})
  actions.resume=()=>stage.update({paused:false})
}

export async function pageCommand(action:string,params:PageAction,revision:number,live:()=>boolean):Promise<Receipt>{
  const stable=()=>live() && revision===deck.current.revision
  if(!stable())return {status:'page_changed'}
  if(covered())return {status:'page_covered'}
  if(action==='navigate'){
    // A model may send a link and return together. Give its last stroke a
    // visible beat. Manual navigation and cancellation always take priority.
    if(remainingInk()>0)await wait(remainingInk())
    if(!stable() || covered())return {status:'page_changed'}
    if(!params.page || !pagePort.go(params.page,true,'teacher'))return {status:'page_unconfirmed'}
    const expected=deck.current.revision
    const leaf=face()
    await Promise.allSettled((leaf?.getAnimations()||[]).map(a=>a.finished))
    if(!deck.current.ready)await wait(45)
    return live() && deck.current.ready && currentPage()?.id===params.page &&
      expected===deck.current.revision && leaf?.dataset.page===params.page && !!leaf.offsetHeight
      ? {status:'applied',affected:[params.page]} : {status:'page_changed'}
  }
  if(!deck.current.ready || currentPage()?.id!==params.page)return {status:'page_changed'}
  if(action==='annotate' && params.kind)return applyMark(params as MarkSpec)
  if(params.reset){resetDemo();return {status:'applied'}}
  const {steps}=plan()
  const item=steps.find((s,i)=>s.id===params.step && (params.position===undefined || params.position===i))
  if(!item)return {status:'unknown_step'}
  const token=++generation
  return present(item,()=>stable() && !covered() && generation===token,true)
}
