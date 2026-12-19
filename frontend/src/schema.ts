export interface Catalog {
  courses:{id:string; title:string; chapters:{id:string; title:string; file:string; revision:string; pdf?:string}[]}[]
}
export type ContentBlock =
  | {id?:string; type:'paragraph'; text:string}
  | {id?:string; type:'code'; code:string; language?:string}
  | {id?:string; type:'table'; headers:string[]; rows:string[][]; title?:string}
  | {id?:string; type:'quote'; text:string; cite?:string}
export interface Lesson {
  id:string; title:string; section?:string; pdf?:number[]; targets?:string[]
  body:(string|ContentBlock)[]; ask?:string; explain?:string; check?:string; answer?:string
  annotations?:Record<string,string>
}
export interface Figure {
  id:string; node:string; pdf?:number; title:string; teaching?:string; caption?:string
  alt?:string; table?:{columns:string[]; rows:(string|number)[][];unit?:string}; labels?:string[]; steps?:(string|{id?:string;label:string;description?:string})[]; number?:string
}
export interface Experiment {
  id:string; node:string; title:string; pdf?:number[]; lesson?:string; number?:string
  question?:string; options?:string[]; answer?:string; feedback?:string
}
export interface Exercise {id:string;node:string;question:string;rubric:string}
export interface Chapter {
  version?:string; id:string; title:string; lead?:string; goals?:string[]
  source?:{title?:string;author?:string;edition?:string;file?:string;pdf?:number[];printed?:number[];note?:string}
  parts?:{id:string;title:string;nodes:string[]}[]
  nodes:Lesson[];figures?:Figure[];experiments?:Experiment[];review?:Exercise[];lab?:unknown
}
