import { TransactionRepo } from '../repos/transactionRepo.js';
import { PropertyRepo } from '../repos/propertyRepo.js';

const buildTransactionId = () =>
  `T${Math.floor(1000000 + Math.random() * 9000000)}`;

const normalizeTimestamp = (value: any): string | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  return value;
};



const mapPayload = (payload: any) => ({
  property_id: payload.propertyId,
  status: payload.status ?? 'Active',
  dom: payload.dom ?? null,
  mls_number: payload.mlsNumber ?? null,
  mls_source: payload.mlsSource ?? null,
  list_price: payload.listPrice ?? null,
  sold_price: payload.soldPrice ?? null,
sold_date:
  payload.status?.toLowerCase() === 'sold'
    ? normalizeTimestamp(payload.soldDate)
    : null
});

export const TransactionService = {
  async list() {
    return TransactionRepo.getAll();
  },

  async create(payload: any) {
    if (!payload.propertyId) {
      throw new Error('Property ID is required');
    }
    const propertyExists = await PropertyRepo.exists(payload.propertyId);
    if (!propertyExists) {
      throw new Error('Property not found');
    }
    let transactionId = payload.transactionId
      ? String(payload.transactionId).trim()
      : null;
    if (transactionId) {
      const exists = await TransactionRepo.exists(transactionId);
      if (exists) {
        throw new Error('Transaction ID already exists');
      }
    } else {
      transactionId = buildTransactionId();
    }
    return TransactionRepo.create({
      transaction_id: transactionId,
      ...mapPayload(payload)
    });
  },

async createFromExisting(id: string, payload: any) {
  const existing = await TransactionRepo.getById(id);
  if (!existing) {
    throw new Error('Transaction not found');
  }

  const propertyId = payload.propertyId ?? existing.property_id;
  const propertyExists = await PropertyRepo.exists(propertyId);
  if (!propertyExists) {
    throw new Error('Property not found');
  }

  const transactionId = buildTransactionId();

  return TransactionRepo.create({
    transaction_id: transactionId,
    ...mapPayload({
      propertyId,
      status: payload.status ?? existing.status,
      dom: payload.dom ?? existing.dom,
      mlsNumber: payload.mlsNumber ?? existing.mls_number,
      mlsSource: payload.mlsSource ?? existing.mls_source,
      listPrice: payload.listPrice ?? existing.list_price,
      soldPrice: payload.soldPrice ?? existing.sold_price,
      soldDate: normalizeTimestamp(
        payload.soldDate !== undefined
          ? payload.soldDate
          : existing.sold_date
      )
    })
  });
},

  async delete(id: string) {
    await TransactionRepo.delete(id);
  }
};
