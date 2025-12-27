import * as userRepo from '../repos/userRepo';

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

export const createUser = async (data: any) => {
  // 1️⃣ Business validation
  if (!data.email || !data.password_hash) {
    throw { status: 400, message: 'Missing required fields' };
  }

  // 2️⃣ Business defaults
  const payload = {
    ...data,
    access_role: data.access_role ?? 'Agent',
    status: 'Active'
  };

  // 3️⃣ Business decision
  if (payload.access_role === 'Admin' && !data.license_number) {
    throw { status: 400, message: 'Admin must have license number' };
  }

  // 4️⃣ Delegate DB work
  return await userRepo.createUser(payload);
};
