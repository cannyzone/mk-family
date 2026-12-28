const $=s=>document.querySelector(s)
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node}
const icons={
 cloche:'M2 18h20M4 15a8 8 0 0 1 16 0H4ZM12 7V4m-1.5 0h3M6 21h12',
 prev:'M14.5 6l-6 6 6 6', next:'M9.5 6l6 6-6 6',
 heart:'M12 20 4 12C-2 5 7 0 12 7c5-7 14-2 8 5z',
 bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
 spark:'M10 4Q11 13 19 14Q11 15 10 23Q9 15 1 14Q9 13 10 4ZM19 1Q19 5 23 5Q19 5 19 9Q19 5 15 5Q19 5 19 1Z',
 chat:'M6 19l-3 2 1-5a9 9 0 1 1 4 3z M8 10h8M8 14h5',
 menu:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 desk:'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v5H3z M14 15h7v5h-7z',
 globe:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3c-5 4-5 14 0 18 5-4 5-14 0-18',
 pin:'M19 10q0 5-7 12-7-7-7-12a7 7 0 1 1 14 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 bag:'M4 8h16l1 13H3zM8 10V7a4 4 0 0 1 8 0v3',
 basket:'M2 9h20l-2.5 11H4.5zM6 9l4-6M18 9l-4-6M8 13l.5 3.5M12 13v3.5M16 13l-.5 3.5',
 send:'M12 20V4m-7 7 7-7 7 7', jump:'M5 19 19 5M6 5h13v13',
 bowl:'M2 12h20q-1 8-10 8T2 12M7 20h10M11 10l8-8m-4 8 7-6M4 10q2-6 5-3l2 2',
 group:'M15 20v-2a6 6 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4a3.5 3.5 0 0 1 0 7M18 14q4 1 4 6',
 wallet:'M19 7V3L4 6q-2 1-2 3v9q0 2 2 2h17V7H4M22 11h-6a2 2 0 0 0 0 5h6z',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 new:'M4 10a8 8 0 1 1 2 8M4 4v6h6'
}
const icon=(name,cls='')=>{const i=document.createElementNS('http://www.w3.org/2000/svg','svg');i.setAttribute('viewBox','0 0 24 24');i.setAttribute('class',cls);i.setAttribute('aria-hidden','true');const path=document.createElementNS(i.namespaceURI,'path');path.setAttribute('d',icons[name]);i.append(path);return i}
const button=(label,action,cls='',ico)=>{const b=el('button',cls,label);b.type='button';b.onclick=action;if(ico)b.prepend(icon(ico));return b}
const row=(...nodes)=>{let r=el('div','between');r.append(...nodes);return r}
const money=n=>new Intl.NumberFormat('ru').format(n)+' ₸'
const stream=$('#stream'),msgs=$('#messages'),input=$('#text'),choices=$('#choices')
let lang=localStorage.getItem('mk-lang')||'ru',view=location.pathname==='/operator'?'desk':'chat',db,answer,busy=false,filter='',shop='',operator='',focus='all',timer
const L=(r,k)=>lang==='kk'?k:r
function notify(text){const box=$('#notice');box.textContent=text;box.hidden=false;clearTimeout(timer);timer=setTimeout(()=>box.hidden=true,4000)}
async function api(path,payload){
 const headers={'Content-Type':'application/json'}
 if(operator&&['desk','status'].includes(path))headers['X-Operator']=operator
 const r=await fetch('/api/'+path,{signal:AbortSignal.timeout(path==='state'?65000:18000),method:payload?'POST':'GET',headers,body:payload?JSON.stringify(payload):undefined})
 if(!r.ok)throw Error(String(r.status))
 return r.json()
}
$('#brandMark').append(icon('cloche'))
function nav(){
 document.documentElement.lang=lang
 $('#nav').replaceChildren(...[['chat',L('AI-чат','AI-чат')],['menu',L('Меню','Мәзір')],['desk',L('Оператор','Оператор')]].map(([k,t])=>button(t,()=>go(k),k===view?'active':'',k==='chat'?'spark':k)))
 $('#nav .active').setAttribute('aria-current','page')
 $('#language').replaceChildren(icon('globe'),lang==='kk'?'РУС':'ҚАЗ')
 $('#language').onclick=async()=>{if(busy)return;lang=lang==='kk'?'ru':'kk';localStorage.setItem('mk-lang',lang);paint();if(msgs.childElementCount&&view==='chat')await say(L('Русский','Қазақша'))}
 $('#place').replaceChildren(icon('pin'),L('Актобе','Ақтөбе'))
 $('#spark').replaceChildren(icon('spark'))
 $('#language').disabled=busy
 $('#detail .close').setAttribute('aria-label',L('Закрыть','Жабу'))
 $('#cart').setAttribute('aria-label',L('Корзина','Себет'))
 $('#privacy').textContent=L('Демо-заказы · Не указывайте настоящие адреса и телефоны','Демо тапсырыс · Нақты мекенжай мен телефон жазбаңыз')
 input.placeholder=L('Напишите, что вам хочется…','Не жегіңіз келеді?')
 input.setAttribute('aria-label',L('Сообщение','Хабарлама'))
 $('#send').replaceChildren(icon('send'));$('#send').setAttribute('aria-label',L('Отправить','Жіберу'))
}
function go(tab){
 if(!db)return
 view=tab;closeBag();history.replaceState(null,'',tab==='desk'?'/operator':'/')
 paint()
 window.scrollTo(0,0)
 if(view==='chat')stream.scrollTop=msgs.childElementCount?stream.scrollHeight:0
}
function paint(){
 nav();$('main').hidden=view==='desk';$('#desk').hidden=view!=='desk';$('#catalog').hidden=view!=='menu';$('#chat').hidden=view!=='chat'
 if(view==='desk'){document.body.classList.remove('home');cart();desk();return}
 welcome();cart();context()
 if(view==='menu')catalog()
}
const photo=j=>el('span','photo food'+j)
const cuisine=j=>L(['Турецкая кухня','Паназиатская кухня','Халал-фастфуд','Кафе-пекарня','Восточная кухня','Семейная кухня','Казахская кухня','Кофейня'][j],['Түрік асханасы','Паназиялық асхана','Халал фастфуд','Наубайхана','Шығыс асханасы','Отбасылық асхана','Қазақ асханасы','Кофехана'][j])
function openMenu(j='',term=''){onlyOpen=mild=false;shop=String(j);filter=term;category='';go('menu')}
function setHome(on){
 document.body.classList.toggle('home',on)
 $('#welcome').hidden=!on
 if(!on&&$('#bottom').parentElement!==$('#chat'))$('#chat').append($('#bottom'))
}
function welcome(){
 const w=$('#welcome')
 setHome(!msgs.childElementCount&&view==='chat')
 if(w.hidden)return
 const hero=el('div','hero'),intro=el('div','intro'),label=el('div','label')
 label.append(icon('spark'),L('AI-помощник','AI-көмекші'))
 const title=el('h1')
 title.append(L('Что сегодня','Бүгін не'),el('br'),el('em','',L('закажем?','алайық?')))
 const img=el('img');img.src='/burger.jpg';img.alt=L('Бургер, иллюстрация','Бургер, иллюстрация')
 const link=button(L('Бургеры','Бургерлер'),()=>openMenu('','бургер'),'dishLink');link.append(icon('jump'))
 const starts=el('div','starters')
 for(const [ico,title,prompt] of [
  ['bolt',L('Обед до 5 000 ₸','Түскі ас 5 000 ₸'),L('Подбери обед на одного до 5 000 ₸','1 адамға 5 000 ₸ дейін түскі ас керек')],
  ['heart',L('Азия на двоих','Азия, 2 адам'),L('Азиатская кухня на двоих до 7 000 ₸, без острого','Екі адамға азиялық ас, 7 000 ₸ дейін, ащы емес')],
  ['group',L('На 12 человек','12 адамға'),L('Нас 12, офисный обед до 40 000 ₸','12 адамға түскі ас, 40 000 ₸ дейін')]]){
   const starter=button(title,()=>say(prompt),'start',ico)
   starter.title=prompt
   starts.append(starter)
 }
 intro.append(label,title,el('p','',L('Подберу блюда из 8 ресторанов под ваш вкус и бюджет.','Талғамыңыз бен бюджетіңізге сай 8 мейрамханадан тағам таңдаймын.')),$('#bottom'),starts)
 hero.append(img,intro,link)
 const list=el('div','places'),controls=el('div','flex')
 const section=row(el('h2','',L('Рестораны','Мейрамханалар')),controls)
 section.classList.add('placesTitle')
 for(const j of [4,1,0,3,5,6,7,2])list.append(restaurantTile(j,()=>openMenu(j)))
 const arrows=[-1,1].map((dir,i)=>{
  const key=i?'next':'prev'
  const arrow=button('',()=>list.scrollBy({left:dir*(list.children[1].offsetLeft-list.children[0].offsetLeft),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}),'arrow',key)
  arrow.setAttribute('aria-label',i?L('Следующий ресторан','Келесі мейрамхана'):L('Предыдущий ресторан','Алдыңғы мейрамхана'))
  controls.append(arrow)
  return arrow
 })
 const update=()=>{arrows[0].disabled=list.scrollLeft<2;arrows[1].disabled=list.scrollLeft+list.clientWidth>=list.scrollWidth-2}
 list.onscroll=update
 w.replaceChildren(hero,section,list,el('small','demo',intro.querySelector('#privacy').textContent))
 requestAnimationFrame(update)
}
function restaurantTile(j,open){
 const b=button('',open,'restaurant'),d=el('span','restaurantName',db.shops[j].name)
 d.append(el('small','',cuisine(j)))
 const jump=el('span','tileJump');jump.append(icon('jump'))
 b.append(photo(j),d,jump)
 return b
}
function bubble(text,mine=false){
 const m=el('div','message'+(mine?' mine':''))
 if(!mine){const avatar=el('span','avatar');avatar.append(icon('spark'));m.append(avatar)}
 const content=el('div','bubble',text)
 m.append(content);msgs.append(m)
 setHome(false)
 return content
}
function context(){
 const bar=$('#context'),p=answer?.preferences||{},stage=['mode','zone','address','branch','time','payment','confirm','done'].indexOf(answer?.step)
 bar.hidden=!msgs.childElementCount
 bar.replaceChildren()
 const rail=el('div','rail')
 if(stage>=0){
  const group=stage<4?0:stage-3
  ;[L('Получение','Алу'),L('Время','Уақыт'),L('Оплата','Төлем'),L('Проверка','Тексеру')].forEach((t,j)=>{
   const item=el('span',group===j?'current':group>j?'passed':'')
   item.setAttribute('aria-label',t)
   item.append(el('b','',group>j?'✓':j+1),el('span','stepName',t));rail.append(item)
  })
  rail.classList.add('steps')
  if(group)requestAnimationFrame(()=>{rail.scrollLeft=rail.children[Math.min(3,group)].offsetLeft-rail.offsetLeft-35})
 }else{
  const add=(ico,t)=>{const v=el('span','pref',t);if(ico)v.prepend(icon(ico));rail.append(v)}
  if(p.people)add('group',p.people+L(' чел.',' адам'))
  if(p.budget!=null)add('wallet',L('До ','')+money(p.budget)+L('',' дейін'))
  if(p.spice!=null)add('',p.spice?L('Острое','Ащы'):L('Без острого','Ащы емес'))
  const exclusions={rice:['рис','күріш'],milk:['молоко','сүт'],onion:['лук','пияз'],nuts:['орехи','жаңғақ'],meat:['мясо','ет'],egg:['яйца','жұмыртқа'],gluten:['глютен','глютен'],fish:['рыба','балық'],chicken:['курица','тауық'],pork:['свинина','шошқа еті'],beef:['говядина','сиыр еті']}
  if(p.avoid?.length)add('',L('Исключить · ','Қоспау · ')+p.avoid.map(k=>exclusions[k]?L(...exclusions[k]):k).join(', '))
  if(!rail.childElementCount)add('spark',L('AI-гид MK Family','MK Family AI гиді'))
 }
 bar.append(rail,button(L('Заново','Қайта'),()=>say(L('Новый заказ','Жаңа тапсырыс'),'',true),'more','new'))
}
function cards(reply){
 const K=(r,k)=>reply.lang==='kk'?k:r
 const box=bubble(''),grid=el('div','picks'),pair=reply.cards.length>1
 box.className='suggest'
 if(reply.lead)box.append(el('p','lead',reply.lead))
 if(pair&&!reply.lead)box.append(el('h3','',K('Какой вариант вам ближе?','Қай нұсқа ұнайды?')))
 for(const [j,c] of reply.cards.entries()){
  const card=el('article','pick')
  for(const shopId of new Set(c.items.map(r=>db.byId.get(r.id).shop))){
   const shop=db.shops[shopId],heading=el('div','flex')
   const info=el('div','',shop.name)
   info.append(el('small','',cuisine(shopId)))
   heading.append(photo(shopId),info);card.append(heading)
   for(const {id,q} of c.items){
    const i=db.byId.get(id)
    if(i.shop!==shopId)continue
    const item=button((q>1?q+' × ':'')+i.name,()=>details(i),'dish')
    item.append(el('small','',[i.portion,i.spiciness==='острое'?K('Острое','Ащы'):K('Неострое','Ащы емес')].filter(Boolean).join(' · ')))
    card.append(row(item,el('b','',money(i.price*q))))
   }
  }
  const sums=el('div','sums')
  if(reply.cart.goods)sums.append(row(el('small','',K('Уже в корзине','Себетте бар')),el('small','',money(reply.cart.goods))))
  for(const g of c.groups)if(g.gap!=null)sums.append(el('small','',g.name+' · '+(g.fee?K('Курьер от ','Курьер кемінде ')+money(g.fee)+K(', до бесплатной ещё ','. Тегін жеткізуге тағы ')+money(g.gap):K('Доставка бесплатно','Жеткізу тегін'))))
  sums.append(row(el('strong','',c.fee?K('Итого от','Кемінде'):K('Итого','Барлығы')),el('strong','',money(c.min))))
  if(c.each)sums.append(el('small','', '≈ '+money(c.each)+K(' на человека',' әр адамға')))
  if(c.balance!=null)sums.append(el('small',c.balance>=0?'good':'over',(c.balance>=0?K('Остаток бюджета · ','Бюджет қалдығы · '):K('Сверх бюджета · ','Бюджеттен артық · '))+money(Math.abs(c.balance))))
  if(c.fee)sums.append(el('small','',K('Точную сумму уточнит оператор.','Нақты соманы оператор айтады.')))
  if(c.warning)sums.append(el('small','warning',c.warning))
  card.append(sums,button(reply.buttons[j],()=>say(reply.buttons[j]),'primary selectPick',pair?'jump':'bag'));grid.append(card)
 }
 box.append(grid)
 if(reply.followup)box.append(el('p','lead',reply.followup))
 return box
}
function show(reply){
 answer=reply
 const rich=reply.cards?.length&&reply.cards.every(c=>c.items.every(i=>db.byId.has(i.id)))
 const box=rich?cards(reply):bubble(reply.msg)
 if(reply.step==='confirm'||reply.step==='done')box.classList.add('receipt')
 choices.replaceChildren(...reply.buttons.slice(rich?reply.cards.length:0).map((t,j)=>button(t,()=>/^(Новый заказ|Жаңа тапсырыс)$/.test(t)?say(t,'',true):say(t),'chip'+(!rich&&!j&&['confirm','cart','time'].includes(reply.step)?' primary':''))))
 if(reply.step==='done'||reply.step==='hold')choices.append(button(L('К оператору','Операторға'),()=>go('desk'),'chip'))
 context();cart()
 stream.scrollTop=stream.scrollHeight
 if(box.offsetHeight>stream.clientHeight-30&&(!rich||box.offsetHeight>stream.clientHeight+110))stream.scrollTop+=box.getBoundingClientRect().top-stream.getBoundingClientRect().top-12
}
async function say(text,label,reset=false,retry=null){
 if(busy||!text.trim()||!db)return
 const keepBag=$('#cart').classList.contains('open')&&/^\/(add|minus) /.test(text)
 const scroll=$('.cartbody')?.scrollTop||0
 busy=true;$('#send').disabled=true;$('#language').disabled=true
 if(view!=='chat')go('chat')
 if(!keepBag)closeBag()
 choices.replaceChildren()
 msgs.querySelectorAll('.selectPick').forEach(b=>b.remove())
 if(!reset&&!retry)bubble(label||text,true)
 const nonce=retry||crypto.randomUUID()
 const dots=bubble('');dots.classList.add('dots');dots.setAttribute('aria-label',L('Готовлю ответ','Жауап дайындаудамын'));dots.append(el('i'),el('i'),el('i'))
 if(text===input.value||reset){input.value='';input.style.height='auto'}
 stream.scrollTop=stream.scrollHeight
 try{
  const reply=await api('chat',{text,nonce,ui:lang})
  dots.parentElement.remove()
  if(reset){msgs.replaceChildren();answer=reply;welcome();cart();context();if(view==='chat')window.scrollTo(0,0)}
  else {
   show(reply)
   if(keepBag&&reply.step==='cart')$('.cartbody').scrollTop=scroll
   else if(keepBag)closeBag()
  }
 }catch(e){
  closeBag();dots.parentElement?.remove()
  bubble(L('Не удалось получить ответ. Проверьте связь и повторите.','Жауап алынбады. Қайталап көріңіз.'))
  choices.append(button(L('Повторить','Қайталау'),()=>say(text,label,reset,nonce),'chip'))
  stream.scrollTop=stream.scrollHeight
 }finally{busy=false;$('#send').disabled=false;$('#language').disabled=false;if(innerWidth>760&&view==='chat')input.focus({preventScroll:true})}
}
$('#composer').onsubmit=e=>{e.preventDefault();say(input.value)}
input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();say(input.value)}}
input.oninput=()=>{input.style.height='auto';input.style.height=input.scrollHeight+'px'}
function closeBag(){
 const open=$('#cart').classList.contains('open')
 $('#shade').hidden=true;$('#cart').classList.remove('open')
 for(const node of [$('header'),$('#chat'),$('#catalog')])node.inert=false
 if(open)$('#bag').focus({preventScroll:true})
}
$('#shade').onclick=closeBag
$('#bag').onclick=()=>{
 if(!db)return
 if(view==='desk')go('chat')
 if(!document.body.classList.contains('home')&&innerWidth>960){$('.cartbody').scrollTop=0;$('#cart').focus();return}
 for(const node of [$('header'),$('#chat'),$('#catalog')])node.inert=true
 $('#shade').hidden=false;$('#cart').classList.add('open');$('#closebag').focus()
}
window.addEventListener('resize',()=>{if(innerWidth>960&&!document.body.classList.contains('home'))closeBag();$('.places')?.onscroll?.()})
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeBag()})
function cart(){
 const c=answer?.cart||{rows:[]}, aside=$('#cart'),body=el('div','cartbody'),foot=el('div','cartfoot')
 const title=L('Ваш заказ','Тапсырыс')
 const close=button('×',closeBag,'close');close.id='closebag'
 const count=c.rows.reduce((n,i)=>n+i.q,0)
 aside.tabIndex=-1
 close.setAttribute('aria-label',L('Закрыть корзину','Себетті жабу'))
 $('#bag').replaceChildren(icon('bag'),el('span','bagLabel',L('Корзина','Себет')),el('span','bagNum',String(count)));$('#bag').setAttribute('aria-label',title+' · '+count)
 const top=row(el('h2','',title),el('span','counter',String(count)),close)
 top.classList.add('cartTitle');aside.replaceChildren(top,body,foot)
 if(!count){
  const blank=el('div','empty')
  const art=el('div','art');art.append(icon('basket'))
  blank.append(art,el('h3','',L('Корзина пуста','Себет бос')),el('p','',L('Здесь появятся блюда, которые вы выберете в чате или меню.','Чаттан немесе мәзірден таңдаған тағамдар осы жерде көрсетіледі.')),button(view==='menu'?L('Вернуться в чат','Чатқа оралу'):L('Открыть меню','Мәзірді ашу'),()=>go(view==='menu'?'chat':'menu'),'outline',view==='menu'?'chat':'menu'))
  body.append(blank)
  const l=el('div','flex');l.append(icon('clock'),el('strong','',L('Доставка','Жеткізу')+' · 10:00–24:00'))
  foot.append(l,el('p','',L('Бесплатно от 7 000 ₸ по городу и от 15 000 ₸ за городом для каждого ресторана.','Әр мейрамхана үшін қала ішінде 7 000 ₸, қала сыртында 15 000 ₸ бастап тегін.')))
 }else{
  for(const g of c.groups){
   const head=el('h3','flex',g.name);head.prepend(photo(db.shops.findIndex(s=>s.name===g.name)));body.append(head)
   for(const i of c.rows.filter(i=>i.shop===g.name)){
    const line=el('div','line'),qty=el('div','qty')
    const change=(cmd,char)=>{const b=button(char,()=>say('/'+cmd+' '+i.id,char+' '+i.name));b.setAttribute('aria-label',char+' '+i.name);return b}
    qty.append(change('minus','−'),String(i.q),change('add','+'))
    line.append(el('div','',i.name),el('small','',i.portion),row(qty,el('b','',money(i.q*i.price))));body.append(line)
   }
   if(g.gap!=null)body.append(delivery(g))
  }
  if(c.fee)foot.append(row(el('small','',L('Доставка от','Жеткізу кемінде')),el('small','',money(c.fee))))
  foot.append(row(el('strong','',c.fee?L('Итого от','Кемінде'):L('Блюда','Тағамдар')),el('strong','',money(c.min))),button(L('Оформить заказ','Тапсырыс беру'),()=>say(L('Оформить','Рәсімдеу')),'primary'))
 }
 if(answer?.step==='hold')foot.replaceChildren(button(L('К оператору','Операторға'),()=>go('desk'),'outline'))
 const action=foot.querySelector('.primary')
 if(action&&['offer','confirm'].includes(answer?.step)){
  action.onclick=()=>go('chat')
  action.textContent=L('Проверить в чате','Чатта тексеру')
 }
}
function delivery(g){
 const block=el('div','delivery')
 const meter=el('progress');meter.max=g.amount+g.gap||1;meter.value=g.amount
 const label=g.gap?L('До бесплатной доставки ещё ','Тегін жеткізуге тағы ')+money(g.gap):L('Бесплатная доставка','Тегін жеткізу')
 meter.setAttribute('aria-label',label)
 block.append(el('small',g.gap?'':'good',label),meter)
 if(g.fee)block.append(el('small','',L('Курьер от ','Курьер кемінде ')+money(g.fee)))
 return block
}
async function details(item){
 const d=$('#detail'),v=d.querySelector('div'),r=db.shops[item.shop]
 const name=el('h2','',item.name),text=el('p','',L('Загрузка…','Жүктелуде…')),note=el('p','')
 const add=button(L('В корзину','Себетке')+' · '+money(item.price),()=>{d.close();say('/add '+item.id,L('Добавить ','Қосу ')+item.name)},'primary','bag')
 add.disabled=!r.open||!r.ready||busy
 v.replaceChildren(el('small','',r.name+(item.portion?' · '+item.portion:'')),name,text,note,add)
 d.showModal()
 try{
  const detail=await api('info?id='+item.id)
  text.textContent=detail.description;note.textContent=detail.note
 }catch{ text.textContent=L('Состав недоступен. Уточните его у оператора.','Құрамын оператордан сұраңыз.') }
}
let category='',mild=false,onlyOpen=false
function catalog(){
 const page=$('#catalog'),search=el('input'),select=el('select'),filters=el('div','filters'),results=el('div','results'),meta=el('small'),types=el('div','rail types')
 search.type='search';search.placeholder=L('Найти блюдо или ресторан','Тағам немесе мейрамхана іздеу');search.value=filter
 search.setAttribute('aria-label',search.placeholder)
 select.add(new Option(L('Все рестораны','Барлық мейрамханалар'),''))
 select.setAttribute('aria-label',select.options[0].text)
 db.shops.forEach((s,j)=>select.add(new Option(s.name,j)));select.value=shop
 const spicy=button(L('Без острого','Ащы емес'),()=>{mild=!mild;draw()},'pill')
 const open=button(L('Доступно сейчас','Қазір қолжетімді'),()=>{onlyOpen=!onlyOpen;draw()},'pill')
 const clear=button(L('Сбросить','Тазарту'),()=>{onlyOpen=mild=false;openMenu()},'more','new')
 filters.append(search,select)
 page.replaceChildren(row(el('h2','',L('Меню','Мәзір')),meta),filters,types,results)
 function draw(){
  results.replaceChildren();results.scrollTop=0
  const all=db.items.filter(i=>shop===''||i.shop===+shop)
  const check=i=>db.shops[i.shop].open&&db.shops[i.shop].ready
  const clean=t=>t.toLowerCase().replaceAll('ё','е')
  const terms=clean(filter).trim().split(/\s+/)
  const data=all.filter(i=>(!mild||i.spiciness==='неострое')&&(!onlyOpen||check(i))&&(!category||i.category===category)&&terms.every(t=>clean(i.name+' '+i.category+' '+db.shops[i.shop].name).includes(t)))
  meta.textContent=data.length+' / '+db.items.length
  types.replaceChildren(clear,spicy,open)
  clear.hidden=!(mild||onlyOpen||filter||category||shop!=='')
  spicy.setAttribute('aria-pressed',mild);open.setAttribute('aria-pressed',onlyOpen)
  for(const t of new Set(all.map(i=>i.category).filter(Boolean))){
   const b=button(t,()=>{category=category===t?'':t;draw()},'pill')
   b.setAttribute('aria-pressed',t===category);types.append(b)
  }
  if(shop===''&&!filter&&!category&&!mild&&!onlyOpen){
   const list=el('div','restaurants')
   db.shops.forEach((r,j)=>list.append(restaurantTile(j,()=>{shop=select.value=String(j);types.scrollLeft=0;draw()})))
   results.append(list,el('small','caption',L('Иллюстрации кухонь · Выберите ресторан или блюдо','Асхана суреттері · Мейрамхана немесе тағам таңдаңыз')))
  }
  if(shop!==''){
   const r=db.shops[shop],line=el('div','flex branch')
   line.append(photo(shop),el('p','',r.branches.map(b=>b.address+' · '+b.opens+'–'+b.closes).join(' / ')))
   results.append(line)
  }
  let shown=0
  function batch(){
   for(const item of data.slice(shown,shown+45)){
    const r=db.shops[item.shop],box=el('div','product')
    const info=button('',()=>details(item))
    const sub=r.name+' · '+(item.portion?item.portion+' · ':'')+(item.spiciness==='острое'?L('Острое','Ащы'):L('Неострое','Ащы емес'))
    info.append(el('span','',item.name),el('small','',sub))
    const add=button('+',()=>say('/add '+item.id,L('Добавить ','Қосу ')+item.name),'plus')
    add.setAttribute('aria-label',L('Добавить ','Қосу ')+item.name)
    if(!check(item)){add.disabled=true;info.append(el('small','',L('Сейчас недоступно','Қазір жабық')))}
    box.append(info,el('b','',money(item.price)),add);results.append(box)
   }
   shown+=45
   if(data.length>shown){const more=button(L('Показать ещё','Тағы көрсету'),()=>{more.remove();batch()},'outline');results.append(more)}
   if(!data.length)results.append(el('p','',L('Ничего не найдено. Попробуйте другое название или сбросьте фильтры.','Табылмады. Басқа атауды іздеңіз немесе сүзгіні тазалаңыз.')))
  }
  batch()
 }
 search.oninput=()=>{filter=search.value;draw()};select.onchange=()=>{shop=select.value;category='';types.scrollLeft=0;draw()};draw()
}
const statuses=()=>({new:L('Новые','Жаңа'),working:L('В работе','Өңделуде'),ready:L('Готово','Дайын'),closed:L('Закрыто','Жабылды')})
let lastDesk='',deskRequest=0,deskPending=false
async function desk(force=true){
 if(!force&&deskPending)return
 deskPending=true
 const request=++deskRequest
 const root=$('#desk')
 if(!root.childElementCount)root.append(el('div','panel',L('Загружаем заказы…','Жүктелуде…')))
 let data
 try{data=await api('desk')}catch(e){
  if(request!==deskRequest)return
  if(e.message==='403')operator=''
  lastDesk=''
  root.replaceChildren(el('p','panel',e.message==='403'?L('Ключ не подошёл. Повторите вход.','Кілт қате. Қайта кіріңіз.'):L('Не удалось обновить заказы.','Жаңарту мүмкін болмады.')),button(L('Обновить','Жаңарту'),()=>desk(),'primary','new'))
  return
 }
 finally{if(request===deskRequest)deskPending=false}
 if(view!=='desk'||request!==deskRequest)return
 if(!force&&JSON.stringify(data)===lastDesk)return
 lastDesk=JSON.stringify(data)
 const panel=$('#desk'),grid=el('div','deskgrid'),orders=el('div'),stats=el('div'),bar=el('div','flex statusbar')
 const access=button(data.admin?L('Выйти','Шығу'):L('Вход для команды','Топ үшін кіру'),()=>{
  if(operator){operator='';panel.replaceChildren();desk();return}
  const dlg=$('#detail'),pass=el('input'),f=el('form','flex');pass.type='password';pass.placeholder=L('Ключ оператора','Оператор кілті');pass.required=true
  const submit=el('button','primary',L('Войти','Кіру'));submit.type='submit';f.append(pass,submit)
  f.onsubmit=e=>{e.preventDefault();operator=pass.value;pass.value='';dlg.close();desk()}
  dlg.querySelector('div').replaceChildren(f);dlg.showModal();pass.focus()
 },'outline')
 panel.replaceChildren(row(el('h2','',L('Панель оператора','Оператор панелі')),access),el('p','',data.admin?L('Все тестовые каналы','Барлық тест арналары'):L('Демо · Заказы и запросы этого браузера','Демо · Осы браузердегі тапсырыстар мен сұраныстар')),grid)
 const metrics=el('div','metrics')
 for(const [t,n] of [[L('Заказы','Тапсырыстар'),data.orders.filter(o=>o.kind==='order').length],[L('Нужна помощь','Көмек қажет'),data.orders.filter(o=>o.kind==='help'&&o.status!=='closed').length],[L('Новые','Жаңа'),data.orders.filter(o=>o.status==='new').length],[L('Запросы','Сұраныстар'),data.stats.filter(x=>['hit','miss'].includes(x.type)).reduce((v,x)=>v+x.hits,0)]]){
  const box=el('div','panel');box.append(icon(['bag','chat','clock','spark'][metrics.childElementCount]),el('small','',t),el('b','',n));metrics.append(box)
 }
 grid.before(metrics)
 grid.append(orders,stats)
 const tabs={all:L('Все','Барлығы'),...statuses()}
 for(const [k,title] of Object.entries(tabs))bar.append(button(title+' · '+data.orders.filter(o=>k==='all'||o.status===k).length,()=>{focus=k;desk()},focus===k?'primary':'outline'))
 const top=el('div','panel');top.append(bar);orders.append(top)
 const listed=data.orders.filter(o=>focus==='all'||o.status===focus)
 if(!listed.length)orders.append(el('div','panel',L('Здесь появятся подтверждённые заказы и вопросы о составе.','Мұнда расталған тапсырыстар мен құрам туралы сұрақтар көрсетіледі.')))
 for(const o of listed){
  const block=el('article','panel'),sel=el('select')
  for(const [k,v] of Object.entries(statuses()))sel.add(new Option(v,k))
  sel.value=o.status;sel.setAttribute('aria-label','Статус №'+o.id)
  sel.dataset.status=o.status
  sel.onchange=async()=>{
   sel.disabled=true
   try{await api('status',{id:o.id,status:sel.value});desk()}
   catch{sel.value=o.status;sel.disabled=false;notify(L('Не удалось изменить статус','Күй өзгермеді'))}
  }
  block.append(row(el('strong','','№'+o.id+' · '+o.channel+' · '+new Date(o.created).toLocaleTimeString('ru',{timeZone:'Asia/Aqtobe',hour:'2-digit',minute:'2-digit'})),sel),el('p','',o.receipt||[o.note,...[...o.rows,...(o.proposed||[])].map(r=>db.items.find(i=>i.id===r.id)?.name)].join('\n')))
  orders.append(block)
 }
 for(const [type,title] of [['hit',L('Популярные запросы','Танымал сұраныстар')],['miss',L('Не нашли в меню','Мәзірден табылмады')]]){
  const block=el('div','panel');block.append(el('h3','',title))
  const lines=data.stats.filter(s=>s.type===type).slice(0,10)
  if(!lines.length)block.append(el('small','',L('Пока нет данных','Дерек жоқ')))
  for(const x of lines){const line=row(el('span','',x.tag),el('b','',x.hits));const meter=el('progress');meter.max=lines[0].hits;meter.value=x.hits;meter.setAttribute('aria-label',x.tag);line.classList.add('stat');block.append(line,meter)}
  stats.append(block)
 }
}
setInterval(()=>{if(db&&view==='desk'&&!document.hidden&&!$('#detail').open&&!$('#desk select:focus'))desk(false)},6000)
async function boot(){
 const loader=$('#loading')
 loader.replaceChildren(el('span','',L('Загружаем меню…','Мәзір жүктелуде…')))
 try{
  answer=await api('state')
  db=await api('menu');db.byId=new Map(db.items.map(i=>[i.id,i]))
  loader.hidden=true;paint()
  if(answer&&(answer.step!=='start'||answer.cart?.rows.length))show(answer)
 }catch(e){
  console.warn('Boot:',e.name);$('main').hidden=true;$('#desk').hidden=true
  loader.hidden=false;loader.replaceChildren(el('span','',L('Не удалось загрузить меню','Мәзір жүктелмеді')),button(L('Повторить','Қайталау'),boot,'primary','new'))
 }
}
boot()

