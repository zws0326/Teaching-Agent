import {validChart,type ChartData,type Series} from '../../frontend/src/teaching/chart-data'
import {Store} from '../../frontend/src/store'

export type Color='ink'|'blue'|'green'|'orange'|'red'|'purple'
export const palette:Record<Color,string>={
  ink:'#162b56',blue:'#1546b7',green:'#087460',orange:'#e45621',red:'#c93246',purple:'#7445b2',
}
export const hue=(color?:Color)=>palette[color || 'blue']
type FigureBase={revision:string;title:string;focus:string[]}
export type Part={id:string;color?:Color}
export type Plot=Omit<ChartData,'series'|'marks'>&FigureBase&{
  family:'plot'
  series:(Part&Series)[]
  marks:(Part&{x:number;y:number;label?:string})[]
}
export type Vertex=Part&{
  label?:string;shape:'card'|'text'|'circle'|'ellipse'|'square'|'rectangle'|'diamond'|'triangle'|'pentagon'|'hexagon'|'polygon'|'star'|'point'|'stack'|'matrix'|'layer'
  units?:number;dims?:number[];kernel?:number;stride?:number;padding?:number;channels?:number
  cells?:(string|number)[][];region?:number[]
  x?:number;y?:number;size?:number;rotate?:number;sides?:number;labelPosition?:'inside'|'above'|'below'
}
export type Edge=Part&{from:string;to:string;label?:string;arrow:'end'|'both'|'none';bend?:number;dashed?:boolean;dense?:boolean}
export type Group=Part&{label?:string;members:string[]}
export type Diagram=FigureBase&{family:'diagram';nodes:Vertex[];edges:Edge[];layout:'auto'|'cycle'|'row'|'column'|'grid'
  groups?:Group[];sizes?:Record<string,number[]>;undeterminedSizes?:string[]}
export type Figure=Plot|Diagram
export const pick=new Store({figureId:'',part:''})
export const unpick=()=>pick.update({figureId:'',part:''})

export function partsOf(f:Figure):Part[]{
  return f.family==='plot'?[...f.series,...f.marks]:[...f.nodes,...f.edges,...f.groups||[]]
}

export function validFigure(f:Figure){
  if(!f.revision || !Array.isArray(f.focus))return false
  if(f.family==='plot'){
    if(!validChart(f))return false
  }else {
    if(f.family!=='diagram'||!f.nodes?.length||!Array.isArray(f.edges))return false
    const ids=new Set(f.nodes.map(n=>n.id))
    if(f.edges.some(e=>!ids.has(e.from)||!ids.has(e.to)))return false
  }
  const parts=partsOf(f)
  return parts.every(p=>!!p.id) && new Set(parts.map(p=>p.id)).size===parts.length
}
