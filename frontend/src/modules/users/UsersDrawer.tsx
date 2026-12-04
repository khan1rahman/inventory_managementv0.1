"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, Lock, Shield, Trash2, UserCog, UserPlus } from "lucide-react";
import { GlassDrawer } from "@/components/ui/GlassDrawer";
import { GlassModal } from "@/components/ui/GlassModal";
import { useAuth } from "@/modules/auth/auth-context";
import { useDrawer } from "@/core/state/drawer-context";
import { useToast } from "@/core/state/toast-context";
import * as usersApi from "./api";
import type { PermissionCatalogItem, UserOut, UserRole } from "./types";

function PermissionsChecklist({
  catalog,
  selected,
  onChange,
  disabled,
}: {
  catalog: PermissionCatalogItem[];
  selected: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const grouped = useMemo(() => {
    const map = new Map<string, PermissionCatalogItem[]>();
    for (const item of catalog) {
      const list = map.get(item.module) || [];
      list.push(item);
      map.set(item.module, list);
    }
    return Array.from(map.entries());
  }, [catalog]);

  function toggle(key: string) {
    if (disabled) return;
    if (selected.includes(key)) {
      onChange(selected.filter((p) => p !== key));
    } else {
      onChange([...selected, key]);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(["stock:out"])}
          className="px-2.5 py-1 rounded-lg text-[11px] border border-white/15 bg-white/5 text-[#D1D5DB] hover:border-[#10B981]/50 cursor-pointer disabled:opacity-40"
        >
          Preset: Issue Material Only
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(["products:create", "products:update", "bom:create", "stock:out"])}
          className="px-2.5 py-1 rounded-lg text-[11px] border border-white/15 bg-white/5 text-[#D1D5DB] hover:border-[#10B981]/50 cursor-pointer disabled:opacity-40"
        >
          Preset: Products + BOM + Issue
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(catalog.map((c) => c.key))}
          className="px-2.5 py-1 rounded-lg text-[11px] border border-white/15 bg-white/5 text-[#34D399] hover:border-[#10B981]/50 cursor-pointer disabled:opacity-40"
        >
          Select All
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange([])}
          className="px-2.5 py-1 rounded-lg text-[11px] border border-white/15 bg-white/5 text-[#9CA3AF] hover:border-white/30 cursor-pointer disabled:opacity-40"
        >
          Read-Only (Clear)
        </button>
      </div>

      <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
        {grouped.map(([moduleName, items]) => (
          <div key={moduleName} className="rounded-xl border border-white/10 bg-[#0D1117]/60 p-3 space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#34D399]">
              {moduleName}
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {items.map((perm) => {
                const checked = selected.includes(perm.key);
                return (
                  <label
                    key={perm.key}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition ${
                      checked
                        ? "border-[#10B981]/50 bg-[#10B981]/12 text-[#F9FAFB]"
                        : "border-white/10 bg-white/[0.02] text-[#D1D5DB]"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => toggle(perm.key)}
                        className="accent-[#10B981]"
                      />
                      <span>{perm.label}</span>
                    </span>
                    <span className="font-mono text-[10px] text-[#9CA3AF]">{perm.key}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function UsersDrawer({
  open,
  preselectUserId,
  onClose,
}: {
  open: boolean;
  preselectUserId?: number;
  onClose: () => void;
}) {
  const { isAdmin } = useAuth();
  const { openDrawer, triggerRefresh } = useDrawer();
  const { pushToast } = useToast();

  const [users, setUsers] = useState<UserOut[]>([]);
  const [catalog, setCatalog] = useState<PermissionCatalogItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | "">("");
  const [loading, setLoading] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [permOpen, setPermOpen] = useState(false);

  const [newUsername, setNewUsername] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [newRole, setNewRole] = useState<UserRole>("user");
  const [newPerms, setNewPerms] = useState<string[]>(["stock:out"]);
  const [newActive, setNewActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editPerms, setEditPerms] = useState<string[]>([]);

  const loadData = useCallback(async () => {
    try {
      const [uList, cat] = await Promise.all([usersApi.fetchUsers(), usersApi.fetchPermissionsCatalog()]);
      setUsers(uList);
      setCatalog(cat);
      if (preselectUserId && uList.some((u) => u.user_id === preselectUserId)) {
        setSelectedId(preselectUserId);
      } else if (uList.length > 0) {
        setSelectedId((prev) => (prev && uList.some((u) => u.user_id === prev) ? prev : uList[0].user_id));
      }
    } catch (err) {
      pushToast("red", "Failed to load users", err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }, [preselectUserId, pushToast]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.all([usersApi.fetchUsers(), usersApi.fetchPermissionsCatalog()])
      .then(([uList, cat]) => {
        if (!active) return;
        setUsers(uList);
        setCatalog(cat);
        if (preselectUserId && uList.some((u) => u.user_id === preselectUserId)) {
          setSelectedId(preselectUserId);
        } else if (uList.length > 0) {
          setSelectedId((prev) => (prev && uList.some((u) => u.user_id === prev) ? prev : uList[0].user_id));
        }
      })
      .catch((err) => {
        if (active) pushToast("red", "Failed to load users", err instanceof Error ? err.message : "Error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, preselectUserId, pushToast]);

  const selectedUser = useMemo(
    () => users.find((u) => u.user_id === selectedId) || null,
    [users, selectedId]
  );

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      const created = await usersApi.createUser({
        username: newUsername,
        full_name: newFullName || null,
        password: newPassword,
        role: newRole,
        permissions: newRole === "admin" ? catalog.map((c) => c.key) : newPerms,
        is_active: newActive,
      });
      pushToast("mint", `Created user ${created.username}`, `Role: ${created.role}`);
      setAddOpen(false);
      setNewUsername("");
      setNewFullName("");
      setNewPassword("");
      setNewRole("user");
      setNewPerms(["stock:out"]);
      await loadData();
      setSelectedId(created.user_id);
      triggerRefresh();
    } catch (err) {
      pushToast("red", "Could not create user", err instanceof Error ? err.message : "Error");
    } finally {
      setSaving(false);
    }
  }

  async function handleSavePermissions() {
    if (!selectedUser || !isAdmin) return;
    setSaving(true);
    try {
      await usersApi.updateUser(selectedUser.user_id, { permissions: editPerms });
      pushToast("mint", `Updated permissions for ${selectedUser.username}`);
      setPermOpen(false);
      await loadData();
      triggerRefresh();
    } catch (err) {
      pushToast("red", "Permission update failed", err instanceof Error ? err.message : "Error");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive() {
    if (!selectedUser || !isAdmin) return;
    try {
      await usersApi.updateUser(selectedUser.user_id, { is_active: !selectedUser.is_active });
      pushToast("mint", `${selectedUser.username} marked ${!selectedUser.is_active ? "Active" : "Inactive"}`);
      await loadData();
      triggerRefresh();
    } catch (err) {
      pushToast("red", "Update failed", err instanceof Error ? err.message : "Error");
    }
  }

  async function handleDeleteUser() {
    if (!selectedUser || !isAdmin) return;
    try {
      await usersApi.deleteUser(selectedUser.user_id);
      pushToast("mint", `Deleted user ${selectedUser.username}`);
      setSelectedId("");
      await loadData();
      triggerRefresh();
    } catch (err) {
      pushToast("red", "Delete blocked", err instanceof Error ? err.message : "Error");
    }
  }

  return (
    <>
      <GlassDrawer
        open={open}
        onClose={onClose}
        title="Users & Issuers Management"
        subtitle="Admin Access Control"
        widthClass="max-w-xl"
      >
        {!isAdmin && (
          <div className="rounded-xl border border-[#FB7185]/40 bg-[#FB7185]/12 p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <Lock className="w-4 h-4 text-[#FB7185] shrink-0" />
              <span className="text-[#F9FAFB]">
                Only <strong>admin</strong> can add users, edit permissions, or delete users.
              </span>
            </div>
            <button
              type="button"
              onClick={() => openDrawer({ type: "auth" })}
              className="btn-snap px-3 py-1.5 rounded-lg bg-[#10B981] text-[#0D1117] text-xs font-bold shrink-0 cursor-pointer"
            >
              Admin Login
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <div className="text-[14px] text-[#9CA3AF]">
            {loading ? "Loading users..." : `${users.length} registered users / issuers`}
          </div>
          <button
            type="button"
            disabled={!isAdmin}
            onClick={() => setAddOpen(true)}
            className="btn-snap px-4 py-2.5 rounded-xl bg-[#10B981] text-[#0D1117] text-[14px] font-bold flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <UserPlus className="w-4 h-4" /> Add User
          </button>
        </div>

        {/* Existing Users Dropdown */}
        <div>
          <label className="block text-[14px] font-medium text-[#D1D5DB] mb-1.5">
            Select Existing User / Issuer
          </label>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value ? Number(e.target.value) : "")}
            className="w-full px-3.5 py-2.5 rounded-xl border border-white/15 bg-[#0D1117]/85 text-[15px] text-[#F9FAFB] outline-none focus:border-[#10B981]"
          >
            <option value="">-- Choose a user --</option>
            {users.map((u) => (
              <option key={u.user_id} value={u.user_id}>
                {u.username} {u.full_name ? `(${u.full_name})` : ""} · {u.role} ·{" "}
                {u.is_active ? "active" : "inactive"}
              </option>
            ))}
          </select>
        </div>

        {/* Selected User Details Card */}
        {selectedUser && (
          <div className="glass-card rounded-2xl p-4 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold text-[#F9FAFB]">{selectedUser.username}</span>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase bg-white/10 text-[#D1D5DB]">
                    {selectedUser.role}
                  </span>
                  {selectedUser.username === "admin" && (
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#10B981]/15 text-[#34D399] flex items-center gap-1">
                      <Shield className="w-3 h-3" /> Protected
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#9CA3AF] mt-0.5">
                  Name: {selectedUser.full_name || "—"} · Created: {selectedUser.created_on}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                  selectedUser.is_active
                    ? "bg-[#10B981]/15 text-[#34D399]"
                    : "bg-[#FB7185]/15 text-[#FB7185]"
                }`}
              >
                {selectedUser.is_active ? "Active" : "Inactive"}
              </span>
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#D1D5DB]">
                  Action Permissions (Read-all enabled by default)
                </span>
                {selectedUser.role !== "admin" && (
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => {
                      setEditPerms(selectedUser.permissions || []);
                      setPermOpen(true);
                    }}
                    className="btn-snap px-2.5 py-1 rounded-lg border border-[#10B981]/45 bg-[#10B981]/15 text-[#34D399] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <UserCog className="w-3.5 h-3.5" /> Edit Permissions
                  </button>
                )}
              </div>

              {selectedUser.role === "admin" ? (
                <p className="text-xs text-[#34D399]">Admin has full read &amp; write access everywhere.</p>
              ) : selectedUser.permissions.length === 0 ? (
                <p className="text-xs text-[#9CA3AF]">Read-only user (no write permissions granted yet).</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {selectedUser.permissions.map((perm) => (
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

            {selectedUser.username !== "admin" && (
              <div className="pt-3 border-t border-white/10 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={handleToggleActive}
                  className="btn-snap px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 text-xs text-[#D1D5DB] hover:border-[#10B981]/50 cursor-pointer disabled:opacity-40"
                >
                  {selectedUser.is_active ? "Deactivate User" : "Activate User"}
                </button>
                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={handleDeleteUser}
                  className="btn-snap px-3 py-1.5 rounded-xl border border-[#FB7185]/45 bg-[#FB7185]/15 text-xs text-[#FB7185] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete User
                </button>
              </div>
            )}
          </div>
        )}
      </GlassDrawer>

      {/* Pop-Up Modal: Add User Form */}
      <GlassModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New User / Issuer"
        subtitle="Admin Only"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Username *</label>
              <input
                type="text"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="e.g. user1"
                required
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-sm text-[#F9FAFB] outline-none focus:border-[#10B981]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Full Name</label>
              <input
                type="text"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                placeholder="e.g. rahul sharma"
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-sm text-[#F9FAFB] outline-none focus:border-[#10B981]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Password *</label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 4 characters"
                  minLength={4}
                  required
                  className="w-full px-3 py-2 pr-9 rounded-xl border border-white/15 bg-[#0D1117]/80 text-sm text-[#F9FAFB] outline-none focus:border-[#10B981]"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  className="absolute right-2.5 top-2.5 text-[#9CA3AF] hover:text-[#F9FAFB] cursor-pointer"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-1">Role</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 rounded-xl border border-white/15 bg-[#0D1117]/80 text-sm text-[#F9FAFB] outline-none focus:border-[#10B981]"
              >
                <option value="user">user (Granular Permissions)</option>
                <option value="admin">admin (Full Access)</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#D1D5DB] cursor-pointer">
            <input
              type="checkbox"
              checked={newActive}
              onChange={(e) => setNewActive(e.target.checked)}
              className="accent-[#10B981]"
            />
            Account active immediately
          </label>

          {newRole === "user" && (
            <div className="pt-2 border-t border-white/10 space-y-2">
              <div className="text-xs font-semibold text-[#F9FAFB]">
                Grant Write / Update Actions (Read access is automatic)
              </div>
              <PermissionsChecklist
                catalog={catalog}
                selected={newPerms}
                onChange={setNewPerms}
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="btn-snap px-4 py-2 rounded-xl border border-white/15 text-xs text-[#D1D5DB] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-snap px-4 py-2 rounded-xl bg-[#10B981] text-[#0D1117] text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {saving ? "Creating..." : "Create User"}
            </button>
          </div>
        </form>
      </GlassModal>

      {/* Pop-Up Modal: Update Existing User Permissions */}
      <GlassModal
        open={permOpen && Boolean(selectedUser)}
        onClose={() => setPermOpen(false)}
        title={`Edit Permissions — ${selectedUser?.username ?? ""}`}
        subtitle="Update Anytime"
        maxWidthClass="max-w-xl"
      >
        <PermissionsChecklist catalog={catalog} selected={editPerms} onChange={setEditPerms} />
        <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={() => setPermOpen(false)}
            className="btn-snap px-4 py-2 rounded-xl border border-white/15 text-xs text-[#D1D5DB] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSavePermissions}
            className="btn-snap px-4 py-2 rounded-xl bg-[#10B981] text-[#0D1117] text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Permissions"}
          </button>
        </div>
      </GlassModal>
    </>
  );
}
