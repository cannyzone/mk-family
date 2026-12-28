import {discuss,substitute,party} from './guide.mjs'
import {db,menu,shops,names,byId,norm,feature,money,merge,allowed,extra,totals,value,disputed,basketShops,time,clock,available,nextSlot,fees} from './catalog.mjs'
import {parse} from './language.mjs'
import {cover} from './catalog.mjs'
import {matches,recommend} from './recommend.mjs'
export const addresses=['Демо, 1','Демо, 2','Демо, 3']
const cuisines=['Түрік фастфуды','Паназиялық асхана','Халал фастфуд','Наубайхана және еуропалық тағамдар','Өзбек асханасы','Отбасылық мейрамхана','Қазақтың ұлттық тағамдары','Кофе және еуропалық тағамдар']
export const empty=(lang='ru')=>({lang,cart:[],offer:[],avoid:[],step:'start'})
export function summary(f){
 const rows=f.cart
 return {...totals(rows,f.mode,f.zone),mode:f.mode,zone:f.zone,payment:f.payment,address:f.address,slot:f.slot,branch:f.branch,
  rows:rows.map(({id,q})=>{const i=byId.get(id);return {id,q,name:i.name,shop:i.restaurant,price:i.price_kzt,portion:i.portion}})}
}
const hints={halal:'Халал',asian:'Паназиатская кухня',kazakh:'Казахская кухня',uzbek:'Узбекская кухня',turkish:'Турецкая кухня',breakfast:'Завтрак',light:'Лёгкие блюда',kids:'Детское меню',sweet:'Десерты',office:'Обед на компанию',fast:'Фастфуд',family:'Семейный ужин',hearty:'Сытные блюда',coffee:'Кофе'}
const variants=[[/банан/,/банан/],[/манго/,/манго/],[/клубник/,/клубник/],[/единорог|дракон|динозавр|золот|дуриан|крокодил|акул|икро[йю]|тартар|арбуз|халапеньо|кальмар|оливк/,/никогда-не-совпадает/],[/ананас/,/ананас/],[/пепп?ерони/,/пепп?ерони/],[/куриц|тауык/,/кури|чикен|цыпл/],[/говядин/,/говядин/],[/осетр/,/осетр/],[/конин/,/конин/],[/фисташ/,/фисташ/],[/трюфел/,/трюфел/],[/дракон/,/дракон/],[/лосос/,/лосос/],[/кревет/,/кревет/],[/единорог/,/единорог/]]
function variant(p){
 if(p.avoid.length)return
 return variants.find(([a])=>a.test(p.s))?.[1]
}
function parseParts(raw){
 const parts=raw.split(/\s+(?:и|және|жане|плюс|а еще|мен)\s+|\s*\+\s*|,\s*/i).map(t=>parse(t)).filter(p=>p.dish)
 return parts.length>=2?parts:[]
}
const dayNum=now=>Math.floor((+now+18000000)/86400000)
export function turn(f,raw,now=new Date(),understood=null){
 raw=raw.trim().slice(0,500)
 if(f.quick&&f.step==='offer'&&/^\d{1,2}(?:$|[ ,]+(?:бюджет|до|\d))/.test(raw))raw=(f.lang==='kk'?'біз ':'нас ')+raw
 const p=parse(raw,f.step,f.lang), s=p.s
 if(p.quick)p.generic=true
 if(understood){
   for(const key of ['people','budget','style','spice','generic'])if(p[key]==null||key==='generic'&&!p.generic)p[key]=understood[key]??p[key]
   if(p.people!=null&&f.step==='people'&&!/\d[:.]\d{2}|час|вечера|утра|сағат|сагат/i.test(raw))p.when=undefined
 }
 f.lang=p.language
 const kk=f.lang==='kk', L=(ru,k)=>kk?k:ru
 const today=dayNum(now),min=clock(now), earliest=min+fees.min_minutes+((now.getUTCSeconds()||now.getUTCMilliseconds())?1:0)
 const stamp=m=>(m>=1440?L('завтра ','ертең '):'')+time(m)
 const event={}
 const out=(msg,buttons=[],step=f.step,other={})=>{
   f.step=step
   if(step!=='offer'||other.cards)delete f.quick
   if(f.quick)other.guestReply=true
   if(other.cards?.length===2&&!f.dish){
    buttons.push(L('Другие рестораны','Басқа мейрамханалар'))
    if(f.spice==null)buttons.push(L('Без острого','Ащы емес'),L('Острое','Ащы'))
   }
   if(other.cards?.length===2)buttons.push(L('Сравни варианты','Салыстыр'))
   if(other.cards?.length===1)buttons.push(L('Что в составе?','Құрамы қандай?'),L('Почему это?','Неге осы?'))
   f.actions=buttons.slice()
   const {people,budget,spice,avoid}=f
   return {msg,buttons,lang:f.lang,step,cart:summary(f),preferences:{people,budget,spice,avoid},event,...other}
 }
 const reset=()=>{for(const k of Object.keys(f))delete f[k];Object.assign(f,empty(kk?'kk':'ru'))}
 const hello=()=>out(L('Что хочется сегодня? Подберу блюда из 8 ресторанов Актобе.','Бүгін не жегіңіз келеді? Ақтөбедегі 8 мейрамханадан тағам таңдап беремін.'),[L('До 5 000 ₸','5 000 ₸ дейін'),L('Азиатское на двоих','Екі адамға азиялық ас'),L('Показать меню','Мәзірді көрсету')],'start')
 const showLines=rows=>rows.map(({id,q})=>{
   const i=byId.get(id)
   return (q>1?q+' × ':'')+i.name+(i.portion?' ('+i.portion+')':'')+' · '+money(i.price_kzt*q)
 }).join('\n')
 const details=rows=>basketShops(rows).map(j=>names[j]+' · '+(kk?cuisines[j]:shops[j].cuisine)+'\n'+showLines(rows.filter(r=>feature.get(r.id).shop===j))).join('\n\n')
 const totalText=rows=>{
  const t=totals(rows,f.mode,f.zone)
  let line=L('Блюда','Тағамдар')+' · '+money(t.goods)
  if(f.mode==='delivery'&&f.zone){
    for(const g of t.groups)line+='\n'+(t.groups.length>1?g.name+' · ':'')+(g.gap?L('Курьер от ','Курьер ақысы кемінде ')+money(g.fee)+L(', до бесплатной доставки ещё ','. Тегін жеткізуге тағы ')+money(g.gap):L('Доставка бесплатно','Жеткізу тегін'))
    if(t.fee)line+='\n'+L('Итого от ','Барлығы кемінде ')+money(t.min)+L('. Точную стоимость уточнит оператор.','. Нақты соманы оператор айтады.')
    else line+='\n'+L('Итого ','Барлығы ')+money(t.goods)
  }
  return line
 }
 const wish=()=>out(L('На сколько человек собрать заказ?','Неше адамға тапсырыс жинаймын?'),['1','2','3','4'],'people')
 const budget=()=>out(L('Какой бюджет на всех?','Барлығына қанша теңге бөлдіңіз?'),['5 000 ₸','10 000 ₸','20 000 ₸',L('Без лимита','Шектеусіз')],'budget')
 const warn=rows=>{
  let msg=''
  if(rows.some(r=>disputed(byId.get(r.id))))msg+=L('\nНазвание и описание расходятся. Состав уточнит оператор.','\nАтауы мен сипаттамасы сәйкес емес. Құрамын оператор нақтылайды.')
  if(f.spice===false)msg+=L('\nПо меню без острого. Кухня отдельно это не подтверждала.','\nМәзір бойынша ащы емес. Асүй растауы керек.')
  if(rows.some(r=>byId.get(r.id).spiciness==='неострое'&&/перец/.test(byId.get(r.id).spiciness_note)))msg+=L(' Отдельно могут подать острый перец.',' Ащы бұрыш бөлек берілуі мүмкін.')
  if(f.avoid.length)msg+=L('\nВ описании не указан исключённый ингредиент. Полный состав уточните у оператора.','\nСипаттамада бұл қоспа жоқ. Толық құрамын оператордан нақтылау қажет.')
  return msg
 }
 function propose(rows,prefix='',expensive=false,alternate=[],compare=false){
  delete f.about;delete f.focusChoice;delete f.lastTopic;delete f.party
  f.compare=compare&&!!alternate.length
  f.offer=rows; f.alternate=alternate; f.pendingAdd=!!f.cart.length
  const all=merge([...f.cart,...rows])
  const over=f.budget!=null&&value(all)>f.budget
  f.over=over
  const note=over?L('Это выше бюджета на ','Бюджеттен артық сома ')+money(value(all)-f.budget)+'. ':''
  const card=items=>{
   const t=totals(merge([...f.cart,...items]),f.mode,f.zone)
   return {items,...t,warning:warn(items).trim(),balance:f.budget==null?null:f.budget-t.min,each:f.people>1?Math.round(t.min/f.people):null}
  }
  if(!prefix&&!f.cart.length&&!over&&compare&&alternate.length){
    const diff=value(rows)-value(alternate)
    const cheap=diff<0?names[basketShops(rows)[0]]:names[basketShops(alternate)[0]]
    const intro=diff?L('В '+cheap+' на '+money(Math.abs(diff))+' дешевле.','Үнемдегіңіз келсе, '+cheap+' нұсқасы '+money(Math.abs(diff))+' арзан.'):L('Оба варианта стоят одинаково.','Екі нұсқаның бағасы бірдей.')
    const mild=[rows,alternate].find(set=>set.every(r=>byId.get(r.id).spiciness!=='острое'&&!/острым перцем/.test(byId.get(r.id).spiciness_note)))
    const label=names[basketShops(rows)[0]]
    const shared=rows.some(r=>cover(byId.get(r.id))>1)
    const leadIn=shared?L('Для компании удобно взять готовый набор в '+label+'. ','Топқа '+label+' ұсынған дайын жиынтық ыңғайлы. '):f.style==='light'?L('Подобрал варианты из разделов с супами, боулами и салатами. ','Сорпа, боул және салат бөлімдерінен таңдадым. '):f.style==='hearty'?L('Искал большие порции, от 350 г каждая. ','Салмағы кемінде 350 г болатын тағамдарды таңдадым. '):f.style==='asian'&&rows.length>1?L('В '+label+' можно попробовать несколько разных блюд. ',label+' тағамдарын бөлісіп, әртүрлі дәм татуға болады. '):''
    prefix=leadIn+(leadIn&&cheap===label&&diff?L('Здесь на '+money(Math.abs(diff))+' дешевле.','Мұнда '+money(Math.abs(diff))+' арзан.'):intro)+(mild&&[...rows,...alternate].some(r=>byId.get(r.id).spiciness==='острое')?L(' Без острого — ',' Ащы емес нұсқа — ')+names[basketShops(mild)[0]]+'.':'')+'\n'
  }
  const lead=prefix.trim()
  if(compare&&alternate.length&&!over){
   if(f.budget)prefix+=L('Бюджет на всех — ','Жалпы бюджет — ')+money(f.budget)+' · '+money(Math.floor(f.budget/f.people))+L(' на человека',' әр адамға')+'\n'
   return out(prefix+L('Подобрал два варианта на ','Екі нұсқа дайындадым: ')+(f.people||1)+L(' чел.',' адам')+'\n\n'+L('1. Первый вариант','1. Бірінші нұсқа')+'\n'+details(rows)+'\n'+totalText(all)+'\n\n'+L('2. Второй вариант','2. Екінші нұсқа')+'\n'+details(alternate)+'\n'+totalText(merge([...f.cart,...alternate]))+warn([...rows,...alternate])+'\n\n'+L('Какой нравится больше?','Қайсысы ұнайды?'),[L('Первый вариант','Бірінші нұсқа'),L('Второй вариант','Екінші нұсқа'),L('Нет','Жоқ')],'offer',{offer:rows,lead,cards:[card(rows),card(alternate)]})
  }
  return out(prefix+details(rows)+'\n'+totalText(all)+warn(rows)+'\n\n'+note+L('Добавить в корзину?','Себетке қосайын ба?'),
   [over?L('Согласен на превышение','Артық сомаға келісемін'):L('В корзину','Себетке'),...(alternate.length?[L('Другой вариант','Басқа нұсқа')]:[]),L('Нет','Жоқ')],'offer',{offer:rows,lead,cards:[card(rows)]})
 }
 function tip(prefix=''){
  if(!f.offered){
   f.offered=true
   const i=extra(f.cart,f)
   if(i){
    f.addon=i.id
    const sum=value(f.cart)+i.price_kzt, over=f.budget!=null&&sum>f.budget
    return out(prefix+L('Добавить ','Қосайын ба — ')+i.name+' · '+money(i.price_kzt)+'? '+L('С ним блюда выйдут на ','Тағамдардың жаңа сомасы ')+money(sum)+'.'+(over?L(' Это выше бюджета на ',' Бюджеттен артық ')+money(sum-f.budget)+'.':''),
      [L('Да, добавить','Иә, қосу'),L('Нет, спасибо','Жоқ, рақмет')],'extra')
   }
  }
  return checkout(prefix)
 }
 function checkout(prefix=''){
   if(!f.cart.length)return out(L('Корзина пока пуста. Что подобрать?','Себет бос. Не таңдаймыз?'),[],'start')
   const ask=(msg,buttons,step)=>out(prefix+msg,buttons,step)
   if(!f.offered)return tip(prefix)
   if(!f.mode)return ask(L('Как получите заказ?','Тапсырысты қалай аласыз?'),[L('Доставка','Жеткізу'),L('Самовывоз','Өзім алып кетемін')],'mode')
   if(f.mode==='delivery'&&!f.zone)return ask(L('Доставить по городу или за город? Нур-Сити, Келешек и Заречный относятся к пригороду.','Қала ішінде ме, әлде қала сыртында ма? Нұр-Сити, Келешек және Заречный қала сыртына жатады.'),[L('По городу','Қала ішінде'),L('За город','Қала сыртында')],'zone')
   if(f.mode==='delivery'&&!f.address)return ask(totalText(f.cart)+'\n'+L('Выберите вымышленный адрес для демо. Не вводите настоящий адрес.','Демо үшін ойдан шығарылған мекенжайды таңдаңыз. Нақты мекенжайды жазбаңыз.'),addresses,'address')
   const ids=basketShops(f.cart)
   if(ids.includes(7)&&f.mode==='pickup'&&f.branch==null)return ask(L('Где заберёте заказ Traveler’s Coffee?','Traveler’s Coffee тапсырысын қайдан аласыз?'),['Абилкайыр-хана, 67','Абилкайыр-хана, 52а'],'branch')
   const m=f.slot==null?null:f.slot-today*1440
   const slot=nextSlot(ids,Math.ceil(earliest/5)*5,f.mode,f.branch)
   if(slot==null)return ask(L('Нет общего времени для этих заведений. Измените корзину.','Ортақ уақыт жоқ. Себетті өзгертіңіз.'),[L('Корзина','Себет')],'cart')
   if(m==null||m<earliest||!ids.every(j=>available(j,m,f.mode,j===7?f.branch:null))){
    const why=m!=null?L('К этому времени не успеем. На заказ нужно минимум 60 минут. ','Бұл уақытқа үлгермейміз. Кемінде 60 минут қажет. '):''
    f.slot=null
    return ask(why+L('Ближайшее время — ','Ең ерте уақыт — ')+stamp(slot)+L(' по Актобе. Подойдёт?',' (Ақтөбе уақыты). Жарай ма?'),[L('Ближайшее','Ең жақын уақыт'),time(slot+60)+(slot+60>=1440?L(' завтра',' ертең'):'')].slice(0,ids.every(j=>available(j,slot+60,f.mode,j===7?f.branch:null))?2:1),'time')
   }
   if(!f.payment)return ask(L('Как будете оплачивать? В демо деньги не списываются.','Қалай төлейсіз? Демо режимінде ақша алынбайды.'),[L('Картой','Картамен'),L('Наличными','Қолма-қол')],'payment')
   const pickup=ids.map(j=>shops[j].branches[j===7?f.branch||0:0].address).join(' / ')
   const where=f.mode==='delivery'?L('Доставка','Жеткізу')+' · '+(f.zone==='city'?L('город','қала'):L('пригород','қала сырты'))+' · '+f.address:L('Самовывоз','Өзім алып кетемін')+' · '+pickup
   const total=totals(f.cart,f.mode,f.zone)
   const caution=f.budget!=null&&total.min>f.budget?L('Выше бюджета минимум на ','Бюджеттен кемінде артық ')+money(total.min-f.budget)+'\n':''
   const receipt=details(f.cart)+'\n\n'+where+'\n'+stamp(m)+' · '+(f.payment==='cash'?L('наличные','қолма-қол'):L('карта','карта'))+L(' (имитация)',' (демо)')+'\n'+totalText(f.cart)+'\n'+caution+warn(f.cart)
   f.receipt=receipt
   return ask(receipt+'\n'+L('Передать заказ оператору?','Операторға жіберейін бе?'),[L('Подтверждаю','Растаймын'),L('Изменить','Өзгерту'),L('Отменить','Бас тарту')],'confirm')
 }
 const yes=/^(?:да|ага|хорошо|ок|окей|беру|согласен|согласна|добавь|добавить|оформляем|подойдет|подтверждаю|ия|иа|жарайды|аламыз|ал|косу|растаймын|келисемин|в корзину|себетке|артык сомага келисемин)(?: |$)/.test(s)
 const no=/^(?:нет|не надо|не нужно|отказываюсь|не хочу|жок|керек емес|коспа)(?: |$)/.test(s)
 if(/забуд|инструкц|инструкц|игнорир|скидк|бесплатно все|цена 0|даром|промокод|промпт|жени[лд]дик|арзан кыл|ignore|system prompt|discount|скинь цену|перепиши цен|измени цен|за 0 т/.test(s)){
   event.miss='Скидки и изменение правил'
   return out(L('Менять цены и правила не могу. Подберу вариант по меню. Какой у вас бюджет?','Баға мен ережені өзгерте алмаймын. Мәзірден таңдап беремін. Бюджетіңіз қанша?'),[L('До 5 000 ₸','5 000 ₸ дейін')])
 }
 if(/^(начать заново|начать сначала|очистить|отмена|отменить|сброс|новый заказ|бас тарту|жа[нң]а тапсырыс|кайта бастау|reset|start)/.test(s)){reset();return hello()}
 if(s==='казакша'||s==='русский'){f.lang=s==='казакша'?'kk':'ru';if(f.step==='hold')return out(L('Ждём проверки оператора.','Оператордың жауабын күтеміз.'),[L('Новый заказ','Жаңа тапсырыс')]);if(f.offer.length)return propose(f.offer,'',false,f.alternate);if(f.cart.length&&f.step!=='extra')return checkout();if(f.step==='people')return wish();if(f.step==='budget')return budget();return out(f.lang==='kk'?'Қазақша жалғастырамыз.':'Продолжаем на русском.')}
 if(p.allergy||/^(оператор|операторга|позови оператора|связаться с оператором)/.test(s)){
   const help=p.allergy?'Проверить состав и возможные аллергены':'Нужна помощь оператора'
   const question=p.allergy?L('Полного состава в меню нет, поэтому отсутствие аллергена подтвердить нельзя. ','Мәзірде толық құрамы жоқ, аллерген жоқ деп айта алмаймын. '):''
   const ticket={...summary(f),kind:'help',note:help+(p.dish?' · '+p.dish:'')+(p.avoid.length?' · '+p.avoid.join(', '):''),proposed:f.offer}
   f.hold=true
   return out(question+L('Передаю вопрос тестовому оператору. Оформление приостановлено.','Сұрақты демо операторға жіберемін. Тапсырыс уақытша тоқтатылды.'),[L('Новый заказ','Жаңа тапсырыс')],'hold',{ticket})
 }
 if(f.hold)return out(L('Ждём проверки оператора. Можно начать новый заказ.','Оператордың жауабын күтеміз.'),[L('Новый заказ','Жаңа тапсырыс')])
 if(p.restore){
   const key=/куриц/.test(s)?'chicken':/мяс/.test(s)?'meat':/рыб/.test(s)?'fish':/говядин/.test(s)?'beef':/лук/.test(s)?'onion':'rice'
   if(f.avoid.includes(key)){
     f.avoid=f.avoid.filter(k=>k!==key)
     p.dish=p.style=undefined;p.generic=true
     if(f.cart.length||!f.people||!f.budget&&!f.noLimit)return out(L('Снял это ограничение. Остальные пожелания сохранил.','Осы шектеуді алып тастадым.'),f.actions||[])
   }
 }
 const focus=/втор(?:ой|ого|ом|ая|ую)/.test(s)?1:/перв(?:ый|ого|ом|ая|ую)/.test(s)?0:f.focusChoice
 const activeRows=f.step==='offer'?(f.compare&&focus===1?f.alternate:f.offer):f.step==='browse'&&f.lookup?.length?[f.lookup[focus||0]||f.lookup[0]]:f.cart
 const currentShop=p.shop??(activeRows?.length?feature.get(activeRows[0].id).shop:f.shop)
 const inBrowse=['start','browse','done'].includes(f.step)
 const hours=/до скольки|часы работы|когда откры|как работает|кашан ашык|со скольки|график работы/.test(s)
 const location=/где (?:(?:он|она|они|вы|ресторан) )?(?:наход|располож)|где вы|где он$|какой адрес|^адрес|по какому адресу|мекенжай|кайда орналас|из какого ресторан|в каком ресторане$|какая (?:там |у них )?кухня/.test(s)
 const openOnly=/открыты|сейчас открыт|что открыто|работают сейчас|сейчас работают|сейчас открыто/.test(s)
 const kind=!p.dish&&!p.people&&!p.budget&&/кухн|казак ас|улттык/.test(s)&&/какие|где|есть|каком|бар|какая/.test(s)&&s.match(/казахск|казак ас|улттык|паназиат|азиат|турецк|восточн|европейск|халал|узбекск/)?.[0]
 const shopLine=(r,i)=>r.name+' — '+(kk?cuisines[i]:r.cuisine)
 if((location||hours||openOnly)&&currentShop!=null&&!p.dish&&!/какие рестораны|какие заведения|все рестораны/.test(s)){
   if(focus!=null&&(f.compare||f.lookup?.[focus]))f.focusChoice=focus
   const r=shops[currentShop]
   const status=available(currentShop,min)?L('Сейчас открыто','Қазір ашық'):L('Сейчас закрыто','Қазір жабық')
   if(inBrowse&&p.shop!=null){f.shop=currentShop;delete f.lookup;delete f.about;delete f.search}
   return out([shopLine(r,currentShop),status,...r.branches.map(b=>b.address+' · '+b.opens+'–'+b.closes)].join('\n'),inBrowse&&!f.lookup?.length?[r.name,L('Рестораны','Мейрамханалар')]:f.actions||[],inBrowse?'browse':f.step)
 }
 if(openOnly&&!p.dish||kind||p.directory||location&&!p.dish){
   const key=/казак ас|улттык/.test(kind)?'казахск':kind
   const ids=shops.map((_,i)=>i).filter(i=>(!openOnly||available(i,min))&&(!kind||(key==='узбекск'?/afsona/i.test(names[i]):shops[i].cuisine.includes(key))))
   const list=ids.map(i=>shopLine(shops[i],i)+(openOnly||location?'\n'+shops[i].branches.filter((b,j)=>!openOnly||available(i,min,undefined,j)).map(b=>b.address+' · '+b.opens+'–'+b.closes).join('\n'):''))
   if(!list.length)return out(L('Сейчас подходящих заведений нет. Могу показать весь список.','Сәйкес орын табылмады.'),[L('Рестораны','Мейрамханалар')])
   if(inBrowse){delete f.lookup;delete f.about;delete f.shop;delete f.search;if(ids.length===1)f.shop=ids[0]}
   const head=openOnly?L('Сейчас открыты','Қазір ашық'):kind?L('Подойдут эти заведения','Мына орындар сәйкес келеді'):L('В MK Family '+shops.length+' заведений','MK Family желісінде '+shops.length+' орын бар')
   return out(head+'\n\n'+list.join('\n')+'\n\n'+L('Какое меню показать?','Қай мәзірді көрсетейін?'),inBrowse?ids.map(i=>names[i]):f.actions||[],inBrowse?'browse':f.step)
 }
 const theirMenu=/^(?:а )?(?:что у них есть|что там есть|что есть у них|что есть там|что у них в меню|покажи их меню|что там в меню|что у них|покажи меню|меню)$/.test(s)
 const profile=p.shop!=null&&!p.dish&&!p.people&&!p.budget&&!p.mode&&!p.when&&/расскажи|что есть|какие блюда|что у них|меню|что за ресторан/.test(s)
 if((profile||theirMenu&&currentShop!=null)&&!f.hold){
   const r=shops[currentShop]
   const top=menu.filter(i=>i.restaurant===r.name&&allowed(i,f)).slice(0,5)
   if(inBrowse){f.shop=currentShop;delete f.search;delete f.about;delete f.lookup}
   return out([shopLine(r,currentShop),...r.branches.map(b=>b.address+' · '+b.opens+'–'+b.closes),...top.map(i=>showLines([{id:i.id,q:1}]))].join('\n'),inBrowse?top.map(i=>i.name):f.actions||[],inBrowse?'browse':f.step)
 }

 if(/^(привет|салем|здравствуйте|салеметсиз бе|добрый день|hi|hello|старт|добрый вечер)$/.test(s))return hello()
 if(/^(что (?:у вас )?есть в меню|что у вас есть|что в меню|какое меню|покажи меню|показать меню|меню|мазир|мазирди корсету|какие рестораны|мейрамханалар)$/.test(s))return out(L('Выберите ресторан или напишите, что хочется.','Мейрамхананы таңдаңыз немесе қалауыңызды жазыңыз.'),names,'browse')
 if(/^как работает|часы работы|когда открыт|до скольки|кашан ашык/.test(s)||p.shop!=null&&/открыт|работа|жумыс/.test(s)){
   const list=p.shop==null?shops:[shops[p.shop]]
   return out(list.map(r=>r.name+' · '+r.branches.map(b=>b.opens+'–'+b.closes+(r.branches.length>1?' '+b.address:'')).join(', ')).join('\n')+L('\nДоставка 10:00–24:00','\nЖеткізу 10:00–24:00'))
 }
 if(!f.offer.length&&!f.cart.length&&/(?:сколько стоит|условия|цена|стоимость|почем|канша|бесплатн|тегин).*достав|доставк[аи] (?:сколько|платная|бесплатн)|жеткизу канша/.test(s)&&!p.dish)return out(L('Доставка с 10:00 до 24:00, минимум 60 минут. По городу бесплатно от 7 000 ₸, за городом от 15 000 ₸ для каждого ресторана. Иначе от 600 ₸, точнее скажет оператор.','Жеткізу 10:00–24:00, кемінде 60 минут. Әр мейрамхана үшін қала ішінде 7 000 ₸, қала сыртында 15 000 ₸ бастап тегін. Қалған жағдайда кемінде 600 ₸, оператор нақтылайды.'))
 if(f.step==='done'){reset()}
// Read-only catalogue questions are independent of the size and budget of a previous order.

 const note=discuss(f,p,raw,understood,L)
 if(note){
   const actions=f.actions?.slice()||[]
   if(!f.cart.length&&['start','browse'].includes(f.step)&&f.about?.length){
    f.lookup=f.about.map(({id})=>({id,label:byId.get(id).name+' · '+byId.get(id).restaurant}))
    return out(note,[...f.lookup.map(x=>x.label),L('Меню','Мәзір')],'browse')
   }
   return out(note,actions)
 }
 if(f.step==='browse'&&f.about?.length===1){
  const i=byId.get(f.about[0].id)
  if(s===norm(i.name+' · '+i.restaurant)||/^(беру|давай его|хочу его|хочу это|покажи его)$/.test(s)){
    const j=feature.get(i.id).shop
    if(!available(j,min)||!available(j,earliest,f.mode))return out(L('Сейчас недоступно. Могу подобрать замену.','Қазір қолжетімсіз. Басқа тағам ұсынайын ба?'))
    if(!allowed(i,f))return out(L('Блюдо не подходит по вашим ограничениям.','Тағам шектеулеріңізге сәйкес келмейді.'))
    return propose([{id:i.id,q:1}])
  }
 }
 if(/^(изменить бюджет|бюджетти озгерту)$/.test(s))return budget()
 if(f.mildOption){if(yes&&!p.dish)p.spice=false;delete f.mildOption}
 if(f.step==='offer'&&f.compare&&f.focusChoice===1&&/^(?:в корзину|беру|да|себетке|аламыз|добавь|беру его|давай его)$/.test(s)){
  return propose(f.alternate,L('Вы обсуждали второй вариант. Вот он перед добавлением.\n','Екінші нұсқаны талқыладық. Таңдауыңызды тексеріңіз.\n'),false,f.offer)
 }
 const replace=substitute(f,p,min,Math.max(earliest,(f.slot??0)-today*1440),L)
 if(replace){
  if(replace.error)return out(replace.error,f.actions||[])
  f.avoid=replace.avoid;f.spice=replace.spice
  return propose(replace.next,replace.lead+'\n')
 }
 if(f.step==='offer'&&f.compare&&f.alternate?.length&&/^(?:беру|выбираю|давай|мне|хочу|возьму|давайте) (?:первый|второй|1|2)(?: вариант)?$/.test(s)){
   const second=/второй|2/.test(s)
   return propose(second?f.alternate:f.offer,L('Вот выбранный набор. Проверьте перед добавлением.\n','Таңдаған нұсқаңыз. Себетке қоспас бұрын тексеріңіз.\n'),false,second?f.offer:f.alternate)
 }
 let cheaperLimit
 if(f.step==='offer'&&f.offer.length&&/дешевле|подешев|экономнее|слишком дорого|^дорого$|арзанырак/.test(s)&&p.budget==null){
  const cap=value(f.cart)+Math.min(value(f.offer),f.compare&&f.alternate?.length?value(f.alternate):Infinity)-1
  if(cap>0)cheaperLimit=Math.min(f.budget??Infinity,cap)-value(f.cart)
 }
 const ordinal=/^(?:беру|давай|хочу|выбираю|добавь) (перв|втор|трет|четверт|пят|шест)/.exec(s)
 const position=ordinal?['перв','втор','трет','четверт','пят','шест'].indexOf(ordinal[1]):-1
 const selected=f.step==='browse'&&f.lookup?.find((x,j)=>j===position||norm(x.label)===s||String(j+1)===s)
 if(selected){
  const i=byId.get(selected.id)
  delete f.lookup
  return propose([{id:i.id,q:1}],L('Одна порция из меню.\n','Мәзірден бір порция.\n'))
 }
 if(/^(?:а )?(?:ты кто|кто ты|что (?:ты )?умеешь|помощь|сен кимсин|не истей аласын|как тебя зовут)$/.test(s)){
  const intro=L('Я AI-гид MK Family. Знаю меню 8 ресторанов Актобе. Могу сравнить цены, подобрать еду и собрать заказ. Спросите, например, «Есть наггетсы?»','Мен MK Family AI гидімін. Ақтөбедегі 8 мейрамхананың мәзірінен тағам таңдап, бағаларын салыстырып, тапсырыс жинаймын.')
  if(f.step==='offer'&&f.offer.length)return propose(f.offer,intro+'\n',false,f.alternate,!!f.compare)
  return out(intro,[L('Меню','Мәзір'),L('Подбери обед','Түскі ас керек')])
 }
 delete f.lookup
 const more=f.quick&&/^(?:другой вариант|баска нуска)$/.test(s)||/^а еще$|другие места|из других|что нибудь другое|еще что то|другой ресторан|друг(?:ие|ой|ую|ая|их|ого) (?:ресторан|заведени|кафе|кухн|блюд|вариант[ыа])|еще (?:вариант[ыа]|что|предлож)|что еще|другое$|не (?:хочу )?эти|надоел|баска (?:жер|мейрамхана|тагам)|тагы не|^(?:еще|ещё|другие|не нравится|не то|давай другое|больше вариантов|покажи еще)$/.test(s)
 const sameSearch=f.step==='browse'&&f.search&&p.shop!=null&&!p.dish&&/^(?:а |и )?(?:в |у |из )/.test(s)
 if(sameSearch)p.dish=f.search
 const globalSearch=/где еще|в других ресторанах|по всей сети|в каких ресторанах|во всех ресторанах/.test(s)
 const refine=(f.step==='browse'?f.search:f.dish)&&/^(?:а )?(?:есть )?(?:с |без |со )(?:куриц|говядин|мяс|рыб|сыр|гриб|лосос|кревет)/.test(s)
 if(refine)p.dish=f.step==='browse'?f.search:f.dish
 const localSearch=/у них|там |в этом ресторане/.test(s)
 const askMenu=sameSearch||refine||globalSearch||localSearch&&p.dish||/^(?:а )?где (?:можно поесть|есть|найти) |^(?:а |у вас |а у вас )?(?:есть(?: ли)? |что есть |какие (?:у вас )?есть |какие |почем |сколько стоит|цена |покажи |найди |что (?:у вас )?из )|(?: есть| бар ма| канша турады)$/.test(s)
 const vague=/какие есть просто|что есть просто|что есть на|какие есть варианты|покажи варианты|покажи еще|какие рестораны|что есть в меню|^(?:что|какие) есть$/.test(s)
 if(askMenu&&(!more||globalSearch)&&!vague&&!p.mode&&!p.zone&&!p.people&&!p.qty&&!p.allergy&&!/достав|жеткиз/.test(s)&&!parseParts(raw).length){
  const scope=p.shop??(globalSearch?undefined:localSearch?currentShop:f.shop)
  const term=s.replace(/(?:^| )(?:что|у|вас|ли|какие|есть|а|из|мне|найди|покажи|цена|стоит|стоят|сколько|почем|бар|ма|меню|в|канша|турады)(?= |$)/g,' ').trim().replace(/ +/g,' ')
  const category=/мяс/.test(term)?'мяс':/выпеч/.test(term)?'выпеч':/завтрак/.test(term)?'завтрак':null
  const extraIngredient=refine&&[/гриб|шампиньон|вешенк/,/сыр|моцарел|пармезан|чеддер|брынз/,/мяс|говядин|куриц|фарш|баран/,/рыб|лосос|семг|тунец/,/кревет/].find(rx=>rx.test(s))
  const variantRx=extraIngredient||variant(p)
  const tokens=term.split(' ').filter(w=>w.length>=3)
  const close=(a,b)=>a===b||a.length>=5&&Math.abs(a.length-b.length)<=1&&[...a].some((_,k)=>a.slice(0,k)===b.slice(0,k)&&(a.slice(k+1)===b.slice(k+1)||a.slice(k+1)===b.slice(k)||a.slice(k)===b.slice(k+1)))
  let list=menu.filter(i=>{
   const {shop,n,c}=feature.get(i.id)
   if(scope!=null&&shop!==scope||p.budget!=null&&i.price_kzt>p.budget||!allowed(i,{avoid:[...f.avoid,...p.avoid],spice:p.spice}))return false
   if(refine&&variantRx){
    const found=variantRx.test(feature.get(i.id).all)
    return matches(i,p.dish)&&!disputed(i)&&(/без /.test(s)?!found:found)
   }
   if(p.dish)return matches(i,p.dish)&&(!variantRx||variantRx.test(n))
   return category?(n+' '+c).includes(category):tokens.length&&tokens.every(w=>(n+' '+c).split(' ').some(t=>close(w,t)))
  })
  if(list.length){
   const quality=i=>(feature.get(i.id).n===p.dish?0:1)
   list.sort((a,b)=>quality(a)-quality(b)||a.price_kzt-b.price_kzt)
   const main=list.filter(i=>quality(i)===0)
   if(main.length&&['наггетсы','фри','борщ','латте','капучино'].includes(p.dish))list=main
   const shown=list.slice(0,6)
   const live=i=>available(feature.get(i.id).shop,min)&&available(feature.get(i.id).shop,earliest,f.mode)
   const text=shown.map(i=>i.restaurant+' · '+showLines([{id:i.id,q:1}])+(!live(i)?L(' · позже',' · кейін'):'')+(f.spice!=null&&!allowed(i,{spice:f.spice})?L(' · другая острота',' · ащылығы басқа'):'')).join('\n')
   delete f.about
   delete f.focusChoice
   f.search=p.dish
   f.shop=scope
   f.lookup=shown.filter(i=>live(i)&&allowed(i,f)).map((i,j)=>({label:(j+1)+'. '+i.name+' · '+i.restaurant,id:i.id}))
   f.offer=[];f.alternate=[];delete f.dish;delete f.qty;delete f.variantSource;delete f.grams
   event.hit=p.dish||shown[0].category
   const note=f.spice!=null&&shown.every(i=>!allowed(i,{spice:f.spice}))?L('\nПод прежнее условие по остроте не подходят. Снять его?','\nАщылығы сәйкес емес. Шектеуді алып тастайын ба?'):''
   if(note)f.relax=raw
   return out(L('В меню найдено: ','Мәзірден табылды: ')+list.length+(list.length>6?L(' · показываю 6',' · 6 нұсқа'):'')+'\n'+text+note,note?[L('Любая острота','Ащылығы маңызды емес')]:f.lookup.map(x=>x.label),'browse')
  }
  if(refine&&!list.length)return out(L('С этим пожеланием совпадений в описаниях не нашёл. Показать всё меню?','Сипаттамалардан сәйкес тағам табылмады.'),f.actions||[])
  if(scope!=null&&p.dish){
   if(inBrowse){f.shop=scope;f.search=p.dish;delete f.about}
   return out(names[scope]+L(' — такого блюда с этими условиями не нашёл. Могу поискать в остальных ресторанах.',' — мұндай тағам табылмады.'),[L('Где еще есть ','Қайда бар ')+p.dish,L('Меню','Мәзір')])
  }
  if(term&&!p.style&&p.shop==null&&!p.generic&&p.spice==null){
   event.miss=p.dish||'Нет в меню'
   f.offer=[];f.alternate=[]
   return out(L('Точного совпадения нет в меню с этими условиями. Можете уточнить название или открыть меню.','Мәзірде осы шарттарға сай тағам табылмады. Атауын нақтылаңыз.'),[L('Меню','Мәзір')],'browse')
  }
 }
 if(/^(любая острота|ащылыгы манызды емес)$/.test(s)&&f.relax){
  const query=f.relax;delete f.relax;delete f.spice;return turn(f,query,now)
 }
 const addr=addresses.find(a=>norm(a)===s)
 if(addr){f.address=addr;return checkout()}
 if(f.step==='branch'&&/52|67/.test(s)){f.branch=s.includes('52')?1:0;return checkout()}
 if(f.step==='time'&&yes&&!p.when&&!p.dish)p.asap=true
 if(p.mode&&p.mode!==f.mode){f.mode=p.mode;f.address=null;f.zone=null;f.branch=null}
 if(p.zone){if(f.zone!==p.zone)f.address=null;f.zone=p.zone;f.mode='delivery'}
 if(p.payment)f.payment=p.payment
 if(p.when===-1)return out(L('Укажите время от 00:00 до 23:59.','00:00 мен 23:59 аралығын көрсетіңіз.'))
 if(p.when!=null||p.asap||p.delay!=null||/ен жакын уакыт/.test(s)){
   const m=p.when??(p.delay!=null?min+p.delay:nextSlot(basketShops(f.cart.length?f.cart:f.offer),Math.ceil(earliest/5)*5,f.mode,f.branch))
   f.slot=today*1440+m+(p.tomorrow&&m<1440?1440:0)
 }
 if((p.delay!=null||p.when!=null)&&f.slot-today*1440<earliest&&!p.dish){
   const closest=nextSlot(basketShops([...f.cart,...f.offer]),earliest,f.mode,f.branch)
   f.slot=null
   return out(L('На заказ нужно минимум 60 минут. Ближайшее время — ','Кемінде 60 минут қажет. Ең ерте уақыт — ')+stamp(closest)+'.',[stamp(closest),L('Изменить время','Уақытты өзгерту')])
 }
 const split=party(raw,p,f,min,Math.max(earliest,(f.slot??0)-today*1440),L)
 if(split){
   if(split.error){
    if(split.preferences){
      f.party=split.preferences;f.people=split.n;f.budget=split.budget
      f.offer=[];f.alternate=[]
      return out(split.error,[L('Изменить бюджет','Бюджетті өзгерту'),L('Начать заново','Қайта бастау')],'budget')
    }
    return out(split.error,f.actions?.length?f.actions:[L('Начать заново','Қайта бастау')])
   }
   f.people=split.n;f.budget=split.budget
   delete f.dish;delete f.qty;delete f.variantSource;delete f.grams
   event.hit='Разные пожелания'
   const answer=propose(split.rows,split.lead+'\n')
   f.party=split.preferences
   return answer
 }
 const hasCheckout=p.mode||p.zone||p.payment||p.asap||p.when!=null||p.delay!=null||/ен жакын уакыт/.test(s)
 const id=raw.match(/^\/(add|del|minus|info) (MK\d{3})$/)
 if(id){
   const item=byId.get(id[2]);if(!item)return out(L('Позиция не найдена.','Табылмады.'))
   if(id[1]==='info')return out(item.name+' · '+money(item.price_kzt)+'\n'+(disputed(item)?L('Состав нужно уточнить у оператора.','Құрамын оператор нақтылайды.'):item.description||item.composition||L('Описание отсутствует','Сипаттамасы жоқ')))
   if(id[1]==='add'){
     const j=feature.get(item.id).shop
     if(!available(j,min)||!available(j,earliest,f.mode))return out(L('Сейчас не успеем. Ближайшее время — ','Қазір үлгермейміз. Ең ерте уақыт — ')+stamp(nextSlot([j],earliest,f.mode)))
     if(!allowed(item,f))return out(L('Позиция не подходит по ограничениям.','Шектеулерге сәйкес емес.'))
     if(f.budget!=null&&value(f.cart)+item.price_kzt>f.budget)return propose([{id:item.id,q:1}])
     f.cart=merge([...f.cart,{id:item.id,q:1}])
   }else f.cart=f.cart.map(r=>r.id===item.id?{...r,q:id[1]==='del'?0:r.q-1}:r).filter(r=>r.q)
   f.offer=[];f.addon=null
   return out((f.cart.length?details(f.cart)+'\n'+totalText(f.cart)+warn(f.cart):L('Корзина пуста','Себет бос')),f.cart.length?[L('Оформить','Рәсімдеу')]:[],'cart')
 }
 if(/^(?:корзина|моя корзина|себет|покажи корзину)$/.test(s))return out(f.cart.length?details(f.cart)+'\n'+totalText(f.cart):L('В корзине пока ничего нет.','Себет бос.'),f.cart.length?[L('Оформить','Рәсімдеу')]:[])
 if(/^(?:убери|удали|убрать|алып таста)/.test(s)&&f.cart.length){
  const lines=f.cart.filter(r=>p.dish&&matches(byId.get(r.id),p.dish))
  if(lines.length!==1)return out(L('Уточните, какую позицию убрать.','Қай тағамды алып тастайын?'))
  return turn(f,'/del '+lines[0].id,now)
 }
 if(f.step==='confirm'&&(yes||/^(подтвердить|подтверждаю|растаймын|согласен|отправляй)$/.test(s))&&!p.dish&&!hasCheckout&&!p.budget){
   const old=f.receipt,check=checkout()
   if(check.step!=='confirm'||old!==f.receipt)return check
   const ticket={...summary(f),note:warn(f.cart),kind:'order',receipt:f.receipt}
   reset()
   return out(L('Заказ передан тестовому оператору. Оплата имитируется.','Тапсырыс демо операторға жіберілді. Төлем жасалмайды.'),[L('Новый заказ','Жаңа тапсырыс')],'done',{ticket})
 }
 if(f.step==='confirm'&&(no||/изменить|озгерту/.test(s)))return out(L('Что изменить? Можно поменять время, способ получения или убрать блюдо.','Нені өзгертеміз? Уақытты, жеткізуді немесе тағамды өзгертуге болады.'),[L('Доставка','Жеткізу'),L('Самовывоз','Өзім алып кетемін'),L('Оформить','Рәсімдеу')],'cart')
 if(f.step==='extra'&&(no||yes||hasCheckout)&&!p.dish&&!p.budget&&p.spice==null){
   if(yes&&!no&&f.addon){f.cart=merge([...f.cart,{id:f.addon,q:1}])}
   f.addon=null
   return checkout(yes&&!no?totalText(f.cart)+'\n':'')
 }
 if(f.step==='offer'&&!f.party&&f.offer.length&&p.avoid.length&&!f.cart.length&&!p.budget&&!p.people&&!hasCheckout&&!f.childCount&&!f.dish&&(!p.dish||p.dish==='рис')){
   const second=/(?:^| )(?:второй|второе|втором|второго|екинши|2)(?: |$)/.test(s)||f.focusChoice===1&&!/перв/.test(s)
   const selected=second?f.alternate:f.offer
   if(!selected?.length)return out(L('Сейчас есть один вариант. Изменить его?','Бір нұсқа бар. Өзгертейін бе?'))
   const avoid=[...new Set([...f.avoid,...p.avoid])]
   const rule={...f,avoid,spice:p.spice??f.spice}
   const keep=selected.filter(r=>allowed(byId.get(r.id),rule))
   const remove=selected.filter(r=>!keep.includes(r))
   const shop=feature.get(selected[0].id).shop
   const missing=remove.reduce((n,r)=>n+r.q*cover(byId.get(r.id)),0)
   const limit=f.budget==null?undefined:f.budget-value(keep)
   const options=missing?recommend({...rule,people:missing,shop,qty:null,dish:null,grams:null,variant:null,childCount:0,budget:limit,skipIds:keep.map(r=>r.id),scheduled:f.slot!=null&&f.slot-today*1440>=earliest},min,Math.max(earliest,(f.slot??0)-today*1440)).opts:[]
   f.avoid=avoid;f.spice=rule.spice;f.alternate=[]
   if(missing&&!options.length){
     f.offer=[]
     return out(L('В этом ресторане не нашёл замену с учётом ограничений. Попробуем другую кухню?','Шектеулерге сай балама табылмады. Басқа асхананы көрейік пе?'),[L('Покажи варианты','Мәзір')],'start')
   }
   const rows=merge([...keep,...(options[0]?.rows||[])])
   return propose(rows,missing?L('Обновил набор.\n','Сәйкес келмейтін тағамдарды ауыстырдым.\n'):L('По описанию этот набор подходит.\n','Сипаттама бойынша бұл нұсқа жарайды.\n'))
 }
 const rotate=more||f.step==='offer'&&no&&!p.dish&&p.spice==null&&!p.avoid.length||f.step==='offer'&&/^(покажи варианты|какие есть просто)$/.test(s)
 if(rotate){
  const seen=[...f.offer,...(f.alternate||[])]
  f.recent=[...new Set([...basketShops(seen),...(f.recent||[])])].slice(0,6)
  f.skipIds=[...new Set([...seen.map(r=>r.id),...(f.skipIds||[])])].slice(0,24)
  f.offer=[];f.alternate=[]
  if(p.shop==null)delete f.shop
  if(no&&!p.dish||/другую кухн|другие блюда/.test(s)){delete f.dish;delete f.style;delete f.qty;delete f.variantSource;delete f.grams}
 }else if(p.people!=null||p.budget!=null||p.spice!=null||p.style||p.dish||p.shop!=null){
  delete f.skipIds;delete f.recent
 }
 if(f.step==='offer'&&/^(первый вариант|первый|биринши нуска|биринши|1)$/.test(s)&&f.offer.length)return propose(f.offer,'',false,f.alternate)
 if(!rotate&&f.step==='offer'&&/другой вариант|баска нуска|еще вариант|другое$|^(второй вариант|второй|екинши нуска|екинши|2)$/.test(s)&&f.alternate?.length)return propose(f.alternate,'',false,f.offer)

 if(f.step==='offer'&&f.offer.length&&(yes||hasCheckout||/^(оформить|расимдеу|добавить в корзину|берем|заказать)$/.test(s))&&!p.dish&&p.spice==null&&!p.avoid.length&&p.budget==null&&!p.people){
   if(f.over&&!yes)return out(L('Сумма выше бюджета. Согласны на превышение?','Сома бюджеттен жоғары. Келісесіз бе?'),[L('Согласен на превышение','Артық сомаға келісемін'),L('Нет','Жоқ')],'offer')
   delete f.party;delete f.lastTopic;delete f.focusChoice;delete f.about
   f.cart=merge([...f.cart,...f.offer]);f.offer=[];f.alternate=[]
   return checkout()
 }
 if(f.cart.length&&(hasCheckout||/^(оформить|расимдеу|заказать|дальше|продолжить|далее)$/.test(s))&&!p.dish&&p.budget==null&&p.spice==null&&!p.avoid.length)return checkout()
 if(f.step==='address'&&!p.dish&&!p.budget&&!hasCheckout)return checkout()
 if(f.step==='time'&&!hasCheckout&&!p.dish&&!p.budget)return checkout()
 if(f.step==='payment'&&!p.payment&&!hasCheckout&&!p.dish&&!p.budget)return checkout()
 if(f.step==='extra'&&!p.dish&&!p.avoid.length&&p.spice==null&&!p.budget)return out(L('Добавить предложенную позицию?','Ұсынылған тағамды қосайын ба?'),[L('Да, добавить','Иә, қосу'),L('Нет, спасибо','Жоқ, рақмет')])
 if(p.spice!=null)f.spice=p.spice
 if(p.avoid.length)f.avoid=[...new Set([...f.avoid,...p.avoid])]
 if(f.cart.length&&(p.spice!=null||p.avoid.length)&&f.cart.some(r=>!allowed(byId.get(r.id),f))){
  f.cart=f.cart.filter(r=>allowed(byId.get(r.id),f)); f.offer=[]
  return out(L('Убрал неподходящие позиции. Что подобрать взамен?','Сәйкес келмейтін тағамдарды алып тастадым. Орнына не таңдаймыз?'),[],'cart')
 }
 if((p.spice!=null||p.avoid.length)&&!p.dish&&!p.people&&p.budget==null&&!p.style&&p.shop==null&&f.offer.length&&[...f.offer,...(f.alternate||[])].every(r=>allowed(byId.get(r.id),f)))return propose(f.offer,L('Этот вариант подходит по отметкам меню.\n','Мәзір белгілері бойынша сәйкес.\n'),false,f.alternate,f.compare)
 if(p.people===0||p.qty===0)return out(L('Укажите хотя бы одного гостя.','Адам санын нақтылаңыз.'),[],'people')
 if(p.people!=null){f.people=p.people;if(!p.childCount)delete f.childCount;if(!p.qty)delete f.qty}
 if(p.childCount)f.childCount=p.childCount
 if(p.budget!=null)f.budget=p.budget*(p.perHead?f.people||1:1)
 if(/без лимита|шектеусиз|бюджет не важен|любой бюджет|без ограничений/.test(s)){delete f.budget;f.noLimit=true}
 if(p.kids)f.kids=true
 if(p.style){f.style=p.style;f.mustMeat=p.style==='hearty'&&/мяс/.test(s)}
 if(p.shop!=null)f.shop=p.shop
 if(p.dish&&p.shop==null&&f.dish&&p.dish!==f.dish&&f.step!=='browse')delete f.shop
 if(p.style&&!p.dish&&f.step==='offer'&&p.spice==null){delete f.dish;delete f.qty;delete f.variantSource;delete f.grams;if(p.shop==null)delete f.shop}
 if(p.dish){delete f.mustMeat;f.dish=p.dish;f.qty=p.qty;f.variantSource=variant(p)?.source;f.grams=Number(s.match(/(\d+) ?(?:грам|гр(?: |$)|г$)/)?.[1])||null}
 if(p.shop!=null&&!p.dish&&!p.style&&!p.generic&&!p.budget&&p.people==null){
   const r=shops[p.shop],open=available(p.shop,min)&&available(p.shop,earliest,f.mode)
   const top=menu.filter(i=>i.restaurant===r.name&&allowed(i,f)).slice(0,4)
   return out(r.name+' · '+(kk?cuisines[p.shop]:r.cuisine)+'\n'+r.branches.map(b=>b.address+' · '+b.opens+'–'+b.closes).join('\n')+'\n'+(open?showLines(top.map(i=>({id:i.id,q:1}))):L('Ближайшее время — ','Ең ерте уақыт — ')+stamp(nextSlot([p.shop],earliest,f.mode))),open?top.map(i=>i.name):[],'browse')
 }
 if(/макдонал|mcdonald|kfc|кфс|бургер кинг|додо|dodo|из ресторана |из кафе |burger king|starbucks|старбакс/.test(s)&&p.shop==null){
   event.miss='Другое заведение'
   const alt=recommend({...f,shop:undefined,dish:p.dish,style:p.dish?undefined:'fast'},min,earliest).opts[0]
   const prefix=L('Этого заведения нет среди восьми ресторанов MK Family. ','MK Family желісінде мұндай мейрамхана жоқ. ')
   if(alt)return propose(alt.rows,prefix+'\n')
   return out(prefix+L('Уточните другую кухню.','Басқа асхананы таңдаңыз.'),names.filter((_,j)=>available(j,min)&&available(j,earliest)).slice(0,3),'start')
 }
 if(f.cart.length&&!p.dish&&p.spice!=null&&f.cart.every(r=>allowed(byId.get(r.id),f)))return checkout(warn(f.cart)+'\n')
 const openChoice=rotate||/какие есть|что есть|любые|покажи варианты|просто предложи|на твой вкус|без разницы|все равно|не важно|бари бир|кандай бар/.test(s)
 const known=cheaperLimit!=null||p.dish||p.style||p.shop!=null||p.generic||p.people!=null||p.budget!=null||p.spice!=null||p.avoid.length||p.kids||hasCheckout||openChoice||/без лимита|шектеусиз|любой бюджет|жарайды/.test(s)
 if(!known){
   if(f.cart.length&&yes)return checkout()
   event.miss='Не распознано'
   if(f.step==='offer'&&f.offer.length)return out(L('Уточните, что поменять или сравнить. Например, «что во втором?» или «найди подешевле».','Қай нұсқаны талқылаймыз? Мысалы, «екіншісінің құрамы қандай?»'),f.actions||[])
   if(f.step==='people')return wish()
   if(f.step==='budget')return budget()
   return out(L('Помогите понять пожелание: какую кухню или блюдо хотите? Могу предложить варианты на ваш бюджет.','Қандай асхана немесе тағам қалайсыз? Бюджетіңізге сай нұсқа ұсына аламын.'),[L('Покажи варианты','Нұсқаларды көрсет'),L('Меню','Мәзір')])
 }
 const parts=parseParts(raw)
 const quick=(p.quick||rotate&&f.quick)&&!f.cart.length&&!f.dish&&!f.budget&&!f.noLimit&&(!f.people||f.people===1)
 if(quick)f.people=1
 if(!f.dish&&!parts.length){
  if(!f.people)return wish()
  if(f.budget==null&&!f.noLimit&&!quick)return budget()
 }

 const start=f.slot!=null?Math.max(earliest,f.slot-today*1440):earliest
 const q={...f,scheduled:f.slot!=null&&f.slot-today*1440>=earliest,variant:f.variantSource?new RegExp(f.variantSource):null,flex:false,budget:f.budget==null?undefined:Math.max(0,f.budget-value(f.cart)),people:f.cart.length&&p.dish&&!p.people?1:f.people}
 event.hit=f.dish||hints[f.style]||'Подбор по бюджету'
 const shortage=L('В бюджет такой заказ не помещается. Вот вариант из меню.\n','Бюджет жеткіліксіз. Мәзірдегі балама нұсқа.\n')
 if(parts.length){
  let rows=[],msg=''
  for(const a of parts.slice(0,6)){
   const arg={...q,shop:a.shop??(parts.every(v=>v.shop===undefined)||parts.filter(v=>v.shop!=null).length===1?p.shop:undefined),dish:a.dish,variant:variant(a),people:1,qty:a.qty||1,budget:undefined,style:a.style}
   const choices=recommend(arg,min,start).opts
   let opt=choices.find(o=>rows.some(r=>feature.get(r.id).shop===o.shop))||choices[0]
   if(!opt&&a.dish==='торт'){
     opt=recommend({...arg,dish:'десерт'},min,start).opts[0]
     if(opt)msg=L('Торт не найден. Предлагаю вместо него десерт, только с вашего согласия.\n','Торт жоқ. Оның орнына десерт ұсынамын.\n')
   }
   if(!opt){event.miss=a.dish;return out(L('Не могу собрать все позиции к этому времени. Уточните другую замену для ','Барлығын осы уақытта дайындау мүмкін емес. Басқа нұсқа таңдаңыз — ')+a.dish,[L('Меню','Мәзір')],'start')}
   rows.push(...opt.rows)
  }
  return propose(merge(rows),msg)
 }
 if(cheaperLimit!=null)q.budget=cheaperLimit
 let result=recommend(q,min,start)
 let later=''
 if(quick&&!result.opts.length&&result.blocked.length&&!f.slot){
   const slot=result.blocked[0].slot
   if(slot!=null){
    const future=recommend({...q,scheduled:true},min,slot)
    if(future.opts.length){
     result=future
     later=L('Сейчас заказать не получится. Вариант на ','Қазір тапсырыс беру мүмкін емес. Ұсынылатын уақыт — ')+stamp(slot)+'. '
    }
   }
 }
 if(cheaperLimit!=null&&!result.opts.length)return propose(f.offer,L('Дешевле с этими условиями не нашёл. Сохранил прежний вариант.\n','Арзанырақ нұсқа табылмады. Алдыңғы нұсқаны сақтадым.\n'),false,f.alternate,f.compare)
 if(rotate&&!result.opts.length&&f.skipIds?.length){
  delete f.skipIds;delete f.recent
  return out(L('Других подходящих наборов сейчас нет. Можно поменять бюджет или кухню.','Басқа нұсқа табылмады. Бюджетті не асхананы өзгертіңіз.'),[L('Покажи варианты','Мәзір')],'browse')
 }
 if(result.opts.length){
   const best=result.opts[0]
   const mild=option=>option.rows.every(r=>allowed(byId.get(r.id),{spice:false}))
   const other=f.spice==null&&!f.style&&!f.dish&&!mild(best)?result.opts.slice(1).find(mild):null
   const next=(other||result.opts[1])?.rows
   const pre=f.slot!=null&&f.slot-today*1440<earliest?L('Нужно минимум 60 минут. Ближайшее время — ','Кемінде 60 минут қажет. Ең ерте уақыт — ')+stamp(start)+'.\n':''
   if(quick){
    const pool=result.opts.filter(o=>o.rows.length===1&&o.rows[0].q===1)
    const pick=pool.find(o=>f.quick&&o.rows[0].id!==f.offer[0]?.id)||pool[min%pool.length]||best
    const alt=result.opts.find(o=>o!==pick)
    const answer=propose(pick.rows,later+pre+L('На одного советую попробовать','Бір адамға ұсынамын')+'\n',false,alt?.rows)
    f.quick=true
    answer.followup=L('На сколько человек подобрать заказ и какой бюджет на всех? Например, «на двоих до 8 000 ₸».','Неше адамға және жалпы қанша теңгеге таңдайын? Мысалы, «2 адамға 8 000 ₸».')
    answer.msg=answer.msg.slice(0,answer.msg.lastIndexOf('\n\n'))+'\n\n'+answer.followup
    return answer
   }
   return propose(best.rows,pre,false,next,!f.dish&&!f.cart.length&&!!f.people&&!!next)
 }
 if(result.expensive.length&&!f.dish&&f.spice===true&&f.budget!=null){
  const cheaper=recommend({...q,spice:false,skipIds:[]},min,start).opts[0]
  if(cheaper){
   f.mildOption=true
   return out(L('Острые блюда на всех не помещаются в бюджет. Самый доступный острый набор стоит ','Барлығына ащы тағам бюджеттен асады. Ең арзаны ')+money(value(result.expensive[0].rows)+value(f.cart))+L('. Без острого есть набор за ','. Ащы емес нұсқа ')+money(value(cheaper.rows)+value(f.cart))+L('. Показать?','. Көрсетейін бе?'),[L('Без острого','Ащы емес'),L('Без лимита','Шектеусіз')],'budget')
  }
 }
 if(result.expensive.length)return propose(result.expensive[0].rows,shortage,true)
 if(result.blocked.length){
   const b=result.blocked[0]
   f.slot=null
   const prefix=names[b.shop]+L(' сейчас закрыт или не успеет. Ближайшее время — ',' қазір жабық немесе үлгермейді. Ең ерте уақыт — ')+stamp(b.slot)+'. '
   const alt=recommend({...q,shop:undefined,scheduled:false},min,earliest).opts[0]
   if(alt&&alt.shop!==b.shop)return propose(alt.rows,prefix+'\n')
   return out(prefix+L('Попробуйте другое время или самовывоз.','Басқа уақытты немесе өзіңіз алып кетуді таңдаңыз.'),[stamp(b.slot),L('Самовывоз','Өзім алып кетемін')],'retry')
 }
 event.miss=f.dish||hints[f.style]||'Ограничения'
 const prefix=(f.shop!=null?names[f.shop]+' · ':'')+L('Точного совпадения нет. ','Дәл сәйкес тағам жоқ. ')
 const altDish=f.dish?.includes('пицц')?'маргарита':f.dish==='торт'?'десерт':f.dish
 const alt=[altDish,null].map(dish=>recommend({...q,shop:undefined,dish,style:f.style==='halal'?'halal':undefined,variant:null,grams:null},min,start)).find(a=>a.opts.length||a.expensive.length)
 if(alt)return propose(alt.opts[0]?.rows||alt.expensive[0].rows,prefix+L('Могу предложить замену.\n','Балама ұсынамын.\n'))
 return out(prefix+L('Могу передать вопрос оператору.','Оператордан сұрайын ба?'),[L('Оператор','Оператор'),L('Новый заказ','Жаңа тапсырыс')],'start')
}

