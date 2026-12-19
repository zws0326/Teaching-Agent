import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spreads,diagrams} from './agents.mjs'
import {concepts} from './chapters.mjs'
import {chalkFor} from './chalk.mjs'
const root=fileURLToPath(new URL('..',import.meta.url))
const json=p=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''))
const original=json(resolve(root,'lessons/original-blocks.json'))
export function key(s){
  let h=2166136261
  for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619)
  return (h>>>0).toString(36)
}
const plain=b=>typeof b==='string'?b:b.text||b.code||[b.title,...(b.headers||[]),...(b.rows||[]).flat()].filter(Boolean).join(' ')
function indexed(id,node,stage,title,text,terms='',other={}){
  const anchors=[{id:id+'.title',text:title,kind:'title'}]
  if(text)anchors.push({id:id+'.body',text,kind:'text'})
  for(const t of terms.split('|').filter(Boolean)){
    if(!text.includes(t))throw new Error('Missing phrase on '+id+' '+t)
    anchors.push({id:id+'.w'+key(t),text:t,kind:'word'})
  }
  return {id,node,stage,title,text,anchors,...other}
}
function makeDefinition(n,s){
  const id=n.id+'.definition',figure=id+'.art'
  const page=indexed(id,n.id,'definition',s.title,s.definition,'',{term:s.term,art:s.art,labels:s.labels,figure})
  if(s.term)page.anchors.push({id:id+'.term',text:s.term,kind:'word'})
  if(s.key&&!s.definition.includes(s.key))throw Error('Missing key on '+id)
  if(s.key)page.anchors.push({id:id+'.'+(s.keyId||'key'),text:s.key,kind:'word',accent:true})
  const steps=(s.steps||s.labels.map((text,i)=>['step'+(i+1),text])).map(([st,text])=>({id:id+'.'+st,text}))
  page.chalk=chalkFor(n.id,page.anchors.find(a=>a.accent)?.id,steps)
  page.anchors.push({id:figure,text:s.title+'图解',kind:'figure',steps})
  page.anchors.push(...steps.map((item,i)=>({...item,kind:'step',label:s.labels[i]})))
  if(s.steps)for(const [i,txt] of s.labels.entries()){
    if(txt!==steps[i]?.text)page.anchors.push({id:steps[i].id+'.label',text:txt,kind:'object'})
  }
  return page
}
function generic(n){
  const blocks=n.body||[]
  const rows=[]
  const taken=new Map()
  blocks.forEach((b,i)=>{
    const text=plain(b),slug=typeof b==='object'&&b.id||key(text)
    const seen=taken.get(slug)||0
    taken.set(slug,seen+1)
    const stage=i===0?'definition':i===blocks.length-1?'example':'explain'
    const id=n.id+'.'+(i===0?'definition':'body.'+slug)+(seen?'.'+seen:'')
    const terms=Object.values(n.annotations||{}).filter(t=>text.includes(t)).join('|')
    const p=indexed(id,n.id,stage,n.title,text,terms,typeof b==='object'?{block:b}:{})
    for(const [id,name] of Object.entries(n.annotations||{})){
      const a=p.anchors.find(a=>a.kind==='word'&&a.text===name)
      if(a)a.alias=id
    }
    rows.push(p)
  })
  if(n.explain&&!rows.some(p=>p.stage==='explain'))rows.splice(1,0,indexed(n.id+'.explain',n.id,'explain',n.title,n.explain))
  return rows
}
export function makePages(course,chapter,revision,source){
  const first=course==='ai-agents'&&chapter==='ch01'
  const order=[...new Set([...(source.parts||[]).flatMap(p=>p.nodes||[]),...source.nodes.map(n=>n.id)])]
  const pages=[]
  for(const id of order){
    const n=source.nodes.find(n=>n.id===id)
    if(!n)continue
    const baseline=first?original[id]:undefined
    const sourceKey=b=>key(typeof b==='string'?b:JSON.stringify(b))
    const current=new Set(n.body.map(sourceKey))
    // A revised source replaces the edited spread with the real revised
    // material. Additional blocks retain their own stable addresses.
    const s=baseline&&baseline.every(h=>current.has(h))&&(spreads[n.id]||concepts[n.id])
    const rows=s?[makeDefinition(n,s)]:generic(n)
    if(s){
      for(const b of n.body.filter(b=>!baseline.includes(sourceKey(b)))){
        const blockId=n.id+'.body.'+(b.id||sourceKey(b))
        rows.push(indexed(blockId,n.id,'explain',n.title,plain(b),'',typeof b==='object'?{block:b}:{}))
      }
      for(const stage of ['explain','example'])for(const [suffix,title,body,terms,extra] of s[stage]||[]){
        const p=indexed(n.id+'.'+stage+'.'+suffix,n.id,stage,title,body,terms,extra)
        if(extra?.term)p.anchors.push({id:p.id+'.term',text:p.term,kind:'word'})
        if(extra?.widget==='formula')p.anchors.push(...['LLM','上下文','工具'].map((text,i)=>({id:['loop.model','loop.context','loop.tool'][i],text,kind:'object'})))
        if(p.trail)for(const [i,text] of p.trail.entries())p.anchors.push({id:p.id+'.item'+(i+1),text,kind:'object'})
        if(p.formula)p.anchors.push({id:p.id+'.formula',text:p.formula,kind:'object'})
        rows.push(p)
      }
    }
    for(const f of (source.figures||[]).filter(f=>f.node===id)){
      const items=first&&diagrams[f.id]||f.steps?.filter(s=>typeof s==='object'&&s.id).map(v=>[v.id,v.label])||[]
      const page=indexed(f.id,n.id,'example',f.title,f.teaching||f.caption||f.alt||'','',{figure:f.id,media:'figure'})
      page.anchors=page.anchors.filter(a=>a.kind==='title')
      const steps=items.filter(i=>i[2]!==false).map(([id,text])=>({id,text}))
      page.anchors.push({id:f.id,text:f.title,kind:'figure',steps},...items.map(([id,text,active])=>({id,text,kind:active===false?'object':'step'})))
      rows.push(page)
    }
    for(const e of (source.experiments||[]).filter(e=>e.node===id)){
      const p=indexed(e.id,n.id,'example',e.title,e.lesson||e.question||'','',{experiment:e.id,media:'experiment'})
      p.anchors=[{id:e.id,text:e.title,kind:'object'}]
      rows.push(p)
    }
    if(n.check)rows.push(indexed(n.id+'.practice',n.id,'practice',s?.title||n.title,n.check,'',{exercise:n.id}))
    for(const q of (source.review||[]).filter(q=>q.node===id)){
      const p=indexed(q.id,n.id,'practice',s?.title||n.title,q.question,'',{exercise:q.id,review:true})
      p.anchors.push({id:q.id,text:q.question,kind:'object'})
      rows.push(p)
    }
    for(const [suffix,title,body,terms,extra] of s?.practice||[]){
      rows.push(indexed(n.id+'.practice.'+suffix,n.id,'practice',title,body,terms,extra))
    }
    const stages=['definition','explain','example','practice']
    pages.push(...rows.sort((a,b)=>stages.indexOf(a.stage)-stages.indexOf(b.stage)))
  }
  return {course,chapter,revision:String(revision),pages}
}
export function generate(catalog='catalog.json'){
  const path=resolve(root,'../handoff',catalog)
  const manifest=json(path)
  for(const c of manifest.courses)for(const ch of c.chapters){
    const source=json(resolve(dirname(path),ch.file))
    const data=makePages(c.id,ch.id,ch.revision,source)
    if(new Set(data.pages.map(p=>p.id)).size!==data.pages.length)throw Error('Duplicate page')
    const file=resolve(root,'public/pages',c.id,ch.id,ch.revision+'.json')
    mkdirSync(dirname(file),{recursive:true})
    writeFileSync(file,JSON.stringify(data,null,2)+'\n')
    console.log(c.id,ch.id,ch.revision,data.pages.length+' pages')
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))generate(process.argv[2])
