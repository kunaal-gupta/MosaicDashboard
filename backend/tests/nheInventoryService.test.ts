import assert from 'node:assert/strict';
import test from 'node:test';

import {
  filterNheInventory,
  isPossessionWithinDays,
  NHE_INVENTORY_QUERY
} from '../services/nheInventoryService.js';

const referenceDate = new Date('2026-09-16T12:00:00Z');

test('uses the same active inventory statuses as the app', () => {
  assert.match(NHE_INVENTORY_QUERY, /LOWER\(inventory\.status\) NOT IN \('sold', 'expired'\)/);
});

test('recognizes possession timelines of 90 days or less', () => {
  assert.equal(isPossessionWithinDays('available now', 90, referenceDate), true);
  assert.equal(isPossessionWithinDays('within 90 days', 90, referenceDate), true);
  assert.equal(isPossessionWithinDays('12 weeks', 90, referenceDate), true);
  assert.equal(isPossessionWithinDays('2026-12-15', 90, referenceDate), true);
  assert.equal(isPossessionWithinDays('within 6 months', 90, referenceDate), false);
  assert.equal(isPossessionWithinDays('2026-12-16T13:00:00Z', 90, referenceDate), false);
});

test('returns ready inventory and promotions with promotion deltas', () => {
  const inventory = filterNheInventory([
    {
      property_id: 'ready',
      possession: 'ready for possession',
      list_price: '500000',
      previous_list_price: null
    },
    {
      property_id: 'promotion',
      possession: 'within 12 months',
      list_price: '490000',
      previous_list_price: '510000'
    },
    {
      property_id: 'excluded',
      possession: 'within 6 months',
      list_price: '500000',
      previous_list_price: '500000'
    }
  ], referenceDate);

  assert.deepEqual(inventory, [
    {
      property_id: 'ready',
      possession: 'ready for possession',
      list_price: '500000',
      promotion_price_delta: null,
      isPromotional: false,
      isQuickPossesion: true
    },
    {
      property_id: 'promotion',
      possession: 'within 12 months',
      list_price: '490000',
      promotion_price_delta: -20000,
      isPromotional: true,
      isQuickPossesion: false
    }
  ]);
});
