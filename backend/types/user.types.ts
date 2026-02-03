// backend/types/user.types.ts

export interface CreateUserInput {
  email: string;
  fullName: string;
  phoneNumber?: string | null;
  company?: string | null;
  accessRole: string;
  professionalRole?: string | null;
  status: string;
  jobTitle?: string | null;
  location?: string | null;
  licenseNumber: string;
  licenseExpiry?: string | null;
  internalNotes?: string | null;
  profilePhoto?: string | null;
  companyBanner?: string | null;
}
