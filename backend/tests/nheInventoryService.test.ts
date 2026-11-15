import assert from 'node:assert/strict';
import test from 'node:test';

import {
  filterNheInventory,
  isQuickPossession,
  isPossessionWithinDays,
  NHE_INVENTORY_QUERY
} from '../services/nheInventoryService.js';

const referenceDate = new Date('2026-09-16T12:00:00Z');

test('uses the same active inventory statuses as the app', () => {
  assert.match(NHE_INVENTORY_QUERY, /LOWER\(TRIM\(inventory\.status\)\) IN \('active', 'pending'\)/);
});

test('only treats ready through six-month possession as quick possession', () => {
  assert.equal(isQuickPossession('Ready now or within 6 months', referenceDate), true);
  assert.equal(isQuickPossession('within 6 months', referenceDate), true);
  assert.equal(isQuickPossession('Expected possession in 6–12 months', referenceDate), false);
  assert.equal(isQuickPossession('Expected possession within 12 months', referenceDate), false);
});

test('recognizes possession timelines of 90 days or less', () => {
  assert.equal(isPossessionWithinDays('available now', 90, referenceDate), true);
  assert.equal(isPossessionWithinDays('within 90 days', 90, referenceDate), true);
  assert.equal(isPossessionWithinDays('12 weeks', 90, referenceDate), true);
  assert.equal(isPossessionWithinDays('2026-12-15', 90, referenceDate), true);
  assert.equal(isPossessionWithinDays('within 6 months', 90, referenceDate), false);
  assert.equal(isPossessionWithinDays('Ready now or within 6 months', 90, referenceDate), false);
  assert.equal(isPossessionWithinDays('2026-12-16T13:00:00Z', 90, referenceDate), false);
});

test('returns all active and pending inventory while retaining promotional and quick-possession flags', () => {
  const inventory = filterNheInventory([
    {
      property_id: 'rohit-ready',
      property_builder: 'Rohit Homes',
      status: 'Active',
      possession: 'ready for possession',
      list_price: '500000',
      previous_list_price: null
    },
    {
      property_id: 'rohit-six-months',
      property_builder: 'Rohit Homes',
      status: 'Active',
      possession: 'within 6 months',
      list_price: '490000',
      previous_list_price: '510000'
    },
    {
      property_id: 'other-90-days',
      property_builder: 'Other Builder',
      status: 'Active',
      possession: 'within 90 days',
      list_price: '480000',
      previous_list_price: '500000'
    },
    {
      property_id: 'other-six-months',
      property_builder: 'Other Builder',
      status: 'Active',
      possession: 'within 6 months',
      list_price: '470000',
      previous_list_price: '500000'
    },
    {
      property_id: 'not-promotion-or-quick',
      property_builder: 'Other Builder',
      status: 'Active',
      possession: 'within 6 months',
      list_price: '500000',
      previous_list_price: '500000'
    },
    {
      property_id: 'pending-hph-listing',
      property_builder: 'Happy Planet Homes',
      status: 'Pending',
      possession: 'within 12 months',
      list_price: '610000',
      previous_list_price: null
    },
    {
      property_id: 'sold-listing',
      property_builder: 'Happy Planet Homes',
      status: 'Sold',
      possession: 'ready now',
      list_price: '600000',
      previous_list_price: '620000'
    }
  ], referenceDate);

  assert.deepEqual(inventory, [
    {
      property_id: 'rohit-ready',
      property_builder: 'Rohit Homes',
      status: 'Active',
      possession: 'ready for possession',
      list_price: '500000',
      promotion_price_delta: null,
      isPromotional: false,
      isQuickPossesion: true
    },
    {
      property_id: 'rohit-six-months',
      property_builder: 'Rohit Homes',
      status: 'Active',
      possession: 'within 6 months',
      list_price: '490000',
      promotion_price_delta: -20000,
      isPromotional: true,
      isQuickPossesion: true
    },
    {
      property_id: 'other-90-days',
      property_builder: 'Other Builder',
      status: 'Active',
      possession: 'within 90 days',
      list_price: '480000',
      promotion_price_delta: -20000,
      isPromotional: true,
      isQuickPossesion: true
    },
    {
      property_id: 'other-six-months',
      property_builder: 'Other Builder',
      status: 'Active',
      possession: 'within 6 months',
      list_price: '470000',
      promotion_price_delta: -30000,
      isPromotional: true,
      isQuickPossesion: false
    },
    {
      property_id: 'not-promotion-or-quick',
      property_builder: 'Other Builder',
      status: 'Active',
      possession: 'within 6 months',
      list_price: '500000',
      promotion_price_delta: null,
      isPromotional: false,
      isQuickPossesion: false
    },
    {
      property_id: 'pending-hph-listing',
      property_builder: 'Happy Planet Homes',
      status: 'Pending',
      possession: 'within 12 months',
      list_price: '610000',
      promotion_price_delta: null,
      isPromotional: false,
      isQuickPossesion: false
    }
  ]);
});


test('stage-based possession uses the quick possession category from stage 15 through 20', () => {
  for (const stage of [15, 19, 20]) {
    assert.equal(isQuickPossession(`Quick Possession: Stage ${stage}`, referenceDate), true);
    assert.equal(isPossessionWithinDays(`Quick Possession: Stage ${stage}`, 90, referenceDate), true);
  }
  assert.equal(isQuickPossession('Under Construction: Stage 14', referenceDate), false);
  assert.equal(isPossessionWithinDays('Under Construction: Stage 14', 90, referenceDate), false);
});
