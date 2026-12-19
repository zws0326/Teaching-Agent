import {Fragment,memo,useLayoutEffect,useRef,type ReactNode} from 'react'
import {Bookmark,ChevronDown,ChevronLeft,ChevronRight,List,PenLine,SquarePen} from 'lucide-react'
import {book,chapterLabel,entry,experiments,figures,getLesson,nodes,review} from '../data'
import {extension} from '../extension'
import {onThisPage,reader,toggleMark} from '../reader'
import {useField,useStore} from '../store'
import {Diagram,Lab,Table} from '../reading/Diagram'
import {Contents,Settings} from '../reading/Navigation'
import {AnswerField} from '../reading/Practice'
import {actions,stage} from '../teaching/state'
import {Chorus} from '../teaching/Chorus'
import {deck,pagePort,stages,stageLabels,type CoursePage} from './catalogue'
import {Illustration} from './Illustration'
import {TeacherBoard} from './TeacherBoard'
import './deck.css'

const chapterTitle=(value:string)=>value.split(/(\b[A-Za-z]+(?: [A-Za-z]+)*\b)/g).map((s,i)=>i%2?<em key={i}>{s}</em>:s)
function Head({open}:{open:boolean}){
  const {settings,toc,marks}=useStore(reader)
  const marked=marks.some(onThisPage)
  const close=()=>actions.close()
  return <header className="masthead course-head">
    <div className="mast-inner">
      <button className="deck-brand" aria-label="打开课程目录" onClick={()=>reader.update({toc:true,settings:false})}>
        <svg aria-hidden="true" viewBox="0 0 42 34" width="39" height="32" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 7 Q14 2 5 5 L5 27 Q14 24 21 29 Q28 24 37 27 L37 5 Q28 2 21 7 L21 29"/>
          <path d="M2 7 L2 30 Q12 27 20 31 M40 7 V30 Q29 27 22 31"/>
        </svg>
        <span>{chapterTitle(book.title)}</span>
      </button>
      <button className="chapter-menu" onClick={()=>reader.update({toc:true,settings:false})} aria-label={'本章目录 · '+entry.title}>
        <i className="slashes"/><span>{chapterLabel}<b>·</b>{chapterTitle(entry.title)}</span><ChevronDown size={16}/>
      </button>
      <div className="deck-actions">
        <a className="free-entry" href="/?page=classroom" title="进入自由课堂" aria-label="自由课堂"
          onClick={()=>{try{
            sessionStorage.setItem('teaching:return',JSON.stringify([book.id,entry.id,deck.current.pages[deck.current.index]?.id]))
          }catch{/* Storage may be disabled. */}}}>
          <SquarePen size={18} strokeWidth={1.75}/><span>自由课堂</span>
        </a>
        {!open&&<><button className="icon font-toggle" title="阅读设置" aria-label="阅读设置" aria-expanded={settings} onClick={()=>reader.update({settings:!settings})}>Aa</button>
          <button className="icon bookmark" title={marked?'移除书签':'添加书签'} aria-label={marked?'移除书签':'添加书签'} onClick={toggleMark} aria-pressed={marked}><Bookmark size={20} fill={marked?'currentColor':'none'}/></button></>}
        <button className={'index-switch'+(open?' small':'')} onClick={()=>reader.update({toc:true,settings:false})} aria-label="目录" title="目录" aria-expanded={toc}>
          <List size={21}/>{!open&&<span>目录</span>}
        </button>
        {open&&<button className="end-class" onClick={close}>结束讲解</button>}
      </div>
    </div>
    {settings&&<Settings/>}
    {toc&&<Contents/>}
  </header>
}
export function Underline(){
  return <svg aria-hidden="true" className="vermilion" viewBox="0 0 292 20" preserveAspectRatio="none">
    <path d="M1 17 C64 4 167 -2 237 4 Q270 5 291 9 C215 5 121 11 42 16 Q16 18 1 17Z" fill="currentColor"/>
  </svg>
}
function PageTitle({page,short=false}:{page:CoursePage;short?:boolean}){
  return <div className="title-block">
    <i className="slashes" aria-hidden="true"/>
    <h1 className={'deck-title'+(short?' compact':'')} data-length={page.title.length>13?'long':undefined}
      data-wide={!short&&page.title.length+(page.term?.length||0)*.5>8||undefined}>
      <span data-target={page.id+'.title'}>{page.title}</span>
      {page.term&&<em data-target={page.id+'.term'}>{page.term}<Underline/></em>}
    </h1>
  </div>
}
// Keep short Chinese words together across the narrow board. Inline text
// remains selectable and each owning anchor still spans its literal phrase.
const chineseWords=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh-Hans',{granularity:'word'}):null
function typeset(value:string,keepWords=false){
  return value.split(/(\b[a-zA-Z][a-zA-Z0-9_]*_[a-zA-Z_0-9]+|[0-9][0-9,]*(?:\.[0-9]+)?)/g).map((frag,i)=>!frag?null:
    i%2?frag.includes('_')?<code key={i}>{frag}</code>:<span key={i} className="page-digit">{frag}</span>:
    keepWords&&chineseWords?Array.from(chineseWords.segment(frag),({index,isWordLike,segment})=>
      isWordLike&&segment.length>1&&segment.length<=6?<span className="word-unit" key={i+'-'+index}>{segment}</span>:segment):frag)
}
function Text({page}:{page:CoursePage}){
  const {text}=page
  const brief=!page.art&&text.length<=84
  const words=page.anchors.filter(a=>a.kind==='word'&&a.id!==page.id+'.term'&&text.includes(a.text)).map(a=>({...a,pos:text.indexOf(a.text)})).sort((a,b)=>a.pos-b.pos||b.text.length-a.text.length)
  const line=(start:number,end:number)=>{
    const parts:ReactNode[]=[]
    let cursor=start
    for(const a of words){
      if(a.pos<cursor||a.pos+a.text.length>end)continue
      parts.push(<Fragment key={a.id+'-before'}>{typeset(text.slice(cursor,a.pos),brief)}</Fragment>)
      parts.push(<span key={a.id} data-target={[a.id,a.alias].filter(Boolean).join(' ')}
        className={a.accent?'page-key':'page-term'}>{typeset(a.text,brief)}</span>)
      cursor=a.pos+a.text.length
    }
    return [...parts,<Fragment key="tail">{typeset(text.slice(cursor,end),brief)}</Fragment>]
  }
  // Let a short pair of clauses wrap at a meaningful pause instead of
  // stranding the final character of a word on the next line.
  const split=page.art&&text.length<=34&&[...text.matchAll(/[，。]/g)].map(m=>m.index!+1)
    .filter(at=>at>=9&&at<=17&&text.length-at>=7&&text.length-at<=17&&
      !words.some(w=>w.pos<at&&w.pos+w.text.length>at))
    .sort((a,b)=>Math.abs(a-text.length/2)-Math.abs(b-text.length/2))[0]
  const parts=split?<><span className="thought">{line(0,split)}</span><span className="thought">{line(split,text.length)}</span></>:line(0,text.length)
  return <div data-paragraph="" id={page.id+'.paragraph'} className="deck-paragraph">
    <p className="prose deck-copy" data-brief={brief||undefined} data-target={page.id+'.body'}>{parts}</p>
  </div>
}
function Trail({page}:{page:CoursePage}){
  return <div className="idea-path">
    {page.trail?.map((text,i)=><Fragment key={i}>
      {i>0&&<svg aria-hidden="true" viewBox="0 0 74 26" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.3"><path d="M3 15 Q34 10 70 13 M58 4 L71 13 L58 22"/></svg>}
      <span data-target={page.id+'.item'+(i+1)}><i>{String(i+1).padStart(2,'0')}</i><b>{text}</b></span>
    </Fragment>)}
  </div>
}
function Explain({page}:{page:CoursePage}){
  const Widget=page.widget&&extension.widgets&&Object.hasOwn(extension.widgets,page.widget)&&extension.widgets[page.widget]
  return <>
    <PageTitle page={page} short/>
    <Text page={page}/>
    {page.trail&&<Trail page={page}/>}
    {page.formula&&<p className="equation" data-target={page.id+'.formula'}>{page.formula}</p>}
    {Widget&&<div className={'deck-widget widget-'+page.widget}><Widget/></div>}
  </>
}
function Practice({page}:{page:CoursePage}){
  const q=page.review?review.find(q=>q.id===page.exercise):null
  const rubric=q?.rubric||getLesson(page.node)?.answer
  return <div className="page-practice" data-quiz={page.exercise} data-target={q?.id}>
    <div className="problem-line"><PenLine size={23}/>{page.review?'迁移练习':'想一想'}</div>
    <PageTitle page={page} short/>
    <Text page={page}/>
    {rubric&&<AnswerField question={page.text} rubric={rubric} id={page.exercise!} showTitle={false}/>}
  </div>
}
const Face=memo(function Face({page}:{page:CoursePage}){
  const f=page.media==='figure'&&figures.find(f=>f.id===page.figure)
  const e=page.media==='experiment'&&experiments.find(e=>e.id===page.experiment)
  const block=page.block
  if(f)return <Diagram figure={f}/>
  if(e)return <Lab experiment={e}/>
  if(page.exercise)return <Practice page={page}/>
  if(block?.type==='table')return <><PageTitle page={page} short/><Table columns={block.headers} rows={block.rows}/></>
  if(block?.type==='code')return <><PageTitle page={page} short/><pre className="deck-code"><code>{block.code}</code></pre></>
  if(page.stage==='definition'&&page.art)return <>
    <PageTitle page={page}/><Text page={page}/><Illustration page={page}/>
  </>
  return <Explain page={page}/>
})
function Foot({current,index,open}:{current:CoursePage;index:number;open:boolean}){
  const pages=deck.current.pages
  const group=pages.filter(p=>p.node===current.node)
  const members=group.filter(p=>p.stage===current.stage)
  const active=members.indexOf(current)
  const prev=pages[index-1],next=pages[index+1]
  const selected=useField(reader,'quote')
  return <nav className="deck-nav" aria-label="课件翻页">
    <button className="leaf-count" onClick={()=>reader.update({toc:true})} title="本章目录" aria-label={'第 '+(index+1)+' 页，共 '+pages.length+' 页'}>
      <strong>{String(index+1).padStart(2,'0')}</strong><span>/</span>{pages.length}
    </button>
    <div className="stage-switch">
      <button className="prev-leaf" disabled={!prev} onClick={()=>prev&&pagePort.go(prev.id)} aria-label="上一页" title={prev?.title}><ChevronLeft size={25}/></button>
      {stages.map(s=>{
        const start=group.find(p=>p.stage===s)
        if(!start)return null
        const on=current.stage===s
        return <button key={s} className="stage-label" onClick={()=>pagePort.go(start.id)}
          aria-label={stageLabels[s]} aria-current={on?'step':undefined}><span>{stageLabels[s]}{on&&<Underline/>}</span>
          {on&&members.length>1&&<small>{active+1}/{members.length}</small>}
        </button>
      })}
      <button className="next-leaf" disabled={!next} onClick={()=>next&&pagePort.go(next.id)} aria-label="下一页" title={next?.title}><ChevronRight size={25}/></button>
    </div>
    {!open?<button className="call-teacher" onClick={actions.open} aria-label="问老师"><Chorus cover/>{selected?'问这句话':'问老师'}</button>:
      <button className="page-index" onClick={()=>reader.update({toc:true})} aria-label="本章页码">{index+1}<span> / {pages.length}</span></button>}
  </nav>
}
export function Deck(){
  const {pages,index,direction}=useStore(deck)
  const opened=useField(stage,'opened')
  const page=pages[index]
  const sheet=useRef<HTMLElement>(null)
  useLayoutEffect(()=>{
    const title=nodes.find(n=>n.id===page.node)?.title
    document.title=page.title+' · '+(title&&title!==page.title?title+' · ':'')+book.title
  },[page])
  useLayoutEffect(()=>{
    const el=sheet.current!
    el.scrollTop=0
    const reflow=()=>el.toggleAttribute('data-overflow',el.scrollHeight>el.clientHeight+3)
    const ro=new ResizeObserver(reflow)
    ro.observe(el)
    if(el.firstElementChild)ro.observe(el.firstElementChild)
    reflow()
    return ()=>ro.disconnect()
  },[page])
  return <div className="classroom" data-open={opened} data-stage={page.stage}>
    <Head open={opened}/>
    <div className="spread">
      <main className="course-leaf">
        <article ref={sheet} aria-label="课件" tabIndex={-1}>
          <section id={page.media||page.review?page.id+'.page':page.id} key={page.id} data-lesson={page.node}
            data-target={[page.node,page.media?'':page.id].filter(Boolean).join(' ')} data-page={page.id}
            data-type={page.media||page.stage} data-illustrated={!!page.art||undefined}
            className="page-content" data-direction={direction} aria-label={page.title}>
            <Face page={page}/>
            <div data-board-slot=""/>
          </section>
        </article>
        <Foot current={page} index={index} open={opened}/>
      </main>
      <TeacherBoard open={opened}/>
    </div>
  </div>
}
