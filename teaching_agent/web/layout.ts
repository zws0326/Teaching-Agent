// A note has a durable identity. Lines are a layout relationship, independent
// of answers, so changing one item never has to regenerate its neighbours.
import {validFigure,type Figure,type Color} from './figures'
export type Side='left'|'center'|'right'
export type Level='top'|'middle'|'bottom'
type Placement=Level|'here'|'end'|'above'|'below'|'beside'
type Appearance={color?:Color;mark?:'circle'|'underline'|'none';markColor?:Color}
type Where={side?:Side;place?:Placement;anchor?:string}
export type Pin=Appearance & {id:string;side:Side;level?:Level;line?:string;text?:string;figure?:Figure}
type Entry=Where & Appearance & {id:string;text:string}
export type Command=Where & Appearance & {
  action:string;id?:string;ids?:string[];text?:string;fragment?:string;items?:Entry[];before?:string
  figure?:Figure;prior?:string
}
export type View={first?:string;middle?:string;last?:string;bottom:boolean;width:number;visible:Set<string>}
export type Change={action:string;source:'teacher'|'student';id?:string;ids:string[]}
export type Amendment={pins:Pin[];affected:string[];status:'applied'|'unchanged'}

export const lineId=(p:Pin)=>p.line || p.id
const levels=['top','middle','bottom']
const sides:Side[]=['left','center','right']

export function linesOf(pins:Pin[]) {
  const rows:Pin[][]=[]
  for(const item of pins){
    const prior=rows.at(-1)
    if(prior && lineId(prior[0])===lineId(item))prior.push(item)
    else rows.push([item])
  }
  return rows
}

class InvalidPlacement extends Error {}
function indexOf(all:Pin[],id:string|undefined){
  const index=all.findIndex(p=>p.id===id)
  if(index<0)throw new InvalidPlacement('unknown_note')
  return index
}

function placeNote(all:Pin[],note:Pin,at:Where,view:View,batch:Set<string>) {
  const where=at.place || (at.anchor?'beside':'here')
  const order=levels.indexOf(where)
  const level=order>=0 ? where as Level : undefined
  const item:Pin={...note,level,line:undefined}
  const relative=['beside','above','below'].includes(where)
  const anchor=relative?all[indexOf(all,at.anchor)]:undefined
  const sameLine=(other:Pin)=>anchor && lineId(other)===lineId(anchor)

  if(where==='beside' && anchor) {
    const others=all.filter(sameLine)
    if(others.some(n=>n.figure))throw new InvalidPlacement('no_room_beside')
    if((others.length+1)*145>view.width || others.length>=3)throw new InvalidPlacement('no_room_beside')
    if(!at.side)item.side=anchor.side==='right'?'left':'right'
    const group=anchor.line || crypto.randomUUID().slice(0,10)
    const row=[...others.map(n=>({...n,line:group})),{...item,line:group,level:anchor.level}]
    row.sort((a,b)=>sides.indexOf(a.side)-sides.indexOf(b.side))
    if(others.some(entry=>entry.side===item.side))throw new InvalidPlacement('position_occupied')
    all.splice(all.indexOf(others[0]),others.length,...row)
    return
  }

  // Place distinct columns on the same line. An occupied column never
  // overwrites a neighbour. If the sheet is narrow, flow onto the next line.
  const inView=(p:Pin)=>view.visible.has(p.id)||batch.has(p.id)
  if(at.side && (level || where==='here')){
    const line=linesOf(all).findLast(group=>group[0].level===level &&
      group.some(p=>level?inView(p):batch.has(p.id)) &&
      group.every(p=>p.side!==item.side) && group.length<3 && (group.length+1)*145<=view.width)
    if(line){
      const group=line[0].line || crypto.randomUUID().slice(0,10)
      const row=[...line.map(n=>({...n,line:group})),{...item,line:group}]
      row.sort((a,b)=>sides.indexOf(a.side)-sides.indexOf(b.side))
      all.splice(all.indexOf(line[0]),line.length,...row)
      return
    }
  }
  let index=all.length
  if(anchor){
    index=where==='above'?all.findIndex(sameLine):all.findLastIndex(sameLine)+1
  } else if(where!=='end'){
    const groups=linesOf(all).filter(group=>group.some(inView))
    const reference=where==='top'?view.first:where==='middle'?view.middle:view.last
    const group=groups.find(g=>g.some(p=>p.id===reference))
    if(group && (level || !view.bottom)){
      index=where==='top'?all.indexOf(group[0]):all.indexOf(group.at(-1)!)+1
    }
    if(level){
      const next=groups.find(g=>g[0].level && levels.indexOf(g[0].level)>order)
      const prev=groups.findLast(g=>g[0].level && levels.indexOf(g[0].level)<=order)
      if(next)index=all.indexOf(next[0])
      else if(prev)index=all.indexOf(prev.at(-1)!)+1
    } else if(batch.size){
      index=all.findLastIndex(p=>batch.has(p.id))+1
    }
  }
  all.splice(index,0,item)
}

function edited(item:Pin,cmd:Command,original:(id:string)=>string|undefined) {
  const out={...item}
  if(cmd.text!==undefined){
    const old=item.text ?? original(item.id)
    if(!old)throw new InvalidPlacement('unknown_note')
    if(cmd.fragment){
      const start=old.indexOf(cmd.fragment)
      if(start<0 || old.lastIndexOf(cmd.fragment)!==start)throw new InvalidPlacement('fragment_not_unique')
      out.text=old.slice(0,start)+cmd.text+old.slice(start+cmd.fragment.length)
    }else out.text=cmd.text
    if(!out.text.trim())throw new InvalidPlacement('use_remove_for_empty_note')
  }
  if(cmd.color)out.color=cmd.color
  if(cmd.mark)out.mark=cmd.mark
  if(cmd.markColor)out.markColor=cmd.markColor
  return out
}

export function arrange(previous:Pin[],cmd:Command,view:View,original:(id:string)=>string|undefined):Amendment|string {
  const {action,id,side,place,before}=cmd
  const pins=previous.slice()
  const changed=new Set<string>()
  try {
    if(action==='plot'||action==='diagram'){
      const f=cmd.figure
      if(!id || !f || action!==f.family || !validFigure(f))return 'invalid_figure'
      const at=pins.findIndex(p=>p.id===id)
      if(cmd.prior){
        if(pins[at]?.figure?.revision!==cmd.prior)return 'figure_changed'
        pins[at]={...pins[at],figure:f}
      }else{
        if(at>=0)return 'duplicate_id'
        placeNote(pins,{id,side:'center',figure:f},{...cmd,place:place||'here'},view,changed)
      }
      changed.add(id)
    }else if(action==='write'){
      if(!cmd.items?.length)return 'missing_text'
      for(const entry of cmd.items){
        if(!entry.text.trim() || pins.some(p=>p.id===entry.id))return 'invalid_note'
        const {id,text,color='blue',mark,markColor='orange'}=entry
        placeNote(pins,{id,text,color,mark,markColor,side:entry.side||'center'},entry,view,changed)
        changed.add(id)
      }
    }else if(action==='clear'){
      for(const pin of previous)changed.add(pin.id)
      pins.length=0
    }else if(action==='remove'){
      for(const key of cmd.ids || (id?[id]:[])){
        pins.splice(indexOf(pins,key),1)
        changed.add(key)
      }
      if(!changed.size)return 'missing_id'
    }else if(action==='pin'){
      if(!id || !original(id)?.trim())return 'unknown_answer'
      if(!pins.some(p=>p.id===id)){
        placeNote(pins,{id,side:side||'center'},cmd,view,changed)
        changed.add(id)
      }
    }else{
      const at=indexOf(pins,id)
      const current=pins[at]
      if(current.figure && action==='edit')return 'edit_using_figure_tool'
      if(current.figure && (place==='beside'||cmd.anchor&&!place))return 'no_room_beside'
      if(action==='edit' || action==='move'){
        const item=action==='edit'?edited(current,cmd,original):{...current}
        if(side)item.side=side
        if(before && before!==id){
          pins.splice(at,1)
          placeNote(pins,item,{place:before==='end'?'end':'above',anchor:before,side},view,changed)
        }else if(place || cmd.anchor){
          pins.splice(at,1)
          placeNote(pins,item,{...cmd,place:place || 'beside'},view,changed)
        }else{
          pins[at]=item
          if(side && current.side!==side){
            const group=pins.filter(p=>lineId(p)===lineId(item))
            if(group.some(p=>p!==item && p.side===side))return 'position_occupied'
            const start=pins.indexOf(group[0])
            pins.splice(start,group.length,...group.sort((a,b)=>sides.indexOf(a.side)-sides.indexOf(b.side)))
          }
        }
        changed.add(item.id)
      }else if(action!=='show')return 'unknown_action'
    }
    return {pins,affected:[...changed],status:changed.size?'applied':'unchanged'}
  } catch(error) {
    if(error instanceof InvalidPlacement)return error.message
    throw error
  }
}
