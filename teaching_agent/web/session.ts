import { flushSync } from 'react-dom'
import { scope, pageOnly } from '../../frontend/src/data'
import { reader } from '../../frontend/src/reader'
import { actions, stage } from '../../frontend/src/teaching/state'
import { room, apply, snapshot, byId, boardView, port, rowFor, type Command, type Row } from './surface'
import { activity, delivery, finishReading, received, resetReading, startReading, stopReading } from './delivery'
import {pick,unpick} from './figures'
import {failure} from './outcome'
import {mountLesson,pageCommand,stopPresentation,type PageAction} from './lesson'
import {refreshInk,removeSources,markSnapshot} from './marks'
import {localSkill} from './drawingPack'

let socket: WebSocket | null = null
let reconnect = 0
let exiting = false
const frame = () => new Promise<void>(resolve => {
  const raf = requestAnimationFrame(() => {clearTimeout(timer);resolve()})
  const timer = setTimeout(() => {cancelAnimationFrame(raf);resolve()}, 120)
})
const handleKey = 'teaching-agent:v4'
let handle = ''
let awaiting = ''
try { handle = sessionStorage.getItem(handleKey) || '' } catch { /* Optional in private windows. */ }

function send(data: object) {
  if (socket?.readyState !== WebSocket.OPEN) return false
  socket.send(JSON.stringify(data))
  return true
}

function present(command:Command,source:'student'|'teacher') {
  const area=port(), view=boardView()
  const first=view.first && byId(view.first)
  const before=first ? first.getBoundingClientRect().top : 0
  const result=flushSync(() => {
    const change=apply(command,source)
    if (change.status === 'applied' || change.status === 'unchanged') {
        if(pick.current.part && !room.current.pins.some(p=>p.id===pick.current.figureId))unpick()
      if (command.action === 'pin' || command.action === 'show' || command.action==='write' || command.figure)
        room.update({review:false,reply:room.current.reply === command.id ? '' : room.current.reply})
    }
    return change
  })
  if (result.status==='applied' && area && first && !view.bottom && view.first && !result.affected.includes(view.first)) {
    const now=byId(view.first)
    if(now)area.scrollTop+=now.getBoundingClientRect().top-before
  }
  if (result.status==='applied' || result.status==='unchanged') {
    if(!pageOnly)removeSources(room.current.pins)
    let destination=command.id
    if(command.action==='write')destination=result.affected[0]
    if (destination && (command.figure || ['pin','show','write','move'].includes(command.action))) {
      const element=byId(destination)
      const taller=element && area && element.offsetHeight>area.clientHeight
      element?.scrollIntoView({block:taller?'start':'nearest',behavior:'instant'})
    }
  }
  return result
}

export function manual(command: Command) {
  if(command.action==='pin' && command.id===room.current.current) {
    delivery.update({pendingPin:!delivery.current.pendingPin})
    return
  }
  present(command,'student')
  send({type:'sync',state:snapshot()})
}

type Request = {type:'action';id:string;turn:string;action:string;
  params:Omit<Command,'action'> & PageAction;pageRev:number;contentRev:number}

async function respond(m:Request) {
  if (room.current.current !== m.turn) return
  let status = 'observed'
  let affected:string[]=[]
  let detail:string|undefined
  try {
    if (['navigate','annotate','demonstrate'].includes(m.action)) {
      if(m.params.kind==='connect' && room.current.contentRev!==m.contentRev)status='board_changed'
      else{
        const receipt=await pageCommand(m.action,m.params,m.pageRev,()=>room.current.current===m.turn)
        status=receipt.status
        affected=receipt.affected||[]
        detail=receipt.detail
      }
    } else if (m.action !== 'observe') {
      if (room.current.contentRev !== m.contentRev) status='board_changed'
      else {
        const result=present({...m.params, action:m.action},'teacher')
        status=result.status
        affected=result.affected
      }
    }
    await frame()
  } catch { status='display_unconfirmed' }
  if (room.current.current !== m.turn) return
  const state=snapshot()
  if(status==='applied' && (m.action==='demonstrate'||m.action==='annotate') &&
    (!('pageRev' in state)||state.pageRev!==m.pageRev))status='page_changed'
  if(m.action==='annotate' && m.params.kind!=='clear' && status==='applied' &&
     !markSnapshot().some(mark=>affected.includes(mark.id)&&mark.visible))status='mark_unconfirmed'
  const ok=['applied','unchanged','observed'].includes(status)
  send({type:'receipt',id:m.id,turn:m.turn,ok,status,affected,detail,state})
}

function update(id:string, patch: Partial<Row>) {
  const rows=room.current.rows.slice()
  const index=rows.findIndex(r=>r.id===id)
  if (index<0) return
  rows[index]={...rows[index],...patch}
  room.update({rows})
}

function connect() {
  clearTimeout(reconnect)
  const ws=socket=new WebSocket('ws://'+location.host+'/api/classroom')
  ws.onopen=()=>send({type:'hello',scope:pageOnly ? null : scope,room:handle,
    drawingSkill:pageOnly?undefined:localSkill()})
  ws.onmessage=event=>{
    if (ws!==socket) return
    const m=JSON.parse(event.data)
    if (m.type==='ready') {
      const same=handle===m.room
      handle=m.room
      try {sessionStorage.setItem(handleKey,handle)} catch { /* No durable transcript. */ }
      const rows:Row[]=m.rows
      const sheet=same && room.current.sheet || rows.at(-1)?.id || ''
      const last=rows.at(-1)
      const reply=same && room.current.reply || (!m.pins.length && last?.answer ? last.id : '')
      room.update({connected:true,rows,pins:m.pins,change:m.change,sheet,current:'',pending:false,reply,
        notice:m.configured ? '' : failure('unconfigured')})
      stage.update({online:!!m.configured})
      if(m.drawingErrors?.length && m.configured)room.update({notice:failure('invalid_drawings')})
    } else if (m.type==='credentials') {
      stage.update({online:!!m.configured})
      if (!m.configured) room.update({notice:failure('unconfigured')})
      else if ([failure('unconfigured'),failure('provider_401'),failure('provider_402')].includes(room.current.notice)) {
        room.update({notice:''})
      }
    } else if (m.type==='start') {
      const row: Row={id:m.turn,at:m.at,question:m.question,answer:'',status:'running'}
      if(!awaiting || m.request!==awaiting){
        send({type:'stop',turn:m.turn})
        room.update({rows:[...room.current.rows,{...row,status:'interrupted'}]})
        return
      }
      awaiting=''
      stage.update({turn:m.turn})
      startReading(m.turn)
      const sheet=pageOnly ? m.turn : room.current.sheet
      room.update({current:m.turn,reply:m.turn,pending:false,sheet,review:false,notice:'',rows:[...room.current.rows,row]})
    } else if (m.type==='assistant' && room.current.current===m.turn) {
      const row=room.current.rows.at(-1)!
      update(m.turn,{answer:row.answer + m.delta})
      received(row.answer+m.delta)
    } else if (m.type==='activity' && room.current.current===m.turn) {
      activity(m)
    } else if (m.type==='end') {
      update(m.turn,{status:m.status,confirmed:m.confirmed,fault:m.fault})
      if (room.current.current===m.turn) {
        const pin=delivery.current.pendingPin && m.status==='done'
        if (m.status==='done' || (m.status==='partial' && rowFor(m.turn)?.answer)) finishReading()
        else stopReading()
        room.update({current:'',notice:m.status==='failed'?failure(m.fault||''):''})
        if(pin)manual({action:'pin',id:m.turn})
      }
    } else if (m.type==='action') void respond(m)
  }
  ws.onclose=()=>{
    if (socket!==ws || exiting) return
    awaiting=''
    if(!pageOnly)stopPresentation()
    resetReading()
    if (room.current.current) update(room.current.current,{status:'interrupted'})
    room.update({current:'',pending:false,notice:failure('disconnected'),connected:false})
    stage.update({online:false})
    reconnect=window.setTimeout(connect,1800)
  }
}

export function ask(question:string, exercise?:string) {
  const q=question.trim()
  if (!q || room.current.pending) return false
  if (!stage.current.opened) actions.open()
  const state={...snapshot(),exercise}
  const request=crypto.randomUUID()
  if (!room.current.connected || !send({type:'ask',request,question:q,state})) {
    room.update({notice:failure('offline')})
    return false
  }
  if (delivery.current.turn)stopReading()
  if (room.current.current && !pageOnly)stopPresentation()
  unpick()
  awaiting=request
  room.update({pending:true,notice:'',reply:'',current:''})
  return true
}

export function stop() {
  const {current}=room.current
  if(!pageOnly)stopPresentation()
  stopReading()
  stage.update({turn:null})
  if(awaiting){
    send({type:'stop',request:awaiting})
    awaiting=''
    room.update({pending:false})
  }
  if (!current) return
  send({type:'stop',turn:current,state:snapshot()})
  update(current,{status:'interrupted'})
  room.update({current:''})
}

export function mount() {
  if(!pageOnly){
    mountLesson()
    let previous=room.current
    room.subscribe(()=>{
      const next=room.current
      if(next.pins!==previous.pins||next.review!==previous.review)refreshInk()
      previous=next
    })
  }
  actions.open=()=>{
    reader.update({settings:false,toc:false})
    stage.update({opened:true,active:true,phase:'idle'})
  }
  actions.close=()=>{
    stop()
    stage.update({opened:false,active:false,phase:'reading'})
  }
  actions.stop=stop
  actions.ask=q=>{ask(q)}
  actions.sendAnswer=(id,value)=>{ask(value,id)}
  let carried=false
  try{carried=sessionStorage.getItem('ta:opened')==='1'}catch{ /* optional */ }
  if (pageOnly || carried || new URLSearchParams(location.search).get('teacher')==='open') actions.open()
  connect()
  addEventListener('pagehide',()=>{
    try{sessionStorage.setItem('ta:opened',stage.current.opened?'1':'0')}catch{ /* optional */ }
    exiting=true;socket?.close()
  })
  addEventListener('pageshow',event=>{if (event.persisted){exiting=false;connect()}})
  addEventListener('keydown',e=>{
    if (e.key!=='Escape'||e.defaultPrevented||reader.current.toc||reader.current.settings) return
    if (room.current.pending || room.current.current || delivery.current.writing) stop()
    else if (room.current.review) room.update({review:false})
    else if (room.current.reply) room.update({reply:''})
    else if (!pageOnly && stage.current.opened) actions.close()
  })
}
