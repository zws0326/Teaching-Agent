import '@fontsource-variable/newsreader/standard.css'
import '@fontsource-variable/newsreader/standard-italic.css'
import '../../frontend/src/reading/book.css'
import '../../frontend/src/reading/panels.css'
import '../../frontend/src/reading/diagrams.css'
import '../../frontend/src/folio.css'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { BookOpen, NotebookPen } from 'lucide-react'
import { pageOnly, scope, chapterURL } from '../../frontend/src/data'
import { loadExtension } from '../../frontend/src/extension'
import { initializeReader, reader, setTypography } from '../../frontend/src/reader'
import { useStore } from '../../frontend/src/store'
import { stage } from '../../frontend/src/teaching/state'
import { follow } from '../../frontend/src/reading/Navigation'
import { PaperFlight } from '../../frontend/src/classroom/Ink'
import { loadPages } from '../../frontend/src/pages/catalogue'
import { enablePages } from '../../frontend/src/pages/navigation'
import { Deck } from '../../frontend/src/pages/Deck'
import { TeacherBoard } from './Board'
import { Pencil } from '../../frontend/src/teaching/Pencil'
import { prepareInk } from '../../frontend/src/teaching/Writing'
import { room, trackPages } from './surface'
import { delivery, seeAll } from './delivery'
import { manual, mount } from './session'
import '../../frontend/src/classroom/classroom.css'
import './agent.css'

function back() {
  try {
    const [book,chapter,page] = JSON.parse(sessionStorage.getItem('teaching:return') || '[]')
    if (book && chapter) return chapterURL(book,chapter)+'&teacher=open#'+encodeURIComponent(page || '')
  } catch { /* Use the course home when the tab has no saved page. */ }
  return '/?teacher=open'
}

function Free() {
  const {rows,sheet,pins}=useStore(room)
  return <div className="classroom independent" data-open="true">
    <header className="masthead course-head independent-head">
      <div className="mast-inner">
        <div className="studio-name"><NotebookPen size={28} strokeWidth={1.55}/><span>自由课堂</span></div>
        <div className="deck-actions">
          <a className="return-book" href={back()}><BookOpen size={19} strokeWidth={1.65}/>回到课程</a>
        </div>
      </div>
    </header>
    <div className="spread">
      <main className="course-leaf exercise-leaf">
        <article aria-label="我的提问" tabIndex={-1}>
          {!rows.length ? <div className="ta-greeting">
            <PaperFlight/>
            <i className="slashes"/>
            <h1>今天想<em>弄懂</em>什么？</h1>
          </div> : <div className="ta-questions">
            <i className="slashes"/><h1>我的提问</h1>
            {[...rows].reverse().map((row,i)=>
              <button key={row.id} aria-current={sheet===row.id} onClick={()=>{
                if(delivery.current.turn===row.id) seeAll()
                room.update({sheet:row.id,review:false,reply:row.id})
                if (pins.some(p=>p.id===row.id)) {
                  room.update({reply:''})
                  manual({action:'show',id:row.id})
                }
              }}>
                <b>{String(rows.length-i).padStart(2,'0')}</b><span>{row.question}</span>
              </button>)}
          </div>}
        </article>
      </main>
      <TeacherBoard open/>
    </div>
  </div>
}

const root=createRoot(document.getElementById('root')!)
async function start(){
  if(!pageOnly && new URLSearchParams(location.search).get('studio')==='drawing'){
    const {DrawingStudio}=await import('./DrawingStudio')
    root.render(<DrawingStudio/>)
    return
  }
  if (pageOnly) document.documentElement.classList.add('paged','standalone-class')
  else {
    await loadExtension(scope.course+'/'+scope.chapter)
    await loadPages()
    trackPages()
  }
  setTypography(reader.current.font)
  mount()
  flushSync(()=>root.render(<>{pageOnly?<Free/>:<Deck/>}<div className="ta-pen-window"><Pencil/></div></>))
  void prepareInk()
  if (!pageOnly) {
    enablePages()
    initializeReader(()=>stage.current.active,follow)
  }
  const title=()=>{
    if (!document.title.endsWith('Teaching Agent')) document.title+=' · Teaching Agent'
  }
  title()
  new MutationObserver(title).observe(document.querySelector('title')!,{childList:true})
}
start().catch(()=>root.render(<main className="unavailable"><h1>暂时无法载入课程</h1>
  <a href="/?page=classroom">
    进入自由课堂
  </a></main>))
