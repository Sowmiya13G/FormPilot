import type { NextAuthConfig } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import connectToDatabase from '@/lib/db/mongoose';
import User from '@/models/User';
import { verifyPassword } from '@/lib/auth/password';
import { credentialsSchema } from '@/lib/validations/auth';
import type { Role } from '@/types';

export const authConfig: NextAuthConfig = {
  providers: [
    Credentials({
      id: 'credentials',
      name: 'Email and Password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;

        try {
          await connectToDatabase();

          const user = await User.findOne({ email }).select('+passwordHash');
          if (!user || !user.active || !user.passwordHash) return null;

          const isValid = await verifyPassword(password, user.passwordHash);
          if (!isValid) return null;

          user.lastLoginAt = new Date();
          await user.save();

          return {
            id: user._id.toString(),
            email: user.email,
            name: user.name,
            image: user.image,
            role: user.role as Role,
          };
        } catch (error) {
          console.error('Error during credentials authorization:', error);
          return null;
        }
      },
    }),
  ],
  pages: {
    signIn: '/login',
    error: '/login',
  },
  session: {
    strategy: 'jwt',
  },
  trustHost: true,
};

export default authConfig;
