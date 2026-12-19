import type { ComponentType, ReactNode } from 'react'
import type { Figure, Lesson, Experiment } from './schema'
export type StatePatch = Record<string,string|boolean|number|null>
export type Step = {id:string; label:string; caption:string; with?:string}
export interface SceneProps { id:string; active:string|null; compare:string|null; preview:string|null; paused:boolean }
export interface Scene {
  Render:ComponentType<SceneProps>
  steps:Step[]
  targets?:string[]
  intro?:string
  question?:string
  action?:string
}
export function stepIndex(scene:Scene, target:string|null, compare:string|null){
  const exact=scene.steps.findIndex(step=>step.id===target&&(step.with??null)===compare)
  return exact>=0?exact:scene.steps.findIndex(step=>step.id===target)
}
export type Cue={target?:string; compare?:string; text:string; quiz?:string}
export interface Extension {
  widgets?:Record<string,ComponentType>
  Illustration?:ComponentType
  SectionPrint?:ComponentType<{id:string}>
  sketch?:(id:string)=>ReactNode
  partTitles?:Record<string,string>
  words?:Record<string,string|RegExp>
  phrases?:Record<string,string|RegExp>
  scenes?:Record<string,Scene>
  experiments?:Record<string,ComponentType<{experiment:Experiment}>>
  renderParagraph?:(text:string, lesson:Lesson)=>ReactNode|undefined
  supplemental?:(lesson:Lesson)=>ReactNode
  after?:(block:Figure|Experiment, text:string)=>boolean
  extraState?:()=>StatePatch
  offline?:(question:string,context:{node:string; selected:string|null;step:string|null})=>Cue[]|undefined
  infer?:(text:string)=>string|null
  related?:(id:string)=>string|null
  onTarget?:(id:string, withId:string|null)=>void
  handlesPractice?:(id:string)=>boolean
  onTeachingAction?:(target:string,question:string,quiz:boolean)=>void
  onGrade?:(grade:string,answer:string,targets:string[])=>void
  snapshot?:()=>unknown
  restore?:(state:unknown)=>void
}
export let extension:Extension={}
export async function loadExtension(key:string){
  const register:Record<string,()=>Promise<Extension>>={
    'ai-agents/ch01':async()=>(await import('./agents')).agents,
  }
  if(Object.hasOwn(register,key))extension=await register[key]()
}
