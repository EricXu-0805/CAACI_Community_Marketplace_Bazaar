/*
 * What people in Champaign-Urbana ask a forum about, one meaning a line, for the search box only.
 *
 * Written by hand from everyday campus life; it is nobody's data. SEARCH_SYNONYMS in utils/index.ts, which came
 * before it, has the things people sell. To teach the search a word, add it to the line that means the same, or add a
 * line; nothing else has to change.
 *
 * The Chinese words stand first. The first one is what a post is most likely to hold: English or pinyin that means
 * the line is sent as that word, so keep it short ("停车" is inside "停车位", "停车场" and "校园停车"). The others mean
 * nearly the same and count for a little less. English follows, singular, without hyphens.
 *
 * A Chinese word can be typed in pinyin or with a wrong character that sounds alike as soon as it stands here or is a
 * key of SEARCH_SYNONYMS. The page works out the pinyin itself. Only a character read in its less common way needs it
 * written behind that word, after a colon.
 *
 * An English word can be typed with a letter or two wrong. So one that is right, but close to a word in the lists, has
 * to be known too, or "password" would be read as "passport": a line without Chinese holds such words, which mean nothing
 * here, and the last one the usual first names too. An English word may stand in two lines ("park", "cold"): the first
 * two meanings are asked for. Chinese words that are right are in USUAL and RIGHT below.
 */
export const WORDS = `
选课|加课|注册课程|course registration|register for classes|class registration|add class|enroll
退课|drop class|drop a class|withdraw
课表|排课|class schedule|course schedule|timetable
暑课|暑期课|summer class|summer course|summer session
网课|online class|online course
旁听|audit
通识课|通识|gened|gen ed|general education
先修课|先修|prerequisite
候补|waitlist|waiting list
学分|credit hour|transfer credit
给分|成绩|分数|grade|grade distribution
绩点|gpa
重修:chongxiu|retake|repeat a class
挂科|不及格|fail a class
学业预警|学业警告|留校察看|academic probation
免修|proficiency exam|test out
分班考|分班考试|placement test|placement exam
期末|期末考|final exam|finals
期中|midterm
考试|exam
作业|homework|assignment
写论文|写作|essay|writing center
论文|thesis|dissertation
答辩|defense
辅导|家教|补习|tutor|tutoring
答疑|office hours
作弊|抄袭|cheating|plagiarism|academic integrity
缺课|请假|absence|miss class|excused absence
转专业|换专业|change major|switch major|transfer major
双专业|双学位|第二专业|double major|dual degree
辅修|minor
专业|major
休学|停学|leave of absence|gap year
转学|transfer student
毕业典礼|commencement|convocation|graduation ceremony
毕业|graduation|graduate
学位证|毕业证|毕业证书|文凭|diploma
成绩单|transcript
推荐信|recommendation letter|reference letter
奖学金|助学金|scholarship|fellowship|financial aid
助教|teaching assistant
助研|research assistant
教授|导师|老师|professor|advisor|instructor
实验室|research lab|lab
科研|研究|research
研究生|graduate student|grad student
硕士|读研|考研|master|grad school|graduate school
博士|读博|phd
本科|undergrad|undergraduate
留学|study abroad
交换|出国交换|study abroad|exchange program
学费|杂费|tuition
账单|付款|bill|student account
分期|payment plan|installment
助学贷款|贷款|loan
教材|课本|textbook
编程|写代码|coding|programming
微积分|calculus
数学|math
化学|chemistry
物理|physics
会计:kuaiji|accounting
商学院|business school
计算机|computer science

实习|internship|intern
找工作|求职|就业|job search|job hunting|full time job
招聘会|招聘|career fair|job fair|recruiting
简历|resume|cover letter
面试|interview
打工|兼职|part time job|campus job|student job|on campus job
工资|薪水|salary|wage|stipend
工作许可|work permit|work authorization|ead
创业|startup|entrepreneurship
校友|alumni
内推|referral
领英|linkedin

签证|visa
续签|renew visa|visa renewal
护照|passport
入境|海关|申报|customs|immigration|port of entry
旅行签字|travel signature
身份|immigration status
报税|税表|退税|tax|tax return
社安号|social security number|social security|ssn
绿卡|green card
领事馆|领馆|大使馆|consulate|embassy
延期|续期|extension
家属|配偶|陪读|dependent|spouse
访问学者|访学|visiting scholar
邀请信|邀请函|invitation letter
公证|notary
抽签|h1b|h 1b

宿舍|dorm|dormitory|residence hall
房东|landlord
租约|合同|签约|lease|contract
押金|deposit|security deposit
室友|舍友|roommate
水电|电费|水费|utilities|electric bill|water bill
暖气|heating|heater
空调:kongtiao|冷气|air conditioning
维修|修理|maintenance|repair
搬家|moving|mover
退租|搬走|move out
宽带|网络|网路|上网|无线网|internet|wifi
洗衣|洗衣房|laundry
酒店|旅馆|宾馆|hotel|motel
租房|租屋
主卧|master bedroom
找房|看房|house hunting|apartment hunting

公交|公车|大巴|巴士|bus|shuttle|mtd
火车|train|amtrak
地铁|捷运|subway|metro
飞机|航班|机票|flight|plane ticket
行李|箱子|luggage|baggage|suitcase
打车|出租车|计程车|的士|taxi|uber|lyft
拼车|carpool|rideshare
停车|车位|租车位|出租车位|求租车位|parking
罚单|罚款|parking ticket|traffic ticket|citation
驾照|驾驶证|驾驶执照|driver license|driver's license|driving license|driving test|dmv
学车|练车|driving lesson|driving school
开车|自驾|driving|drive
租车|car rental|rent a car|rental car
二手车|used car
过户|title transfer|car title
车险|汽车保险|car insurance|auto insurance
修车|car repair|mechanic|oil change
加油|gas station
自行车|单车|脚踏车|骑车|bike|bicycle|biking
摩托车|机车|motorcycle
山地车:shandiche|mountain bike
滑板车|电动滑板车|scooter
芝加哥|chicago
香槟|champaign
厄巴纳|urbana
圣路易斯|st louis
春田|斯普林菲尔德|springfield

看病|医院|诊所|门诊|doctor|hospital|clinic
校医院|mckinley|student health center
急诊|急救|emergency room|urgent care
冷|cold
感冒|发烧|咳嗽:kesou|cold|fever|cough
流感|flu
疫苗|打针|vaccine|vaccination|immunization|flu shot
医疗保险|医保|健保|health insurance|medical insurance
保险|insurance
买药|药店|药房|pharmacy|medicine|cvs
看牙|牙医|洗牙|牙科|dentist|dental|teeth cleaning
眼镜|配镜|验光|隐形眼镜|glasses|eye exam|contact lenses|optometrist
心理咨询|心理|抑郁|焦虑|counseling|therapy|therapist|mental health|depression|anxiety
体检|physical exam|checkup
过敏|allergy
新冠|covid
怀孕|产检|pregnancy|prenatal

银行:yinhang|银行卡:yinhangka|开户|bank|bank account|debit card
信用卡|credit card
汇款|转账|wire transfer|money transfer
校园卡|学生卡|学生证|icard|i card|student id
身份证|state id
报到|check in
新生|入学|new student|freshman|orientation
快递|包裹|package|parcel
邮寄|寄东西|邮局|mail|shipping|post office|usps|fedex
打印|影印|列印|print|printing
软件|software|adobe
电脑|笔电
律师|lawyer|attorney|legal help
警察|报警|police
诈骗|骗子|骗局|scam|fraud
失物招领|丢东西|弄丢|lost and found
生活费|花费|花销|开销|cost of living|living expenses|budget
小费|tip|tipping
优惠|折扣|打折|discount|deal|coupon
免费|free

食堂|餐厅|dining hall|cafeteria
餐馆|饭店|饭馆|下馆子|restaurant
中餐|中餐馆|chinese food|chinese restaurant
火锅|hot pot|hotpot
奶茶|珍珠奶茶|bubble tea|boba|milk tea
咖啡|咖啡店|咖啡馆|coffee|coffee shop|cafe
夜宵|宵夜|深夜|late night|late night food|open late
买菜|超市|grocery|groceries|grocery store|supermarket
亚洲超市|中国超市|华人超市|asian market|asian grocery|chinese supermarket
免费食物|食品柜|食物银行:shiwuyinhang|food pantry|food bank|free food
蛋糕|面包|cake|bakery
外卖|takeout|food delivery
便利店|超商|convenience store
盒饭|便当|bento
农夫市集|农贸市场|farmers market
早餐|早饭|breakfast|brunch
素食|vegetarian|vegan
清真|halal

图书馆|library
自习室|自习|study room|study space
健身房|健身|gym|fitness|workout
游泳|泳池|swimming|swimming pool
滑雪|雪场|ski|skiing|snowboard|snowboarding
溜冰|滑冰|ice skating|ice rink|skating
羽毛球|badminton
乒乓球|ping pong|table tennis
篮球|basketball
足球|soccer
橄榄球|football
排球|volleyball
网球|tennis
乐器:yueqi|instrument
攀岩|rock climbing|climbing
跑步|马拉松|running|marathon
爬山|徒步|远足|hiking
公园|park
停车|park
露营|camping
看球|球赛|球票|game ticket
看电影|电影|电影院|movie|movie theater|cinema
音乐会:yinyuehui|演唱会|concert
演出|话剧|show|performance
博物馆|展览|美术馆|museum|art museum|exhibition
看星星|天文台|天文|stargazing|observatory
春节|过年|新年|除夕|chinese new year|lunar new year|spring festival
社团|俱乐部|student club|student organization
志愿者|志愿|义工|volunteer|volunteering
活动|event
旅游|旅行|周边游|出去玩|travel|road trip|day trip
练口语|练英语|英语角|学英语|english practice|conversation partner|esl
口语|spoken english|speaking test
托福|toefl
雅思|ielts
教堂|church
酒吧|bar
网吧|internet cafe
太极拳|太极|tai chi
聚会|party
交朋友|找朋友|make friends|meet people

下雪|雪|snow
铲雪|扫雪|shovel snow|snow removal
冬天|寒冷|冷|winter|cold weather
冬衣|羽绒服|棉袄|winter coat|winter clothes|winter jacket
雪靴|雪地靴:xuedixue|snow boots|winter boots
龙卷风|tornado
天气|weather
停课|class cancelled|classes cancelled|snow day
停电|power outage
寒假|winter break
春假|spring break
暑假|summer break|summer vacation
感恩节|thanksgiving
圣诞|christmas
校历|academic calendar
开学|入学|start of the semester|first day of class
放假|假期|holiday|break
开门|营业|opening hours|hours
截止|deadline|due date

孩子|小孩|儿童|宝宝|kids|children|child
幼儿园|托儿所|日托|daycare|preschool|childcare|kindergarten
小学|上学|elementary school|public school
夏令营|summer camp
父母|爸妈|parents
理发|剪头发|剪发|haircut|barber|hair salon
宠物|pet
家具|furniture
地毯:ditan|rug|carpet
日用品|household
二手店|旧货店|thrift store|goodwill
手机卡|电话卡|手机套餐|sim card|phone plan|esim
密码|password
购物|逛街|shopping
棒球|baseball

research park
tips|aboard|absentee|academia|adapted|advisory|airliner|ambience|assisting|awaiting|babble|backspace|backtrack|baker|balanced|barter|basilica|batter|battered|battle|bender|bidder|bidding|bikini|bitterly|blackjack|blended|blinking|blunder|boredom|bottled|brandy|bubbly|budge|bumble|bunch|buttery|calculate|calculation|campaign|camper|canadian|cannon|canton|carter|centered|changed|charged|charisma|charmer|charting|chatting|cheering|chicano|chipping|choking|claiming|clapping|clashing|classy|cleansing|clearing|clicking|clinical|clipping|closer|closest|cloth|clover|clubbing|coalition|coarse|cognition|comforted|commuted|compiler|composer|compute|computed|concealed|concerto|condense|condensation|conditional|connotation|conservation|conserve|constant|construct|consular|contacted|contained|contractor|contradict|contrary|contrast|controlled|conversion|converted|conviction|cooked|cooler|cooper|coping|counting|coupling|courting|covert|coworker|cramping|crater|create|creating|creation|creator|credited|cropping|crouch|crowding|cruelty|curate|curing|curse|cursing|decree|dedication|deduction|defendant|defended|defender|defensive|dependence|dependency|depending|depressing|desire|diner|diplomat|displace|displayed|distributor|diver|diving|doubled|dressed|drifting|drilling|drinking|dripping|driven|duress|eclectic|educator|electron|elemental|emergence|emulation|enchanting|eternal|excluded|excuse|executed|expanse|expansion|expertise|extensive|externally|fairness|falter|feeder|fight|filler|filtered|finale|financially|financing|finder|firmer|firmness|fitter|folded|foosball|formulate|framed|friendly|fright|fringe|gambling|gazing|generally|generate|glassy|gleaming|grander|graphite|handball|hangar|hanged|hangover|hater|hating|haunting|header|heading|headrest|healer|healing|healthy|hearing|heated|heath|highlight|hiring|hospitable|hunger|hurting|hustling|imitation|inclined|indication|inflated|initiation|instance|instruct|instructed|insulate|insulted|integrate|intensity|interact|intercept|interpret|intersect|intranet|irritation|isolated|issuance|kindly|largely|latter|layer|lengthen|lengthy|lesion|lessen|lighting|lightning|liking|liter|literary|littered|locale|louise|loving|machinery|maintain|mantle|marching|marked|markup|mastered|mastery|matching|materially|maternal|mechanism|medically|medicare|medicate|medicinal|medieval|mentally|migration|milder|mister|mistress|misuse|monitored|mousse|needless|negotiate|numbered|obama|obamacare|organize|organized|outrage|outraged|packer|palate|panting|parity|parsing|parting|partly|partnered|paternal|pavement|phillip|physically|physician|planted|planting|plated|pointer|pointing|pristine|proactive|processed|procession|profession|projected|projection|prosecutor|reciting|referenced|referred|reheat|reliance|remake|removable|renal|renewable|repaid|repeal|repeated|resilience|resistor|resumed|reversal|roster|rounding|routed|scaled|scolding|scooping|seated|seating|securely|severity|shaker|shaved|shedding|shielding|shifting|shiver|shocking|shooter|shortage|shouting|shove|silicone|simmer|situation|skipping|slapping|slipping|smelling|smoother|snapping|snooping|sociable|socially|societal|sounding|spaced|spanning|sparing|sparking|specialize|spending|spilling|spoke|sporting|sporty|spraying|spreader|spreading|sprint|stabbing|stacking|staffing|stalking|stallion|stamping|starling|starring|starting|stated|stationary|stealing|steaming|stepping|stinging|stinking|stitch|stopping|stored|straighten|stranding|streaking|stripping|stronger|stuart|stunning|subtle|swapping|swarming|swatch|swearing|sweating|swelling|swinging|tapping|temper|tempura|thicket|threaten|thrown|toasted|topping|touching|transact|transcribe|transform|transient|transmit|trapping|tripping|tristan|tumble|unite|unlisted|untitled|urgently|valuation|variation|vegetation|vocation|waiter|wanting|washed|wasting|watery|weighted|xiaoming
policy|leather|metal|paper|light|height|margin|charge|chance|matter|source|branch|officer|commuter|reader|trailer|painter|painting|eating|baking|packing|giving|coming|checking|choosing|tracking|removing|better|faster|former|recent|urban|internal|interest|import|transport|location|duration|division|concept|economics|electrical|expensive|practical|independent|instruction|registered|gallery|softball|close|closed|grainger|christie|sushi|salmon|dance|string|pilates|powder|headache|goggles|speeding|route|canyon|planet|casino|champion|tutorial|spelling|doctoral|registrar|resident|residency|marker|scanning|denial|protector|christian|keychain|monkey|rocket|statue|promotion|customer|guidance|assistance|alignment|convert|converter|electronic|equation|patent|concern|scenario|include|included|mounting|watching|charter|wright|medicaid|matebook|safari|alabama|shooting|polite|hostel|winner|airplane|champagne|pastry|mckinney|james|john|robert|michael|william|david|richard|joseph|thomas|charles|christopher|daniel|matthew|anthony|mark|donald|steven|paul|andrew|joshua|kenneth|kevin|brian|george|timothy|ronald|edward|jason|jeffrey|ryan|jacob|gary|nicholas|eric|jonathan|stephen|larry|justin|scott|brandon|benjamin|samuel|gregory|alexander|frank|patrick|raymond|jack|dennis|jerry|tyler|aaron|jose|adam|nathan|henry|douglas|zachary|peter|kyle|ethan|walter|noah|jeremy|keith|roger|terry|gerald|harold|sean|austin|carl|arthur|lawrence|dylan|jesse|jordan|bryan|billy|bruce|gabriel|logan|albert|willie|alan|juan|wayne|elijah|randy|vincent|ralph|eugene|russell|bobby|mason|philip|louis|martin|marcus|oliver|lucas|liam|owen|caleb|isaac|connor|evan|luke|victor|mary|patricia|jennifer|linda|elizabeth|barbara|susan|jessica|sarah|karen|lisa|nancy|betty|margaret|sandra|ashley|kimberly|emily|donna|michelle|carol|amanda|dorothy|melissa|deborah|stephanie|rebecca|sharon|laura|cynthia|kathleen|angela|shirley|anna|brenda|pamela|emma|nicole|helen|samantha|katherine|christine|debra|rachel|carolyn|janet|catherine|maria|heather|diane|ruth|julie|olivia|joyce|virginia|victoria|kelly|lauren|christina|joan|evelyn|judith|megan|andrea|cheryl|hannah|jacqueline|martha|gloria|teresa|sara|madison|frances|kathryn|janice|jean|abigail|alice|julia|judy|sophia|grace|denise|amber|doris|marilyn|danielle|beverly|isabella|theresa|diana|natalie|brittany|charlotte|marie|kayla|alexis|lori|chloe|ella|mia|zoe|lily|claire|sophie|leah
`

/** Words that bring what SEARCH_SYNONYMS has for a shorter one inside them. */
export const SAME_LIST = [['汽车', '车'], ['电车', '车'], ['找房子', '房子']]

/** Usual words with a character in them that is a little word elsewhere ("过", "着", "都"). Each is asked for whole. */
export const USUAL = `
过期 过夜 过程 过去 过来 过分 过度 过滤 过渡 过时 过关 过节 过境 过道 过冬 过瘾 过路 过世 过失 过错 过量 过剩 过生日 过山车 通过 经过 超过 路过 错过 难过 透过 度过
着装 着急 着火 着凉 着陆 着色 着想 着迷 着落 着手 着重 穿着 衣着 沉着 执着 意味着 著名 著作 名著 原著 显著 土著
太阳 太阳能 太太 太空 太平洋 太子 太湖 太妃糖 成都 首都 都市 古都 京都
和平 和谐 和解 和尚 和服 和睦 和气 和牛 暖和 平和 温和 柔和 饱和 总和 共和
还款 还书 还钱 还债 还原 还价 归还 退还 偿还 就医 就读 就餐 就职 就诊 就近 成就 将就 迁就
跟踪 跟团 跟拍 跟随 高跟鞋 脚后跟 目的 目的地 打的 的确 标的 了解 除了 为了 了断 了结 明了 了不起
参与 与会 赠与 与众不同 哪吒 我的世界 自我 吧台 贴吧 呢子 吗啡 啤酒 要求 外带
`

/** Right words that sound like a word of the lists. Where one stands, nothing else was meant. */
export const RIGHT = `
夹克 甲壳 熟客 通史 同时 同事 同市 同室 痛死 喉部 沉积 沉寂 趁机 乘机 承继 分署 枫树 风俗 风速 基点 机电 祭奠 祭典 期终 其中 起重 器重 昨夜 协作 大便 不惜 不息
草席 潮汐 朝夕 亲家 倾家 腐朽 拂袖 主角 主教 主演 主眼 助演 助言 注脚 朱颜 阻延 交手 倒是 到时 道士 老实 老式 老是 可言 客演 洋酒 唆使 琐事 考验 烤羊 剥蚀 波斯 博识 赌博
教皇 叫唤 流血 附款 分歧 风气 变成 辩称 输血 无理 无礼 无力 武力 武利 物力 污吏 雾里 五里 世袭 世系 求知 建立 奖励 尖利 讲理 面食 大工 大公 打躬 监制 简直 剪纸 简字 建制
降职 姜汁 僵直 舰只 茧子 公职 公制 公子 公知 供职 心碎 效尤 林荫 湖沼 如今 入京 海光 省份 灵光 磷光 阳气 氧气 扬起 仰起 养起 咽气 厌弃 嘘气 家叔 加速 放学 放血 防雪
公正 工整 共振 臭钱 曙色 翻动 反动 防冻 逐月 前年 前月 压紧 石油 食油 事由 私有 师友 水肥 水肺 秀丽 袖里 半价 绑架 伴奏 半周 宽待 款待 网罗 三万 三晚 三碗 善忘 伤亡 赏玩
西医 析疑 习艺 住房 主犯 煮物 造反 灶房 打靶 大坝 八十 罢市 货车 肺疾 心里 心力 行礼 新力 限制 先知 先制 仙子 相知 贤侄 闲置 香脂 巷子 得失 地势 发狂 假造 良策 两侧
两册 指甲 支架 自家 注册 侧向 车厢 家有 馅饼 宪兵 香饼 春天 抗病 一元 意愿 议员 议院 译员 猛增 激增 急症 纪政 刚毛 一秒 移苗 简报 剪报 见报 包厢 报箱 宝箱 药典 要点 药方
药贩 要犯 抗压 压抑 衙役 亚裔 严谨 严禁 严紧 盐井 眼睛 演进 眼光 阳光 洋光 一语 意欲 遗余 国民 国名 新光 星光 幸光 坏运 参见 参将 常见 常讲 贿款 专长 辗转 篆章 报道 报导
宝刀 心身 心神 新盛 兴盛 形声 幸甚 报国 幽寂 忧急 游击 游记 有机 幽居 忧惧 答应 大英 阴影 荫影 因应 影音 阴阴 盈盈 敬茶 精察 包紧 包茎 报禁 片子 化肥 消费 折口 石炭 食糖
试探 参观 常光 芳典 放电 反光 放光 繁光 中产 中场 祸国 夜校 消夜 盛业 草食 潮湿 朝市 绵薄 照常 舒适 疏失 熟食 熟识 熟视 属实 术士 俗世 俗事 殊死 速食 蔬食 数式 清蒸 清正
知悉 窒息 止息 仔细 子息 直系 尖声 渐升 游勇 永磁 用词 血肠 诛求 拍球 玩球 晚秋 妄求 爬上 元祖 原注 援助 圆珠 圆柱 远祖 远瞩 公元 宫院 录音 电音 纯洁 新娘 心念 信念 出息
出席 粗细 促膝 职员 支援 资源 自愿 自怨 字源 一共 率由 履行 率性 托付 雅士 轧死 焦糖 焦炭 交谈 教坛 王八 胎记 残雪 参学 洞天 动议 喊价 汉家 书夹 俗家 生蛋 神丹 小吏 小粒
效力 番茄 佳期 架起 驾起 开蒙 淫业 影业 接枝 皆知 截肢 截至 节制 解职 解字 戒指 芥子 界址 介质 借资 耳痛 包包 薄薄 饱饱 抱抱 小雪 小穴 商学 儒学 伏木 浮木 理法 礼法 历法
立法 减法 剑法 从无 家居 佳句 加剧 垢污 关节 光洁 官界 半球 台视 态势 贫国 平锅 收集 搜集 手迹 手技 耳疾 二级 二季 减胖 江畔 嫌忌 相继 电磁 滇池 花瓣 画板 杀伐 参酌 藏拙
参议 倡议 述作 一枝 一支 一直 一指 一只 一纸 一致 一字 医治 移植 遗址 已知 以至 以致 抑止 抑制 易帜 意旨 意志 毅志 义肢 义子 益智 异质 异志 穿点 船家 依归 抽提 金子 谨致
进制 禁止 浸渍 尽致 晶子 精致 精制 精子 景致 静止 径直 竟至 净值 逼急 笔迹 文句 一幅 一服 一副 依附 姨父 以赴 异服 外逃 微意 唯一 惟一 尾翼 位移 枯枝 苦汁 削职 学制 学子
微晶 危境 违禁 违警 未进 未经 味精 畏敬 专注 转注 庄主 壮族 出局 雏菊 仙水 咸水 湘水 想睡 感情 敢情 敢请 婉拒 手拿 保证 暴政 卑职 辈子 备至 传单 冒进 预警 驴子 率直 滤纸
一家 一架 医家 衣夹 收兵 守兵 音响 音像 吟香 引线 印象 影响 影像 映像 银盘 主办 竹棒 迹象 吉祥 极限 击向 店员 残菊 残局 惨剧 快治 胖子 旁枝 猜到 裁刀 踩到 采到 拆到 增班
整版 正版 水菜 魔境 魔镜 伞形 散心 山形 山行 善心 善行 扇形 伤心 商行 骨格 良相 两箱 亮相 话说 碌碌 陆路 保有 保佑 抱有 全形 二首 肢体 自体 字体 棘手 几首 寄售 接济 阶级
劫机 喝住 繁殖 反之 反制 贩子 泛指 方志 防止 防制 防治 仿制 纺织 放置
`
