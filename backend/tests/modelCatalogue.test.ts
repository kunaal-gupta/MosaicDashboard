import test from 'node:test';
import assert from 'node:assert/strict';
import { publicModel } from '../services/modelCatalogue.js';
test('public model catalogue includes prices, plans and every interior without exposing admin fields', () => {
  const model = publicModel({
    floor_plan_id: 'id',
    model_type: 'Fen',
    beds: 3,
    baths: '2.5',
    size: '1800.00',
    starting_price: '474900.00',
    tour_3d_url: 'https://example.com/tour',
    floor_plan_url: 'https://example.com/plan.pdf',
    internal_notes: 'private',
    interiors: [
      { id: 'a', name: 'Modern', photo_paths: ['/uploads/floor-plans/modern.jpg'] },
      { id: 'b', name: 'Classic', photo_paths: ['/uploads/floor-plans/classic.jpg'] }
    ]
  });
  assert.equal(model.startingPrice, 474900);
  assert.equal(model.baths, 2.5);
  assert.equal(model.media.galleries.length, 2);
  assert.equal(model.media.tourUrl, 'https://example.com/tour');
  assert.equal(model.media.floorPlanUrl, 'https://example.com/plan.pdf');
  assert.ok(!JSON.stringify(model).includes('internal_notes'));
});
