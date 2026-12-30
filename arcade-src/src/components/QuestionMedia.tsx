import { useState } from 'react'
import { STUDY_SITE } from '../lib/config'

const pages: Record<string,{lesson:string,page:number,title:string}>={}
function attach(lesson:string,page:number,ids:string,title:string){
  for(const id of ids.split(' '))pages[id]={lesson,page,title}
}
// These pages contain the exercises and inputs, never the worked solutions.
attach('ch03a',23,'c03-7','STUDENT · ENROLLED FOR · COURSE')
attach('ch03a',17,'s3-1','Artists · ER 练习 1')
attach('ch03a',25,'s3-2','Albums · ER 练习 2')
attach('ch03a',28,'s3-3','Songs · ER 练习 3')
attach('ch03a',34,'s3-4','Prescriptions · ER 练习')
attach('ch03b',39,'s3-5','Artists · UML 练习 2')
attach('ch03b',47,'s3-6','Albums · UML 练习 3')
attach('ch03b',51,'s3-7','Songs · UML 练习 4')
attach('ch06a',28,'s6-1','Artist / Album / Hit · EER')
attach('ch06b',34,'s6-2','Prescribe · ER')
attach('ch06b',55,'v6-1 v6-2 v6-3 v6-4','Theme park · EER')
attach('ch07a',16,'c07-3 c07-4 c07-5 c07-8 c07-9 c07-14 c07-16 c07-18 c07-19 c07-21 c07-22 c07-24 c07-27 c07-28 c07-29 z7-2 z7-6 z7-8 z7-9 z7-16 s7-1 s7-2 s7-3','Supplier · Product · Purchase Order')
attach('ch07a',44,'c07-10 c07-11 c07-12 z7-4 z7-5','SUPPLIES · 产品 0178')
attach('ch07a',56,'c07-15 z7-7','Q24 · ORDER BY')
attach('ch07a',68,'c07-17 z7-10','Q29 · SUPPLIER')
attach('ch07b',22,'c07-25 z7-13','Q45 · NOT EXISTS')
attach('ch17b',50,'c17-30 c17-31 z17-15','PRODUCT · SALES')
attach('ch17b',53,'c17-32','QUARTER · REGION · SALES')

const inputs:Record<string,string[][]>={}
function table(ids:string, rows:string[][]){
  for(const id of ids.split(' '))inputs[id]=rows
}
// The practice data includes all eight combinations. Slide 29 omits Q3 / Europe.
table('c17-26 c17-27 c17-28 c17-29 z17-13 z17-14',[
  ['SALESTABLE','Q1','Q2','Q3','Q4'],['Europe','●','●','●','●'],['America','●','●','●','●']
])
table('c06-10 c06-12 c06-13 z6-4',[['R1','SSN','PNUMBER','PNAME','HOURS'],['Key','✓','✓','','']])
table('c06-14',[['R1','SSN','ENAME','DNUMBER','DNAME','DMGRSSN'],['Key','✓','','','','']])
table('z6-5',[['R1','SSN','ENAME','DNUMBER','DNAME'],['Key','✓','','','']])
table('c06-16',[['R1','SUPNR','SUPNAME','PRODNR','QUANTITY'],['Key','✓','','✓','']])
table('t14-7',[['','T1','T2'],['1','','x = 100 → 220'],['2','read(x) = 220',''],['3','220 − 50',''],['4','','ROLLBACK']])
table('t14-8',[['','T1','T2'],['1','','read(x)'],['2','x = x − 50',''],['3','z = z + 50',''],['4','','read(z)']])
table('t14-9',[['','T1','T2'],['1','SELECT → n',''],['2','','INSERT'],['3','SELECT → n + 1','']])

export function QuestionMedia({id}:{id:string}){
  const [big,zoom]=useState(false)
  const [failed,fail]=useState(false)
  const rows=inputs[id],ref=pages[id]
  if(rows)return <div className="questionMedia" style={{overflowX:'auto',maxWidth:'100%',marginBottom:14}}>
    <table style={{borderCollapse:'collapse',width:'100%',fontSize:13,textAlign:'center',whiteSpace:'nowrap'}}>
      <caption style={{textAlign:'left',color:'var(--muted)',paddingBottom:5}}>题设整理{rows[0][0]==='SALESTABLE'?' · ● 表示该组合有数据':''}</caption>
      <tbody>{rows.map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j} style={{padding:'5px 8px',border:'1px solid #8886',fontWeight:i&&j?400:700,background:i&&j?'transparent':'#8881'}}>{v}</td>)}</tr>)}</tbody>
    </table></div>
  if(!ref)return null
  const {lesson,page,title}=ref
  const src=import.meta.env.BASE_URL+'assets/quiz/'+lesson+'-'+page+'.webp'
  return <figure className="questionMedia" style={{margin:'0 0 14px',minWidth:0}}>
    <figcaption style={{fontSize:13,color:'var(--muted)',marginBottom:5}}>{title} · {lesson} p.{page}
      {!failed&&<button type="button" className="btn sm" style={{marginLeft:8}} aria-expanded={big} onClick={()=>zoom(!big)}>{big?'缩小':'放大'}</button>}</figcaption>
    {failed?<a href={STUDY_SITE+'#learn-'+lesson+'-'+page} target="pdbm-course-review">图片未能加载，打开课件原页 ↗</a>:
      <div style={{overflowX:'auto',background:'#fff',borderRadius:8}}>
        <img alt={title+' 课件原图'} src={src} width={867} height={600} loading="lazy" decoding="async" onError={()=>fail(true)} onClick={()=>zoom(!big)}
          style={{display:'block',margin:'auto',cursor:big?'zoom-out':'zoom-in',width:big?'max(100%,867px)':'min(100%,490px)',maxWidth:'none',height:'auto'}}/>
      </div>}
  </figure>
}
