const $=s=>document.querySelector(s)
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node}
const icons={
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
 const r=await fetch('/api/'+path,{method:payload?'POST':'GET',headers,body:payload?JSON.stringify(payload):undefined})
 if(!r.ok)throw Error(String(r.status))
 return r.json()
}
function nav(){
 document.documentElement.lang=lang
 $('#nav').replaceChildren(...[['chat',L('Чат','Чат')],['menu',L('Меню','Мәзір')],['desk',L('Оператор','Оператор')]].map(([k,t])=>button(t,()=>go(k),k===view?'active':'',k)))
 $('#language').replaceChildren(icon('globe'),lang==='kk'?'РУС':'ҚАЗ')
 $('#language').onclick=async()=>{lang=lang==='kk'?'ru':'kk';localStorage.setItem('mk-lang',lang);paint();if(msgs.childElementCount&&view==='chat')await say(L('Русский','Қазақша'))}
 $('#privacy').textContent=L('Демо-заказы · Не указывайте настоящие адреса и телефоны','Демо тапсырыс · Нақты мекенжай мен телефон жазбаңыз')
 input.placeholder=L('Напишите, что вам хочется…','Не жегіңіз келетінін жазыңыз…')
 input.setAttribute('aria-label',L('Сообщение','Хабарлама'))
 $('#send').replaceChildren(icon('send'));$('#send').setAttribute('aria-label',L('Отправить','Жіберу'))
}
function go(tab){
 view=tab;closeBag();history.replaceState(null,'',tab==='desk'?'/operator':'/')
 paint()
 if(view==='chat')stream.scrollTop=stream.scrollHeight
}
function paint(){
 nav();$('main').hidden=view==='desk';$('#desk').hidden=view!=='desk';$('#catalog').hidden=view!=='menu';$('#chat').hidden=view!=='chat'
 if(view==='desk'){desk();return}
 welcome();cart()
 if(view==='menu')catalog()
}
function welcome(){
 const w=$('#welcome');w.hidden=!!msgs.childElementCount
 w.replaceChildren()
 const hero=el('div','hero'),intro=el('div','intro'),label=el('div','label')
 label.append(icon('pin'),L('Актобе','Ақтөбе')+'  ·  '+db.clock)
 const title=el('h1');title.append(L('Что сегодня','Бүгін не'),el('br'),el('em','',L('закажем?','алайық?')))
 intro.append(label,title,el('p','',L('Подберу блюда из 8 ресторанов под ваш вкус и бюджет.','Талғамыңыз бен бюджетіңізге сай 8 мейрамханадан тағам таңдаймын.')))
 const img=el('img');img.src='/plov.jpg';img.alt=L('Плов на дастархане, иллюстрация','Дастарқандағы палау, иллюстрация')
 hero.append(intro,img)
 const starts=el('div','starters')
 for(const [ic,title,prompt] of [
  ['wallet',L('Обед до 5 000 ₸','5 000 ₸ дейін түскі ас'),L('Подбери обед до 5 000 ₸','5 000 ₸ дейін түскі ас керек')],
  ['bowl',L('Азия на двоих','Екі адамға азиялық ас'),L('Азиатская кухня на двоих до 7 000 ₸, без острого','Екі адамға азиялық ас, 7 000 ₸ дейін, ащы емес')],
  ['group',L('На компанию','Көп адамға'),L('Нас 12, офисный обед до 40 000 ₸','12 адамға түскі ас, 40 000 ₸ дейін')]]){
   const b=button('',()=>say(prompt),'start')
   b.append(row(icon(ic),icon('jump','jump')),title);starts.append(b)
 }
 w.append(hero,starts)
}
function bubble(text,mine=false){
 const m=el('div','message'+(mine?' mine':''))
 if(!mine)m.append(el('span','avatar','mk'))
 m.append(el('div','bubble',text));msgs.append(m)
 $('#welcome').hidden=true
}
function show(reply){
 answer=reply;bubble(reply.msg)
 choices.replaceChildren(...reply.buttons.map(t=>button(t,()=>/^(Новый заказ|Жаңа тапсырыс)$/.test(t)?say(t,'',true):say(t),'chip')))
 if(reply.step==='done'||reply.step==='hold')choices.append(button(L('К оператору','Операторға'),()=>go('desk'),'chip'))
 cart()
 stream.scrollTop=stream.scrollHeight
}
async function say(text,label,reset=false){
 if(busy||!text.trim())return
 busy=true;$('#send').disabled=true
 if(view!=='chat')go('chat')
 closeBag()
 choices.replaceChildren()
 if(!reset)bubble(label||text,true)
 const nonce=crypto.randomUUID()
 input.value='';input.style.height='auto';stream.scrollTop=stream.scrollHeight
 try{
  const reply=await api('chat',{text,nonce,ui:lang})
  if(reset){msgs.replaceChildren();answer=reply;welcome();cart()}
  else show(reply)
 }catch{
  bubble(L('Не удалось получить ответ. Проверьте связь и повторите.','Жауап алынбады. Қайталап көріңіз.'))
  choices.append(button(L('Повторить','Қайталау'),async()=>{try{show(await api('chat',{text,nonce}))}catch{notify('Нет соединения')}},'chip'))
 }finally{busy=false;$('#send').disabled=false;if(innerWidth>760)input.focus()}
}
$('#composer').onsubmit=e=>{e.preventDefault();say(input.value)}
input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();say(input.value)}}
input.oninput=()=>{input.style.height='auto';input.style.height=input.scrollHeight+'px'}
function closeBag(){$('#shade').hidden=true;$('#cart').classList.remove('open')}
$('#shade').onclick=closeBag
$('#bag').onclick=()=>{if(view==='desk')go('chat');$('#shade').hidden=false;$('#cart').classList.add('open')}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeBag()})
function cart(){
 const c=answer?.cart||{rows:[]}, aside=$('#cart'),body=el('div','cartbody'),foot=el('div','cartfoot')
 const title=L('Ваш заказ','Тапсырыс')
 const close=button('×',closeBag,'close');close.id='closebag'
 const count=c.rows.reduce((n,i)=>n+i.q,0)
 $('#bag').replaceChildren(icon('bag'),String(count));$('#bag').setAttribute('aria-label',title)
 aside.replaceChildren(row(el('h2','',title),close),body,foot)
 if(!count){
  const blank=el('div','empty')
  blank.append(icon('basket'),el('h3','',L('Корзина пуста','Себет бос')),el('p','',L('Здесь появятся блюда, которые вы выберете в чате или меню.','Чаттан немесе мәзірден таңдаған тағамдар осы жерде көрсетіледі.')),button(view==='menu'?L('Вернуться в чат','Чатқа оралу'):L('Открыть меню','Мәзірді ашу'),()=>go(view==='menu'?'chat':'menu'),'outline'))
  body.append(blank)
  const l=el('div','flex');l.append(icon('clock'),el('strong','',L('Доставка','Жеткізу')+' · 10:00–24:00'))
  foot.append(l,el('p','',L('Бесплатно от 7 000 ₸ по городу и от 15 000 ₸ за городом.','Қала ішінде 7 000 ₸, қала сыртында 15 000 ₸ бастап тегін.')))
 }else{
  for(const g of c.groups){
   body.append(el('h3','',g.name))
   for(const i of c.rows.filter(i=>i.shop===g.name)){
    const line=el('div','line'),qty=el('div','qty')
    const change=(cmd,char)=>{const b=button(char,()=>say('/'+cmd+' '+i.id,char+' '+i.name));b.setAttribute('aria-label',char+' '+i.name);return b}
    qty.append(change('minus','−'),String(i.q),change('add','+'))
    line.append(el('div','',i.name),el('small','',i.portion),row(qty,el('b','',money(i.q*i.price))));body.append(line)
   }
   if(g.gap!=null)body.append(el('p','',g.fee?L('Курьер от ','Курьер кемінде ')+money(g.fee):L('Бесплатная доставка','Тегін жеткізу')))
  }
  foot.append(row(el('strong','',c.fee?L('Итого от','Кемінде'):L('Блюда','Тағамдар')),el('strong','',money(c.min))),button(L('Оформить заказ','Тапсырыс беру'),()=>say(L('Оформить','Рәсімдеу')),'primary'))
 }
 if((msgs.childElementCount||count)&&!['done','hold'].includes(answer?.step))aside.append(button(L('Новый заказ','Жаңа тапсырыс'),()=>say(L('Новый заказ','Жаңа тапсырыс'),'',true),'new','new'))
}
function catalog(){
 const page=$('#catalog'),search=el('input'),select=el('select'),filters=el('div','filters'),results=el('div','results'),meta=el('small')
 search.type='search';search.placeholder=L('Найти блюдо','Тағам іздеу');search.value=filter
 select.add(new Option(L('Все рестораны','Барлық мейрамханалар'),''))
 db.shops.forEach((s,j)=>select.add(new Option(s.name,j)));select.value=shop
 filters.append(search,select);page.replaceChildren(row(el('h2','',L('Меню','Мәзір')),meta),filters,results)
 function draw(){
  results.replaceChildren()
  const data=db.items.filter(i=>(shop===''||i.shop===+shop)&&(i.name+' '+i.category+' '+db.shops[i.shop].name).toLowerCase().includes(filter.toLowerCase()))
  meta.textContent=data.length+' / '+db.items.length
  if(shop!==''){const r=db.shops[shop];results.append(el('p','',r.branches.map(b=>b.address+' · '+b.opens+'–'+b.closes).join(' / ')))}
  let shown=0
  function batch(){
   for(const item of data.slice(shown,shown+45)){
    const r=db.shops[item.shop],box=el('div','product')
    const info=button('',async()=>{
     const d=$('#detail'),v=d.querySelector('div')
     const detail=await api('info?id='+item.id)
     v.replaceChildren(el('h2','',item.name),el('p','',detail.description),el('p','',detail.note),el('b','',r.name+' · '+money(item.price)))
     d.showModal()
    })
    const sub=r.name+' · '+(item.portion?item.portion+' · ':'')+(item.spiciness==='острое'?L('Острое','Ащы'):L('Неострое','Ащы емес'))
    info.append(el('span','',item.name),el('small','',sub))
    const add=button('+',()=>say('/add '+item.id,L('Добавить ','Қосу ')+item.name),'plus')
    add.setAttribute('aria-label',L('Добавить ','Қосу ')+item.name)
    if(!r.open||!r.ready){add.disabled=true;info.append(el('small','',L('Сейчас недоступно','Қазір жабық')))}
    box.append(info,el('b','',money(item.price)),add);results.append(box)
   }
   shown+=45
   if(data.length>shown){const more=button(L('Показать ещё','Тағы көрсету'),()=>{more.remove();batch()},'outline');results.append(more)}
   if(!data.length)results.append(el('p','',L('Ничего не найдено. Попробуйте другое название.','Табылмады. Басқа атауды іздеп көріңіз.')))
  }
  batch()
 }
 search.oninput=()=>{filter=search.value;draw()};select.onchange=()=>{shop=select.value;draw()};draw()
}
const statuses=()=>({new:L('Новые','Жаңа'),working:L('В работе','Өңделуде'),ready:L('Готово','Дайын'),closed:L('Закрыто','Жабылды')})
let lastDesk=''
async function desk(force=true){
 let data
 try{data=await api('desk')}catch{operator='';return notify(L('Нет доступа. Проверьте ключ или соединение.','Кілтті немесе байланысты тексеріңіз.'))}
 if(view!=='desk')return
 if(!force&&JSON.stringify(data)===lastDesk)return
 lastDesk=JSON.stringify(data)
 const panel=$('#desk'),grid=el('div','deskgrid'),orders=el('div'),stats=el('div'),bar=el('div','flex statusbar')
 const access=button(data.admin?L('Выйти','Шығу'):L('Вход для команды','Топ үшін кіру'),()=>{
  if(operator){operator='';desk();return}
  const dlg=$('#detail'),pass=el('input'),f=el('form','flex');pass.type='password';pass.placeholder=L('Ключ оператора','Оператор кілті');pass.required=true
  const submit=el('button','primary',L('Войти','Кіру'));submit.type='submit';f.append(pass,submit)
  f.onsubmit=e=>{e.preventDefault();operator=pass.value;pass.value='';dlg.close();desk()}
  dlg.querySelector('div').replaceChildren(f);dlg.showModal();pass.focus()
 },'outline')
 panel.replaceChildren(row(el('h2','',L('Панель оператора','Оператор панелі')),access),el('p','',data.admin?L('Все тестовые каналы','Барлық тест арналары'):L('Демо · Заказы и запросы этого браузера','Демо · Осы браузердегі тапсырыстар мен сұраныстар')),grid)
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
  sel.onchange=async()=>{await api('status',{id:o.id,status:sel.value});desk()}
  block.append(row(el('strong','','№'+o.id+' · '+o.channel+' · '+new Date(o.created).toLocaleTimeString('ru',{timeZone:'Asia/Aqtobe',hour:'2-digit',minute:'2-digit'})),sel),el('p','',o.receipt||[o.note,...[...o.rows,...(o.proposed||[])].map(r=>db.items.find(i=>i.id===r.id)?.name)].join('\n')))
  orders.append(block)
 }
 for(const [type,title] of [['hit',L('Популярные запросы','Танымал сұраныстар')],['miss',L('Не нашли в меню','Мәзірден табылмады')]]){
  const block=el('div','panel');block.append(el('h3','',title))
  const lines=data.stats.filter(s=>s.type===type).slice(0,10)
  if(!lines.length)block.append(el('small','',L('Пока нет данных','Дерек жоқ')))
  for(const x of lines){const line=row(el('span','',x.tag),el('b','',x.hits));line.classList.add('stat');block.append(line)}
  stats.append(block)
 }
}
setInterval(()=>{if(view==='desk'&&!document.hidden)desk(false)},6000)
async function boot(){
 try{answer=await api('state');db=await api('menu');paint();if(answer&&answer.step!=='start')show(answer)}
 catch{notify(L('Сервис недоступен. Перезагрузите страницу.','Бетті қайта жүктеңіз.'))}
}
boot()

