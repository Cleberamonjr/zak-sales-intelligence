import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import worker from '../src/worker.js'
test('Andy starts paused, checks admin, company and version, public response is a single boolean',async()=>{
 const db=new DatabaseSync(':memory:')
 db.exec("CREATE TABLE admin_setup(id INTEGER,salt TEXT,password_hash TEXT)")
 const env={ADMIN_TOKEN:'testonly',DB:{prepare(sql){let stmt=db.prepare(sql),args=[];return {bind(...v){args=v;return this},first(){return stmt.get(...args)},run(){return {meta:stmt.run(...args)}}}}}}
 const get=(path,b,auth=true)=>worker.fetch(new Request('https://example.org'+path,{method:b?'POST':'GET',headers:auth?{Authorization:'Bearer testonly'}:{},body:b?JSON.stringify(b):undefined}),env)
 const path='/api/andy?company=ladoa',pub='/andy/ladoa',body={enabled:true,version:0}
 assert.deepEqual(await (await get(pub)).json(),{enabled:false})
 assert.equal((await get(path,body,false)).status,401)
 assert.equal((await get('/api/andy?company=alliva',body)).status,403)
 assert.equal((await get(pub,body)).status,405)
 assert.equal((await get(path,body)).status,200)
 assert.deepEqual(await (await get(pub)).json(),{enabled:true})
 assert.equal((await get(path,body)).status,409)
 assert.equal((await get(path,{enabled:false,version:1})).status,200)
 assert.deepEqual(await (await get(pub)).json(),{enabled:false})
 const html=await (await get('/private')).text()
 assert.match(html,/Iniciar Andy/)
 for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(m[1])
})
