import { useId } from 'react'

/** The same example can disappear, be retrieved or be learned in training.
 * Each plate keeps the shared cobalt engraving and a single warm accent. */
export function MemoryPrint({place}:{place:number}){
  const uid='stamp'+useId().replace(/[^a-zA-Z0-9]/g,'')
  const ruled='url(#'+uid+')',dots='url(#dots'+uid+')'
  return <svg className="memory-print" viewBox="0 0 160 100" stroke="currentColor" strokeWidth="1.65"
    fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <defs>
      <pattern width="4" height="4" patternUnits="userSpaceOnUse" id={uid} patternTransform="rotate(25)">
        <path d="M1 0V5" stroke="currentColor" strokeWidth="1.3"/>
      </pattern>
      <pattern width="4" height="4" patternUnits="userSpaceOnUse" id={'dots'+uid}>
        <circle cx="1" cy="1" r=".85" fill="currentColor" stroke="none"/>
      </pattern>
    </defs>
    <path d="M11 71Q8 55 38 52L94 47Q144 47 149 65Q153 82 116 91L56 91Q16 92 11 71" transform="rotate(-7 80 66)"
      fill={dots} opacity=".39" stroke="none"/>
    {place===0?<g>
      <path d="M37 24L103 12L119 77L55 88Z" className="gone-outline" strokeDasharray="3 4"/>
      <g className="scratch-leaf" transform="rotate(-10)">
        <path d="M49 15H116L113 82L47 84Z" fill={ruled}/>
        <path d="M43 10H111V65L94 82H43Z" fill="var(--surface)"/>
        <path d="M94 82V66L111 65" fill="var(--hint)"/>
        <path d="M48 24H105M48 34H105M48 44H105M48 54H105M48 64H87M48 74H87" strokeWidth=".7" opacity=".3"/>
        <path d="M57 65V46Q57 39 64 39H88" strokeDasharray="3 4"/>
        <path d="M89 35L96 42M89 42L96 35" stroke="var(--stroke)" strokeWidth="2.8"/>
        <path d="M58 64C64 49 76 64 80 54S68 27 90 24L99 23M94 19L100 23L95 27" strokeWidth="2"/>
        <circle cx="57" cy="65" r="3.7" fill="var(--stroke)" stroke="none"/>
        <path d="M60 6L90 7L92 15L64 17Z" stroke="none" fill="#f3ca77" opacity=".84"/>
      </g>
      <g className="note-pencil" transform="rotate(36)">
        <path d="M115 23H122V69L118 81L115 69Z" fill="var(--surface)"/>
        <path d="M116 31H122V69H116Z" fill="currentColor"/>
        <path d="M117 34V67" stroke="var(--surface)" strokeWidth=".9"/>
        <path d="M115 22H122V28H115Z" fill="var(--stroke)"/>
      </g>
    </g>:place===1?<g>
      <path d="M19 36L75 17L140 36L137 75L85 90L20 73Z" fill="currentColor"/>
      <path d="M22 32L76 14L137 31L136 70L84 86L22 69Z" fill="var(--surface)"/>
      <path d="M25 34L81 47L84 85L25 68ZM84 85L134 69L135 35L81 47Z" fill={ruled}/>
      <path d="M24 27Q52 11 80 25L82 79Q53 62 24 67Z" fill="var(--surface)"/>
      <path d="M35 32Q52 24 70 32M35 39Q53 32 70 39M35 46Q52 40 70 47M35 53Q48 49 60 52" strokeWidth="1.2"/>
      <g className="manual-page">
        <path d="M80 25Q104 9 133 23V63Q105 62 82 79Z" fill="var(--surface)"/>
        <path d="M90 32Q106 22 124 28M90 39Q106 30 124 35M90 46Q108 38 124 42M90 53Q106 46 116 48" strokeWidth="1.2"/>
        <path d="M103 16L113 16V43L108 38L103 43Z" strokeWidth=".8" stroke="var(--stroke)" fill="var(--stroke)"/>
      </g>
      <g className="manual-closed" transform="rotate(-6)">
        <rect x="52" y="10" width="58" height="73" rx="3" fill="var(--surface)"/>
        <rect x="48" y="7" width="58" height="72" rx="3" fill="currentColor"/>
        <path d="M55 9V76M64 26H94M64 32H91M64 39H81" stroke="var(--surface)"/>
        <path d="M80 68H89V86L84 82L80 86Z" stroke="none" fill="var(--stroke)"/>
      </g>
    </g>:<g>
      {[0,1,2,3,4].map(n=><g key={n} transform={'translate(0 '+n*8+')'}>
        <path d="M40 34L26 37H18M120 34L133 30H143" strokeWidth="1.6"/>
        <path d="M40 36H29M120 36H131" strokeWidth=".75"/>
        <circle cx="16" cy="37" r="2" fill="var(--surface)"/><circle cx="145" cy="30" r="2" fill="var(--surface)"/>
      </g>)}
      <g transform="rotate(-8 80 49)">
        {[0,1,2,3,4,5].map(i=><path key={i} d={'M'+(55+i*10)+' 11v12m0 53v12'} strokeWidth="3.5"/>)}
        <rect x="41" y="22" width="80" height="59" rx="8" fill={ruled}/>
        <rect x="38" y="17" width="80" height="59" rx="7" fill="var(--surface)" strokeWidth="2"/>
        <rect x="45" y="23" width="66" height="47" rx="4" fill="var(--wash)"/>
        <circle cx="42" cy="22" r="1" fill="currentColor"/>
        <g className="trace-net">
          <path d="M55 33L98 44L82 60L55 33ZM55 33L78 30L98 44L60 58L78 30L82 60L60 58Z"/>
          {[[55,33],[78,30],[98,44],[82,60],[60,58]].map(([x,y],i)=><circle key={x} r="3.75" cx={x} cy={y} fill={i===2?'var(--stroke)':'var(--surface)'}/>)}
        </g>
      </g>
    </g>}
  </svg>
}
