import { useState } from 'react'
import { MathText } from './MathText'
import { stories } from '../lib/courseContext'
import { STUDY_SITE } from '../lib/config'
import type { Question } from '../lib/types'

export const site=import.meta.env.DEV?STUDY_SITE:'../'
type Crop={title:string;box:string;alt:string;note?:string; width?:number;footer?:number}
const figures:Record<string,Crop>={}
function register(ids:number[],data:Crop){
  for(const id of ids)figures['s5-q'+String(id).padStart(3,'0')]=data
}
// Viewports refer to the unmodified 900 × 507 course slides. The result rows,
// worked solutions and instructor annotations lie outside these windows.
register([103],{title:'Customer churn',box:'391 4 501 494',alt:'流失分类树，根节点为 HOUSE，下一层为 OVERAGE 和 INCOME。',width:505})
register([122,123,124,125],{title:'Test set',box:'143 110 218 118',alt:'John Bad 0.84, Emma Good 0.76, David Bad 0.48, Sophie Good 0.44, Bob Good 0.18.',width:335,note:'Bad = 1 · 蓝线标记原阈值 0.50'})
register([297],{title:'Transaction database',box:'236 185 397 306',alt:'10 笔交易中 5 笔包含婴儿食品和尿布，3 笔还包含啤酒。',width:418})
register([306,307],{title:'Transaction database',box:'131 107 136 111',alt:'100 {1,3,4} · 200 {2,3,5} · 300 {1,2,3,5} · 400 {2,5}',width:205})
register([329,330],{title:'Airport DAG',box:'37 109 410 277',alt:'Distance → Price (−3), Price → Flights (−5), Distance → Flights (−10).',width:400,footer:25})
register([345],{title:'Campaign 2',box:'461 199 424 122',alt:'Treatment 340/500 (68%). Control 50/500 (10%).',width:480,footer:42})
register([346],{title:'Expected response rates',box:'43 219 455 89',alt:'男性处理组 80%，女性处理组 20%，对照组均为 10%。',footer:44,width:455})
register([347],{title:'Observational data',box:'460 269 343 146',alt:'处理组男性 320/400、女性 20/100。对照组男性 10/100、女性 40/400。',width:375,footer:43})
register([398,399,400],{title:'German credit',box:'13 281 368 163',alt:'四人违约概率为 0.84、0.54、0.46 和 0.12。',note:'实际类别依次为坏、好、坏、好。批准坏客户损失 5，拒绝好客户损失 1，其余为 0。',width:415})
register([420,421],{title:'Transactions',box:'114 304 150 143',alt:'€100 (20%), €500 (1%), €1,500 (1%), €10,000 (80%).',width:211})

export function SourceFigure({q}:{q:Question}){
  const [failed,setFailed]=useState('')
  const fig=figures[q.id]
  if(stories[q.id])return <aside className="caseStory"><MathText text={stories[q.id]}/></aside>
  if(q.img)return <img src={site+q.img} alt="题目附图" className="block max-w-full mb-4 rounded-xl border border-[var(--line)] bg-white"/>
  if(!fig||!q.slide)return null
  const path=site+q.slide
  return <figure className="courseFigure">
    <figcaption>{fig.title} · 第 {Number(q.chapter.slice(-2))} 章 · 文件第 {q.source_page} 页{fig.footer?'（页脚 '+fig.footer+'）':''}</figcaption>
    {failed===path?<p>{fig.alt}</p>:<svg viewBox={fig.box} role="img" aria-label={fig.alt} style={{width:fig.width,maxWidth:'100%',overflow:'hidden'}}><image href={path} width="900" height="507" preserveAspectRatio="none" onError={()=>setFailed(path)}/></svg>}
    {fig.note&&<p><MathText text={fig.note}/></p>}
  </figure>
}
