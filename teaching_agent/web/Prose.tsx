import { Fragment, memo, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import type {RootContent} from 'mdast'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import {parseProse,linkTarget,type Piece} from './markdown'
import {ReadLine} from './ReadLine'
import './prose.css'

function Formula({value,display=false}:{value:string;display?:boolean}){
  const container=useRef<HTMLSpanElement>(null)
  useLayoutEffect(()=>{
    const el=container.current!
    try{
      katex.render(value,el,{displayMode:display,output:'html',strict:'ignore',trust:false,throwOnError:true})
    }catch{el.textContent=value}
  },[display,value])
  return <span className="ta-equation" ref={container} role="math" aria-label={value}/>
}

function Parts({nodes}:{nodes:RootContent[]}){
  return <>{nodes.map((node,i)=><Element key={i} node={node}/>)}</>
}
function Element({node}:{node:RootContent}):ReactNode{
  const inner='children' in node?<Parts nodes={node.children}/>:null
  switch(node.type){
    case 'text':case 'html':return node.value
    case 'paragraph':return <p>{inner}</p>
    case 'heading':return <h4 data-depth={node.depth}>{inner}</h4>
    case 'blockquote':return <blockquote>{inner}</blockquote>
    case 'strong':return <strong>{inner}</strong>
    case 'emphasis':return <em>{inner}</em>
    case 'delete':return <del>{inner}</del>
    case 'inlineCode':return <code>{node.value}</code>
    case 'code':return <pre><code>{node.value}</code></pre>
    case 'inlineMath':case 'math':return <Formula value={node.value} display={node.type==='math'}/>
    case 'list':return node.ordered?<ol start={node.start??1}>{inner}</ol>:<ul>{inner}</ul>
    case 'listItem':return <li>{node.checked!=null&&(node.checked?'☑ ':'☐ ')}{inner}</li>
    case 'link':{
      const href=linkTarget(node.url)
      return href?<a href={href} target="_blank" rel="noopener noreferrer">{inner}</a>:inner
    }
    case 'image':case 'imageReference':return node.alt||null
    case 'break':return <br/>
    case 'thematicBreak':return <hr/>
    case 'table':{
      const [header,...body]=node.children
      return <div className="ta-grid-scroll" tabIndex={0}><table>
        <thead><tr>{header?.children.map((cell,i)=><th key={i}><Parts nodes={cell.children}/></th>)}</tr></thead>
        <tbody>{body.map((row,i)=><tr key={i}>{row.children.map((cell,j)=>
          <td key={j} style={{textAlign:node.align?.[j]||undefined}}><Parts nodes={cell.children}/></td>)}</tr>)}</tbody>
      </table></div>
    }
    case 'definition':case 'footnoteDefinition':return null
    case 'footnoteReference':return <sup>{node.label||node.identifier}</sup>
    default:return inner
  }
}

export const Text=memo(function Text({value,live=false}:{value:string;live?:boolean}){
  const doc=useMemo(()=>parseProse(value,live),[value,live])
  return <div className="ta-prose ta-document"><Parts nodes={doc.children}/></div>
})

function Styled({part}:{part:Piece}){
  const {style,value,atom}=part
  let run:ReactNode=atom?<Element node={atom}/>:<ReadLine inline value={value}/>
  if(style.code)run=<code>{run}</code>
  if(style.strong)run=<strong>{run}</strong>
  if(style.em)run=<em>{run}</em>
  if(style.strike)run=<del>{run}</del>
  if(style.href)run=<a href={style.href} target="_blank" rel="noopener noreferrer">{run}</a>
  if(style.list)run=<span className="ta-index">{run}</span>
  return <Fragment>{run}</Fragment>
}

export function CaptionLine({pieces}:{pieces:Piece[]}){
  const first=pieces[0]
  if(pieces.length===1&&!first.atom&&!Object.keys(first.style).length)return <ReadLine value={first.value}/>
  const block=first?.atom && first.atom.type!=='inlineMath'
  return <div className="ta-clause ta-rich" data-heading={first?.style.heading||undefined}
    data-quoted={first?.style.quote||undefined} data-block={block||undefined}>
    {pieces.map((part,i)=><Styled key={i} part={part}/>)}
  </div>
}
