import type {Piece,Projection,Span} from './markdown'

const sentences=new Intl.Segmenter('zh',{granularity:'sentence'})
const words=new Intl.Segmenter('zh',{granularity:'word'})
const units=new Intl.Segmenter('zh',{granularity:'grapheme'})
const semis=new Set(Array.from('；;'))
const pauses=new Set(Array.from('，、：,:—'))
const closing=new Set(Array.from('，。！？；：、）】》」』”’.,:;?!)]}％%…'))
const opening=new Set(Array.from('（【《「『“‘([{'))
const pen=document.createElement('canvas').getContext('2d')!
export type Glyph={part:Piece;end:number;line:number}
export type Caption={glyphs:Glyph[];end:number;sealed:boolean}
export type Space={width:number;rows:number}
const partOf=(s:Span,value:string):Piece=>({value,style:s.style,atom:s.atom})

// Use the actual whiteboard, not the window. Keep room for the two rounded
// margins, the animated nib and closing punctuation. Units are caption ems.
export function captionSpace(field:HTMLElement,em:number):Space{
  const width=Math.min(17.5,Math.max(1,(field.clientWidth-30)/em-3.65))
  const rows=Math.max(1,Math.min(4,Math.floor(((field.clientHeight-28)/em-.5)/1.57)))
  return {width,rows}
}

function* tokens(doc:Projection,from:number){
  for(const span of doc.spans){
    if(span.end<=from)continue
    const {start,end,atom,style}=span
    const offset=Math.max(0,from-start)
    let newline=span.lineStart&&offset===0
    const value=span.value.slice(offset)
    if(atom||style.list||style.code){
      yield {part:partOf(span,value),start:start+offset,end,newline}
      continue
    }
    for(const word of words.segment(value)){
      const a=start+offset+word.index
      const b=word.index+word.segment.length
      if(word.segment.includes('\n')){newline=true;continue}
      yield {part:partOf(span,word.segment),start:a,end:b===value.length?end:a+word.segment.length,newline}
      newline=false
    }
  }
}

type Unit=Glyph & {before:boolean;width:number;pause:number;space:boolean}
const faces=new Map<string,number>()
function measure(value:string,font:string){
  const key=font+'\n'+value
  let width=faces.get(key)
  if(width===undefined){
    pen.font=font
    width=pen.measureText(value).width/32
    if(faces.size>2048)faces.clear()
    faces.set(key,width)
  }
  return width
}

// Look ahead only within the current paragraph. Preserve original offsets
// while hiding math, code and list numbering from the sentence segmenter.
function phrase(doc:Projection,from:number,box:Space){
  const chars:Unit[]=[]
  let prose='',used=0,more=false,block=false
  for(const token of tokens(doc,from)){
    const {part}=token
    const {style,atom,value}=part
    const card=!!atom&&atom.type!=='inlineMath'
    if(chars.length&&(card||block||token.newline||used>box.width*(box.rows+1))){
      more=true;break
    }
    if(!atom&&!value.trim()&&!chars.length)continue
    const font=(style.em?'italic ':'')+(style.strong?'750 ':'400 ')+'32px '+
      (style.code?'Consolas,monospace':'"Noto Sans SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif')
    if(atom){
      block=card
      const width=card?box.width:Math.min(box.width,11,measure(value,font)+1)
      chars.push({part,end:token.end,line:0,width,before:!!chars.length,pause:0,space:false})
      used+=width
      prose+='\uFFFC'
      continue
    }
    const anywhere=value.length>box.width*4||measure(value,font)>box.width
    for(const {segment,index} of units.segment(value)){
      const prev=chars.at(-1)
      const space=!segment.trim()
      const canStart=(index===0||anywhere)&&!space&&!closing.has(segment)
      const before=canStart&&!prev?.part.style.list&&!opening.has(prev?.part.value||'')
      const end=index+segment.length===value.length?token.end:token.start+index+segment.length
      const width=measure(segment,font)+(style.code&&index===0 ? .38 : 0)
      const pause=style.code||style.list?0:semis.has(segment)?2:pauses.has(segment)?1:0
      chars.push({part:{value:segment,style},line:0,end,before,width,pause,space})
      // Keep UTF-16 indices stable inside the sentence mask.
      prose+=style.code||style.list?'X'.repeat(segment.length):segment
      used+=width
      if(anywhere&&used>box.width*(box.rows+1)){more=true;break}
    }
  }
  const bound=sentences.segment(prose).containing(0)?.segment.length??0
  if(bound&&(bound<prose.length||opening.has(prose.at(-1)!))){
    let k=0,at=0
    while(k<chars.length&&at<bound){
      const part=chars[k++].part
      at+=part.atom?1:part.value.length
    }
    // Some ICU locales include the next opening quote after a full stop.
    while(k>0&&opening.has(chars[k-1].part.value))k--
    if(k>0&&(bound<prose.length||'。！？!?'.includes(chars[k-1].part.value))){
      while(k<chars.length&&closing.has(chars[k].part.value))k++
      if(k<chars.length){chars.length=k;more=true}
    }
  }
  return {chars,more}
}

type Line={end:number;cost:number;prior?:Line}
function wrap(chars:Unit[],box:Space,locked:number,complete:boolean){
  // Only reconsider the still invisible suffix. Once a new line has started,
  // its visible prefix stays put even if the next packet changes the word.
  const line=chars[locked-1]?.line??0
  const start=line?chars.findIndex(g=>g.line===line):0
  const widths=[0]
  for(const g of chars)widths.push(widths.at(-1)!+g.width)
  const edges:number[]=[]
  const pauses=new Map<number,number>()
  let pause=0
  for(let k=0;k<chars.length;k++){
    const g=chars[k]
    // A newly completed word can straddle the last displayed glyph.
    // Keep that boundary usable rather than moving an already visible word.
    const seam=k===locked&&k>start&&!g.space&&!closing.has(g.part.value)&&
      !opening.has(chars[k-1].part.value)&&!chars[k-1].part.style.list
    if(k>=locked&&k>start&&(g.before||seam)){
      edges.push(k)
      if(pause)pauses.set(k,pause)
    }
    if(!g.space)pause=g.pause
  }
  // A semicolon is a good page turn for substantial clauses. Keep short
  // paired clauses together. A punctuation mark in code has no such role.
  const hard=edges.find(k=>pauses.get(k)===2&&
    (widths[k]>=box.width || widths.at(-1)!>box.width*2))
  const stop=hard??chars.length
  const streaming=!complete&&!hard
  const soft=streaming?edges.find(k=>pauses.has(k)&&widths[k]-widths[start]>.68*box.width):undefined
  edges.push(chars.length)
  const first:Line={end:start,cost:0}
  let prior=[first],best=first
  const options:Line[]=[]
  for(let row=line;row<box.rows;row++){
    const next:Line[]=[]
    for(const k of edges){
      if(k>stop)break
      let choice:Line|undefined
      for(const prev of prior){
        if(prev.end>=k)break
        const width=widths[k]-widths[prev.end]
        const ending=chars[k-1].part.value
        const reserve=streaming&&k===stop&&row+1<box.rows&&!closing.has(ending)?1.4:0
        if(width+reserve>box.width && !(width<=box.width+1.05&&closing.has(ending)))continue
        if(soft&&prev.end<soft&&k>soft&&row+1<box.rows)continue
        const gap=Math.max(0,box.width-width)
        const final=k===stop
        const ragged=final&&streaming?0:gap*gap
        const cost=prev.cost+ragged+(final||pauses.has(k)?0:box.width*.86)
        if(!choice||cost<choice.cost)choice={end:k,prior:prev,cost}
      }
      if(!choice)continue
      if(k===stop)return choice
      next.push(choice)
      options.push(choice)
      if(k>best.end)best=choice
    }
    prior=next
  }
  // The sentence is taller than the available space. Seek a nearby clause
  // boundary and keep enough words on the other side to avoid an orphan.
  const max=widths[best.end]
  const remainder=widths.at(-1)!
  let score=Infinity
  for(const candidate of options){
    const k=candidate.end
    const orphan=Math.max(0,box.width*.48-(remainder-widths[k]))
    const loss=max-widths[k]-max*(pauses.get(k)||0)*.62+orphan*3
    if(loss<score){score=loss;best=candidate}
  }
  if(best!==first||!chars.length)return best
  // A single unbreakable run may exceed a narrow viewport. Progress by
  // grapheme and leave the remainder for the next bubble.
  let end=Math.max(start+1,locked)
  while(end<stop&&widths[end+1]-widths[start]<=box.width)end++
  return {end,cost:0,prior:first}
}

export function caption(doc:Projection,from:number,box:Space,live:boolean,shown:Glyph[]=[]):Caption{
  const {chars,more}=phrase(doc,from,box)
  let locked=0
  while(locked<shown.length&&chars[locked]?.part.value===shown[locked].part.value){
    chars[locked].line=shown[locked].line
    locked++
  }
  const cut=wrap(chars,box,locked,more||!live)
  const n=cut.end
  let row=chars[locked-1]?.line??0
  const lines:Line[]=[]
  for(let c:Line|undefined=cut;c?.prior;c=c.prior)lines.unshift(c)
  for(const l of lines){
    for(let k=l.prior!.end;k<l.end;k++)chars[k].line=row
    row++
  }
  const sealed=more||n<chars.length
  const glyphs=chars.slice(0,n)
  const end=sealed&&glyphs.length?glyphs[n-1].end:doc.length
  return {glyphs,end,sealed}
}

export function visibleLines(page:Caption,count:number){
  const lines:Piece[][]=[]
  for(const glyph of page.glyphs.slice(0,count)){
    const line=(lines[glyph.line] ??= [])
    const prev=line.at(-1)
    if(prev&&prev.style===glyph.part.style&&!prev.atom&&!glyph.part.atom)prev.value+=glyph.part.value
    else line.push({...glyph.part})
  }
  return lines
}
