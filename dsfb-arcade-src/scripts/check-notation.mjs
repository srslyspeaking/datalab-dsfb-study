// Run with Node 22.18+ from dsfb-arcade-src via node scripts/check-notation.mjs
import fs from 'node:fs'
import katex from 'katex'
import {fragments} from '../src/lib/notation.ts'
import {supplyContext,stories} from '../src/lib/courseContext.ts'
const rows=JSON.parse(fs.readFileSync(new URL('../src/data/questions.json',import.meta.url),'utf8')).map(supplyContext)
let runs=0,bad=[],stats=new Set()
for (const q of rows){
 const fields=[stories[q.id],q.q,q.zh,q.oneLine,...q.options.flatMap(o=>[o.text,o.note,o.zh]),...q.steps.flatMap(s=>[s.text,s.label]),...q.traps]
 for (const text of new Set(fields.filter(Boolean))){
 const parts=fragments(text)
 if(parts.map(p=>p.raw).join('')!==text)throw Error(q.id)
 for(const {raw,tex} of parts){
  if(!tex)continue
  try{katex.renderToString(tex,{strict:'ignore',throwOnError:true,trust:false})}catch(e){bad.push([q.id,tex,e.message.slice(0,115)])}
  runs++;stats.add(q.id)
 }
 }
}

if(bad.length)throw Error(JSON.stringify(bad.slice(0,6)))
for(const [input,expected] of [
  ['1/(1 + e^−(β0 + β1X1 + … + βnXn))','\\exp'],
  ['(1 − 1/1,000)^1,000','^{1{,}000}'],
  ['cb01 = −A × (−1/Ca) = A/Ca','\\frac{A}{C_{a}}'],
  ['Σ(y−ŷ)²','\\sum_'],
  ['WOE = ln(Distr.Good / Distr.Bad) × 100','\\frac{'],
]){
  if(!fragments(input).some(p=>p.tex?.includes(expected)))throw Error(input)
}
if(fragments('from $344 to $378').some(p=>p.tex?.includes('to')))throw Error('dollar amounts parsed as a formula')
const campaign=rows.find(q=>q.id==='s5-q345')
if(campaign.refs[0].page!==41||campaign.answer!==3||!campaign.steps[1].text.includes('0.58'))throw Error('Campaign 2 source or result')
console.log('KaTeX ok:',runs,'expressions in',stats.size,'of',rows.length,'questions')
