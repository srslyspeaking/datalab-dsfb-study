// The imported bank mixes Unicode symbols, ASCII arithmetic and TeX. Keep
// the searchable source intact. Explicit TeX delimited runs take precedence.
export type Fragment={raw:string;tex?:string;block?:boolean}
const symbols:Record<string,string>={
  '×':'\\times','·':'\\cdot','÷':'\\div','−':'-','±':'\\pm','∂':'\\partial','∫':'\\int','∑':'\\sum','Σ':'\\sum',
  '∞':'\\infty','≤':'\\le','≥':'\\ge','≠':'\\ne','≈':'\\approx','∈':'\\in','⊂':'\\subset','⊆':'\\subseteq',
  '⊥':'\\perp','∪':'\\cup','∩':'\\cap','∧':'\\land','…':'\\ldots','→':'\\to','⇒':'\\Rightarrow','|':'\\mid',
  'α':'\\alpha','β':'\\beta','γ':'\\gamma','δ':'\\delta','ε':'\\varepsilon','σ':'\\sigma','μ':'\\mu','θ':'\\theta',
  'ρ':'\\rho','τ':'\\tau','λ':'\\lambda','χ':'\\chi','η':'\\eta','π':'\\pi','Δ':'\\Delta','ℓ':'\\ell',
  'ŷ':'\\hat{y}','ȳ':'\\bar{y}','p̂':'\\hat{p}','½':'\\frac{1}{2}','Ca':'C_{a}','A-EP':'\\mathrm{A\\text{-}EP}',
  'log':'\\log','ln':'\\ln','max':'\\max','min':'\\min','tanh':'\\tanh','exp':'\\exp',
}
const terms='总效应 直接效应 所有有向间接路径效应 期望频数 特异度 敏感度 错误率 精确率 信息增益 熵 标准差 均值 该段中正类比例 总体正类比例 处理组响应率 对照组响应率 贷款 抵押品价值 同时包含三者的交易 总交易 包含前件的交易 同时出现次数 前件出现次数 分裂前标准差 分裂后加权标准差 监管资本 资本 差值 新预测 方差 基础流失率'.split(' ')
const special:Record<string,string>={
  ...Object.fromEntries(terms.map(s=>[s,'\\text{'+s+'}'])),
  'Tcs':'T_{\\mathrm{cs}}','-2logL':'-2\\log L','−2logL':'-2\\log L',
  'age × income':'\\mathrm{age}\\times\\mathrm{income}',
  'SDR=父节点 SD−加权子节点 SD':'\\mathrm{SDR}=\\mathrm{SD}_{\\text{父节点}}-\\sum_j\\frac{n_j}{n}\\mathrm{SD}_j',
  '1/(1 + e^−(β0 + β1X1 + … + βnXn))':'\\frac{1}{1+\\exp\\left[-(\\beta_0+\\beta_1 X_1+\\cdots+\\beta_n X_n)\\right]}',
  'Distr. Good':'\\mathrm{Distr.\\,Good}','Distr. Bad':'\\mathrm{Distr.\\,Bad}',
  'Distr.Good':'\\mathrm{Distr.\\,Good}','Distr.Bad':'\\mathrm{Distr.\\,Bad}',
  '好客户分布占比':'\\text{好客户分布占比}','坏客户分布占比':'\\text{坏客户分布占比}',
  '好客户分布':'\\text{好客户分布}','坏客户分布':'\\text{坏客户分布}',
  '好客户占比':'\\text{好客户占比}','坏客户占比':'\\text{坏客户占比}',
  'p_好':'p_{\\text{好}}','p_坏':'p_{\\text{坏}}','参数个数':'\\text{参数个数}',
  'log-odds':'\\operatorname{log\\,odds}','log2':'\\log_2',
  'weight ← weight − learning rate × gradient':'w_{t+1}\\leftarrow w_t-\\eta\\nabla L(w_t)',
  '[[0, −A], [−Ca, −Ca]]':'\\begin{bmatrix}0&-A\\\\-C_a&-C_a\\end{bmatrix}',
  'RWA':'\\mathrm{RWA}','已用':'\\text{已用}','额度':'\\text{额度}','未用':'\\text{未用}',
  '欺诈概率':'\\text{欺诈概率}','避免损失':'\\text{避免损失}','成本':'\\text{成本}',
  '回收率':'\\text{回收率}','recovery rate':'\\text{recovery rate}',
  '支持度':'\\text{支持度}','置信度':'\\text{置信度}','提升度':'\\text{提升度}',
  '观测':'\\text{观测}','旧预测':'\\text{旧预测}', '挽回率':'\\text{挽回率}',
  'Σ(y_t − ȳ)(y_(t−k) − ȳ) / Σ(y_t − ȳ)²':'\\frac{\\sum_{t=k+1}^{n}(y_t-\\bar y)(y_{t-k}-\\bar y)}{\\sum_{t=1}^{n}(y_t-\\bar y)^2}',
  'Σ wᵢIᵢ':'\\sum_i w_i I_i','Σwx+b':'\\sum_i w_i x_i+b',
  'Σ(y−ŷ)²':'\\sum_{i=1}^{n}(y_i-\\hat y_i)^2','Σpₖ²':'\\sum_k p_k^2','Σp²':'\\sum_k p_k^2',
  '∂E/∂w':'\\frac{\\partial E}{\\partial w}','∂E/∂W':'\\frac{\\partial E}{\\partial W}',
  'Σ_i':'\\sum_i','λΣw²':'\\lambda\\sum_i w_i^2','Σ y_i A_i':'\\sum_i y_i A_i',
  '(1+β²)·P·R / (β²·P + R)':'\\frac{(1+\\beta^2)PR}{\\beta^2P+R}',
  'Σ P(c)·S(c)':'\\sum_c P(c)\\, S(c)','Σ(DG − DB)·ln(DG/DB)':'\\sum_i(\\mathrm{DG}_i-\\mathrm{DB}_i)\\ln\\left(\\frac{\\mathrm{DG}_i}{\\mathrm{DB}_i}\\right)',
  'Σ[y·ln p + (1−y)·ln(1−p)]':'\\sum_i[y_i\\ln p_i+(1-y_i)\\ln(1-p_i)]',
  '½ Σ (y(xᵢ; w) − tᵢ)²':'\\frac{1}{2}\\sum_i(y(x_i;w)-t_i)^2',
  '∫ AP(T*; CF, CB) · h(γ) dγ':'\\int \\mathrm{AP}(T^*;\\mathrm{CF},\\mathrm{CB})\\,h(\\gamma)\\,\\mathrm{d}\\gamma',
}
const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const token=new RegExp(Object.keys(special).sort((a,b)=>b.length-a.length).map(escape).join('|')+'|'+
  /p̂|A-EP|\d{1,3}(?:,\d{3})+(?:\.\d+)?%?|(?:\d*\.\d+|\d+)%?|[a-zA-Z]+|[₀-₉ₘₙₜᵢₖₕ₊₋]+|[⁺⁻⁰¹²³⁴⁵⁶⁷⁸⁹ⁿᵀ]+|:=|>=|<=|!=|[^\s]/.source,'gu')
const names=/^(?:gain|LTV|MC|Savings|AEC|AEP|SDR|Coffee|butter|Orders|Fee|Ca|RWA|CLV|floor|[a-zA-Z]|ACC|ERR|FPR|TPR|TP|FP|TN|FN|SENS|SPEC|AUC|AR|AP|AC|PPV|NPV|RSE|MAE|MSE|RMSE|MAD|MAPE|SSE|SST|AIC|BIC|PD|LGD|EAD|CCF|EL|DR|GDP|TTC|PIT|DG|DB|CB|CF|cb|EP|PEP|EMP|ATE|ITE|CATE|IV|WOE|SS|CS|QK|Gini|Entropy|Error|Profit|Sensitivity|Specificity|Precision|Recall|Good|Bad|bad|good|churn|odds|logit|logistic|sigmoid|softmax|loss|support|confidence|lift|uplift|sum|Price|Distance|Flights|Age|yes|no|wx|house|housing|log|ln|max|min|exp|tanh)$/i
const scriptChars='₀₁₂₃₄₅₆₇₈₉ₘₙₜᵢₖₕ₊₋⁺⁻⁰¹²³⁴⁵⁶⁷⁸⁹ⁿᵀ'
const op=/^(?:[+\-−=×·*÷/≠≈≤≥<>∈⊥∧∩∪⊆⊂±→⇒|]|:=|>=|<=|!=)$/
const operator=(t:string)=>symbols[t]||({'>=':'\\ge','<=':'\\le','!=':'\\ne','*':'\\cdot'} as Record<string,string>)[t]||t
const plain=(t:string)=>{
  if(Object.prototype.hasOwnProperty.call(special,t))return special[t]
  if(Object.prototype.hasOwnProperty.call(symbols,t))return symbols[t]
  if(/^\d|^\./.test(t))return t.replace(/,/g,'{,}').replace('%','\\%')
  if(t==='QK'||t==='wx'||t.length===1)return t
  return '\\mathrm{'+t+'}'
}
type Atom={tex:string;end:number;inside?:string}
function automatic(src:string):Fragment[]{
  const matches=Array.from(src.matchAll(token))
  const at=(i:number)=>matches[i]?.[0]??''
  const pos=(i:number)=>matches[i]?.index??src.length
  const stop=(i:number)=>pos(i)+at(i).length
  function atom(i:number,depth:number):Atom|undefined {
    if(depth>14)return
    const a=at(i)
    if(!a)return
    let j=i+1,part='',inside:string|undefined
    if(a==='('||a==='['||a==='{'){
      const inner=expr(j,depth+1)
      if(!inner||at(inner.end)!==({'(':')','[':']','{':'}'} as Record<string,string>)[a])return
      inside=inner.tex
      part=a==='{'?'\\{'+inside+'\\}':'\\left'+a+inside+'\\right'+at(inner.end)
      j=inner.end+1
    }else if(a==='√'||a==='€'||a==='≥'||a==='≤'||a==='×'||a==='$'||a==='−'||a==='-'||a==='∂'||a==='±'||a==='+'||a==='|'){
      const sub=atom(j,depth+1)
      if(!sub)return
      j=sub.end
      if(a==='|'){if(at(j)!=='|')return;j++;part='\\lvert '+sub.tex+'\\rvert'}
      else part=a==='√'?'\\sqrt{'+(sub.inside??sub.tex)+'}':(a==='€'?'\\mathrm{EUR}\\,':a==='$'?'\\$':operator(a))+' '+sub.tex
    }else if(Object.prototype.hasOwnProperty.call(special,a)||names.test(a)||/^[\d.]?\d/.test(a)||/^[αβγδεσημθρτλχπΔℓŷȳΣ∑∞½…∫]$/.test(a)||a==='p̂'){
      part=plain(a)
    }else return
    while(j<matches.length){
      const t=at(j)
      if(t==='^'||t==='_'){
        const b=at(j+1)
        if(!b)break
        let v
        if(b==='('||b==='{'){
          const sub=atom(j+1,depth+1)
          if(!sub)break
          v=sub.inside;j=sub.end
        }else{
          const sign=/^[−\-±]$/.test(b)?operator(b):''
          const k=at(j+(sign?2:1))
          if(k==='('){
            const sub=atom(j+(sign?2:1),depth+1)
            if(!sub)break
            v=sign+sub.tex;j=sub.end
          }else{
            if(!/^(?:[a-zA-Zα-ω]+|\d[\d,.]*)$/.test(k))break
            v=sign+plain(k);j+=sign?3:2
          }
          if(at(j)===','&&at(j+1)==='i'&&stop(j)===pos(j+1)){v+=',i';j+=2}
        }
        part+=t+'{'+v+'}';inside=undefined
      }else if(scriptChars.includes(t[0])){
        const mark=scriptChars.indexOf(t[0])<18?'_':'^'
        part+=mark+'{'+[...t].map(c=>'0123456789mntikh+-+-0123456789nT'[scriptChars.indexOf(c)]).join('')+'}'
        inside=undefined;j++
      }else if(t==='′'||t==="'"){part+="^{\\prime}";j++}
      else if((a==='cb'||a==='CB')&&/^[01]{2}$/.test(t)&&pos(j)===stop(j-1)){part+='_{'+t+'}';j++}
      else if(j===i+1&&stop(i)===pos(j)&&/^[βXxYyFCTf]$/.test(a)&&/^\d+$/.test(t)){part+='_{'+t+'}';j++}
      else if(t==='('&&/^[a-zA-Zα-ω]+$/.test(a)&&pos(j)===stop(j-1)){
        const sub=atom(j,depth+1)
        if(!sub)break
        part=a==='floor'?'\\left\\lfloor '+sub.inside+'\\right\\rfloor':part+sub.tex;j=sub.end;inside=undefined
      }else break
    }
    return {tex:part,end:j,inside}
  }
  function expr(i:number,depth:number):Atom|undefined{
    let first=atom(i,depth)
    if(!first)return
    let run='',j=first.end
    while(j<matches.length){
      const t=at(j),slash=t==='/'||t==='÷'
      const explicit=op.test(t)||(depth>0&&(t===','||t===';'))
      const adjacent=(/^(log|ln|log2|log₂)$/.test(at(j-1))&&/^(?:\d|[A-Za-z]$)/.test(t))||stop(j-1)===pos(j)&&/^(?:\d|[α-ω]|Σ|∑|\(|[a-zA-Z]$)/.test(t)&&!(/^[\d.]+$/.test(at(j-1))&&/^[\d.]+$/.test(t))
      if(!explicit&&!adjacent)break
      if(slash&&/^(A|B|C|D|ROC|AUC|AP|LGD|PD|CCF|EAD|AIC|PIT|TTC|ITE)$/.test(at(j-1))&&/^(A|B|C|D|AC|CATE|EAD|LGD|CCF|BIC|PIT|TTC|AUC)$/.test(at(j+1)))break
      const next=atom(j+(explicit?1:0),depth)
      if(!next)break
      if(slash){
        first={tex:'\\frac{'+(first.inside??first.tex)+'}{'+(next.inside??next.tex)+'}',end:next.end}
      }else{
        run+=first.tex+' '+(explicit?operator(t)+' ':'')
        first=next
      }
      j=next.end
    }
    return {tex:run+first.tex,end:j}
  }
  const out:Fragment[]=[]
  let cursor=0
  for(let i=0;i<matches.length;i++){
    const a=expr(i,0)
    if(!a)continue
    const end=stop(a.end-1),raw=src.slice(pos(i),end)
    // I/O and Y/N are abbreviations. Page references are prose.
    if(/^(I\/O|Y\/N)$/.test(raw) || (at(i-1)==='p' && raw.startsWith('.') && stop(i-1)===pos(i))) continue
    if(!raw.startsWith('[[')&&!/[α-ωΣΔ∑ℓŷȳ√½²³⁰⁻₀-₉ₜₖₘᵢ_^×÷≈=∂≤≥≠±∞⊥∫]/.test(raw)
       &&!/\b(?:cb|CB)[′']?[01]{2}|\d[\d.,]*%|\d\s*[·+\-/−<>]|[A-Za-z)]\s*[+·/<>−]\s*[\dA-Za-z(]|[−±]\d|\b(?:[pP]|log|ln|tanh|softmax|logistic|sigmoid)\(|^[CFXY]\d$/.test(raw))continue
    if(pos(i)>cursor)out.push({raw:src.slice(cursor,pos(i))})
    out.push({raw,tex:a.tex});cursor=end;i=a.end-1
  }
  if(cursor<src.length)out.push({raw:src.slice(cursor)})
  return out
}
export function fragments(s:string):Fragment[]{
  return s.split(/(\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$\$[\s\S]*?\$\$|\$[^$\n]+\$(?!\d))/g).flatMap((raw,i)=>{
    if(i%2===0)return automatic(raw)
    const block=raw.startsWith('\\[')||raw.startsWith('$$')
    const n=block||raw.startsWith('\\')?2:1
    return [{raw,tex:raw.slice(n,-n),block}]
  })
}