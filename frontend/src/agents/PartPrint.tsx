import { useId } from 'react'
import './part-print.css'

/** The images answer the question in the section break: missing evidence,
 * verifying a receipt, and choosing a new path. */
export function PartPrint({id}:{id:string}){
  const uid='etch'+useId().replace(/\W/g,'')
  if(!['part2','part3','part4'].includes(id))return null
  const pattern='url(#'+uid+')'
  const dot='url(#'+uid+'dot)'
  const sheet=(x:number,y:number,angle:number,inFront=false)=><g transform={'translate('+x+' '+y+') rotate('+angle+')'}>
    <path d="M0 0H51L62 11V60H0Z" fill="var(--surface)"/>
    <path d="M51 0V11H62M10 26H49M10 32H46M10 38H37M10 44H27" strokeWidth="1.15"/>
    <path d="M11 13H32" strokeWidth="4.5" stroke={inFront?'var(--stroke)':'currentColor'}/>
    <path d="M39 42H54V52H39Z" fill={pattern} strokeWidth="1.1"/>
  </g>
  return <svg aria-hidden="true" className="part-print" viewBox="0 0 208 130" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <pattern id={uid} width="3" height="4" patternTransform="rotate(28)" patternUnits="userSpaceOnUse"><path d="M0 0V4" stroke="currentColor" strokeWidth="1.15"/></pattern>
      <pattern id={uid+'dot'} width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="currentColor" stroke="none"/></pattern>
    </defs>
    <ellipse cx="105" cy="75" rx="84" ry="47" fill={dot} fillOpacity=".33" stroke="none" transform="rotate(-12 105 75)"/>
    <path d="M20 24H32M26 18V30M172 104H182M177 99V109" stroke="var(--stroke)" strokeWidth="1.7"/>
    {id==='part2'?<>
      <g transform="translate(41 45) rotate(-16)">
        <path d="M0 0H77V60H0Z" fill="var(--hint)"/><path d="M0 0H77V60H0Z" fill={pattern}/>
      </g>
      {sheet(45,37,-11)}
      {sheet(54,32,-4)}
      <g className="floating-sheet">{sheet(62,25,4,true)}</g>
      <g transform="translate(145 10) rotate(12)">
        <path d="M0 0H38V52L34 49L30 52L26 49L22 52L18 49L14 52L10 49L6 52L0 49Z" fill="var(--surface)"/>
        <path d="M7 9H31M7 15H28M7 21H31M7 27H19M7 39H16" strokeWidth="1.2"/>
        <path d="M20 35L26 41L34 31" stroke="var(--stroke)" strokeWidth="3"/>
      </g>
      <path d="M173 66C179 94 152 91 132 78M139 76L131 77L134 87" strokeDasharray="3 4"/>
      <path d="M139 76L131 77L134 87"/>
    </>:id==='part3'?<>
      <g transform="translate(26 39) rotate(-10)">
        <rect x="0" y="8" width="100" height="65" rx="5" fill={pattern}/>
        <rect x="0" width="100" height="65" rx="5" fill="var(--surface)"/>
        <path d="M11 13H47M11 24H84M11 34H42M11 44H30M11 54H38M71 54H86" strokeWidth="1.4"/>
        <rect x="51" y="30" width="31" height="16" fill="var(--good-wash)"/>
      </g>
      <g className="checking-glass">
        <circle cx="115" cy="55" r="32" fill="var(--surface)"/>
        <circle cx="115" cy="55" r="28" fill="var(--wash)" strokeWidth="1.2"/>
        <path d="M90 50Q94 33 113 31" stroke="var(--accent2)" strokeWidth="3.4"/>
        <path d="M101 54L111 64L131 43" stroke="var(--stroke)" strokeWidth="5"/>
        <path d="M136 78L145 87M140 73L149 82" strokeWidth="3"/>
        <path d="M141 87L150 78L176 102Q182 111 170 114Z" fill="var(--accent)"/>
        <path d="M150 84L172 104" stroke="var(--surface)" strokeWidth="1.5"/>
      </g>
    </>:<>
      <path d="M26 111V40L75 19L127 39L178 20V92L127 110L75 89Z" fill="var(--surface)"/>
      <path d="M75 19V89L127 110V39Z" fill="var(--wash)"/>
      <path d="M35 61L62 48L63 64L44 73ZM134 50L168 37V60L147 70Z" fill={pattern} strokeWidth="1.1"/>
      <path d="M41 87C67 96 60 40 82 53S91 85 125 86S144 61 146 37" strokeDasharray="4 5" strokeWidth="2.5"/>
      <g className="print-path"><circle cx="41" cy="87" r="5" fill="var(--accent)"/><circle cx="83" cy="54" r="4" fill="var(--surface)"/><circle cx="125" cy="86" r="4" fill="var(--surface)"/></g>
      <path d="M145 42Q123 20 140 11Q155 4 159 19Q162 28 145 42Z" fill="var(--stroke)" stroke="var(--stroke)"/>
      <circle cx="147" cy="21" r="5" fill="var(--paper)" stroke="none"/>
    </>}
  </svg>
}
