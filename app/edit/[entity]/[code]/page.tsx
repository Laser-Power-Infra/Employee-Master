import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// Every single-value text column an admin can change. Company and code are the row's key, so they stay fixed.
const TEXT_FIELDS = [
  ["emp_name", "Name"],
  ["mobile", "Mobile"],
  ["dept_name", "Department"],
  ["desig_name", "Post"],
  ["category", "Category"],
  ["grade_code", "Grade"],
  ["emp_catg", "Emp. category"],
  ["cost_name", "Cost centre"],
  ["cost_code", "Cost code"],
  ["dept_code", "Dept code"],
  ["desig_code", "Post code"],
  ["cardno", "Card no."],
  ["default_shift_code", "Shift"],
  ["off_day", "Off day"],
] as const;

// One value per line; blank lines and duplicates dropped.
const lines = (v: FormDataEntryValue | null) => [...new Set(String(v ?? "").split("\n").map(s => s.trim()).filter(Boolean))];

const isAdmin = async () => (await auth())?.user?.role === "admin";

export default async function EditEmployee({ params, searchParams }: PageProps<"/edit/[entity]/[code]">) {
  if (!(await isAdmin())) redirect("/");
  const { entity, code } = await params;
  const { error } = await searchParams;
  const key = { entity_code_emp_code: { entity_code: entity, emp_code: code } };
  const emp = await prisma.emp_master.findUnique({ where: key });
  if (!emp) notFound();

  async function save(formData: FormData) {
    "use server";
    // Server actions are reachable by direct POST, so the role is checked again here.
    if (!(await isAdmin())) redirect("/");
    const fail = (msg: string) => redirect(`/edit/${entity}/${code}?error=${encodeURIComponent(msg)}`);

    const text = Object.fromEntries(
      TEXT_FIELDS.map(([f]) => [f, String(formData.get(f) ?? "").trim() || null]),
    ) as Record<(typeof TEXT_FIELDS)[number][0], string | null>;
    if (!text.emp_name) fail("Name cannot be empty.");

    const joined = String(formData.get("join_date") ?? "");
    const join_date = joined ? new Date(joined) : null;
    if (join_date && isNaN(+join_date)) fail("Joining date is not a valid date.");

    const emails = lines(formData.get("emails"));
    const contacts = lines(formData.get("contacts"));
    const bad = emails.find(e => !e.includes("@"));
    if (bad) fail(`"${bad}" is not an email: it has no @.`);

    await prisma.emp_master.update({
      where: key,
      data: { ...text, emp_name: text.emp_name!, join_date, emails, contacts, edited_at: new Date() },
    });
    redirect(`/?q=${code}`);
  }

  const field = "mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900";
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 p-4 sm:p-6">
      <h1 className="text-xl font-semibold">{emp.emp_name}</h1>
      <p className="mb-5 text-sm text-zinc-500">
        Code {emp.emp_code} · Company {emp.entity_code}
      </p>
      {typeof error === "string" && (
        <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <form action={save} className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {TEXT_FIELDS.map(([f, label]) => (
            <label key={f} className="block text-sm font-medium">
              {label}
              <input name={f} defaultValue={emp[f] ?? ""} required={f === "emp_name"} className={field} />
            </label>
          ))}
          <label className="block text-sm font-medium">
            Joined
            <input
              name="join_date"
              type="date"
              defaultValue={emp.join_date?.toISOString().slice(0, 10) ?? ""}
              className={field}
            />
          </label>
        </div>
        <label className="block text-sm font-medium">
          Emails (one per line)
          <textarea name="emails" rows={3} defaultValue={emp.emails.join("\n")} className={field} />
        </label>
        <label className="block text-sm font-medium">
          Additional contacts (one per line)
          <textarea name="contacts" rows={3} defaultValue={emp.contacts.join("\n")} className={field} />
        </label>
        <p className="text-xs text-zinc-500">
          {emp.edited_at
            ? `Edited here on ${emp.edited_at.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}; the Oracle sync no longer updates this employee.`
            : "Once saved, this employee keeps the values entered here and the Oracle sync stops updating them."}
        </p>
        <div className="flex items-center gap-3">
          <button className="rounded-md bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-zinc-700">
            Save
          </button>
          <Link href="/" className="text-sm text-zinc-600 underline">
            Cancel
          </Link>
        </div>
      </form>
    </main>
  );
}
