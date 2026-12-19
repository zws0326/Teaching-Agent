import {scope} from '../../frontend/src/data'
import type {Diagram} from './figures'

export type Example={id:string;title:string;guide?:string;diagram:Omit<Diagram,'revision'|'family'|'title'|'focus'>}
export type Package={version:1;examples:Example[];guide?:string}
export type Gallery={pack:Package;previews:Diagram[]}
const storageKey='teaching-agent:drawings:'+JSON.stringify([scope.course,scope.chapter,scope.revision])
export function localSkill():Package|undefined{
  try{return JSON.parse(localStorage.getItem(storageKey)||'null')||undefined}catch{return undefined}
}
export function saveSkill(pkg?:Package){
  if(pkg)localStorage.setItem(storageKey,JSON.stringify(pkg))
  else localStorage.removeItem(storageKey)
}

export async function preview(pkg?:unknown):Promise<Gallery>{
  const r=await fetch('/api/drawing',pkg===undefined?{}:{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(pkg)
  })
  if(!r.headers.get('content-type')?.includes('application/json'))throw Error(await r.text())
  const data=await r.json()
  if(!r.ok)throw Error(data.error)
  data.pack.examples.forEach((ex:Example,i:number)=>{
    ex.diagram.edges=ex.diagram.edges?.map((edge,j)=>({...edge,id:data.previews[i].edges[j].id}))||[]
  })
  return data
}
