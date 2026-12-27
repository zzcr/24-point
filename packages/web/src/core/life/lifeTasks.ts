import { CHRISTMAS_FESTIVAL, NEWYEAR_FESTIVAL, type LifeFestival } from './lifeTheatre';

/** 生活任务卡：语文常规 6 + 圣诞/元旦亲子各 1、数学/生物各 6，自创；亲子角标可选，不录音不拍照不定位。 */
export interface LifeTask {
  id: string;
  subject: string;
  title: string;
  task: string;
  /** 完成方式：点选结果选项（可选）或自评 */
  options?: string[];
  family?: boolean;
  festival?: LifeFestival;
  tip: string;
}

export const LIFE_TASKS: LifeTask[] = [
  { id: 'task-cn-note', subject: 'chinese', title: '留言条小达人', task: '给家人留一张留言条，写清谁、什么事、什么时候。', family: true, tip: '留言条三要素：称呼、事情、落款时间。' },
  { id: 'task-cn-thanks', subject: 'chinese', title: '一句谢谢', task: '今天对帮助过你的人说一句完整的谢谢，并说清谢什么。', options: ['我说啦，对方很开心', '我说了，有点害羞'], tip: '“谢谢你帮我…”比只说谢谢更真诚。' },
  { id: 'task-cn-sign', subject: 'chinese', title: '认招牌', task: '出门时认一认路边的招牌，读出三个店名。', options: ['读出了 3 个', '读出了 1–2 个'], tip: '生活里的汉字是最好的识字课本。' },
  { id: 'task-cn-story', subject: 'chinese', title: '讲个小故事', task: '把今天发生的一件小事，讲给家人听，讲清起因经过结果。', family: true, tip: '按“先…然后…最后…”的顺序讲。' },
  { id: 'task-cn-poem', subject: 'chinese', title: '诗句找景', task: '抬头看看天空或路边的树，想一句描写它的诗句。', options: ['想到了，念出来啦', '想到了半句'], tip: '诗句就在生活里，观察是第一步。' },
  { id: 'task-cn-word', subject: 'chinese', title: '新词收藏家', task: '今天学一个新词，用它造一个句子说给家人听。', family: true, tip: '用新词造句，记得最牢。' },
  { id: 'task-cn-christmas-star', subject: 'chinese', title: '今晚找一颗星星', task: '和家人一起到窗边或楼下，找一颗最亮的星星（阴天就找最亮的灯）；每人说一个新年小愿望，只说一个，说给星星听；回家把愿望写在纸星星上，挂在家里看得见的地方。', options: ['找到星星啦', '找到最亮的灯啦'], family: true, festival: CHRISTMAS_FESTIVAL, tip: '愿望只说一个最想要的；不拍照、不录音、不记录位置。' },
  { id: 'task-cn-newyear-letter', subject: 'chinese', title: '给明年的自己留一句话', task: '找一张纸，写下今年最想学会的一件事，再写这周能做的第一小步；和家人轮流读一读自己的那句，互相说一句“我陪你一起练”；把纸夹进常看的书里，年底再翻出来看看走了多远。', options: ['写好夹进书里啦', '写好啦，还没夹'], family: true, festival: NEWYEAR_FESTIVAL, tip: '写的内容只留在纸上，不输入 App；不拍照、不录音、不记录位置。' },
  { id: 'task-math-span', subject: 'math', title: '量一量餐桌', task: '用手拃量一量餐桌长边，大约有几拃？', options: ['5 拃以内', '6–10 拃', '10 拃以上'], tip: '拃是张开手掌拇指到中指的距离。' },
  { id: 'task-math-change', subject: 'math', title: '算算找零', task: '买一样东西时，先算一算应该找多少钱，再和大人核对。', family: true, tip: '付的钱减去价格，就是找零。' },
  { id: 'task-math-clock', subject: 'math', title: '认时钟', task: '看一看家里的钟，说出现在是几点几分。', options: ['说对啦', '差一点点'], tip: '短针看时，长针看分。' },
  { id: 'task-math-count', subject: 'math', title: '数台阶', task: '上楼时数一数一层楼有几级台阶。', options: ['10 级以内', '11–20 级', '20 级以上'], tip: '数数时一级一级点，不漏不重。' },
  { id: 'task-math-shape', subject: 'math', title: '找图形', task: '在家里找出圆形、方形、三角形各一个。', options: ['全找到啦', '找到两个'], tip: '钟表、书本、衣架都是图形。' },
  { id: 'task-math-time', subject: 'math', title: '安排半小时', task: '把半小时分成读书和运动两段，各安排几分钟？', family: true, tip: '30 分钟可以分成 20+10、15+15 等很多种。' },
  { id: 'task-bio-leaf', subject: 'biology', title: '数叶脉', task: '找一片落叶，数数它有几条主脉。', options: ['1 条主脉', '多条主脉'], tip: '叶脉负责输送水分和养料。' },
  { id: 'task-bio-sound', subject: 'biology', title: '听声音', task: '闭上眼睛听一分钟，数数听到了几种自然的声音。', options: ['1–2 种', '3 种以上'], tip: '鸟叫、风声、虫鸣都是自然的声音。' },
  { id: 'task-bio-shadow', subject: 'biology', title: '影子朋友', task: '在阳光下观察自己的影子，看看影子朝哪个方向。', options: ['朝东', '朝西', '朝北或朝南'], tip: '影子方向和太阳位置相反。' },
  { id: 'task-bio-plant', subject: 'biology', title: '照顾植物', task: '给家里的植物浇水，观察叶子有没有变化。', family: true, tip: '植物需要阳光、水和空气。' },
  { id: 'task-bio-teeth', subject: 'biology', title: '数牙齿', task: '照镜子数一数自己有几颗牙齿。', options: ['20 颗左右', '24 颗以上'], tip: '小朋友换牙期牙齿数量会变化。' },
  { id: 'task-bio-ant', subject: 'biology', title: '观察小蚂蚁', task: '在路边观察蚂蚁一分钟，它们在搬什么？', options: ['搬食物', '只是赶路'], tip: '观察时不要打扰小动物哦。' },
];
