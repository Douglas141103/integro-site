import {divisionSigns} from './division.js'
import {mathjax} from 'mathjax-full/js/mathjax.js'
import {TeX} from 'mathjax-full/js/input/tex.js'
import {SVG} from 'mathjax-full/js/output/svg.js'
import {liteAdaptor} from 'mathjax-full/js/adaptors/liteAdaptor.js'
import {RegisterHTMLHandler} from 'mathjax-full/js/handlers/html.js'
import 'mathjax-full/js/input/tex/ams/AmsConfiguration.js'
import 'mathjax-full/js/input/tex/mhchem/MhchemConfiguration.js'
import 'mathjax-full/js/input/tex/newcommand/NewcommandConfiguration.js'
import 'mathjax-full/js/input/tex/boldsymbol/BoldsymbolConfiguration.js'
import 'mathjax-full/js/input/tex/physics/PhysicsConfiguration.js'
const adaptor=liteAdaptor()
RegisterHTMLHandler(adaptor)
const output=new SVG({fontCache:'none',internalSpeechTitles:false})
const doc=mathjax.document('',{InputJax:new TeX({packages:['base','ams','newcommand','mhchem','boldsymbol','physics'],maxBuffer:7500,maxMacros:400,formatError:(_j,e)=>{throw e}}),OutputJax:output})
export function convert(input,display){
 if(!input||input.length>3000||/\\(?:href|url|includegraphics|style|cssId|html|class|def|let|newcommand|renewcommand|require|unicode|catcode|rule|vspace|hspace|kern|raise|lower|bbox|enclose|gdef|special|input|write|openout|loop|csname)\b/i.test(input))throw Error('TeX')
 input=divisionSigns(input)
 doc.inputJax[0].reset()
 const node=doc.convert(input,{display,em:16,ex:8,containerWidth:800})
 const svg=adaptor.outerHTML(adaptor.firstChild(node))
 if(!svg.startsWith('<svg')||/merror|data-mjx-error|<script|<foreignObject|<image|href=|<a[ >]/i.test(svg)||svg.length>1050000)throw Error('TeX')
 return svg
}
