/* An engraved unpacked headset. All hatching stays vector-sharp at reading zoom. */
export function Frontispiece() {
  const pad = (id:string) => (
    <g id={id} strokeWidth="1.55">
      <path d="M-8 -31Q-22 -31 -24 -9Q-26 12 -14 25Q-10 31 4 29L10 28L12 -30Z" fill="#dbe4f9"/>
      <path d="M-8 -31Q-22 -31 -24 -9Q-26 12 -14 25Q-10 31 4 29L10 28L12 -30Z" fill="url(#rib)"/>
      <ellipse rx="18.5" ry="30.5" cx="8.5" cy="-1" fill="#304d9f" />
      <ellipse rx="14" ry="25.5" cx="11" cy="-1" stroke="#f7f9ff" strokeWidth="1.1"/>
      <ellipse rx="10.5" ry="21.5" cx="11.5" cy="-1" fill="#e1e9f8" />
      <ellipse rx="9" ry="20.5" cx="13.5" cy="-1" fill="url(#rib)"/>
      <path d="M-20 -15 C-20 1 -17 12 -8 14" fill="none" strokeWidth="4"/>
      <circle cx="-19" cy="-6" r="3.8" fill="#f2724f" stroke="#863c26"/>
    </g>
  )
  return (
    <svg className="frontispiece" viewBox="0 0 324 242" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <pattern id="rib" width="3.6" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(23)">
          <path d="M0 0V4" strokeWidth="1.4"/>
        </pattern>
        <pattern id="wood" width="4.5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-32)">
          <path d="M0 0V5" strokeWidth="1"/>
        </pattern>
        <pattern id="dots" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r=".8" fill="currentColor" stroke="none"/>
        </pattern>
        {pad('ear-cup')}
      </defs>
      <g strokeWidth="1.25" opacity=".88">
        <path d="M38 147C-2 138 17 67 82 69C106 70 75 86 70 72C62 45 223 7 271 47Q310 77 270 101" strokeDasharray="3 5"/>
        <path d="M272 94L267 104L279 102" strokeWidth="2.1"/>
        <path d="M57 52V38M50 45H64M265 164V154M260 159H270M227 17V9M223 13H231" stroke="#db522d" strokeWidth="2"/>
        <circle cx="35" cy="93" r="2.7"/>
        <circle cx="246" cy="122" r="2.5"/>
      </g>
      <path d="M42 187L148 150L280 187L170 234Z" fill="url(#dots)" opacity=".42" stroke="none"/>
      <g strokeWidth="1.55">
        <path d="M75 124L50 98L129 70L156 95L176 73L257 105L235 131L154 161Z" fill="var(--paper)"/>
        <path d="M75 124L50 98L129 70L156 95L176 73L257 105L235 131L154 161Z" fill="url(#wood)" opacity=".37"/>
        <path d="M75 124L156 95L235 131L153 164Z" fill="#a8bce8"/>
        <path d="M75 124L156 95L235 131L153 164Z" fill="url(#rib)"/>
        <path d="M156 95V154"/>
      </g>
      <g className="policy-slip"><g transform="translate(244 61) rotate(19)" strokeWidth="1.35">
        <path d="M-23 -27H22V29L17 25L12 29L7 25L2 29L-3 25L-8 29L-13 25L-18 29L-23 25Z" fill="var(--paper)"/>
        <path d="M-15 -17H4M-15 -11H13M-15 -4H10M-15 3H-3M-15 14H2"/>
        <path d="M5 11L9 15L16 6" stroke="#df4e2d" strokeWidth="2.6"/>
      </g></g>
      <g className="headphones"><g transform="translate(4 -1) rotate(-13 147 81)" strokeWidth="2.1">
        <path d="M92 99 C68 -4 205 -14 210 86 L209 105 L200 103 C206 -7 81 7 101 97Z" fill="var(--paper)"/>
        <path d="M91 81 C78 5 192 -15 202 80" strokeWidth="1" />
        <path d="M93 61 C108 6 180 4 196 62 L191 64 C172 16 116 21 102 66Z" fill="currentColor"/>
        <path d="M102 61C117 21 171 18 190 60" stroke="var(--paper)" strokeWidth=".95"/>
        <path d="M88 74L98 73L104 106L92 111Z M200 73H210L210 106L198 105Z" fill="#e0e7fc"/>
        <path d="M92 79L97 99M206 79L203 99" strokeWidth="1"/>
        <use href="#ear-cup" transform="translate(113 114) rotate(-11)"/>
        <use href="#ear-cup" transform="translate(187 114) rotate(11) scale(-1 1)"/>
      </g></g>
      <g strokeWidth="1.65">
        <path d="M75 124L153 158L235 131V190L153 224L75 186Z" fill="var(--paper)"/>
        <path d="M153 158L235 131V190L153 224Z" fill="#d5e0f8"/>
        <path d="M153 158L235 131V190L153 224Z" fill="url(#rib)"/>
        <path d="M75 124L153 158L132 185L50 149Z" fill="var(--paper)"/>
        <path d="M75 124L153 158L132 185L50 149Z" fill="url(#wood)" opacity=".2"/>
        <path d="M153 158L235 131L259 151L178 181Z" fill="var(--paper)"/>
        <path d="M77 162L134 188L146 174L138 195L77 167Z" stroke="none" fill="url(#dots)"/>
        <path d="M133 185L138 187L155 163L179 185L234 164" strokeWidth=".75"/>
        <path d="M88 175L104 182M88 180L111 190" strokeWidth="1.2"/>
        <path d="M205 180L205 196L220 191V175Z" fill="var(--paper)" />
        <path d="M209 190V183L207 186M216 188V181L214 184" strokeWidth="1.3"/>
      </g>
    </svg>
  )
}
