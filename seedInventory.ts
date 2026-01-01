import { pool } from './backend/db.ts';
import { INVENTORY_DATA } from './constants.ts';
const parseBoolean = (value?: string) => {
  if (!value) return null;
  if (value.toLowerCase() === 'yes') return true;
  if (value.toLowerCase() === 'no') return false;
  return null; // TBD / Front Yard / etc
};
const normalizeStatus = (status: string) => {
  switch (status.toLowerCase()) {
    case 'available':
      return 'Active';
    case 'pending':
      return 'Pending';
    case 'sold':
      return 'Sold';
    default:
      return 'Unlisted';
  }
};

const parsePrice = (price?: string) => {
  if (!price) return null;
  return Number(price.replace(/[^0-9.]/g, ''));
};

export const seedInventory = async () => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    for (const [community, items] of Object.entries(INVENTORY_DATA)) {
      for (const item of items) {

        // 1️⃣ Insert property
        const propertyRes = await client.query(
          `
          INSERT INTO public.properties (
            property_builder,
            community,
            address,
            beds,
            baths,
            size,
            building_type,
            separate_entrance,
            landscaped,
            possession
          )
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
          RETURNING property_id
          `,
          [
            item.builder,
            community,
            item.address,
            item.bed,
            item.bath,
            item.sqft,
            item.type,
            parseBoolean(item.sideEntry),
            parseBoolean(item.landscaped),
            item.possession
          ]
        );

        const propertyId = propertyRes.rows[0].property_id;

        // 2️⃣ Insert transaction (listing)
        await client.query(
          `
          INSERT INTO public.transactions (
            property_id,
            status,
            list_price,
            updated_on
          )
          VALUES ($1,$2,$3,now())
          `,
          [
            propertyId,
                normalizeStatus(item.status),

            parsePrice(item.price)
          ]
        );
      }
    }

    await client.query('COMMIT');
    console.log('✅ Inventory seeded successfully');

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Seeding failed', err);
  } finally {
    client.release();
  }
};
