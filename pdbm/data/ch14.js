(function(P){
var L14={id:'ch14',ch:'14',part:'教材中文版',title:'Basics of Transaction Management',zh:'事务管理基础',pages:58,
secs:[['目录与基本概念',1,5],['事务生命周期、DBMS 组件、日志',6,11],['恢复：故障类型、系统恢复、介质恢复',12,18],['典型并发问题',19,24],['调度与可串行化',25,29],['乐观与悲观调度',30,31],['锁与 2PL',32,41],['级联回滚与死锁',42,45],['隔离级别',46,49],['锁粒度与 MGL',50,54],['ACID 与小结',55,58]],
cps:[
{id:'14A',title:'事务、日志与“先写日志”',from:1,to:11,
 task:'你在网银里从储蓄账户转 500 欧到活期账户。扣款成功了，存款那一步之前服务器宕机。',
 q:'事务的边界怎么定？日志里记了什么？为什么要“先写日志、再写数据库”？',
 ana:'事务像一张“要么全办、要么全退”的业务单；日志像银行柜台的流水本：先记下“要改什么、改之前是什么”，再动账。',quiz:['t14-1','t14-2','t14-3']},
{id:'14B',title:'三类故障与 UNDO / REDO',from:12,to:18,
 task:'凌晨 3 点系统崩溃。有的事务崩溃前已提交，有的还在跑；另外一块硬盘也坏了。',
 q:'系统故障时哪些事务要 UNDO、哪些要 REDO？硬盘坏了怎么办？',
 ana:'已提交但可能没写进磁盘的 → 重做（REDO）；没提交但可能已写进磁盘的 → 撤销（UNDO）。硬盘坏了只能靠冗余：镜像或归档。',quiz:['t14-4','t14-5','t14-6']},
{id:'14C',title:'四种并发问题与可串行化',from:19,to:29,
 task:'T1 在汇总三个账户余额，T2 同时在账户之间转账；另一边 T2 改了余额后又回滚了。',
 q:'丢失更新、脏读、不一致分析、幻读分别长什么样？怎么判断一个调度可串行化？',
 ana:'丢失更新 = 后写覆盖前写；脏读 = 读了别人还没提交（后来被撤销）的值；不一致分析 = 汇总时一半读的是改前、一半是改后。',quiz:['t14-7','t14-8','t14-9','t14-10']},
{id:'14D',title:'锁、2PL、级联回滚、死锁',from:30,to:45,
 task:'T1 锁住账户 x 等账户 y，T2 锁住账户 y 等账户 x；另一个事务提前放锁后被回滚，连累了读过它数据的事务。',
 q:'共享锁和排他锁怎么兼容？2PL 的两个阶段是什么？严格 2PL、静态 2PL 分别解决什么？死锁怎么检测？',
 ana:'2PL 像先只进不出地拿钥匙（增长阶段），一旦开始还钥匙就不能再拿（收缩阶段）。',quiz:['t14-11','t14-12','t14-13','t14-14','t14-15']},
{id:'14E',title:'隔离级别、锁粒度与 ACID 分工',from:46,to:58,
 task:'报表系统允许读到一点点“不太新”的数据，换取更高吞吐量；DBA 在纠结锁整张表还是锁一行。',
 q:'四个隔离级别各防住了哪些问题？MGL 的意向锁是干什么的？ACID 四项分别由谁负责？',
 ana:'隔离级别是“安全 vs 速度”的旋钮：越高越安全越慢。意向锁像在大楼门口挂牌“楼里有人在用某个房间”。',quiz:['t14-16','t14-17','t14-18','t14-19']}
],
notes:[
[1,2,'第 14 章目录：事务与恢复、并发控制 → 事务管理 → 恢复 → 并发控制 → ACID。本章用的是教材中文版课件（课程 Toledo 上没有英文版）。',[],''],
[3,3,'大多数数据库是多用户的；并发访问同一数据会产生异常；系统还可能出错——所以 DBMS 必须支持 ACID。',[],''],
[4,4,'事务 = 由单个用户或应用发起的一组数据库操作，被视为不可分割的工作单元（例：同一客户两个账户之间转账）。事务要么成功、要么失败，把数据库从一个一致状态带到另一个一致状态。',['**Transaction** = indivisible unit of work'],''],
[5,5,'恢复（recovery）：出问题时让数据库回到一致状态且不丢数据；并发控制（concurrency control）：协调同时作用于同一数据的事务，避免互相干扰造成不一致。',['**Recovery** vs **concurrency control**'],''],
[6,6,'本节：事务生命周期、参与事务管理的 DBMS 组件、日志文件。',[],''],
[7,8,'事务边界可显式（begin_transaction / end_transaction）或隐式（第一条可执行 SQL 开始）指定；执行第一个操作后事务处于活动状态；成功完成则提交（commit），否则回滚（rollback）。',['p.8：转账例子——两条 UPDATE 包在同一个事务里'],''],
[9,9,'参与事务管理的组件：事务管理器（含调度器 scheduler），以及恢复管理器、存储数据管理器、缓冲管理器；事务经过 started → active → completed / terminated → commit 或 abort。',['与第 2 章的存储管理器（事务、缓冲、锁、恢复管理器）对应'],''],
[10,10,'日志文件记录：日志序列号、事务 ID、事务开始标记与时间、涉及的记录及操作、前像（before image，改之前的值）、后像（after image，改之后的值）、事务当前状态。',['**Before image** → 用于 **UNDO**','**After image** → 用于 **REDO**'],'⚠️ 前像对应撤销，后像对应重做，别配反。'],
[11,11,'日志还可含检查点（checkpoint：缓冲区里的更新被写回磁盘的时刻）。先写日志策略（write-ahead log）：所有更新先登记到日志，再写到物理数据库。',['**Write-ahead logging**：先写日志，后写数据'],''],
[12,13,'三类故障：事务故障（应用逻辑出错）；系统故障（操作系统或 DBMS 崩溃）；介质故障（二级存储损坏或无法访问）。',['**Transaction failure** · **System failure** · **Media failure**'],''],
[14,14,'系统故障时有两类事务：故障前已提交的、仍处于活动状态的。日志记录了哪些事务更新了什么，以及 UNDO / REDO 所需的前像和后像；缓冲区刷新策略会影响需要做多少 UNDO / REDO。',[],''],
[15,15,'检查点示意：T1 在检查点前已完成 → 无需处理；T2、T4 在故障前已提交但更新可能还在缓冲区 → REDO；T3 在故障时仍活动且检查点时已写盘 → UNDO；T5 检查点后才开始、故障时未提交 → 无需处理。',['判断两件事：**是否已提交**？**检查点时是否已写盘**？'],'⚠️ 高频图形题：已提交且跨过检查点或在检查点后 → REDO；未提交且跨过检查点 → UNDO。'],
[16,17,'介质恢复总是依赖某种数据冗余。磁盘镜像：同时写到两块以上磁盘，故障切换快但更贵，对写性能略有影响、可并行读；归档：定期把数据库文件复制到其他介质，分全量和增量备份。',['**Disk mirroring** vs **archiving**'],''],
[18,18,'混合方法：前滚恢复（rollforward）——归档数据库文件 + 镜像日志文件，用日志把备份之后的事务重做一遍。NoSQL 允许暂时不一致以换取性能（最终一致性）。',['**Eventual consistency**（NoSQL）'],''],
[19,20,'调度器负责安排事务操作的执行；纯串行效率低，因此要交错执行，但会产生干扰问题：丢失更新、未提交依赖、不一致分析。',[],''],
[21,21,'丢失更新：一个事务的成功更新被另一个“不知情”的事务覆盖（与第 1 章 p.36 同一个例子：结果 50 而非 170）。',[],''],
[22,22,'未提交依赖（脏读）：T1 读取了 T2 尚未提交的值 220，T2 随后回滚为 100，T1 基于 220 计算并写入 170——而正确值应为 50。',['**Uncommitted dependency = dirty read**'],'⚠️ 计算题：看清回滚后真实值是 100，T1 应得 100 − 50 = 50。'],
[23,23,'不一致分析：T2 汇总 x、y、z 时，T1 正在把 50 从 x 转到 z。T2 读到改前的 x（100）和改后的 z（110），得到 285，而真实总和始终是 235。',['**Inconsistent analysis**：读到另一个事务的部分结果'],''],
[24,24,'其他并发问题：不可重复读（同一事务多次读同一行，值不同，因为别人更新了）；幻读（别人对正在读取的一组行做了插入或删除）。',['**Non-repeatable read** 针对“同一行被改”','**Phantom read** 针对“行的集合变了”（插入 / 删除）'],'⚠️ 二者易混：改值 = 不可重复读；增删行 = 幻读。'],
[25,26,'调度（schedule）= 一组事务及其语句的执行顺序，且保留每个事务内部语句的先后顺序。串行调度：一个事务的语句全部连续执行，不与其他事务交错；它正确但阻止并行，所以需要非串行但正确的调度。',[],''],
[27,28,'可串行化调度 = 一个非串行调度，其效果等价于某个串行调度（读到的值相同、每个数据项的最后一次写相同）。p.28：S1 串行，S2 交错。',['**Serializable schedule** = non-serial but equivalent to a serial one'],''],
[29,29,'优先图（precedence graph）检验可串行性：每个事务一个节点；若 Tj 在 Ti 写后读、在 Ti 读后写、或在 Ti 写后写同一数据项，就画 Ti → Tj。图中有环 → 不可串行化（例子 S2 有环）。',['三类冲突：**写-读、读-写、写-写**（读-读不冲突）','**有环 = 不可串行化**'],''],
[30,31,'乐观协议：认为冲突是例外，操作不延迟，提交前再验证，有冲突就回滚；悲观协议：认为会冲突，推迟操作以减少冲突，会降低吞吐量（例如串行调度器）。锁和时间戳都可用于调度。',['**Optimistic**：先做后验','**Pessimistic**：先拦后做'],''],
[32,33,'锁的目的：并发事务访问同一对象时，只以不冲突的方式授予访问权限；锁是与数据库对象关联的变量；锁管理器负责授予和释放锁。',[],''],
[34,35,'排他锁（x 锁 / 写锁）：一个事务独占，其他事务不能读写；共享锁（s 锁 / 读锁）：其他事务也能读，但不能更新。兼容性矩阵：只有 s 与 s 兼容。',['**S + S ✓**，**S + X ✗**，**X + 任何 ✗**'],'⚠️ 兼容性矩阵是送分题。'],
[36,36,'锁管理器按锁协议（基于兼容性矩阵）授予锁，并维护锁表（谁持有哪些锁、谁在等待）；还要保证公平性，避免“饥饿”（starvation）。',[],''],
[37,37,'2PL：读前加 s 锁、写前加 x 锁；锁管理器按兼容性矩阵决定是否授予；加锁与解锁分两阶段——增长阶段只能加锁不能放锁，收缩阶段只能放锁不能加锁。',['**Growing phase** → **shrinking phase**'],''],
[38,39,'变体：严格 2PL（rigorous）——所有锁保持到事务提交；静态 2PL（保守 2PL）——事务开始时一次性获取所有锁。p.39 三条曲线分别对应 2PL、严格 2PL、静态 2PL。',['**Rigorous 2PL**：到提交才放锁','**Static / conservative 2PL**：开头全部加锁'],''],
[40,41,'加锁后：丢失更新被避免（T1 必须等 T2 释放 x 锁后才能读到 220，结果正确为 170）；未提交依赖也被避免（T1 等到 T2 回滚并放锁后才读到 100）。',[],''],
[42,43,'级联回滚：普通 2PL 允许在提交前就放锁（收缩阶段），别的事务可能读到之后被回滚的值；这些事务也必须回滚，并递归连锁下去，非常耗时。最好的避免方式：持有所有锁直到提交（严格 2PL）。',['**Cascading rollback** → 用 **rigorous 2PL** 避免'],''],
[44,45,'死锁：两个或多个事务互相等待对方释放锁。预防：静态 2PL（一开始就拿齐所有锁）；检测：等待图（wait-for graph）中 Ti → Tj 表示 Ti 在等 Tj 的锁，有环即死锁，然后选择一个牺牲者（victim）回滚。',['**Deadlock prevention**：static 2PL','**Detection**：wait-for graph 有环'],'⚠️ 别混：优先图有环 = 不可串行化；等待图有环 = 死锁。'],
[46,46,'2PL 的隔离可能过于严格；为了吞吐量可以容忍有限干扰。长期锁按协议保持到提交；短期锁只在操作期间持有——违反 2PL 规则 3，但能提高吞吐量。',[],''],
[47,48,'四个隔离级别：Read uncommitted（不考虑长期锁，通常只用于只读事务）；Read committed（长期写锁 + 短期读锁，防丢失更新和脏读）；Repeatable read（长期读锁和写锁，仍有幻读）；Serializable（最强，大致对应 2PL，幻读也被防住）。',[],''],
[49,49,'隔离级别对照表：从 Read uncommitted 到 Serializable，依次消除丢失更新、未提交依赖 → 不一致分析、不可重复读 → 幻读。',['Read uncommitted：全都可能发生','Read committed：仍有不一致分析、不可重复读、幻读','Repeatable read：只剩幻读','Serializable：全部避免'],'⚠️ 这张表很可能直接出题。'],
[50,50,'锁粒度：可锁的对象有元组、列、表、表空间、磁盘块等；粒度越细并发越高但开销越大，需要在锁开销与吞吐量之间权衡。MGL（多粒度锁）协议保证在层次结构中加锁不冲突。',[],''],
[51,53,'MGL 引入意向锁：is 锁（意向共享，只与 x 锁冲突）、ix 锁（意向排他，与 s、x 锁冲突）、six 锁（共享 + 意向排他，除 is 外与所有锁冲突）。对元组加 s（x）锁前，要在包含它的表、表空间、磁盘块上先加 is（ix）锁。',['**is / ix / six**：先在上层“打招呼”'],''],
[54,54,'MGL 规则：从根开始加锁；子对象加 s/is 前，父对象要有 is 或 ix；子对象加 x/six/ix 前，父对象要有 ix 或 six；放锁前先放子对象的锁。锁自上而下获取、自下而上释放。',['**Top-down acquire, bottom-up release**'],''],
[55,56,'ACID 的分工：原子性——恢复管理器（UNDO）；一致性——主要由开发者负责，也是事务管理系统的职责；隔离性——并发控制机制 / 调度器；持久性——恢复管理器（REDO 或数据冗余）。',['A → recovery manager（UNDO）','C → developer（+ DBMS）','I → scheduler / concurrency control','D → recovery manager（REDO）'],'⚠️ “谁负责哪一项”是常见考法。'],
[57,58,'第 14 章小结。',[],'']
]};
var i=P.lessons.findIndex(function(l){return l.id==='ch15'});P.lessons.splice(i<0?P.lessons.length:i,0,L14);
var X=function(id,p,q,o,a,ex,on,an,r){P.qs.push({id:id,l:'ch14',p:p,q:q,o:o,a:a,ex:ex,src:'真题同型'});P.on[id]=on;P.an[id]={r:r,t:an}};
X('t14-1',4,'Which statement about a transaction is correct?',['It is a single SQL statement that can be partially executed','It is a set of database operations induced by a single user or application that should be considered as one indivisible unit of work','It always ends with a commit','It can only be started explicitly with begin_transaction'],1,'B 正确：事务是不可分割的工作单元。',
['✗ 事务可包含多条语句，且不能部分执行。','✓ 教材定义（p.4）。','✗ 失败时会回滚。','✗ 也可以隐式开始（第一条可执行 SQL）。'],
'**定义**：事务是由单个用户或应用发起的一组数据库操作，被视为一个不可分割的工作单元，例如在同一客户的两个账户之间转账（p.4）。\n**生命周期**：边界可显式或隐式指定；成功则提交，否则回滚（p.7）。\n**与 ACID 的关系**：“不可分割”就是原子性，由恢复管理器通过 UNDO 保证（p.55）。',[['ch14',4],['ch14',7],['ch01',35]]);
X('t14-2',10,'Which log file entry is needed to UNDO the effects of an uncommitted transaction?',['After images','Before images','Checkpoints only','The log sequence number only'],1,'B 正确：撤销需要“改之前”的值。',
['✗ 后像用于 REDO。','✓ 前像记录修改前的值，回滚时据此恢复。','✗ 检查点只标记刷盘时刻。','✗ 序列号只用于定位记录。'],
'**概念**：日志记录每个涉及记录的前像（before image）和后像（after image）（p.10）。\n**推理**：UNDO = 把数据恢复到修改之前 → 需要前像；REDO = 把已提交的修改重新应用 → 需要后像。\n**联系**：这就是第 2 章恢复管理器“用 log 撤销中止事务”的具体机制（第 2 章 p.28）。',[['ch14',10],['ch14',14],['ch02',28]]);
X('t14-3',11,'What does the write-ahead log strategy mean?',['The database is updated before the log is written','All updates are registered in the log file before they are written to disk','The log is only written at checkpoints','Logs are written after commit only'],1,'B 正确：先写日志，再写数据库。',
['✗ 顺序反了。','✓ 前像总是先进日志，之后实际值才覆盖物理数据库文件。','✗ 检查点是另一个概念。','✗ 未提交事务的修改也必须先记入日志。'],
'**概念**：先写日志（write-ahead logging）要求任何更新在写入物理数据库之前先登记到日志中（p.11）。\n**理由**：如果先写数据库后崩溃、日志里又没有前像，就无法 UNDO，原子性被破坏。\n**相关**：检查点表示缓冲区中的更新被写回磁盘的时刻，用于缩小恢复时需要检查的范围（p.11、p.15）。',[['ch14',11],['ch14',15]]);
X('t14-4',13,'A hard disk containing database files gets damaged. Which type of failure is this?',['Transaction failure','System failure','Media failure','Deadlock'],2,'C 正确：二级存储损坏 = 介质故障。',
['✗ 事务故障源于应用逻辑错误。','✗ 系统故障是操作系统或 DBMS 崩溃。','✓ 二级存储损坏或无法访问。','✗ 死锁是并发问题，不是故障类型。'],
'**分类**（p.13）：事务故障（如除以 0、业务逻辑错误）；系统故障（OS / DBMS 崩溃，内存内容丢失）；介质故障（磁盘损坏）。\n**对应的恢复**：介质故障只能依靠冗余数据恢复——磁盘镜像或归档（p.16–17），再结合日志前滚（p.18）。',[['ch14',13],['ch14',16],['ch14',17]]);
X('t14-5',15,'A system crash occurs. Transaction T committed after the last checkpoint but before the crash. What must the recovery manager do with T?',['Nothing','UNDO T','REDO T','Abort and restart T from the application'],2,'C 正确：已提交，但更新可能还在缓冲区未写盘 → 重做。',
['✗ 只有检查点前就完成的事务才无需处理。','✗ UNDO 用于未提交的事务。','✓ 持久性要求已提交的修改必须保留，所以用后像重做。','✗ 已提交的事务不能撤销。'],
'**图解（p.15）**：T1 检查点前完成 → 无需处理；T2、T4 故障前已提交 → REDO；T3 故障时仍活动且跨过检查点 → UNDO；T5 检查点后开始且未提交 → 无需处理（它的修改还没写到磁盘）。\n**判断规则**：先问“提交了吗”，再问“检查点时它的修改写盘了吗”。\n**ACID**：REDO 保证持久性，UNDO 保证原子性（p.55–56）。',[['ch14',14],['ch14',15],['ch14',56]]);
X('t14-6',17,'Which statement about disk mirroring versus archiving is correct?',['Archiving is near real-time and more expensive','Disk mirroring writes the same data simultaneously to two or more disks, has limited failover time but is typically more expensive than archiving','Disk mirroring improves write performance','Archiving does not involve any trade-off'],1,'B 正确。',
['✗ 那是镜像的特点。','✓ p.17 的描述。','✗ 镜像对写性能有（有限的）负面影响，但有利于并行读。','✗ 归档需要在备份频率成本与数据丢失成本之间权衡。'],
'**比较（p.17）**：镜像——（近）实时，切换快，成本高，写性能略降，读可并行；归档——定期复制到其他介质，分全量和增量备份，需权衡备份频率。\n**混合**：前滚恢复 = 归档数据库文件 + 镜像日志，用日志重做最近的事务（p.18）。\n**联系**：第 1 章 p.39 的全量 / 增量备份。',[['ch14',16],['ch14',17],['ch14',18]]);
X('t14-7',22,'T2 updates x from 100 to 220; T1 reads 220 and computes 220 − 50; then T2 rolls back. Which problem occurs?',['Lost update','Uncommitted dependency (dirty read)','Inconsistent analysis','Phantom read'],1,'B 正确：T1 读到了未提交、后来被撤销的值。',
['✗ 丢失更新是写覆盖写。','✓ 读到未提交数据 = 脏读；T1 写入 170，而正确值应为 50。','✗ 不一致分析是汇总时读到部分结果。','✗ 幻读涉及插入或删除行。'],
'**情境（p.22）**：T2 写入 220 后回滚恢复为 100，但 T1 已基于 220 计算并写入 170；正确结果应为 100 − 50 = 50。\n**解决**：加锁后 T1 必须等 T2 释放 x 锁才能读（p.41）；若 2PL 中 T2 过早放锁，还会引发级联回滚，用严格 2PL 避免（p.42–43）。\n**隔离级别**：Read committed 及以上可防止脏读（p.49）。',[['ch14',22],['ch14',41],['ch14',49]]);
X('t14-8',23,'While T2 sums the balances of accounts x, y and z, T1 transfers 50 from x to z. T2 reads the old value of x and the new value of z. Which problem is this?',['Lost update','Dirty read','Inconsistent analysis','Deadlock'],2,'C 正确：汇总时读到了另一个事务的部分结果。',
['✗ 没有覆盖写。','✗ T1 已提交，读到的不是未提交数据。','✓ 结果 285，而真实总和应为 235。','✗ 没有相互等待。'],
'**计算（p.23）**：原值 x=100、y=75、z=60，总和 235。T1 把 50 从 x 转到 z，转账前后总和都应是 235；T2 读到旧的 x（100）+ y（75）+ 新的 z（110）= 285。\n**本质**：T2 看到的是 T1 执行到一半的状态。\n**隔离级别**：Repeatable read 及以上才能防止不一致分析（p.49）。',[['ch14',23],['ch14',49]]);
X('t14-9',24,'T2 inserts new rows into a set of rows that T1 is reading repeatedly, so T1 suddenly sees an extra row. This is…',['a non-repeatable read','a phantom read','a lost update','a cascading rollback'],1,'B 正确：行的集合因插入或删除而改变 = 幻读。',
['✗ 不可重复读针对同一行的值被更新。','✓ 插入或删除导致的“幻影行”。','✗ 没有覆盖写。','✗ 级联回滚是回滚的连锁反应。'],
'**区分（p.24）**：不可重复读——同一行多次读取值不同（被别人更新）；幻读——别人对正在读取的行集合做了插入或删除。\n**隔离级别**：Repeatable read 用长期读写锁锁住已读的行，所以防住不可重复读；但新插入的行没被锁住，幻读仍可能发生；只有 Serializable 能防住幻读（p.48–49）。',[['ch14',24],['ch14',48],['ch14',49]]);
X('t14-10',29,'How can you test whether a schedule is serializable?',['Check whether it is a serial schedule','Draw a precedence graph; if it contains a cycle, the schedule is not serializable','Draw a wait-for graph; if it contains a cycle, the schedule is serializable','Check whether all transactions commit'],1,'B 正确：优先图有环 → 不可串行化。',
['✗ 可串行化调度恰恰是非串行的。','✓ p.29 的方法。','✗ 等待图用于检测死锁，而且有环表示死锁。','✗ 提交与否不能说明调度等价于串行。'],
'**方法（p.29）**：每个事务一个节点；若 Tj 在 Ti 写后读、读后写或写后写同一数据项，画边 Ti → Tj。有环说明 Ti 必须在 Tj 前、Tj 又必须在 Ti 前，不存在等价的串行顺序。\n**定义**：可串行化调度 = 非串行但等价于某个串行调度（p.27）。\n**易混**：等待图（wait-for graph）有环 = 死锁（p.45）。',[['ch14',27],['ch14',29],['ch14',45]]);
X('t14-11',35,'Transaction T1 holds a shared lock on object x. Which request by T2 is granted?',['An exclusive lock on x','A shared lock on x','Both shared and exclusive locks','No lock at all'],1,'B 正确：只有共享锁与共享锁兼容。',
['✗ 共享锁与排他锁不兼容。','✓ 多个事务可以同时读。','✗ 排他锁不会被授予。','✗ 共享锁可以被授予。'],
'**兼容性矩阵（p.35）**：已持有 s 锁 → 可再授予 s，不能授予 x；已持有 x 锁 → 什么都不能授予；未加锁 → 都可以。\n**理由**：读读不冲突；任何涉及写的组合都可能产生冲突（与 p.29 的三类冲突一致）。',[['ch14',34],['ch14',35]]);
X('t14-12',37,'Which statement about the two-phase locking protocol (2PL) is correct?',['A transaction can acquire and release locks in any order','In the growth phase locks can be acquired but not released; in the shrink phase locks are released and no new locks can be acquired','All locks must be acquired at the start of the transaction','Locks are never released before commit'],1,'B 正确：先只加不放，再只放不加。',
['✗ 违反两阶段规则。','✓ 增长阶段 + 收缩阶段。','✗ 那是静态 2PL。','✗ 那是严格 2PL。'],
'**规则（p.37）**：① 读前加 s 锁、写前加 x 锁；② 锁管理器按兼容性矩阵决定是否授予；③ 加锁和放锁分两阶段。\n**变体（p.38–39）**：严格 2PL 保留所有锁到提交——可避免级联回滚；静态 2PL 在开始时获取所有锁——可预防死锁。\n**性质**：遵守 2PL 的调度是可串行化的。',[['ch14',37],['ch14',38],['ch14',39]]);
X('t14-13',43,'How can cascading rollbacks best be avoided?',['By using optimistic scheduling','By letting all transactions hold their locks until they commit (rigorous 2PL)','By using short-term read locks','By using static 2PL'],1,'B 正确：不提前放锁，别人就读不到未提交的值。',
['✗ 乐观调度不能防止读到未提交数据。','✓ p.43 给出的最佳方式。','✗ 短期锁会增加干扰。','✗ 静态 2PL 针对的是死锁。'],
'**问题（p.42–43）**：普通 2PL 允许在提交前放锁；若之后回滚，所有读过其写入值的未提交事务都要回滚，并递归连锁下去，十分耗时。\n**解决**：严格 2PL 把所有锁保留到提交或中止。\n**对比**：静态 2PL 解决的是死锁问题（p.45）。',[['ch14',42],['ch14',43],['ch14',38]]);
X('t14-14',45,'How is a deadlock detected?',['With a precedence graph containing a cycle','With a wait-for graph containing a cycle','With a compatibility matrix','With a checkpoint'],1,'B 正确：等待图有环 = 死锁。',
['✗ 优先图有环表示不可串行化。','✓ Ti → Tj 表示 Ti 在等 Tj 持有的锁。','✗ 兼容性矩阵只决定是否授予锁。','✗ 检查点用于恢复。'],
'**定义（p.44）**：两个或多个事务互相等待对方释放锁。\n**处理（p.45）**：预防——静态 2PL（一开始就拿齐所有锁）；检测——等待图有环，然后选择一个牺牲者回滚。\n**易混**：优先图（precedence graph）用于检验可串行性（p.29）。',[['ch14',44],['ch14',45],['ch14',29]]);
X('t14-15',30,'Which statement about optimistic and pessimistic schedulers is correct?',['Optimistic protocols delay operations to minimize conflicts','Pessimistic protocols validate conflicts only when a transaction is ready to commit','Optimistic protocols schedule operations without delay and check for conflicts at commit time, rolling back if needed','A serial scheduler is optimistic'],2,'C 正确：乐观 = 先做，提交前再验证。',
['✗ 那是悲观协议。','✗ 那是乐观协议。','✓ p.30 的描述。','✗ 串行调度器是悲观协议的例子。'],
'**对比（p.30）**：乐观协议假设冲突是例外，不延迟操作，提交前验证，有冲突就回滚；悲观协议假设会冲突，推迟操作，吞吐量会降低。\n**工具（p.31）**：锁既可用于悲观调度（限制并发），也可用于乐观调度（检测冲突）；时间戳用于强制操作按适当顺序执行。',[['ch14',30],['ch14',31]]);
X('t14-16',49,'Which is the lowest isolation level that prevents lost updates and dirty reads but still allows inconsistent analysis, non-repeatable reads and phantoms?',['Read uncommitted','Read committed','Repeatable read','Serializable'],1,'B 正确。',
['✗ 什么都防不住。','✓ 长期写锁 + 短期读锁。','✗ 它还能防止不一致分析和不可重复读。','✗ 它防住所有问题。'],
'**对照表（p.49）**：Read uncommitted 五种问题都可能发生；Read committed 仍有不一致分析、不可重复读、幻读；Repeatable read 只剩幻读；Serializable 全部避免。\n**机制（p.47–48）**：长期锁保持到提交，短期锁只在操作期间持有；Read committed 用长期写锁防止读到未提交数据，但读锁很快释放，所以同一行可能被别人修改。',[['ch14',47],['ch14',48],['ch14',49]]);
X('t14-17',48,'Which isolation level still suffers from phantom reads but avoids non-repeatable reads?',['Read uncommitted','Read committed','Repeatable read','Serializable'],2,'C 正确。',
['✗ 什么都防不住。','✗ 不可重复读仍会发生。','✓ 长期读写锁锁住已读的行，但锁不住新插入的行。','✗ 它也防住幻读。'],
'**推理**：不可重复读针对同一行被修改——长期读锁让别人改不了已读的行；幻读针对行的集合因插入而变化——新行原本不在锁的范围内（p.24、p.48）。\n**Serializable** 大致对应 2PL 的实现，也防住幻读（p.48）。',[['ch14',24],['ch14',48],['ch14',49]]);
X('t14-18',51,'In the multiple granularity locking (MGL) protocol, before a transaction can obtain an x-lock on a tuple, it must…',['place ix-locks on all coarser-grained objects containing that tuple (e.g. table, tablespace)','place s-locks on the parent objects','release all locks on child objects','place nothing on the parent objects'],0,'A 正确：先在上层对象加意向排他锁。',
['✓ p.53–54：x 锁之前父对象需要 ix 或 six 锁。','✗ 父对象的 s 锁会与子对象的写冲突，而且规则要求的是意向锁。','✗ 那是放锁规则（先放子对象）。','✗ 违反 MGL 规则。'],
'**意向锁（p.51）**：is 锁只与 x 锁冲突；ix 锁与 s、x 锁冲突；six 锁除 is 外与所有锁冲突。\n**作用**：在上层“挂牌”说明下面有人在读或写，别的事务想锁整张表时只需检查表上的锁，不必扫描每一行。\n**规则（p.54）**：从根开始加锁，自上而下获取、自下而上释放。\n**权衡（p.50）**：粒度越细并发越高、开销越大。',[['ch14',50],['ch14',51],['ch14',54]]);
X('t14-19',55,'Which component is primarily responsible for the isolation property of ACID?',['The recovery manager through UNDO','The application developer','The concurrency control mechanism of the DBMS, coordinated by the scheduler','The recovery manager through REDO'],2,'C 正确：隔离性由并发控制 / 调度器负责。',
['✗ UNDO 保证原子性。','✗ 开发者主要负责一致性。','✓ p.56。','✗ REDO 保证持久性。'],
'**ACID 分工（p.55–56）**：原子性——恢复管理器（UNDO）；一致性——主要由开发者负责，同时也是 DBMS 事务管理的职责；隔离性——并发控制机制，由调度器协调；持久性——恢复管理器（REDO 或数据冗余）。\n**联系**：第 1 章 p.37 只给了 ACID 的定义，本章给出了每一项的实现责任人。',[['ch14',55],['ch14',56],['ch01',37]]);
P.gl=P.gl.concat([
['Write-ahead logging','先写日志','所有更新先登记到日志，再写到物理数据库；前像用于 UNDO，后像用于 REDO','ch14'],
['Checkpoint','检查点','缓冲区中的更新被写回磁盘的时刻；用于判断恢复时谁要 UNDO、谁要 REDO','ch14'],
['UNDO vs REDO','撤销 vs 重做','未提交但已写盘 → UNDO（用前像）；已提交但可能未写盘 → REDO（用后像）','ch14'],
['Dirty read','脏读（未提交依赖）','读到另一事务尚未提交、之后被回滚的值','ch14'],
['Inconsistent analysis','不一致分析','汇总时一半读改前、一半读改后，结果不对','ch14'],
['Non-repeatable read vs phantom','不可重复读 vs 幻读','同一行被别人改 → 不可重复读；行集合被插入或删除 → 幻读','ch14'],
['Serializable schedule','可串行化调度','非串行但等价于某个串行调度；优先图有环则不可串行化','ch14'],
['2PL / rigorous / static','两阶段锁及其变体','增长阶段只加锁、收缩阶段只放锁；严格 2PL 到提交才放锁（防级联回滚）；静态 2PL 开头全部加锁（防死锁）','ch14'],
['Deadlock','死锁','事务互相等待对方的锁；等待图有环即死锁，选牺牲者回滚','ch14'],
['Isolation levels','隔离级别','Read uncommitted < Read committed < Repeatable read（仍有幻读）< Serializable','ch14'],
['MGL intention locks','多粒度锁的意向锁','is / ix / six；先在上层加意向锁，自上而下加锁、自下而上释放','ch14']
]);
})(window.PDBM);
window.PDBM.titles.ch14={"1": "事务管理基础", "2": "主要介绍", "3": "事务，恢复和并发控制", "4": "事务，恢复和并发控制", "5": "事务，恢复和并发控制", "6": "事务和事务管理", "7": "描述事务和事务生命周期", "8": "描述事务和事务生命周期", "9": "涉及事务管理的 DBMS 组件", "10": "日志文件", "11": "日志文件", "12": "恢复", "13": "失败的类型", "14": "系统恢复", "15": "系统恢复", "16": "介质（媒体）恢复", "17": "介质（媒体）恢复", "18": "介质（媒体）恢复", "19": "并发控制", "20": "典型的并发问题", "21": "典型的并发问题", "22": "典型的并发问题", "23": "典型的并发问题", "24": "典型的并发问题", "25": "调度和串行调度", "26": "调度和串行调度", "27": "可串行化的调度", "28": "可串行化的调度", "29": "可串行化的调度", "30": "乐观和悲观的调度程序", "31": "乐观和悲观的调度程序", "32": "锁和锁协议", "33": "锁的目的", "34": "锁的目的", "35": "锁的目的", "36": "锁的目的", "37": "两阶段锁定协议 (2PL)", "38": "两阶段锁定协议 (2PL)", "39": "两阶段锁定协议 (2PL)", "40": "两阶段锁定协议 (2PL)", "41": "两阶段锁定协议 (2PL)", "42": "级联回滚", "43": "级联回滚", "44": "解决死锁", "45": "解决死锁", "46": "隔离级别", "47": "隔离级别", "48": "隔离级别", "49": "隔离级别", "50": "锁粒度", "51": "锁粒度", "52": "锁粒度", "53": "锁粒度", "54": "锁粒度", "55": "事务的 ACID 属性", "56": "事务的 ACID 属性", "57": "本章小结", "58": "更多信息？"};
