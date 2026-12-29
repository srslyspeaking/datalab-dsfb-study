import katex from 'katex'
import 'katex/dist/katex.min.css'
export default function Formula({tex,raw,block}:{tex:string;raw:string;block?:boolean}){
    try {
      const html=katex.renderToString(tex,{displayMode:block,throwOnError:true,strict:'ignore',trust:false,maxExpand:500})
      return <span className={block?'mathBlock':'mathInline'} dangerouslySetInnerHTML={{__html:html}}/>
    }catch{return <span className="mathFallback">{raw}</span>}
}
