import { parseConstructionStage } from './constructionStageService.js';
import { randomUUID } from 'crypto';
import { TransactionRepo } from '../repos/transactionRepo.js';
import { PropertyRepo } from '../repos/propertyRepo.js';

const mapPayload = (payload: any) => ({
  property_id: payload.propertyId,
  status: payload.status ?? 'Active',
  dom: payload.dom ?? null,
  mls_number: payload.mlsNumber ?? null,
  mls_source: payload.mlsSource ?? null,
  list_price: payload.listPrice ?? null,
  sold_price: payload.soldPrice ?? null,
  sold_date: payload.soldDate ?? null,
  construction_stage: parseConstructionStage(payload.constructionStage)
});

const hasOwn = (payload: any, key: string) => Object.prototype.hasOwnProperty.call(payload, key);
const payloadValue = (payload: any, key: string, fallback: any) =>
  hasOwn(payload, key) ? payload[key] : fallback;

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
      ? String(payload.transactionId).trim().toUpperCase()
      : null;
    if (transactionId) {
      const exists = await TransactionRepo.exists(transactionId);
      if (exists) {
        throw new Error('Transaction ID already exists');
      }
    } else {
      transactionId = randomUUID();
    }
    return TransactionRepo.create({
      transaction_id: transactionId,
      ...mapPayload(payload)
    });
  },

  async update(id: string, payload: any) {
    const existing = await TransactionRepo.getById(id);
    if (!existing) {
      throw new Error('Transaction not found');
    }
    const propertyId = payloadValue(payload, 'propertyId', existing.property_id);
    const propertyExists = await PropertyRepo.exists(propertyId);
    if (!propertyExists) {
      throw new Error('Property not found');
    }

    const updated = await TransactionRepo.update(id, {
      ...mapPayload({
        propertyId,
        status: payloadValue(payload, 'status', existing.status),
        dom: payloadValue(payload, 'dom', existing.dom),
        mlsNumber: payloadValue(payload, 'mlsNumber', existing.mls_number),
        mlsSource: payloadValue(payload, 'mlsSource', existing.mls_source),
        listPrice: payloadValue(payload, 'listPrice', existing.list_price),
        soldPrice: payloadValue(payload, 'soldPrice', existing.sold_price),
        soldDate: payloadValue(payload, 'soldDate', existing.sold_date),
        constructionStage: payloadValue(payload, 'constructionStage', existing.construction_stage)
      })
    });

    if (!updated) {
      throw new Error('Transaction not found');
    }

    return updated;
  },

  async delete(id: string) {
    await TransactionRepo.delete(id);
  }
};
