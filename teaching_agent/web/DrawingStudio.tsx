import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight,BookOpen,Download,FileUp,Layers3,PencilLine,Undo2} from 'lucide-react'
import {course,entry,book,courses,scope,chapterURL} from '../../frontend/src/data'
import {DiagramDrawing} from './Diagram'
import {type Diagram,type Vertex,palette} from './figures'
import {localSkill,preview,saveSkill,type Package,type Example,type Gallery} from './drawingPack'
import './studio.css'

const current=chapterURL(scope.course,scope.chapter)
const trialURL=(window.self===window.top ? current : current.replace('/?', '/desktop.html?'))+'&teacher=open'
const empty:Package={version:1,examples:[]}
const embedded=(course as typeof course & {drawingSkill?:Package}).drawingSkill??empty
const json=(obj:unknown)=>JSON.stringify(obj,null,2)
const ui={
  error:'未能保存图例，请检查文件格式。', empty:'没有可以导入的图例。',
  saved:'已保存在本浏览器。下次打开本章时生效。',valid:'预览已更新。',
  imported:'图例已导入。检查预览后保存到本章。',
  discard:'仍有未保存的修改。要放弃这些修改吗？',reset:'移除本浏览器对本章图例的修改，恢复课件原有图例？',
}
const issue=(e:unknown)=>e instanceof Error?e.message:ui.error
const parameters={units:'神经元数',kernel:'窗口边长',stride:'步幅',padding:'填充',channels:'输出通道'}
const dimensionLabels=['输入高','输入宽','通道数']

function Parameters({node,patch}:{node:Vertex;patch:(fields:Partial<Vertex>)=>void}){
  const keys=(Object.keys(parameters) as (keyof typeof parameters)[]).filter(k=>
    node[k]!=null||node.shape==='layer'&&k==='units'||node.kernel!=null&&(k==='padding'||k==='stride'))
  if(!node.dims&&!keys.length)return null
  return <div className="ds-parameters">
    {node.dims?.map((value,i)=><label key={i}>{dimensionLabels[i]}
      <input type="number" min={1} value={value||''} onChange={e=>{
        const dims=[...node.dims!]
        dims[i]=Number(e.currentTarget.value)
        patch({dims})
      }}/>
    </label>)}
    {keys.map(k=><label key={k}>{parameters[k]}
      <input type="number" min={k==='padding'?0:1} value={node[k]??(k==='units'?4:k==='padding'?0:1)}
        onChange={e=>patch({[k]:Number(e.currentTarget.value)})}/>
    </label>)}
  </div>
}

function download(data:unknown,name:string){
  const url=URL.createObjectURL(new Blob([json(data)],{type:'application/json'}))
  const link=document.createElement('a')
  link.href=url;link.download=name;link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function merge(base:Package,pack:Package):Package{
  const items=new Map(base.examples.map(x=>[x.id,x]))
  for(const ex of pack.examples)items.set(ex.id,ex)
  return {...base,...pack,examples:[...items.values()]}
}

export function DrawingStudio(){
  const [library,load]=useState<Gallery>()
  const [chapter,setChapter]=useState<Package>(empty)
  const [local,setLocal]=useState<Package>(empty)
  const [incoming,setIncoming]=useState<Package>(empty)
  const [item,edit]=useState<Example>()
  const [scene,show]=useState<Diagram>()
  const [part,pick]=useState('')
  const [status,notice]=useState('')
  const [error,fail]=useState('')
  const [dirty,mark]=useState(false)
  const [source,code]=useState('')
  const [unconfirmed,confirmSource]=useState(false)
  const [fromShelf,shelf]=useState(true)
  const upload=useRef<HTMLInputElement>(null)
  const rev=useRef(0)
  const bookPack=merge(chapter,local)
  const safeToLeave=()=>!dirty||window.confirm(ui.discard)

  function choose(example:Example,view:Diagram,builtIn:boolean){
    rev.current++
    edit(example);show(view);code(json(example.diagram));confirmSource(false)
    shelf(builtIn);pick('');notice('');fail('');mark(false);setIncoming(empty)
  }
  useEffect(()=>{
    let open=true
    void preview().then(g=>{
      if(!open)return
      load(g)
      choose(g.pack.examples[0],g.previews[0],true)
      const installed=localSkill()
      if(installed)void preview(installed).then(p=>setLocal(p.pack)).catch(e=>fail(issue(e)))
      void preview(embedded).then(p=>setChapter(p.pack)).catch(e=>fail(issue(e)))
    }).catch(e=>fail(issue(e)))
    return ()=>{open=false}
  },[])
  useEffect(()=>{
    const leave=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=true}
    if(dirty)window.addEventListener('beforeunload',leave)
    return ()=>window.removeEventListener('beforeunload',leave)
  },[dirty])
  const fields=item?.diagram
  const node=fields?.nodes.find(x=>x.id===part)
  const member=node||[...fields?.edges||[],...fields?.groups||[]].find(x=>x.id===part)
  const draft=():Example=>({...item!,diagram:JSON.parse(source)})
  async function check(example:Example){
    const token=++rev.current
    try{
      const result=await preview({version:1,examples:[example]})
      if(token!==rev.current)return
      const checked=result.pack.examples[0]
      edit(checked);show(result.previews[0]);code(json(checked.diagram));confirmSource(false);fail('');notice(ui.valid)
    }catch(e){if(token===rev.current)fail(issue(e))}
  }
  function change(delta:Partial<Example>){
    rev.current++
    mark(true);notice('');fail('');edit({...item!,...delta})
  }
  function patch(values:Partial<Vertex>){
    if(!fields||!item)return
    const amend=<T extends {id:string}>(arr:T[]):T[]=>arr.map(m=>m.id===part?{...m,...values}:m)
    const diagram={...fields,nodes:amend(fields.nodes),edges:amend(fields.edges||[]),groups:amend(fields.groups||[])}
    code(json(diagram));change({diagram})
    void check({...item,diagram})
  }
  async function openItem(example:Example){
    if(!safeToLeave())return
    try{
      const {previews}=await preview({version:1,examples:[example]})
      choose(example,previews[0],false)
    }catch(e){fail(issue(e))}
  }
  async function read(file:File){
    if(!safeToLeave())return
    try{
      const doc=JSON.parse((await file.text()).replace(/^\uFEFF/u,''))
      const imported=doc.drawingSkill??(doc.diagram?{version:1,examples:[doc]}:doc)
      const {pack,previews}=await preview(imported)
      if(!pack.examples.length)throw Error(ui.empty)
      choose(pack.examples[0],previews[0],false)
      setIncoming({...pack,examples:pack.examples.slice(1)})
      mark(true);notice(ui.imported)
    }catch(e){fail(issue(e))}
  }
  async function save(){
    try{
      const ex=draft()
      const {pack,previews}=await preview(merge(local,{...incoming,examples:[ex,...incoming.examples]}))
      saveSkill(pack);setLocal(pack)
      const i=pack.examples.findIndex(x=>x.id===ex.id)
      choose(pack.examples[i],previews[i],false)
      notice(ui.saved)
    }catch(e){fail(issue(e))}
  }
  function selectFile(){upload.current?.click()}
  function reset(){
    if(!window.confirm(ui.reset))return
    saveSkill();setLocal(empty)
    if(library)choose(library.pack.examples[0],library.previews[0],true)
  }
  return <main className="ds">
    <header>
      <h1><Layers3 size={26}/>绘图备课</h1>
      <select value={current} aria-label="选择章节" onChange={e=>{
        if(safeToLeave())location.href=e.target.value+'&studio=drawing'
      }}>
        {courses.map(b=><optgroup label={b.title} key={b.id}>{b.chapters.map(c=>
          <option key={c.id} value={chapterURL(b.id,c.id)}>{b.title} · {c.title}</option>)}</optgroup>)}
      </select>
      <a href={trialURL} target="_blank" rel="noopener">试讲 <ArrowUpRight size={18}/></a>
    </header>
    <div className="ds-body">
      <nav aria-label="图例库">
        <div className="ds-title"><BookOpen size={18}/>本章图例</div>
        {bookPack.examples.map(ex=><button key={ex.id} aria-current={!fromShelf&&item?.id===ex.id}
          onClick={()=>void openItem(ex)}>{ex.title}</button>)}
        <input ref={upload} type="file" accept=".json,application/json" aria-label="选择图例文件" hidden onChange={e=>{
          const file=e.target.files?.[0];e.target.value='';if(file)void read(file)
        }}/>
        <button className="ds-import" onClick={selectFile}><FileUp size={17}/>导入图例或章节</button>
        <div className="ds-title"><Layers3 size={18}/>通用图例</div>
        {library?.pack.examples.map((ex,i)=><button key={ex.id} aria-current={fromShelf&&item?.id===ex.id}
          onClick={()=>{if(safeToLeave())choose(ex,library.previews[i],true)}}>{ex.title}</button>)}
      </nav>
      <section className="ds-paper" aria-label="图例预览">
        {scene&&<div className="ta-figure" onClick={ev=>{
          const next=(ev.target as Element).closest<HTMLElement>('[data-part]')?.dataset.part||''
          pick(part===next?'':next)
        }} ref={el=>{el?.querySelectorAll<HTMLElement>('[data-part]').forEach(n=>n.toggleAttribute('data-picked',n.dataset.part===part))}}>
          <h2>{item?.title}</h2>
          <DiagramDrawing diagram={scene}/>
        </div>}
        <div className="ds-caption">点选图中部件，调整文字、颜色或参数</div>
      </section>
      <aside>
        {item&&<>
          <div className="ds-title"><PencilLine size={18}/>编辑图例</div>
          <label>名称<input value={item.title} onChange={e=>change({title:e.target.value})}/></label>
          <label>图例编号<input value={item.id} spellCheck={false} onChange={e=>change({id:e.target.value})}/></label>
          {member&&!unconfirmed&&<fieldset>
            <label>选中部件<input value={member.label||''} onChange={e=>patch({label:e.target.value})}/></label>
            {node&&<Parameters node={node} patch={patch}/>}
            <div className="ds-colors">{(Object.keys(palette) as (keyof typeof palette)[]).map(color=>
              <button key={color} style={{background:palette[color]}} aria-label={color} aria-pressed={color===member.color}
                onClick={()=>patch({color})}/>)}</div>
          </fieldset>}
          <label>授课提示<textarea rows={5} value={item.guide||''} onChange={e=>change({guide:e.target.value})}/></label>
          <details><summary>编辑图形结构</summary>
            <textarea className="ds-json" aria-label="图形结构" spellCheck={false} value={source} onChange={e=>{
              rev.current++;code(e.target.value);confirmSource(true);mark(true);notice('');pick('')
            }}/>
            <button onClick={()=>{try{void check(draft())}catch(e){fail(issue(e))}}}>
              更新预览
            </button>
          </details>
          <button className="ds-save" onClick={()=>void save()}>保存到本章</button>
          {status&&!error&&<p role="status">{status}</p>}
          <div className="ds-downloads">
            <button disabled={dirty||!bookPack.examples.length} onClick={()=>download(bookPack,entry.id+'-drawings.json')}><Download size={16}/>导出图例包</button>
            <button disabled={dirty||!bookPack.examples.length} onClick={()=>download({...course,drawingSkill:bookPack},book.id+'-'+entry.id+'.json')}><Download size={16}/>随章节导出</button>
          </div>
        </>}
        {error&&<p role="alert">{error}</p>}
        {local.examples.length>0&&<button className="ds-reset" onClick={reset}><Undo2 size={15}/>恢复课件原版</button>}
      </aside>
    </div>
  </main>
}
