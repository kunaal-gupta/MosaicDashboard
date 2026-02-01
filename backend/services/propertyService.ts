import { PropertyRepo } from '../repos/propertyRepo.js';
import { TransactionRepo } from '../repos/transactionRepo.js';
import { TransactionService } from './transactionService.js';

const buildPropertyId = () =>
  `P${Math.floor(1000000 + Math.random() * 9000000)}`;

const mapPropertyPayload = (payload: any) => ({
  community: payload.community,
  address: payload.address,
  property_builder: payload.propertyBuilder ?? null,
  building_type: payload.buildingType ?? null,
  property_style: payload.propertyStyle ?? null,
  beds: payload.beds ?? null,
  baths: payload.baths ?? null,
  size: payload.size ?? null
});

const transactionFields = [
  'status',
  'dom',
  'mlsNumber',
  'mlsSource',
  'listPrice',
  'soldPrice',
  'soldDate'
];

const hasTransactionPayload = (payload: any) =>
  transactionFields.some(field => payload[field] !== undefined);

const hasTransactionChanges = (payload: any, latest: any) => {
  if (!latest) return true;
  return (
    (payload.status ?? latest.status) !== latest.status ||
    (payload.dom ?? latest.dom) !== latest.dom ||
    (payload.mlsNumber ?? latest.mls_number) !== latest.mls_number ||
    (payload.mlsSource ?? latest.mls_source) !== latest.mls_source ||
    (payload.listPrice ?? latest.list_price) !== latest.list_price ||
    (payload.soldPrice ?? latest.sold_price) !== latest.sold_price ||
    (payload.soldDate ?? latest.sold_date) !== latest.sold_date
  );
};

export const PropertyService = {
  async list() {
    return PropertyRepo.getAllWithLastTransaction();
  },

  async create(payload: any) {
    const propertyId = buildPropertyId();
    await PropertyRepo.create({
      property_id: propertyId,
      ...mapPropertyPayload(payload)
    });

    if (hasTransactionPayload(payload)) {
      await TransactionService.create({
        propertyId,
        status: payload.status,
        dom: payload.dom,
        mlsNumber: payload.mlsNumber,
        mlsSource: payload.mlsSource,
        listPrice: payload.listPrice,
        soldPrice: payload.soldPrice,
        soldDate: payload.soldDate
      });
    }

    return PropertyRepo.getWithLastTransaction(propertyId);
  },

  async update(id: string, payload: any) {
    const existing = await PropertyRepo.getById(id);
    if (!existing) {
      throw new Error('Property not found');
    }
    await PropertyRepo.update({
      property_id: id,
      community: payload.community ?? existing.community,
      address: payload.address ?? existing.address,
      property_builder: payload.propertyBuilder ?? existing.property_builder,
      building_type: payload.buildingType ?? existing.building_type,
      property_style: payload.propertyStyle ?? existing.property_style,
      beds: payload.beds ?? existing.beds,
      baths: payload.baths ?? existing.baths,
      size: payload.size ?? existing.size
    });

    if (hasTransactionPayload(payload)) {
      const latest = await TransactionRepo.getLatestByPropertyId(id);
      if (hasTransactionChanges(payload, latest)) {
        await TransactionService.create({
          propertyId: id,
          status: payload.status ?? latest?.status,
          dom: payload.dom ?? latest?.dom,
          mlsNumber: payload.mlsNumber ?? latest?.mls_number,
          mlsSource: payload.mlsSource ?? latest?.mls_source,
          listPrice: payload.listPrice ?? latest?.list_price,
          soldPrice: payload.soldPrice ?? latest?.sold_price,
          soldDate: payload.soldDate ?? latest?.sold_date
        });
      }
    }

    return PropertyRepo.getWithLastTransaction(id);
  },

  async delete(id: string) {
    await PropertyRepo.delete(id);
  }
};
