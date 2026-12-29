declare const __QUESTION_INDEX__: [string,string,string][]
export const QUESTIONS = __QUESTION_INDEX__.map(([id,stage,chapter])=>({id,stage,chapter}))
const groups = new Map<string,typeof QUESTIONS>()
for (const q of QUESTIONS) {
  if(!groups.has(q.stage))groups.set(q.stage,[])
  groups.get(q.stage)!.push(q)
}
export const byStage = (stage:string)=>groups.get(stage)??[]
export const today = () => new Date().toISOString().slice(0,10)
export const QMAP = Object.fromEntries(QUESTIONS.map(q=>[q.id,q]))
