import { memo, useLayoutEffect, useRef } from 'react'

// Small caption lines need grayscale edges even when system font smoothing
// is disabled. The original text still supplies layout, selection and speech.
let scratch: HTMLCanvasElement | undefined
function drawLine(line:HTMLSpanElement, canvas:HTMLCanvasElement, value:string) {
  const css=getComputedStyle(line)
  const em=parseFloat(css.fontSize)
  const ratio=window.devicePixelRatio || 1
  const w=Math.ceil(parseFloat(css.width)*ratio), h=Math.ceil(parseFloat(css.height)*ratio)
  if(!w || !h || !value || !em || parseFloat(css.height)>1.4*parseFloat(css.lineHeight))return
  const target=canvas.getContext('2d')
  scratch??=document.createElement('canvas')
  const source=scratch.getContext('2d')
  if(!source || !target)return
  const factor=ratio>2?2:4
  const scale=factor*ratio
  scratch.width=w*factor
  scratch.height=h*factor
  source.font=css.fontStyle+' '+css.fontWeight+' '+(em*scale)+'px '+css.fontFamily
  source.fillStyle=css.color
  const metrics=source.measureText(value)
  const middle=(metrics.fontBoundingBoxAscent-metrics.fontBoundingBoxDescent)/2
  if(!Number.isFinite(middle))return
  source.fillText(value,0,scratch.height/2+middle,scratch.width)
  canvas.width=w;canvas.height=h
  target.imageSmoothingEnabled=true
  target.imageSmoothingQuality='high'
  target.drawImage(scratch,0,0,w,h)
  line.dataset.rendered=''
}

export const ReadLine=memo(function ReadLine({value,inline=false}:{value:string;inline?:boolean}){
  const ref=useRef<HTMLSpanElement>(null)
  const image=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const line=ref.current!,canvas=image.current!
    let previous=''
    const paint=()=>{
      const bounds=line.getBoundingClientRect()
      const version=[bounds.width,bounds.height,window.devicePixelRatio].join('/')
      if(version===previous)return
      previous=version
      delete line.dataset.rendered
      drawLine(line,canvas,value)
    }
    paint()
    let disposed=false
    if(line.closest('.ta-diagram')){
      // CJK handwriting arrives in local unicode-range subsets. Repaint even
      // if the loaded font has exactly the same advances as the fallback.
      const face=getComputedStyle(line)
      const spec=face.fontWeight+' '+face.fontSize+' '+face.fontFamily
      void document.fonts.load(spec,value).then(()=>{
        if(!disposed){previous='';paint()}
      }).catch(()=>{})
    }
    const observer=new ResizeObserver(paint)
    observer.observe(line)
    window.addEventListener('resize',paint)
    return ()=>{
      disposed=true
      observer.disconnect()
      window.removeEventListener('resize',paint)
    }
  },[value])
  return <span ref={ref} className={inline?'ta-run':'ta-clause'}><span>{value}</span><canvas ref={image} aria-hidden="true"/></span>
})
