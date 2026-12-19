import { build } from '../../frontend/node_modules/vite/dist/node/index.js'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { makePages } from '../../frontend/lessons/generate.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(here, '../../frontend')
const outDir=resolve(here,'../dist/v4.2')
const bundled=!process.env.COURSE_CATALOG
// Reuse the published course pipeline and artwork without modifying the old build.
process.env.COURSE_CATALOG ||= 'catalog.json'
await build({
  root,
  configFile: resolve(root, 'vite.config.ts'),
  resolve: { dedupe: ['react', 'react-dom', 'lucide-react', '@fontsource-variable/newsreader'] },
  build: {
    outDir, emptyOutDir: true, reportCompressedSize: false,
    rollupOptions:{output:{manualChunks(id){
      if(id.includes('/node_modules/katex/'))return 'math'
      if(id.includes('/node_modules/')&&!id.includes('/frontend/node_modules/'))return 'markdown'
    }}},
  },
  plugins: [{
    name: 'teaching-agent',
    enforce: 'pre',
    resolveId(id, importer) {
      if (id === '/src/main.tsx') return resolve(here, 'main.tsx')
      if (id === './TeacherBoard' && importer?.endsWith('/pages/Deck.tsx')) return resolve(here, 'Board.tsx')
    },
    transformIndexHtml(html) {
      return html.replace('<title>课程阅读</title>', '<title>Teaching Agent</title>')
    },
    generateBundle(_options, files) {
      const ids = Object.values(files).flatMap(file => Object.keys(file.modules || {}))
      if (!ids.some(path => path.endsWith('/web/Board.tsx')) || ids.some(path => path.endsWith('/teaching/session.ts'))) {
        throw new Error('Unexpected classroom entry')
      }
    }
  }]
})

// closeBundle can also run on teardown after a failed or partial build.
// Append the bundled courses exactly once, after Vite wrote the base catalog.
if (bundled) {
  const folder=resolve(here,'../courses')
  const catalog=resolve(outDir,'library/catalog.json')
  const collection=JSON.parse(readFileSync(catalog,'utf8'))
  for(const name of readdirSync(folder).filter(n=>n.endsWith('.json'))){
    const {id,title,chapters}=JSON.parse(readFileSync(resolve(folder,name),'utf8'))
    if(collection.courses.some(book=>book.id===id))throw Error('Duplicate book')
    const entries=chapters.map(chapter=>{
      const revision=String(chapter.revision)
      const segments=[id,chapter.id,revision]
      if(!segments.every(s=>typeof s==='string'&&encodeURIComponent(s)===s&&s&&s!=='.'&&s!=='..'))throw Error('Invalid course path')
      const file=segments.join('/')+'.json'
      const pages=makePages(id,chapter.id,revision,chapter)
      for(const [sub,body] of [['library',chapter],['pages',pages]]){
        mkdirSync(resolve(outDir,sub,id,chapter.id),{recursive:true})
        writeFileSync(resolve(outDir,sub,file),JSON.stringify(body))
      }
      return {id:chapter.id,title:chapter.title,revision,file}
    })
    collection.courses.push({id,title,chapters:entries})
  }
  writeFileSync(catalog,JSON.stringify(collection))
}
