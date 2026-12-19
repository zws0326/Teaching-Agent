import {allTargets,book,entry,read,scope} from '../data'
import type {ContentBlock} from '../schema'
import {Store} from '../store'

export const stages=['definition','explain','example','practice'] as const
export const stageLabels={definition:'定义',explain:'解释',example:'例子',practice:'练习'}
export type PageStage=typeof stages[number]
export type PageStep={id:string;text:string}
export type PageAnchor={id:string;text:string;kind:'word'|'text'|'title'|'object'|'figure'|'step';label?:string;steps?:PageStep[];accent?:boolean;alias?:string}
export type CoursePage={
  id:string;node:string;stage:PageStage;title:string;text:string;term?:string;anchors:PageAnchor[];
  chalk?:{thesis:string;anchor?:string;items:{name:string;shape?:string;verb?:string;step?:string;point?:boolean}[]}
  figure?:string;experiment?:string;exercise?:string;review?:boolean;art?:string;labels?:string[];
  media?:'figure'|'experiment';widget?:string;trail?:string[];formula?:string;block?:ContentBlock
}
export type PageIndex=typeof scope&{pages:CoursePage[]}
export const deck=new Store({pages:[] as CoursePage[],index:0,revision:1,ready:false,direction:0,step:'',pulse:0})
export const currentPage=():CoursePage|undefined=>deck.current.pages[deck.current.index]
export const paged=()=>deck.current.pages.length>0
const lookup=new Map<string,number>()
const pagesOf=new Map<string,number[]>()
const valid=(s:string)=>typeof s==='string'&&/^[\p{L}0-9][\p{L}0-9._:-]{0,127}$/u.test(s)
export function pageIndex(id:string){
  if(!id||id==='start')return 0
  if(id==='review')return deck.current.pages.findIndex(p=>p.review)
  const direct=lookup.get(id)
  if(direct!==undefined)return direct
  const options=pagesOf.get(id)
  if(!options?.length)return -1
  if(options.includes(deck.current.index)&&!deck.current.pages.some(p=>p.node===id))return deck.current.index
  return options[0]
}
export const pageById=(id:string)=>lookup.has(id)?deck.current.pages[lookup.get(id)!]:undefined
export const pageFor=(id:string):CoursePage|undefined=>deck.current.pages[pageIndex(id)]
export const pagePort={
  go:(_id:string,_push=true,_by:'student'|'teacher'|'restore'='student')=>false,
  step:(_id:string,_step:string)=>false,
  close:()=>{},
}
export async function loadPages(){
  const path='/pages/'+[book.id,entry.id,scope.revision].map(encodeURIComponent).join('/')+'.json'
  const result=await fetch(path,{cache:'no-cache'})
  if(!result.ok)throw Error('Page index is unavailable')
  const index=await result.json() as PageIndex
  if(!index.pages.length||index.course!==scope.course||index.chapter!==scope.chapter||index.revision!==scope.revision)throw Error('Page index mismatch')
  index.pages.forEach((page,i)=>{
    if(!valid(page.id)||lookup.has(page.id)||!stages.includes(page.stage))throw Error('Invalid page id')
    lookup.set(page.id,i)
    for(const id of [page.id,page.node,...page.anchors.flatMap(a=>a.alias?[a.id,a.alias]:[a.id])]){
      if(!valid(id))throw Error('Invalid anchor')
      allTargets.add(id)
      const before=pagesOf.get(id)||[]
      if(!before.includes(i))before.push(i)
      pagesOf.set(id,before)
    }
  })
  deck.update({pages:index.pages})
  const saved=read<{id:string;node:string;nearby?:string[]}|null>('place',null)
  let hash=''
  try{hash=decodeURIComponent(location.hash.slice(1))}catch{/* malformed fragment */}
  const choices=[hash,saved?.id,saved?.node,...(saved?.nearby||[])].filter((s):s is string=>!!s)
  const at=choices.map(pageIndex).find(i=>i>=0)??0
  deck.update({index:at})
  document.documentElement.classList.add('paged')
}
export function pageAnchors(){
  const page=currentPage()
  if(!page)return []
  const present=new Set(Array.from(document.querySelectorAll<HTMLElement>('main>article [data-target]'))
    .filter(el=>el.getClientRects().length&&!el.closest('[hidden],[inert]')&&getComputedStyle(el).visibility!=='hidden')
    .flatMap(el=>el.dataset.target!.split(' ')))
  return [...new Set([page.id,page.node,...page.anchors.flatMap(a=>[a.id,a.alias]),...present])]
    .filter((id):id is string=>!!id&&present.has(id)&&allTargets.has(id))
}
export function pageToken(){
  const page=currentPage()
  if(!page)return {}
  return {page:page.id,pageRev:deck.current.revision,anchors:deck.current.ready?pageAnchors():[]}
}
export function currentStamp(m:{page?:string|{id:string;rev:number};pageRev?:number}){
  const page=typeof m.page==='string'?m.page:m.page?.id
  const revision=typeof m.page==='object'?m.page.rev:m.pageRev
  if(!page&&revision===undefined)return true
  return deck.current.ready&&currentPage()?.id===page&&revision===deck.current.revision
}
export function pageAnchor(id:string){
  if(!paged()||!deck.current.ready||!valid(id)||!allTargets.has(id))return
  const root=document.querySelector('main > article')
  if(!root)return
  return Array.from(root.querySelectorAll<HTMLElement>('[data-target~="'+id+'"]')).find(n=>!!n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden')
}
