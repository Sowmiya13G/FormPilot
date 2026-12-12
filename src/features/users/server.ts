import connectDB from '@/lib/db/mongoose';
import User from '@/models/User';
import { requireAdmin } from '@/lib/auth/permissions';
import { IUser } from '@/types';

export async function loadUsers(): Promise<IUser[]> {
  await requireAdmin();
  await connectDB();

  const rawUsers = await User.find({})
    .select('-__v -passwordHash')
    .sort({ createdAt: -1 })
    .lean();

  return JSON.parse(JSON.stringify(rawUsers)) as IUser[];
}
