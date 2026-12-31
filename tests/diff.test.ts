import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fixture} from './fixture.ts'
import {compare,sameMesh} from '../src/diff.ts'
const A=await fixture('A'),B=await fixture('B')
test('controlled revisions: all reasons and statuses',()=>{
 const rows=compare(A.items,B.items)
 const actual=Object.fromEntries(rows.filter(r=>r.status!=='Unchanged').map(r=>[Number(r.item.guid),r.edits.length?r.edits.map(e=>e.kind).sort():[r.status]]))
 const expected=JSON.parse(readFileSync('samples/truth.json','utf8'))
 for(const tags of Object.values(expected) as string[][])tags.sort()
 assert.deepEqual(actual,expected)
 assert.equal(rows.length,225)
 assert.equal(rows.filter(r=>r.method.startsWith('Candidate')).length,1)
 assert.equal(rows.find(r=>r.item.guid.endsWith('1012'))?.a?.guid.slice(-4),'1011')
 assert.equal(rows.filter(r=>r.status==='Unchanged').length,215)
})
test('ambiguous fallback abstains and submillimetre noise is ignored',()=>{
 const a=A.items[0],b={...a,guid:'other',xyz:a.xyz.map(n=>n+.0004)}
 assert.equal(sameMesh(a,b),true)
 assert.equal(compare([a,{...a,guid:'third'}],[b]).length,3)
 assert.equal(compare([a],[{...a,xyz:b.xyz}])[0].status,'Unchanged')
})
