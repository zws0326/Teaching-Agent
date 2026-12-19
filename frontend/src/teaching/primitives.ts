import {box} from './geometry'
import type {Box} from './geometry'
import type {Point,PortBox} from './freefall'

// Every primitive shares the same 180 × 154 local plate as a pen sketch.
// The exact points used by the renderer also define where arrows can land.
export type Primitive={path:string;points:Point[];center:Point;radius?:number}
export const geometric=new Set(['triangle','square','rectangle','circle','diamond','polygon','pentagon','star'])
const plates=new Map<string,Primitive>()
const at=(x:number,y:number):Point=>({x,y})
export function primitive(name:string,sides?:number):Primitive|undefined{
  if(!geometric.has(name))return
  const count=name==='triangle'?3:name==='pentagon'?5:name==='star'?10:name==='polygon'?(sides??5):4
  if(!Number.isInteger(count)||count<3||count>12)return
  const key=name+count
  const cached=plates.get(key)
  if(cached)return cached
  const center=at(90,77)
  let points:Point[]=[],path=''
  if(name==='circle'){
    path='M90 11 A66 66 0 1 1 90 143 A66 66 0 1 1 90 11Z'
  }else{
    if(name==='square'||name==='rectangle'){
      const x=name==='square'?58:78,y=name==='square'?58:46
      points=[at(90-x,77-y),at(90+x,77-y),at(90+x,77+y),at(90-x,77+y)]
    }else{
      points=Array.from({length:count},(_,index)=>{
        const angle=-Math.PI/2+2*Math.PI*index/count
        const radius=name==='star'&&index%2===1?30:count===3?76:69
        return at(90+Math.cos(angle)*radius,77+Math.sin(angle)*radius)
      })
      const ys=points.map(p=>p.y)
      const dy=77-(Math.min(...ys)+Math.max(...ys))/2
      points.forEach(p=>{p.y+=dy});center.y+=dy
    }
    path=points.map((p,i)=>(i?'L':'M')+p.x.toFixed(3)+' '+p.y.toFixed(3)).join(' ')+'Z'
  }
  const plate={path,points,center,...(name==='circle'?{radius:66}:{})}
  plates.set(key,plate)
  return plate
}

const cross=(a:Point,b:Point)=>a.x*b.y-a.y*b.x
const delta=(a:Point,b:Point)=>at(a.x-b.x,a.y-b.y)
export function onBoundary(plate:Primitive,direction:Point){
  const length=Math.hypot(direction.x,direction.y)||1
  const unit=at(direction.x/length,direction.y/length)
  let nearest=plate.radius??Infinity
  for(const [i,p] of plate.points.entries()){
    const v=delta(plate.points[(i+1)%plate.points.length],p)
    const u=delta(p,plate.center)
    const determinant=cross(unit,v)
    if(Math.abs(determinant)<1e-7)continue
    const distance=cross(u,v)/determinant,t=cross(u,unit)/determinant
    if(t>=-1e-6&&t<=1.000001&&distance>0)nearest=Math.min(nearest,distance)
  }
  if(!Number.isFinite(nearest))nearest=0
  return at(plate.center.x+nearest*unit.x,plate.center.y+nearest*unit.y)
}
export function shapeBox(element:HTMLElement,r:Box):PortBox{
  const plate=primitive(element.dataset.symbol||'',Number(element.dataset.sides)||undefined)
  const line=plate&&element.querySelector<SVGPathElement>('[data-primitive]')
  const matrix=line?.getScreenCTM()
  if(!matrix||!plate||!line)return r
  const local=matrix.inverse()
  const projected=(p:Point,m:DOMMatrix)=>new DOMPoint(p.x,p.y).matrixTransform(m)
  const rect=line.getBoundingClientRect()
  const center=projected(plate.center,matrix)
  return {...box(rect.left,rect.top,rect.right,rect.bottom),cx:center.x,cy:center.y,
    port:(toward,padding)=>{
      const to=projected(toward,local)
      const hit=projected(onBoundary(plate,delta(to,plate.center)),matrix)
      const d=Math.max(1,Math.hypot(toward.x-center.x,toward.y-center.y))
      return at(hit.x+(toward.x-center.x)*padding/d,hit.y+(toward.y-center.y)*padding/d)
    }}
}
