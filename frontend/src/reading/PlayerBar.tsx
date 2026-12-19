import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, X } from 'lucide-react'
import { stepIndex, type Scene } from '../extension'
import { actions, stage } from '../teaching/state'
import { useField } from '../store'

export function PlayerBar({id,scene}:{id:string;scene:Scene}){
  const current=useField(stage,'scene')===id
  const isPlaying=useField(stage,'autoplay')&&current
  const paused=useField(stage,'paused')
  const focus=useField(stage,'target')
  const opened=useField(stage,'opened')
  const segment=useField(stage,'segment')
  const index=stepIndex(scene,focus,useField(stage,'compare'))
  const ended=current&&index===scene.steps.length-1
  const replay=!isPlaying&&current&&index>=0
  const caption=current&&segment?segment:scene.intro
  const verb=scene.action||'走一遍'
  const action=isPlaying?paused?'继续':'暂停':replay?'重新开始':verb
  if(!scene.steps.length)return null
  if(opened&&current)return isPlaying&&caption?<div className="playbar" data-part="scene-line"><p aria-live="polite">{caption}</p></div>:null
  return <div className="playbar" data-part="scene-controls">
    <button className="walkthrough" aria-label={action} onClick={()=>{
      if(isPlaying)paused?actions.resume():actions.pause()
      else actions.play(id)
    }}>
      {isPlaying&&!paused?<Pause size={14} fill="currentColor"/>:replay?<RotateCcw size={16}/>:<Play size={14} fill="currentColor"/>}
      {action}
    </button>
    {(!opened||!current)&&caption&&<p aria-live="polite">{caption}</p>}
    <div className="steppers">
      <button className="icon" onClick={()=>actions.step(id,-1)} disabled={!current||index<=0} aria-label="上一步" title="上一步"><ChevronLeft size={19}/></button>
      <span>{(current?index+1:0)+' / '+scene.steps.length}</span>
      <button className="icon" onClick={()=>actions.step(id,1)} disabled={ended} aria-label="下一步" title="下一步"><ChevronRight size={19}/></button>
      {current&&index>=0&&<button className="icon" onClick={actions.clear} aria-label="结束分步查看" title="结束分步查看"><X size={17}/></button>}
    </div>
  </div>
}
