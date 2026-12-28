import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {empty,turn,summary} from './dialog.mjs'
import {createInterpreter} from './intelligence.mjs'
import {shops,menu,clock,time,available,feature,byId,disputed} from './catalog.mjs'

const random=()=>randomBytes(24).toString('hex')
const equal=(a,b)=>!!a&&!!b&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b))
export function build(config=process.env,send=fetch){
 const sql=new DatabaseSync(config.DB_PATH||'mk.sqlite')
 sql.exec("PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS sessions (sid TEXT PRIMARY KEY, state TEXT, last TEXT, updated INTEGER); CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT,sid TEXT, data TEXT, status TEXT, created INTEGER); CREATE TABLE IF NOT EXISTS stats (sid TEXT, type TEXT, tag TEXT, hits INTEGER, PRIMARY KEY(sid,type,tag)); CREATE TABLE IF NOT EXISTS receipts (ref TEXT PRIMARY KEY, answer TEXT, sent INTEGER, created INTEGER)")
 const run=(q,...params)=>sql.prepare(q).run(...params)
 const get=(q,...params)=>sql.prepare(q).get(...params)
 const secret=config.SESSION_SECRET||random()
 const hash=x=>createHmac('sha256',secret).update(x).digest('hex')
 const read=sid=>get('SELECT * FROM sessions WHERE sid=?',sid)
 const interpreter=createInterpreter(config,send),queues=new Map()
 const consume=async(sid,raw,ref,ui)=>{
  const prev=get('SELECT * FROM receipts WHERE ref=?',ref)
  if(prev)return {answer:JSON.parse(prev.answer),sent:prev.sent}
  const state=JSON.parse(read(sid)?.state||'null')||empty()
  if(ui==='kk'||ui==='ru')state.lang=ui
  const intent=await interpreter.interpret(state,raw)
  const answer=turn(state,raw,new Date(),intent)
  if(intent)answer.event.ai='Qwen'
  sql.exec('BEGIN IMMEDIATE')
  try{
   if(answer.ticket){
    const order=run("INSERT INTO orders(sid,data,status,created) VALUES(?,?,'new',?)",sid,JSON.stringify(answer.ticket),Date.now())
    answer.number=Number(order.lastInsertRowid)
    answer.msg+=' №'+answer.number
    delete answer.ticket
   }
   for(const [type,tag] of Object.entries(answer.event)){
    if(tag)run('INSERT INTO stats VALUES(?,?,?,1) ON CONFLICT(sid,type,tag) DO UPDATE SET hits=hits+1',sid,type,tag)
   }
   delete answer.event
   const saved=JSON.stringify(answer)
   run('INSERT OR REPLACE INTO sessions VALUES(?,?,?,?)',sid,JSON.stringify(state),saved,Date.now())
   run('INSERT INTO receipts VALUES(?,?,0,?)',ref,saved,Date.now())
   sql.exec('COMMIT')
   return {answer,sent:0}
  }catch(e){sql.exec('ROLLBACK');throw e}
 }
 const queuedConsume=(sid,raw,ref,ui)=>{
   const current=(queues.get(sid)||Promise.resolve()).catch(()=>{}).then(()=>consume(sid,raw,ref,ui))
   queues.set(sid,current)
   return current.finally(()=>{if(queues.get(sid)===current)queues.delete(sid)})
 }
 const limits=new Map(),inflight=new Set()
 const clean=setInterval(()=>{
  const cutoff=Date.now()-86400000*2
  run('DELETE FROM receipts WHERE created<?',cutoff)
  run('DELETE FROM sessions WHERE updated<?',cutoff)
  run('DELETE FROM orders WHERE created<?',Date.now()-86400000*14)
  run('DELETE FROM stats WHERE sid NOT IN (SELECT sid FROM sessions)')
  limits.clear()
 },60000).unref()
 const wa=!!(config.WA_APP_SECRET&&config.WA_TOKEN&&config.WA_PHONE_ID&&config.WA_VERIFY_TOKEN)
 async function webhook(body,headers){
  if(!wa)return 503
  const sig='sha256='+createHmac('sha256',config.WA_APP_SECRET).update(body).digest('hex')
  if(!equal(sig,headers['x-hub-signature-256']))return 403
  const input=JSON.parse(body)
  for(const entry of input.entry||[])for(const change of entry.changes||[]){
   const v=change.value
   if(v?.metadata?.phone_number_id!==config.WA_PHONE_ID)continue
   for(const m of v.messages||[]){
    if(!m.id||!m.from||!m.text?.body)continue
    const sid='wa-'+hash(m.from),ref=hash('wa-msg-'+m.id)
    if(inflight.has(ref))continue
    inflight.add(ref)
    try{
     const state=JSON.parse(read(sid)?.last||'null')
     const choice=/^[1-9]$/.test(m.text.body)&&state?.step!=='people'&&!state?.followup&&!state?.guestReply?state?.buttons[Number(m.text.body)-1]:null
     const {answer,sent}=await queuedConsume(sid,choice||m.text.body,ref)
     if(sent)continue
     const choices=answer.step==='people'||answer.followup||answer.guestReply?'':answer.buttons.map((b,i)=>'\n'+(i+1)+'. '+b).join('')
     const url='https://graph.facebook.com/'+(config.WA_VERSION||'v27.0')+'/'+config.WA_PHONE_ID+'/messages'
     const resp=await send(url,{method:'POST',signal:AbortSignal.timeout(8000),headers:{Authorization:'Bearer '+config.WA_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to:m.from,type:'text',text:{body:(answer.msg+'\n'+choices).trim().slice(0,4050)}})})
     if(!resp.ok)return 502
     run('UPDATE receipts SET sent=1 WHERE ref=?',ref)
    }finally{inflight.delete(ref)}
   }
  }
  return 200
 }
 const server=createServer(async(req,res)=>{
  const json=(data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}
  const error=(status=400)=>json({error:status},status)
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
  try{
   const {pathname:path,searchParams:q}=new URL(req.url,'http://localhost')
   if(path==='/health')return json({ok:true,positions:menu.length,whatsapp:wa,aiConfigured:interpreter.enabled})
   const statics={'/':'index.html','/operator':'index.html','/app.js':'app.js','/style.css':'style.css','/burger.jpg':'burger.jpg','/plov.jpg':'plov.jpg','/cuisines.jpg':'cuisines.jpg'}
   if(Object.hasOwn(statics,path)){
    const file=statics[path],mime={js:'text/javascript',css:'text/css',html:'text/html',jpg:'image/jpeg'}[file.split('.').pop()]
    const data=readFileSync(new URL('./'+file,import.meta.url))
    res.writeHead(200,{'Content-Type':mime+'; charset=utf-8','Cache-Control':file.endsWith('jpg')?'public, max-age=86400':'no-cache'})
    return res.end(data)
   }
   if(path==='/webhook'&&req.method==='GET'){
    if(q.get('hub.mode')!=='subscribe'||!equal(config.WA_VERIFY_TOKEN,q.get('hub.verify_token')))return error(403)
    res.setHeader('Content-Type','text/plain');return res.end(q.get('hub.challenge')||'')
   }
   let size=0,chunks=[]
   for await(const c of req){size+=c.length;if(size>(path==='/webhook'?262144:4096))return error(413);chunks.push(c)}
   const body=Buffer.concat(chunks)
   if(path==='/webhook'&&req.method==='POST')return res.writeHead(await webhook(body,req.headers)).end()
   if(!path.startsWith('/api/'))return error(404)
   if(req.method==='POST'&&(!req.headers['content-type']?.startsWith('application/json')||req.headers['sec-fetch-site']==='cross-site'))return error(403)
   const secure=!!(config.RENDER||req.socket.encrypted)
   const cookies=(req.headers.cookie||'').split('; ').map(v=>v.split('='))
   const saved=cookies.find(c=>c[0]==='mk')?.[1]
   const key=/^[a-f0-9]{48}$/.test(saved)?saved:random()
   const sid=hash(key)
   if(key!==saved)res.setHeader('Set-Cookie','mk='+key+'; HttpOnly; SameSite=Strict; Max-Age=172800; Path=/'+(secure?'; Secure':''))
   const admin=equal(config.OPERATOR_KEY,req.headers['x-operator'])
   if(req.headers['x-operator']&&!admin)return error(403)
   const data=body.length?JSON.parse(body):{}
   if(path==='/api/info'){
     const i=byId.get(q.get('id'));if(!i)return error(404)
     return json({description:disputed(i)?'Описание противоречит названию. Состав уточнит оператор.':i.description||i.composition||'Сведения о составе отсутствуют.',note:[i.spiciness_note,'При аллергии уточните полный состав у оператора.'].filter(Boolean).join('. ')})
   }
   if(path==='/api/menu'){
     const m=clock()
     return json({clock:time(m),shops:shops.map((r,j)=>({...r,open:available(j,m),ready:available(j,m+60)})),items:menu.map(({id,name,restaurant,price_kzt,category,spiciness,portion})=>({id,name,shop:feature.get(id).shop,price:price_kzt,category,spiciness,portion}))})
   }
   if(path==='/api/state')return json(JSON.parse(read(sid)?.last||'null'))
   if(path==='/api/chat'&&req.method==='POST'){
    if(typeof data.text!=='string'||!data.text.trim()||data.text.length>500)return error()
    const k=hash(req.socket.remoteAddress||'')
    limits.set(k,(limits.get(k)||0)+1)
    if(limits.get(k)>600)return error(429)
    const ref=hash(sid+(/^[a-z0-9-]{8,60}$/i.test(data.nonce)?data.nonce:random()))
    return json((await queuedConsume(sid,data.text,ref,data.ui)).answer)
   }
   if(path==='/api/desk'){
    const filter=admin?'':' WHERE sid=?',args=admin?[]:[sid]
    const orders=sql.prepare('SELECT * FROM orders'+filter+' ORDER BY id DESC LIMIT 150').all(...args).map(r=>({id:r.id,status:r.status,created:r.created,channel:r.sid.startsWith('wa-')?'WhatsApp':'Web',...JSON.parse(r.data)}))
    const stats=sql.prepare('SELECT type,tag,sum(hits) hits FROM stats'+filter+' GROUP BY type,tag ORDER BY hits DESC').all(...args)
    return json({orders,stats,admin})
   }
   if(path==='/api/status'&&req.method==='POST'){
     if(!['new','working','ready','closed'].includes(data.status)||!Number.isInteger(data.id))return error()
     const x=admin?run('UPDATE orders SET status=? WHERE id=?',data.status,data.id):run('UPDATE orders SET status=? WHERE id=? AND sid=?',data.status,data.id,sid)
     return x.changes?json({ok:true}):error(404)
   }
   return error(404)
  }catch(e){return error(e instanceof SyntaxError?400:500)}
 })
 server.on('close',()=>{clearInterval(clean);sql.close()})
 return server
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||3030)
 build().listen(port,process.env.RENDER?'0.0.0.0':'127.0.0.1',()=>console.log('MK Family • http://localhost:'+port))
}

