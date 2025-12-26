import http from 'node:http';
import { URL } from 'node:url';
import { initDb, pool } from './db.js';

const PORT = Number.parseInt(process.env.PORT || '4000', 10);

const jsonResponse = (res, status, body) => {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(payload);
};

const readBody = async (req) => new Promise((resolve, reject) => {
  let data = '';
  req.on('data', (chunk) => {
    data += chunk;
  });
  req.on('end', () => {
    if (!data) return resolve(null);
    try {
      resolve(JSON.parse(data));
    } catch (error) {
      reject(error);
    }
  });
  req.on('error', reject);
});

const slugify = (value) => value
  ? value
      .toString()
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
  : 'unknown';

const formatCurrency = (value) => (value === null || value === undefined)
  ? ''
  : `$${Number(value).toLocaleString()}`;

const formatShortCurrency = (value) => {
  if (value === null || value === undefined) return 'N/A';
  const num = Number(value);
  if (!Number.isFinite(num) || num === 0) return 'N/A';
  return `$${Math.round(num / 1000)}k`;
};

const mapRole = (role) => role || 'Agent';
const normalizeCommunityType = (value) => {
  const lowered = value ? value.toLowerCase() : '';
  if (lowered.includes('town')) return 'Townhouse';
  if (lowered.includes('duplex') || lowered.includes('semi')) return 'Duplex';
  if (lowered.includes('estate')) return 'Estate';
  return 'Single Family';
};

const mapUserRow = (row) => ({
  id: row.id,
  username: row.email,
  password: row.password_hash,
  name: row.full_name,
  email: row.email,
  role: mapRole(row.access_role),
  status: row.status === 'Inactive' ? 'Inactive' : 'Active',
  lastActive: row.last_active ? new Date(row.last_active).toLocaleString() : 'Never',
  phone: row.phone_number || '',
  company: row.company || '',
  professionalRole: row.professional_role || undefined,
  title: row.job_title || '',
  location: row.location || '',
  brokerageName: row.brokerage_name || '',
  licenseNumber: row.license_number || '',
  licenseExpiry: row.license_expiry ? new Date(row.license_expiry).toISOString().slice(0, 10) : '',
  notes: row.internal_notes || '',
});

const parseTerms = (value) => {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
};

const getDashboardData = async () => {
  const [propertiesRes, listingsRes, salesRes, usersRes] = await Promise.all([
    pool.query('SELECT * FROM public.properties'),
    pool.query('SELECT * FROM public.listings'),
    pool.query('SELECT * FROM public.sales'),
    pool.query('SELECT * FROM public.users'),
  ]);

  const listingsByProperty = new Map();
  listingsRes.rows.forEach((listing) => {
    const key = listing.property_id;
    const existing = listingsByProperty.get(key) || [];
    existing.push(listing);
    listingsByProperty.set(key, existing);
  });

  const salesByListing = new Map();
  salesRes.rows.forEach((sale) => {
    salesByListing.set(sale.listing_id, sale);
  });

  const inventory = {};
  const sales = {};
  const communityStats = new Map();

  propertiesRes.rows.forEach((property) => {
    const communityName = property.community || 'Unassigned';
    const communityId = slugify(communityName);
    const listings = listingsByProperty.get(property.property_id) || [];

    listings.forEach((listing) => {
      const listingId = listing.listing_id || property.property_id;
      const inventoryItem = {
        id: listingId,
        status: listing.status || 'Available',
        blockLot: property.property_id,
        address: property.address,
        model: property.style || '',
        builder: '',
        interior: '',
        type: property.building_type || '',
        sqft: Number(property.size_sqft || 0),
        bed: Number(property.beds || 0),
        bath: Number(property.baths || 0),
        sideEntry: property.side_entry ? 'Yes' : 'No',
        landscaped: '',
        garageType: property.garage_type || '',
        price: formatCurrency(listing.list_price || listing.reg_price),
        possession: listing.approx_possession || '',
      };

      if (!inventory[communityId]) inventory[communityId] = [];
      inventory[communityId].push(inventoryItem);
    });

    const communityStat = communityStats.get(communityId) || {
      id: communityId,
      name: communityName,
      inventoryCount: 0,
      soldCount: 0,
      lat: null,
      lng: null,
      minPrice: null,
      avgSoldPrice: null,
      type: normalizeCommunityType(property.building_type),
    };

    if (!communityStats.has(communityId)) communityStats.set(communityId, communityStat);
  });

  listingsRes.rows.forEach((listing) => {
    const property = propertiesRes.rows.find((row) => row.property_id === listing.property_id);
    if (!property) return;
    const communityName = property.community || 'Unassigned';
    const communityId = slugify(communityName);
    const sale = salesByListing.get(listing.listing_id);
    if (!sale) return;

    const salesItem = {
      id: sale.sale_id,
      community: communityName,
      address: property.address,
      listPrice: formatCurrency(listing.list_price || listing.reg_price),
      soldPrice: formatCurrency(sale.sold_price),
      dom: sale.days_on_market || 0,
      beds: Number(property.beds || 0),
      baths: property.baths ? property.baths.toString() : '0',
      sqft: Number(property.size_sqft || 0),
      buildingType: property.building_type || '',
      style: property.style || '',
      basement: property.basement || '',
      separateEntrance: property.separate_entrance ? 'Yes' : 'No',
      denLevel: '',
    };

    if (!sales[communityId]) sales[communityId] = [];
    sales[communityId].push(salesItem);
  });

  communityStats.forEach((stat, communityId) => {
    const communityListings = listingsRes.rows.filter((listing) => {
      const property = propertiesRes.rows.find((row) => row.property_id === listing.property_id);
      if (!property) return false;
      return slugify(property.community || 'Unassigned') === communityId;
    });

    const listingPrices = communityListings
      .map((listing) => Number(listing.list_price || listing.reg_price || 0))
      .filter((price) => Number.isFinite(price) && price > 0);

    const soldPrices = sales[communityId]
      ? sales[communityId]
          .map((item) => Number(item.soldPrice.replace(/[^0-9]/g, '')))
          .filter((price) => Number.isFinite(price) && price > 0)
      : [];

    stat.inventoryCount = inventory[communityId]?.length || 0;
    stat.soldCount = sales[communityId]?.length || 0;
    stat.minPrice = listingPrices.length ? formatCurrency(Math.min(...listingPrices)) : 'N/A';
    stat.avgSoldPrice = soldPrices.length
      ? formatShortCurrency(soldPrices.reduce((sum, val) => sum + val, 0) / soldPrices.length)
      : 'N/A';
  });

  const communities = Array.from(communityStats.values());
  const users = usersRes.rows.map(mapUserRow);

  const configUser = usersRes.rows.find((row) => row.access_role === 'SuperAdmin') || usersRes.rows[0];
  const terms = configUser ? parseTerms(configUser.internal_notes) : [];

  return {
    communities,
    inventory,
    sales,
    users,
    config: {
      terms,
    },
  };
};

const updateUser = async (id, payload) => {
  const values = [
    payload.email,
    payload.password || payload.password_hash || '',
    payload.name,
    payload.phone || null,
    payload.company || null,
    payload.brokerageName || null,
    payload.role || 'Agent',
    payload.professionalRole || null,
    payload.status || 'Active',
    payload.title || null,
    payload.location || null,
    payload.licenseNumber || '',
    payload.licenseExpiry || null,
    payload.notes || null,
    id,
  ];

  const query = `
    UPDATE public.users
    SET email = $1,
        password_hash = $2,
        full_name = $3,
        phone_number = $4,
        company = $5,
        brokerage_name = $6,
        access_role = $7,
        professional_role = $8,
        status = $9,
        job_title = $10,
        location = $11,
        license_number = $12,
        license_expiry = $13,
        internal_notes = $14,
        updated_at = now()
    WHERE id = $15
    RETURNING *;
  `;

  const result = await pool.query(query, values);
  return result.rows[0];
};

const createUser = async (payload) => {
  const values = [
    payload.email,
    payload.password || payload.password_hash || '',
    payload.name,
    payload.phone || null,
    payload.company || null,
    payload.brokerageName || null,
    payload.role || 'Agent',
    payload.professionalRole || null,
    payload.status || 'Active',
    payload.title || null,
    payload.location || null,
    payload.licenseNumber || '',
    payload.licenseExpiry || null,
    payload.notes || null,
  ];

  const query = `
    INSERT INTO public.users (
      email,
      password_hash,
      full_name,
      phone_number,
      company,
      brokerage_name,
      access_role,
      professional_role,
      status,
      job_title,
      location,
      license_number,
      license_expiry,
      internal_notes,
      created_at,
      updated_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14, now(), now())
    RETURNING *;
  `;

  const result = await pool.query(query, values);
  return result.rows[0];
};

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);

  try {
    if (req.method === 'GET' && url.pathname === '/api/health') {
      jsonResponse(res, 200, { status: 'ok' });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/dashboard') {
      const data = await getDashboardData();
      jsonResponse(res, 200, data);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/users') {
      const payload = await readBody(req);
      const newUser = await createUser(payload || {});
      jsonResponse(res, 201, mapUserRow(newUser));
      return;
    }

    if (req.method === 'PUT' && url.pathname.startsWith('/api/users/')) {
      const id = url.pathname.split('/').pop();
      const payload = await readBody(req);
      const updated = await updateUser(id, payload || {});
      jsonResponse(res, 200, mapUserRow(updated));
      return;
    }

    jsonResponse(res, 404, { error: 'Not found' });
  } catch (error) {
    console.error(error);
    jsonResponse(res, 500, { error: 'Server error' });
  }
});

await initDb();

server.listen(PORT, () => {
  console.log(`Mozaic API server listening on ${PORT}`);
});
