import { memo, lazy, Suspense } from 'react'
import { fragments } from '../lib/notation'

const Formula=lazy(()=>import('./Formula'))
export const MathText=memo(function MathText({text}:{text?:string}){
  if(!text)return null
  return <>{fragments(text).map(({tex,raw,block},i)=>{
    if(!tex)return raw
    return <Suspense key={i} fallback={raw}><Formula tex={tex} raw={raw} block={block}/></Suspense>
  })}</>
})
