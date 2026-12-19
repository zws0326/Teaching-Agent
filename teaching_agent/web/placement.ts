import {useLayoutEffect, type RefObject} from 'react'
import type {Pin} from './surface'
import {captionSpace} from './captions'

// Pick a free pocket for a whole caption, never a new position per glyph.
// The floating bubble can never resize, clip or scroll the writing surface.
export function usePlacement(shell:RefObject<HTMLElement|null>,pins:Pin[],full:boolean,article:boolean) {
  useLayoutEffect(()=>{
    const el=shell.current
    const field=el?.parentElement
    const board=field?.querySelector<HTMLElement>('[data-notes]')
    if(!el || !field || !board || !pins.length || full)return
    const marks=board.querySelectorAll('.ta-ink-body,section:not([data-ink])')
    const questions=el.closest('.independent')?.querySelector('.ta-questions')
    const place=()=>{
      const frame=field.getBoundingClientRect()
      if(!el.childElementCount || !frame.height)return
      const em=parseFloat(getComputedStyle(el).fontSize)
      const budget=captionSpace(field,em)
      const width=article ? el.offsetWidth : Math.min(Math.max((budget.width+3.5)*em,el.offsetWidth),frame.width-30)
      const height=article ? el.offsetHeight : Math.max((budget.rows*1.57+.54)*em,el.offsetHeight)
      const right=Math.max(15,frame.width-width-15)
      const bottom=Math.max(14,frame.height-height-14)
      const ink=Array.from(marks,mark=>mark.getBoundingClientRect())
        .filter(r=>r.bottom>frame.top && r.top<frame.bottom)
        .map(r=>({x:r.left-frame.left-12,y:r.top-frame.top-15,right:r.right-frame.left+12,bottom:r.bottom-frame.top+12}))
      const xs=[15,right,...ink.map(r=>r.right).filter(x=>x>15 && x<right)]
      const ys=[bottom,14,...ink.map(r=>r.y-height).filter(y=>y>14 && y<bottom)]
      let best=Infinity, left=15, top=bottom
      candidates: for(const y of ys)for(const x of xs){
        const overlap=ink.reduce((sum,r)=>sum+
          Math.max(0,Math.min(x+width,r.right)-Math.max(x,r.x))*
          Math.max(0,Math.min(y+height,r.bottom)-Math.max(y,r.y)),0)
        if(overlap<best){best=overlap;left=x;top=y}
        if(!best)break candidates
      }
      // In free class there can be space below the student's questions even
      // with a full blackboard. Keep the diagram and its explanation together.
      const last=questions?.lastElementChild?.getBoundingClientRect()
      const margin=questions?.getBoundingClientRect()
      const across=best>0 && !article && last && margin && margin.right<=frame.left
        && last.bottom+height+42<frame.bottom && margin.width>width+64
      if(across){
        left=margin.right-frame.left-width-44
        top=bottom
      }else if(best>0){
        left=15
        top=bottom
      }
      el.toggleAttribute('data-across',!!across)
      el.style.setProperty('--float-x',Math.floor(left)+'px')
      el.style.setProperty('--float-y',Math.floor(top)+'px')
    }
    const observer=new ResizeObserver(place)
    observer.observe(field)
    observer.observe(el)
    const content=new MutationObserver(place)
    content.observe(el,{childList:true})
    if(questions)observer.observe(questions)
    marks.forEach(mark=>observer.observe(mark))
    board.addEventListener('scroll',place,{passive:true})
    place()
    return ()=>{
      observer.disconnect()
      content.disconnect()
      el.removeAttribute('data-across')
      board.removeEventListener('scroll',place)
      el.style.removeProperty('--float-x')
      el.style.removeProperty('--float-y')
    }
  },[shell,pins,full,article])
}
