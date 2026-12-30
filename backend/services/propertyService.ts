import { randomUUID } from 'crypto';
import { PropertyRepo } from '../repos/propertyRepo.js';

const mapPropertyPayload = (payload: any) => ({
  community: payload.community,
  address: payload.address,
  property_builder: payload.propertyBuilder ?? null,
  year_built: payload.yearBuilt ?? null,
  property_class: payload.propertyClass ?? null,
  building_type: payload.buildingType ?? null,
  property_style: payload.propertyStyle ?? null,
  model: payload.model ?? null,
  block_lot: payload.blockLot ?? null,
  legal_plan: payload.legalPlan ?? '',
  occupancy: payload.occupancy ?? null,
  condo_fees: payload.condoFees ?? null,
  c_dom: payload.cDom ?? null,
  dom: payload.dom ?? null,
  flooring: payload.flooring ?? null,
  interiors: payload.interiors ?? null,
  appliances_included: payload.appliancesIncluded ?? null,
  jr_high_school: payload.jrHighSchool ?? null,
  sr_high_school: payload.srHighSchool ?? null,
  garage_type: payload.garageType ?? null,
  beds: payload.beds ?? null,
  baths: payload.baths ?? null,
  size: payload.size ?? null,
  floors: payload.floors ?? null,
  basement: payload.basement ?? null,
  basement_dev: payload.basementDevelopment ?? null,
  separate_entrance: payload.separateEntrance ?? null,
  possession: payload.possession ?? null,
  possession_buildbase: payload.possessionBuildbase ?? null,
  listing_notes: payload.listingNotes ?? null,
  landscaped: payload.landscaped ?? null,
  den_level: payload.denLevel ?? null,
  zero_lot_line: payload.zeroLotLine ?? null,
  floor_plan_url: payload.floorPlanUrl ?? null,
  added_date: payload.addedDate ?? null,
  is_our_inventory: payload.isOurInventory ?? null
});

export const PropertyService = {
  async list() {
    return PropertyRepo.getAllWithLastTransaction();
  },

  async create(payload: any) {
    if (!String(payload.community ?? '').trim() || !String(payload.blockLot ?? '').trim()) {
      throw new Error('Community and Block/Lot are required');
    }
    if (!payload.address) {
      throw new Error('Address is required');
    }
    const duplicate = await PropertyRepo.getByIdentity(
      payload.community,
      payload.blockLot,
      payload.legalPlan,
      payload.isOurInventory === true,
      payload.address
    );
    if (duplicate) {
      throw new Error(
        payload.isOurInventory === true
          ? 'An inventory property with this Community, Block/Lot and Address already exists'
          : 'An analytics property with this Community, Block/Lot, and Legal Plan already exists'
      );
    }
    let propertyId = payload.propertyId ? String(payload.propertyId).trim() : null;
    if (propertyId) {
      const exists = await PropertyRepo.exists(propertyId);
      if (exists) {
        throw new Error('Property ID already exists');
      }
    } else {
      propertyId = randomUUID();
    }
    const mappedPayload = mapPropertyPayload(payload);
    if (!mappedPayload.added_date) {
      mappedPayload.added_date = new Date().toISOString();
    }
    await PropertyRepo.create({
      property_id: propertyId,
      ...mappedPayload
    });
    return PropertyRepo.getWithLastTransaction(propertyId);
  },

  async update(id: string, payload: any) {
    const existing = await PropertyRepo.getById(id);
    if (!existing) {
      throw new Error('Property not found');
    }
    const community = payload.community ?? existing.community;
    const blockLot = payload.blockLot ?? existing.block_lot;
    if (!String(community ?? '').trim() || !String(blockLot ?? '').trim()) {
      throw new Error('Community and Block/Lot are required');
    }
    const legalPlan = payload.legalPlan ?? existing.legal_plan;
    const isOurInventory = payload.isOurInventory ?? existing.is_our_inventory ?? false;
    const duplicate = await PropertyRepo.getByIdentity(
      community,
      blockLot,
      legalPlan,
      isOurInventory === true,
      payload.address ?? existing.address,
      id
    );
    if (duplicate) {
      throw new Error(
        isOurInventory === true
          ? 'An inventory property with this Community, Block/Lot and Address already exists'
          : 'An analytics property with this Community, Block/Lot, and Legal Plan already exists'
      );
    }
    await PropertyRepo.update({
      property_id: id,
      community,
      address: payload.address ?? existing.address,
      property_builder: payload.propertyBuilder ?? existing.property_builder,
      year_built: payload.yearBuilt ?? existing.year_built,
      property_class: payload.propertyClass ?? existing.property_class,
      building_type: payload.buildingType ?? existing.building_type,
      property_style: payload.propertyStyle ?? existing.property_style,
      model: payload.model ?? existing.model,
      block_lot: blockLot,
      legal_plan: legalPlan,
      occupancy: payload.occupancy ?? existing.occupancy,
      condo_fees: payload.condoFees ?? existing.condo_fees,
      c_dom: payload.cDom ?? existing.c_dom,
      dom: payload.dom ?? existing.dom,
      flooring: payload.flooring ?? existing.flooring,
      interiors: payload.interiors ?? existing.interiors,
      appliances_included:
        payload.appliancesIncluded ?? existing.appliances_included,
      jr_high_school: payload.jrHighSchool ?? existing.jr_high_school,
      sr_high_school: payload.srHighSchool ?? existing.sr_high_school,
      garage_type: payload.garageType ?? existing.garage_type,
      beds: payload.beds ?? existing.beds,
      baths: payload.baths ?? existing.baths,
      size: payload.size ?? existing.size,
      floors: payload.floors ?? existing.floors,
      basement: payload.basement ?? existing.basement,
      basement_dev: payload.basementDevelopment ?? existing.basement_dev,
      separate_entrance:
        payload.separateEntrance ?? existing.separate_entrance,
      possession: Object.prototype.hasOwnProperty.call(payload, 'possession') ? payload.possession : existing.possession,
      possession_buildbase: Object.prototype.hasOwnProperty.call(payload, 'possessionBuildbase') ? payload.possessionBuildbase : existing.possession_buildbase,
      listing_notes: Object.prototype.hasOwnProperty.call(payload, 'listingNotes') ? payload.listingNotes?.trim() || null : existing.listing_notes,
      landscaped: payload.landscaped ?? existing.landscaped,
      den_level: payload.denLevel ?? existing.den_level,
      zero_lot_line: payload.zeroLotLine ?? existing.zero_lot_line,
      floor_plan_url: payload.floorPlanUrl ?? existing.floor_plan_url,
      added_date: payload.addedDate ?? existing.added_date,
      is_our_inventory: isOurInventory
    });
    return PropertyRepo.getWithLastTransaction(id);
  },

  async delete(id: string) {
    await PropertyRepo.delete(id);
  }
};
