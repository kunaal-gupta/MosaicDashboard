import * as userRepo from '../repos/userRepo.js';
import bcrypt from 'bcrypt';

/**
 * Get all users
 */
export const getUsers = async () => {
  return await userRepo.getAllUsers();
};

/**
 * Delete user by ID
 */
export const deleteUser = async (userId: string) => {
  if (!userId) {
    throw { status: 400, message: 'User ID is required' };
  }

  const deleted = await userRepo.deleteUserById(userId);

  if (!deleted) {
    throw { status: 404, message: 'User not found' };
  }

  return { success: true };
};

/**
 * Create user
 */
export const createUser = async (data: any) => {
  // 1️⃣ Required field validation
  if (!data.email || !data.password) {
    throw { status: 400, message: 'Email and password are required' };
  }

  if (!data.license_number) {
    throw { status: 400, message: 'License number is required' };
  }

  // 2️⃣ Business defaults
  const access_role = data.access_role ?? 'Agent';
  const status = 'Active';

  // 3️⃣ Business rules
  if (access_role === 'Admin' && !data.license_number) {
    throw { status: 400, message: 'Admin must have license number' };
  }

  // 4️⃣ Hash password
  const password_hash = await bcrypt.hash(data.password, 12);

  // 5️⃣ Persist
  return await userRepo.createUser({
    ...data,
    access_role,
    status,
    password_hash
  });
};
