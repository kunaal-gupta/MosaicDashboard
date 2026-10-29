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

test('model specifications include numeric fees and preserve false boolean values',()=>{
  const model=publicModel({floor_plan_id:'augusta',model_type:'Augusta',beds:4,baths:'3.0',size:'2318.00',starting_price:'689800.00',flooring:'Carpet, Vinyl Plank, Ceramic tile',condo_fees:'0.00',garage_type:'Double Attached',property_class:'Single Family',building_type:'Detached Single Family',property_style:'2 Storey',den_level:'Main',side_entry:true,landscaped:false,zero_lot_line:false,basement:'Full'});
  assert.equal(model.condoFees,0);assert.equal(model.sideEntry,true);assert.equal(model.landscaped,false);assert.equal(model.zeroLotLine,false);
  assert.equal(model.propertyClass,'Single Family');assert.equal(model.denLevel,'Main');assert.equal(model.garage,'Double Attached');assert.equal(model.startingPrice,689800);assert.equal(model.size,2318);
  const missing=publicModel({floor_plan_id:'empty',model_type:'Empty'});assert.equal(missing.condoFees,null);assert.equal(missing.sideEntry,null);assert.equal(missing.landscaped,null);assert.equal(missing.zeroLotLine,null);
});
