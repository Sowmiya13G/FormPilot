import NextAuth, { type DefaultSession } from 'next-auth';
import mongoose from 'mongoose';
import { authConfig } from '@/auth.config';
import connectToDatabase from '@/lib/db/mongoose';
import User from '@/models/User';
import { Role } from '@/types';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      role: Role;
    } & DefaultSession['user'];
  }

  interface User {
    role?: Role;
  }
}

declare module '@auth/core/jwt' {
  interface JWT {
    id?: string;
    role?: Role;
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth(() => ({
  ...authConfig,
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  trustHost: true,
  callbacks: {
    async signIn({ user }) {
      if (!user.email) return false;
      const normalizedEmail = user.email.toLowerCase().trim();

      try {
        await connectToDatabase();

        const dbUser = await User.findOne({ email: normalizedEmail });

        // Authorization for credentials happens in the provider's `authorize`
        // callback. This guard keeps sessions tied to an active DB record.
        if (!dbUser || !dbUser.active) {
          return false;
        }

        user.id = dbUser._id.toString();
        user.role = dbUser.role;

        if (user.image === undefined && dbUser.image) {
          user.image = dbUser.image;
        }

        return true;
      } catch (error) {
        console.error('Error during signIn callback:', error);
        return false;
      }
    },

    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        return token;
      }

      if (token.id || token.email) {
        try {
          await connectToDatabase();
          const dbUser =
            token.id && mongoose.Types.ObjectId.isValid(token.id)
              ? await User.findById(token.id).select('role active').lean()
              : token.email
                ? await User.findOne({ email: token.email.toLowerCase().trim() })
                    .select('role active')
                    .lean()
                : null;

          if (!dbUser || !dbUser.active) {
            return null;
          }

          token.id = dbUser._id.toString();
          token.role = dbUser.role;
        } catch (e) {
          console.error('Error validating user in jwt callback:', e);
        }
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        if (token.id) session.user.id = token.id as string;
        if (token.role) session.user.role = token.role as Role;
      }
      return session;
    },
  },
}));
