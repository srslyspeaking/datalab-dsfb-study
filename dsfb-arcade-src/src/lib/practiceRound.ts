import type { Question, Save } from './types'

// Keep distinct charts / exercises even if the opening sentence is the same.
// A reordered copy of the same multiple-choice item counts only once.
const keys = new WeakMap<Question,string>()
function identity(q:Question) {
  let key=keys.get(q)
  if(!key) {
    const trim=(s:string)=>s.trim().replace(/\s+/g,' ')
    key=JSON.stringify([trim(q.q),q.img,q.slide,q.options.map(x=>trim(x.text)).sort(),q.options[q.answer]?.text])
    keys.set(q,key)
  }
  return key
}

export function practiceRound(pool:Question[],save:Pick<Save,'stats'|'practiceRounds'>,filter:{
  stage:string;kind:string;diff:string;origin:string;scope:string
}){
  // Batch size and order never affect the round. The existing per-question
  // timestamps migrate old saves and also count a submitted last card before Next.
  const key=JSON.stringify([filter.stage,filter.kind,filter.diff,filter.origin,filter.scope])
  const boundary=save.practiceRounds?.[key]??0
  const byKey=new Map<string,Question>(),done=new Set<string>()
  for(const q of pool){
    const id=identity(q)
    if(!byKey.has(id))byKey.set(id,q)
    const stat=save.stats[q.id]
    if(stat && (!boundary || stat.at>boundary))done.add(id)
  }
  const restart=byKey.size>0 && done.size===byKey.size
  const available:Question[]=[]
  for(const [id,q] of byKey)if(restart||!done.has(id))available.push(q)
  return {key,available,restart,total:byKey.size}
}
