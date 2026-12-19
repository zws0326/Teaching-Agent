import {useId} from 'react'

export function PaperFlight(){
  const cut='plane'+useId().replace(/[^a-z0-9]/gi,'')
  return <svg className="paper-flight" viewBox="0 0 300 128" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <defs>
      <pattern id={cut} width="3.9" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
        <rect width="4.2" height="3" fill="var(--wash)" stroke="none"/>
        <path d="M.7 0L.4 3" strokeWidth=".88"/>
      </pattern>
    </defs>
    <path className="flying-line" d="M5 104C45 110 117 93 105 69C94 48 62 86 102 99C135 110 157 90 184 71" strokeWidth="1.85" strokeDasharray="5.4 7.8"/>
    <g className="glide" strokeWidth="2.15">
      <path d="M163 50Q215 31 280 11Q266 47 240 95L215 71L196 85L192 59Z" fill="var(--surface)"/>
      <path d="M192 59L280 11L205 62L196 85Z" fill={`url(#${cut})`}/>
      <path d="M196 85L205 62L215 71Z" fill="currentColor"/>
      <path d="M205 62Q223 79 240 95L280 11M163 50L192 59" />
      <path d="M229 34L212 44M253 44L239 79M241 70L238 78" strokeWidth="1.25" opacity=".7"/>
      <path d="M198 25L168 35M157 39L146 43M247 98L254 85" strokeWidth="1.65"/>
    </g>
    <g strokeWidth="2.2" stroke="var(--stroke)">
      <path d="M119 45l8 12m-10-1 12-8M271 77l9 3m-6-6-3 8"/>
      <circle cx="170" cy="101" r="2.1" fill="var(--stroke)"/>
    </g>
  </svg>
}

export function Invitation(){
  return <div className="blank-board" aria-hidden="true">
    <svg viewBox="0 0 300 137" fill="none" stroke="currentColor" strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 74C9 53 27 31 58 31C87 30 96 42 96 57C95 69 83 84 67 87L60 101L52 88Q27 88 18 74Z" fill="var(--surface)"/>
      <path d="M27 41C41 29 79 23 91 44M36 83Q28 81 25 76" strokeWidth="1.1"/>
      <path d="M47 54C49 43 71 42 69 53C68 61 56 57 57 66M57 73V74" strokeWidth="3.2"/>
      <path d="M109 60C155 36 181 82 158 88C137 94 135 58 195 55" strokeWidth="1.9" strokeDasharray="5 6"/>
      <path d="M187 49L197 54L189 62"/>
      <g className="bulb">
        <path d="M232 98C230 85 209 82 211 55C214 23 254 18 269 43C282 68 257 84 254 95Z" fill="#fff0bc" stroke="none" transform="translate(3 2)"/>
        <path d="M230 91C228 79 211 79 211 55C210 21 253 17 268 42C282 64 254 82 254 93M227 92Q243 94 257 90L255 99Q239 104 229 100ZM231 101L232 108Q242 111 252 106L253 101M236 109Q243 119 249 108" />
        <path d="M236 92Q236 76 230 60C227 50 230 52 235 60Q238 64 241 57Q244 50 246 57Q248 62 251 55Q256 48 253 60L246 92M227 36Q213 45 217 60M232 98L254 94M235 106L250 103" strokeWidth="1.55"/>
        <path d="M202 33L191 25M220 19L217 10M240 14L241 3M260 20L267 9M275 31L286 24M280 51L295 48M276 75L284 78" stroke="var(--stroke)" strokeWidth="2.5"/>
      </g>
    </svg>
    <p>说到哪儿，我们就从哪儿开始。</p>
  </div>
}
