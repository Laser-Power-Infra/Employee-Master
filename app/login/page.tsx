import { AuthError } from "next-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { googleEnabled, signIn } from "@/auth";

async function login(formData: FormData) {
  "use server";
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      // Auth.js would redirect to AUTH_URL (the domain), where a session started on the LAN IP does not exist.
      redirect: false,
    });
  } catch (e) {
    if (e instanceof AuthError) redirect("/login?error=CredentialsSignin");
    throw e;
  }
  redirect("/");
}

async function google() {
  "use server";
  // Google only returns to AUTH_URL, and the login cookies belong to the address where it started.
  // So anyone on another address (the LAN IP) is sent to the domain's login page and signs in there.
  const authUrl = process.env.AUTH_URL;
  const host = new URL(`http://${(await headers()).get("host")}`).hostname;
  if (authUrl && host !== "localhost" && host !== new URL(authUrl).hostname) redirect(`${new URL(authUrl).origin}/login`);
  await signIn("google", { redirectTo: "/" });
}

const field = "mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error } = await searchParams;
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold">Employee Master</h1>
        <p className="mb-5 text-sm text-zinc-500">Sign in to continue</p>
        {error && (
          <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error === "AccessDenied"
              ? "This Google account has no access. Ask an admin to add you."
              : "Wrong email or password."}
          </p>
        )}
        <form action={login} className="space-y-3">
          <label className="block text-sm font-medium">
            Email
            <input name="email" type="email" required autoComplete="username" className={field} />
          </label>
          <label className="block text-sm font-medium">
            Password
            <input name="password" type="password" required autoComplete="current-password" className={field} />
          </label>
          <button className="w-full rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-700">
            Sign in
          </button>
        </form>
        {googleEnabled && (
          <form action={google} className="mt-3">
            <button className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50">
              Sign in with Google
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
