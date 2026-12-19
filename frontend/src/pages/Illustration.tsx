import {useId,useLayoutEffect,useRef,type ReactNode} from 'react'
import {useField} from '../store'
import {actions,stage} from '../teaching/state'
import {Sketch} from '../teaching/Sketch'
import {deck,pagePort,type CoursePage,type PageAnchor} from './catalogue'
import './illustration.css'

function PaperTexture({id}:{id:string}){
  return <defs>
    <pattern id={id+'h'} width="4.5" height="6.7" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
      <path d="M.4 0L.17 7M1.77 1L1.8 4.1" strokeWidth="1.04"/>
    </pattern>
    <pattern id={id+'s'} width="3.45" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(54)">
      <path d="M0 -1L0 6" strokeWidth="1.6"/>
    </pattern>
    <pattern id={id+'p'} width="8" height="8" patternUnits="userSpaceOnUse">
      <circle cx="1.7" cy="1.5" r=".97" fill="currentColor" stroke="none"/>
    </pattern>
    <linearGradient id={id+'paper'} x1="0" y1="1" x2=".88" y2=".12">
      <stop stopColor="var(--wash)" offset="0"/><stop stopColor="var(--surface)" offset=".54"/><stop stopColor="var(--surface)" offset="1"/>
    </linearGradient>
  </defs>
}
const star=(x:number,y:number,scale=1)=><g transform={'translate('+x+' '+y+') scale('+scale+')'} stroke="var(--stroke)" strokeWidth="3.8">
  <path d="M-12 0L12 0M0 -12V12"/>
</g>
function Icon({n}:{n:number}){
  if(n===0)return <g><circle r="13"/><circle r="7"/><circle r="2"/><path d="M0 0L15 -15M10 -10L10 -17L15 -21V-15L22 -15L17 -10Z"/></g>
  if(n===1)return <g><circle r="5"/><path d="M-4 -15H4L5 -11L10 -9L14 -10L17 -4L14 -1V4L17 7L12 13L9 11L5 13L4 17H-4L-5 13L-10 11L-14 12L-17 6L-14 3V-2L-17 -6L-13 -12L-10 -10L-5 -12Z"/></g>
  return <g><path d="M-14 -15H9L13 -10V-1M-14 -15V12H-3M-9 -9H6M-9 -4H3"/><circle cx="6" cy="6" r="7"/><path d="M12 12L19 19"/></g>
}
function SheetTab({i,label,anchor,choose,active}:{i:number;label:string;anchor:PageAnchor;choose:(s:string)=>void;active:boolean}){
  return <g transform={'translate('+(119+151*i)+' '+(72+6*i)+') rotate('+(-1.6+i*1.4)+')'}>
    <g className="file-tab" data-tab={i} data-play={active||undefined}>
      <path d="M-8 140L-1 11L13-3L132-4Q145 -4 149 7L151 139Z" fill="var(--surface)" strokeWidth="3.1"/>
      <path d="M4 15L15 3L125 1M144 14L146 89" opacity=".46" strokeWidth=".95"/>
      <g transform="translate(34 31)" strokeWidth="2.5"><Icon n={i}/></g>
      <text x="61" y="41" fontSize="29" stroke="none" fill="var(--ink)" fontWeight="680">{label}</text>
      <path d="M20 72L94 70 M20 85L105 84 M19 98L83 97" strokeWidth="1.41"/>
      <g data-target={anchor.id+'.label '+anchor.id} data-art-key={anchor.id} role="button" tabIndex={0} aria-label={label} className="paper-hit"
        data-reading-control=""
        onClick={()=>choose(anchor.id)}
        onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(anchor.id)}}}>
        <rect width="132" height="48" x="9" y="7" rx="9" fill="transparent" stroke="none"/>
      </g>
    </g>
  </g>
}
type ArtProps={steps:PageAnchor[];choose:(id:string)=>void;playing:string;pulse:number}

/** The file on the left has three independent beats. Replaying a beat does
 * not recreate the folder or rewind the ink on the other sheet. */
function FileAction({index,step,pattern}:{index:number;step:PageAnchor;pattern:string}){
  const ink='var(--stroke)'
  const p='var(--surface)'
  const caption=step.text.length<=9?step.text:step.label
  return <g className="file-action" pointerEvents="none" aria-hidden="true" data-motion={index}>
    {index===0?<g className="file-lens">
      <circle r="51" fill={p} fillOpacity=".78" strokeWidth="6"/>
      <circle r="46" strokeWidth="1.6"/>
      <path d="M-32 -13Q-21 -37 3 -35M7 -35L12-34" strokeWidth="3.8"/>
      <path d="M29 42L44 28L93 79L77 94Z" fill={pattern} strokeWidth="4"/>
      <path d="M-28-1L28-2 M-28 12L12 11" stroke={ink} strokeWidth="5.8"/>
    </g>:<g className="file-transfer">
      <path d="M-88-62L61-62L90-34L88 62L-90 60Z" strokeWidth="3.1" fill={p}/>
      <path d="M61-62L61-33L90-34Z" fill={pattern}/>
      <path d="M-69-30L28-30M-70-10L67-10M-70 12L54 12M-69 34L22 34" strokeWidth="2.8"/>
      <path className="extract" d="M-71-9L63-10" stroke="#ff9240" strokeWidth="16" opacity=".54" pathLength={1}/>
      <path d="M-69-10L67-10" strokeWidth="3.1"/>
    </g>}
    <g className="file-description" transform="translate(375 281) rotate(-5)">
      <path d="M-139-29L128-30Q138-29 138-16L137 26Q133 34 122 33L-129 32Q-141 31-140 19Z"
        fill={p} strokeWidth="2.1"/>
      <text data-evidence={step.id} textAnchor="middle" y="11" fontSize="31" fontWeight="700" stroke="none" fill="var(--ink)">{caption}</text>
      <path d="M-97 21Q-3 15 88 21" stroke={ink} strokeWidth="3.2" pathLength={1}/>
    </g>
    {index===2&&<g className="file-verified" transform="translate(537 201) rotate(-14)">
      <path d="M-38-3 C-42-45 43-52 39 2C36 44-38 48-38-4Z" stroke={ink} strokeWidth="3.5" fill={p}/>
      <path d="M-22-6L-4 15L24-18" stroke={ink} strokeWidth="6.5" pathLength={1}/>
    </g>}
  </g>
}
function Folder({steps,choose,playing,pulse}:ArtProps){
  const id='arch'+useId().replace(/\W/g,'')
  const pattern=(t:string)=>'url(#'+id+t+')'
  const hatch=pattern('h'),fine=pattern('s'),dots=pattern('p')
  const active=steps.findIndex(step=>step.id===playing)
  return <svg className="archival-folder" role="group" aria-label="本轮输入材料" viewBox="24 37 655 376" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <PaperTexture id={id}/>
    <g stroke="none">
      <ellipse cx="332" cy="352" rx="301" ry="62" fill={dots} opacity=".33" transform="rotate(-4 332 352)"/>
      <ellipse cx="310" cy="365" rx="257" ry="25" fill={fine} opacity=".44" transform="rotate(-3 310 365)"/>
      <path d="M41 364L134 321L618 329L571 366L272 408L58 389Z" fill={hatch} opacity=".54"/>
      <path d="M67 174L86 176L130 285L118 368L47 364Z" fill={dots} opacity=".45"/>
    </g>
    {star(60,92)}{star(656,253,.91)}
    <g transform="rotate(-4 345 226)">
      <path d="M108 370Q99 367 99 353L69 143Q67 132 80 128L119 122L167 95L273 98L289 117L553 107Q572 108 573 126L558 348L545 355Z" fill={pattern('paper')}/>
      <path d="M108 367L74 143Q73 136 82 134L549 113L565 136L553 350Z" fill={fine}/>
      <path d="M84 135L96 214L110 347L122 348L116 130Z" fill="currentColor"/>
      {steps.map((step,i)=><SheetTab key={step.id} anchor={step} i={i} active={step.id===playing} label={step.label||step.text} choose={choose}/>)}
      <path d="M115 355L104 199L122 150Q125 145 134 145L260 144L281 168L567 159L564 349Z" fill={pattern('paper')}/>
      <path d="M117 351L112 202L133 154L257 150L283 175L567 165L563 350Z" fill={hatch}/>
      <path d="M116 358L136 195L157 175L310 168L323 148L455 147L473 166L596 159L550 351Z" fill="var(--surface)"/>
      <path d="M151 343L161 186L465 174L504 160L596 166L543 348Z" fill={fine}/>
      <path d="M116 358L129 242L166 190L322 187L360 174L453 180L481 152L603 153Q616 154 610 172L554 345Z" fill="var(--surface)"/>
      <path d="M119 357L152 231L166 199L323 193L339 186L468 188L484 159L599 158L610 170L553 350Z" fill={hatch}/>
      <path d="M106 365Q119 372 129 350L181 239Q185 229 198 228L309 227L336 201L466 199L488 174L631 174Q646 174 638 193L574 353Q571 364 557 364L117 368Z" fill={pattern('paper')} strokeWidth="3.35"/>
      <path d="M123 364Q134 356 139 345L188 239L314 234L339 207L469 207L492 181L631 181L570 355L138 361Z" fill={hatch} opacity=".79"/>
      <path d="M135 355L566 355L633 180 M167 349L428 347 M155 311L190 238M575 341L632 191" strokeWidth="1.3"/>
      <path d="M143 350L239 275L213 345L388 350L142 358Z" stroke="none" fill={fine} opacity=".79"/>
      <path d="M382 237L542 228L518 311L357 320Z" fill={pattern('paper')} strokeWidth="2.35"/>
      <path d="M405 261L511 255 M399 275L495 270 M394 290L487 286" strokeWidth="1.55"/>
      <circle cx="389" cy="246" r="1.5" fill="currentColor"/><circle cx="529" cy="239" r="1.5" fill="currentColor"/>
      <circle cx="371" cy="309" r="1.5" fill="currentColor"/><circle cx="511" cy="302" r="1.5" fill="currentColor"/>
      <path d="M109 374L475 371M483 371H542" strokeWidth="1.16"/>
    </g>
    {active>=0&&pulse>0&&<FileAction index={active} step={steps[active]} key={pulse} pattern={hatch}/>}
  </svg>
}

function Companion({steps,choose,playing}:ArtProps){
  const id='bot'+useId().replace(/\W/g,'')
  const pattern=(t:string)=>'url(#'+id+t+')'
  const hatch=pattern('h'),fine=pattern('s'),dots=pattern('p'),paper=pattern('paper')
  function hot(index:number,children:ReactNode){
    const step=steps[index]
    return <g data-target={step.id} className="bot-step" tabIndex={0} role="button" aria-label={step.text}
      data-reading-control=""
      data-play={step.id===playing||undefined} onClick={()=>choose(step.id)}
      onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(step.id)}}}>{children}</g>
  }
  return <svg className="companion-print" role="group" aria-label="观察、决策与行动" viewBox="0 0 740 397" fill="none" stroke="currentColor" strokeWidth="2.55" strokeLinecap="round" strokeLinejoin="round">
    <PaperTexture id={id}/>
    <g stroke="none">
      <ellipse cx="369" cy="339" rx="250" ry="36" fill={dots} opacity=".42"/>
      <ellipse cx="344" cy="336" rx="186" ry="21" fill={fine} opacity=".58"/>
      <circle cx="308" cy="192" r="152" fill={dots} opacity=".3"/>
      <circle cx="538" cy="175" r="110" fill={dots} opacity=".17"/>
    </g>
    <path d="M93 239C-13 64 263 -22 477 49C710 123 740 282 570 326" strokeDasharray="4 8" opacity=".55" strokeWidth="1.4"/>
    {star(131,63,.84)}{star(675,247,.9)}{star(481,48,.56)}{star(73,296,.6)}
    <g transform="translate(8 -2)">
      <path d="M284 203Q247 215 250 265L257 294Q265 326 326 329L406 317Q443 300 409 216Z" fill={paper}/>
      <path d="M254 232Q274 248 301 250L311 315Q271 308 264 289L254 269Z" fill={hatch}/>
      <path d="M260 260Q271 275 294 276 M283 303L285 324Q261 345 318 341Q340 338 333 327L329 314M364 316L365 328Q377 339 415 330Q430 326 399 309" fill="var(--surface)" strokeWidth="3.4"/>
      <path d="M285 331Q310 336 333 329M372 327Q387 330 406 322" strokeWidth="1.5"/>
      <path d="M302 210L309 229Q339 248 381 226L379 194Z" fill={hatch}/>
      <path d="M329 265Q354 257 379 265L378 290L331 295Z" fill="var(--surface)"/>
      <path d="M338 278H350L357 266L363 284L368 273" stroke="var(--stroke)" strokeWidth="3.9"/>
      <path d="M257 238Q210 240 205 192L181 204Q185 271 254 276" fill={hatch}/>
      <circle cx="248" cy="252" r="19" fill={paper}/><circle cx="248" cy="252" r="9" fill={fine}/>
      <path d="M212 194Q207 205 180 212L174 196L201 180Z" fill={paper}/>
      <g transform="rotate(-7 336 145)">
        <path d="M316 95L319 41" strokeWidth="5"/>
        <circle cx="319" cy="34" r="10" fill="var(--stroke)" stroke="var(--stroke)"/>
        <path d="M296 45Q291 29 301 18M342 23Q351 35 344 47" strokeWidth="2.2"/>
        <path d="M212 145Q203 81 259 77L364 76L401 92Q432 97 434 137L434 177Q431 219 372 218L276 216Q225 213 213 175Z" fill={paper} strokeWidth="3.6"/>
        <path d="M220 113Q225 88 267 84L376 84L401 95L298 97Q263 98 262 133L263 176Q265 204 292 208L262 207Q216 201 216 165Z" fill={hatch}/>
        <path d="M265 131Q265 97 305 95L398 94Q436 98 436 135L433 177Q430 211 396 215L302 215Q266 210 264 174Z" fill={paper} strokeWidth="3.7"/>
        <path d="M282 138Q283 116 310 114L397 115Q419 118 419 144L416 170Q412 192 391 193L309 193Q281 189 281 169Z" fill="#133995" strokeWidth="3.9"/>
        <path d="M294 137Q296 124 313 124L338 124" stroke="#8eaaff" strokeWidth="3.2"/>
        <g fill="var(--surface)" stroke="none"><rect x="320" y="139" width="11" height="27" rx="5.5"/><rect x="374" y="138" width="11" height="27" rx="5.5"/></g>
        <path d="M343 165Q352 175 362 165" stroke="#fff" strokeWidth="3.5"/>
        <ellipse cx="229" cy="149" rx="22" ry="34" fill={paper}/><ellipse cx="224" cy="149" rx="15" ry="26" fill={fine}/>
        <path d="M284 210H402M301 204H369" strokeWidth="1.36"/>
      </g>
      <path d="M414 243Q455 285 496 232L510 249Q469 321 399 279Z" fill={hatch}/>
      <circle cx="413" cy="259" r="23" fill={paper}/><circle cx="413" cy="259" r="12" fill={fine}/>
      <path d="M479 240L495 224L521 244L506 262Z" fill={paper}/>
      {hot(0,<g transform="rotate(-14 135 153)">
        <path d="M63 97L168 92L197 118L195 226L64 224Z" fill={paper} strokeWidth="3"/>
        <path d="M168 92L169 119L196 118" fill={hatch}/>
        <path d="M78 139L110 138M79 159L164 158M79 173L148 172M79 187L134 186" strokeWidth="2"/>
        <text x="80" y="126" fontSize="23" fill="var(--ink)" stroke="none" fontWeight="650">任务</text>
        <path d="M168 177Q155 172 153 183L166 208Q180 215 200 204L207 181Q188 168 168 177Z" fill={paper}/>
        <path d="M160 183L179 181M163 191L180 189M169 201L181 198" strokeWidth="1.45"/>
      </g>)}
      {hot(1,<g>
        <path d="M456 146Q500 149 494 101Q543 118 578 79" strokeDasharray="5 6"/>
        <path d="M480 91Q497 84 504 67M501 100L525 93M467 79L476 58" stroke="var(--stroke)" strokeWidth="3.2"/>
        <path d="M525 125L526 150M513 138L539 137" strokeWidth="1.6"/>
      </g>)}
      {hot(2,<g transform="rotate(8 558 203)">
        <path d="M464 230L648 97L614 252L557 219L529 264L518 225Z" fill={paper} strokeWidth="3.8"/>
        <path d="M518 225L648 97L557 219L529 264Z" fill={hatch}/>
        <path d="M529 264L536 221L648 97L558 217L609 247L643 111" strokeWidth="1.69"/>
        <path d="M486 196L541 159M479 187L535 148M545 153L569 136" strokeWidth="1.75"/>
        <path d="M511 241Q485 229 497 216L516 205Q526 205 527 216L521 232Z" fill={paper}/>
      </g>)}
    </g>
  </svg>
}
const vocab:Record<string,string[]>={
  engine:['paper','gear','server'],proof:['search','gear','check'],mail:['paper','mail','check'],
  flight:['flag','search','plane'],library:['paper','books','gear'],cards:['folder','paper','search'],
  currency:['coin','gear','check'],loop:['bulb','gear','search'],servers:['box','server','database'],
  layers:['paper','folder','gear'],path:['search','gear','check'],gate:['paper','gear','database']
}
function Triptych({page,steps,choose,playing}:ArtProps&{page:CoursePage}){
  const pictures=vocab[page.art!]||['paper','gear','flag']
  const parts=page.chalk?.items||[]
  return <div className="triptych">
    {steps.map((step,i)=><button key={step.id} data-target={step.id} data-reading-control="" aria-label={step.text}
      data-play={playing===step.id||undefined} onClick={()=>choose(step.id)}>
      {i>0&&(!parts.length||parts[i-1]?.verb)&&<svg className="dotted-curve" viewBox="0 0 80 40" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <path d="M4 29Q36 3 74 26" strokeDasharray="5 6"/><path d="M63 12L76 26L59 32"/>
      </svg>}
      <Sketch shape={parts[i]?.shape||pictures[i]||'paper'}/><span>{step.label||step.text}</span>
    </button>)}
  </div>
}
export function Illustration({page}:{page:CoursePage}){
  const steps=page.anchors.filter(a=>a.kind==='step')
  const id=page.figure!
  const step=useField(deck,'step'),pulse=useField(deck,'pulse')
  const ref=useRef<HTMLDivElement>(null)
  const paused=useField(stage,'paused')
  const choose=(key:string)=>{actions.choose(key);pagePort.step(id,key)}
  useLayoutEffect(()=>{
    const root=ref.current!
    if(!step||!pulse||!steps.some(s=>s.id===step)||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const node=root.querySelector<HTMLElement>('[data-play]')
    if(!node)return
    if(page.art==='folder')return
    const animation=node.animate([
      {transform:'translateY(0)'},
      {transform:'translateY(-13%)',offset:.25},
      {transform:'translateY(-13%)',offset:.6},
      {transform:'translateY(0)'}
    ],{duration:1370,easing:'cubic-bezier(.22,.75,.24,1)'})
    if(stage.current.paused)animation.pause()
    return ()=>animation.cancel()
  },[step,pulse,page.id])
  const props={steps,choose,playing:step,pulse}
  return <figure id={id} data-target={id} className="concept-art" aria-label={page.title+'图解'}>
    <div ref={ref} className="drawing teaching-print" data-pulse={pulse} data-paused={paused||undefined}>
      {page.art==='folder'?<Folder {...props}/>:page.art==='companion'?<Companion {...props}/>:<Triptych page={page} {...props}/>}
    </div>
  </figure>
}
