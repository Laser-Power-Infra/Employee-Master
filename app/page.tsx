import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import type { emp_masterModel as Emp } from "@/generated/prisma/models";

const PAGE_SIZE = 50;

type Col = { label: string; value: (e: Emp) => string | null };
const CORE: Col[] = [
  { label: "Name", value: e => e.emp_name },
  { label: "Code", value: e => e.emp_code },
  // Emails and extra contacts are entered by admins; mobile comes from the Oracle sync.
  { label: "Email", value: e => e.emails.join(", ") || null },
  { label: "Contact", value: e => [e.mobile, ...e.contacts].filter(Boolean).join(", ") || null },
  { label: "Department", value: e => e.dept_name },
  { label: "Post", value: e => e.desig_name },
  { label: "Company", value: e => e.entity_code },
];
const EXTRA: Col[] = [
  { label: "Category", value: e => e.category },
  { label: "Grade", value: e => e.grade_code },
  { label: "Emp. category", value: e => e.emp_catg },
  { label: "Joined", value: e => e.join_date?.toISOString().slice(0, 10) ?? null },
  { label: "Cost centre", value: e => e.cost_name },
  { label: "Cost code", value: e => e.cost_code },
  { label: "Dept code", value: e => e.dept_code },
  { label: "Post code", value: e => e.desig_code },
  { label: "Card no.", value: e => e.cardno },
  { label: "Shift", value: e => e.default_shift_code },
  { label: "Off day", value: e => e.off_day },
];

const FILTERS = [
  { param: "company", field: "entity_code", label: "Company", all: "All companies" },
  { param: "dept", field: "dept_name", label: "Department", all: "All departments" },
  { param: "post", field: "desig_name", label: "Post", all: "All posts" },
  { param: "category", field: "category", label: "Category", all: "All categories" },
] as const;

async function logout() {
  "use server";
  await signOut({ redirectTo: "/login" });
}

const input = "rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-zinc-900";

export default async function Home({ searchParams }: PageProps<"/">) {
  // proxy.ts already requires a login; checked again here so the data never depends on the matcher alone.
  const user = (await auth())?.user;
  if (!user) redirect("/login");
  const columns = user.role === "admin" ? [...CORE, ...EXTRA] : CORE;
  const isAdmin = user.role === "admin";

  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const q = one("q");
  const page = Math.max(1, Number(one("page")) || 1);
  const where = {
    AND: [
      q
        ? {
            OR: [
              { emp_name: { contains: q, mode: "insensitive" as const } },
              { emp_code: { contains: q } },
              { mobile: { contains: q } },
            ],
          }
        : {},
      ...FILTERS.filter(f => one(f.param)).map(f => ({ [f.field]: one(f.param) })),
    ],
  };

  const [rows, total, synced, ...options] = await Promise.all([
    prisma.emp_master.findMany({
      where,
      orderBy: [{ emp_name: "asc" }, { emp_code: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.emp_master.count({ where }),
    prisma.emp_master.aggregate({ _max: { synced_at: true } }),
    ...FILTERS.map(f =>
      prisma.emp_master.findMany({ distinct: [f.field], select: { [f.field]: true }, orderBy: { [f.field]: "asc" } }),
    ),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (p: number) => {
    const u = new URLSearchParams();
    for (const k of ["q", ...FILTERS.map(f => f.param)]) if (one(k)) u.set(k, one(k));
    u.set("page", String(p));
    return `/?${u}`;
  };
  const filtered = !!q || FILTERS.some(f => one(f.param));

  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Employee Master</h1>
          <p className="text-sm text-zinc-500">
            {total.toLocaleString("en-IN")} employees
            {synced._max.synced_at &&
              ` · synced ${synced._max.synced_at.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}`}
          </p>
        </div>
        <form action={logout} className="flex items-center gap-3 text-sm text-zinc-600">
          <span>
            {user.email} ({user.role})
          </span>
          <button className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 font-medium hover:bg-zinc-50">
            Sign out
          </button>
        </form>
      </header>

      {/* Plain GET form: filters live in the URL, so no client JavaScript is needed. */}
      <form className="flex flex-wrap items-center gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search name, code or mobile"
          aria-label="Search"
          className={`${input} w-full sm:w-72`}
        />
        {FILTERS.map((f, i) => (
          <select key={f.param} name={f.param} defaultValue={one(f.param)} aria-label={f.label} className={input}>
            <option value="">{f.all}</option>
            {(options[i] as Record<string, string | null>[]).map(o => o[f.field]).filter(Boolean).map(v => (
              <option key={v}>{v}</option>
            ))}
          </select>
        ))}
        <button className="rounded-md bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-zinc-700">
          Apply
        </button>
        {filtered && (
          <Link href="/" className="text-sm text-zinc-600 underline">
            Clear
          </Link>
        )}
      </form>

      <div className="overflow-auto rounded-lg border border-zinc-200 bg-white">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="sticky top-0 bg-zinc-100 text-xs uppercase tracking-wide text-zinc-600">
            <tr>
              {columns.map(c => (
                <th key={c.label} className="px-3 py-2 font-medium">
                  {c.label}
                </th>
              ))}
              {isAdmin && <th className="px-3 py-2 font-medium">Edit</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map(e => (
              <tr key={`${e.entity_code}-${e.emp_code}`} className="border-t border-zinc-100 hover:bg-zinc-50">
                {columns.map(c => (
                  <td key={c.label} className="px-3 py-2">
                    {c.value(e) ?? <span className="text-zinc-300">—</span>}
                  </td>
                ))}
                {isAdmin && (
                  <td className="px-3 py-2">
                    <Link href={`/edit/${e.entity_code}/${e.emp_code}`} className="font-medium underline">
                      Edit<span className="sr-only"> {e.emp_name}</span>
                    </Link>
                  </td>
                )}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1}className="px-3 py-10 text-center text-zinc-500">
                  No employees match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <nav className="flex items-center justify-between text-sm text-zinc-600">
        <span>
          Page {Math.min(page, pages)} of {pages}
        </span>
        <span className="flex gap-2">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 hover:bg-zinc-50">
              Previous
            </Link>
          )}
          {page < pages && (
            <Link href={pageHref(page + 1)} className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 hover:bg-zinc-50">
              Next
            </Link>
          )}
        </span>
      </nav>
    </main>
  );
}
