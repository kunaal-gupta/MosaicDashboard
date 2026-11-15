import test from 'node:test';
import assert from 'node:assert/strict';
import { boundaryPaths, selectCommunityBoundary } from '../shared/communityBoundaries.js';
const geometry = {type:'Polygon', coordinates:[[[-113.72,53.57],[-113.70,53.57],[-113.70,53.59],[-113.72,53.59],[-113.72,53.57]]]};
const center = {lat:53.5773786,lng:-113.7117375};
test('Kinglet matches municipal name fields without relying on one schema', () => {
  for (const field of ['name','descriptive_name','neighbourhood_name']) {
    const result = selectCommunityBoundary({features:[{properties:{[field]:'KINGLET GARDENS'},geometry}]},'Kinglet Gardens',center);
    assert.equal(result?.parent,false);
    assert.equal(result?.paths.length,1);
  }
});
test('marketing names resolve through aliases or an unambiguous containing official polygon', () => {
  assert.equal(selectCommunityBoundary({features:[{properties:{name:'Kinglet'},geometry}]},'Kinglet Gardens',center)?.parent,true);
  assert.equal(selectCommunityBoundary({features:[{properties:{name:'New municipal name'},geometry}]},'Kinglet Gardens',center)?.parent,true);
  assert.equal(selectCommunityBoundary({features:[{properties:{name:'Chappelle'},geometry}]},'Chapelle',center)?.name,'Chappelle');
});
test('missing geometry, distant matches, and ambiguous containment do not invent an outline', () => {
  assert.deepEqual(boundaryPaths({type:'Point',coordinates:[0,0]}),[]);
  assert.equal(selectCommunityBoundary({features:[]},'Kinglet Gardens',center),null);
  assert.equal(selectCommunityBoundary({features:[{properties:{name:'Kinglet Gardens'},geometry}]},'Kinglet Gardens',{lat:50,lng:-110}),null);
  assert.equal(selectCommunityBoundary({features:[{properties:{name:'A'},geometry},{properties:{name:'B'},geometry}]},'Unknown',center),null);
});
