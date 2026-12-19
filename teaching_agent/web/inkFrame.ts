// Keep the pressure and the little overruns of a pen stroke stable through
// label changes, layout, selection, zoom and repeated render passes.
export function inkFrame(id:string,w:number,h:number,oval=false){
  let seed=2166136261
  for(const c of id)seed=Math.imul(seed^c.charCodeAt(0),16777619)
  const vary=(radius:number)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return ((seed/4294967296)*2-1)*radius
  }
  const unit=Math.min(1.7,Math.max(.68,Math.min(w/135,h/72)))
  const x=w/2,y=h/2
  const p=(a:number,b:number)=>a.toFixed(2)+' '+b.toFixed(2)
  const xy=(a:number,b:number,n=1)=>p(a+vary(unit*n),b+vary(unit*n))
  if(oval){
    const start=xy(0,-y)
    const loop='M'+start+' C'+xy(x*.56,-y*1.02)+' '+xy(x,-y*.55)+' '+xy(x,0)+
      ' C'+xy(x,y*.56)+' '+xy(x*.54,y)+' '+xy(0,y)+
      ' C'+xy(-x*.56,y*1.02)+' '+xy(-x,y*.55)+' '+xy(-x,0)+
      ' C'+xy(-x,-y*.54)+' '+xy(-x*.55,-y*1.02)+' '+start+' Z'
    return {line:loop,echo:'M'+xy(-x*.83,-y*.54)+' Q'+xy(-x*.32,-y*1.29)+' '+xy(x*.46,-y*.89),hatch:''}
  }
  const a=xy(-x,-y,1.7),b=xy(x,-y),c=xy(x,y,1.6),d=xy(-x,y)
  const line='M'+a+
    ' C'+xy(-x*.44,-y-2*unit,2)+' '+xy(x*.56,-y+unit,1.8)+' '+b+
    ' C'+xy(x+1.9*unit,-y*.26)+' '+xy(x-unit,y*.56,2)+' '+c+
    ' C'+xy(x*.4,y-1.6*unit,2)+' '+xy(-x*.58,y+2*unit,1.8)+' '+d+
    ' C'+xy(-x+.65*unit,y*.5)+' '+xy(-x-1.8*unit,-y*.45)+' '+a+' Z'
  const echo='M'+xy(-x-4,-y+1.2)+' Q'+xy(-x*.6,-y-3*unit)+' '+xy(x*.14,-y+1.2)+
    ' M'+xy(x-1.2,-y-4)+' Q'+xy(x+3.4*unit,-y*.84)+' '+xy(x-1,y*.3)+
    ' M'+xy(x+4,y-1)+' Q'+xy(x*.72,y+2.4*unit)+' '+xy(-x*.33,y-.9)+
    ' M'+xy(-x+.8,y+4)+' Q'+xy(-x-2.7*unit,y*.56)+' '+xy(-x+.2,-y*.53)
  // A few light oblique strokes, confined to the outside of the frame.
  let hatch=''
  const depth=4*unit
  for(let a=-x+8;a<x-1;a+=4.1*unit)
    hatch+='M'+xy(a+depth,y+1.8,.4)+' l'+p(-depth,depth+vary(.85))
  for(let b=-y+6;b<y-2;b+=4.1*unit)
    hatch+='M'+xy(x+depth+1.7,b,.4)+' l'+p(-depth,depth+vary(.85))
  return {line,echo,hatch}
}
