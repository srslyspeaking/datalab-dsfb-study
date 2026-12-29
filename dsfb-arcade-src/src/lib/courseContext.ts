import type { Question } from './types'

// Recovered from the story fields of the site's practice-data.js. These are
// practice scenarios, so related theory pages are identified as references.
export const stories:Record<string,string>={
  "scenario-01": "一家网店发现 98% 的订单正常、2% 是欺诈。模型把所有订单都判为正常，准确率达到 98%。",
  "scenario-02": "银行申请表中的“收入”有些为空。调查发现，高收入客户更常拒绝填写收入。",
  "scenario-03": "保险公司训练了一棵很深的理赔欺诈树：训练集几乎全对，但新月份数据表现明显下降。",
  "scenario-04": "电信公司有两个流失模型。模型 A 的 AUC 更高，但公司只能联系 5% 的客户，而且挽留成本很高。",
  "scenario-05": "海关用多棵树检查包裹。每棵树在不同自助样本上独立训练，最后多数投票。",
  "scenario-06": "银行要预测客户下月是否违约，输出必须是 0 到 1 的概率，并希望系数可解释。",
  "scenario-07": "连锁超市要预测 800 家门店、数千种商品的每周销量，还有促销、节假日和天气变量。",
  "scenario-08": "视频平台按观看时长、题材偏好和使用频率给用户分群，但“观看时长”的数值尺度远大于其他变量。",
  "scenario-09": "电信公司把优惠券只发给最可能流失的客户，但其中有人即使不发券也会留下，还有人无论如何都会离开。",
  "scenario-10": "欺诈团队每天只能调查 100 笔交易。漏掉一笔大额欺诈的损失远高于调查正常交易的人工成本。"
}
const related:[number,number,string][]=[
  [4,27,'类别不平衡与 F1'],[2,36,'缺失指示变量'],[3,27,'过拟合与泛化'],[4,37,'提升曲线与目标名单'],
  [5,33,'自助采样与集成'],[6,12,'逻辑回归'],[7,51,'全局预测模型'],[8,11,'变量尺度与距离'],
  [9,29,'处理与潜在结果'],[10,40,'交易风险与决策成本']
]
const standalone:Record<string,[string,string]>={
  's5-q124':['With Bad as the positive class and a cut-off of 0.50, what are the accuracy and error rate for these five customers?', '以坏客户为正类，阈值为 0.50。表中五位客户的准确率和错误率是多少？'],
  's5-q125':['Using Bad as the positive class, lower the cut-off from 0.50 to 0.40. How do sensitivity and specificity change?', '以坏客户为正类，把阈值从 0.50 降至 0.40，敏感度与特异度如何变化？'],
  's5-q330':['Which statement about the airport causal graph is FALSE?', '关于图中的机场因果关系，哪项说法错误？'],
  's5-q395':['A test set has 800 observations and total profit −300. What is the average profit?', '测试集有 800 条记录，总利润为 −300。平均利润是多少？'],
  's5-q399':['Reject applicants with a predicted default probability above 0.167. What is the total profit for the four applicants?', '拒绝预估违约概率高于 0.167 的申请人。这四笔申请的总利润是多少？'],
  's5-q421':['Investigating a transaction costs €50 and prevents any fraud loss. Which transaction should be blocked?', '每笔调查成本为 50 欧元，拦截后可避免欺诈损失。应拦截哪笔交易？'],
  'mk-q03':['A bank uses the observed default rate for each employer as its target encoding. Some employers have only two borrowers. Which adjustment stabilizes those estimates?', '银行用每个雇主名下借款人的实际违约率做目标编码。有些雇主只有两位借款人，如何让估计更稳定？']
}
export function supplyContext(q:Question):Question{
  const copy=standalone[q.id]
  if(copy)q={...q,q:copy[0],zh:copy[1]}
  if(stories[q.id]||q.id==='mk-q03'){
    const [ch,page,title]=q.id==='mk-q03'?[2,73,'平滑估计'] as const:related[Number(q.id.slice(-2))-1]
    const lesson='dsfb-'+String(ch).padStart(2,'0')
    q={...q,source_file:lesson,source_page:page,slide:'slide-pages/'+lesson+'/page-'+String(page).padStart(3,'0')+'.webp',
       refs:[{lesson,page,file:lesson,title:'相关知识 · '+title}]}
  }
  if(q.id==='s5-q345'){
    const ref=q.refs[0]
    return {...q,oneLine:'D 正确。朴素估计比较两组的样本响应率，差值为 58 个百分点。',
      steps:[
        {label:'样本响应率',text:'\\(\\hat p_T=\\frac{340}{500}=68\\%,\\qquad \\hat p_C=\\frac{50}{500}=10\\%\\)'},
        {label:'均值之差',text:'\\[\\widehat{\\mathrm{ATE}}_{\\mathrm{naive}}=\\frac{1}{n_T}\\sum_{i\\in T}y_i-\\frac{1}{n_C}\\sum_{i\\in C}y_i\\]\\[=\\frac{340}{500}-\\frac{50}{500}=0.58\\]'},
        {label:'为什么偏高',text:'活动 2 是观察数据。处理组有 400 名男性，对照组只有 100 名。两组构成不同，若按男女各半加权，总体平均处理效应为 40 个百分点。'}],
      traps:['68% 只是处理组的响应率。题目问的是两组响应率之差。'],
      refs:[{...ref,title:'Campaign 2 · 原表（页脚 42）'},{...ref,page:42,title:'性别分组与混杂偏差（页脚 43）'},{...ref,page:43,title:'按总体构成加权（页脚 44）'}]}
  }
  return q
}
