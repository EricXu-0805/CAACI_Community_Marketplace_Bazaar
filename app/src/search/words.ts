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
 * to be known too, or "password" would be read as "passport": the last line holds such words, which mean nothing here,
 * and the usual first names. An English word may stand in two lines ("park", "cold"): the first two meanings are asked for.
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
学位证|毕业证|文凭|diploma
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
出国交换|交换|留学|study abroad|exchange program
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
空调:kongtiao|air conditioning
维修|修理|maintenance|repair
搬家|moving|mover
退租|搬走|move out
宽带|网络|上网|无线网|internet|wifi
洗衣|洗衣房|laundry
酒店|旅馆|宾馆|hotel|motel
租房|租屋
找房|看房|house hunting|apartment hunting

公交|公车|大巴|巴士|bus|shuttle|mtd
火车|train|amtrak
地铁|subway|metro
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
自行车|单车|骑车|bike|bicycle|biking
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
新生|new student|freshman|orientation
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
开学|start of the semester|first day of class
放假|假期|holiday|break
开门|营业|opening hours|hours
截止|deadline|due date

孩子|小孩|儿童|宝宝|kids|children|child
幼儿园|托儿所|日托|daycare|preschool|childcare|kindergarten
小学|上学|入学|elementary school|public school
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

policy|leather|metal|paper|light|height|margin|charge|chance|matter|source|branch|officer|commuter|reader|trailer|painter|painting|eating|baking|packing|giving|coming|checking|choosing|tracking|removing|better|faster|former|recent|urban|internal|interest|import|transport|location|duration|division|concept|economics|electrical|expensive|practical|independent|instruction|registered|gallery|softball|close|closed|grainger|christie|sushi|salmon|dance|string|pilates|powder|headache|goggles|speeding|route|canyon|planet|casino|champion|tutorial|spelling|doctoral|registrar|resident|residency|marker|scanning|denial|protector|christian|keychain|monkey|rocket|statue|promotion|customer|guidance|assistance|alignment|convert|converter|electronic|equation|patent|concern|scenario|include|included|mounting|watching|charter|wright|medicaid|matebook|safari|alabama|shooting|polite|hostel|winner|airplane|champagne|pastry|mckinney|james|john|robert|michael|william|david|richard|joseph|thomas|charles|christopher|daniel|matthew|anthony|mark|donald|steven|paul|andrew|joshua|kenneth|kevin|brian|george|timothy|ronald|edward|jason|jeffrey|ryan|jacob|gary|nicholas|eric|jonathan|stephen|larry|justin|scott|brandon|benjamin|samuel|gregory|alexander|frank|patrick|raymond|jack|dennis|jerry|tyler|aaron|jose|adam|nathan|henry|douglas|zachary|peter|kyle|ethan|walter|noah|jeremy|keith|roger|terry|gerald|harold|sean|austin|carl|arthur|lawrence|dylan|jesse|jordan|bryan|billy|bruce|gabriel|logan|albert|willie|alan|juan|wayne|elijah|randy|vincent|ralph|eugene|russell|bobby|mason|philip|louis|martin|marcus|oliver|lucas|liam|owen|caleb|isaac|connor|evan|luke|victor|mary|patricia|jennifer|linda|elizabeth|barbara|susan|jessica|sarah|karen|lisa|nancy|betty|margaret|sandra|ashley|kimberly|emily|donna|michelle|carol|amanda|dorothy|melissa|deborah|stephanie|rebecca|sharon|laura|cynthia|kathleen|angela|shirley|anna|brenda|pamela|emma|nicole|helen|samantha|katherine|christine|debra|rachel|carolyn|janet|catherine|maria|heather|diane|ruth|julie|olivia|joyce|virginia|victoria|kelly|lauren|christina|joan|evelyn|judith|megan|andrea|cheryl|hannah|jacqueline|martha|gloria|teresa|sara|madison|frances|kathryn|janice|jean|abigail|alice|julia|judy|sophia|grace|denise|amber|doris|marilyn|danielle|beverly|isabella|theresa|diana|natalie|brittany|charlotte|marie|kayla|alexis|lori|chloe|ella|mia|zoe|lily|claire|sophie|leah
`
