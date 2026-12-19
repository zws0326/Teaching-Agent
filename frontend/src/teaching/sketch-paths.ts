/** Normalized samples only. SVG commands are generated exclusively here. */
export function validStrokes(raw:unknown):raw is number[][]{
  if(!Array.isArray(raw)||raw.length<1||raw.length>16)return false
  let count=0
  for(const row of raw){
    if(!Array.isArray(row)||row.length<4||row.length>64||row.length%2)return false
    count+=row.length
    if(count>400)return false
    for(const value of row)if(!Number.isInteger(value)||value<0||value>100)return false
    if(!row.some((value,i)=>value!==row[i%2]))return false
  }
  return true
}
export function sameStrokes(a?:number[][],b?:number[][]){
  if(a===b)return true
  return !!a&&!!b&&a.length===b.length&&a.every((p,i)=>p.length===b[i].length&&p.every((v,k)=>v===b[i][k]))
}
type Point={x:number;y:number}
const coord=({x,y}:Point)=>x.toFixed(2)+' '+y.toFixed(2)
const mix=(a:Point,b:Point,t:number)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})
// Center an isotropic 132-unit square inside the 180 × 154 etching.
// Round the short joins of sampled curves. Deliberate corners stay sharp.
// Quadratic controls and endpoints all remain inside the same safe area.
export function sketchPaths(raw:unknown):string[]{
  if(!validStrokes(raw))return []
  return raw.map(row=>{
    const points:Point[]=[]
    for(let n=0;n<row.length;n+=2){
      const x=24+1.32*row[n],y=11+1.32*row[n+1]
      if(points.at(-1)?.x!==x||points.at(-1)?.y!==y)points.push({x,y})
    }
    let result='M'+coord(points[0])
    for(let i=1;i<points.length-1;i++){
      const a=points[i-1],p=points[i],b=points[i+1]
      const u=p.x-a.x,v=p.y-a.y,s=b.x-p.x,t=b.y-p.y
      const bend=(u*s+v*t)/(Math.hypot(u,v)*Math.hypot(s,t))
      if(bend<.21){result+='L'+coord(p);continue}
      const radius=Math.min(.49,Math.max(.24,bend*.58))
      result+='L'+coord(mix(p,a,radius))+'Q'+coord(p)+' '+coord(mix(p,b,radius))
    }
    return result+'L'+coord(points.at(-1)!)
  })
}
