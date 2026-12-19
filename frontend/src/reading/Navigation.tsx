import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, BookMarked, Bookmark, Check, ChevronDown, ChevronRight, List, Minus, NotebookPen, Plus, Search, Trash2, X } from 'lucide-react'
import { book, chapterTitle, chapterURL, course, courses, entry, experiments, figures, getLesson, nodes, pageURL, parts, read, review, save } from '../data'
import { adjustFont, goTo, onThisPage, reader, readingAnchor, restoreAnchor, toggleMark, type ReadingAnchor } from '../reader'
import { useField, useStore } from '../store'
import { extension } from '../extension'
import { actions, closeTeacher, stage } from '../teaching/state'
import {deck,pagePort,paged,pageFor} from '../pages/catalogue'

interface Note { id:string; text:string; quote:string; node:string; anchor:ReadingAnchor }
export function follow(id:string) {
  if(paged()){pagePort.go(id);return}
  if(stage.current.opened)closeTeacher(false)
  else if(stage.current.target||stage.current.timed)actions.clear()
  goTo(id)
}
const menuName = (p:typeof parts[number])=>extension.partTitles?.[p.id]||p.title
export function Rail() {
  const tracks = [...parts.map(part=>({label:menuName(part),id:part.nodes[0],nodes:part.nodes})),...(review.length?[{label:'思考题',id:'review',nodes:[] as string[]}]:[])]
  const node = useField(reader,'node')
  const percent = useField(reader,'percent')
  const atReview = percent>96 && document.getElementById('review')?.getBoundingClientRect().top! < innerHeight*.45
  if (parts.length===1) return null
  return <nav className="rail" aria-label="本章导航">
    {tracks.map((item,i)=><button key={item.id} aria-current={(atReview?item.id==='review':item.nodes.includes(node))?'location':undefined} onClick={()=>follow(item.id)}>
      <span className="rail-tick"/><span className="rail-index">{(i+1).toString().padStart(2,'0')}</span>
      <span className="rail-title">{item.label}</span>
    </button>)}
  </nav>
}
export function Header(){
  const {scrolled,percent,marks,node,toc,settings}=useStore(reader)
  const marked=marks.some(m=>m.node===node)
  const name=marked?'移除书签':'添加书签'
  return <header className="masthead">
    <div className="mast-inner">
      <a className="identity" href="#start" onClick={e=>{e.preventDefault();follow('start')}}>
        <img src="/book.svg" alt="" width="33" height="33"/><strong>{book.title}</strong>
      </a>
      {scrolled && <div className="running-title">{chapterTitle}</div>}
      <nav className="page-tools" aria-label="阅读工具">
        <div className="meter" role="progressbar" aria-label="阅读进度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <div><i style={{width:percent+'%'}}/></div><span>{percent}%</span>
        </div>
        <button className="icon font-toggle" title="阅读设置" aria-label="阅读设置" aria-expanded={settings} onClick={()=>reader.update({settings:!settings})}>Aa</button>
        <button className="icon bookmark" title={name} aria-label={name} aria-pressed={marked} onClick={toggleMark}><Bookmark size={19} fill={marked?'currentColor':'none'}/></button>
        <i className="divider"/>
        <button className="toc-trigger" onClick={()=>reader.update({toc:true,settings:false})} aria-expanded={toc} aria-label="目录"><List size={20}/><span>目录</span></button>
      </nav>
    </div>
    <div className="mobile-progress"><i style={{width:percent+'%'}}/></div>
    {settings&&<Settings/>}
    {toc&&<Contents/>}
  </header>
}
export function Settings(){
  const font=useField(reader,'font')
  const container=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const close=(e:PointerEvent)=>{
      if(e.target instanceof Element&&!container.current?.contains(e.target)&&!e.target.closest('.font-toggle'))reader.update({settings:false})
    }
    document.addEventListener('pointerdown',close)
    return ()=>document.removeEventListener('pointerdown',close)
  },[])
  return <div className="settings" role="group" aria-label="阅读设置" ref={container}>
    <div><span>字号</span>
      <div className="scale">
        <button className="icon" aria-label="缩小字号" disabled={font.size<=16} onClick={()=>adjustFont({size:font.size-1})}><Minus size={17}/></button>
        <output>{font.size}</output>
        <button className="icon" aria-label="放大字号" disabled={font.size>=26} onClick={()=>adjustFont({size:font.size+1})}><Plus size={17}/></button>
      </div>
    </div>
    <div><span>字体</span><div className="choices">
      <button aria-pressed={font.face==='serif'} onClick={()=>adjustFont({face:'serif'})} style={{fontFamily:'var(--display)'}}>宋体</button>
      <button aria-pressed={font.face==='sans'} onClick={()=>adjustFont({face:'sans'})}>黑体</button>
    </div></div>
    <div><span>纸色</span><div className="papers">
      {(['ivory','plain','night'] as const).map((paper,index)=><button key={paper} data-swatch={paper} aria-pressed={font.paper===paper} aria-label={['暖白','纯白','夜读'][index]} onClick={()=>adjustFont({paper})}>{font.paper===paper&&<Check size={16}/>}</button>)}
    </div></div>
  </div>
}
export function Contents(){
  const {node,marks}=useStore(reader)
  const modal=useRef<HTMLDialogElement>(null)
  const [tab,setTab]=useState('目录')
  const [query,setQuery]=useState('')
  const [notes,setNotes]=useState(()=>read<Note[]>('notes',[]))
  const [newNote,inputNote]=useState('')
  const [shelf,setShelf]=useState(false)
  const dismiss=()=>reader.update({toc:false})
  const jump=(anchor:ReadingAnchor)=>{
    dismiss()
    if(paged()){
      const target=pageFor(anchor.id)||pageFor(anchor.node)||anchor.nearby?.map(pageFor).find(Boolean)
      if(target&&pagePort.go(target.id))restoreAnchor(anchor)
      return
    }
    if(stage.current.opened)closeTeacher(false)
    else if(stage.current.target||stage.current.timed)actions.clear()
    requestAnimationFrame(()=>restoreAnchor(anchor,true))
  }
  const storeNotes=(next:Note[])=>{save('notes',next);setNotes(next)}
  const add=()=>{
    if (!newNote.trim()) return
    storeNotes([{id:crypto.randomUUID(),text:newNote.trim(),quote:reader.current.quote,node,anchor:readingAnchor()},...notes])
    inputNote('')
  }
  useEffect(()=>{
    const el=modal.current!
    el.showModal()
    const prev=document.body.style.overflow
    document.body.style.overflow='hidden'
    return ()=>{document.body.style.overflow=prev; el.close()}
  },[])
  const available=figures.length||experiments.length
  const term=query.trim().toLowerCase()
  const results=paged()?deck.current.pages.filter(p=>[p.title,p.term,p.text,...p.anchors.map(a=>a.text)].filter(Boolean).join(' ').toLowerCase().includes(term)):[...nodes,...figures,...experiments,...review].filter(item=>{
    const txt=!('title' in item)?item.question:item.title+('body'in item?item.body.map(b=>typeof b==='string'?b:JSON.stringify(b)).join(''):'')
    return txt.toLowerCase().includes(term)
  })
  return <dialog className="drawer" ref={modal} aria-label="本章目录" onCancel={dismiss} onClick={e=>{if(e.target===modal.current && e.clientX>modal.current!.getBoundingClientRect().right)dismiss()}}>
    <div className="drawer-top">
      <div className="shelf-toggle">
        {courses.length>1||book.chapters.length>1?<button onClick={()=>setShelf(!shelf)} aria-expanded={shelf}>{book.title}<ChevronDown size={16}/></button>:<strong>{book.title}</strong>}
        <button className="icon" aria-label="关闭目录" onClick={dismiss}><X size={20}/></button>
      </div>
      {shelf&&<div className="shelf">{courses.map(c=><div key={c.id}><b>{c.title}</b>{c.chapters.map(ch=><a key={ch.id} aria-current={c===book&&entry===ch?'page':undefined} href={chapterURL(c.id,ch.id)}>{ch.title}<ChevronRight size={15}/></a>)}</div>)}</div>}
      <label className="search"><Search size={17}/><input value={query} type="search" placeholder="搜索本章" onChange={e=>setQuery(e.target.value)}/></label>
      {!term&&<div className="drawer-tabs">
        {['目录',...(available?['图与实验']:[]),'书签','笔记'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}
      </div>}
    </div>
    <div className="drawer-content">
      {term?(results.length?results.map(item=><button key={item.id} onClick={()=>follow(item.id)}>{'title'in item?item.title:item.question}</button>):<p>本章没有找到「{query}」</p>):<>
        {tab==='目录'&&<>
          <button className="chapter-link" onClick={()=>follow('start')}>{chapterTitle}</button>
          {parts.map(part=><section key={part.id}>
            <h3>{part.title}</h3>
            {part.nodes.map(id=><button aria-current={id===node?'location':undefined} key={id} onClick={()=>follow(id)}>{pageFor(id)?.title||getLesson(id)?.title}</button>)}
          </section>)}
          {review.length>0&&<button className="chapter-link" onClick={()=>follow('review')}>思考题</button>}
        </>}
        {tab==='图与实验'&&<>
          {figures.map((f,i)=><button key={f.id} onClick={()=>follow(f.id)}><b>{figureNumber(f.id,i,f.number)}</b>{f.title}</button>)}
          {experiments.length>0&&<h3>实验</h3>}
          {experiments.map((x,i)=><button key={x.id} onClick={()=>follow(x.id)}><b>{experimentNumber(x.id,i,x.number)}</b>{x.title}</button>)}
        </>}
        {tab==='书签'&&<button className="mark-here" onClick={toggleMark}><Bookmark size={16}/>{marks.some(onThisPage)?'移除书签':'在此添加书签'}</button>}
        {tab==='书签'&&(!marks.length?<p>还没有书签。点页顶的书签图标，记下正在读的位置。</p>:marks.map(m=><button key={m.node+'-'+m.anchor.id} onClick={()=>jump(m.anchor)}><BookMarked size={17}/>{m.text}</button>))}
        {tab==='笔记'&&<>
          <div className="note-editor">
            <label htmlFor="new-note">{reader.current.quote?'「'+reader.current.quote+'」':getLesson(node)?.title}</label>
            <textarea id="new-note" maxLength={2400} placeholder="写下你的想法…" value={newNote} onChange={e=>inputNote(e.target.value)}/>
            <button className="primary" disabled={!newNote.trim()} onClick={add}><NotebookPen size={16}/>保存笔记</button>
          </div>
          {notes.map(note=><div key={note.id} className="note">
            <button onClick={()=>jump(note.anchor)}>{note.quote&&<q>{note.quote}</q>}{note.text}<small>{getLesson(note.node)?.title}</small></button>
            <button className="icon" title="删除笔记" aria-label="删除笔记" onClick={()=>storeNotes(notes.filter(x=>x!==note))}><Trash2 size={16}/></button>
          </div>)}
        </>}
        {course.source?.title&&<div className="source-small">
          {course.source.title} · {course.source.author}
          {entry.pdf&&<a href={pageURL(course.source.pdf?.[0]||1)} target="_blank" rel="noreferrer">查看教材原文<ArrowUpRight size={15}/></a>}
        </div>}
      </>}
    </div>
  </dialog>
}
export function figureNumber(id:string,index:number,number?:string){return '图 '+(number || id.match(/^f(\d+-\d+)$/)?.[1] || index+1)}
export function experimentNumber(id:string,index:number,number?:string){return '实验 '+(number || id.match(/^e(\d+-\d+)$/)?.[1] || index+1)}
