import type { NextAuthConfig } from 'next-auth';
import { UserRole } from '@/types';

// Edge-compatible auth config (no Node.js crypto dependencies)
// Used by middleware - does not include Credentials provider authorize function
export const authConfig: NextAuthConfig = {
  providers: [], // Providers are added in auth.ts for Node.js runtime
  trustHost: true, // Required for Vercel deployment
  pages: {
    signIn: '/login',
    error: '/login',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as UserRole;
      }
      return session;
    },
    async authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isOnDashboard = nextUrl.pathname.startsWith('/dashboard') ||
        nextUrl.pathname.startsWith('/inventory') ||
        nextUrl.pathname.startsWith('/equipment') ||
        nextUrl.pathname.startsWith('/users') ||
        nextUrl.pathname.startsWith('/categories') ||
        nextUrl.pathname.startsWith('/alerts') ||
        nextUrl.pathname.startsWith('/purchases') ||
        nextUrl.pathname.startsWith('/borrowings') ||
        nextUrl.pathname.startsWith('/reports') ||
        nextUrl.pathname.startsWith('/profile');
      
      const isOnAuth = nextUrl.pathname.startsWith('/login') ||
        nextUrl.pathname.startsWith('/signup') ||
        nextUrl.pathname.startsWith('/forgot-password') ||
        nextUrl.pathname.startsWith('/reset-password');

      if (isOnDashboard) {
        if (isLoggedIn) return true;
        return false; // Redirect to login
      } else if (isOnAuth) {
        if (isLoggedIn) {
          return Response.redirect(new URL('/dashboard', nextUrl));
        }
        return true;
      } else if (nextUrl.pathname === '/') {
        // Redirect root to dashboard or login
        const target = isLoggedIn ? '/dashboard' : '/login';
        return Response.redirect(new URL(target, nextUrl));
      }
      return true;
    },
  },
  session: {
    strategy: 'jwt',
    maxAge: 24 * 60 * 60, // 24 hours
  },
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
};
