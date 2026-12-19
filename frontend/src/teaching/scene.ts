import type {ChartData} from './chart-data'
type NormalBox=[number,number,number,number]
export const zones=['auto','nw','n','ne','w','center','e','sw','s','se'] as const
export type Zone=typeof zones[number]
export const colors=['ink','blue','green','red'] as const
export type Tint=typeof colors[number]
export type SceneItem={
  id:string;kind:'note'|'node'|'bubble'|'sketch'|'shape'|'formula'|'crop'|'chart';text:string;zone?:Zone;color?:Tint;ref?:string;box?:NormalBox
  chart?:ChartData
  shape?:string;sides?:number;strokes?:number[][];emphasis?:'circle'|'underline';part?:string
}
export type SceneLink={id:string;from:string;to:string;label?:string;color?:Tint;fromText?:string;toText?:string;style?:'auto'|'line'|'curve';arrow?:boolean}
export type SceneFields={items?:SceneItem[];links?:SceneLink[];zone?:Zone;color?:Tint}
type Placed<T>=T&{view?:number;turn:string;pageRev?:number;origin?:string}
export type Pinned={sourceTurn:string;body:string;x?:number;y?:number}
export type Item=Placed<SceneItem>&{pin?:Pinned}
export type Link=Placed<SceneLink>
