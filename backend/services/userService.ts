import { UserRepo } from '../repos/userRepo.js';
import type { DBUser } from '../repos/userRepo.js';

export interface UserDTO {
  id: string;
  email: string;
  name: string;
  phone?: string;
  company?: string;
  profilePhoto?: string;
  companyBanner?: string;
  role: string;
  professionalRole?: string;
  status: string;
  title?: string;
  location?: string;
  licenseNumber: string;
  licenseExpiry?: string;
  notes?: string;
  lastActive?: string;
  isActive?: boolean;
  activeSessionCount?: number;
}

const mapDBUser = (u: DBUser): UserDTO => ({
  id: u.userid,
  email: u.email,
  name: u.full_name,
  phone: u.phone_number,
  company: u.company,
  profilePhoto: u.profile_photo, // ✅ ADD
  companyBanner: u.company_banner,
  role: u.access_role,
  professionalRole: u.professional_role,
  status: u.status,
  title: u.job_title,
  location: u.location,
  licenseNumber: u.license_number,
  licenseExpiry: u.license_expiry,
  notes: u.internal_notes,
  lastActive: u.last_active,
  isActive: u.is_active ?? false,
  activeSessionCount: u.active_session_count ?? 0,
});

export const UserService = {
  async list(): Promise<UserDTO[]> {
    const users = await UserRepo.getAll();
    return users.map(mapDBUser);
  },

  async getById(id: string): Promise<UserDTO | null> {
    const user = await UserRepo.getUserById(id);
    return user ? mapDBUser(user) : null;
  },

async create(payload: any): Promise<UserDTO> {


  const user = await UserRepo.create({
    email: payload.email,
    fullName: payload.fullName,
    phoneNumber: payload.phone ?? null,
    company: payload.company ?? null,
    accessRole: payload.role,
    professionalRole: payload.professionalRole ?? null,
    status: payload.status ?? 'Active',
    jobTitle: payload.title ?? null,
    location: payload.location ?? null,
    licenseNumber: payload.licenseNumber,
    licenseExpiry: payload.licenseExpiry ?? null,
    internalNotes: payload.notes ?? null,
    profilePhoto: payload.profilePhoto ?? null,
    companyBanner: payload.companyBanner ?? null,
  });

  return mapDBUser(user);
},


async update(id: string, payload: any): Promise<UserDTO> {
  const user = await UserRepo.update(id, {
    full_name: payload.name,
    phone_number: payload.phone ?? null,
    company: payload.company ?? null,
    access_role: payload.role,
    professional_role: payload.professionalRole ?? null,
    status: payload.status,
    job_title: payload.title ?? null,
    location: payload.location ?? null,
    license_number: payload.licenseNumber,
    license_expiry: payload.licenseExpiry ?? null,
    internal_notes: payload.notes ?? null,
    profile_photo: payload.profilePhoto ?? null,
    company_banner: payload.companyBanner ?? null,
  });

  return mapDBUser(user);
},

async delete(id: string): Promise<void> {
  await UserRepo.delete(id);
}

};
