import {fromMarkdown} from 'mdast-util-from-markdown'
import {gfm} from 'micromark-extension-gfm'
import {gfmFromMarkdown} from 'mdast-util-gfm'
import {cjkFriendlyExtension} from 'micromark-extension-cjk-friendly'
import {math} from 'micromark-extension-math'
import {mathFromMarkdown} from 'mdast-util-math'
import type {Root,RootContent} from 'mdast'
import remend from 'remend'

const syntax={
  extensions:[gfm(),math(),cjkFriendlyExtension()],
  mdastExtensions:[gfmFromMarkdown(),mathFromMarkdown()],
}

// Keep TeX delimiters the same length so offsets still address the original
// answer. Backticks protect both code spans and fenced source examples.
function mathDelimiters(value:string){
  return value.replace(/(\x60+)[\s\S]*?\1|\\[()[\]]/gu,token=>token[0]==='\\'?'$$':token)
}

export function parseProse(value:string,live=false):Root{
  const source=mathDelimiters(value)
  try{
    // Temporary closing delimiters belong to this view only. Never save them.
    const display=live?remend(source,{
      inlineKatex:true,comparisonOperators:false,singleTilde:false,htmlTags:false,
    }):source
    return fromMarkdown(display,syntax)
  }catch{
    return {type:'root',children:[{type:'paragraph',children:[{type:'text',value}]}]}
  }
}

export function linkTarget(destination:string){
  try{
    const url=new URL(destination)
    if(url.protocol==='https:'||url.protocol==='http:')return url.href
  }catch{ /* Temporary link targets and non-web schemes stay inert. */ }
  return undefined
}

export type Style={
  strong?:boolean;em?:boolean;strike?:boolean;code?:boolean;heading?:boolean
  quote?:boolean;list?:boolean;href?:string
}
export type Piece={value:string;style:Style;atom?:RootContent}
export type Span=Piece & {start:number;end:number;lineStart:boolean}
export type Projection={spans:Span[];length:number}

// The Markdown tree owns styles. Pagination only slices its visible leaves,
// never Markdown source. A leaf can continue into as many bubbles as needed.
export function project(source:string,live:boolean):Projection{
  const spans:Span[]=[]
  let lineStart=false
  const emit=(value:string,style:Style,start:number,end:number,atom?:RootContent)=>{
    if(!value && !atom)return
    spans.push({value,style,start,end:Math.min(end,source.length),lineStart,atom})
    lineStart=false
  }
  const visit=(node:RootContent,style:Style)=>{
    const start=node.position?.start.offset??0
    const end=node.position?.end.offset??source.length
    switch(node.type){
      case 'heading':style={...style,heading:true,strong:true};break
      case 'strong':style={...style,strong:true};break
      case 'emphasis':style={...style,em:true};break
      case 'delete':style={...style,strike:true};break
      case 'link':style={...style,href:linkTarget(node.url)};break
      case 'blockquote':style={...style,quote:true};break
      case 'definition':case 'footnoteDefinition':return
      case 'break':lineStart=true;return
      case 'thematicBreak':lineStart=true;return
      case 'list':
        node.children.forEach((item,index)=>{
          lineStart=true
          const p=item.position?.start.offset??start
          const first=item.children[0]?.position?.start.offset??p
          const marker=node.ordered?String((node.start??1)+index)+'. ':'• '
          if(item.children.length)emit(marker,{...style,list:true},p,first)
          visit(item,style)
        })
        return
      case 'code':case 'table':case 'math':case 'inlineMath':
        emit(node.type==='table'?'':node.value,style,start,end,node)
        return
      case 'inlineCode':{
        const offset=source.indexOf(node.value,start)
        const a=offset>=start&&offset<end?offset:start
        emit(node.value,{...style,code:true},a,end)
        return
      }
      case 'image':case 'imageReference':
        emit(node.alt||'',style,start,end)
        return
      case 'footnoteReference':
        emit(node.label||node.identifier,style,start,end)
        return
      case 'html':case 'text':{
        let body=node.value
        if(live&&end>=source.length){
          if(start>=source.length)return
          // A packet may contain only the first half of a delimiter.
          body=body.replace(/(?:[*_~\x60$\\]+|(?:^|\n)#{1,6})$/u,'')
          // Hold an undecided GFM header until its separator row arrives.
          if(body.trimStart().startsWith('|')&&!body.includes('\n\n'))return
        }
        emit(body,style,start,end)
        return
      }
    }
    if('children' in node){
      for(const [i,child] of node.children.entries()){
        if(i&&child.type==='paragraph')lineStart=true
        visit(child,style)
      }
    }
  }
  for(const child of parseProse(source,live).children){
    lineStart=true
    visit(child,{})
  }
  return {spans,length:source.length}
}
