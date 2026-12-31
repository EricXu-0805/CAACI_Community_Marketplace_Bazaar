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
 * An English word can be typed with a letter or two wrong. A right word that is close to a word in the lists needs no
 * entry: what was typed is asked for first, and a guess only where nothing holds it. An English word may stand in two
 * lines ("park", "cold"): the first two meanings are asked for. A line without Chinese keeps a phrase whole.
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
海牙认证|apostille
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
租房|住房|租屋
主卧|master bedroom
找房|看房|house hunting|apartment hunting

公交|公车|大巴|巴士|bus|shuttle|mtd
火车|train|amtrak
地铁|捷运|subway|metro
飞机|航班|机票|flight|plane ticket
行李|行李箱|箱子|luggage|baggage|suitcase
打车|出租车|计程车|的士|taxi|uber|lyft
拼车|carpool|rideshare
包车|charter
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
报到|报道|check in
新生|入学|new student|freshman|orientation
快递|包裹|package|parcel
邮寄|寄东西|邮局|mail|shipping|post office|usps|fedex
打印|影印|列印|print|printing
软件|software|adobe
u盘|优盘|usb drive|flash drive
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
夜宵|宵夜|消夜|深夜|late night|late night food|open late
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
寿司|sushi
沃尔玛|walmart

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
跳舞|舞蹈|dance
克兰纳特|krannert
博物馆|展览|美术馆|museum|art museum|exhibition
看星星|天文台|天文|stargazing|observatory
天文馆|planetarium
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
基督教|团契|christian|bible study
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
家具|家居|furniture
音箱|音响|speaker
文具|stationery|stationary
地毯:ditan|rug|carpet
日用品|household
二手店|旧货店|thrift store|goodwill
鼠标垫|mouse pad
手机卡|电话卡|手机套餐|sim card|phone plan|esim
密码|password
购物|逛街|shopping
棒球|baseball

research park
cozad
`

/** Words that bring what SEARCH_SYNONYMS has for a shorter one inside them. */
export const SAME_LIST = [['汽车', '车'], ['电车', '车'], ['找房子', '房子']]

/** Words of Taiwan and Hong Kong, and other names, each with the word whose line and list it brings, all of them. */
export const ALIASES = [
  ['脚踏车', '自行车'], ['机车', '摩托车'], ['计程车', '出租车'], ['的士', '出租车'], ['公车', '公交'], ['捷运', '地铁'], ['网路', '网络'], ['冷气', '空调'],
  ['超商', '便利店'], ['便当', '盒饭'], ['影印', '打印'], ['列印', '打印'], ['笔电', '电脑'], ['租屋', '租房'], ['健保', '医保'],
  ['报道', '报到'], ['宵夜', '夜宵'], ['消夜', '夜宵'], ['音响', '音箱'], ['家居', '家具'], ['住房', '租房'], ['stationary', '文具'],
  ['单车', '自行车'], ['滑鼠', '鼠标'], ['萤幕', '显示器'], ['印表机', '打印机'], ['软体', '软件'], ['雪柜', '冰箱'], ['泊车', '停车'], ['随身碟', 'u盘'], ['bycicle', 'bicycle'],
  ['幼稚园', '幼儿园'], ['冷气机', '空调'], ['影印机', '打印机'], ['列印机', '打印机'], ['滑鼠垫', '鼠标垫'], ['履历', '简历'], ['外送', '外卖'],
]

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

/**
 * English words that are typed right and stand a step or two from a word of the lists above: "stove" is no slip for
 * "store". They get no guess and bring nothing besides, so that a search for a thing nobody has stays empty.
 *
 * Made by program, not from memory: every entry of the word list american-english (Debian, wamerican) of five letters
 * or more went through readQuery() without this list, names and places too. Of those that got a guess only the ones
 * hardly anybody here would type were struck by hand, and those that are another spelling or form of a word of the
 * lists ("licence", "freshmen"): there the guess is what was meant. Then come words of seven letters or
 * more that are one step from another word by oneStepFrom(), found by program and the most usual picked by hand, so
 * that a topic about a desert is no answer to "dessert", and a few names from here. Each stands as stem() leaves it, which covers its plural.
 * After a change to the lists above that brings new English words, do the same again.
 */
export const RIGHT = `
aaron absentee academia accountant adapted address adore advisory airliner airplane akron alignment allergen allergic
allison alumna ambience ample another apply apron arrange assistance assisting audio average backspace baker balanced
barbed barker barter batter battle beard bearing belly bender benton berber bernie better bidder biked biker bikini
bitter blackjack bland blank bleak blended blunder blush bobble bolster boost boosted booth bottled braid brain branch
brandi brando brandt brandy bread breathe brice brink brisk britt brock brook brother brushing bubbly budge buick bully
bumble bunch burning butter buttery cabled calculate calculated calculation campaign camper camus canadian canceled
cannon canoe canton canyon capture carey carle carrie carried carry carter cartier carve carver casino caster chain
champ champagne champion chance chang changed chapter charge charged chatter checkout cheek chicano chick chile chili
chill chipping choir choker christen christie christina christine chuck civil clair clamp clare clash clasp classy
cleaner cleansing clearing close closed closer closest cloth clotting coach coalition coarse coast cognition college
commuter compare compete complain complete compute computed concept concern concerto conch concrete condensation
conditional conditioned conduction conjugate connector conservation conserve consolation constant construct consular
contained content contest contradict contrary contrast controlled convection convenient converge convergence conversion
convert converted converter conviction convolution cooke cooked cookery cooking cooler cooper costume counter country
covert cramp cramping crane crater crave craze create creating creation crete cristina cropping crucible culture curate
curled current curse cursing danced dancer dante dated dealt debut decal defendant defended defender defensive delia
deliver delivered denial dependant dependence dependency depending depressing derive dessert device diplomat dipper
director displace distance distributing distributive distributor doable donner doubled dressed dressy driven drove
duress earring eclectic economic educating educator electron electronic elemental emergence emulation entrance epsom
equation eternal excus excuse exercised exhibitor exorcist expansion expensive expertise express extensive fairy father
feather feature feeder fiction fight filler finale finance financing finder fitting flair flame flashy flesh flood
florida flush folded foosball former framed framer freud fried fright fringe fully gallery gamer garbage generate
georgia goggle grace graded grader graduated grady grand grant grape graphing graphite grate grave graze greed greek
greene greer greet grocer grout hairy handball hanged hardy haunting header heading headrest headstone healer healing
healthy heard hearing hearth heated heath heather hester highlighted hoard horse hospitable hostel hotpoint housework
hunger hurting hydra imitation import include indication inherent initiation inspect instance instruction insulate
insulator insulted integrate intensity inter interact interest internal internist interpret intersect intranet
irritation jennifer johnson kindly knitting landry later latex latte latter learning leased leash least leather lecture
lengthy lesion lessor lester licensed licensee lighting lister liszt literary loave locale location logan louie louisa
louise loyal maintain manager manic manor marching marcus marius marked marker markup martel martin masher massage
mastery match matching maternal matter matthew mayor mckinney mechanism medicaid medicare medicinal medieval mejia
message metal michael michelle middle military milky millet miner minister missy mister model monet monkey monster monty
mooney moose morning morse mounting mouss mousse moved muller nation national navel negotiate network nixon nobel
officer organize organized outrage packaged packer packing paddle paine painter painting panty parental parity parka
parked parse parser parsing parting partly pastry pasty patent patty pavement penney peony phillip physician picture
pilate place plagiarize plain planet plank plantation plated plato playing plushy poang pocket point pointer pointing
policy polite poole position pottery practical practiced practise pregnant present pressure prevent primary printed
pristine private proactive probable process processed procession product profession proficient project projected
projection promotion prone prong prosecutor protect protector protestor provide pubic pudding puddle puffed pulse puree
purge pursue quality quantity queer quiet quill radon ranger reality rectal referred refrigerate refrigerated
refrigeration registrar registry reheat remake removable renal renee renewable repaid repeal require residency resident
resilience resistor respect reuter reversal rider ridge rocket rocky roomy roster route saddle salmon saloon sanding
scaled scanned scare scary scatter scheduled scheduler score scratch sealer seated seating section securing sedation
sentence service settle severity shade shake shaker shale shame shane shape shared shari shark sharp sharpe shave shaved
sheep sheer shell shift shire shiver shoot shooter shore short shortage shout shove shower shown signatory silence
silicone simmer singing sister sitting situation skate skimming skipping slate sleet slimming slipping snare snitch
snore snort snowy sociable societal sofia spaced spade spanner spare specialize spice spoke spoof spool spore sporty
sprint stage stake stale stallion starch stare stated staten statue stephen steven stitch stole stone stopping stored
storey stork storm story stove strange stranger stretch stuart sturdy subset subtle sumner supple swatch sweater sweet
talking tapping taster teacher temper tempura tenth threaten threw thrifty thrown ticked ticker timed timer timex tithe
titled toasted topping towed tractor trail trailer trained trainee trait transcribe transform transient transmit tripe
tripping trowel tudor tumble tumor turning tutorial twain twitter unite urban vacating vaccinate valuation variation
vegetation village virginia vista vocation waiving walking wanting warning washed wasting watching wedding weigh whistle
whiting window winger winner wired wishing witch withdrawn withdrew working wright
`
