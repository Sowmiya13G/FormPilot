import NextAuth, { type DefaultSession } from 'next-auth';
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

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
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
      } else if (token.email && !token.role) {
        try {
          await connectToDatabase();
          const dbUser = await User.findOne({ email: token.email.toLowerCase().trim() });
          if (dbUser) {
            token.id = dbUser._id.toString();
            token.role = dbUser.role;
          }
        } catch (e) {
          console.error('Error fetching user role in jwt callback:', e);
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
});
