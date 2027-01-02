'use strict';
/* Все числа игры собраны здесь. Единицы расстояния — тайлы, времени — секунды. */
const BALANCE_CONFIG = {
  map:{w:304,h:272,tile:32,hex:4},
  limits:{unitsPerSide:60,projectiles:140,effects:260,footprints:200,snowflakes:110,chunks:64,fieldsPerStep:1},
  sim:{step:0.05,aiEvery:1.5,autosave:10,dayLength:180},
  start:{money:900},
  sellRefund:0.6,
  /* переговоры и дружба */
  parley:{friendAt:50,breakAt:30,gainMax:8,lossMax:12,gainCool:30,holdTime:180,pledgeTime:180,peaceWin:180},
  /* кампания: шесть миссий подряд и именные герои, которые переходят из боя в бой */
  campaign:{
    hero:{max:6,start:[['rifle','sharp'],['ski','swift']],hp:1.6,dmg:1.2,perRank:.06,promoteXp:2,winXp:2,leadRadius:4,
      traits:{sharp:{name:'Меткий стрелок',desc:'дальность +20%',range:1.2},tough:{name:'Живучий',desc:'урон по нему −25%',armor:.75},
        leader:{name:'Вдохновитель',desc:'пехота рядом быстрее и бьёт сильнее',lead:1},swift:{name:'Быстрые ноги',desc:'скорость +25%',speed:1.25},striker:{name:'Удар',desc:'урон +25%',dmg:1.25}},
      names:{ru:['Иван Морозов','Анна Снегирёва','Пётр Вьюгин','Степан Наст','Мария Зимина','Кузьма Буранов','Фёдор Метель','Ольга Инеева','Григорий Торос','Павел Студёный','Нина Полозова','Егор Сугробов'],
        de:['Курт Винтер','Ганс Фрост','Эрика Шнее','Отто Штурм','Фриц Айс','Марта Кальт','Вернер Беккер','Лиза Норд','Карл Хагель','Юрген Рейф','Хильда Вальд','Эрнст Берг'],
        fr:['Жан Дюбуа','Мари Лаваль','Пьер Марсо','Люк Нивер','Клер Фонтен','Анри Бланшар','Поль Живр','Софи Монтень','Арман Роше','Луиза Бель','Гастон Мерсье','Рене Дюваль'],
        us:['Джек Миллер','Сара Коул','Том Фрост','Билл Паркер','Энн Уокер','Гарри Сноу','Фрэнк Дойл','Кейт Морган','Сэм Хейз','Рой Бейкер','Люси Грант','Дэн Уинтерс']}},
    missions:[
      {id:'snow',name:'Первый снег',map:'plain',seed:7,phases:{recon:240,prepare:60},goal:{type:'sites',n:5,hold:30},
        story:'Зима пришла раньше врага. Займите окрестные поселения, пока соседи не опомнились.'},
      {id:'bridges',name:'Переправы',map:'river',seed:21,phases:{recon:150,prepare:150},goal:{type:'kind',kinds:['bridge'],n:2,hold:60},
        story:'Без мостов армия стоит. Возьмите две переправы и удержите их.'},
      {id:'city',name:'Оборона руин',map:'city',seed:12,phases:{recon:90,prepare:240},goal:{type:'survive',t:480},
        story:'Разведка докладывает о наступлении с двух сторон. Штаб должен выстоять.'},
      {id:'rail',name:'Железный узел',map:'rail',seed:33,phases:{recon:150,prepare:150},goal:{type:'kind',kinds:['factory','mine'],n:3,hold:90},
        story:'Заводы и рудники кормят фронт. Захватите три и не отдавайте.'},
      {id:'pass',name:'Перевал',map:'mountains',seed:5,phases:{recon:90,prepare:180},goal:{type:'kills',n:35},
        story:'В горах узкие дороги. Встретьте врага на перевале и разбейте его передовые части.'},
      {id:'final',name:'Последний штурм',map:'taiga',seed:44,phases:{recon:180,prepare:300},goal:{type:'hq',n:1},
        story:'Пора заканчивать войну. Разрушьте вражеский штаб.'}
    ]
  },
  upgrade:{costGrowth:1.15,growthPerLevel:0.10,growthPower:0.85,softK:0.06,rateMax:1.0,rangeMax:0.35},
  /* Рост противника по дням и кампаниям: экспонента с потолком */
  enemy:{hpPerDay:1.077,hpCap:2.2,dmgPerDay:1.046,dmgCap:1.6,perCampaign:1.2},
  /* цепочки развития: ступень 2 и 3. cost — множитель базовой цены, wood — дерево, time — секунды перестройки,
     tech — нужное открытие, eng — для начала нужен сапёр рядом, make — множитель добычи, hp — множитель прочности */
  exchange:{lot:100,rates:[null,{buy:150,sell:70},{buy:115,sell:95}]},
  /* ступени блокпоста: индекс = уровень поста − 1 */
  posts:[
    {name:'Блокпост',range:0,gives:'тормозит и обстреливает врага, берёт сбор'},
    {name:'Укрепрайон',cost:130,wood:90,time:25,tech:'bld2',range:1.5,supply:11,gives:'сильнее и дальше бьёт, склад: снабжает войска вокруг'},
    {name:'Крепость',cost:270,wood:200,time:40,tech:'bld5',eng:true,range:3,supply:14,guns:2,repair:.015,gives:'два ствола, чинит своих рядом, не пропускает врага даже в режиме досмотра'},
    {name:'Форт',cost:400,wood:280,time:55,tech:'bld5',eng:true,range:4,supply:18,guns:3,repair:.02,aa:18,gives:'три ствола и своя зенитка против самолётов'},
    {name:'Цитадель',cost:580,wood:400,time:75,tech:'bld5',eng:true,range:5,supply:26,guns:4,repair:.03,aa:30,hold:1,gives:'четыре ствола, сильная зенитка; гарнизон рядом не слабеет в окружении'}
  ],
  chains:{
    airfield:[
      {name:'Аэродром',hp:1,gives:'самолёты и дозаправка'},
      {name:'Авиабаза',hp:1.25,cost:1.2,wood:150,time:35,tech:'air2',fuel:.25,pump:1,airHeal:.03,gives:'баки самолётов +25%, заправка вдвое быстрее, ремонт на стоянке'},
      {name:'Авиацентр',hp:1.5,cost:2,wood:280,time:50,tech:'air4',eng:true,fuel:.4,pump:1.5,airHeal:.05,airSight:.3,dropPlus:['rifle','mg','at'],dropCool:.3,gives:'баки +40%, обзор самолётов +30%, большой десант: +3 бойца и перезарядка на 30% быстрее'},
      {name:'Реактивная база',hp:1.75,cost:3,wood:380,time:60,tech:'air4',eng:true,fuel:.6,pump:2,airHeal:.07,airSight:.4,dropPlus:['rifle','mg','at'],dropCool:.35,airDmg:.25,gives:'перехватчики: урон по самолётам +25%, баки +60%, заправка втрое быстрее'},
      {name:'Стратегическая база',hp:2.2,cost:4.5,wood:520,time:80,tech:'air4',eng:true,fuel:1,pump:2.5,airHeal:.08,airSight:.5,dropPlus:['rifle','mg','at'],dropCool:.4,airDmg:.25,bombX:.35,gives:'дальние бомбардировки: урон авиации по наземным целям +35%, баки вдвое больше'}
    ],
    port:[
      {name:'Ледовый порт',hp:1,gives:'флот, припасы и снабжение'},
      {name:'Морская база',hp:1.25,cost:2,wood:150,time:35,tech:'sea2',shipHeal:.02,waterR:16,gives:'чинит корабли рядом, снабжает войска по воде вокруг'},
      {name:'Адмиралтейство',hp:1.5,cost:3.5,wood:300,time:50,tech:'sea4',eng:true,shipHeal:.035,waterR:24,upShip:.2,ships:true,navy:6,gives:'тяжёлые корабли без уровня порта, новые корабли +20% прочности, морской десант вмещает больше'},
      {name:'Военный порт',hp:1.75,cost:5,wood:420,time:60,tech:'sea4',eng:true,shipHeal:.04,waterR:26,upShip:.25,ships:true,navy:8,gun:{dmg:45,rate:.5,range:11,w:'gun'},gives:'береговая батарея бьёт врага на 11 клеток, флот больше, корабли +25% прочности'},
      {name:'Верфь',hp:2.2,cost:7,wood:600,time:80,tech:'sea4',eng:true,shipHeal:.06,waterR:30,upShip:.4,ships:true,navy:12,gun:{dmg:70,rate:.6,range:13,w:'gun'},gives:'новые корабли +40% прочности, быстрый ремонт, тяжёлая батарея на 13 клеток'}
    ],
    school:[
      {name:'Школа',hp:1,sciX:1,gives:'немного науки'},
      {name:'Училище',hp:1.25,cost:2,wood:90,time:30,tech:'inf1',sciX:1.7,xp:1,gives:'науки в 1,7 раза больше, новые бойцы и техника получают +1 опыта'},
      {name:'Университет',hp:1.5,cost:3.5,wood:200,time:45,tech:'eco3',eng:true,sciX:2.5,xp:2,lead:.5,gives:'науки в 2,5 раза больше, +2 опыта новичкам, командиры: радиус офицеров +50%'},
      {name:'Институт',hp:1.75,cost:5,wood:300,time:55,tech:'eco4',eng:true,sciX:3.2,xp:3,lead:.75,gives:'науки в 3,2 раза больше, новички +3 опыта, радиус офицеров +75%'},
      {name:'Академия штаба',hp:2,cost:7,wood:420,time:75,tech:'eco4',eng:true,sciX:4,xp:4,lead:1,steps:8,gives:'науки в 4 раза больше, радиус офицеров вдвое, цепочка приказов длиннее: 16 шагов'}
    ],
    lab:[
      {name:'НИИ',hp:1,sciX:1,gives:'наука'},
      {name:'Научный центр',hp:1.25,cost:2,wood:120,time:35,tech:'eco2',sciX:1.5,gives:'науки в 1,5 раза больше'},
      {name:'Академия наук',hp:1.5,cost:4,wood:260,time:50,tech:'eco4',eng:true,sciX:2.2,gives:'науки в 2,2 раза больше, открывает ветку «Академия» в дереве технологий'},
      {name:'Ракетный институт',hp:1.75,cost:6,wood:360,time:60,tech:'eco4',eng:true,sciX:3,money:1.5,gives:'науки в 3 раза больше, патенты +1,5 припаса/с; база для ракетной программы (этап 11.8)'},
      {name:'Наукоград',hp:2,cost:9,wood:520,time:80,tech:'log4',eng:true,sciX:4,money:3,gives:'науки в 4 раза больше, патенты +3 припаса/с'}
    ],
    barracks:[
      {name:'Ледяные казармы',hp:1,gives:'набор пехоты'},
      {name:'Военный городок',hp:1.25,cost:2,wood:100,time:30,tech:'inf1',train:.2,cap:4,gives:'пехота набирается на 20% быстрее, лимит войск +4'},
      {name:'Военная академия',hp:1.5,cost:4,wood:220,time:45,tech:'inf4',eng:true,train:.4,cap:8,xp:2,gives:'набор быстрее на 40%, лимит +8, новая пехота выходит опытной'},
      {name:'Гвардейская школа',hp:1.75,cost:5,wood:320,time:55,tech:'inf4',eng:true,train:.5,cap:10,xp:3,slots:2,gives:'два бойца набираются одновременно, набор быстрее на 50%, лимит +10'},
      {name:'Центр элиты',hp:2.2,cost:7,wood:460,time:75,tech:'inf4',eng:true,train:.6,cap:12,xp:5,slots:2,guard:.2,gives:'элитная пехота: +20% прочности и +5 опыта, два набора сразу, лимит +12'}
    ],
    ammo:[
      {name:'Оружейный склад',hp:1,armsX:1,gives:'урон пехоты и башен'},
      {name:'Арсенал',hp:1.25,cost:1.8,wood:110,time:30,tech:'eco2',armsX:1.5,armsCap:.06,gives:'боеприпасы: прибавка к урону в 1,5 раза больше, предел выше'},
      {name:'Военный комбинат',hp:1.5,cost:3,wood:220,time:45,tech:'eco3',eng:true,armsX:2,armsCap:.12,vehArms:.08,heavy:true,gives:'прибавка вдвое больше, урон техники +8%, тяжёлые танки с завода ур. 2'},
      {name:'Пороховой завод',hp:1.75,cost:4.5,wood:320,time:55,tech:'eco4',eng:true,armsX:2.4,armsCap:.16,vehArms:.1,heavy:true,shellCap:6,gives:'артиллерия берёт на 6 снарядов больше, прибавка к урону и предел выше'},
      {name:'Ракетный арсенал',hp:2.2,cost:6.5,wood:460,time:75,tech:'log4',eng:true,armsX:3,armsCap:.22,vehArms:.14,heavy:true,shellCap:10,gives:'+10 снарядов артиллерии, урон техники +14%; склад боеголовок для ракет (этап 11.8)'}
    ],
    repair:[
      {name:'Ремонтная мастерская',hp:1,fixX:1,reach:1,gives:'чинит технику рядом'},
      {name:'Ремонтный завод',hp:1.25,cost:1.8,wood:100,time:30,tech:'veh2b',fixX:1.7,reach:1.3,field:.004,gives:'ремонт быстрее в 1,7 раза и дальше; полевой ремонт: техника вне боя чинится везде'},
      {name:'Ремонтный комплекс',hp:1.5,cost:3,wood:200,time:45,tech:'eco3',eng:true,fixX:2.5,reach:1.6,field:.006,upHp:.12,gives:'ремонт в 2,5 раза быстрее; модернизация: техника, заехавшая в зону, навсегда получает +12% прочности'},
      {name:'Танковый центр',hp:1.75,cost:4.5,wood:300,time:55,tech:'eco4',eng:true,fixX:3.2,reach:1.9,field:.008,upHp:.16,trophyX:2,gives:'техника из обломков приносит вдвое больше, ремонт в 3,2 раза быстрее, модернизация +16%'},
      {name:'Опытное производство',hp:2.2,cost:6.5,wood:440,time:75,tech:'log4',eng:true,fixX:4,reach:2.2,field:.01,upHp:.25,trophyX:2.5,gives:'особая модификация: техника в зоне получает +25% прочности, трофеи в 2,5 раза дороже'}
    ],
    hospital:[
      {name:'Полевой госпиталь',hp:1,healX:1,reach:1,gives:'лечит раненых рядом'},
      {name:'Лазарет',hp:1.25,cost:2,wood:90,time:25,tech:'inf2',healX:1.6,reach:1.3,save:.25,saveR:18,gives:'лечит быстрее и дальше; 25% павших поблизости бойцов возвращаются из лазарета'},
      {name:'Медицинский центр',hp:1.5,cost:3.5,wood:200,time:40,tech:'inf3',eng:true,healX:2.4,reach:1.6,save:.45,saveR:36,vet:1,gives:'лечит в 2,4 раза быстрее; возвращаются 45% павших и набираются опыта'},
      {name:'Эвакоцентр',hp:1.75,cost:5,wood:300,time:55,tech:'inf3',eng:true,healX:3.2,reach:1.9,save:.6,saveR:80,vet:1,gives:'санитарные поезда: возвращаются 60% павших в 80 клетках'},
      {name:'Военно-медицинская академия',hp:2.2,cost:7,wood:440,time:75,tech:'log4',eng:true,healX:4,reach:2.2,save:.7,saveR:9999,vet:2,noFlu:1,gives:'возвращаются 70% павших по всей карте, эпидемия не действует'}
    ],
    warehouse:[
      {name:'Снежный склад',hp:1,gives:'снабжение и зона стройки'},
      {name:'Логистический центр',hp:1.25,cost:2,wood:100,time:25,tech:'log1',stock:1.5,reach:1.3,trucks:2,gives:'запас снабжения в 1,5 раза больше, радиус +30%, ещё 2 грузовика'},
      {name:'Логистический хаб',hp:1.5,cost:3.5,wood:220,time:40,tech:'log4',eng:true,stock:2.2,reach:1.6,trucks:4,truckSpeed:.25,freq:.2,gives:'запас в 2,2 раза больше, радиус +60%, ещё 4 грузовика, конвои быстрее на 25% и выходят на 20% чаще'},
      {name:'Подземный склад',hp:3,cost:5.5,wood:320,time:55,tech:'eco4',eng:true,stock:2.8,reach:1.8,trucks:5,truckSpeed:.3,freq:.25,gives:'прочность втрое выше обычной: переживает обстрел; запас в 2,8 раза, ещё 5 грузовиков'},
      {name:'Стратегический резерв',hp:3.5,cost:8,wood:460,time:75,tech:'log4',eng:true,stock:3.5,reach:2,trucks:6,truckSpeed:.35,freq:.3,reserve:1,gives:'запас в 3,5 раза, радиус вдвое шире; окружённые войска получают снабжение из резерва и не слабеют без боеприпасов'}
    ],
    market:[
      {name:'Рынок',hp:1,inc:1,gives:'припасы'},
      {name:'Торговый центр',hp:1.25,cost:2,wood:80,time:25,tech:'eco1',inc:1.7,xch:1,gives:'припасов в 1,7 раза больше, обмен ресурсов'},
      {name:'Биржа',hp:1.5,cost:4,wood:180,time:40,tech:'eco4',eng:true,inc:2.5,xch:2,deal:.3,gives:'припасов в 2,5 раза больше, выгодный курс обмена, сделки с командирами дешевле на 30%'},
      {name:'Банк',hp:1.75,cost:6,wood:280,time:55,tech:'eco4',eng:true,inc:3.2,xch:2,deal:.35,credit:.4,gives:'припасов в 3,2 раза больше, проценты по кредитам ниже на 40%'},
      {name:'Центробанк',hp:2,cost:9,wood:420,time:75,tech:'log4',eng:true,inc:4,xch:2,deal:.4,credit:.6,bonds:5,gives:'припасов в 4 раза больше, проценты ниже на 60%; во время войны военные облигации дают ещё +5 припаса/с'}
    ],
    house:[
      {name:'Тёплый дом',hp:1,popx:1,gives:'+5 к лимиту войск, производство быстрее'},
      {name:'Жилой квартал',hp:1.25,cost:2,wood:90,time:25,tech:'eco2b',popx:1.6,tax:1,gives:'+8 к лимиту войск, налоги +1 припас/с'},
      {name:'Город',hp:1.5,cost:4,wood:200,time:45,tech:'eco3',eng:true,popx:2.4,tax:2.5,speed:.15,gives:'+12 к лимиту, налоги +2,5 припаса/с, строители: стройка быстрее на 15%'},
      {name:'Микрорайон с убежищами',hp:2.5,cost:6,wood:300,time:55,tech:'eco4',eng:true,popx:3,tax:4,speed:.2,shelter:.015,gives:'+15 к лимиту, налоги +4, убежища: пехота рядом восстанавливает здоровье'},
      {name:'Мегаполис',hp:3,cost:9,wood:450,time:75,tech:'log4',eng:true,popx:3.6,tax:6,speed:.25,shelter:.02,militia:3,gives:'+18 к лимиту, налоги +6; при появлении врага рядом выходит ополчение: 3 стрелка (не чаще раза в 3 минуты)'}
    ],
    factory:[
      {name:'Военный завод',hp:1,gives:'выпуск техники'},
      {name:'Механический цех',hp:1.25,cost:1.5,wood:100,time:25,tech:'eco1',train:.2,gives:'техника собирается на 20% быстрее'},
      {name:'Сборочная линия',hp:1.5,cost:2.5,wood:200,time:40,tech:'eco3',eng:true,train:.35,mend:.012,gives:'на 35% быстрее, чинит технику, стоящую рядом'},
      {name:'Конвейер',hp:1.75,cost:4,wood:300,time:55,tech:'eco4',eng:true,train:.4,mend:.012,slots:2,gives:'собирает две машины одновременно'},
      {name:'Танкоград',hp:2.2,cost:6,wood:450,time:75,tech:'log4',eng:true,train:.5,mend:.02,slots:2,xp:3,gives:'две машины сразу, в полтора раза быстрее, техника выходит ветеранами'}
    ],
    plant:[
      {name:'Завод снабжения',hp:1,plantX:1,gives:'припасы, снабжение и грузовики'},
      {name:'Производственный цех',hp:1.25,cost:1.8,wood:90,time:25,tech:'eco1',plantX:1.4,gives:'припасов и снабжения в 1,4 раза больше'},
      {name:'Промышленный комплекс',hp:1.5,cost:3,wood:200,time:40,tech:'eco3',eng:true,plantX:1.8,cargoX:1.5,gives:'в 1,8 раза больше, грузовики везут в 1,5 раза больше'},
      {name:'Боеприпасный цех',hp:1.75,cost:4.5,wood:300,time:55,tech:'eco4',eng:true,plantX:2.2,cargoX:1.8,shellX:2,gives:'в 2,2 раза больше, артиллерия пополняет снаряды вдвое быстрее'},
      {name:'Промышленный гигант',hp:2.2,cost:7,wood:450,time:75,tech:'log4',eng:true,plantX:3,cargoX:2.5,shellX:2,prodX:.15,gives:'в 3 раза больше припасов и снабжения, всё производство войск на 15% быстрее'}
    ],
    station:[
      {name:'Ж/д станция',hp:1,gives:'пути, эшелоны и поезда с припасами'},
      {name:'Грузовой двор',hp:1.3,cost:1.2,wood:120,time:30,tech:'log1',railCargo:1.3,gives:'поезда везут на 30% больше'},
      {name:'Депо',hp:1.6,cost:2,wood:220,time:45,tech:'log3',eng:true,railCargo:1.5,railHp:1.5,gives:'поезда везут в 1,5 раза больше и в 1,5 раза прочнее'},
      {name:'Сортировочная',hp:2,cost:3,wood:320,time:60,tech:'log4',eng:true,railCargo:1.8,railHp:1.8,railFreq:.4,gives:'составы выходят на 40% чаще'},
      {name:'Стратегический узел',hp:2.6,cost:4.5,wood:480,time:80,tech:'log4',eng:true,railCargo:2.2,railHp:2.5,railFreq:.5,gun:{dmg:55,rate:.5,range:10,w:'gun'},gives:'поезда вдвое чаще и прочнее в 2,5 раза, на путях стоит бронепоезд с орудием'}
    ],
    radar:[
      {name:'Пост наблюдения',hp:1,rr:30,det:['air'],gives:'замечает самолёты в 30 клетках'},
      {name:'Радиолокатор',hp:1.25,cost:1.5,wood:110,time:30,tech:'eco2',rr:38,det:['air','veh'],gives:'38 клеток: самолёты и колонны техники'},
      {name:'Станция наведения',hp:1.5,cost:2.5,wood:220,time:45,tech:'eco3',eng:true,rr:42,det:['air','veh','sup'],aaB:.25,gives:'42 клетки, зенитки в зоне бьют на 25% сильнее'},
      {name:'Дальнее обнаружение',hp:1.75,cost:4,wood:340,time:60,tech:'eco4',eng:true,rr:64,det:['air','veh','sup','sea'],aaB:.35,gives:'64 клетки: авиация, техника и корабли; зенитки +35%'},
      {name:'Центр ПРО',hp:2.2,cost:6,wood:500,time:80,tech:'log4',eng:true,rr:90,det:['air','veh','sup','sea','inf'],aaB:.5,gives:'90 клеток, видит всё, включая пехоту; зенитки +50%; база противоракетной обороны (этапы 11.7–11.8)'}
    ],
    farm:[
      {name:'Ферма',make:1,hp:1,gives:'еда для пехоты'},
      {name:'Агрокомплекс',make:1.6,hp:1.25,cost:2,wood:90,time:25,tech:'eco1',cap:3,gives:'еды в 1,6 раза больше, лимит войск +3'},
      {name:'Продовольственная база',make:2.4,hp:1.5,cost:4,wood:200,time:40,tech:'eco3',eng:true,cap:5,radius:10,gives:'еды в 2,4 раза больше, лимит +5, паёк пехоте рядом: урон +10% и мёрзнет вдвое медленнее (держится 40 с)'},
      {name:'Тепличный комбинат',make:3.2,hp:1.75,cost:6,wood:320,time:55,tech:'eco4',eng:true,cap:6,radius:11,noFail:1,gives:'еды в 3,2 раза больше, лимит +6, неурожай не действует, паёк пехоте рядом'},
      {name:'Продовольственный холдинг',make:4,hp:2,cost:9,wood:480,time:75,tech:'log4',eng:true,cap:8,radius:12,noFail:1,endure:.5,gives:'еды в 4 раза больше, лимит +8, окружённые войска выдерживают котёл вдвое дольше'}
    ],
    oil:[
      {name:'Нефтебаза',make:1,hp:1,gives:'топливо для техники'},
      {name:'НПЗ',make:1.8,hp:1.25,cost:2,wood:110,time:30,tech:'eco2',gives:'переработка: топлива в 1,8 раза больше'},
      {name:'Топливный хаб',make:2.5,hp:1.5,cost:3.5,wood:220,time:45,tech:'log3',eng:true,radius:10,gives:'топлива в 2,5 раза больше, заправка рядом: техника 45 с не остаётся без топлива и быстрее на 10%, авиация дозаправляется в воздухе'},
      {name:'Нефтехимический комбинат',make:3.2,hp:1.75,cost:5.5,wood:330,time:55,tech:'eco4',eng:true,radius:11,money:2,gives:'топлива в 3,2 раза больше, побочная химия приносит +2 припаса/с, заправка техники и авиации рядом'},
      {name:'Стратегическое хранилище',make:4,hp:2.2,cost:8,wood:480,time:75,tech:'log4',eng:true,radius:12,money:3,safe:1,noShort:1,storeX:3,gives:'топлива в 4 раза больше, +3 припаса/с, не взрывается, топливный кризис не действует, склад на месте втрое больше'}
    ],
    sawmill:[
      {name:'Лесоповал',make:1,hp:1,gives:'дерево для стройки'},
      {name:'Лесокомбинат',make:1.6,hp:1.25,cost:2,wood:80,time:25,tech:'eco2b',speed:.15,gives:'дерева в 1,6 раза больше, стройка быстрее на 15%'},
      {name:'Деревокомплекс',make:2.4,hp:1.5,cost:4,wood:180,time:40,tech:'eco3',eng:true,speed:.25,engCut:.4,gives:'дерева в 2,4 раза больше, стройка быстрее на 25%, понтоны и ремонт мостов дешевле на 40%'},
      {name:'Домостроительный комбинат',make:3.2,hp:1.75,cost:6,wood:300,time:55,tech:'eco4',eng:true,speed:.3,engCut:.4,cheap:.25,cheapR:16,gives:'дерева в 3,2 раза больше, стройка быстрее на 30%, постройки в 16 клетках требуют на 25% меньше дерева'},
      {name:'Инженерный комбинат',make:4,hp:2,cost:9,wood:450,time:75,tech:'log4',eng:true,speed:.35,engCut:.4,cheap:.25,cheapR:16,fort:3,gives:'дерева в 4 раза больше, окопы, проволока и мины ставятся втрое быстрее, дешёвая стройка рядом'}
    ]
  },
  chain:{engRange:5,recover:40,fieldIdle:8,ration:40,fueled:45,fuelSpeed:1.1,rationDmg:1.1},
  res:{start:{food:300,fuel:200,wood:350},base:{food:1,fuel:.8,wood:1},
    sites:{village:{food:.45},town:{food:.45},mine:{fuel:.45},factory:{fuel:.45},post:{wood:.3}},
    eat:.07,burn:.16,unitFood:.4,unitFuel:.3,airFuel:.35,bldWood:.45,forestBonus:1.7,armsMax:.24},
  checkpoint:{stop:1.7,armor:.5,max:20,hp:700,range:5,dmg:9,rate:2,siege:.55,toll:2,capture:6,fromSite:6,apart:9,carts:6,cartSpeed:1.1,trade:6,aid:100,volunteer:240},
  economy:{baseIncome:6,outpostIncome:3,portIncome:4,nodeIncome:2,incomeGrowth:1.07,incomeCap:2.0,killShare:0.15},
  supply:{base:30,outpost:10,warehouse:22,port:18,factory:6,minFactor:0.5},
  pop:{base:16,house:5,max:60},
  capture:{radius:3.8,time:8,garrisonSlow:0.4},
  outpost:{hp:700,gunDmg:9,gunRate:2,gunRange:5,upgradeCost:150},
  baseHp:4000,
  baseGun:{dmg:34,rate:3,range:8},
  priceCap:2,
  phases:{recon:300,prepare:3000},
  navy:{capacity:8,reach:4.8},
  air:{fuel:70,refuel:6},
  front:{base:48,warehouse:18,point:18,delivery:100,max:240},
  upK:0.15,
  /* ветки улучшений: max — предел прибавки, растёт с замедлением */
  up:{
    tower:{dmg:{name:'Урон',max:1.2},rate:{name:'Скорострельность',max:.8},range:{name:'Радиус',max:.35},armor:{name:'Броня',max:.55},
      fx:{name:'Спецэффект: замедление, поджог или осколки',max:1},barrel:{name:'Второй ствол (шанс двойного выстрела)',max:.9},regen:{name:'Саморемонт',max:.04}},
    bld:{armor:{name:'Прочность',max:.55},regen:{name:'Саморемонт',max:.04},
      prod:{name:'Скорость производства',max:1,only:['barracks','factory','port','airfield']},
      eff:{name:'Отдача: снабжение, доход, лечение',max:1.2,only:['plant','warehouse','port','hospital','lab','farm','sawmill','oil']},
      radius:{name:'Радиус логистики',max:.9,only:['warehouse','hospital']},
      cap:{name:'Вместимость (лимит войск)',max:2,only:['house']}},
    site:{garrison:{name:'Гарнизон: урон и прочность',max:1.5},reach:{name:'Радиус охраны',max:.6},walls:{name:'Укрепления: броня',max:.6}}
  },
  /* зима: мороз (ночью и в метель), лёд под техникой, котлы */
  winter:{
    cold:{freeze:40,thaw:8,hurt:.004,floor:.35,wood:.015,warm:7,hq:14,speed:.75,dmg:.85},
    ice:{heavy:4,tank:3,light:1,column:8,near:1.8,wear:18,hole:1.6,freeze:150},
    pocket:{every:2,depth:3,surrender:60,hp:.6,near:14,ransom:.5,
      tired:30,agony:75,wear:.006,floor:.2,tiredSpeed:.85,tiredDmg:.85,group:14,
      burst:{time:25,speed:1.25,dmg:1.15},bridge:{money:200,food:60,fuel:40,time:60,aa:9,heal:.004},relief:8,ultimatum:{chance:.5,cool:45}},
    convoy:{decoy:40,guards:2,hunters:4}
  },
  /* инженерная война, десант и поезда (цены и время работ — в war.cost и war.time) */
  sab:{
    mine:{max:30,trigger:.85,splash:1.4,veh:280,inf:90,detect:2.6},
    wire:{max:30,r:1.3,slow:.3},
    pontoon:{max:14,hp:400},
    sabRange:8,sabReach:6,
    drop:{cost:450,cool:180,aa:9,chute:4,units:['rifle','rifle','mg','partisan','engineer']},
    train:{near:9,hp:4,cargo:2.5,speed:1.5}
  },
  /* тактика */
  tactics:{
    cover:{ruin:.35,rock:.25,building:.25,homes:3.5},
    flank:{front:1.05,rear:2.3,frontMul:.8,sideMul:1.25,rearMul:1.6},
    sup:{bullet:.07,mg:.22,gun:.25,flame:.04,art:.5,decay:.12,pin:.6,speed:.5,rate:.65,armor:.15,panic:.9,panicHp:.3,panicCool:30,fall:7,aa:.05,at:.1},
    art:{spotters:['recon','ski','partisan','sniper'],sight:2,range:1.5,scatter:1.1}
  },
  war:{nightSight:0.65, convoyEvery:45, maxTrucks:6, cargo:{mine:150,factory:90,plant:70},
    cost:{dig:60,blow:120,fix:180,mine:50,wire:40,pontoon:250,sab:120}, time:{dig:6,blow:7,fix:11,mine:4,wire:5,pontoon:14,sab:6}, bridgeReach:7.5, maxTrenches:40, bridgeHp:1500, dry:{dmg:0.75,speed:0.85},
    dipStart:150, dipPause:180, pactTime:200, trade:300},
  /* артиллерия: запас снарядов, вспышка для контрбатарейного огня, огневой налёт */
  /* сырьё 11.1: дальние постройки копят на месте и вывозят грузовиками */
  haul:{near:16,lot:40,cap:120,max:4,loot:.5,bonus:1.25,bonusR:14,by:{farm:['village','town'],oil:['mine','factory']}},
  arty:{shells:10,refill:5,depot:3,flash:6,barrage:4},
  trench:{mul:[.5,.38,.28],names:['окоп','укрепление','блиндаж']},
  seasons:{days:2,list:[{name:'Морозы',cold:1,ice:1,storm:1},{name:'Лютая зима',cold:1.5,ice:1.4,storm:.7},{name:'Оттепель',cold:.5,ice:.65,storm:1.4}]},
  events:{first:150,every:170,time:45,list:{snow:{name:'Снегопад: войска на 10% медленнее',speed:.9},clear:{name:'Ясный день: обзор +20%',sight:1.2},frost:{name:'Трескучий мороз: коченеют вдвое быстрее',cold:2},aid:{name:'Гуманитарный обоз помогает отстающему',money:200,food:120}}},
  /* дипломатия 9.2: обмен ресурсами, подарки, гарантии, требования, совместные операции */
  diplo:{deals:[['money',200,'food',150],['money',200,'fuel',120],['food',200,'money',180],['wood',200,'fuel',100]],
    tradeCool:30,gift:{food:200,rel:8,cool:90},guard:{money:250,time:240,rel:20},demand:{need:1.4,accept:{hot:2.2,calm:1.6,sly:1.4},tribute:600,cool:180,hold:180},joint:{time:300,money:400,rel:12,need:20}},
  /* население: забастовки и саботаж при низком доверии */
  unrest:{strikeAt:30,strike:45,cool:150,sabotageAt:15,damage:.25,steal:120},
  recon:{cost:100,cool:45,auto:150,press:6},
  /* штаб 10.5: задачи, контрразведка, маскировка, трофеи и эвакуация */
  staff:{first:90,every:150,take:{time:200,money:300,sci:40},hold:{time:120,money:250,sci:30},kill:{time:150,n:6,money:300,sci:40},convoy:{time:240,n:2,money:250,sci:30}},
  intel:{cost:200,time:180,camoWait:6,camoSee:3,shotReveal:5},
  wreck:{ttl:90,reach:2.5,auto:9,trophy:8,evac:15,trophyShare:.35,evacCost:.3,evacHp:.35},
  /* кредит 10.4: долг гасится равными платежами, просрочка режет доход */
  bank:{loans:[{id:'s',name:'Малый кредит',sum:500,rate:.2,term:300},{id:'m',name:'Средний кредит',sum:1500,rate:.3,term:420},{id:'l',name:'Крупный кредит',sum:4000,rate:.45,term:600}],
    max:2,exchange:.25,arrearsIncome:.75,defaultAt:.2,penalty:.1,ban:600,trust:15,earlyBack:.5,aiMin:150},
  /* кризисы 10.4: удар по всем сторонам, каждая решает за свои деньги */
  crisis:{first:420,every:360,warn:30,time:150,hospital:.5,list:{
    fuel:{name:'Топливный кризис',hint:'добыча топлива вдвое меньше',res:'fuel',mul:.5,fix:400},
    food:{name:'Неурожай',hint:'добыча еды вдвое меньше',res:'food',mul:.5,fix:400},
    prices:{name:'Инфляция',hint:'доход припасов −25%',res:'money',mul:.75,fix:600},
    flu:{name:'Эпидемия',hint:'пехота слабее и медленнее на 20%; госпиталь ослабляет вдвое',res:'inf',mul:.8,fix:500}}},
  /* линия фронта 10.0: давление на участках, прорывы, резерв и приказы участку */
  frontline:{min:150,edge:1.2,rise:2,riseMax:6,fall:4,after:30,breach:30,near:9,dmg:1.2,speed:1.15,slow:.8,push:1.1,pushTime:45,reserveAt:40},
  /* железная дорога 10.1: укладка, эшелоны, разрушение и ремонт */
  rail:{tile:3,wood:.25,speed:3,engBoost:2,engRange:6,near:5,board:10,train:7,cargo:45,cut:3,fix:2,crew:20,crewCost:5,shell:.25,aiMoney:1200},
  /* развитие войск 10.2: снаряжение, специализации, доктрины, дух и усталость */
  dev:{gear:{coat:{name:'Тулупы',cost:20,hint:'мёрзнут и устают меньше',fat:.6,cold:.4},ammo:{name:'Боекомплект',cost:40,hint:'урон +15%',dmg:1.15},plate:{name:'Бронещитки',cost:40,hint:'получаемый урон −15%',armor:.85}},
    nearHq:15,nearBld:10,specRank:2,
    specs:{assault:{name:'Штурмовики',hint:'скорость +15%, урон +10%',speed:1.15,dmg:1.1},guard:{name:'Гвардия',hint:'получаемый урон −18%',armor:.82},marksman:{name:'Меткие стрелки',hint:'дальность +20%',range:1.2}},
    doctrines:{none:{name:'Без доктрины',hint:'обычные правила'},
      defense:{name:'Оборона',hint:'урон по неподвижным −12%, скорость −5%',holdArmor:.88,speed:.95},
      attack:{name:'Наступление',hint:'урон +10%, усталость растёт быстрее',dmg:1.1,fat:1.3},
      maneuver:{name:'Манёвр',hint:'скорость +12%, урон −5%',speed:1.12,dmg:.95}},
    docCost:200,docCool:120,
    fat:{move:.6,veh:.3,fight:1,rest:3,shelter:6,from:50,slow:250,tired:80,tiredDmg:.85},
    mor:{base:70,drift:1,home:80,pocket:30,tired:50,hungry:55,near:6,death:6,kill:5,low:30,lowDmg:.8,lowSpeed:.95,high:85,highDmg:1.1}},
  /* отряды 10.3: до девяти, задачи и автопополнение */
  squads:{count:9,shown:5,tick:3,keepMoney:100,defendRange:8},
  weather:{first:80,every:110,duration:30,radius:16,slow:0.75,range:0.75},
  terrain:{ /* цена прохода: чем больше, тем медленнее */
    speed:{road:1.25,snow:1,ice:0.7,drift:0.55,forest:0.65,bridge:1.2,swamp:0.45,rail:1.45,iceroad:0.95,track:1.1},
    marchSpeed:1.6,
    forestCover:0.3
  },
  /* объекты захвата: n — сколько в каждой из трёх частей карты; value — важность для ИИ */
  sites:{
    post:   {name:'Аванпост', n:4, value:3, income:2, supply:8,  gun:true,  hp:1,   desc:'Припасы и снабжение.', why:'контроль местности и снабжение'},
    village:{name:'Деревня',  n:5, value:2, income:2, supply:2,  gun:false, hp:.6,  pop:2, desc:'Немного припасов и +2 к лимиту войск. Можно нанимать пехоту.', why:'больше людей в армию'},
    town:   {name:'Город',    n:2, value:5, income:5, supply:4,  gun:true,  hp:1.4, pop:4, desc:'Припасы и +4 к лимиту войск. Можно нанимать пехоту.', why:'деньги и пополнение'},
    factory:{name:'Завод',    n:3, value:5, income:1, supply:18, gun:true,  hp:1.6, prod:0.08, desc:'Много снабжения и +8% к производству. Здесь выходит техника. Шлёт грузовики с припасами в штаб.', why:'снабжение и техника'},
    mine:   {name:'Рудник',   n:4, value:4, income:3, supply:3,  gun:true,  hp:1,   desc:'Самый большой доход: часть сразу, часть везут грузовики в штаб.', why:'припасы на армию'},
    spring: {name:'Родник',   n:2, value:2, income:1, supply:2,  gun:false, hp:1,   regen:0.0025, heal:9, desc:'Лечит войска рядом и понемногу всю вашу пехоту.', why:'лечение пехоты'},
    bridge: {name:'Мост',     n:0, value:5, income:1, supply:2,  gun:true,  hp:1.8, range:7, desc:'Переправа через реку. Охрана моста обстреливает чужих.', why:'контроль переправы'}
  },
  /* три стороны: цвета и характеры ИИ */
  sideColors:['#3f86d8','#c9473d','#d79b22'],
  styles:{
    assault:{name:'Штурмовой',    ratio:1.0, guard:2, squad:3, plan:'быстро занять поселения, захватить мосты и давить самого сильного соседа'},
    holder: {name:'Оборонительный',ratio:1.5, guard:4, squad:3, plan:'занять рудники и заводы, удерживать мосты и бить наверняка'}
  },
  domination:{share:0.48,time:200},
  difficulty:{
    easy:  {name:'Лёгкий', income:0.5, prod:0.5, power:0.75, grab:1, attackAt:18, firstAttack:600},
    medium:{name:'Средний',income:0.75,prod:0.75,power:0.9,  grab:2, attackAt:15, firstAttack:420},
    hard:  {name:'Сложный',income:1.15,prod:1.1, power:1.05, grab:3, attackAt:12, firstAttack:300}
  },
  /* Матрица «тип оружия × тип цели». 0 — не может стрелять по цели. */
  matrix:{
    mg:   {name:'Пехотное оружие', icon:'•', inf:1.5,tank:0.4,air:0.5,struct:1.0, ship:0.3, sub:0},
    at:   {name:'Противотанковое', icon:'▲', inf:0.5,tank:2.0,air:0,  struct:1.2, ship:0.8, sub:0},
    gun:  {name:'Орудие',          icon:'●', inf:1.0,tank:1.2,air:0,  struct:1.5, ship:1.2, sub:0},
    art:  {name:'Артиллерия',      icon:'✸', inf:1.2,tank:0.8,air:0,  struct:2.0, ship:0.8, sub:0},
    aa:   {name:'Зенитка',         icon:'✛', inf:0.5,tank:0.5,air:2.0,struct:1.0, ship:0.3, sub:0},
    flame:{name:'Огнемёт',         icon:'♨', inf:2.0,tank:0.5,air:0,  struct:2.0, ship:0.2, sub:0}
  ,
    asw:  {name:'Орудие и глубинные бомбы', icon:'◎', inf:0.8,tank:0.8,air:0.5,struct:0.8,ship:1.3,sub:2.0},
    torp: {name:'Торпеды', icon:'➤', inf:0,tank:0,air:0,struct:0,ship:2.5,sub:0.8}
  },
  /* Роли юнитов. from: где производится; need: уровень этого здания. */
  units:{
    rifle:{role:'Стрелок',          cat:'inf', from:'barracks',need:1,type:'inf', w:'mg',  cost:50, time:5, hp:100, dmg:8,  rate:1.2,range:4,  speed:1.6,sight:7,supply:1},
    ski:  {role:'Лыжник-разведчик', cat:'inf', from:'barracks',need:1,type:'inf', w:'mg',  cost:65, time:5, hp:75,  dmg:6,  rate:1.3,range:3.5,speed:2.7,sight:9,supply:1,capture:2},
    partisan:{role:'Партизан',       cat:'inf', from:'barracks',need:1,type:'inf', w:'mg',  cost:80, time:7, hp:85,  dmg:11, rate:1.1,range:3.5,speed:2.0,sight:9,supply:1,offroad:true},
    mg:   {role:'Пулемётчик',       cat:'inf', from:'barracks',need:1,type:'inf', w:'mg',  cost:90, time:8, hp:110, dmg:6,  rate:4,  range:4.5,speed:1.3,sight:7,supply:2},
    at:   {role:'ПТ-расчёт',        cat:'inf', from:'barracks',need:2,type:'inf', w:'at',  cost:110,time:9, hp:90,  dmg:40, rate:0.5,range:5,  speed:1.3,sight:7,supply:2},
    spec: {role:'Миномёт',          cat:'inf', from:'barracks',need:2,type:'inf', w:'art', cost:140,time:11,hp:80,  dmg:30, rate:0.4,range:8,  speed:1.2,sight:8,supply:2,splash:1.3},
    smg:  {role:'Автоматчик',       cat:'inf', from:'barracks',need:1,type:'inf', w:'mg',  cost:70, time:6, hp:95,  dmg:5,  rate:3.2,range:3,  speed:1.8,sight:7,supply:1},
    dog:  {role:'Кинолог с собакой',cat:'inf', from:'barracks',need:1,type:'inf', w:'mg',  cost:75, time:6, hp:75,  dmg:7,  rate:1,  range:2.2,speed:3,  sight:12,supply:1,detect:9},
    medic:{role:'Санитар',          cat:'inf', from:'barracks',need:1,type:'inf', w:'mg',  cost:90, time:8, hp:80,  dmg:3,  rate:1,  range:3,  speed:1.7,sight:7,supply:1,aura:'heal',power:9,radius:4},
    officer:{role:'Офицер',         cat:'inf', from:'barracks',need:2,type:'inf', w:'mg',  cost:160,time:12,hp:100, dmg:7,  rate:1.5,range:4,  speed:1.6,sight:10,supply:2,aura:'lead',radius:5},
    mechanic:{role:'Механик',       cat:'inf', from:'barracks',need:2,type:'inf', w:'mg',  cost:110,time:9, hp:90,  dmg:4,  rate:1,  range:3,  speed:1.6,sight:7,supply:1,aura:'fix',power:12,radius:4},
    flametank:{role:'Огнемётный танк',cat:'veh',from:'factory',need:2,type:'tank',w:'flame',cost:340,time:18,hp:520,dmg:11,rate:5,range:3.6,speed:1.5,sight:8,supply:4,splash:.8},
    aacar:{role:'Зенитная самоходка',cat:'veh',from:'factory',need:2,type:'tank',w:'aa',  cost:240,time:14,hp:240,dmg:13,rate:3.5,range:7.5,speed:2.6,sight:11,supply:3},
    rocket:{role:'Реактивный миномёт',cat:'veh',from:'factory',need:3,type:'tank',w:'art',cost:420,time:22,hp:180,dmg:32,rate:.22,range:10.5,speed:2,sight:8,supply:5,splash:2.3},
    fighter:{role:'Истребитель',     cat:'air', from:'airfield',need:1,type:'air', w:'aa', cost:360,time:18,hp:240, dmg:20, rate:2,  range:4.5,speed:5.0,sight:12,supply:5,capture:0},
    recon:{role:'Самолёт-разведчик',  cat:'air', from:'airfield',need:1,type:'air', w:'mg', cost:200,time:12,hp:170, dmg:0,  rate:1,  range:1,  speed:4.6,sight:24,supply:3,capture:0},
    gunboat:{role:'Боевой катер',    cat:'sea', from:'port',    need:1,type:'ship',w:'asw',cost:260,time:16,hp:520, dmg:34, rate:0.8,range:6,  speed:2.3,sight:10,supply:4,capture:0,splash:0.5},
    sub:  {role:'Подлодка',          cat:'sea', from:'port',    need:2,type:'sub', w:'torp',cost:340,time:20,hp:300,dmg:130,rate:0.3,range:5.5,speed:1.7,sight:7,supply:4,capture:0,stealth:true},
    lander:{role:'Десантный катер',  cat:'sea', from:'port',    need:1,type:'ship',w:'mg', cost:220,time:12,hp:600, dmg:6,  rate:2,  range:4,  speed:2.1,sight:8,supply:3,capture:0},
    engineer:{role:'Сапёр',         cat:'inf', from:'barracks',need:1,type:'inf', w:'mg',  cost:90, time:8, hp:90,  dmg:4,  rate:1,  range:3,  speed:1.6,sight:8,supply:1},
    sniper:{role:'Снайпер',         cat:'inf', from:'barracks',need:2,type:'inf', w:'mg',  cost:150,time:11,hp:70,  dmg:46, rate:0.4,range:7.5,speed:1.4,sight:11,supply:2},
    spg:  {role:'САУ',              cat:'veh', from:'factory', need:2,type:'tank',w:'art', cost:480,time:24,hp:380, dmg:72, rate:0.25,range:10,speed:1.4,sight:8,supply:6,splash:1.6},
    bomber:{role:'Бомбардировщик',   cat:'air', from:'airfield',need:1,type:'air', w:'art', cost:620,time:28,hp:420, dmg:95, rate:0.28,range:3.5,speed:3.4,sight:10,supply:8,splash:1.8},
    destroyer:{role:'Эсминец',       cat:'sea', from:'port',    need:2,type:'ship',w:'gun', cost:640,time:30,hp:1100,dmg:82, rate:0.6,range:8,  speed:1.7,sight:11,supply:8,capture:0,splash:0.8},
    truck:{role:'Грузовик снабжения',cat:'sup',from:'',need:9,type:'tank',w:'mg', cost:60, time:1, hp:170, dmg:0,  rate:1,  range:0,  speed:2.1,sight:6,supply:0,capture:0},
    apc:  {role:'Лёгкая техника',   cat:'veh', from:'factory', need:1,type:'tank',w:'mg',  cost:170,time:11,hp:260, dmg:8,  rate:3.5,range:4.5,speed:3.0,sight:8,supply:3,transport:true},
    tank: {role:'Танк',             cat:'veh', from:'factory', need:2,type:'tank',w:'gun', cost:320,time:18,hp:650, dmg:55, rate:0.6,range:5.5,speed:1.8,sight:7,supply:5,splash:0.6},
    heavy:{role:'Тяжёлый танк',     cat:'veh', from:'factory', need:3,type:'tank',w:'gun', cost:560,time:28,hp:1300,dmg:110,rate:0.45,range:6, speed:1.2,sight:7,supply:8,splash:0.7},
    air:  {role:'Штурмовик',        cat:'air', from:'airfield',need:1,type:'air', w:'gun', cost:420,time:22,hp:280, dmg:34, rate:0.8,range:4,  speed:4.2,sight:10,supply:6,splash:0.8}
  },
  /* Постройки: size — в тайлах, build — секунд на строительство */
  buildings:{
    barracks: {name:'Ледяные казармы', desc:'Производит пехоту. Ур. 2: ПТ и спецрасчёты.', cost:150,build:8, hp:600, size:2,supply:2},
    factory:  {name:'Военный завод',   desc:'Производит технику. Ур. 2: танки, ур. 3: тяжёлые. Снабжения не даёт.', cost:300,build:14,hp:800,size:2,supply:2},
    plant:    {name:'Завод снабжения', desc:'Припасы и снабжение, шлёт грузовики. Войска не производит.', cost:220,build:10,hp:600,size:2,supply:0,income:2,give:18},
    airfield: {name:'Аэродром',        desc:'Без него нет самолётов. Дорогой и уязвимый, самолёты здесь заправляются.', cost:600,build:18,hp:700,size:3,supply:5},
    house:    {name:'Тёплый дом',      desc:'+5 к лимиту войск, производство быстрее.', cost:120,build:7, hp:400, size:2,supply:1},
    hospital: {name:'Полевой госпиталь',desc:'Лечит раненых рядом.', cost:180,build:9, hp:450, size:2,supply:2,heal:8,radius:6},
    warehouse:{name:'Снежный склад',   desc:'+снабжение, расширяет зону строительства.', cost:160,build:8, hp:500, size:2,supply:0,radius:9},
    port:     {name:'Ледовый порт',    desc:'Только у открытой воды. Строит флот (ур. 2: подлодки), даёт припасы и снабжение.', cost:250,build:12,hp:600,size:2,supply:0},
    station:  {name:'Ж/д станция',     desc:'Тянет пути к штабу и другим станциям: эшелоны с войсками и поезда с припасами.', cost:320,build:10,hp:600,size:2,supply:1,group:'eco'},
    radar:    {name:'Пост наблюдения', desc:'Замечает вражеские самолёты вдали. Выше ступень — колонны, корабли и точнее ПВО.', cost:180,build:8,hp:400,size:2,supply:1},
    checkpoint:{name:'Блокпост',        desc:'Ставится на дорогу. Тормозит и обстреливает врага, берёт сбор с обозов.', cost:110,build:5,hp:700,size:1,supply:1},
    farm:     {name:'Ферма',            desc:'Даёт еду для пехоты.', cost:120,build:8, hp:350, size:2,supply:0,group:'eco',noWood:true,make:{food:2}},
    sawmill:  {name:'Лесоповал',        desc:'Даёт дерево для стройки. У леса — в 1,7 раза больше.', cost:120,build:8, hp:400, size:2,supply:1,group:'eco',noWood:true,make:{wood:1.8}},
    oil:      {name:'Нефтебаза',        desc:'Топливо для техники, флота и авиации. При разрушении взрывается!', cost:180,build:9, hp:450, size:2,supply:1,group:'eco',noWood:true,make:{fuel:1.8},blast:120},
    ammo:     {name:'Оружейный склад',  desc:'ВПК: +8% урона пехоте и башням (до +24%).', cost:260,build:12,hp:550, size:2,supply:3,group:'eco',arms:.08},
    repair:   {name:'Ремонтная мастерская',desc:'ВПК: чинит технику рядом.', cost:220,build:10,hp:550, size:2,supply:2,group:'eco',fix:.02,radius:7},
    market:   {name:'Рынок',            desc:'Мирный объект: +3 припаса в секунду.', cost:150,build:8, hp:350, size:2,supply:0,group:'eco',noWood:true,income:3},
    school:   {name:'Школа',            desc:'Мирный объект: немного науки (считаются до 3).', cost:160,build:9, hp:400, size:2,supply:1,group:'eco',sci:.15},
    tmg:      {name:'ДОТ', tower:true, desc:'Пулемётная башня.',     cost:130,build:6, hp:650, size:1,supply:1,w:'mg', dmg:9, rate:4,  range:5.5},
    tat:      {name:'ПТ-орудие',tower:true,desc:'Противотанковая башня.',cost:180,build:8,hp:550,size:1,supply:2,w:'at', dmg:60,rate:0.6,range:6.5},
    tart:     {name:'Батарея', tower:true, desc:'Дальняя артиллерия.',  cost:260,build:11,hp:450,size:1,supply:3,w:'art',dmg:48,rate:0.3,range:11,splash:1.6},
    lab:      {name:'НИИ',             desc:'Даёт науку для дерева технологий (считаются до 3).', cost:200,build:10,hp:450,size:2,supply:3},
    tfl:      {name:'Огнемётная вышка',tower:true,desc:'Жжёт пехоту вблизи.',cost:200,build:8,hp:800,size:1,supply:2,w:'flame',dmg:10,rate:5,range:3.8,splash:0.8},
    taa:      {name:'Зенитка', tower:true, desc:'Против авиации.',      cost:170,build:8, hp:450, size:1,supply:2,w:'aa', dmg:16,rate:3,  range:8},
    tbag:     {name:'Позиция из мешков',group:'tower',desc:'Укрытие: пехота рядом получает на 45% меньше урона. Сама не стреляет.',cost:60,build:3,hp:500,size:1,supply:0,cover:.45,radius:3},
    tmor:     {name:'Миномётное гнездо',tower:true,desc:'Навесной огонь по пехоте, средняя дальность.',cost:190,build:7,hp:420,size:1,supply:2,w:'art',dmg:30,rate:0.4,range:8,splash:1.4},
    ttank:    {name:'Вкопанный танк',tower:true,desc:'Крепкая универсальная точка: бьёт технику и пехоту.',cost:320,build:12,hp:1100,size:1,supply:3,w:'gun',dmg:48,rate:0.6,range:5.5,splash:0.6}
  },
  /* Фракции: имена и множители. special — чем миномёт заменён у фракции. */
  factions:{
    ru:{name:'Русские',color:'#c65a54',flag:['#e8eef2','#c65a54'],
      plus:'Дешёвая пехота (−20%), крепкие танки (+15% HP), сильная артиллерия (+20%)', minus:'Темп огня −5%, дальность −4%',
      mods:{infCost:.8,tankHp:1.15,artDmg:1.2,rate:.95,range:.96},
      units:{smg:'Автоматчик ППШ',dog:'Боец с овчаркой',medic:'Санинструктор',officer:'Комиссар',mechanic:'Техник-ремонтник',flametank:'ОТ-34',aacar:'ЗСУ-37',rocket:'БМ-13 «Катюша»',rifle:'Стрелок РККА',engineer:'Сапёр',fighter:'Як-9',recon:'Пе-2Р',gunboat:'БКА-1125',sub:'М-200',lander:'Тендер',sniper:'СВТ-снайпер',spg:'СУ-122',bomber:'Пе-8',destroyer:'Эсминец «Гневный»',truck:'ЗиС-5',ski:'Лыжник-разведчик',mg:'Расчёт «Максима»',partisan:'Партизан',at:'Расчёт ПТРД',spec:'Миномёт 82-мм',apc:'Аэросани НКЛ-26',tank:'Т-34-76',heavy:'ИС-2',air:'Ил-2'},
      towers:{tfl:'РОКС-3',tmg:'Снежный ДЗОТ',tat:'ЗиС-3 в засаде',tart:'Батарея «Катюш»',taa:'37-мм 61-К',tmor:'120-мм полковой миномёт',ttank:'Вкопанный КВ-1'}},
    de:{name:'Немцы',color:'#8d96a0',flag:['#e8eef2','#4b5560'],
      plus:'Точность (дальность +6%), ПТ-урон +20%, тяжёлые танки +20% HP', minus:'Всё на 12% дороже',
      mods:{cost:1.12,range:1.06,atDmg:1.2,heavyHp:1.2},
      units:{smg:'Стрелок MP 40',dog:'Проводник с собакой',medic:'Санитетер',officer:'Лейтенант',mechanic:'Механик',flametank:'Flammpanzer III',aacar:'Wirbelwind',rocket:'Panzerwerfer 42',rifle:'Гренадер',engineer:'Пионер',fighter:'Bf 109',recon:'Fw 189',gunboat:'R-Boot',sub:'U-Boot VII',lander:'Marinefährprahm',sniper:'Шарфшютце',spg:'Hummel',bomber:'He 111',destroyer:'Zerstörer Z',truck:'Opel Blitz',ski:'Горный егерь на лыжах',mg:'Расчёт MG 42',partisan:'Егерь-диверсант',at:'Расчёт Panzerschreck',spec:'Миномёт 8 cm',apc:'Sd.Kfz. 251',tank:'Panzer IV',heavy:'Tiger I',air:'Ju 87'},
      towers:{tfl:'Flammenturm',tmg:'Ледяной бункер',tat:'Pak 40',tart:'Небельверфер',taa:'Flak 36',tmor:'Позиция 8-см миномёта',ttank:'Вкопанная «Пантера»'}},
    fr:{name:'Французы',color:'#5d8fc9',flag:['#5d8fc9','#e8eef2'],
      plus:'Башни и постройки: HP +35%, урон башен +20%; тяжёлые танки +15% HP', minus:'Войска медленнее на 10%',
      mods:{bldHp:1.35,towerDmg:1.2,heavyHp:1.15,speed:.9},
      units:{smg:'Стрелок MAS-38',dog:'Связной с собакой',medic:'Бранкардье',officer:'Капитан',mechanic:'Механик',flametank:'B1 Flamme',aacar:'Зенитный Somua',rocket:'Реактивный Laffly',rifle:'Пуалю',engineer:'Сапёр-понтонёр',fighter:'D.520',recon:'Potez 637',gunboat:'Vedette VTB',sub:'Минерва',lander:'Chaland',sniper:'Тирайёр-снайпер',spg:'AMX AC',bomber:'LeO 451',destroyer:'Le Fantasque',truck:'Citroën T45',ski:'Альпийский стрелок',mg:'Расчёт Hotchkiss',partisan:'Боец маки',at:'Расчёт 25-мм SA 34',spec:'Миномёт Брандта',apc:'Laffly S20',tank:'SOMUA S35',heavy:'Char B1 bis',air:'Br.693'},
      towers:{tfl:'Башня Шильта',tmg:'ДОТ линии Мажино',tat:'47-мм SA 37',tart:'155-мм GPF',taa:'25-мм Hotchkiss',tmor:'Миномёт Брандта',ttank:'Вкопанный B1 bis'}},
    us:{name:'Американцы',color:'#b09a55',flag:['#e8eef2','#46618f'],
      plus:'Производство +20%, снабжение +20%, скорость войск +8%', minus:'HP войск −8%',
      mods:{prod:1.2,supply:1.2,speed:1.08,hp:.92},
      units:{smg:'Боец с «Томми-ганом»',dog:'Кинолог K-9',medic:'Медик',officer:'Сержант-взводный',mechanic:'Техник',flametank:'M4 «Zippo»',aacar:'M16 MGMC',rocket:'T34 «Calliope»',rifle:'Боец GI',engineer:'Военный инженер',fighter:'P-51',recon:'F-6',gunboat:'PT Boat',sub:'Gato',lander:'LCVP',sniper:'Рейнджер-снайпер',spg:'M7 Priest',bomber:'B-25',destroyer:'Fletcher',truck:'GMC CCKW',ski:'Лыжник 10-й горной',mg:'Расчёт M1919',partisan:'Рейнджер-диверсант',at:'Расчёт «Базуки»',spec:'Огнемётчик',apc:'M3 Half-track',tank:'M4 Sherman',heavy:'M26 Pershing',air:'P-47'},
      towers:{tfl:'M2-огнемёт',tmg:'Пулемётное гнездо',tat:'57-мм M1',tart:'105-мм M2',taa:'40-мм Bofors',tmor:'Гнездо миномёта M1',ttank:'Вкопанный «Шерман»'},
      special:{role:'Огнемётчик',w:'flame',dmg:9,rate:4,range:2.5,splash:.8,speed:1.5,hp:130}}
  },
  /* пассивные исследования штаба, без потолка уровня */
  research:{
    dmg:   {name:'Урон армии',          base:250,per:.05},
    rate:  {name:'Темп огня',           base:250,max:.5},
    range: {name:'Дальность',           base:220,max:.25},
    hp:    {name:'Прочность',           base:220,per:.07},
    income:{name:'Припасы в секунду',   base:200,per:.8},
    speed: {name:'Скорость войск',      base:220,max:.3},
    armor: {name:'Броня войск',         base:250,max:.35},
    special:{name:'Спецвыучка: захват, ремонт техники в поле', base:220,max:1},
    trench:{name:'Окопы: защита',       base:200,max:.3},
    works: {name:'Сапёры: быстрее стройка и мосты', base:200,max:.8}
  }
};

/* пять ступеней башен 11.4: общая лестница, четвёртая ступень своя у каждого вида */
{
  const SPEC={
    tmg:['Кинжальный огонь',{supX:2.5},'пулемёт прижимает врага в 2,5 раза сильнее'],
    tat:['Бронебойный ствол',{dmgX:2.2},'пробивает броню: урон в 2,2 раза выше начального'],
    tart:['Контрбатарея',{rangeX:1.4,rateX:1.25},'дальность +40%, стреляет чаще'],
    tfl:['Напалм',{splashX:2,rangeX:1.25},'огонь накрывает вдвое большую площадь'],
    taa:['Зенитный автомат',{rateX:1.8},'стреляет почти вдвое чаще'],
    tmor:['Тяжёлые мины',{splashX:1.7},'взрыв накрывает намного большую площадь'],
    ttank:['Наращённая броня',{hp:3.2},'прочность втрое выше начальной'],
    tbag:['Бетонные блоки',{hp:2.6,coverX:1.4},'укрытие для пехоты сильнее на 40%']
  };
  for(const type in SPEC){
    const [name,spec,text]=SPEC[type],gun=type!=='tbag';
    const a={name:'Позиция',hp:1,gives:'обычная'};
    const b={name:'Укреплённая позиция',hp:1.3,cost:.8,wood:40,time:15,tech:'eco1',dmgX:1.2,gives:gun?'прочность +30%, урон +20%':'прочность +30%'};
    const d={name:'Долговременная точка',hp:1.7,cost:1.5,wood:90,time:25,tech:'eco3',eng:true,dmgX:1.4,rangeX:1.12,gives:gun?'прочность +70%, урон +40%, дальность +12%':'прочность +70%'};
    const e={name,hp:2,dmgX:1.55,rangeX:1.15,cost:2.4,wood:150,time:40,tech:'eco4',eng:true,gives:text,...spec};
    const f={...e,name:'Опорный комплекс',hp:Math.max(2.6,e.hp*1.25),dmgX:e.dmgX*1.15,cost:3.5,wood:240,time:55,tech:'log4',cluster:.15,
      gives:'всё от прошлой ступени, прочнее и сильнее; свои башни в 6 клетках бьют на 15% сильнее'};
    BALANCE_CONFIG.chains[type]=[a,b,d,e,f];
  }
}

/* пять ступеней захватываемых объектов 11.5 (o.lv 1–5): первые три общие, 4 и 5 — свои у каждого вида. cost — надбавка к цене укрепления */
{
  const base=[{name:'Объект',gives:'как есть'},{name:'Укреплённый',gives:'гарнизон и доход растут'},{name:'Опорный пункт',hpX:1.3,gives:'гарнизон прочнее на 30%'}];
  const settle=[{name:'Узел связи и ополчение',hpX:1.6,cost:2,militia:3,gives:'при враге рядом выходит ополчение: 3 стрелка'},
    {name:'Опорный узел',hpX:2.2,cost:3,militia:4,supply:10,aa:14,gives:'ополчение из 4 бойцов, +10 снабжения и своя зенитка'}];
  const works=extra=>[{name:'Двойная смена',hpX:1.6,cost:2,incX:2,cargoX:1.5,gives:'припасов вдвое больше, грузовики везут в 1,5 раза больше'},
    {name:'Оборонный комбинат',hpX:2.2,cost:3,incX:2.2,cargoX:2,...extra}];
  BALANCE_CONFIG.siteTiers={
    village:[...base,...settle],town:[...base,...settle],post:[...base,...settle],
    factory:[...base,...works({prodAdd:.1,gives:'грузы вдвое больше и ещё +10% к производству войск'})],
    mine:[...base,...works({res:{fuel:1.5},gives:'грузы вдвое больше и ещё +1,5 топлива/с'})],
    spring:[...base,{name:'Водолечебница',hpX:1.6,cost:2,healR:10,healX:1.5,gives:'лечит в 10 клетках и в 1,5 раза сильнее'},
      {name:'Санаторий',hpX:2.2,cost:3,healR:14,healX:2.5,healAll:1,gives:'лечит в 14 клетках, в 2,5 раза сильнее, и технику тоже'}],
    bridge:[...base,{name:'Мост с ПВО',hpX:1.6,cost:2,aa:14,gives:'мост прикрывает зенитка'},
      {name:'Бронированный мост',hpX:2.2,cost:3,aa:22,bridgeX:2.5,gives:'сильная зенитка, мост в 2,5 раза прочнее'}]
  };
}
