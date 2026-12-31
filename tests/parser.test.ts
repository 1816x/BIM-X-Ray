import test from 'node:test'
import assert from 'node:assert/strict'
import {fixture} from './fixture.ts'
import {schemaOf} from '../src/parse.ts'
test('rejects broken and unsupported files',()=>{
assert.throws(()=>schemaOf(new Uint8Array()),/Invalid/)
assert.throws(()=>schemaOf(new TextEncoder().encode("ISO-10303-21;FILE_SCHEMA(('IFC4X3'));END-ISO-10303-21;")),/Unsupported/)
})
for(const version of ['A','Legacy'])test('renders '+version,async()=>{
 const model=await fixture(version)
 assert.equal(model.items.length,222)
 assert.equal(model.items[0].indices.length,36)
 assert.equal(model.items.find(i=>i.guid.endsWith('1006'))?.cls,'IfcSlab')
 assert.deepEqual(model.warnings,[])
})
