import { memo } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { fragments } from '../lib/notation'

export const MathText=memo(function MathText({text}:{text?:string}){
  if(!text)return null
  return <>{fragments(text).map(({tex,raw,block},i)=>{
    if(!tex)return raw
    try {
      const html=katex.renderToString(tex,{displayMode:block,throwOnError:true,strict:'ignore',trust:false,maxExpand:500})
      return <span key={i} className={block?'mathBlock':'mathInline'} dangerouslySetInnerHTML={{__html:html}}/>
    }catch{return <span key={i} className="mathFallback">{raw}</span>}
  })}</>
})
