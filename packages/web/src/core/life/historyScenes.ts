import type { LifeScene } from './lifeTheatre';

/** 历史穿越对话 6 个：分支对话树，两种温和结局（自创文案，史实为常识级）。 */
function branchScene(
  meta: Omit<LifeScene, 'start' | 'nodes'>,
  open: [string, string],
  paths: {
    a: { choice: string; reaction: string; speaker: string; text: string; ending: string };
    b: { choice: string; reaction: string; speaker: string; text: string; ending: string };
  },
  retryChoice: string,
  retryReaction: string,
): LifeScene {
  return {
    ...meta,
    start: 'n0',
    nodes: [
      {
        id: 'n0', speaker: open[0], text: open[1],
        choices: [
          { tier: 'best', text: paths.a.choice, reaction: paths.a.reaction, next: 'na' },
          { tier: 'ok', text: paths.b.choice, reaction: paths.b.reaction, next: 'nb' },
          { tier: 'retry', text: retryChoice, reaction: retryReaction },
        ],
      },
      {
        id: 'na', speaker: paths.a.speaker, text: paths.a.text,
        choices: [
          { tier: 'best', text: '原来如此，谢谢你告诉我！', reaction: '穿越之旅收获满满。', next: 'enda' },
          { tier: 'ok', text: '我记下来了。', reaction: '记下来就是收获。', next: 'enda' },
          { tier: 'retry', text: '这有什么了不起的。', reaction: '古人的智慧值得尊重哦。' },
        ],
      },
      {
        id: 'nb', speaker: paths.b.speaker, text: paths.b.text,
        choices: [
          { tier: 'best', text: '原来如此，谢谢你告诉我！', reaction: '穿越之旅收获满满。', next: 'endb' },
          { tier: 'ok', text: '我记下来了。', reaction: '记下来就是收获。', next: 'endb' },
          { tier: 'retry', text: '这有什么了不起的。', reaction: '古人的智慧值得尊重哦。' },
        ],
      },
      { id: 'enda', speaker: '星芽', text: paths.a.ending, ending: paths.a.ending },
      { id: 'endb', speaker: '星芽', text: paths.b.ending, ending: paths.b.ending },
    ],
  };
}

export const HISTORY_SCENES: LifeScene[] = [
  branchScene(
    { id: 'hi-paper', subject: 'history', title: '穿越：造纸作坊', band: 'mid', place: '东汉作坊', intro: '你来到东汉的造纸作坊，工匠正在忙碌。', goal: '了解造纸术', summary: '蔡伦改进造纸术，让纸变得便宜好用，知识传播更快了。' },
    ['工匠', '小客人，你知道我们用什么造纸吗？'],
    {
      a: { choice: '用树皮、麻头这些材料吗？', reaction: '工匠点头：你懂得真多！', speaker: '工匠', text: '蔡伦大人改进了方法，用便宜材料也能造出好纸。', ending: '你走的是“材料之路”：便宜的材料让纸走进千家万户。' },
      b: { choice: '造纸很难吧，要很多步骤？', reaction: '工匠说：步骤不少，但熟练了就不难。', speaker: '工匠', text: '浸泡、捣浆、抄纸、晾干，每一步都要耐心。', ending: '你走的是“工艺之路”：一张纸凝聚着许多道工序。' },
    },
    '纸不就是树上摘的吗？', '工匠笑了：纸是造出来的，可不是摘的。',
  ),
  branchScene(
    { id: 'hi-compass', subject: 'history', title: '穿越：航海船上', band: 'mid', place: '宋代海船', intro: '你登上宋代海船，船长正看着一个小勺子样的东西。', goal: '了解指南针', summary: '指南针帮助航海者辨别方向，中国航海走向远方。' },
    ['船长', '海上没有路标，我们靠什么辨方向？'],
    {
      a: { choice: '靠指南针，它总是指向南方。', reaction: '船长竖起大拇指。', speaker: '船长', text: '有了它，阴天夜里也不怕迷路。', ending: '你走的是“方向之路”：小小磁针，指引大海航程。' },
      b: { choice: '靠看星星和太阳吗？', reaction: '船长说：那也是办法，但阴天就难了。', speaker: '船长', text: '所以我们发明了指南针，不受天气影响。', ending: '你走的是“探索之路”：从看天到造工具，智慧在进步。' },
    },
    '靠运气漂到哪算哪。', '船长摇头：航海可不能靠运气。',
  ),
  branchScene(
    { id: 'hi-festival', subject: 'history', title: '穿越：古代春节', band: 'low', place: '古代小镇', intro: '春节到了，古人也在贴春联、放鞭炮。', goal: '了解春节习俗', summary: '贴春联、守岁、拜年，春节习俗代代相传。' },
    ['老奶奶', '孩子，过年了，你知道我们为什么贴红春联吗？'],
    {
      a: { choice: '红色喜庆，寄托美好愿望。', reaction: '老奶奶笑了：说得对！', speaker: '老奶奶', text: '春联上写着对新年的祝福呢。', ending: '你走的是“祝福之路”：红春联里藏着人们的愿望。' },
      b: { choice: '因为大家都这样贴呀。', reaction: '老奶奶说：习俗一代代传下来。', speaker: '老奶奶', text: '除夕守岁、初一拜年，都是老传统。', ending: '你走的是“传承之路”：习俗连接着过去和今天。' },
    },
    '贴着玩呗。', '老奶奶摇头：这可是有讲究的。',
  ),
  branchScene(
    { id: 'hi-print', subject: 'history', title: '穿越：印刷工坊', band: 'high', place: '宋代工坊', intro: '工匠把一个个小字块排进框里。', goal: '了解活字印刷', summary: '毕昇发明活字印刷，字块可重复使用，印书更快了。' },
    ['工匠', '你看，这些小字块有什么妙处？'],
    {
      a: { choice: '可以拆开重排，印不同的书。', reaction: '工匠赞道：正是活字的妙处！', speaker: '工匠', text: '毕昇发明了它，印书速度快多了。', ending: '你走的是“活字之路”：灵活组合，效率大增。' },
      b: { choice: '字块刻得真整齐。', reaction: '工匠说：整齐才能印得清楚。', speaker: '工匠', text: '排版、刷墨、覆纸，一页就印好了。', ending: '你走的是“印刷之路”：书从此走进更多人家。' },
    },
    '小木块有什么用。', '工匠说：这可是改变读书的大发明。',
  ),
  branchScene(
    { id: 'hi-silk', subject: 'history', title: '穿越：丝绸之路', band: 'high', place: '驿站', intro: '驼队在驿站休息，商人正整理货物。', goal: '了解丝绸之路', summary: '丝绸之路连接东西方，交流货物与文化。' },
    ['商人', '小客人，你知道我们把什么运到远方吗？'],
    {
      a: { choice: '丝绸、瓷器和茶叶。', reaction: '商人点头：这些在远方很受欢迎。', speaker: '商人', text: '我们也带回香料和宝石。', ending: '你走的是“贸易之路”：货物往来，互通有无。' },
      b: { choice: '路途这么远，不辛苦吗？', reaction: '商人说：辛苦，但值得。', speaker: '商人', text: '沿途的音乐、食物也互相影响。', ending: '你走的是“交流之路”：丝绸之路也传播文化。' },
    },
    '运石头去卖吗？', '商人笑了：石头可不值钱。',
  ),
  branchScene(
    { id: 'hi-clock', subject: 'history', title: '穿越：古代计时', band: 'junior', place: '观星台', intro: '没有钟表，古人怎样知道时间？', goal: '了解古代计时', summary: '日晷靠影子、漏刻靠滴水，古人用智慧计量时间。' },
    ['官员', '你知道我们用什么计时吗？'],
    {
      a: { choice: '日晷看影子的位置。', reaction: '官员点头：晴天很准。', speaker: '官员', text: '阴天和夜里，我们用漏刻滴水计时。', ending: '你走的是“日晷之路”：影子也能报时。' },
      b: { choice: '看太阳的位置？', reaction: '官员说：粗略可以，精确要靠仪器。', speaker: '官员', text: '日晷和漏刻配合，一天都能计时。', ending: '你走的是“漏刻之路”：滴水也能量时间。' },
    },
    '古人不用知道时间。', '官员摇头：农事和朝会都离不开时间。',
  ),
];
