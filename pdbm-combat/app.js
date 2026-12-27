(function(){
'use strict';
var P=window.PDBM, $=function(s,r){return (r||document).querySelector(s)}, $$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
var KEY='pdbm-dblab-v2', S;
function load(){var d=null;try{d=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}d=d||{};d.read=d.read||{};d.ans=d.ans||{};d.wrong=d.wrong||{};d.cp=d.cp||{};d.mock=d.mock||[];d.pref=d.pref||{};return d}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
S=load();
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function md(s){return esc(s).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>')}
function toast(t){var d=document.createElement('div');d.className='toast';d.textContent=t;document.body.appendChild(d);setTimeout(function(){d.remove()},1800)}
var L={};P.lessons.forEach(function(l){L[l.id]=l});
var Q={};P.qs.forEach(function(q){Q[q.id]=q});
P.lessons.forEach(function(l){P.qs.forEach(function(q){if(q.src!=='课件练习'||q.l!==l.id)return;l.cps.forEach(function(c){if(q.p>=c.from&&q.p<=c.to&&c.quiz.indexOf(q.id)<0)c.quiz.push(q.id)})})});
var CH=[];P.lessons.forEach(function(l){if(CH.indexOf(l.ch)<0)CH.push(l.ch)});
var TOTAL=P.lessons.reduce(function(a,l){return a+l.pages},0);
function lname(l){return '第 '+l.ch+' 章'+(l.part?' · '+l.part:'')}
function img(lid,p){return IMG[lid]?IMG[lid][p-1]:''}
function readCount(lid){var r=S.read[lid];return r?Object.keys(r).length:0}
function totalRead(){return P.lessons.reduce(function(a,l){return a+readCount(l.id)},0)}
function seeded(id){var h=0;for(var i=0;i<id.length;i++)h=(h*31+id.charCodeAt(i))|0;return function(){h=(h*1103515245+12345)|0;return ((h>>>8)&0xffff)/65536}}
var OC={};function order(q){if(OC[q.id])return OC[q.id];var fixed=[],mov=[];q.o.forEach(function(o,i){(/^(Both|Neither|None of|All of)/.test(o)?fixed:mov).push(i)});var r=seeded(q.id+'#'),idx=mov.slice();for(var i=idx.length-1;i>0;i--){var j=Math.floor(r()*(i+1));var t=idx[i];idx[i]=idx[j];idx[j]=t}return OC[q.id]=idx.concat(fixed)}
var LRE=/(^|[^A-Za-z0-9._\-])([ABCD])(?![A-Za-z0-9._\-])/g;
function exText(q){var ord=order(q);if(q.src==='中文概念速测')return q.ex;return q.ex.replace(LRE,function(m,pre,c){var k=ord.indexOf('ABCD'.indexOf(c));return pre+(k<0?c:'ABCD'[k])})}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t}return a}
function record(q,correct){var a=S.ans[q.id]||{n:0,c:0};a.n++;if(correct)a.c++;a.last=correct?1:0;a.t=Date.now();S.ans[q.id]=a;if(!correct)S.wrong[q.id]=1;save()}

/* ---------- top bar ---------- */
function top(active){var w=Object.keys(S.wrong).length;
 return '<header class="top"><div class="top-in"><a class="brand" href="#home">DB<span>+</span>Lab<small>PDBM 数据库管理复习站</small></a><nav class="tabs">'+
 [['home','#home','首页'],['learn','#learn','① 小白课'],['practice','#practice','✦ 刷题'],['wrong','#wrong','错题集<b>'+(w||'')+'</b>'],['mock','#mock','模拟考'],['ex','#exercises','大题'],['gl','#glossary','词汇卡']].map(function(t){return '<a href="'+t[1]+'" class="'+(active===t[0]?'on':'')+'">'+t[2]+'</a>'}).join('')+'</nav></div></header>'}

/* ---------- question card ---------- */
var ZH=false;function zhOf(q){return P.zh&&P.zh[q.id]}
function zhBtn(zh){return zh?'<button class="zhbtn" data-zh>'+(ZH?'收起中文 ▲':'中文翻译 ▼')+'</button>'+(ZH?'<p class="qzh">'+md(zh.q)+'</p>':''):''}
function zhOpt(zh,oi){return ZH&&zh&&zh.o&&zh.o[oi]?'<small class="ozh">'+md(zh.o[oi])+'</small>':''}
function zhBind(el,redraw){var b=el.querySelector('[data-zh]');if(b)b.onclick=function(e){e.stopPropagation();ZH=!ZH;redraw()}}
function qCard(el,q,opt){var zh=zhOf(q);opt=opt||{};var ord=order(q),L4='ABCD',sel=null,first=true;if('pre' in opt){sel=opt.pre==null?'skip':opt.pre;first=false}
 function draw(){var h='<div class="q"><div class="src"><span>'+esc(q.src)+'</span><span>'+esc(lname(L[q.l]))+(q.p?' · p.'+q.p:'')+'</span>'+(S.ans[q.id]?'<span>做过 '+S.ans[q.id].n+' 次</span>':'')+'</div><p class="qt">'+md(q.q)+'</p>'+zhBtn(zh);
  ord.forEach(function(oi,k){var c='';if(sel!==null&&sel!=='skip'){if(oi===q.a)c=' ok';else if(oi===sel)c=' bad'}h+='<button class="opt'+c+'" data-o="'+oi+'"><span class="l">'+L4[k]+'</span><span>'+md(q.o[oi])+zhOpt(zh,oi)+'</span></button>'});
  if(opt.combat)h+='<div class="cb-anchor"></div>';
  if(opt.skip&&sel===null)h+='<div class="qrow"><button class="skip" data-skip>🤷 考场先跳过（记 0 分）</button></div>';
  if(sel!==null){var ok=sel===q.a,cls=sel==='skip'?'skip':ok?'ok':'bad',ci=ord.indexOf(q.a);
   h+='<div class="exp '+cls+'"><b class="v">'+(sel==='skip'?'跳过：0 分。正确答案是 '+L4[ci]:ok?'答对了 +1':'答错了 −⅓，正确答案是 '+L4[ci])+'</b><span class="one">一句话：</span>'+md(exText(q))+'</div>'+optNotes(q,ord,sel)+acad(q)}
  el.innerHTML=h+'</div>';
  if(opt.combat&&window.PDBM_COMBAT)PDBM_COMBAT.place($('.cb-anchor',el),q);
  $$('.opt',el).forEach(function(b){b.onclick=function(){var v=+b.dataset.o;sel=v;if(first){record(q,v===q.a);first=false;opt.onAnswer&&opt.onAnswer(v===q.a?1:-1);draw();if(opt.combat&&window.PDBM_COMBAT)PDBM_COMBAT.answer(q,v);return}draw()}});
  zhBind(el,draw);var sk=$('[data-skip]',el);if(sk)sk.onclick=function(){sel='skip';first=false;opt.onAnswer&&opt.onAnswer(0);draw();if(opt.combat&&window.PDBM_COMBAT)PDBM_COMBAT.answer(q,null)}}
 draw()}

function optNotes(q,ord,sel){var on=P.on&&P.on[q.id];if(!on)return '';var L4='ABCD';
 return '<div class="onotes"><div class="t">🔍 逐项拆解</div>'+ord.map(function(oi,k){var n=on[oi]||'',ok=oi===q.a;n=n.replace(/^[✓✗]\s*/,'');
  return '<div class="on '+(ok?'ok':'bad')+(oi===sel?' me':'')+'"><span class="k">'+L4[k]+(ok?' ✓':' ✗')+'</span><span class="x">'+md(n)+(oi===sel&&!ok?' <em>← 你选的</em>':'')+'</span></div>'}).join('')+'</div>'}
function acad(q){var an=P.an&&P.an[q.id];if(!an)return q.p?'<div class="refs"><a class="ref" href="#learn-'+q.l+'-'+q.p+'">📖 '+esc(lname(L[q.l]))+' · p.'+q.p+'</a></div>':'';
 var seen={},refs=[];(q.p?[[q.l,q.p]]:[]).concat(an.r||[]).forEach(function(r){var k=r[0]+'-'+r[1];if(!seen[k]&&L[r[0]]){seen[k]=1;refs.push(r)}});
 var T=P.titles||{};
 return '<div class="acad"><div class="t">📚 学术解析</div>'+an.t.split('\n').map(function(x){return '<p>'+md(x)+'</p>'}).join('')+'</div>'+
  (refs.length?'<div class="refs"><div class="t">🔗 回到关联课件（点击跳到原页）</div>'+refs.map(function(r,i){var tt=T[r[0]]&&T[r[0]][r[1]];return '<a class="ref'+(i===0&&q.p?' main':'')+'" href="#learn-'+r[0]+'-'+r[1]+'"><b>'+esc(lname(L[r[0]]))+' · p.'+r[1]+'</b>'+(tt?'<small>'+esc(tt)+'</small>':'')+'</a>'}).join('')+'</div>':'')}
/* ---------- home ---------- */
function home(m){var tr=totalRead(),done=Object.keys(S.ans).length,cor=0,att=0;for(var k in S.ans){att+=S.ans[k].n;cor+=S.ans[k].c}
 var last=S.last&&L[S.last.l]?S.last:{l:'ch01',p:1};
 var h=top('home')+'<div class="wrap"><section class="hero"><h1>Principles of Database Management<br><em>逐页课件 · 中文白话 · 边学边考</em></h1><p>D0I62A · Prof. Dimitri Van Landuyt。'+TOTAL+' 页课件全部按“小节场景导学 + 每页四段式短卡片 + 每关真题关卡”重新拆好；题库 '+P.qs.length+' 题，考试倒扣分规则 +1 / −⅓ / 0 全程模拟。</p><div class="row"><a class="btn pri" href="#learn-'+last.l+'-'+last.p+'">▶ 继续学习：'+esc(lname(L[last.l]))+' p.'+last.p+'</a><a class="btn ghost" href="#practice">✦ 刷题</a><a class="btn ghost" href="#mock">⏱ 20 题模拟考</a></div></section>'+
 '<div class="stats"><div class="stat"><b>'+tr+' / '+TOTAL+'</b><span>已看课件页</span></div><div class="stat"><b>'+done+' / '+P.qs.length+'</b><span>做过的题</span></div><div class="stat"><b>'+(att?Math.round(cor/att*100)+'%':'—')+'</b><span>总正确率</span></div><div class="stat"><b>'+Object.keys(S.wrong).length+'</b><span>错题集</span></div></div>'+
 '<h2 class="sec">按章节学习</h2><div class="grid">';
 P.lessons.forEach(function(l){var r=readCount(l.id),qs=P.qs.filter(function(q){return q.l===l.id}).length,cps=l.cps.filter(function(c){return S.cp[l.id+'_'+c.id]}).length;
  h+='<a class="ccard" href="#learn-'+l.id+'-'+((S.read[l.id]&&S.read[l.id]._last)||1)+'"><div class="k"><span>'+esc(lname(l))+'</span><span>'+l.pages+' 页 · '+l.cps.length+' 关</span></div><h3>'+esc(l.zh)+'</h3><p>'+esc(l.title)+'</p><div class="bar"><i style="width:'+Math.round(r/l.pages*100)+'%"></i></div><p>已看 '+r+' 页 · 通关 '+cps+'/'+l.cps.length+' · 题库 '+qs+' 题</p></a>'});
 h+='</div><h2 class="sec">考试须知</h2><div class="pcard small"><b>全选择题 + guess correction</b>：答对 +1，答错扣分，留空 0 分，最后换算为 20 分制。课件没写具体扣多少，本站按常见的 −⅓ 计算。<br>所以每道题都给你一个“🤷 先跳过”的按钮：没把握时，留空也是一种策略。</div>'+
 '<h2 class="sec">本站怎么用</h2><div class="pcard small">① <b>小白课</b>：左边是关卡地图，每关 4–10 页；每关第一页有“场景导学卡”，每页有“一句话说人话 / 这页只记这几件事 / 考场坑 / 原文”。关卡最后一页会弹出随堂小测。<br>② <b>刷题</b>：按章节筛、随机或按顺序；做错自动进错题集，解析里有“📖 看课件第 X 页”直接跳回原页。<br>③ <b>模拟考</b>：随机 20 题，交卷后按 +1 / −⅓ / 0 算分。<br>④ 进度只存在<b>当前浏览器</b>里。</div></div>';
 m.innerHTML=h}

/* ---------- lesson ---------- */
var TXT={},IMG={};window.PDBM_PACK=function(k,im,tx){IMG[k]=im;TXT[k]=tx;var h=location.hash.slice(1).split('-');if(h[0]==='learn'&&h[1]===k){var y=scrollY;route();scrollTo(0,y)}};
function needPack(lid){if(IMG[lid]||document.getElementById('pk-'+lid))return;var s=document.createElement('script');s.id='pk-'+lid;s.src='../pdbm/packs/'+lid+'.js';s.onerror=function(){toast('课件图片加载失败，请刷新重试')};document.head.appendChild(s)}
function noteFor(l,p){for(var i=0;i<l.notes.length;i++){var n=l.notes[i];if(p>=n[0]&&p<=n[1])return n}return null}
function cpFor(l,p){for(var i=0;i<l.cps.length;i++){var c=l.cps[i];if(p>=c.from&&p<=c.to)return c}return null}
function secFor(l,p){for(var i=0;i<l.secs.length;i++){var s=l.secs[i];if(p>=s[1]&&p<=s[2])return s[0]}return ''}
var sceneOpen={};
function lesson(m,lid,p){var l=L[lid];if(!l){lid='ch01';l=L[lid]}p=Math.max(1,Math.min(l.pages,p||1));
 S.read[lid]=S.read[lid]||{};S.read[lid][p]=1;S.read[lid]._last=p;S.last={l:lid,p:p};save();
 var cp=cpFor(l,p),n=noteFor(l,p),idx=l.cps.indexOf(cp);
 var h=top('learn')+'<div class="lesson"><aside class="map" id="map"><select id="lsel">'+P.lessons.map(function(x){return '<option value="'+x.id+'"'+(x.id===lid?' selected':'')+'>'+esc(lname(x))+'：'+esc(x.zh)+'</option>'}).join('')+'</select>';
 h+='<h4>关卡地图（每关学完即练）</h4>'+l.cps.map(function(c){return '<button class="cp'+(c===cp?' on':'')+(S.cp[lid+'_'+c.id]?' done':'')+'" data-go="'+c.from+'"><span class="id">'+esc(c.id)+'</span>'+esc(c.title)+'<span class="pg">pp. '+c.from+'–'+c.to+' · '+(c.quiz.length)+' 题</span></button>'}).join('');
 h+='<h4>课件原目录</h4><div class="secs">'+l.secs.map(function(s){return '<a href="#learn-'+lid+'-'+s[1]+'"><span>'+esc(s[0])+'</span><span>'+s[1]+'–'+s[2]+'</span></a>'}).join('')+'</div></aside><section class="main">';
 var left=cp?cp.to-p:0;
 h+='<div class="lbar"><button class="tool maptoggle" id="mapt">☰ 关卡</button><span class="pos">'+esc(lname(l))+' · '+(cp?'关卡 <b>'+esc(cp.id)+'</b>（第 '+(p-cp.from+1)+' / '+(cp.to-cp.from+1)+' 页'+(left>0?'，还差 '+left+' 页做本关小测 🎯':'，本页末尾做小测 🎯')+'）':'')+'</span>'+
  '<button class="tool'+(S.pref.wide?' on':'')+'" id="t-wide">护眼宽行距</button><button class="tool'+(S.pref.spot?' on':'')+'" id="t-spot">聚光灯</button><button class="tool" id="t-tts">🔊 朗读</button></div>';
 if(cp){var sk=lid+cp.id+'@'+p,open=sk in sceneOpen?sceneOpen[sk]:p===cp.from;
  h+='<div class="scene"><div class="h"><b>🎬 关卡 '+esc(cp.id)+'：'+esc(cp.title)+'</b><button id="sc-t">'+(open?'收起':'展开场景卡')+'</button></div>'+(open?'<dl><dt>🎬 你的任务</dt><dd>'+md(cp.task)+'</dd><dt>❓ 本关只答</dt><dd>'+md(cp.q)+'</dd><dt>💡 生活类比</dt><dd>'+md(cp.ana)+'</dd></dl>':'<div class="small muted" style="margin-top:4px">❓ '+md(cp.q)+'</div>')+'</div>'}
 h+='<div class="slide">'+(IMG[lid]?'<img id="simg" src="'+img(lid,p)+'" alt="'+esc(l.title)+' 第 '+p+' 页">':'<div class="ph">课件图片加载中…（整章一次性加载，之后翻页不再等待）</div>')+'<span class="pn">p.'+p+' / '+l.pages+'</span></div>';
 h+='<div class="nav"><a class="btn sm" href="#learn-'+lid+'-'+(p-1)+'"'+(p<=1?' style="visibility:hidden"':'')+'>← 上一页</a><span class="sp">'+esc(secFor(l,p))+' · ←/→ 翻页</span><a class="btn sm dark" href="#learn-'+lid+'-'+(p+1)+'"'+(p>=l.pages?' style="visibility:hidden"':'')+'>下一页 →</a></div><div class="notes" id="notes">';
 if(n){if(n[0]!==n[1])h+='<div class="nb group">📎 pp. '+n[0]+'–'+n[1]+' 合并卡：这几页讲同一件事，看图对照即可</div>';
  h+='<div class="nb say"><div class="t">👀 一句话说人话</div><p>'+md(n[2])+'</p></div>';
  if(n[3]&&n[3].length)h+='<div class="nb"><div class="t">📌 这页只记这'+(n[3].length===1?' 1 件事':'几件事')+'</div><ul>'+n[3].map(function(x){return '<li>'+md(x)+'</li>'}).join('')+'</ul></div>';
  if(n[4])h+='<div class="nb pit"><div class="t">⚖️ 考场坑 / 易混对比</div><p>'+md(n[4])+'</p></div>'}
 h+='<div class="nb"><details><summary>🔍 原文逐行对照（查词用，默认折叠）</summary><div class="orig" id="orig" data-l="'+lid+'" data-p="'+p+'">'+esc(TXT[lid]?(TXT[lid][p-1]||'（这一页没有可提取的文字）'):'加载中…')+'</div></details></div></div>';
 if(cp&&p===cp.to&&cp.quiz.length){h+='<div class="gate"><h3>🎯 关卡 <span>'+esc(cp.id)+'</span> 通关小测</h3><div class="small muted">按考场规则：答对 +1，答错 −⅓，跳过 0。做完 '+cp.quiz.length+' 题即算通关。</div><div id="gq"></div><div class="done" id="gdone"></div></div>'}
 if(p===l.pages){var ni=P.lessons.indexOf(l)+1;h+='<div class="nav" style="margin-top:16px"><span class="sp">🎉 '+esc(lname(l))+' 学完了！</span>'+(P.lessons[ni]?'<a class="btn pri" href="#learn-'+P.lessons[ni].id+'-1">下一部分：'+esc(lname(P.lessons[ni]))+' →</a>':'<a class="btn pri" href="#mock">去做模拟考 →</a>')+'</div>'}
 h+='</section></div>';
 m.innerHTML=h;needPack(lid);
 $('#lsel').onchange=function(){location.hash='#learn-'+this.value+'-'+((S.read[this.value]&&S.read[this.value]._last)||1)};
 $$('.cp[data-go]').forEach(function(b){b.onclick=function(){location.hash='#learn-'+lid+'-'+b.dataset.go}});
 $('#mapt').onclick=function(){$('#map').classList.toggle('open')};
 var sct=$('#sc-t');if(sct)sct.onclick=function(){var sk=lid+cp.id+'@'+p;sceneOpen[sk]=!(sk in sceneOpen?sceneOpen[sk]:p===cp.from);var y=scrollY;lesson(m,lid,p);scrollTo(0,y)};
 var si=$('#simg');if(si)si.onclick=function(){var d=document.createElement('div');d.className='lb';d.innerHTML='<img src="'+img(lid,p)+'">';d.onclick=function(){d.remove()};document.body.appendChild(d)};
 $('#t-wide').onclick=function(){S.pref.wide=!S.pref.wide;save();applyPref();this.classList.toggle('on')};
 $('#t-spot').onclick=function(){S.pref.spot=!S.pref.spot;save();applyPref();this.classList.toggle('on');focusNb(0)};
 $('#t-tts').onclick=function(){speak(cp,n,p===(cp&&cp.from))};
 if(S.pref.spot)focusNb(0);
 var gq=$('#gq');if(gq){var res={},need=cp.quiz.length;cp.quiz.forEach(function(id){var q=Q[id];if(!q)return;var d=document.createElement('div');d.className='gqi';gq.appendChild(d);qCard(d,q,{skip:true,onAnswer:function(v){res[id]=v;var k=Object.keys(res).length;if(k>=need){S.cp[lid+'_'+cp.id]=1;save();var sc=0;for(var x in res)sc+=res[x]===1?1:res[x]===-1?-1/3:0;var nx=l.cps[idx+1];
   $('#gdone').innerHTML='<b>本关得分 '+(Math.round(sc*100)/100)+' / '+need+'</b>'+(nx?'<a class="btn pri sm" href="#learn-'+lid+'-'+nx.from+'">进入下一关 '+esc(nx.id)+' →</a>':'')+'<a class="btn sm" href="#practice-'+lid+'">刷本部分更多题</a>'}}})})}
}
var nbI=0;function focusNb(i){var b=$$('#notes .nb');if(!b.length)return;nbI=(i+b.length)%b.length;b.forEach(function(x,k){x.classList.toggle('focus',k===nbI)})}
function applyPref(){document.body.classList.toggle('wide',!!S.pref.wide);document.body.classList.toggle('spot',!!S.pref.spot)}
function plain(s){return String(s||'').replace(/\*\*|`/g,'').replace(/⚠️/g,'')}
function speak(cp,n,withScene){if(!('speechSynthesis' in window)){toast('这个浏览器不支持朗读');return}var ss=window.speechSynthesis;if(ss.speaking){ss.cancel();return}
 var t=[];if(cp&&withScene)t.push('关卡'+cp.id+'。'+cp.title+'。你的任务：'+cp.task+'。本关只答：'+cp.q);if(n){t.push(n[2]);(n[3]||[]).forEach(function(x){t.push(x)});if(n[4])t.push('考场坑：'+n[4])}
 var u=new SpeechSynthesisUtterance(plain(t.join('。')));u.lang='zh-CN';u.rate=1;ss.speak(u)}

/* ---------- practice ---------- */
var PS={l:'all',src:'all',st:'all',ord:'rand',list:null,i:0,grp:''};
function filtered(){return P.qs.filter(function(q){if(PS.grp&&q.id.indexOf(PS.grp+'-')!==0)return false;if(PS.l!=='all'&&L[q.l].ch!==PS.l)return false;if(PS.src!=='all'&&q.src!==PS.src)return false;var a=S.ans[q.id];if(PS.st==='new'&&a)return false;if(PS.st==='wrong'&&!(a&&a.c<a.n))return false;return true})}
function rebuild(){var f=filtered();PS.list=(PS.ord==='rand'?shuffle(f):f).map(function(q){return q.id});PS.i=0}
/* resume: practice picks up exactly where it was (same filters, same order, same question), using the newest bank */
function restorePS(){var p=S.ps;if(!p||!p.list)return;PS.l=p.l||'all';PS.src=p.src||'all';PS.st=p.st||'all';PS.ord=p.ord||'rand';PS.grp=p.grp||'';PS.from=p.from;
 var ids=p.list.filter(function(id){return Q[id]}),have={};ids.forEach(function(id){have[id]=1});filtered().forEach(function(q){if(!have[q.id])ids.push(q.id)});
 PS.list=ids;PS.i=Math.min(Math.max(0,p.i|0),Math.max(0,ids.length-1))}
function savePS(){S.ps={l:PS.l,src:PS.src,st:PS.st,ord:PS.ord,grp:PS.grp,from:PS.from,list:PS.list,i:PS.i,at:Date.now()};save()}
restorePS();
function practice(m,arg){if(arg&&PS.from!==arg){PS.from=arg;if(L[arg]){PS.l=L[arg].ch;PS.grp=''}else if(/^v\d$/.test(arg)){PS.grp=arg;PS.l='all';PS.src='all';PS.st='all';PS.ord='seq'}PS.list=null}
 if(!PS.list)rebuild();
 var h=top('practice')+'<div class="pwrap"><div class="chips">'+['all'].concat(CH).map(function(c){var n=P.qs.filter(function(q){return c==='all'||L[q.l].ch===c}).length;return '<span class="chip'+(PS.l===c?' on':'')+'" data-l="'+c+'">'+(c==='all'?'全部':'Ch'+c)+'<small>'+n+'</small></span>'}).join('')+'</div>'+
 '<div class="pbar"><select id="f-src"><option value="all">全部来源</option><option value="真题同型">真题同型（英文）</option><option value="练习变形">练习变形（由 8 道课程练习改编）</option><option value="课件练习">课件随堂练习</option><option value="中文概念速测">中文概念速测</option></select><select id="f-st"><option value="all">全部题</option><option value="new">只看没做过</option><option value="wrong">只看做错过</option></select><select id="f-ord"><option value="rand">随机顺序</option><option value="seq">按章节顺序</option></select></div>';
 var N=PS.list.length;if(PS.grp){var ex=P.ex.filter(function(e){return e.id==='ex'+PS.grp.slice(1)})[0];h+='<div class="pcard small" style="margin-bottom:12px">正在练：<b>'+esc(ex?ex.t:PS.grp)+'</b> 的变形题 · <a href="#exercises">看原题与解析</a> · <a href="javascript:void 0" id="grpx">退出，回到全部题</a></div>'}
 if(!N){h+='<div class="empty">这个筛选下没有题。</div></div>';m.innerHTML=h;bindP(m);return}
 var q=Q[PS.list[PS.i]];
 h+='<div class="prog"><span>第 '+(PS.i+1)+' / '+N+' 题</span><div class="bar"><i style="width:'+Math.round((PS.i+1)/N*100)+'%"></i></div></div><div class="pcard" id="qc"></div><div class="nav"><button class="btn sm" id="pv"'+(PS.i?'':' disabled')+'>← 上一题</button><span class="sp">←/→ 切题</span><button class="btn sm dark" id="nx"'+(PS.i<N-1?'':' disabled')+'>下一题 →</button></div></div>';
 m.innerHTML=h;qCard($('#qc'),q,{skip:true,combat:true});bindP(m);savePS()}
function bindP(m){$$('.chip[data-l]').forEach(function(c){c.onclick=function(){PS.l=c.dataset.l;PS.grp='';rebuild();practice(m)}});
 var a=$('#f-src');if(a){a.value=PS.src;a.onchange=function(){PS.src=a.value;PS.grp='';rebuild();practice(m)}}var g=$('#grpx');if(g)g.onclick=function(){PS.grp='';PS.from='';rebuild();practice(m)};
 var b=$('#f-st');if(b){b.value=PS.st;b.onchange=function(){PS.st=b.value;rebuild();practice(m)}}
 var c=$('#f-ord');if(c){c.value=PS.ord;c.onchange=function(){PS.ord=c.value;rebuild();practice(m)}}
 var pv=$('#pv'),nx=$('#nx');if(pv)pv.onclick=function(){if(PS.i>0){PS.i--;practice(m);scrollTo(0,0)}};if(nx)nx.onclick=function(){if(PS.i<PS.list.length-1){PS.i++;practice(m);scrollTo(0,0)}}}

/* ---------- wrong book ---------- */
var WI=0;
function wrong(m){var ids=Object.keys(S.wrong).filter(function(id){return Q[id]});var N=ids.length;if(typeof S.wi==='number'&&!wrong.done){WI=S.wi;wrong.done=1}if(WI>=N)WI=Math.max(0,N-1);
 var h=top('wrong')+'<div class="pwrap">';
 if(!N){m.innerHTML=h+'<div class="empty">错题集是空的。<br>刷题或模拟考时答错的题会自动进来。<br><br><a class="btn pri" href="#practice">去刷题</a></div></div>';return}
 var byCh={};ids.forEach(function(id){var c=L[Q[id].l].ch;byCh[c]=(byCh[c]||0)+1});
 h+='<div class="chips">'+Object.keys(byCh).map(function(c){return '<span class="chip">Ch'+c+'<small>'+byCh[c]+'</small></span>'}).join('')+'</div><div class="prog"><span>错题 '+(WI+1)+' / '+N+'</span><div class="bar"><i style="width:'+Math.round((WI+1)/N*100)+'%"></i></div></div><div class="pcard" id="qc"></div><div class="nav"><button class="btn sm" id="pv"'+(WI?'':' disabled')+'>← 上一题</button><button class="btn sm" id="ms">✓ 已掌握，移出错题集</button><button class="btn sm dark" id="nx"'+(WI<N-1?'':' disabled')+'>下一题 →</button></div></div>';
 m.innerHTML=h;qCard($('#qc'),Q[ids[WI]],{skip:true,combat:true});if(S.wi!==WI){S.wi=WI;save()}
 $('#pv').onclick=function(){WI--;wrong(m)};$('#nx').onclick=function(){WI++;wrong(m)};$('#ms').onclick=function(){delete S.wrong[ids[WI]];save();toast('已移出错题集');wrong(m)}}

/* ---------- mock ---------- */
var MK=S.mk&&S.mk.ids&&S.mk.ids.every(function(id){return Q[id]})?S.mk:null; // an unfinished mock exam survives a refresh
function newMock(){var pool=P.qs.filter(function(q){return q.src!=='中文概念速测'});var by={};pool.forEach(function(q){var c=L[q.l].ch;(by[c]=by[c]||[]).push(q)});var chs=Object.keys(by).filter(function(c){return c!=='0'});var pick=[];chs.forEach(function(c){by[c]=shuffle(by[c])});var k=0;while(pick.length<20){var c=chs[k%chs.length];if(by[c].length)pick.push(by[c].pop().id);k++}
 MK={ids:shuffle(pick),ans:{},i:0,done:false,t:Date.now()}}
function mock(m){if(S.mk!==MK||MK){S.mk=MK;save()}var h=top('mock')+'<div class="pwrap">';
 if(!MK){h+='<div class="pcard"><h3 style="margin-top:0">⏱ 20 题模拟考</h3><p class="small">从“真题同型”英文题里按章节均匀抽 20 题。可以留空。交卷后按 <b>答对 +1 / 答错 −⅓ / 留空 0</b> 计分并换算到 20 分，答错的题自动进错题集。</p><button class="btn pri" id="go">开始</button></div>';
  if(S.mock.length)h+='<h2 class="sec">历史成绩</h2><div class="pcard small">'+S.mock.slice(-8).reverse().map(function(r){return new Date(r.t).toLocaleString()+' — <b>'+r.s+' / 20</b>（对 '+r.c+'，错 '+r.w+'，空 '+r.b+'）'}).join('<br>')+'</div>';
  m.innerHTML=h+'</div>';$('#go').onclick=function(){newMock();mock(m)};return}
 var q=Q[MK.ids[MK.i]],L4='ABCD';
 h+='<div class="grid20">'+MK.ids.map(function(id,k){var c='';if(MK.done){var a=MK.ans[id];c=a==null?'sk':a===Q[id].a?'ok':'bad'}else if(MK.ans[id]!=null)c='a';return '<button class="'+c+(k===MK.i?' cur':'')+'" data-k="'+k+'">'+(k+1)+'</button>'}).join('')+'</div>';
 if(MK.done){var r=MK.res;h+='<div class="score"><div><b>'+r.s+' / 20</b><span>换算成绩</span></div><div><b>'+r.c+'</b><span>答对 +1</span></div><div><b>'+r.w+'</b><span>答错 −⅓</span></div><div><b>'+r.b+'</b><span>留空 0</span></div></div>'}
 h+='<div class="pcard" id="qc"></div><div class="nav"><button class="btn sm" id="pv"'+(MK.i?'':' disabled')+'>← 上一题</button><span class="sp">'+(MK.done?'回看模式':'已答 '+Object.keys(MK.ans).filter(function(k){return MK.ans[k]!=null}).length+' / 20')+'</span>'+(MK.i<19?'<button class="btn sm dark" id="nx">下一题 →</button>':'')+'</div><div class="nav">'+(MK.done?'<button class="btn pri" id="again">再来一套</button>':'<button class="btn pri" id="sub">交卷</button>')+'</div></div>';
 m.innerHTML=h;var qc=$('#qc');
 if(MK.done)qCard(qc,q,{pre:MK.ans[q.id]});else{var ord=order(q),sel=MK.ans[q.id];qc.innerHTML='<div class="q"><div class="src"><span>第 '+(MK.i+1)+' 题</span><span>'+esc(lname(L[q.l]))+'</span></div><p class="qt">'+md(q.q)+'</p>'+zhBtn(zhOf(q))+ord.map(function(oi,k){return '<button class="opt'+(sel===oi?' sel':'')+'" data-o="'+oi+'"><span class="l">'+L4[k]+'</span><span>'+md(q.o[oi])+zhOpt(zhOf(q),oi)+'</span></button>'}).join('')+'<div class="qrow"><button class="skip" data-c>清除作答（留空）</button></div></div>';
  $$('.opt',qc).forEach(function(b){b.onclick=function(){MK.ans[q.id]=+b.dataset.o;mock(m)}});$('[data-c]',qc).onclick=function(){delete MK.ans[q.id];mock(m)};zhBind(qc,function(){mock(m)})}
 $$('.grid20 button').forEach(function(b){b.onclick=function(){MK.i=+b.dataset.k;mock(m)}});
 var pv=$('#pv'),nx=$('#nx');if(pv)pv.onclick=function(){MK.i--;mock(m)};if(nx)nx.onclick=function(){MK.i++;mock(m)};
 var sb=$('#sub');if(sb)sb.onclick=function(){var b=MK.ids.filter(function(id){return MK.ans[id]==null}).length;if(b&&!confirmLite(sb,b))return;var c=0,w=0;MK.ids.forEach(function(id){var a=MK.ans[id];if(a==null)return;var ok=a===Q[id].a;if(ok)c++;else w++;record(Q[id],ok)});var raw=c-w/3;MK.res={c:c,w:w,b:20-c-w,s:Math.max(0,Math.round(raw*100)/100),t:Date.now()};MK.done=true;MK.i=0;S.mock.push(MK.res);save();mock(m);scrollTo(0,0)};
 var ag=$('#again');if(ag)ag.onclick=function(){MK=null;mock(m)}}
function confirmLite(btn,b){if(btn.dataset.sure)return true;btn.dataset.sure=1;btn.textContent='还有 '+b+' 题留空，再点一次确认交卷';return false}

/* ---------- exercises ---------- */
function exercises(m){var h=top('ex')+'<div class="pwrap"><p class="small muted">课程里的开放题与情景题。考试是选择题，但这些题覆盖了建模、映射、规范化的核心思路，选择题里的“陷阱选项”大多来自这里。标“官方无解答”的为参考思路。</p>';
 P.ex.forEach(function(e){h+='<div class="exq"><h3>'+esc(e.t)+'</h3><div class="src">'+esc(e.src)+(e.l&&L[e.l]?' · <a href="#learn-'+e.l+'-1">相关课件：'+esc(lname(L[e.l]))+'</a>':'')+'</div><div class="qq">'+esc(e.q)+'</div>'+(function(){var g='v'+e.id.slice(2),n=P.qs.filter(function(q){return q.id.indexOf(g+'-')===0}).length;return n?'<div class="qrow"><a class="btn pri sm" href="#practice-'+g+'">✦ 练这道题的 '+n+' 道变形选择题</a></div>':''})()+'<details><summary>展开解析</summary><div class="ans">'+e.a+'</div></details></div>'});
 m.innerHTML=h+'</div>'}

/* ---------- glossary ---------- */
var GC='all',GF={};
function glossary(m){var h=top('gl')+'<div class="pwrap"><div class="chips">'+['all'].concat(CH.filter(function(c){return c!=='0'})).map(function(c){return '<span class="chip'+(GC===c?' on':'')+'" data-c="'+c+'">'+(c==='all'?'全部':'Ch'+c)+'</span>'}).join('')+'</div><p class="small muted">点卡片翻面。</p><div class="cards">';
 P.gl.forEach(function(g,i){var l=L[g[3]];if(GC!=='all'&&(!l||l.ch!==GC))return;h+='<div class="fc'+(GF[i]?' f':'')+'" data-i="'+i+'">'+(GF[i]?'<div><b>'+esc(g[1]||g[0])+'</b><small>'+esc(g[2])+'</small></div>':'<div>'+esc(g[0])+'</div>')+'</div>'});
 m.innerHTML=h+'</div></div>';
 $$('.chip[data-c]').forEach(function(c){c.onclick=function(){GC=c.dataset.c;glossary(m)}});$$('.fc').forEach(function(c){c.onclick=function(){GF[c.dataset.i]=!GF[c.dataset.i];glossary(m)}})}

/* ---------- router ---------- */
function route(){if(!location.hash&&S.route&&S.route!=='#home'&&!route.done){route.done=1;location.replace(S.route);return}route.done=1;if(location.hash&&S.route!==location.hash){S.route=location.hash;save()}var hs=(location.hash||'#home').slice(1),m=$('#app'),seg=hs.split('-');try{window.speechSynthesis&&speechSynthesis.cancel()}catch(e){}
 if(seg[0]==='learn'){var lid=seg[1];if(!lid||!L[lid]){var last=S.last&&L[S.last.l]?S.last:{l:'ch01',p:1};location.replace('#learn-'+last.l+'-'+last.p);return}lesson(m,lid,parseInt(seg[2],10)||1)}
 else if(seg[0]==='practice')practice(m,seg[1]);else if(seg[0]==='wrong')wrong(m);else if(seg[0]==='mock')mock(m);else if(seg[0]==='exercises')exercises(m);else if(seg[0]==='glossary')glossary(m);else home(m);
 if(seg[0]!=='practice'&&seg[0]!=='wrong'&&seg[0]!=='mock')scrollTo(0,0)}
document.addEventListener('keydown',function(e){if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;var hs=location.hash;
 if(hs.indexOf('#learn-')===0){var s=['',''].concat(hs.slice(1).split('-').slice(1)),p=parseInt(s[3],10)||1;if(e.key==='ArrowRight'&&L[s[2]]&&p<L[s[2]].pages)location.hash='#learn-'+s[2]+'-'+(p+1);else if(e.key==='ArrowLeft'&&p>1)location.hash='#learn-'+s[2]+'-'+(p-1);else if(S.pref.spot&&(e.key==='ArrowDown'||e.key==='ArrowUp')){e.preventDefault();focusNb(nbI+(e.key==='ArrowDown'?1:-1))}}
 else if(hs.indexOf('#practice')===0||hs.indexOf('#wrong')===0){var b=e.key==='ArrowRight'?$('#nx'):e.key==='ArrowLeft'?$('#pv'):null;if(b&&!b.disabled)b.click()}});
window.addEventListener('pagehide',function(){if(MK){S.mk=MK;save()}});
window.addEventListener('hashchange',route);applyPref();route();
})();
