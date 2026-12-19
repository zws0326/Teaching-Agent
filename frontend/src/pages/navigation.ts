import {flushSync} from 'react-dom'
import {save} from '../data'
import {reader,clearSelection,readingAnchor,requestMeasure,stopScroll} from '../reader'
import {actions,blankInk,stage,trace} from '../teaching/state'
import {currentPage,deck,pageIndex,pagePort,pageAnchors} from './catalogue'

// A throttled window can delay animation frames by a second. The book is
// committed synchronously. Wait for a normal frame when possible, otherwise
// measure the committed page before allowing the next action.
const nextLayout=()=>new Promise<'frame'|'layout'>(resolve=>{
  const frame=requestAnimationFrame(()=>{clearTimeout(timer);resolve('frame')})
  const timer=window.setTimeout(()=>{cancelAnimationFrame(frame);resolve('layout')},39)
})
function setReady(){
  const rev=deck.current.revision
  const page=currentPage()!
  void (async()=>{
    const clock=await nextLayout()
    if(deck.current.revision!==rev)return
    const mounted=document.querySelector<HTMLElement>('main > article [data-page]')
    if(!mounted||mounted.dataset.page!==page.id||!mounted.offsetWidth||!mounted.offsetHeight||!mounted.getClientRects().length)return
    // Font fallbacks already participate in layout. Do not block an answer
    // on a full font download. Every subsequent reflow remeasures the range.
    const anchors=pageAnchors()
    deck.update({ready:true})
    trace('page-ready',{id:page.id,rev,anchors:anchors.length,clock})
    if(import.meta.env.DEV)requestAnimationFrame(()=>{
      if(deck.current.revision===rev&&mounted.isConnected)trace('page-frame',{id:page.id,rev})
    })

    actions.sendState()
  })()
}
export function goPage(id:string,push=true,by:'student'|'teacher'|'restore'='student'){
  const next=pageIndex(id)
  if(next<0)return false
  const {pages,index,revision}=deck.current
  const target=pages[next]
  if(!target)return false
  const same=next===index
  if(by==='student'&&(stage.current.timed||stage.current.paused||stage.current.mic==='speech'||stage.current.recognizing))actions.stop()
  if(!same){
    deck.update({ready:false})
    stopScroll()
    if(by!=='restore')clearSelection()
  }
  const article=document.querySelector('main>article')
  if(article&&!same)article.scrollTop=0
  flushSync(()=>{
    reader.update({node:target.node,toc:false,settings:false,following:true,zoom:null})
    if(!same){
      stage.update({...blankInk,...(by==='teacher'?{}:{short:null})})
      deck.update({index:next,revision:revision+1,step:'',pulse:0,direction:next>index?1:-1})
    }
  })
  if(!same)setReady()
  const hash='#'+encodeURIComponent(target.id)
  if(push&&location.hash!==hash)history.pushState(null,'',hash)
  else if(by!=='student'&&location.hash!==hash)history.replaceState(null,'',hash)
  if(!stage.current.active&&by!=='teacher')save('place',readingAnchor())
  requestMeasure()
  return true
}
export function enablePages(){
  pagePort.go=goPage
  pagePort.step=(id,step)=>{
    const p=currentPage()
    if(!p||p.figure!==id||!p.anchors.some(a=>a.kind==='step'&&a.id===step))return false
    deck.update({step,pulse:deck.current.pulse+1})
    return true
  }
  pagePort.close=()=>deck.update({step:'',pulse:0})
  setReady()
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||reader.current.settings||reader.current.toc||
      e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable],dialog,.tutor,.exposition,.drawing,.lab'))return
    const key=e.key
    const d=key==='ArrowRight'||key==='PageDown'?1:key==='ArrowLeft'||key==='PageUp'?-1:0
    if(!d)return
    const p=deck.current.pages[deck.current.index+d]
    if(p){e.preventDefault();goPage(p.id)}
  })
}
