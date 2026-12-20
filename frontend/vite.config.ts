import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { copyFileSync, readdirSync, createReadStream, existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import type { Catalog, Chapter } from './src/schema'
import { makePages } from './lessons/generate.mjs'

const root = fileURLToPath(new URL('..',import.meta.url))
const read = (file:string) => JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''))
const within = (file:string, base:string) => {
  const rel = relative(realpathSync(base), realpathSync(file))
  return rel && !rel.startsWith('..') && !rel.includes(':') && !rel.startsWith(sep)
}
const valid = (id:string) => typeof id==='string' && /^[\p{L}0-9][\p{L}0-9._-]{0,96}$/u.test(id)
// The chosen catalog is an operator setting, never a file path from the browser.
function library(fixtures:boolean) {
  const handoff = resolve(root, 'handoff')
  const catalogFile = resolve(handoff,process.env.COURSE_CATALOG || (fixtures?'fixtures/catalog.json':'catalog.json'))
  const allowed = [handoff,resolve(root,'frontend/tmp')].some(dir=>existsSync(dir)&&within(catalogFile,dir))
  if(!allowed || !catalogFile.endsWith('.json')) throw new Error('Invalid catalog location')
  const catalog = read(catalogFile) as Catalog
  const files = new Map<string,string>()
  const manifests=new Map<string,string>()
  const courses = catalog.courses.map(({id,title,chapters})=>{
    if(!valid(id)) throw new Error('Invalid course ID')
    return {id,title,chapters:chapters.map(ch=>{
      const source = resolve(dirname(catalogFile),ch.file)
      const rev = String(ch.revision)
      if(!valid(ch.id) || !valid(rev) || !source.endsWith('.json') || !within(source,dirname(catalogFile))) throw new Error('Invalid chapter entry')
      const data = read(source) as Chapter
      if(data.id !== ch.id || !Array.isArray(data.nodes)) throw new Error('Chapter ID or data mismatch')
      const url = [id,ch.id,rev].join('/')
      if(files.has(url+'.json')) throw new Error('Duplicate chapter')
      files.set(url+'.json',source)
      const pageFile=resolve(root,'frontend/public/pages',url+'.json')
      const compiled=JSON.stringify(makePages(id,ch.id,rev,data),null,2)+'\n'
      manifests.set(url+'.json',compiled)
      if(!process.env.COURSE_CATALOG&&(!existsSync(pageFile)||readFileSync(pageFile,'utf8')!==compiled)){
        mkdirSync(dirname(pageFile),{recursive:true})
        writeFileSync(pageFile,compiled)
      }
      const pdf = resolve(root,data.source?.file || '')
      const hasPDF = pdf.endsWith('.pdf') && existsSync(pdf) && within(pdf,resolve(root,'教材'))
      if(hasPDF)files.set(url+'.pdf',pdf)
      return {id:ch.id,title:ch.title,revision:rev,file:url+'.json',...(hasPDF ? {pdf:url+'.pdf'}:{})}
    })}
  })
  return { index: JSON.stringify({courses}), files, catalogFile,manifests }
}
export default defineConfig(({mode})=>{
const fixtures=mode==='fixtures'
const service=fixtures?8788:8787
const proxy = { '/api/': { target: 'http://127.0.0.1:'+service, ws: true, changeOrigin: true } }
return {
  envDir: false,
  plugins: [react(), {
    name: 'textbook-library',
    configureServer(server) {
      let collection = library(fixtures)
      const watch=()=>{
        server.watcher.add([collection.catalogFile,...collection.files.values()])
      }
      watch()
      server.watcher.on('change', file=>{
        if(file===collection.catalogFile || [...collection.files.values()].includes(file)){
          collection=library(fixtures)
          watch()
          server.ws.send({type:'full-reload'})
        }
      })
      server.middlewares.use('/pages',(req,res)=>{
        let key=''
        try{key=decodeURIComponent((req.url||'').slice(1).split('?')[0])}catch{res.writeHead(400).end();return}
        const pages=collection.manifests.get(key)
        if(!pages){res.writeHead(404).end();return}
        res.setHeader('Content-Type','application/json; charset=utf-8')
        res.setHeader('Cache-Control','no-cache')
        res.end(pages)
      })
      server.middlewares.use('/library', (req,res)=>{
        if(req.method!=='GET' && req.method!=='HEAD'){res.writeHead(405).end();return}
        let name
        try { name=decodeURIComponent((req.url||'').split('?')[0].slice(1)) }
        catch {res.writeHead(400).end();return}
        res.setHeader('Cache-Control','no-store')
        res.setHeader('Content-Type','application/json; charset=utf-8')
        if(name==='catalog.json') {res.end(collection.index);return}
        const source = collection.files.get(name)
        if(!source){res.writeHead(404).end();return}
        const size=statSync(source).size
        const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
        const start=Number(range?.[1]||0)
        const end=Math.min(Number(range?.[2]||size-1),size-1)
        if(start>end){res.writeHead(416).end();return}
        res.setHeader('Accept-Ranges','bytes')
        res.setHeader('Content-Length',end-start+1)
        if(name.endsWith('.pdf')) res.setHeader('Content-Type','application/pdf')
        if(range){res.statusCode=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)}
        if(req.method==='HEAD') {res.end();return}
        createReadStream(source,{start,end}).on('error',()=>res.destroy()).pipe(res)
      })
    },
    writeBundle(options) {
      const {index,files,manifests}=library(fixtures)
      const pub=resolve(root,'frontend/public')
      // Overwrite assets in place. On Windows fs.cpSync can try to unlink
      // an existing destination before writing it on the next build.
      function copyAssets(src:string,dest:string) {
        mkdirSync(dest,{recursive:true})
        for(const item of readdirSync(src,{withFileTypes:true})){
          if(src===pub && item.name==='pages')continue
          const from=resolve(src,item.name), to=resolve(dest,item.name)
          if(item.isDirectory())copyAssets(from,to)
          else if(item.isFile())copyFileSync(from,to)
        }
      }
      copyAssets(pub,options.dir!)
      for(const [url,contents] of manifests){
        const file=resolve(options.dir!,'pages',url)
        mkdirSync(dirname(file),{recursive:true})
        writeFileSync(file,contents)
      }
      const out=resolve(options.dir!,'library')
      mkdirSync(out,{recursive:true})
      writeFileSync(resolve(out,'catalog.json'),index)
      for(const [name,source] of files) {
        mkdirSync(dirname(resolve(out,name)),{recursive:true})
        copyFileSync(source,resolve(out,name))
      }
    },
  }],
  build:{target:'es2022',copyPublicDir:false,rollupOptions:{input:{
    main:fileURLToPath(new URL('./index.html',import.meta.url)),
    console:fileURLToPath(new URL('./console.html',import.meta.url)),
    student:fileURLToPath(new URL('./student.html',import.meta.url)),
  }}},
  server:{host:'127.0.0.1',port:fixtures?5174:5173,strictPort:true,proxy},
  preview:{host:'127.0.0.1',port:4173,strictPort:true,proxy},
}})
