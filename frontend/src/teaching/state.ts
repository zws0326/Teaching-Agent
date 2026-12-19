import { Store } from '../store'
import type { ShortLine } from './spoken'
export interface Trace {event:string;at:number;[key:string]:unknown}
export const historyLog:Trace[]=[]
export function trace(event:string,fields:Record<string,unknown>={}){
  if(!import.meta.env.DEV)return
  const item={event,at:performance.now(),...fields}
  historyLog.push(item)
  if(historyLog.length>2400)historyLog.splice(0,500)
}
export type Phase='reading'|'idle'|'thinking'|'speaking'|'finished'|'stopped'
export type MicState='off'|'starting'|'listening'|'speech'
export type MicSignal='quiet'|'ready'|'silent'|'weak'|'muted'
export const stage=new Store({
  target:null as string|null, compare:null as string|null, preview:null as string|null,detail:null as string|null,sight:false,
  scene:null as string|null, step:null as string|null, paused:false, autoplay:false,
  trail:[] as string[],quiz:null as string|null, opened:false, active:false, caption:'',segment:'', question:'',
  transcript:'',waiting:'',mic:'off' as MicState,signal:'quiet' as MicSignal,muted:false, micError:'', online:false, disconnected:false, mode:'local' as 'live'|'local',
  voice:false, duplex:false, voiceTurn:false, source:'' as ''|'live'|'local'|'offline', notice:'',phase:'reading' as Phase, turn:null as string|null,
  blocked:false, timed:false, hasAudio:false,recognizing:false,recorded:false,deviceSpeech:false,
  short:null as ShortLine|null,
  draft:'',readAloud:false,
})
export const blankInk={target:null,compare:null,preview:null,detail:null,sight:false,scene:null,step:null,trail:[] as string[],quiz:null}
export const sceneData=()=>({...blankInk,...Object.fromEntries(Object.keys(blankInk).map(k=>[k,stage.current[k as keyof typeof stage.current]]))})
// Read by the tiny activity indicators. Levels never contain, persist or emit samples.
export const levels={mic:0,speaker:0,prompt:0}
// True only while a real pen stroke is being laid down, including after
// a fast, text-only transport has already acknowledged the entire action.
export const penState=new Store({busy:false})
export const actions={
  open:()=>{},close:(_restore?:boolean)=>{},stop:()=>{},pause:()=>{},resume:()=>{},
  ask:(_q:string,_speak?:boolean,_label?:string)=>{},sendAnswer:(_id:string,_text:string)=>{},
  retry:()=>{},voice:()=>{},quiet:()=>{},readInstead:()=>{},speech:(_enabled:boolean)=>{},locate:(_target:string)=>{},
  choose:(_target:string,_withId?:string|null,_follow?:boolean)=>{},
  play:(_scene:string,_from?:number)=>{},step:(_scene:string,_direction:number)=>{},
  keep:(_turn:string)=>{},movePin:(_id:string,_x:number,_y:number)=>{},clear:()=>{},quiz:(_id:string)=>{},sendState:()=>{},
}
export function openTeacher(){actions.open()}
export function closeTeacher(restore=true){actions.close(restore)}
