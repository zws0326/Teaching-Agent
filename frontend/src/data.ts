import type { Catalog, Chapter, Lesson } from './schema'
export type { Lesson, Figure, Exercise, Experiment } from './schema'

async function load<T>(name:string):Promise<T> {
  const res=await fetch('/library/'+name,{cache:'no-store'})
  if(!res.ok) throw new Error('Course unavailable')
  return res.json()
}
const params = new URLSearchParams(location.search)
export const classroom=params.get('page')==='classroom'
export const pageOnly=classroom||params.get('page')==='free'
const neutral={id:'',title:classroom?'自由课堂':'图形观察',file:'',revision:''}
export const {courses}:Catalog=pageOnly?{courses:[{id:'',title:neutral.title,chapters:[neutral]}]}:await load<Catalog>('catalog.json')
export const book = !pageOnly&&params.has('course') ? courses.find(c=>c.id===params.get('course'))! : courses[0]
if(!book) throw new Error('Course unavailable')
export const entry = !pageOnly&&params.has('chapter') ? book.chapters.find(c=>c.id===params.get('chapter'))! : book.chapters[0]
if(!entry) throw new Error('Chapter unavailable')
export const scope = {course:book.id,chapter:entry.id,revision:String(entry.revision)}
export const chapterURL = (c:string, ch:string) => '/?'+new URLSearchParams({course:c,chapter:ch})
export const course:Chapter=pageOnly?{id:'',title:neutral.title,nodes:[]}:await load<Chapter>(entry.file)
if(!pageOnly&&(!course.nodes.length || course.id!==entry.id)) throw new Error('Chapter mismatch')
export const figures=course.figures || []
export const experiments=course.experiments || []
export const review=course.review || []
const records = new Map(course.nodes.map(n=>[n.id,n]))
const grouped = new Set<string>()
export const parts = (course.parts || []).map(part=>({
  ...part,
  nodes:part.nodes.filter(id=>{if(!records.has(id)||grouped.has(id))return false;grouped.add(id);return true})
})).filter(part=>part.nodes.length)
const rest = course.nodes.map(n=>n.id).filter(id=>!grouped.has(id))
if(rest.length)parts.push({id:'more',title:parts.length?'补充阅读':course.title,nodes:rest})
export const nodes = parts.flatMap(p=>p.nodes.map(id=>records.get(id)!))
export const firstNode=nodes[0]?.id||''
export const allTargets=new Set([...nodes.flatMap(n=>[n.id,...(n.targets||[])]),...[...figures,...experiments,...review].map(e=>e.id)])
for (const id of allTargets) if(!/^[\p{L}0-9][\p{L}0-9._:-]{0,127}$/u.test(id))throw new Error('Invalid target')
export function getLesson(id:string): Lesson | undefined {
  return records.get(id) || records.get([...figures,...experiments,...review].find(item=>item.id===id)?.node || '') || nodes.find(n=>n.targets?.includes(id))
}
export const pageURL=(n:number)=> entry.pdf ? '/library/'+entry.pdf+'#page='+n : undefined
export const ordinal=(n:number)=>n<=10 ? '一二三四五六七八九十'[n-1] : String(n)
export const chapterLabel='第'+ordinal(book.chapters.indexOf(entry)+1)+'章'
export const chapterTitle=chapterLabel+' · '+course.title
document.title=pageOnly?book.title:chapterTitle+' | '+book.title
const prefix = 'pages:v1:'+book.id+'/'+entry.id+'/'
const revisionKey=prefix+'revision'
let previous:string|null=null
try{previous=localStorage.getItem(revisionKey)}catch{/* restricted browser */}
export function read<T>(key:string,fallback:T):T {
  if(pageOnly)return fallback
  try {
    const value=localStorage.getItem(prefix+scope.revision+'/'+key)
    if (value!==null) return JSON.parse(value)
    // Migrate logical anchors, never old playback, DOM coordinates or model state.
    if(previous && previous!==scope.revision && ['font','marks','notes','place','selection','answers'].includes(key)){
      const before=localStorage.getItem(prefix+previous+'/'+key)
      if(before!==null){localStorage.setItem(prefix+scope.revision+'/'+key,before);return JSON.parse(before)}
    }
  } catch { /* private browsing */ }
  return fallback
}
export function save<T>(key:string,value:T){
  if(pageOnly)return
  try{localStorage.setItem(prefix+scope.revision+'/'+key,JSON.stringify(value));localStorage.setItem(revisionKey,scope.revision)}catch{/* private browsing */}
}
export function contentKey(text:string) {
  let h=2166136261
  for(const char of text)h=Math.imul(h^char.charCodeAt(0),16777619)
  return (h>>>0).toString(36)
}
