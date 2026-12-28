import {menu,byId,feature,disputed,cover,money,value,totals,norm,exclude,allowed,merge} from './catalog.mjs'
import {matches,recommend} from './recommend.mjs'
import {parse} from './language.mjs'

const item=r=>byId.get(r.id)
const title=rows=>rows.map(r=>(r.q>1?r.q+' × ':'')+item(r).name).join(', ')
const restaurant=rows=>[...new Set(rows.map(r=>item(r).restaurant))].join(' + ')
const grams=rows=>rows.every(r=>item(r).weight_g)?rows.reduce((n,r)=>n+r.q*item(r).weight_g,0):null
const seats=rows=>rows.reduce((n,r)=>n+r.q*cover(item(r)),0)
const textOf=i=>disputed(i)?'':(i.composition||i.description||'').trim().replace(/,(?=\p{L})/gu,', ').replace(/[.! ]+$/,'')
const hasHeat=i=>i.spiciness==='острое'||/остр\p{L}* пер|остр\p{L}* соус/u.test(i.spiciness_note)
const which=s=>/(?:^| )(?:втор\p{L}*|екинши\p{L}*|2 вариант\p{L}*|вариант 2)(?: |$)/u.test(s)?1:/(?:^| )(?:перв\p{L}*|биринши\p{L}*|1 вариант\p{L}*|вариант 1)(?: |$)/u.test(s)?0:null
const editing=s=>/замен|поменя|вместо|убери|исключи|алып таста|ауыстыр/.test(s)
const subjects={meat:/мяс|ет бар/,rice:/рис(?: |$)|куриш/,chicken:/кури|тауык/,beef:/говядин|сиыр ет/,onion:/лук|пияз/,fish:/рыб|балык/,pork:/свинин|шошка/,milk:/молок|молоч|сут бар/,nuts:/орех|жангак/,egg:/яйц|яиц|жумыртка/,gluten:/глютен/,cheese:/сыр(?:ом|а| |$)|иримшик/,pepper:/перец|перца|бурыш/}
const ingredient=s=>Object.keys(subjects).find(k=>subjects[k].test(s))
const ingredientRx=k=>exclude[k]||subjects[k]
export function topicOf(s){
 if(editing(s)||/^(?:добавь|закажи|хочу |без |давай |подбери |убрать |беру )/.test(s))return null
 if(/^(?:спасибо|благодарю|рахмет|ракмет|круто|супер|отлично)(?: большое| тебе)?$/.test(s))return 'thanks'
 if(/почему|чем тебе нравится|зачем именно|зачем ты|чем хорош|обоснуй|неге |неликтен/.test(s))return 'why'
 if(/калори|ккал|бжу|кбжу/.test(s))return 'nutrition'
 if(/сколько весит|сколько весят|хватит ли|нам этого хватит|на сколько человек рассчитан|на сколько персон|нам хватит|наедимся|сколько порци|какой вес|сколько (?:там )?грам|граммовк|салмагы|жете ме|(?:како|котор|из них|из этих|что из|кайсы).*(?:сытне|плотне|больше|тойымды|полегче|легче)/.test(s))return 'size'
 if(/в каком ресторане дешевле|салыстыр|что порекомендуешь из|что ты посоветовал бы|что посоветуешь из|какой бы ты|плюсы и минусы|сравни|из этих|из двух|лучше взять|из предложенных|из них посовету|отлича|отличи|разниц|выгоднее|что лучше|какой лучше|что бы ты|ты бы (?:взял|выбрал)|какой (?:из них|вариант)|кайсысын|айырмаш|кайсысы арзан|(?:что|какое|какой|где|из них).*дешевле/.test(s))return 'compare'
 if(/(?:он|она|они|блюдо|второй|первый|оно) остр|насколько остр|сильно остр|что остр|это остр|остр\p{L}* ли|там остр|острее|менее остр|ащы ма|кайсысы ащы/u.test(s))return 'heat'
 if(/что в первой|что во второй|что значит|что во втором|что в нем|что в них|что в ролл|из каких ингредиентов|что будет во втором|в составе|входит|из чего|что такое|расскажи|состав|что за |что (?:там|внутри|во |в первом|в этом|в нем|в ней)|что с чем|поподробнее|подробнее|опиши|на вкус|курам|неден жасал|не киреди|кандай тагам|(?:а )?(?:во )?(?:втором|первом) что/.test(s))return 'ingredients'
 if(/(?:там|тут|в нем|в ней|в них|в этом|в этих|в первом|во втором|внутри|они с |он с |она с |есть ли в |бар ма)/.test(s)&&ingredient(s))return 'ingredient'
 if(/сколько (?:он|она|они|это|оно) сто|сколько сто(?:ит|ят) (?:он|она|они|оно)|какая цена|во сколько обойд|сколько (?:выйдет|получится|всего|с каждого|на человека|остается)|сколько стоит (?:перв|втор|эт)|по сколько|с доставкой сколько|сколько с доставкой|адам басына канша/.test(s))return 'price'
 if(/^(?:а |и )?(?:во |в )?(?:первый|второй|первом|втором|бириншиси|екиншиси)(?: вариант)? (?:какой|как|ше)$/.test(s))return 'ingredients'
 return null
}

function heat(rows,L){
 const notes=rows.map(item).filter(i=>i.spiciness_note).map(i=>i.name+' — '+i.spiciness_note)
 const hot=rows.map(item).filter(i=>i.spiciness==='острое')
 if(notes.length&&!hot.length&&rows.some(r=>hasHeat(item(r))))return L('Есть уточнение по остроте. ','Ащылығы туралы ескерту бар. ')+notes.join('. ')+'.'
 if(hot.length&&notes.length&&rows.length===1)return L('Учтите, ','Ескеріңіз, ')+item(rows[0]).spiciness_note+'.'
 const summary=hot.length?L('Острое по меню: ','Мәзірде ащы деп көрсетілген тағамдар: ')+hot.map(i=>i.name).join(', '):L('По меню неострое','Мәзір бойынша ащы емес')
 return [summary,...notes].join('. ')+'.'
}

function describe(i,L){
 const body=textOf(i)
 return i.name+' · '+i.restaurant+' · '+[i.portion,money(i.price_kzt)].filter(Boolean).join(' · ')+'\n'+(body?body+'.':L('Точного состава нет, его лучше уточнить у оператора.','Нақты құрамын оператордан сұраған дұрыс.'))
}

function compare(a,b,L,topic){
 const x=value(a),y=value(b), diff=Math.abs(x-y)
 const line=rows=>{
  const body=rows.length===1&&item(rows[0]).composition?title(rows)+' ('+textOf(item(rows[0]))+')':title(rows)
  return restaurant(rows)+' — '+money(value(rows))+'. '+body+'. '+heat(rows,L)
 }
 const cheap=restaurant(x<y?a:b)
 const saving=diff?L('В '+cheap+' дешевле на ','Арзанырақ нұсқа — '+cheap+'. Айырмасы ')+money(diff)+'.':L('Цена одинаковая.','Бағасы бірдей.')
 const spicy=rows=>rows.some(r=>hasHeat(item(r)))
 const other=spicy(a)!==spicy(b)?L(' Если не любите острое, я бы выбрал ',' Ащы ұнамаса, мына нұсқаны ұсынамын: ')+restaurant(spicy(a)?b:a)+'.':''
 const weight=grams(a)&&grams(b)&&grams(a)!==grams(b)?L(' По весу больше у ',' Салмағы көбірек нұсқа — ')+restaurant(grams(a)>grams(b)?a:b)+' (+'+Math.abs(grams(a)-grams(b))+' г).':''
 const advice=diff&&Math.abs(diff)>=300?L('Если важна цена, я бы выбрал '+cheap+'. Разница ', 'Бағасына қарасақ, '+cheap+' тиімді. Айырмасы ')+money(diff)+'.':saving
 return advice+weight+other+'\n\n'+line(a)+'\n'+line(b)
}

function size(rows,f,L){
 const n=seats(rows), w=grams(rows)
 const line=restaurant(rows)+' — '+(w?w+L(' г всего',' г барлығы')+(f.people>1?' (≈ '+Math.round(w/f.people)+L(' г на человека',' г адам басына')+')':''):L('общий вес не указан','жалпы салмағы көрсетілмеген'))
 const combos=rows.filter(r=>cover(item(r))>1)
 return line+'. '+(combos.length?title(combos)+L(' — по меню на ',' — мәзір бойынша ')+combos.reduce((v,r)=>v+r.q*cover(item(r)),0)+L(' чел.',' адамға.'):L('Порций по меню: ','Мәзірдегі порция саны: ')+n+'.')
}

function why(rows,f,L){
 const bill=totals([...f.cart,...rows],f.mode,f.zone),left=f.budget-bill.min
 const names=title(rows)
 const lead=f.people&&seats(rows)===f.people&&cover(item(rows[0]))>1?L('Вы просили на '+f.people+' чел. Этот набор можно разделить на всех: '+names+'.','Топқа шақ келетін '+names+' таңдадым.'):
 rows.length>1?L(restaurant(rows).includes(' + ')?'Объединил блюда из нескольких ресторанов: ':'В '+restaurant(rows)+' можно взять разные блюда в одном месте: ','Бір жерден бірнеше тағам алуға болады: ')+names+'.':L('Я бы взял ','Мен мынаны ұсынар едім: ')+names+'.'
 const body=rows.length===1&&textOf(item(rows[0]))?L(' В меню указано: ',' Мәзірдегі сипаттамасы: ')+textOf(item(rows[0]))+'.':''
 const reason=f.budget!=null?(left>=0?L('До вашего лимита остаётся ','Бюджеттен қалатыны '):L('Выше вашего лимита на ','Бюджеттен артық сома '))+money(Math.abs(left))+(bill.fee?L(' при минимальной цене доставки.',' (ең төменгі жеткізу бағасымен).'):'.'):L('Блюда обойдутся в ','Тағамдар бағасы ')+money(value(rows))+'.'
 const each=f.people>1&&!f.cart.length?L(' На человека получается около ',' Әр адамға шамамен ')+money(Math.round(bill.goods/f.people))+'.':''
 return lead+body+each+' '+reason+' '+heat(rows,L)
}

export function discuss(f,p,raw,ai,L){
 const s=p.s,active=f.step==='offer'&&f.offer.length>0
 const pair=active&&f.compare&&f.alternate?.length
 const follow=/^(?:а |и )?(?:во |в |про )?(?:первом|втором|второй|первый|первого|второго|екиншиси|бириншиси)(?: варианте| ше)?$/.test(s)&&(/^(а |и |во |в |про )/.test(s)||raw.includes('?')||/ ше$/.test(s))
 let topic=(follow&&(f.lastTopic||'ingredients'))||topicOf(s)||ai?.topic
 if(active&&/^(?:а )?что (?:по)?сытнее$/.test(s)&&pair)topic='size'
 if((active||f.cart.length)&&/достав|жеткиз/.test(s)&&/сколько|стоим|выйдет|бесплатн|почем|канша/.test(s))topic='delivery'
 if(topic==='ingredient'&&!active&&!f.cart.length&&!f.about?.length&&!f.lookup?.length)return
 if(topic==='ingredient'&&/бар ма$/.test(s)&&p.dish&&!/онда|курам/.test(s))return
 if((active||f.cart.length||f.about?.length)&&/остр|ащы/.test(s)&&(/(?:он|они|она|оно|блюдо|набор|втор|перв|там|это|насколько|очень|сильно|тым |катты )/.test(s)&&raw.includes('?')&&!/без остр|можно|замен/.test(s)))topic='heat'
 if((active||f.cart.length)&&/^(?:а )?(?:с )?доставк(?:а|ой|у|и)(?: по городу| за город)?$/.test(s)&&raw.includes('?')&&f.step!=='mode')topic='delivery'
 if(!topic||editing(s)||raw.startsWith('/')||p.allergy)return
 if(topic==='thanks')return L('Пожалуйста! Если захочется что-то поменять, скажите.','Оқасы жоқ! Бір нәрсені өзгерткіңіз келсе, айтыңыз.')
 if(topic==='nutrition')return L('В меню нет проверенных данных о калориях и БЖУ. Могу сравнить вес порций и рассказать о составе.','Мәзірде калория мен қоректік құндылық көрсетілмеген. Салмағы мен құрамын салыстыра аламын.')
 const index=which(s)??(ai?.choice?ai.choice-1:null)
 const subject=ingredient(s)||(follow?f.lastIngredient:null)
 if(topic==='ingredient'&&subject)f.lastIngredient=subject
 if(follow&&topic==='compare')topic='ingredients'
 const both=pair&&index==null&&['compare','size','heat','price','ingredient','delivery'].includes(topic)&&!follow&&(!/там|в этом|в нем|он |она /.test(s)||f.focusChoice==null)
 let pos=index??(f.focusChoice||0)
 const lookup=f.step==='browse'?f.lookup:null
 if(index===1&&!pair&&!lookup?.[1]&&active)return L('Сейчас показан один вариант. Попросите подобрать другой, если хотите сравнить.','Қазір бір нұсқа көрсетілді. Басқа нұсқаны сұрай аласыз.')
 let rows=active?(pos===1&&pair?f.alternate:f.offer):lookup?.length?[{id:lookup[pos]?.id||lookup[0].id,q:1}]:f.cart
 const info=topic==='ingredients'||topic==='ingredient'
 if(info&&p.dish&&topic!=='ingredient'&&!follow){
  const candidates=[...rows,...(pair&&index==null?f.alternate:[])].filter(r=>matches(item(r),p.dish))
  if(candidates.length){rows=candidates;delete f.about}
  else{
   const found=menu.filter(i=>matches(i,p.dish)&&(p.shop==null||feature.get(i.id).shop===p.shop))
   const exact=found.filter(i=>feature.get(i.id).n===p.dish)
   if(!found.length)return L('Не нашёл такого блюда в меню. Уточните название, пожалуйста.','Мәзірден табылмады. Атауын нақтылаңыз.')
   rows=(exact.length?exact:found).slice(0,2).map(i=>({id:i.id,q:1}))
   f.about=rows
  }
 }else if(f.about?.length&&index==null&&topic!=='compare'&&!both)rows=f.about
 if(!rows?.length)return L('Какое блюдо вас интересует? Напишите его название, и я проверю меню.','Қай тағам қызықтырады? Атауын жазсаңыз, мәзірден қараймын.')
 if(index!=null)f.focusChoice=index
 else if(both)delete f.focusChoice
 f.lastTopic=topic
 const sets=both?[f.offer,f.alternate]:[rows]
 if(topic==='compare'){
  if(pair)return compare(f.offer,f.alternate,L,topic)
  if(lookup?.length>=2)return compare([{id:lookup[0].id,q:1}],[{id:lookup[1].id,q:1}],L,topic)
 }
 if(topic==='size'){
  const [a,b]=sets.map(grams)
  const tip=a&&b&&a!==b?L('По весу больше у ','Салмағы көбірек нұсқа — ')+restaurant(a>b?sets[0]:sets[1])+' ('+Math.abs(a-b)+L(' г разницы). ',' г айырма). '):''
  return tip+sets.map(r=>size(r,f,L)).join('\n')+L('\nСытость зависит и от состава. Калорийность в меню не указана.','\nТойымдылық құрамына да байланысты. Калориясы көрсетілмеген.')
 }
 if(topic==='heat')return sets.map(r=>restaurant(r)+'. '+heat(r,L)).join('\n')
 if(topic==='delivery'){
  return sets.map(r=>{
   const explain=zone=>{
    const bill=totals(active?[...f.cart,...r]:r,'delivery',zone)
    return (zone==='city'?L('По городу','Қала ішінде'):L('За город','Қала сыртына'))+(bill.fee?L(' курьер от ',' курьер кемінде ')+money(bill.fee)+L(', всего от ', ', барлығы кемінде ')+money(bill.min):L(' бесплатно, всего ',' тегін, барлығы ')+money(bill.goods))+'.'
   }
   return restaurant(r)+' · '+(p.zone?[p.zone]:['city','suburb']).map(explain).join(' ')
  }).join('\n')+L('\nДоставка с 10:00 до 24:00, минимум 60 минут. Точную плату за курьера уточнит оператор.','\nЖеткізу 10:00–24:00, кемінде 60 минут. Бағасын оператор нақтылайды.')
 }
 if(topic==='price'&&lookup?.length)return showPrice(rows)
 function showPrice(group){return group.map(r=>item(r).name+' · '+item(r).restaurant+' — '+money(item(r).price_kzt)).join('\n')}
 if(topic==='price')return sets.map(r=>{
  const bill=totals(active?[...f.cart,...r]:r,f.mode,f.zone)
  return restaurant(r)+' — '+(bill.fee?L('от ','кемінде '):'')+money(bill.min)+(f.people>1?' (≈ '+money(Math.round(bill.min/f.people))+L(' на человека',' адам басына')+')':'')+(!f.mode||f.mode==='delivery'&&!f.zone?L(' без доставки.',' жеткізусіз.') :'.')
 }).join('\n')
 if(topic==='ingredient'&&subject){
  const rx=ingredientRx(subject)
  const names=sets.flat().map(item).filter(i=>!disputed(i)&&rx.test(feature.get(i.id).all)).map(i=>i.name)
  return (names.length?L('Да, в меню это указано для ','Мәзір бойынша бар: ')+names.join(', ')+'. ':L('В описании '+restaurant(sets.flat())+' упоминания нет. ','Сипаттамада көрсетілмеген. '))+L('Состав может быть неполным. Если это важно, уточните у оператора.','Құрамы толық болмауы мүмкін. Оператордан нақтылаңыз.')
 }
 if(info)return rows.map(r=>(r.q>1?L('В наборе ','Жиынтықта ')+r.q+L(' шт., цена за одну порцию.\n',' дана, бағасы бір порцияға.\n'):'')+describe(item(r),L)).join('\n\n')+'\n'+heat(rows,L)
 return why(rows,f,L)
}

// Change only the requested line. Never silently turn a replacement into a new order.
export function substitute(f,p,min,start,L){
 if(f.step!=='offer'||!f.offer.length||!/(?:замен|поменя|вместо|ауыстыр)/.test(p.s))return
 if(f.party)return {error:L('У гостей разные пожелания. Уточните новый набор одной фразой, например «одному суп, двоим плов».','Қонақтардың қалауы әртүрлі. Жаңа тапсырысты бір сөйлеммен жазыңыз.')}
 const pos=which(p.s)??f.focusChoice??0
 const rows=pos===1&&f.compare?f.alternate:f.offer
 const parts=p.s.split(/(?:замен\p{L}*|поменя\p{L}*|вместо) /u)
 if(parts.length<2||!rows?.length)return
 const [source,target]=parts.at(-1).split(/ (?:на|в пользу) /)
 const from=parse(source).dish
 const to=target?parse(target).dish:null
 if(!from||target&&!to)return {error:L('Какое блюдо заменить и на что? Например, «замени рис на суп».','Қай тағамды немен ауыстырайын?')}
 const changed=rows.filter(r=>matches(item(r),from)||from==='рис'&&/плов|ризотто/.test(feature.get(r.id).n))
 if(!changed.length)return {error:L('В этом варианте такого блюда не вижу. Здесь ','Бұл нұсқада ондай тағам жоқ. Мұнда ')+title(rows)+'.'}
 const keep=rows.filter(r=>!changed.includes(r)), missing=seats(changed)
 const away=from==='рис'?['rice']:from==='курица'?['chicken']:from==='рыба'?['fish']:[]
 const avoid=[...new Set([...f.avoid,...p.avoid,...away])]
 const shop=feature.get(changed[0].id).shop
 const rule={...f,shop,people:missing,qty:null,childCount:0,dish:to,variant:null,grams:null,avoid,spice:p.spice??f.spice,
  style:f.style==='halal'?'halal':undefined,scheduled:f.slot!=null,skipIds:rows.map(r=>r.id),budget:f.budget==null?undefined:f.budget-value([...keep,...f.cart])}
 const option=recommend(rule,min,start).opts[0]
 if(!option||!keep.every(r=>allowed(item(r),rule)))return {error:L('В этом ресторане подходящей замены не нашёл. Оставил подборку как была. Посмотреть другие рестораны?','Бұл мейрамханадан балама табылмады. Бұрынғы нұсқаны сақтадым. Басқа мейрамхана қараймыз ба?')}
 const next=merge([...keep,...option.rows])
 const delta=value(next)-value(rows)
 return {next,avoid,spice:rule.spice,lead:L('Заменил ','Ауыстырдым ')+title(changed)+' → '+title(option.rows)+'. '+(keep.length?L('Остальное оставил. ','Қалғанын сақтадым. '):'')+(delta?L('Разница ','Айырмасы ')+(delta>0?'+':'−')+money(Math.abs(delta))+'.':L('Цена та же.','Бағасы өзгермеді.'))}
}

const counts={я:1,мне:1,ей:1,ему:1,он:1,она:1,друг:1,подруга:1,девушка:1,девушке:1,жена:1,муж:1,сын:1,дочь:1,один:1,одна:1,одному:1,одной:1,другому:1,второму:1,биреуи:1,бир:1,два:2,двое:2,двух:2,двоих:2,троих:3,четверых:4,двоим:2,двум:2,две:2,еки:2,трое:3,три:3,троим:3,уш:3,четверо:4,четыре:4,пятеро:5,пять:5}
const number=w=>Object.hasOwn(counts,w)?counts[w]:(/^\d{1,2}$/.test(w)?Number(w):0)
export function party(raw,p,f,min,start,L){
 if(f.cart.length||p.allergy||f.step==='confirm'||p.childCount||p.qty&&/^\d+ (?:пицц|донер)/.test(p.s))return
 const clauses=raw.toLowerCase().replace(/(\S)\s+(?=(?:двое|трое|одному|один|другому|остальные|двоим|троим) (?:хот|не |буд|плов|пиц|суп|донер|бургер|без |остр|куриц|ролл))/gu,'$1, ').split(/[,;.!?]|\s+(?:а|и|но|және|ал)\s+/).map(norm).filter(Boolean)
 let groups=[]
 for(let s of clauses){
  s=s.replace(/^(?:а |но |из них |для |из нас )+/,'')
  const [first,...tail]=s.split(' ')
  const rest=/^(остальные|остальным|калганы)$/.test(first)
  const count=number(first)
  if(!count&&!rest||!tail.length||/^(?:человек|чел|гост|адам|тыс|мын|к |тг|тенге|взросл)/.test(tail[0]))continue
  const pref=parse(tail.join(' '))
  if(/^(?:я|мне|он|она)$/.test(first)&&/^(?:с |хочу ужин|хочу обед)/.test(tail.join(' ')))continue
  if(!pref.dish&&!pref.avoid.length&&pref.spice==null&&!pref.style)continue
  groups.push({count,rest,pref})
 }
 if(f.party&&groups.length===0&&p.people&&p.people!==f.party.n&&!p.dish)return {error:L('Кому какое блюдо оставить на '+p.people+' чел.? Не хочу потерять ограничения отдельных гостей.','Әр қонақтың қалауын сақтайық. Кімге қай тағам керек?')}
 const reuse=f.party&&groups.length===0&&!p.dish&&!p.people&&!p.style&&(p.budget!=null||p.spice!=null||p.avoid.length||/подешевле|другие рестораны|^еще$/.test(p.s))
 if(reuse)groups=f.party.groups
 const total=groups.reduce((n,g)=>n+g.count,0)
 const explicit=/нас |челов|чел |адам|компани|гост|на (?:двоих|троих|четверых)/.test(p.s)
 const declared=p.s.match(/(?:нас |на |^)(\d+|четверо|трое|двое|двух|двоих|троих|четверых|пятеро)(?= |$)/)
 const n=reuse?f.party.n:explicit?(number(declared?.[1])||p.people):groups.some(g=>g.rest)?f.people:total
 if(groups.length===1&&n>total&&groups[0].pref.avoid.length)groups.push({count:0,rest:true,pref:parse('обед')})
 if(groups.length<2||groups.length>5||!n)return
 if(groups.filter(g=>g.rest).length===1)groups.find(g=>g.rest).count=n-total
 if(groups.some(g=>g.count<1)||groups.reduce((v,g)=>v+g.count,0)!==n)return {error:L('Уточните, сколько порций нужно каждой группе. По описанию число гостей не сходится.','Әр топта неше адам бар екенін нақтылаңыз.')}
 const budget=p.budget!=null?p.budget*(p.perHead?n:1):f.budget
 const common=parse(clauses.filter(s=>!number(s.split(' ')[0])&&!/остальн/.test(s)).join(' '))
 const global={avoid:[...new Set([...(reuse?f.party.avoid:[]),...common.avoid])],spice:common.spice??(reuse?f.party.spice:undefined)}
 const preferences={n,...global,groups:groups.map(({count,pref:{dish,style,shop,spice,avoid,mustMeat,s}})=>({count,pref:{dish,style,shop,spice,avoid,mustMeat:mustMeat||style==='hearty'&&/мяс/.test(s||'')}}))}
 const cheaper=reuse&&/подешевле/.test(p.s)&&f.offer.length?value(f.offer)-1:Infinity
 const skip=reuse&&/другие рестораны|^еще$/.test(p.s)?f.offer.map(r=>feature.get(r.id).shop):[]
 const options=groups.map(({count,pref})=>{
  const avoid=[...new Set([...f.avoid,...global.avoid,...pref.avoid])]
  const q={people:count,spice:pref.spice??global.spice??f.spice,avoid,dish:pref.dish,style:pref.style|| (avoid.includes('meat')?'light':undefined),shop:pref.shop??p.shop,mode:f.mode,scheduled:f.slot!=null}
  if(/халал/.test(p.s)||f.style==='halal')q.style='halal'
  if(reuse&&p.spice!=null)q.spice=p.spice
  if(pref.mustMeat||pref.style==='hearty'&&/мяс/.test(pref.s||''))q.mustMeat=true
  return recommend(q,min,start).opts.filter(o=>!skip.includes(o.shop)&&seats(o.rows)===count)
 })
 if(options.some(a=>!a.length))return {error:L('Для одной из групп подходящего блюда сейчас нет. Давайте уточним пожелания, чтобы никому не пришлось менять свой выбор.','Бір топқа сай тағам табылмады. Талғамды нақтылайық.')}
 const best=[]
 function visit(j,chosen,cost){
  if(cost>cheaper||budget!=null&&cost>budget)return
  if(j===groups.length){
   const rows=merge(chosen.flatMap(o=>o.rows))
   const bill=totals(rows,f.mode,f.zone)
   if(budget!=null&&bill.min>budget)return
   const score=chosen.reduce((v,o)=>v+o.score,0)-bill.groups.length*120-cost/3000
   if(!best.length||score>best[0].score)best[0]={score,rows,chosen}
   return
  }
  for(const o of options[j])visit(j+1,[...chosen,o],cost+value(o.rows))
 }
 visit(0,[],0)
 if(!best.length)return {preferences,n,budget,error:L('Не получилось собрать все порции в этот бюджет. Что можно заменить?','Осы бюджетке барлығы сыймады. Нені ауыстыруға болады?')}
 const lead=best[0].chosen.map((o,j)=>{
  const {count,pref}=groups[j]
  const label=pref.avoid.includes('meat')?L(' без мяса по описанию',' сипаттама бойынша етсіз'):pref.spice===false?L(' без острого',' ащы емес'):pref.spice?L(' острое',' ащы'):''
  return count+L(' чел.',' адам')+label+' — '+title(o.rows)
 }).join('\n')
 const caution=groups.some(g=>g.pref.avoid.length)||global.avoid.length?L('\nОриентируюсь на описания. Полный состав уточните у оператора.','\nТолық құрамын оператордан нақтылаңыз.'):''
 return {rows:best[0].rows,n,budget,preferences,lead:lead+caution}
}
