import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyChartFilters,parseChartFilters,toggleChartFilter} from '../shared/communityChartFilters.js';
test('chart selections toggle independently, preserve other dimensions, and clear without mutating prior filters',()=>{
 const original=emptyChartFilters();
 const first=toggleChartFilter(original,'beds','3 bedrooms');
 const second=toggleChartFilter(first,'beds','4 bedrooms');
 const combined=toggleChartFilter(second,'garageType','Double Attached');
 assert.deepEqual(combined.beds,['3 bedrooms','4 bedrooms']);assert.deepEqual(combined.garageType,['Double Attached']);assert.deepEqual(original,emptyChartFilters());
 const removed=toggleChartFilter(combined,'beds','3 bedrooms');assert.deepEqual(removed.beds,['4 bedrooms']);assert.deepEqual(removed.garageType,['Double Attached']);
});
test('filter parsing rejects malformed, oversized and unknown selections',()=>{
 for(const value of ['{','[]','null','{"months":["2026-99"]}','{"prices":["invalid"]}','{"beds":"3"}','{"unknown":[]}',JSON.stringify({beds:Array(51).fill('3 bedrooms')})]) assert.equal(parseChartFilters(value),null);
 assert.deepEqual(parseChartFilters(undefined),emptyChartFilters());
 assert.deepEqual(parseChartFilters('{"months":["2026-01","2026-01"]}')?.months,['2026-01']);
});
