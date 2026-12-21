import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const source = path => readFileSync(path, 'utf8')
const wasm=readFileSync('vendor/manifold.wasm').toString('base64')
const lib=readFileSync('vendor/manifold.js').toString('base64')
const license=readFileSync('vendor/LICENSE').toString('base64')
const engine=`<script data-library="Manifold 3.3.2, Copyright The Manifold Authors, Apache-2.0" data-license="${license}">globalThis.manifoldReady=import('data:text/javascript;base64,${lib}').then(m=>m.default({locateFile:()=> 'manifold.wasm',wasmBinary:Uint8Array.from(atob('${wasm}'),c=>c.charCodeAt(0))}))</script>`

const ru=JSON.parse(source('ru.json'))
function localize(text){
  const words=Object.keys(ru).sort((a,b)=>b.length-a.length)
  const escaped=words.map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))
  const match=new RegExp('(?<=[><\x27"\x60}])('+escaped.join('|')+')(?=[<\x27"\x60]| · )','g')
  return text.replace(match,t=>ru[t])
    .replace("ending=n===1?'bin':'bins'","ending=n%10===1&&n%100!==11?'ячейка':n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?'ячейки':'ячеек'")
    .replace('lang="en"','lang="ru"')
    .replace('href="ru.html" lang="ru" title="Switch to Russian">RU','href="index.html" lang="en" title="Switch to English">EN')
    .replace('>Drawer Forge</div>','>Лоток</div>')
}
for(const lang of ['en','ru']){
  const read=file=>lang==='en'?source(file):localize(source(file))
  const app=read('page.html')
    .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+source('style.css')+'</style>')
    .replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>'<script src="data:text/javascript;charset=utf-8;base64,'+Buffer.from(read(file)).toString('base64')+'"></script>')
  writeFileSync(lang==='en'?'index.html':'ru.html',app.replace('</head>',()=>engine+'</head>').replace(/\n[ \t]*\n/g,'\n'))
}
