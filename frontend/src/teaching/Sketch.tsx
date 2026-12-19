import {useId,useLayoutEffect,useRef} from 'react'
import {stage} from './state'
import {reduced} from './Glass'
import {lift,touch} from './Pencil'
import {sketchPaths} from './sketch-paths'
import {primitive} from './primitives'
import './sketch.css'

const paper='var(--sketch-paper,var(--surface))'
const ink='currentColor'
function BoundVolume({hatch,lines}:{hatch:string;lines:string}){
  return <g>
    <path d="M12 39Q6 34 12 23L91 4 153 17Q161 25 155 42L78 61Z" fill={paper}/>
    <path d="M12 23L74 38 153 17 M74 38Q69 51 78 61M78 58L153 40 M15 38L77 54"/>
    <path d="M16 28L67 40Q64 45 70 51L14 38Q11 35 16 28Z" strokeWidth="1" fill={lines}/>
    <path d="M78 39L153 20Q158 27 153 37L78 56Q72 49 78 39Z" fill={hatch} strokeWidth="1.2"/>
    <path d="M19 30L62 41M20 33L51 41M79 42L148 24" strokeWidth=".9"/>
  </g>
}
function Volumes({hatch,lines,inset}:{hatch:string;lines:string;inset:boolean}){
  return <g>
    <g transform="translate(3 77) scale(1 .96)"><BoundVolume hatch={hatch} lines={lines}/></g>
    <g transform="translate(175 41) scale(-1 1)"><BoundVolume hatch={hatch} lines={lines}/></g>
    {inset?<g transform="translate(7 0)">
      <path d="M7 44Q3 33 7 22L86 4 151 16Q163 33 151 54L52 82Z" fill={paper}/>
      <path d="M7 22L55 36 151 16 M55 36 Q49 52 52 61 Q55 74 52 82 M8 44L52 82 M13 26L50 38"/>
      <path d="M11 28L48 40Q44 57 49 72L11 45Q8 39 11 28Z" fill={lines} strokeWidth="1.2"/>
      <path d="M53 77L152 49 M27 21L90 7 138 17L54 33Z" fill={lines} strokeWidth=".8" opacity=".65"/>
    </g>:<g transform="translate(7 11) scale(.97 .93)"><BoundVolume hatch={hatch} lines={lines}/></g>}
    <path d="M106 105L121 102L123 133L115 128L106 138Z" fill={ink}/>
    <path d="M109 106L110 126 M119 105L120 125" stroke={paper} strokeWidth=".95"/>
  </g>
}
function Glyph({shape,hatch,lines,inset}:{shape:string;hatch:string;lines:string;inset:boolean}){
  switch(shape){
    case 'books':case 'library':return <Volumes hatch={hatch} lines={lines} inset={inset}/>
    case 'book':return <g>
      <path d="M9 42 Q40 26 89 49 Q131 24 169 39 L168 120Q133 106 90 131Q52 108 10 122Z" fill={hatch}/>
      <path d="M14 31 Q50 16 90 41 Q130 16 165 30 L163 111 Q135 98 90 124 Q52 99 16 112Z" fill={paper}/>
      <path d="M90 42L90 124 M5 46L6 127 Q48 116 90 136Q130 114 174 124L173 45"/>
      {[0,1,2,3].map(n=><path key={n} transform={'translate(0 '+n*13+')'} strokeWidth="1.5" d="M26 46 Q47 39 76 52 M105 52Q126 39 152 45"/>)}
    </g>
    case 'paper':case 'document':case 'file':case 'receipt':return <g>
      <path d="M38 10L134 7L163 36Q153 89 132 143L11 137Q34 76 38 10Z" fill={paper}/>
      <path d="M134 8L128 33L163 36Z" fill={hatch}/>
      <path d={inset?'M42 86L139 85M37 98L129 99M32 111L112 112M28 122L79 123':'M51 36L101 35 M47 58L137 59M42 77L132 78M37 95L112 96M33 111L75 112'} strokeWidth="1.45"/>
      <path d="M16 141L135 146Q157 88 167 44" strokeWidth="1.2"/>
    </g>
    case 'folder':return <g>
      <path d="M13 113V31L29 20H74L83 34H155L158 122L25 139Z" fill={hatch}/>
      <path d="M34 29 L135 13 L153 110 L53 129Z" fill={paper}/>
      <path d="M20 57 L73 54 L87 64 L174 62 L156 135 L19 136 Z" fill={paper}/>
      <path d="M16 129L18 71L25 133L157 134L159 128L26 131Z" fill={hatch}/>
      <path d="M49 91L97 91M49 95H82"/>
    </g>
    case 'banana':return <g>
      <path d="M15 85 C39 102 77 95 105 74 C118 64 130 49 136 32 Q139 24 135 12 L148 8 Q154 19 151 31 C163 48 159 69 149 87 C134 113 109 132 77 136 Q37 139 16 100 L11 93 Z" fill={paper}/>
      <path d="M13 85 Q8 82 6 88 L11 96 L19 91 L16 84 Z" fill={ink}/>
      <path d="M136 12 Q140 8 149 8 L150 13 Q142 12 137 17 Z" fill={hatch}/>
      <path d="M18 92 C42 118 96 110 130 65 Q142 49 144 32 Q145 23 143 17" strokeWidth="1.85"/>
      <path d="M25 108 C52 134 99 129 134 86 Q151 65 154 45 Q156 83 128 106 C101 134 56 148 25 108 Z" fill={hatch} strokeWidth="1.2"/>
      <path d="M42 110 Q69 116 98 97 M104 93 L109 89 M131 71 Q145 54 147 39" strokeWidth="1.15"/>
      <path d="M134 35 Q139 30 144 32 M147 33 Q153 32 155 37 M27 94 L24 97 M32 98 L30 99" strokeWidth="1.45"/>
      <path d="M65 119 l1 -1 M70 117 l.6 .4 M114 97 l1 -.9 M121 91 l.4 .3 M118 94 l.3 .1" strokeWidth="2.2"/>
    </g>
    case 'chestnut':return <g>
      <path d="M103 24 C87 32 66 26 46 39 C25 51 14 79 24 107 C32 129 57 139 89 138 C127 138 157 128 158 94 C161 65 141 41 118 32 Q111 29 109 21 Z" fill={paper}/>
      <path d="M103 26 Q99 20 96 18 M105 22 L103 14 M108 23 Q108 14 113 10 M110 25 Q114 20 119 19" strokeWidth="1.65"/>
      <path d="M24 105 Q22 72 39 55 Q28 87 54 94 Q74 101 107 86 C138 73 137 54 116 33 C141 42 164 71 156 103 C144 93 130 94 116 99 Q75 109 60 105 Q37 100 30 115 Z" fill={hatch} strokeWidth="1.15"/>
      <path d="M29 112 Q41 101 60 105 C100 116 133 80 156 101 C150 129 126 137 93 138 C63 140 40 132 29 112 Z" fill={paper}/>
      <path d="M46 71 C51 51 72 40 90 40 C72 48 71 56 65 66 Q55 77 46 71 Z" fill={lines} strokeWidth="1.5"/>
      <path d="M42 65 Q51 39 86 36 M78 69 Q87 55 98 47 M109 36 Q119 41 124 52 M63 89 Q79 92 101 81" strokeWidth="1.35"/>
      <path d="M42 117 Q61 133 97 130 Q127 128 142 115 M67 112 l3 1 M79 121 l2 .7 M90 115 l2 0 M101 123 l2 -1 M112 112 l2 -1 M124 114 l2 -1 M132 104 l1.7 0 M55 115 l.9 1" strokeWidth="1.6"/>
    </g>
    case 'apple':return <g>
      <path d="M88 43 C53 23 26 42 28 77 C30 108 54 145 74 138 Q88 133 99 138 C120 146 147 109 150 79 C155 45 123 25 88 43 Z" fill={paper}/>
      <path d="M89 48 Q94 23 82 9L88 6Q98 22 93 44M94 31Q124 37 132 9Q108 6 94 31Z" fill={hatch}/>
      <path d="M47 51Q35 62 40 82 M57 47L54 49M121 119Q144 96 140 65Q149 83 135 109L122 123Z" fill={hatch}/>
      <path d="M75 48Q85 54 101 47" strokeWidth="1.45"/>
    </g>
    case 'heart':return <path d="M90 139 C68 122 14 92 14 53 C13 11 64 2 90 38 C119 2 169 13 167 55 C166 88 115 119 90 139Z" fill={paper}/>
    case 'arrow':return <path d="M9 86Q79 54 168 75 M138 53L168 75L135 93" strokeWidth="5"/>
    case 'check':return <g><path d="M142 42 C101 -10 24 19 29 84 C35 147 145 173 153 74"/><path d="M50 71L83 102 Q122 58 161 24L82 109Z" strokeWidth="3.6" fill={ink}/></g>
    case 'cross':return <path d="M44 22L137 127 M137 24L43 130" strokeWidth="6"/>
    case 'cloud':return <path d="M47 118Q7 118 8 86Q7 64 30 58Q36 11 87 25Q114 9 135 40Q165 40 161 70Q189 113 144 118Z" fill={paper}/>
    case 'search':return <g><circle cx="72" cy="62" r="50" fill={hatch}/><circle cx="72" cy="62" r="43" fill={paper}/>
      <path d="M96 105L109 94L160 135L148 147Z" fill={hatch}/><path d="M44 61Q48 35 69 34M78 34L82 35"/>
    </g>
    case 'person':return <g><path d="M30 134Q29 86 70 79L92 91L111 79Q149 86 151 134Q83 145 30 134Z" fill={paper}/>
      <ellipse cx="90" cy="45" rx="32" ry="35" fill={paper}/><path d="M57 45Q56 4 96 10Q119 10 123 38Q105 29 95 17Q79 38 57 45Z" fill={hatch}/>
    </g>
    case 'database':return <g><path d="M24 33L26 119 C32 151 145 153 155 118V33Z" fill={paper}/><ellipse cx="90" cy="33" rx="66" ry="22" fill={lines}/>
      <path d="M25 60C39 90 143 90 155 59M26 89C38 117 143 118 155 87M34 47V121M40 50V127" strokeWidth="2"/>
      {[0,1,2].map(n=><circle key={n} cx="133" cy={62+29*n} r="3" fill={ink}/>)}
    </g>
    case 'server':return <g>{[0,1,2].map(n=><g key={n} transform={'translate(17 '+(11+43*n)+')'}>
      <path d="M2 11L13 1L144 2L135 12Z" fill={lines}/><path d="M135 11L144 1V30L135 41Z" fill={hatch}/>
      <rect x="2" y="11" width="133" height="30" rx="4" fill={paper}/><path d="M16 20H82M16 26H78M16 32H83" strokeWidth="1.55"/>
      <circle cx="118" cy="25" r="5" fill={ink}/></g>)}</g>
    case 'mail':return <g><path d="M8 34L169 31L170 123L11 125Z" fill={paper}/><path d="M11 123L74 75 M169 122L107 76"/>
      <path d="M9 33L88 92L169 32Z" fill={lines}/><path d="M13 31L90 86L165 32Z" fill={paper}/>
      <path d="M17 127L174 124L174 37" strokeWidth="1.1"/></g>
    case 'gear':return <g>
      <path d={Array.from({length:40},(_,i)=>{const angle=i*Math.PI/20,r=i%4<2?66:53;return (i===0?'M':'L')+(90+Math.cos(angle)*r)+' '+(76+Math.sin(angle)*r)}).join(' ')+'Z'} fill={hatch}/>
      <circle cx="90" cy="76" r="46" fill={paper}/><circle cx="90" cy="76" r="23" fill={lines}/><circle cx="90" cy="76" r="17" fill={paper}/>
      <path d="M61 62Q70 44 88 44" strokeWidth="1.5"/></g>
    case 'bulb':return <g><path d="M72 108Q71 94 57 82C28 48 58 13 90 13C127 11 151 55 120 85Q107 96 108 108Z" fill={paper}/>
      <path d="M71 110L74 132Q89 148 106 132L108 110Z" fill={hatch}/><path d="M86 108L78 65L88 72L98 65L94 108M22 47L32 51M149 53L163 47M37 13L46 22M139 17L148 7"/></g>
    case 'clock':return <g><circle cx="90" cy="76" r="66" fill={hatch}/><circle cx="90" cy="76" r="59" fill={paper}/>
      <path d="M90 27V35M90 118V128M42 76H50M130 76H138M89 42L90 75L115 89" strokeWidth="4"/>
      <circle cx="90" cy="76" r="4" fill={ink}/></g>
    case 'flag':return <g><path d="M39 138L42 11L47 11L44 138ZM46 17C81 -3 104 45 154 15L152 84C115 115 78 61 46 83Z" fill={paper}/><path d="M120 36L145 30V78L120 84Z" fill={hatch}/></g>
    case 'coin':return <g><ellipse cx="94" cy="80" rx="59" ry="63" fill={lines}/><ellipse cx="86" cy="75" rx="57" ry="62" fill={paper}/><ellipse cx="86" cy="75" rx="48" ry="54" strokeWidth="1.7"/>
      <path d="M105 51C87 38 64 46 65 61C68 80 107 67 108 88C110 107 81 112 64 98M87 35L84 116" strokeWidth="4"/>
    </g>
    case 'flight':case 'plane':return <g><path d="M9 80L170 14L115 140L82 102L48 127L51 95Z" fill={paper}/><path d="M52 95L170 14L82 102L48 127Z" fill={hatch}/><path d="M9 80L57 85L170 14M83 101L110 129" strokeWidth="1.6"/></g>
    case 'box':return <g><path d="M16 40L85 9L163 33L165 112L94 144L16 116Z" fill={paper}/>
      <path d="M94 66L163 33L165 112L94 144Z" fill={hatch}/><path d="M16 40L94 66M39 30L122 54V79L138 71L139 46L57 22Z" fill={lines}/>
      <path d="M38 70L65 78V98L38 92Z"/></g>
    default:return <g><path d="M28 26 Q83 22 150 25 L153 121 Q77 126 25 120Z" fill={paper}/>
      <path d="M32 131L157 127L160 31M36 34L58 34M140 106L128 107"/></g>
  }
}

export function Sketch({shape,sides,strokes:samples,animate=false,delay=0,pen=true,duration,inset=false}:{shape:string;sides?:number;strokes?:number[][];animate?:boolean;delay?:number;pen?:boolean;duration?:number;inset?:boolean}){
  const paths=shape==='drawing'?sketchPaths(samples):[]
  const plate=primitive(shape,sides)
  const signature=plate?.path||paths.join('|')
  const uid='ink'+useId().replace(/[^a-z0-9]/gi,'')
  const svg=useRef<SVGSVGElement>(null)
  const turn=stage.current.turn
  useLayoutEffect(()=>{
    const el=svg.current!
    if(!animate||reduced())return
    const strokes=Array.from(el.querySelectorAll<SVGGeometryElement>('.etch :is(path,ellipse,circle,rect,polygon)'))
      .map(node=>({node,len:node.getTotalLength()})).filter(s=>s.len>.1)
    const length=strokes.reduce((a,b)=>a+Math.sqrt(b.len),0)
    const full=duration??Math.min(1800,510+length*2.9)
    const settle=(node:SVGGeometryElement)=>{node.style.removeProperty('stroke-dasharray');node.style.removeProperty('stroke-dashoffset');node.style.removeProperty('fill-opacity')}
    for(const {node,len} of strokes){node.style.strokeDasharray=String(len);node.style.strokeDashoffset=String(len);node.style.fillOpacity='0'}
    el.dataset.painting=''
    const finish=()=>{delete el.dataset.painting;strokes.forEach(s=>settle(s.node));lift(el)}
    let now=performance.now(),age=-delay,index=0,frame=0
    const tick=(time:number)=>{
      if(turn!==stage.current.turn||document.documentElement.classList.contains('cut-motion')){finish();return}
      if(!stage.current.paused&&!document.documentElement.classList.contains('hearing'))age+=Math.max(0,time-now)
      now=time
      while(index<strokes.length&&age>=0){
        const {node,len}=strokes[index]
        const duration=full*Math.sqrt(len)/length
        if(age>=duration){settle(node);age-=duration;index++;continue}
        const fraction=age/duration
        const u=fraction*(1.24-.24*fraction)
        node.style.strokeDashoffset=String((1-u)*len)
        node.style.fillOpacity=String(Math.max(0,(u-.73)/.27))
        if(pen){
          const m=node.getScreenCTM()
          if(m){
            const tip=node.getPointAtLength(u*len).matrixTransform(m)
            touch(el,tip.x,tip.y,Math.sin(u*Math.PI))
          }
        }
        break
      }
      if(index===strokes.length){finish();return}
      frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return ()=>{cancelAnimationFrame(frame);finish()}
  },[shape,animate,signature])
  return <svg className="ink-picture" viewBox="0 0 180 154" ref={svg} aria-hidden="true" fill="none"
    stroke="currentColor" strokeWidth="2.35" strokeLinejoin="round" strokeLinecap="round">
    <defs>
      <pattern id={uid+'h'} width="4.2" height="4.2" patternUnits="userSpaceOnUse" patternTransform="rotate(36)">
        <rect width="5" height="5" fill={paper} stroke="none"/><path d="M.5 0L.25 5" strokeWidth="1.23"/>
      </pattern>
      <pattern id={uid+'l'} width="5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(13)">
        <rect width="6" height="5" fill={paper} stroke="none"/><path d="M0 1L5 1.4" strokeWidth=".75" opacity=".76"/>
      </pattern>
    </defs>
    <g className="etch">{plate?<path data-primitive={shape} d={plate.path} fill={paper} strokeWidth="3.1"/>:shape==='drawing'?paths.map((d,k)=><path key={k} d={d} strokeWidth={2.7}/>):
      <Glyph inset={inset} shape={shape} hatch={'url(#'+uid+'h)'} lines={'url(#'+uid+'l)'}/>}</g>
  </svg>
}
