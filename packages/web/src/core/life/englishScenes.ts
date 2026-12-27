import { CHRISTMAS_FESTIVAL, NEWYEAR_FESTIVAL, linearScene, type LifeScene } from './lifeTheatre';

/** 对话英语情景（自创）：常规 10 + 圣诞/元旦节日各 1；提示句中文对照，选项保持英文，点读英文。 */
export const ENGLISH_SCENES: LifeScene[] = [
  linearScene(
    { id: 'en-hello', subject: 'english', title: 'Say Hello', band: 'low', place: 'School gate', intro: '在校门口遇到新同学 Lucy。', goal: '用英语打招呼和自我介绍', summary: 'Hello! My name is… 是最常用的自我介绍开头。' },
    [
      ['Lucy', 'Hello! I am Lucy. What is your name?', [
        ['best', 'Hello, Lucy! My name is Xingya. Nice to meet you!', 'Lucy smiles: Nice to meet you too!'],
        ['ok', 'I am Xingya.', 'Lucy nods: Hi, Xingya.'],
        ['retry', '（转身走开）', 'Lucy looks sad: Oh… bye.'],
      ]],
      ['Lucy', 'How are you today?', [
        ['best', 'I am fine, thank you. And you?', 'Lucy says: I am great!'],
        ['ok', 'Fine.', 'Lucy smiles.'],
        ['retry', 'No.', 'Lucy is confused: No? Are you OK?'],
      ]],
      ['Lucy', 'Let us go to the classroom together!', [
        ['best', 'Great idea! Let us go.', 'You walk to the classroom together.'],
        ['ok', 'OK.', 'You walk together.'],
        ['retry', 'I do not want to.', 'Lucy walks away alone.'],
      ]],
    ],
    '你用英语完成了第一次自我介绍，Lucy 成了你的新朋友。',
  ),
  linearScene(
    { id: 'en-shop', subject: 'english', title: 'Buy an Apple', band: 'low', place: 'Fruit shop', intro: '你在水果店想买一个苹果。', goal: '用英语购物和问价', summary: 'How much is it? 问价格，Here you are. 递东西时说。' },
    [
      ['Shopkeeper', 'Good morning! Can I help you?', [
        ['best', 'Yes, please. I would like an apple.', 'The shopkeeper picks a red apple for you.'],
        ['ok', 'Apple.', 'The shopkeeper asks: One apple? OK.'],
        ['retry', '（拿起苹果就走）', 'The shopkeeper calls: Excuse me, please pay first!'],
      ]],
      ['Shopkeeper', 'Here you are. Anything else?', [
        ['best', 'No, thank you. How much is it?', 'The shopkeeper says: Three yuan.'],
        ['ok', 'How much?', 'The shopkeeper says: Three yuan.'],
        ['retry', '（不说话，盯着苹果）', 'The shopkeeper waits: It is three yuan.'],
      ]],
      ['Shopkeeper', 'Thank you! Come again.', [
        ['best', 'Thank you. Goodbye!', 'The shopkeeper waves goodbye.'],
        ['ok', 'Bye.', 'You leave the shop happily.'],
        ['retry', '（头也不回地走）', 'The shopkeeper shrugs.'],
      ]],
    ],
    '你独立完成了一次英语购物，真能干。',
  ),
  linearScene(
    { id: 'en-weather', subject: 'english', title: 'Talk about Weather', band: 'low', place: 'Park', intro: '在公园遇到朋友，聊聊今天的天气。', goal: '用英语谈论天气', summary: 'It is sunny / rainy / windy. 是谈论天气的基本句型。' },
    [
      ['Tom', 'Look at the sky! How is the weather today?', [
        ['best', 'It is sunny and warm today.', 'Tom says: Perfect for playing outside!'],
        ['ok', 'Sunny.', 'Tom nods: Yes, very sunny.'],
        ['retry', 'It is a cat.', 'Tom laughs: A cat? Really?'],
      ]],
      ['Tom', 'Do you like sunny days?', [
        ['best', 'Yes, I do. I can ride my bike.', 'Tom says: Me too!'],
        ['ok', 'Yes.', 'Tom smiles.'],
        ['retry', 'I like homework.', 'Tom is confused: That is not weather.'],
      ]],
      ['Tom', 'It may rain tomorrow. Do not forget your umbrella.', [
        ['best', 'Thank you for telling me!', 'Tom waves: See you tomorrow!'],
        ['ok', 'OK.', 'You remember to take an umbrella.'],
        ['retry', 'Rain is blue.', 'Tom shakes his head with a smile.'],
      ]],
    ],
    '你已经能用英语聊天气了，下次试试介绍四季。',
  ),
  linearScene(
    { id: 'en-way', subject: 'english', title: 'Ask the Way', band: 'mid', place: 'Street', intro: '你想去图书馆，但不知道怎么走。', goal: '用英语问路和指路', summary: 'Excuse me, where is…? 问路，Go straight and turn left. 指路。' },
    [
      ['You', '（想问路，先怎么开口？）', [
        ['best', 'Excuse me, where is the library?', 'A lady stops: Sure, I can tell you.'],
        ['ok', 'Library?', 'The lady asks: Do you want the library?'],
        ['retry', '（拉住路人的袖子）', 'The lady steps back: Oh! Please ask politely.'],
      ]],
      ['Lady', 'Go straight and turn left at the bank.', [
        ['best', 'Go straight and turn left. Got it, thank you!', 'The lady smiles: You are welcome.'],
        ['ok', 'OK, thank you.', 'The lady nods.'],
        ['retry', 'Turn right at the bank, right?', 'The lady shakes her head: No, turn left.'],
      ]],
      ['Lady', 'It is next to the park. You cannot miss it.', [
        ['best', 'Next to the park. Thanks a lot!', 'You find the library easily.'],
        ['ok', 'Thank you.', 'You walk to the library.'],
        ['retry', '（朝反方向走去）', 'The lady calls: Hey, this way!'],
      ]],
    ],
    '问路三步：Excuse me 开头、听清方向、道谢收尾。',
  ),
  linearScene(
    { id: 'en-school', subject: 'english', title: 'At School', band: 'mid', place: 'Classroom', intro: '英语课上，老师请你回答问题。', goal: '课堂英语表达', summary: 'May I…? 请求许可，I do not understand. 表达没听懂。' },
    [
      ['Teacher', 'Who can read this sentence?', [
        ['best', 'Let me try, please.', 'The teacher smiles: Great, go ahead.'],
        ['ok', 'Me.', 'The teacher says: OK, please read.'],
        ['retry', '（把头埋进书里）', 'The teacher waits kindly.'],
      ]],
      ['Teacher', 'Well done! Do you understand the story?', [
        ['best', 'Yes, I do. It is about a brave bird.', 'The teacher nods: Exactly!'],
        ['ok', 'Yes.', 'The teacher smiles.'],
        ['retry', 'Story is a bird fly fly.', 'The teacher helps: A brave bird flies. Say it with me.'],
      ]],
      ['Teacher', 'Class is over. See you tomorrow!', [
        ['best', 'See you tomorrow, Miss Wang!', 'The teacher waves goodbye.'],
        ['ok', 'Bye!', 'You pack your bag.'],
        ['retry', '（冲出教室）', 'The teacher calls: Walk, do not run!'],
      ]],
    ],
    '课堂上主动举手、用完整句回答，英语进步最快。',
  ),
  linearScene(
    { id: 'en-family', subject: 'english', title: 'My Family', band: 'mid', place: 'Home', intro: 'Lucy 来你家做客，介绍你的家人。', goal: '介绍家人和职业', summary: 'This is my mother. She is a doctor. 介绍家人用 This is…。' },
    [
      ['Lucy', 'Your home is so warm! Who is this?', [
        ['best', 'This is my mother. She is a doctor.', 'Lucy says: Nice to meet you!'],
        ['ok', 'My mother.', 'Lucy smiles: Hello!'],
        ['retry', 'She is a table.', 'Lucy laughs: A table? No way!'],
      ]],
      ['Lucy', 'Do you have a brother or a sister?', [
        ['best', 'I have a little sister. She is five.', 'Lucy says: She is so cute!'],
        ['ok', 'A sister.', 'Lucy nods.'],
        ['retry', 'I have a dog brother.', 'Lucy is confused: A dog?'],
      ]],
      ['Lucy', 'Thank you for inviting me today.', [
        ['best', 'You are welcome. Come again soon!', 'Lucy waves goodbye happily.'],
        ['ok', 'OK, bye.', 'Lucy leaves with a smile.'],
        ['retry', '（关上门）', 'Lucy stands outside, surprised.'],
      ]],
    ],
    '介绍家人时说清关系和年龄，客人一下子就记住了。',
  ),
  linearScene(
    { id: 'en-restaurant', subject: 'english', title: 'Order Food', band: 'high', place: 'Restaurant', intro: '在餐厅点餐，你想吃面条和果汁。', goal: '餐厅点餐表达', summary: 'I would like… 是点餐最礼貌的说法。' },
    [
      ['Waiter', 'Good evening. Are you ready to order?', [
        ['best', 'Yes, I would like noodles and orange juice, please.', 'The waiter writes it down: Sure.'],
        ['ok', 'Noodles and juice.', 'The waiter asks: Anything else?'],
        ['retry', '（敲桌子）', 'The waiter waits patiently: Please tell me your order.'],
      ]],
      ['Waiter', 'Would you like anything else?', [
        ['best', 'No, thank you. That is all.', 'The waiter nods: Your food will come soon.'],
        ['ok', 'No.', 'The waiter leaves.'],
        ['retry', 'Yes, no, maybe.', 'The waiter is confused: So… yes or no?'],
      ]],
      ['Waiter', 'Here is your food. Enjoy your meal!', [
        ['best', 'Thank you, it looks delicious!', 'The waiter smiles: Enjoy!'],
        ['ok', 'Thanks.', 'You start eating.'],
        ['retry', '（大口吃，不说话）', 'The waiter walks away quietly.'],
      ]],
    ],
    '点餐用 I would like… please，礼貌又清楚。',
  ),
  linearScene(
    { id: 'en-hobby', subject: 'english', title: 'Talk about Hobbies', band: 'high', place: 'Club', intro: '社团活动上和新朋友聊爱好。', goal: '谈论爱好和频率', summary: 'I like… / I often… 谈爱好和频率。' },
    [
      ['Amy', 'What do you like doing after school?', [
        ['best', 'I like drawing. I often draw stars and planets.', 'Amy says: Cool! I like drawing too.'],
        ['ok', 'Drawing.', 'Amy nods: Nice.'],
        ['retry', 'I like sleep in class.', 'Amy laughs: In class? Really?'],
      ]],
      ['Amy', 'How often do you draw?', [
        ['best', 'Almost every day, after finishing my homework.', 'Amy says: No wonder you draw so well.'],
        ['ok', 'Every day.', 'Amy smiles.'],
        ['retry', 'Yesterday tomorrow.', 'Amy is confused: Yesterday or tomorrow?'],
      ]],
      ['Amy', 'Let us draw together this weekend!', [
        ['best', 'Sounds great! See you on Saturday.', 'Amy cheers: Deal!'],
        ['ok', 'OK.', 'You make a plan.'],
        ['retry', 'Maybe never.', 'Amy looks disappointed.'],
      ]],
    ],
    '爱好加频率，聊天内容一下子丰富起来。',
  ),
  linearScene(
    { id: 'en-help', subject: 'english', title: 'Offer Help', band: 'junior', place: 'Bus stop', intro: '一位老人提着重袋子站在公交站。', goal: '主动提供帮助的表达', summary: 'May I help you? / Let me help you. 主动帮忙的礼貌表达。' },
    [
      ['You', '（老人提着重袋子，你想帮忙）', [
        ['best', 'Excuse me, may I help you with your bag?', 'The old man smiles: Thank you, dear.'],
        ['ok', 'I help you.', 'The old man nods: Thank you.'],
        ['retry', '（直接抢过袋子）', 'The old man is startled: Oh! Please ask first.'],
      ]],
      ['Old man', 'You are very kind. I am going to the hospital.', [
        ['best', 'The bus to the hospital stops here. Let me wait with you.', 'The old man says: How thoughtful!'],
        ['ok', 'OK, wait here.', 'You wait together.'],
        ['retry', 'Hospital is far, good luck.', 'The old man looks worried.'],
      ]],
      ['Old man', 'The bus is coming. Thank you so much!', [
        ['best', 'You are welcome. Take care!', 'The old man waves from the bus.'],
        ['ok', 'Bye!', 'The bus drives away.'],
        ['retry', '（转身离开）', 'The old man still wants to say thanks.'],
      ]],
    ],
    '帮忙先询问、再行动，体贴又得体。',
  ),
  linearScene(
    { id: 'en-plan', subject: 'english', title: 'Make a Plan', band: 'junior', place: 'Library', intro: '和同学商量周末的学习计划。', goal: '商量计划和建议', summary: 'Shall we…? / How about…? 提建议的常用句型。' },
    [
      ['Ben', 'Shall we study together this weekend?', [
        ['best', 'Good idea. How about Saturday morning at the library?', 'Ben says: Perfect.'],
        ['ok', 'OK, Saturday.', 'Ben nods.'],
        ['retry', 'Study is boring, no.', 'Ben sighs: Then I will study alone.'],
      ]],
      ['Ben', 'What shall we review first?', [
        ['best', 'Let us start with English words, then do maths.', 'Ben agrees: A clear plan!'],
        ['ok', 'English first.', 'Ben writes it down.'],
        ['retry', 'Everything at once!', 'Ben laughs: That is impossible.'],
      ]],
      ['Ben', 'See you at nine on Saturday!', [
        ['best', 'See you then. Do not forget your notebook!', 'Ben waves: I will not!'],
        ['ok', 'See you.', 'You both go home.'],
        ['retry', 'Maybe I will sleep late.', 'Ben shakes his head with a smile.'],
      ]],
    ],
    '商量计划用 Shall we / How about，约定时间地点更具体。',
  ),

  linearScene(
    {
      id: 'en-merry-christmas', subject: 'english', title: 'Merry Christmas!', band: 'low', place: 'At school',
      intro: '在学校，米娅看见一棵圣诞树。',
      goal: '用英语送圣诞祝福、感谢礼物',
      summary: 'You shared the Christmas cheer!（你把圣诞的快乐分享出去了！）',
      festival: CHRISTMAS_FESTIVAL,
    },
    [
      ['Mia', 'Wow, what a big tree!', [
        ['best', 'Merry Christmas, Mia! Do you like the star on top?', "Mia says: Yes! It's so shiny."],
        ['ok', 'Hi, Mia.', 'Mia says: Hi! Merry Christmas!'],
        ['retry', "Don't touch my tree.", 'Mia says: Oh... sorry.（节日里先送祝福，更友好。）'],
      ]],
      ['Mia', 'I made a card for you.', [
        ['best', 'Thank you! I made one for you too.', "Mia says: Really? Let's open them together!"],
        ['ok', 'Thank you, Mia.', "Mia says: You're welcome."],
        ['retry', 'Is there a toy inside?', 'Mia says: No, just my drawing...（先谢谢对方的心意，再好奇也不迟。）'],
      ]],
    ],
    'You shared the Christmas cheer!（你把圣诞的快乐分享出去了！）',
  ),
  linearScene(
    {
      id: 'en-happy-new-year', subject: 'english', title: 'Happy New Year!', band: 'low', place: 'At school',
      intro: '1 月 1 日，米娅带了一本新笔记本到学校。',
      goal: '用英语送新年祝福、鼓励朋友的小目标',
      summary: 'You started the new year with kind words!（你用好听的话开启了新的一年！）',
      festival: NEWYEAR_FESTIVAL,
    },
    [
      ['Mia', 'Happy New Year! Look at my new notebook.', [
        ['best', 'Happy New Year, Mia! What will you write on the first page?', 'Mia says: My plan for this year!'],
        ['ok', 'Happy New Year!', 'Mia says: Thank you! Same to you.'],
        ['retry', 'Give it to me. I want it.', "Mia says: Oh... it's mine.（先送祝福、再好奇，别直接要别人的东西。）"],
      ]],
      ['Mia', 'I want to read ten books this year.', [
        ['best', 'Great plan! I will practise maths every week.', "Mia says: Let's cheer for each other!"],
        ['ok', 'Wow, ten books!', 'Mia says: One book at a time.'],
        ['retry', "That's too hard. You can't do it.", 'Mia says: I can try...（朋友说目标时，先鼓励，再一起想小步子。）'],
      ]],
    ],
    'You started the new year with kind words!（你用好听的话开启了新的一年！）',
  ),
];

/** 对话中文对照（提示句意，帮助理解；选项保持英文练习）。 */
const PROMPT_ALT: Record<string, string> = {
  'Hello! I am Lucy. What is your name?': '你好！我是 Lucy。你叫什么名字？',
  'How are you today?': '你今天好吗？',
  'Let us go to the classroom together!': '我们一起去教室吧！',
  'Good morning! Can I help you?': '早上好！需要帮忙吗？',
  'Here you are. Anything else?': '给你。还需要别的吗？',
  'Thank you! Come again.': '谢谢！欢迎再来。',
  'Look at the sky! How is the weather today?': '看天空！今天天气怎么样？',
  'Do you like sunny days?': '你喜欢晴天吗？',
  'It may rain tomorrow. Do not forget your umbrella.': '明天可能下雨，别忘了带伞。',
  '（想问路，先怎么开口？）': '想问路，先怎么开口？',
  'Go straight and turn left at the bank.': '直走，在银行处左转。',
  'It is next to the park. You cannot miss it.': '它在公园旁边，很好找。',
  'Who can read this sentence?': '谁来读这个句子？',
  'Well done! Do you understand the story?': '很好！你理解这个故事吗？',
  'Class is over. See you tomorrow!': '下课了，明天见！',
  'Your home is so warm! Who is this?': '你家真温馨！这是谁？',
  'Do you have a brother or a sister?': '你有兄弟姐妹吗？',
  'Thank you for inviting me today.': '谢谢你今天邀请我。',
  'Good evening. Are you ready to order?': '晚上好，准备好点餐了吗？',
  'Would you like anything else?': '还需要别的吗？',
  'Here is your food. Enjoy your meal!': '这是你的餐，请慢用！',
  'What do you like doing after school?': '放学后你喜欢做什么？',
  'How often do you draw?': '你多久画一次画？',
  'Let us draw together this weekend!': '这周末我们一起画画吧！',
  '（老人提着重袋子，你想帮忙）': '老人提着重袋子，你想帮忙。',
  'You are very kind. I am going to the hospital.': '你真好心。我要去医院。',
  'The bus is coming. Thank you so much!': '公交车来了，太感谢你了！',
  'Shall we study together this weekend?': '这周末我们一起学习好吗？',
  'What shall we review first?': '我们先复习什么？',
  'See you at nine on Saturday!': '周六九点见！',
  'Wow, what a big tree!': '哇，好大一棵树！',
  'I made a card for you.': '我给你做了一张卡片。',
  'Happy New Year! Look at my new notebook.': '新年快乐！看我的新笔记本。',
  'I want to read ten books this year.': '我今年想读十本书。',
};
for (const scene of ENGLISH_SCENES) {
  for (const node of scene.nodes) {
    if (PROMPT_ALT[node.text]) node.alt = PROMPT_ALT[node.text];
  }
}
