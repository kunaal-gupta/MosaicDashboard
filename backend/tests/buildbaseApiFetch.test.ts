import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchBuildbaseWithRetry } from '../services/buildbaseApiFetch.js';
const valid = (payload: unknown): payload is { communityListings: unknown[] } => Boolean(payload && typeof payload === 'object' && Array.isArray((payload as any).communityListings));
const response = (status: number, body: string) => ({ ok: status === 200, status, statusText: 'test', text: async () => body });
test('first failure publishes before retry and successful retry clears it', async () => {
 const events: string[] = []; let calls = 0;
 const payload = await fetchBuildbaseWithRetry({ attempts:3, valid,
  request: async () => ++calls === 1 ? response(503,'unavailable') : response(200,'{"communityListings":[]}'),
  onHealth: async healthy => { events.push(healthy ? 'healthy' : 'failed'); },
  pause: async () => { events.push('pause'); },
 });
 assert.deepEqual(payload,{communityListings:[]}); assert.deepEqual(events,['failed','pause','healthy']); assert.equal(calls,2);
});
test('nonretryable HTTP failure still publishes an announcement', async () => {
 let calls=0; const states:boolean[]=[];
 await assert.rejects(fetchBuildbaseWithRetry({ attempts:3,valid,request:async()=>{calls++;return response(401,'unauthorized');},onHealth:async state=>{states.push(state);},pause:async()=>{} }),/401/);
 assert.equal(calls,1); assert.deepEqual(states,[false]);
});
test('network failures, empty bodies, malformed JSON and invalid payloads never clear an alert', async () => {
 for(const request of [async()=>{throw new Error('network');},async()=>response(200,''),async()=>response(200,'{'),async()=>response(200,'{"error":"down"}')]) {
  const states:boolean[]=[];
  await assert.rejects(fetchBuildbaseWithRetry({attempts:2,valid,request,onHealth:async state=>{states.push(state);},pause:async()=>{}}));
  assert.deepEqual(states,[false,false]);
 }
});
