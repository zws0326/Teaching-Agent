import { useState } from 'react'
import { ArrowDown, ArrowRight, Check, ChevronRight, Headphones, RotateCcw } from 'lucide-react'
import { actions, stage } from '../teaching/state'
import './studies.css'

const searches=[
  {term:'东盟官方成员名单',question:'名单中缺少个别成员的入盟日期。下一步查什么？',answers:['继续找入盟日期的记录','把当前网页日期当入盟日期'],right:0,explain:'网页更新时间和成员加入日期是两个不同的事实。'},
  {term:'成员名单与入盟时间',question:'有人说印度尼西亚已经迁都。用什么依据判断法律状态？',answers:['引用新闻标题','核对迁都法规与总统令'],right:1,explain:'需要区分宣布计划、实际搬迁和法定状态。'},
  {term:'迁都法规、总统令与司法资料',question:'检索服务把资料交回了。谁把资料放进下一轮请求？',answers:['客户端 Harness','被搜索的网页'],right:0,explain:'搜索服务返回资料。客户端追加结果，模型据此调整查询。'}
]
export function Research(){
  const [index,setIndex]=useState(0)
  const [selection,setSelection]=useState<number|null>(null)
  const row=searches[index]
  const end=index===searches.length-1
  return <div className="study">
    <p>教材用 Kimi K3 核查东盟成员资格和印度尼西亚首都的法律状态。模型先选查询，再由客户端把请求交给 Formula 搜索服务。</p>
    <div className="search-steps" aria-label="检索次序">
      {searches.map((r,i)=><button disabled={i>index} key={r.term} aria-pressed={i===index} onClick={()=>{setIndex(i);setSelection(null)}}>
        <b>{i+1}</b>{i<=index?r.term:'待查证'}{i<2&&<ArrowRight size={16}/>}</button>)}
    </div>
    <div className="study-choice">
      <p>{row.question}</p>
      <div className="test-options">{row.answers.map((t,i)=><button aria-pressed={selection===i} key={t} onClick={()=>setSelection(i)}>{t}</button>)}</div>
      {selection!==null&&<div className="study-feedback" role="status">
        <p className={'feedback'+(row.right===selection?' correct':'')}>
          {row.right===selection&&<Check size={16}/>}{row.explain}</p>
        {row.right===selection&&<button onClick={()=>{setSelection(null);setIndex(end?0:index+1)}}>{end?'重新查证':'查下一条'}{end?<RotateCcw size={15}/>:<ChevronRight size={16}/>}</button>}
      </div>}
    </div>
  </div>
}

export function Verification(){
  const [item,setItem]=useState(0)
  const [guess,setGuess]=useState<number|null>(null)
  const rows=[
    {tab:'城市距离',text:'百炼 qwen3.7-plus 通过托管搜索获得十座首都的坐标。代码用半径 6,371 千米的球面模型和 Haversine 公式算大圆距离。按这组坐标，吉隆坡和新加坡最近，约 316 千米。',q:'不计顺序，每对只算一次，要核对多少对？',options:['10 对','45 对','90 对'],right:1,feedback:['10 是城市数，每个城市都还有九个对象。','10 × 9 ÷ 2 = 45。交换两座城市的顺序，距离相同。','10 × 9 把同一对算了两遍，还要除以二。']},
    {tab:'行情列表',text:'用户指定了 CoinGecko 的 BTC/USD 日线和计算指标。接口连续超时后，代码直接写入 31 个价格，算出均线、区间收益和最大回撤，又保存了图。',q:'代码正常执行，能证明哪一项？',options:['价格来自指定网站','指标如何算出','价格一定是收盘价'],right:1,feedback:['还缺网站的原始响应或能核对的来源记录。','可以复核运算过程。要确认输入，仍需把每个日期和原始价格对上。','日期和数值列在一起，也不能证明每个数的价格口径。']},
  ]
  const row=rows[item]
  return <div className="study" data-target="host.source">
    <div className="study-switch" role="group" aria-label="选择验收案例">{rows.map((v,i)=><button aria-pressed={i===item} key={v.tab} onClick={()=>{setItem(i);setGuess(null)}}>{v.tab}</button>)}</div>
    <p>{row.text}</p>
    <div className="study-choice"><p>{row.q}</p>
      <div className="test-options">{row.options.map((v,i)=><button aria-pressed={guess===i} key={v} onClick={()=>setGuess(i)}>{v}</button>)}</div>
      {guess!==null&&<p role="status" className={'feedback'+(row.right===guess?' correct':'')}>{row.right===guess&&<Check size={16}/>}{row.feedback[guess]}</p>}
    </div>
  </div>
}
export function PosterStudy(){
  const [rewrite,setRewrite]=useState(true)
  const [decision,choose]=useState<number|null>(null)
  const toggle=(change:boolean)=>{
    if(stage.current.timed)actions.stop()
    setRewrite(change)
    choose(null)
  }
  const feedback=rewrite?[
    '再查一遍负面提示词。text 会让生成环节排除文字。',
    '对。改写补足了画面，却把文案留给了后期排版。',
    '再看交付条件。中文文案是用户明确提出的要求。'
  ]:[
    '画面只是需求示意。直接提交保留了原句，成品仍要逐字核对。',
    '直接提交没有要求后期排版。先看生成结果是否完整。',
    '对。先验收原句是否完整、字形是否正确，再决定需不需要补排。'
  ]
  const right=rewrite?1:2
  return <div className="study">
    <p>给降噪耳机做一张海报，必须保留「深夜独处也清净」这七个字。两条路线都从这句话出发。</p>
    <div className="study-switch" role="group" aria-label="提示词路径">
      <button aria-pressed={!rewrite} onClick={()=>toggle(false)}>直接提交</button>
      <button data-target="flow.rewrite" aria-pressed={rewrite} onClick={()=>toggle(true)}>先改写再生成</button>
    </div>
    <div className="brief-comparison">
      <div className="brief-poster">
        <div className="poster-moon"/><Headphones strokeWidth={1.05} size={78}/>
        <span className={rewrite?'absence':''}>{rewrite?'文案留空':'深夜独处也清净'}</span>
        <small>排版示意</small>
      </div>
      <div className="brief-route">
        <b>{rewrite?'Kimi K3 改写':'原需求保留'}</b>
        <p>{rewrite?'哑光黑耳机，午夜蓝背景，月光轮廓光，预留排版空间。':'包含指定文案「深夜独处也清净」的降噪耳机海报。'}</p>
        {rewrite&&<span>负面提示词 · <code>text</code></span>}
        <ArrowDown size={17}/>
        <b>{rewrite?'通义万相':'Gemini 图像模型 / GPT-Image 2'}</b>
      </div>
    </div>
    <div className="study-choice">
      <p>这条路线接下来该做什么？</p>
      <div className="test-options">
        {['直接交付','安排后期排字','先查七个字是否齐全'].map((label,i)=><button key={i} aria-pressed={decision===i} onClick={()=>choose(i)}>{label}</button>)}
      </div>
      {decision!==null&&<p role="status" className={'feedback'+(decision===right?' correct':'')}>{decision===right&&<Check size={16}/>}{feedback[decision]}</p>}
    </div>
  </div>
}
