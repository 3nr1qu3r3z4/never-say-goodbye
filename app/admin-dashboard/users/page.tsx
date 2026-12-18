import type { Metadata } from "next";
import Link from "next/link";
import { getAdminUserDirectory } from "@/lib/admin-users-data";
import UserManagementControls from "./user-management-controls";

export const metadata: Metadata = {
  title: "User Management | Never Say Goodbye",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function AdminUsersPage() {
  const { users, usage, actions } = await getAdminUserDirectory();
  return (
    <main className="min-h-screen bg-[color:var(--nsg-background)] px-5 py-10 text-slate-100 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-7xl">
        <Link href="/admin-dashboard" className="text-sm text-[color:var(--nsg-accent-light)] underline">Founder Dashboard</Link>
        <header className="mt-6">
          <h1 className="font-serif text-4xl text-white">User Management</h1>
          <p className="mt-3 text-slate-400">Search, review, restrict, restore, and grant entitlements.</p>
        </header>
        <UserManagementControls users={users} usage={usage} actions={actions} />
      </div>
    </main>
  );
}
