import bcrypt from 'bcrypt';
import { UserRepo, DBUser } from '../repos/userRepo.js';

export interface UserDTO {
  id: string;
  email: string;
  name: string;
  phone?: string;
  company?: string;
  profilePhoto?: string; // ✅ ADD

  brokerageName?: string;
  role: string;
  professionalRole?: string;
  status: string;
  title?: string;
  location?: string;
  licenseNumber: string;
  licenseExpiry?: string;
  notes?: string;
  lastActive?: string;
}

const mapDBUser = (u: DBUser): UserDTO => ({
  id: u.userid,
  email: u.email,
  name: u.full_name,
  phone: u.phone_number,
  company: u.company,
  brokerageName: u.brokerage_name,
  role: u.access_role,
  professionalRole: u.professional_role,
  status: u.status,
  title: u.job_title,
  location: u.location,
  licenseNumber: u.license_number,
  licenseExpiry: u.license_expiry,
  notes: u.internal_notes,
  lastActive: u.last_active,
});

export const UserService = {
  async list(): Promise<UserDTO[]> {
    const users = await UserRepo.getAll();
    return users.map(mapDBUser);
  },

  async create(payload: any): Promise<UserDTO> {
  try {
    const passwordHash = await bcrypt.hash(payload.password, 10);

    const user = await UserRepo.create({
      email: payload.email,
      password_hash: passwordHash,
      full_name: payload.name,
      phone_number: payload.phone,
      company: payload.company,
      brokerage_name: payload.brokerageName,
      access_role: payload.role,
      professional_role: payload.professionalRole,
      job_title: payload.title,
      location: payload.location,
      license_number: payload.licenseNumber,
      license_expiry: payload.licenseExpiry || null,
      internal_notes: payload.notes,
      profile_photo: payload.profilePhoto, // ✅ ADD

    });

    return mapDBUser(user);
  } catch (err: any) {
    console.error('CREATE USER ERROR:', err);

    if (err.code === '23505') {
      throw new Error('Email already exists');
    }

    throw err;
  }
},


async update(id: string, payload: any): Promise<UserDTO> {
  const user = await UserRepo.update(id, {
    full_name: payload.name,
    phone_number: payload.phone,
    company: payload.company,
    brokerage_name: payload.brokerageName,
    access_role: payload.role,
    professional_role: payload.professionalRole,
    status: payload.status,
    job_title: payload.title,
    location: payload.location,
    license_number: payload.licenseNumber,
    license_expiry: payload.licenseExpiry || null,
    internal_notes: payload.notes,
    ...(payload.profilePhoto && { profile_photo: payload.profilePhoto }), // ✅ ADD
  });

  return mapDBUser(user);
},

async delete(id: string): Promise<void> {
  await UserRepo.delete(id);
}

};
