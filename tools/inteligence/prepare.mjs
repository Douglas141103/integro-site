import fs from 'node:fs'
import {geoContains} from 'd3-geo'
import {feature} from 'topojson-client'
const read=p=>fs.readFileSync('node_modules/'+p,'utf8')
let w=JSON.parse(read('world-atlas/land-110m.json')),shape=feature(w,w.objects.land),grid=''
for(let lat=-87;lat<88;lat+=2){
 const n=Math.round(188*Math.cos(lat*Math.PI/180))
 for(let i=0;i<n;i++)grid+=geoContains(shape,[360*(i+.5)/n-180,lat])?'1':'0'
}
fs.writeFileSync('grid.js',"export default '"+Buffer.from(grid.match(/.{1,8}/g).map(s=>parseInt(s.padEnd(8,'0'),2))).toString("base64")+"'\n")
let icons={}
for(const name of 'plus panel-left menu pencil-line search images message-square message-circle user-round circle-help circle-user-round settings x lock-keyhole image paperclip sparkles arrow-up arrow-down book-open lightbulb list-checks pen-line code-xml globe graduation-cap send-horizontal copy check refresh-cw trash-2 pin ellipsis download log-out chevron-right chevron-down key-round shield-check info arrow-left rotate-ccw image-plus eye eye-off wand-sparkles square-pen scan-text layout-grid file-text history external-link brain-circuit share-2 microphone mic audio-lines stop-circle square'.split(' ')){
 if(fs.existsSync('node_modules/lucide-static/icons/'+name+'.svg'))icons[name]=read('lucide-static/icons/'+name+'.svg').split('stroke-linejoin="round"')[1].split('>').slice(1).join('>').split('</svg>')[0].replace(/\s+/g,' ').trim()
}
fs.writeFileSync('icons.js','export default '+JSON.stringify(icons))
for(const f of ['inter','manrope'])fs.copyFileSync('node_modules/@fontsource-variable/'+f+'/files/'+f+'-latin-wght-normal.woff2','web/'+f+'.woff2')
fs.writeFileSync('web/licencas.txt',['@fontsource-variable/inter','@fontsource-variable/manrope','world-atlas','lucide-static','marked','dompurify','temml','docx','exceljs'].map(f=>f+'\n'+read(f+'/'+fs.readdirSync('node_modules/'+f).find(k=>k.startsWith("LICENSE")))).join('\n\n'))

fs.copyFileSync('node_modules/temml/dist/temml.min.js','web/temml.js')
fs.copyFileSync('node_modules/temml/dist/Temml.woff2','web/temml.woff2')
fs.writeFileSync('web/math.css',read('temml/dist/Temml-Local.css').replaceAll('Temml.woff2','temml.woff2'))

fs.copyFileSync("node_modules/exceljs/dist/exceljs.min.js","web/ExcelJS.js")

fs.copyFileSync('node_modules/pdf-lib/dist/pdf-lib.min.js','web/PDFLib.js')
fs.copyFileSync('node_modules/@pdf-lib/fontkit/dist/fontkit.umd.min.js','web/fontkit.js')
fs.appendFileSync('web/licencas.txt','\n\npdf-lib\n'+read('pdf-lib/LICENSE.md')+'\n\n@pdf-lib/fontkit (MIT)\n'+read('pdf-lib/LICENSE.md').replace('2019 Andrew Dillon','Devon Govett and fontkit contributors')+'\n\nInter\n'+fs.readFileSync('fonts/OFL.txt','utf8'))
fs.copyFileSync('node_modules/pdfjs-dist/build/pdf.min.mjs','web/ReadPDF.js')
fs.copyFileSync('node_modules/pdfjs-dist/build/pdf.worker.min.mjs','web/ReadWorker.js')
for(const lib of ['mathjax-full','pdfjs-dist','mhchemparser','fflate']){
 const license=fs.readdirSync('node_modules/'+lib).find(n=>/^licen[cs]e/i.test(n))
 if(license)fs.appendFileSync('web/licencas.txt','\n\n'+lib+'\n'+read(lib+'/'+license))
}
