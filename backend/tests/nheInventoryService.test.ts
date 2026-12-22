import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { filterNheInventory, isQuickPossession, NHE_INVENTORY_QUERY } from '../services/nheInventoryService.js';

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

test('tags every builder using possession while retaining current listing status and promotional values', () => {
  const rows = filterNheInventory([
    { property_id: 'rohit-stage15', property_builder: 'Rohit Homes', current_status: 'Active', current_list_price: '490000', list_price: '510000', status: 'Sold', previous_list_price: '510000', possession: 'Quick Possession: Stage 15' },
    { property_id: 'other-stage20', property_builder: 'Other Builder', current_status: 'Pending', current_list_price: '600000', previous_list_price: null, possession: 'Quick Possession: Stage 20' },
    { property_id: 'rohit-stage14', property_builder: 'Rohit Homes', current_status: 'Active', current_list_price: '500000', previous_list_price: '500000', possession: 'Under Construction: Stage 14' },
    { property_id: 'legacy', current_status: 'Active', current_list_price: '470000', previous_list_price: '500000', possession: 'Ready now or within 6 months' },
    { property_id: 'blank', current_status: 'Active', current_list_price: '450000', possession: null, possession_buildbase: 'Quick Possession: Stage 20' },
    { property_id: 'sold', current_status: 'Sold', current_list_price: '600000', possession: 'Quick Possession: Stage 20' }
  ]);
  assert.deepEqual(rows.map(row => [row.property_id, row.isQuickPossesion]), [
    ['rohit-stage15', true], ['other-stage20', true], ['rohit-stage14', false], ['legacy', false], ['blank', false]
  ]);
  assert.equal(rows[0].list_price, 490000);
  assert.equal(rows[0].status, 'Active');
  assert.equal(rows[0].promotion_price_delta, -20000);
  assert.equal(rows[0].isPromotional, true);
  assert.equal(rows[2].isPromotional, false);
  assert.equal(rows[3].isPromotional, true);
  assert.ok(!('current_list_price' in rows[0]));
  assert.ok(!('current_status' in rows[0]));
  assert.ok(!('previous_list_price' in rows[0]));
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
