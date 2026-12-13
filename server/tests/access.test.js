import test from 'node:test'
import assert from 'node:assert/strict'
import { owned, csrf, credentials, app } from '../src/app.js'
import request from 'supertest'

test('projects require owner and a valid id', () => {
  const id='a'.repeat(24)
  assert.deepEqual(owned('me',id),{owner:'me',_id:id})
  assert.throws(()=>owned('me','../'))
})
test('mutations require session token',()=>{
  assert(!csrf('POST',undefined,undefined))
  assert(!csrf('DELETE','a','b'))
  assert(csrf('POST','a','a'))
})
test('reject long bcrypt input and query objects',()=>{
  for(const password of ['é'.repeat(40),{$gt:''}])
    assert(!credentials.safeParse({email:'a@b.co',password}).success)
})
test('reject anonymous and cross-origin writes',{skip:!process.env.HOST_TESTS},async()=>{
  await request(app).get('/api/projects').expect(401)
  await request(app).post('/api/register').set('Origin','https://example.org').expect(403)
})
