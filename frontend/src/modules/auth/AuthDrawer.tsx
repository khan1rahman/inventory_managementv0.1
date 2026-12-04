"use client";

import React, { useState } from "react";
import { KeyRound, LogIn, LogOut, ShieldCheck, UserCheck } from "lucide-react";
import { GlassDrawer } from "@/components/ui/GlassDrawer";
import { useAuth } from "./auth-context";
import { useToast } from "@/core/state/toast-context";
import { useDrawer } from "@/core/state/drawer-context";

export function AuthDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, isAuthenticated, isAdmin, signIn, signOut } = useAuth();
  const { pushToast } = useToast();
  const { triggerRefresh } = useDrawer();

  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const signedUser = await signIn(username, password);
      setPassword("");
      pushToast("mint", `Signed in as ${signedUser.username}`, `Role: ${signedUser.role}`);
      triggerRefresh();
      onClose();
    } catch (err) {
      pushToast("red", "Login Failed", err instanceof Error ? err.message : "Invalid credentials");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await signOut();
    pushToast("neutral", "Signed out", "Session cleared");
    triggerRefresh();
  }

  return (
    <GlassDrawer
      open={open}
      onClose={onClose}
      title="Master Session & Access"
      subtitle="Authentication"
    >
      {isAuthenticated && user ? (
        <div className="space-y-4">
          <div className="glass-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center text-[#34D399]">
                  {isAdmin ? <ShieldCheck className="w-5 h-5" /> : <UserCheck className="w-5 h-5" />}
                </div>
                <div>
                  <div className="text-sm font-bold text-[#F9FAFB]">{user.username}</div>
                  <div className="text-xs text-[#9CA3AF]">
                    {user.full_name || "No full name"} · Role:{" "}
                    <span className="text-[#34D399] font-semibold uppercase">{user.role}</span>
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#10B981]/15 border border-[#10B981]/35 text-[#34D399]">
                Active
              </span>
            </div>

            <div className="pt-2 border-t border-white/10">
              <p className="text-xs font-semibold text-[#D1D5DB] mb-2">
                Granted Write Permissions ({isAdmin ? "All Actions (Admin)" : user.permissions.length})
              </p>
              {isAdmin ? (
                <p className="text-xs text-[#34D399]">
                  Unrestricted access across all modules, user management, and permissions.
                </p>
              ) : user.permissions.length === 0 ? (
                <p className="text-xs text-[#9CA3AF]">
                  Read-only access across all pages (no write permissions assigned).
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {user.permissions.map((perm) => (
                    <span
                      key={perm}
                      className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-white/5 border border-white/15 text-[#D1D5DB]"
                    >
                      {perm}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="btn-snap w-full py-2.5 px-4 rounded-xl border border-[#FB7185]/45 bg-[#FB7185]/15 text-[#FB7185] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out Current Session
          </button>

          <div className="pt-3 border-t border-white/10">
            <p className="text-xs text-[#9CA3AF] mb-3">Switch Account</p>
            <form onSubmit={handleLogin} className="space-y-3">
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username (e.g. admin)"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#0D1117]/80 text-sm text-[#F9FAFB] outline-none focus:border-[#10B981]"
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#0D1117]/80 text-sm text-[#F9FAFB] outline-none focus:border-[#10B981]"
              />
              <button
                type="submit"
                disabled={submitting}
                className="btn-snap w-full py-2.5 px-4 rounded-xl bg-[#10B981] text-[#0D1117] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <KeyRound className="w-4 h-4" />
                {submitting ? "Switching..." : "Switch User Session"}
              </button>
            </form>
          </div>
        </div>
      ) : (
        <form onSubmit={handleLogin} className="space-y-4">
          <div className="glass-card rounded-2xl p-4 text-[14px] text-[#D1D5DB] space-y-1.5">
            <p className="font-semibold text-[#F9FAFB]">Sign in for write &amp; admin access</p>
            <p className="text-[#9CA3AF]">
              All users can read pages by default. Admin can manage users and grant module permissions.
            </p>
          </div>

          <div>
            <label className="block text-[14px] font-medium text-[#D1D5DB] mb-1.5">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[15px] text-[#F9FAFB] outline-none focus:border-[#10B981]"
            />
          </div>

          <div>
            <label className="block text-[14px] font-medium text-[#D1D5DB] mb-1.5">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#0D1117]/80 text-[15px] text-[#F9FAFB] outline-none focus:border-[#10B981]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-snap w-full py-3 px-4 rounded-xl bg-[#10B981] text-[#0D1117] font-bold text-[15px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <LogIn className="w-4 h-4" />
            {submitting ? "Signing In..." : "Master Sign In"}
          </button>
        </form>
      )}
    </GlassDrawer>
  );
}
