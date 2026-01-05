import * as userRepo from '../repos/userRepo.js';
import bcrypt from 'bcrypt';

export const login = async (email: string, password: string) => {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await userRepo.getUserByEmail(normalizedEmail);
  if (!user) {
    throw new Error('Invalid email or password');
  }

  const isValid = await bcrypt.compare(password, user.password_hash);

  if (!isValid) {
    throw new Error('Invalid email or password');
  }

return {
  id: user.userid,
  name: user.full_name,          // 🔑 you need this
  email: user.email,
  role: user.access_role,
  status: user.status,
  location: user.location,
};

};
