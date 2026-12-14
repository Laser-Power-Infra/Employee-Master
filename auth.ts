import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

// Google sign-in only opens accounts an admin already created; it never creates one.
const findByEmail = (email: string) =>
  prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true, username: true, email: true, role: true, active: true },
  });

export const googleEnabled = !!process.env.AUTH_GOOGLE_ID;

export const { auth, handlers, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      credentials: { email: { type: "email" }, password: { type: "password" } },
      async authorize(credentials) {
        const { email, password } = credentials as { email?: string; password?: string };
        if (!email || !password) return null;
        const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
        if (!user?.passwordHash || !user.active) return null;
        if (!(await bcrypt.compare(password, user.passwordHash))) return null;
        // The session's name is the username: it is what the header shows.
        return { id: user.id, name: user.username, email: user.email, role: user.role };
      },
    }),
    // Needs AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET; without them the login page hides the button.
    ...(googleEnabled ? [Google] : []),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      if (!profile?.email_verified || !profile.email) return false;
      return !!(await findByEmail(profile.email))?.active;
    },
    async jwt({ token, user, account }) {
      if (user && account?.provider === "google") {
        // Google hands over its own user id; the session must carry ours.
        const dbUser = await findByEmail(user.email!);
        if (!dbUser) return null;
        token.id = dbUser.id;
        token.role = dbUser.role;
        token.name = dbUser.username;
        return token;
      }
      if (user) {
        token.id = user.id;
        token.role = user.role;
        return token;
      }
      // Re-read on every check so a role change or deactivation applies at once.
      const current = await prisma.user.findUnique({
        where: { id: token.id as string },
        select: { role: true, active: true },
      });
      if (!current?.active) return null;
      token.role = current.role;
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id as string;
      session.user.role = token.role as string;
      return session;
    },
  },
  session: { strategy: "jwt" },
  // AUTH_URL is https (Google needs the domain), but office users sign in on plain http://<LAN IP>:
  // Secure cookies would be dropped there and the login would silently fail.
  useSecureCookies: false,
  // Cookies ignore ports, so the default name collides with other Auth.js apps on this host.
  cookies: { sessionToken: { name: "employee-master.session-token" } },
  pages: { signIn: "/login", error: "/login" },
  trustHost: true,
});
