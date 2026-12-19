import {useLayoutEffect,useRef} from 'react'
import {stage} from './state'
import {lift,touch} from './Pencil'
import '@fontsource/long-cang/chinese-simplified-400.css'
import '@fontsource/kalam/latin-400.css'
import './writing.css'

type Path=number[][]
type Paths=Record<string,string>
let data:Paths={}
let loading:Promise<void>|undefined
export function prepareInk(){
  // All resources are local. Do not request individual characters from a CDN.
  loading??=Promise.all([
    fetch('/ink/paths.json').then(r=>r.json()).then(d=>{data=d.glyphs}),
    document.fonts.load('28px "Long Cang"','手写'),
    document.fonts.load('24px "Kalam"','123')
  ]).then(()=>{}).catch(()=>{loading=undefined})
  return loading
}
// Pen trajectories for common figures and mathematical signs. Han trajectories
// are the medians of Make Me a Hanzi. The face itself supplies stroke weight.
const symbols:Record<string,Path>={
  '0':[[56,18,32,18,14,37,15,66,29,80,58,81,78,66,88,39,81,23,56,17]],
  '1':[[8,36,62,18,60,51,48,87],[21,82,88,82]],
  '2':[[7,35,26,20,60,18,86,30,74,45,35,66,6,80,76,82]],
  '3':[[8,31,33,19,72,18,87,29,63,45,37,49,72,48,86,62,68,80,32,83,5,72]],
  '4':[[54,16,8,57,90,57],[73,23,61,85]],
  '5':[[89,19,26,21,18,46,55,43,78,47,84,60,68,78,34,84,7,73]],
  '6':[[80,17,50,20,23,40,14,63,26,80,58,83,82,73,82,55,65,45,36,45,14,57]],
  '7':[[9,21,90,20,55,54,36,86],[28,50,80,50]],
  '8':[[48,49,22,34,32,21,67,16,85,29,72,41,19,61,14,73,39,85,73,78,79,63,53,47]],
  '9':[[88,31,66,17,37,18,17,30,14,46,27,54,57,51,86,33,70,66,52,84]],
  '+':[[10,52,88,51],[53,29,45,75]],'-':[[5,52,95,52]],'−':[[5,52,95,52]],
  '×':[[19,23,80,79],[79,28,18,77]],'÷':[[50,22,50,26],[9,50,90,51],[50,73,50,77]],
  '=':[[7,43,93,43],[7,62,93,62]],'→':[[4,51,94,51],[70,28,94,51,70,75]],
}
function strokes(char:string):Path{
  if(symbols[char])return symbols[char]
  const encoded=data[char]
  if(!encoded)return []
  return atob(encoded).split('\0').filter(Boolean).map(part=>Array.from(part,c=>c.charCodeAt(0)-1))
}

let scratch:CanvasRenderingContext2D|null
function mask(el:HTMLElement,lines:Path,progress:number){
  if(!scratch){
    const c=document.createElement('canvas')
    c.width=c.height=100
    scratch=c.getContext('2d')
  }
  const ctx=scratch
  if(!ctx)return {x:50,y:50}
  ctx.clearRect(0,0,100,100)
  ctx.lineJoin=ctx.lineCap='round'
  const amount=progress*lines.length
  const han=el.dataset.han==='true'
  let x=50,y=50
  for(let n=0;n<Math.min(amount,lines.length);n++){
    const stroke=lines[n],points=stroke.length/2
    if(!points)continue
    const full=Math.min(1,(amount-n)*1.06)
    const f=full*(points-1)
    const xx=(i:number)=>han?5+stroke[i*2]*.89:stroke[i*2]
    const yy=(i:number)=>han?5+stroke[i*2+1]*.88:stroke[i*2+1]
    ctx.lineWidth=han?23+Math.sin(full*Math.PI)*3:36
    ctx.beginPath()
    x=xx(0);y=yy(0)
    ctx.moveTo(x,y)
    for(let j=1;j<=f;j++){x=xx(j);y=yy(j);ctx.lineTo(x,y)}
    if(f<points-1){
      const k=Math.floor(f)+1,frac=f-Math.floor(f)
      x+=(xx(k)-x)*frac;y+=(yy(k)-y)*frac
      ctx.lineTo(x,y)
    }
    ctx.stroke()
  }
  el.style.maskImage='url('+ctx.canvas.toDataURL()+')'
  return {x,y}
}
export function inkDuration(value:string){
  const bases=Array.from(value).map(c=>/\p{Script=Han}/u.test(c)?157:/[,.;:，。、；：!？]/.test(c)?90:/\s/.test(c)?28:76)
  return Math.min(3650,bases.reduce((sum,t)=>sum+t,0))
}
function settle(el:HTMLElement){
  el.style.removeProperty('opacity')
  el.style.removeProperty('mask-image')
}
// A mask needs an inline box per glyph, which makes the browser treat
// punctuation as breakable objects. Restore the opening/closing pairs
// without adding any characters or changing the pen's indexing.
function inkText(value:string){
  return value.split(/([a-zA-Z0-9_$¥€£%]+(?:[.,][0-9]+)*)/g).map((part,i)=>{
    if(!part)return null
    const letters=Array.from(part)
    const glyphs=letters.map((c,j)=><span key={j} data-glyph="" data-han={/\p{Script=Han}/u.test(c)}>{c}</span>)
    if(i%2)return <span key={i} className="pen-word">{glyphs}</span>
    const runs=[]
    for(let start=0;start<letters.length;){
      let end=start+1
      while(end<letters.length&&end-start<3&&
        (/[（【《“‘「『〈(\[]/u.test(letters[end-1])||/[、，。；：！？）》】”’」』〉)\]]/u.test(letters[end])))end++
      runs.push(end===start+1?glyphs[start]:<span key={start} className="pen-joined">{glyphs.slice(start,end)}</span>)
      start=end
    }
    return <span key={i} className="pen-phrase">{runs}</span>
  })
}

/** Keep the real characters selectable and measurable from the first frame.
 * Reveal just the changing span with a per-stroke pen mask. The pen travels
 * in the same inline boxes used by the browser for line breaking and zoom. */
export function Writing({value,delay=0,pen=true,duration}:{value:string;delay?:number;pen?:boolean;duration?:number}){
  const root=useRef<HTMLSpanElement>(null)
  const previous=useRef('')
  const turn=stage.current.turn
  useLayoutEffect(()=>{
    const owner=root.current!
    const before=Array.from(previous.current),letters=Array.from(value)
    previous.current=value
    const els=Array.from(owner.querySelectorAll<HTMLElement>('[data-glyph]'))
    const finish=()=>{
      delete owner.dataset.painting
      for(const el of els)settle(el)
      lift(owner)
    }
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return}
    let start=0,end=0
    const length=Math.min(before.length,letters.length)
    while(start<length&&before[start]===letters[start])start++
    while(end<length-start&&before.at(-end-1)===letters.at(-end-1))end++
    const segment=els.slice(start,els.length-end)
    if(!segment.length)return
    owner.dataset.painting=''
    for(const el of segment)el.style.opacity='0'
    const text=letters.slice(start,letters.length-end)
    const stretch=Math.min(1,3600/Math.max(1,text.length*140))
    const units=text.map(c=>Math.round((/\p{Script=Han}/u.test(c)?152+(c.codePointAt(0)!%5)*11:
      /[,.;:，。、；：!？]/.test(c)?103:/\s/.test(c)?33:79)*stretch))
    const total=units.reduce((a,b)=>a+b,0)
    const speed=Math.min(1,inkDuration(text.join(''))/total,(duration??Infinity)/total)
    let gone=false,frame=0,last=performance.now(),cursor=0,clock=-delay,lines:Path=[]
    const tick=(now:number)=>{
      if(gone)return
      if(stage.current.turn!==turn||document.documentElement.classList.contains('cut-motion')){finish();return}
      if(!stage.current.paused&&!document.documentElement.classList.contains('hearing'))clock+=Math.max(0,now-last)
      last=now
      while(cursor<segment.length&&clock>=units[cursor]*speed){
        clock-=units[cursor]*speed
        settle(segment[cursor++])
        lines=[]
      }
      if(cursor>=segment.length){finish();return}
      if(clock>=0){
        const el=segment[cursor]
        const fraction=Math.min(1,clock/(units[cursor]*speed))
        if(!lines.length)lines=strokes(text[cursor])
        const {x,y}=lines.length?mask(el,lines,fraction):{x:50,y:65}
        if(lines.length||fraction>.34)el.style.removeProperty('opacity')
        if(pen){
          const r=el.getBoundingClientRect()
          if(r.width&&r.height){
            const rise=lines.length?Math.max(0,(fraction*lines.length%1-.93)*12):.28
            touch(owner,r.left+r.width*x/100,r.top+r.height*y/100-2.2*rise,1-rise)
          }
        }
      }
      frame=requestAnimationFrame(tick)
    }
    let started=false
    const begin=()=>{if(!gone&&!started){started=true;last=Math.min(last,performance.now()-18);frame=requestAnimationFrame(tick)}}
    void prepareInk().then(begin)
    const timeout=setTimeout(begin,85)
    return ()=>{gone=true;clearTimeout(timeout);cancelAnimationFrame(frame);finish()}
  },[value])
  const aside=value.match(/^([^（）\n]{1,9})(（[^（）\n]{6,}）)$/u)
  const words=aside?.[2].split(/(?<=、)/u)
  return <span className="writing" ref={root}>
    {aside&&words?<>{inkText(aside[1])}<span className="pen-aside">
      {words.map((w,i)=><span className="pen-clause" key={i}>{inkText(w)}</span>)}
    </span></>:inkText(value)}
  </span>
}
