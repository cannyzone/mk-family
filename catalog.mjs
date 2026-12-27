import {readFileSync} from 'node:fs'
export const db=JSON.parse(readFileSync(new URL('./menu.json', import.meta.url)))
export const {menu,restaurants:shops,delivery:fees}=db
export const byId=new Map(menu.map(i=>[i.id,i]))
if(byId.size!==menu.length || menu.some(i=>!Number.isSafeInteger(i.price_kzt)||i.price_kzt<=0||!shops.some(r=>r.name===i.restaurant))) throw Error('Invalid menu')
export const money=n=>new Intl.NumberFormat('ru').format(n)+' ₸'
export const norm=s=>String(s||'').toLowerCase().replace(/[ёәғқңөұүіһ]/g,c=>'еагкноууих'['ёәғқңөұүіһ'.indexOf(c)]).replace(/[^\p{L}0-9]+/gu,' ').trim()
export const names=shops.map(r=>r.name)
export const shopIndex=s=>[/таксим|taksim|taks[iı]m/,/вок по[ий]нт|wok ?point|вокпоинт/,/фрайд[еэ]й|friday/,/нан кейкс|nan(?: |$)|(?:^| )нан(?: |$)/,/афсон[аыеу]|afsona/,/афсон[аыеу] (?:ф[еэа]мили|family)|afsona family/,/саркы[тд]|сар[кг]ит|sarqyt|sarkyt/,/травел|тр[еэ]вел|traveler/].map((p,i)=>p.test(s)?i:-1).filter(i=>i>=0).at(-1)
export const feature=new Map(menu.map(i=>[i.id,{n:norm(i.name),c:norm(i.category),all:norm([i.name,i.composition,i.description].join(' ')),shop:names.indexOf(i.restaurant)}]))
export const disputed=i=>['MK009','MK194'].includes(i.id)
export function cover(i){
  if(['MK005','MK054','MK055','MK056','MK457','MK404','MK514','MK515','MK516','MK761','MK762','MK763'].includes(i.id))return 2
  if(i.id==='MK327'||i.id==='MK405')return 4
  if(i.id==='MK517')return 3
  return 1
}
export const value=rows=>rows.reduce((s,{id,q})=>s+byId.get(id).price_kzt*q,0)
export function merge(rows){
  const out=[]
  for(const {id,q} of rows){
    if(!byId.has(id)||!Number.isSafeInteger(q)||q<1)continue
    const line=out.find(r=>r.id===id)
    if(line)line.q+=q
    else out.push({id,q})
  }
  return out
}
export function totals(rows,mode,zone){
  const goods=value(rows),groups=[...new Set(rows.map(r=>byId.get(r.id).restaurant))].map(name=>{
    const amount=value(rows.filter(r=>byId.get(r.id).restaurant===name))
    const threshold=zone==='city'?fees.free_from_city_kzt:fees.free_from_suburb_kzt
    const gap=mode==='delivery'&&zone?Math.max(0,threshold-amount):null
    return {name,amount,gap,fee:gap?fees.courier_from_kzt:0}
  })
  const fee=groups.reduce((s,r)=>s+r.fee,0)
  return {goods,groups,fee,min:goods+fee}
}
// Minutes on the Aktobe clock, including day offset. A branch may close after midnight.
export const clock=(now=new Date())=>{let t=new Date(+now+5*3600000);return t.getUTCHours()*60+t.getUTCMinutes()}
const minute=s=>Number(s.split(':')[0])*60+Number(s.split(':')[1])
export const time=m=>[Math.floor(m/60)%24,m%60].map(v=>String(v).padStart(2,'0')).join(':')
export function available(shop,m,mode,branch){
  const t=m%1440
  if(mode==='delivery'&&(t<minute(fees.opens)||t>=minute(fees.closes)))return false
  return shops[shop].branches.some((b,j)=>{
    if(shop===7&&branch!=null&&j!==branch)return false
    const a=minute(b.opens), z=minute(b.closes)
    return a<z?t>=a&&t<z:t>=a||t<z
  })
}
export function nextSlot(ids,start,mode,branch){
  for(let m=start;m<start+2880;m++)if(ids.every(i=>available(i,m,mode,branch)))return m
  return null
}
export function basketShops(rows){return [...new Set(rows.map(r=>feature.get(r.id).shop))]}
export function allowed(i,f){
  const {all,c}=feature.get(i.id)
  if(f.avoid?.includes('rice')&&/(?:^| )(?:рис(?:а|ом|овый|овая|овые|овой|овую)?|куриш|плов|ризотто|суши|ролл|роллы|японская кухня|кимпаб|покe|поке)(?: |$)/.test(all+' '+c))return false
  if(f.spice===false&&(i.spiciness==='острое'||/острым перцем/.test(i.spiciness_note))||f.spice===true&&i.spiciness!=='острое')return false
  if(f.kids&&c!=='детское меню')return false
  if(f.avoid?.length&&(disputed(i)||!(i.description||i.composition)))return false
  return !f.avoid?.some(k=>exclude[k]?.test(all))
}
export const exclude={pork:/свинин|бекон|ветчин|сало |пепперони|сосиск|колбас|салями/,milk:/молоч|молок|сливоч|сыр|йогурт|сметан|кефир|моцарел|айран|творог|каймак|крем|пармезан|масл[оа] слив|брынз/,onion:/(?:^| )лук|порей|шалот/,nuts:/орех|арахис|миндал|фисташ|кешью|фундук/,meat:/мяс|баран|говяд|кури|чикен|фарш|кебаб|чопшиш|пепперони|тунец|угорь|краб|анчоус|фрикадел|бекон|пастрами|индейк|куриц|цыпл|фарш|жая|казы|бульон|бекон|рыб|лосос|конин|шужук|кревет|птиц|утк|тунц|семг|судак|окун|теляти|колбас|салями|пепперони|кофте|кебаб|чикен|донер|ветчин|морепрод/,gluten:/мук[аи]|паниров|хлеб|лапш|пшени|тест[оа]|сухар/,egg:/яйц|омлет|майонез/,fish:/рыб|семг|лосос|морепрод|тунц|кревет/,chicken:/кури|цыпл|чикен/,beef:/говяд|теляти/}
export function extra(rows,f){
  const ids=basketShops(rows), goods=value(rows)
  const candidates=menu.filter(i=>ids.includes(feature.get(i.id).shop)&&!rows.some(r=>r.id===i.id)&&allowed(i,{...f,kids:false,spice:false}))
  const main=norm(rows.map(r=>byId.get(r.id).name).join(' '))
  const from=candidates.filter(i=>/напит|десерт|салат|кисломол|лимонад|чай|сладост/.test(feature.get(i.id).c)||/фри$/.test(feature.get(i.id).n))
  const pool=from.length?from:candidates.filter(i=>i.price_kzt<=3000)
  function score(i){
    const {n,c}=feature.get(i.id)
    const drink=/напит|чай|лимонад/.test(c)
    const sweet=/чизкейк|вафл|торт|десерт|круассан|пахлава/.test(main)
    const fits=!f.budget||goods+i.price_kzt<=f.budget
    const group=totals(rows,f.mode,f.zone).groups.find(g=>g.name===i.restaurant)
    return (fits?200:0)+(group.gap&&group.gap<=i.price_kzt?50:0)+(drink?35:0)+(/донер|дурум|плов|бешбармак/.test(main)&&/айран|^чай /.test(n)?40:0)+(sweet&&/кофе|латте|чай|капучино/.test(n)?45:0)-i.price_kzt/200
  }
  return pool.sort((a,b)=>score(b)-score(a))[0]
}

