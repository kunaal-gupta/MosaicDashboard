import test from 'node:test';
import assert from 'node:assert/strict';
import {Pool} from 'pg';
import {COMMUNITY_MARKET_QUERY} from '../routes/createCommunityMarketHandler.js';

// Run against a disposable PostgreSQL database, never production.
const url=process.env.ADMIN_NOTIFICATION_TEST_DATABASE_URL;
test('community aggregates include old sales and all sources without duplicate snapshots or private details',{skip:!url},async()=>{
 const pool=new Pool({connectionString:url});const client=await pool.connect();
 try{
  await client.query('BEGIN');
  await client.query('CREATE TEMP TABLE properties(property_id text,size numeric,beds int,building_type text,property_builder text,is_hidden boolean,community text); CREATE TEMP TABLE transactions(transaction_id text,property_id text,status text,list_price numeric,sold_price numeric,sold_date timestamp,dom int,updated_on timestamp)');
  await client.query(`INSERT INTO properties VALUES ('old',1000,3,'Detached','Builder A',false,'Keswick'),('new',2000,4,'Duplex','Builder B',false,'Keswick'),('hidden',1000,3,'Detached','Builder A',true,'Keswick'),('other',1000,3,'Detached','Builder A',false,'Other'),('no-date',1000,3,'Detached','Builder A',false,'Keswick');
   INSERT INTO transactions VALUES ('a','old','Active',300000,null,null,null,'2020-01-01'),('b','old','Sold',300000,280000,'2020-02-01',0,'2020-02-01'),('c','old','Sold',300000,300000,'2020-02-01',10,'2020-02-02'),('d','new','Active',500000,null,null,null,'2026-01-01'),('e','hidden','Sold',1,1,'2020-02-01',1,'2020-02-01'),('f','other','Sold',1,1,'2020-02-01',1,'2020-02-01'),('g','no-date','Sold',1,null,null,null,'2020-01-01')`);
  await client.query("ALTER TABLE properties ADD COLUMN garage_type text; ALTER TABLE properties ADD COLUMN baths numeric; ALTER TABLE properties ADD COLUMN dom int DEFAULT 777; ALTER TABLE properties ADD COLUMN is_our_inventory boolean DEFAULT false; UPDATE properties SET is_our_inventory=true WHERE property_id='new'; UPDATE properties SET baths=2.5 WHERE property_id='old'; UPDATE properties SET baths=3 WHERE property_id='new'; UPDATE properties SET garage_type='Attached' WHERE property_id='old'; UPDATE properties SET garage_type='Detached' WHERE property_id='new'");
  const {rows:[r]}=await client.query(COMMUNITY_MARKET_QUERY,[['Keswick'],'{}']);
  assert.equal(r.active,1);assert.equal(r.sold,2);assert.equal(r.price,500000);assert.equal(r.area,2000);assert.equal(r.days,10);
  assert.deepEqual(r.months,[{key:'2020-02',count:1,price:300000,perFoot:300,area:1000,beds:3,baths:2.5,days:10,minPrice:300000,maxPrice:300000}]);
  assert.deepEqual(r.mix.beds,[['3 bedrooms',2],['4 bedrooms',1]]);
  assert.deepEqual(r.mix.garageType,[['Attached',1],['Detached',1],['Unspecified',1]]);
  assert.deepEqual(r.mix.floorArea,[['Under 1,500 sq. ft.',2],['2,000–2,499 sq. ft.',1]]);
  assert(!JSON.stringify(r).includes('property_id'));
  const filtered=async(filters:Record<string,string[]>)=>(await client.query(COMMUNITY_MARKET_QUERY,[['Keswick'],JSON.stringify(filters)])).rows[0];
  const garages=await filtered({garageType:['Attached','Detached']});
  assert.equal(garages.active,1);assert.equal(garages.sold,1);
  assert.deepEqual(garages.mix.garageType,[['Attached',1],['Detached',1]]);
  const mismatch=await filtered({garageType:['Attached'],beds:['4 bedrooms']});
  assert.equal(mismatch.active,0);assert.equal(mismatch.sold,0);assert.deepEqual(mismatch.months,[]);
  const priceBands=await filtered({prices:['$400–499k','$500–599k']});
  assert.equal(priceBands.active,1);assert.equal(priceBands.sold,0);
  assert.deepEqual(priceBands.budget,[{label:'$500–599k',count:1}]);
  const soldMonth=await filtered({months:['2020-02']});assert.equal(soldMonth.sold,1);assert.equal(soldMonth.active,0);
  const homeMix=await filtered({beds:['3 bedrooms'],floorArea:['Under 1,500 sq. ft.']});assert.equal(homeMix.sold,2);assert.equal(homeMix.active,0);
  const unknown=await filtered({garageType:["'; DROP TABLE properties; --"]});assert.equal(unknown.sold,0);
  // Relisting must not erase a historical sale; a later resale is another sale.
  await client.query(`INSERT INTO transactions VALUES
   ('h','old','Sold',400000,400000,'2024-06-01',12,'2024-06-01'),
   ('i','old','Sold',400000,420000,'2024-06-01',12,'2024-06-02'),
   ('j','old','Active',600000,null,null,null,'2026-02-01'),
   ('k','new','Sold',500000,500000,'2020-02-10',8,'2020-02-10')`);
  const history=(await client.query(COMMUNITY_MARKET_QUERY,[['Keswick'],'{}'])).rows[0];
  assert.equal(history.active,2);
  assert.deepEqual(history.months,[
   {key:'2020-02',count:2,price:400000,perFoot:275,area:1500,beds:3.5,baths:2.75,days:9,minPrice:300000,maxPrice:500000},
   {key:'2024-06',count:1,price:420000,perFoot:420,area:1000,beds:3,baths:2.5,days:12,minPrice:420000,maxPrice:420000},
  ]);
  const selectedMonths=await filtered({months:['2020-02','2024-06']});assert.equal(selectedMonths.months.length,2);assert.equal(selectedMonths.months.reduce((sum:number,m:any)=>sum+m.count,0),3);
  // Sales with missing prices contribute to volume, but not median prices.
  await client.query(`INSERT INTO transactions VALUES
   ('l','no-date','Sold',null,null,'2020-02-11',null,'2026-03-01')`);
  const missingPrice=(await client.query(COMMUNITY_MARKET_QUERY,[['Keswick'],'{}'])).rows[0];
  assert.equal(missingPrice.months[0].count,3);
  assert.equal(missingPrice.months[0].price,400000);
  const empty=(await client.query(COMMUNITY_MARKET_QUERY,[['Unknown'],'{}'])).rows[0];assert.equal(empty.sold,0);assert.equal(empty.price,null);assert.deepEqual(empty.months,[]);
 }finally{await client.query('ROLLBACK');client.release();await pool.end();}
});
