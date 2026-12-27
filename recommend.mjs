import {menu,names,available,nextSlot,feature,byId,allowed,disputed,cover,merge,value,norm} from './catalog.mjs'
const preferences={halal:[2],asian:[1,5,3],kazakh:[6,4,5],uzbek:[4,5],turkish:[0,3],breakfast:[3,7,5],light:[3,7,4],sweet:[3,7,4],kids:[5,3,4],fast:[0,2,1],family:[5,4,3],hearty:[4,0,6],coffee:[7],office:[0,1,5]}
const filters={
 'кола':n=>/(^| )кола( |$)/.test(n),
 'сок':n=>/(^| )сок( |$)/.test(n),
 'фри':n=>/(^| )фри( |$)/.test(n),
 'вок':(n,c)=>/воккер/.test(c)||/лапша wok/.test(n),
 'роллы':(n,c)=>/ролл/.test(c+' '+n)&&!/бургер/.test(n),
 'кофе':n=>/кофе|латте|американо|флэт уайт|капуч|эспрессо/.test(n),
 'напиток':(n,c)=>/напит|чай|лимонад/.test(c),
 'десерт':(n,c)=>/десерт|пахлава|сладост/.test(c),
 'курица':n=>/кури|чикен|цыпл/.test(n),'говядина':n=>/говядин|биф/.test(n),
 'конина':n=>/конин/.test(n),'рыба':n=>/рыб|лосос|сазан|семг|осетр/.test(n),
 'салат':(n,c)=>/салат/.test(n+' '+c),'суп':(n,c)=>/суп/.test(c+' '+n)&&!/гренки к/.test(n),
 'чай':n=>/(^| )чай(?: |$)/.test(n),'рис':n=>/(^| )рис(?:ом| |$)/.test(n),
 'торт':n=>/торт(?!иль)/.test(n),'вафли':n=>/вафл/.test(n),
 'пицца':n=>/пицц/.test(n),'картофель фри':n=>/картофель фри/.test(n)
}
export function matches(i,dish){
 if(!dish)return true
 const {n,c}=feature.get(i.id)
 return Object.hasOwn(filters,dish)?filters[dish](n,c):n.includes(dish)
}
function eligible(i,f){
 if(f.skipIds?.includes(i.id))return false
 const {n,c}=feature.get(i.id)
 if(!allowed(i,f))return false
 if(f.mustMeat&&!/говяд|баран|конин|кури|мяс|жая|казы|теляти|цыпл/.test(feature.get(i.id).all))return false
 if(f.style==='halal'&&feature.get(i.id).shop!==2)return false
 if(f.dish){
   if(!matches(i,f.dish))return false
   if(f.strict&&n!==f.dish)return false
   if(f.variant&&!f.variant.test(n))return false
   if(f.grams&&i.weight_g!==f.grams)return false
   return true
 }
 if(disputed(i))return false
 if(!f.kids&&!f.style&&cover(i)>1)return cover(i)<=(f.people||1)&&!(/завтрак/.test(n))
 if(f.kids)return !/барни/.test(n)
 if(f.style==='breakfast')return /завтрак|брекфест/.test(c)
 if(f.style==='sweet')return filters.десерт(n,c)
 if(f.style==='light')return /салат|суп|боул/.test(c)&&!/брекфест|завтрак/.test(c)&&!/гренки|соус к/.test(n)&&i.price_kzt>=800
 if(f.style==='coffee')return filters.кофе(n)
 if(f.style==='asian')return /воккер|роллы|^азия$|японск/.test(c)||/рамен|том ям/.test(n)
 if(f.style==='kazakh')return /бешбармак|куырдак|конин|казы|ет береке|манты/.test(n)
 if(f.style==='uzbek')return /плов|манты|лагман|казан кебаб/.test(n)
 if(f.style==='turkish')return /дурум|донер|пиде|кебаб/.test(n)
 if(f.style==='hearty'&&(!i.weight_g||i.weight_g<350||cover(i)>1))return false
 if(f.spice===true&&/суп|мангал|горяч|боулы|азия|бургер|воккер|дурум|паста/.test(c))return true
 if(/детск|сладк|гарнир|соус|напит|салат|хлеб|закуск|выпечк|на компанию|десерт|снек|суп|спешл|мангал|роллы|комбо|завтрак/.test(c))return false
 return /горячие блюда|основные|кебаб|дурум|бургер|лагман|паста|чикен|воккер|боулы|японская|пицц|азия|пиде/.test(c)&&(!i.weight_g||i.weight_g>=230)&&i.price_kzt>=1000
}
function rank(i,f){
 const {n,c}=feature.get(i.id)
 const favorites=['MK068','MK063','MK023','MK018','MK302','MK545','MK546','MK118','MK445','MK059','MK300','MK447','MK103','MK297','MK044','MK075']
 return (f.dish&&n===f.dish?80:0)+(favorites.includes(i.id)?(f.dish||f.style&&!['light','hearty'].includes(f.style)?20:1):0)+(i.weight_g>=300?4:0)
   +(i.spiciness_note&&f.spice===false?-6:0)+(f.style==='hearty'?(i.weight_g||0)/80:0)
   +(/салат|суп/.test(c)&&!f.dish?-4:0)-(disputed(i)?8:0)-(i.price_kzt/2400)
}
// Try balanced combinations of up to three different dishes. Subject to total guest and budget limits.
function pack(list,f,count,limit){
 if(!list.length||count<1)return null
 const sorted=list.map(i=>({i,score:rank(i,f)})).sort((a,b)=>b.score-a.score)
 let best
 const cheapest=sorted.toSorted((a,b)=>a.i.price_kzt-b.i.price_kzt)[0]
 const pool=[...new Set([...sorted.slice(0,18),...sorted.filter(a=>cover(a.i)>1),cheapest])]
 function test(parts){
   const rows=merge(parts.map(({i,q})=>({id:i.id,q})))
   const sum=value(rows)
   if(sum>limit)return
   const general=!f.style&&!f.dish
   const shared=parts.some(p=>cover(p.i)>1)
   const target=Number.isFinite(limit)?Math.min(limit*.8,4500*count):3200*count
   const fit=general?12*Math.min(sum/target,target/sum):0
   const variety=new Set(parts.map(p=>feature.get(p.i.id).c)).size
   const sharing=shared&&general?(parts.some(p=>cover(p.i)===count)?29:count<=4?19:10):0
   const score=fit+sharing+(general?variety*2:0)+parts.reduce((s,p)=>s+p.score*p.q,0)/count+rows.length*10+(limit<Infinity?sum/limit:0)
   if(!best||best.score<score)best={rows,score}
 }
 for(const a of pool){
   if(!f.dish&&count%cover(a.i))continue
   test([{...a,q:f.qty?count:Math.ceil(count/cover(a.i))}])
   if(count<2||f.qty||f.dish&&f.dish!=='десерт'||cover(a.i)!==1)continue
   for(const b of pool){
    if(a===b||cover(b.i)!==1)continue
    test([{...a,q:Math.ceil(count/2)},{...b,q:Math.floor(count/2)}])
    if(count>=6){
     const c=pool.find(x=>x!==a&&x!==b&&cover(x.i)===1)
     if(c){const q=Math.floor(count/3);test([{...a,q:count-2*q},{...b,q},{...c,q}])}
    }
   }
 }
 return best
}
export function recommend(f,now,start){
 const prefs=preferences[f.style]||[]
 const opts=[], expensive=[], blocked=[]
 let found=false
 const count=f.qty||f.people||1
 for(let shop=0;shop<names.length;shop++){
   if(f.shop!=null&&f.shop!==shop)continue
   if(!f.dish&&prefs.length&&!prefs.includes(shop)&&f.shop==null)continue
   let pool=menu.filter(i=>feature.get(i.id).shop===shop&&eligible(i,f))
   if(f.dish&&pool.some(i=>feature.get(i.id).n===f.dish))pool=pool.filter(i=>feature.get(i.id).n===f.dish)
   if(!pool.length)continue
   found=true
   const slot=nextSlot([shop],start,f.mode)
   if((!f.scheduled&&!available(shop,now))||slot!==start){
    blocked.push({shop,slot});continue
   }
   const kids=f.childCount||0
   const children=kids?pack(menu.filter(i=>feature.get(i.id).shop===shop&&eligible(i,{...f,dish:null,kids:true})),{...f,dish:null},kids,Infinity):{rows:[]}
   if(!children)continue
   const limit=(f.budget??Infinity)-value(children.rows)
   let adults=pack(pool,f,count-kids,limit)
   if(!adults){
     const i=pool.toSorted((a,b)=>a.price_kzt/cover(a)-b.price_kzt/cover(b))[0]
     expensive.push({shop,rows:merge([{id:i.id,q:f.qty?count:Math.ceil((count-kids)/cover(i))},...children.rows])})
     continue
   }
   const rows=merge([...adults.rows,...children.rows])
   const ix=prefs.indexOf(shop)
   const recent=f.recent?.includes(shop)?38:0
   const score=adults.score-recent+(ix>=0?50-ix*12:0)-Math.max(0,slot-start)/5
   opts.push({rows,score,shop,slot})
 }
 opts.sort((a,b)=>b.score-a.score)
 expensive.sort((a,b)=>value(a.rows)-value(b.rows))
 blocked.sort((a,b)=>a.slot-b.slot)
 return {opts,expensive,blocked,found}
}
export function search(text,shop){
 const s=norm(text)
 return menu.filter(i=>{const {n,c,shop:j}=feature.get(i.id)
 return (shop==null||shop===j)&&(!s||s.split(' ').every(w=>(n+' '+c+' '+norm(i.restaurant)).includes(w)))
 })
}

