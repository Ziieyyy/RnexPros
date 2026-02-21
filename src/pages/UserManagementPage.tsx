import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import {
    Table, TableBody, TableCell, TableHead,
    TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Dialog, DialogContent, DialogDescription,
    DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
    Select, SelectContent, SelectItem,
    SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
    Users, UserPlus, UserCog, Shield, AlertCircle,
    RefreshCw, Mail, Clock, CheckCircle, Eye, EyeOff, KeyRound,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import type { UserProfile } from "@/contexts/AuthContext";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ManagedUser {
    id: string;
    name: string;
    email: string;
    role: UserProfile["role"];
    created_at: string;
    created_by: string | null;
    created_by_user?: { name: string } | null;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const ALL_ROLES: UserProfile["role"][] = [
    "Main-Contractor",
    "Project Coordinator",
    "Sub-Contractor",
    "Client",
];

/** Roles a given caller role is permitted to create */
const CREATABLE_ROLES: Record<string, UserProfile["role"][]> = {
    "Main-Contractor": ["Main-Contractor", "Project Coordinator", "Sub-Contractor", "Client"],
    "Project Coordinator": ["Sub-Contractor", "Client"],
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ROLE_BADGE: Record<string, string> = {
    "Main-Contractor": "bg-destructive/15 text-destructive border-destructive/30",
    "Project Coordinator": "bg-info/15 text-info border-info/30",
    "Sub-Contractor": "bg-success/15 text-success border-success/30",
    "Client": "bg-purple-500/15 text-purple-700 dark:text-purple-400 border-purple-500/30",
};

function RoleBadge({ role }: { role: string }) {
    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${ROLE_BADGE[role] ?? "bg-muted text-muted-foreground"}`}>
            {role}
        </span>
    );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function UserManagementPage() {
    const { user: currentUser } = useAuth();
    const { toast } = useToast();

    const [users, setUsers] = useState<ManagedUser[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");

    // Create user dialog
    const [createOpen, setCreateOpen] = useState(false);
    const [createForm, setCreateForm] = useState({ email: "", name: "", role: "" as UserProfile["role"] | "", password: "" });
    const [createErrors, setCreateErrors] = useState<Record<string, string>>({});
    const [creating, setCreating] = useState(false);
    const [createSuccess, setCreateSuccess] = useState<{ name: string; email: string; password: string } | null>(null);
    const [showPassword, setShowPassword] = useState(false);

    // Edit role dialog
    const [editUser, setEditUser] = useState<ManagedUser | null>(null);
    const [editRole, setEditRole] = useState<UserProfile["role"] | "">("");
    const [saving, setSaving] = useState(false);

    // ── Derived ─────────────────────────────────────────────────────────────────

    const creatableRoles = CREATABLE_ROLES[currentUser?.role ?? ""] ?? [];
    const canCreateUsers = creatableRoles.length > 0;

    const filteredUsers = users.filter(
        (u) =>
            (u.name || '').toLowerCase().includes(search.toLowerCase()) ||
            (u.email || '').toLowerCase().includes(search.toLowerCase()) ||
            (u.role || '').toLowerCase().includes(search.toLowerCase())
    );

    // ── Data fetching ────────────────────────────────────────────────────────────

    const fetchUsers = useCallback(async () => {
        setLoading(true);
        try {
            // Use the SECURITY DEFINER RPC — avoids RLS recursion, enforces role server-side
            const { data, error } = await supabase
                .rpc("get_all_users_for_admin");

            if (error) throw error;
            setUsers((data ?? []) as unknown as ManagedUser[]);
        } catch (err: any) {
            toast({ title: "Error loading users", description: err.message, variant: "destructive" });
        } finally {
            setLoading(false);
        }
    }, [toast]);

    useEffect(() => { fetchUsers(); }, [fetchUsers]);

    // ── Create user via PostgreSQL RPC ───────────────────────────────────────────

    const validateCreateForm = () => {
        const errors: Record<string, string> = {};
        if (!createForm.email) errors.email = "Email is required";
        else if (!/\S+@\S+\.\S+/.test(createForm.email)) errors.email = "Invalid email address";
        if (!createForm.name.trim()) errors.name = "Name is required";
        if (!createForm.role) errors.role = "Role is required";
        else if (!creatableRoles.includes(createForm.role as UserProfile["role"]))
            errors.role = "You are not permitted to create this role";
        if (!createForm.password) errors.password = "Password is required";
        else if (createForm.password.length < 8) errors.password = "Password must be at least 8 characters";
        setCreateErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const handleCreate = async () => {
        if (!validateCreateForm() || creating) return;
        setCreating(true);

        try {
            const { data, error } = await supabase.rpc("provision_new_user", {
                p_email: createForm.email,
                p_name: createForm.name,
                p_role: createForm.role,
                p_password: createForm.password,
            });

            if (error) throw error;
            if (data?.success === false) throw new Error(data.message ?? "Failed to create user");

            setCreateSuccess({
                name: createForm.name,
                email: createForm.email,
                password: createForm.password,
            });
            setCreateForm({ email: "", name: "", role: "", password: "" });
            fetchUsers();
        } catch (err: any) {
            toast({ title: "User creation failed", description: err.message, variant: "destructive" });
        } finally {
            setCreating(false);
        }
    };

    const handleCreateClose = () => {
        setCreateOpen(false);
        setCreateForm({ email: "", name: "", role: "", password: "" });
        setCreateErrors({});
        setCreateSuccess(null);
        setShowPassword(false);
    };

    // ── Edit role ────────────────────────────────────────────────────────────────

    const handleEditOpen = (u: ManagedUser) => {
        if (u.id === currentUser?.id) {
            toast({ title: "Not allowed", description: "You cannot change your own role.", variant: "destructive" });
            return;
        }
        setEditUser(u);
        setEditRole(u.role);
    };

    const handleSaveRole = async () => {
        if (!editUser || !editRole || saving) return;

        if (!ALL_ROLES.includes(editRole as UserProfile["role"])) {
            toast({ title: "Invalid role", variant: "destructive" });
            return;
        }

        setSaving(true);
        try {
            const { data, error } = await supabase.rpc("update_user_role", {
                p_user_id: editUser.id,
                p_new_role: editRole,
            });

            if (error) throw error;
            if (data?.success === false) throw new Error(data.message ?? "Failed to update role");

            setUsers((prev) =>
                prev.map((u) => (u.id === editUser.id ? { ...u, role: editRole as UserProfile["role"] } : u))
            );

            toast({ title: "Role updated", description: `${editUser.name} → ${editRole}` });
            setEditUser(null);
        } catch (err: any) {
            toast({ title: "Failed to update role", description: err.message, variant: "destructive" });
        } finally {
            setSaving(false);
        }
    };

    // ─────────────────────────────────────────────────────────────────────────────

    return (
        <div className="space-y-6 p-6">

            {/* ── Header ── */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-foreground">User Management</h1>
                    <p className="text-sm text-muted-foreground mt-0.5">
                        Manage authorized users and their roles.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={fetchUsers} disabled={loading}>
                        <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                    </Button>
                    {canCreateUsers && (
                        <Button variant="accent" onClick={() => setCreateOpen(true)}>
                            <UserPlus size={15} />
                            Add User
                        </Button>
                    )}
                </div>
            </div>

            {/* ── Role legend ── */}
            <div className="flex flex-wrap gap-2 text-xs">
                {ALL_ROLES.map((r) => (
                    <span key={r} className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-medium ${ROLE_BADGE[r]}`}>
                        <Shield size={11} />
                        {r}
                    </span>
                ))}
            </div>

            {/* ── Search + table ── */}
            <Card>
                <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-4">
                        <CardTitle className="text-base font-semibold">
                            All Users{" "}
                            <span className="text-muted-foreground font-normal text-sm">({users.length})</span>
                        </CardTitle>
                        <Input
                            placeholder="Search by name, email, or role…"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="max-w-xs h-8 text-sm"
                        />
                    </div>
                </CardHeader>

                <CardContent className="p-0">
                    {loading ? (
                        <div className="p-8 text-center text-muted-foreground text-sm">Loading users…</div>
                    ) : filteredUsers.length === 0 ? (
                        <div className="p-8 text-center">
                            <Users size={36} className="text-muted-foreground/30 mx-auto mb-3" />
                            <p className="text-sm text-muted-foreground">No users found</p>
                        </div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Name</TableHead>
                                    <TableHead>Email</TableHead>
                                    <TableHead>Role</TableHead>
                                    <TableHead>Added</TableHead>
                                    <TableHead>Created by</TableHead>
                                    {currentUser?.role === "Main-Contractor" && (
                                        <TableHead className="text-right">Actions</TableHead>
                                    )}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredUsers.map((u) => (
                                    <TableRow key={u.id} className={u.id === currentUser?.id ? "bg-accent/5" : ""}>
                                        <TableCell className="font-medium">
                                            <div className="flex items-center gap-2">
                                                <div className="w-8 h-8 rounded-full gradient-primary flex items-center justify-center text-white text-xs font-bold">
                                                    {(u.name || '?').charAt(0).toUpperCase()}
                                                </div>
                                                <span>
                                                    {u.name || <span className="text-muted-foreground italic">Unnamed</span>}
                                                    {u.id === currentUser?.id && (
                                                        <span className="ml-1.5 text-xs text-muted-foreground">(you)</span>
                                                    )}
                                                </span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-sm text-muted-foreground">
                                            {u.email || <span className="italic text-muted-foreground/50">—</span>}
                                        </TableCell>
                                        <TableCell><RoleBadge role={u.role || '—'} /></TableCell>
                                        <TableCell className="text-xs text-muted-foreground">
                                            <div className="flex items-center gap-1">
                                                <Clock size={11} />
                                                {new Date(u.created_at).toLocaleDateString("en-MY", {
                                                    day: "numeric", month: "short", year: "numeric"
                                                })}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-xs text-muted-foreground">
                                            {(u.created_by_user as any)?.name ?? (u.created_by ? u.created_by.slice(0, 8) + "…" : "System")}
                                        </TableCell>
                                        {currentUser?.role === "Main-Contractor" && (
                                            <TableCell className="text-right">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => handleEditOpen(u)}
                                                    disabled={u.id === currentUser?.id}
                                                    className="text-xs"
                                                >
                                                    <UserCog size={13} />
                                                    Edit Role
                                                </Button>
                                            </TableCell>
                                        )}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>

            {/* ══ Create User Dialog ══════════════════════════════════════════════════ */}
            <Dialog open={createOpen} onOpenChange={handleCreateClose}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <UserPlus size={18} className="text-accent" />
                            Add New User
                        </DialogTitle>
                        <DialogDescription>
                            Create an account and share the credentials with the user.
                        </DialogDescription>
                    </DialogHeader>

                    {createSuccess ? (
                        /* Success state */
                        <div className="py-4 space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-success/10 border border-success/20 flex items-center justify-center flex-shrink-0">
                                    <CheckCircle size={22} className="text-success" />
                                </div>
                                <div>
                                    <p className="font-semibold text-foreground text-sm">User created successfully!</p>
                                    <p className="text-xs text-muted-foreground">Share these credentials securely with the new user.</p>
                                </div>
                            </div>
                            <div className="bg-muted/60 rounded-lg p-4 space-y-2 text-sm font-mono border">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Name:</span>
                                    <span className="font-semibold">{createSuccess.name}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Email:</span>
                                    <span className="font-semibold">{createSuccess.email}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Password:</span>
                                    <span className="font-semibold text-warning">{createSuccess.password}</span>
                                </div>
                            </div>
                            <p className="text-xs text-muted-foreground">⚠️ Ask the user to change their password after first login.</p>
                            <div className="flex gap-2 pt-1">
                                <Button variant="outline" className="flex-1" onClick={handleCreateClose}>Done</Button>
                                <Button variant="accent" className="flex-1" onClick={() => setCreateSuccess(null)}>
                                    Add another
                                </Button>
                            </div>
                        </div>
                    ) : (
                        /* Form state */
                        <div className="space-y-4 py-2">
                            {/* Email */}
                            <div className="space-y-1.5">
                                <Label htmlFor="new-email">
                                    Email address <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="new-email"
                                    type="email"
                                    placeholder="member@company.com"
                                    value={createForm.email}
                                    onChange={(e) => {
                                        setCreateForm((f) => ({ ...f, email: e.target.value }));
                                        if (createErrors.email) setCreateErrors((er) => ({ ...er, email: "" }));
                                    }}
                                    className={createErrors.email ? "border-destructive" : ""}
                                    autoFocus
                                />
                                {createErrors.email && <p className="text-xs text-destructive">{createErrors.email}</p>}
                            </div>

                            {/* Name */}
                            <div className="space-y-1.5">
                                <Label htmlFor="new-name">
                                    Full name <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="new-name"
                                    type="text"
                                    placeholder="e.g. Ahmad Razif"
                                    value={createForm.name}
                                    onChange={(e) => {
                                        setCreateForm((f) => ({ ...f, name: e.target.value }));
                                        if (createErrors.name) setCreateErrors((er) => ({ ...er, name: "" }));
                                    }}
                                    error={!!createErrors.name}
                                />
                                {createErrors.name && <p className="text-xs text-destructive">{createErrors.name}</p>}
                            </div>

                            {/* Role */}
                            <div className="space-y-1.5">
                                <Label htmlFor="new-role">
                                    Role <span className="text-destructive">*</span>
                                </Label>
                                <Select
                                    value={createForm.role}
                                    onValueChange={(v) => {
                                        setCreateForm((f) => ({ ...f, role: v as UserProfile["role"] }));
                                        if (createErrors.role) setCreateErrors((er) => ({ ...er, role: "" }));
                                    }}
                                >
                                    <SelectTrigger id="new-role" className={createErrors.role ? "border-destructive" : ""}>
                                        <SelectValue placeholder="Select a role" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {creatableRoles.map((r) => (
                                            <SelectItem key={r} value={r}>
                                                <span className="flex items-center gap-2">
                                                    <span className={`w-2 h-2 rounded-full inline-block ${r === "Main-Contractor" ? "bg-destructive" :
                                                        r === "Project Coordinator" ? "bg-info" :
                                                            r === "Sub-Contractor" ? "bg-success" : "bg-purple-500"
                                                        }`} />
                                                    {r}
                                                </span>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {createErrors.role && <p className="text-xs text-destructive">{createErrors.role}</p>}
                            </div>

                            {/* Password */}
                            <div className="space-y-1.5">
                                <Label htmlFor="new-password">
                                    Temporary Password <span className="text-destructive">*</span>
                                </Label>
                                <div className="relative">
                                    <Input
                                        id="new-password"
                                        type={showPassword ? "text" : "password"}
                                        placeholder="Min. 8 characters"
                                        value={createForm.password}
                                        onChange={(e) => {
                                            setCreateForm((f) => ({ ...f, password: e.target.value }));
                                            if (createErrors.password) setCreateErrors((er) => ({ ...er, password: "" }));
                                        }}
                                        className={`pr-10 ${createErrors.password ? "border-destructive" : ""}`}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((v) => !v)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                    >
                                        {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                                    </button>
                                </div>
                                {createErrors.password && <p className="text-xs text-destructive">{createErrors.password}</p>}
                            </div>

                            {/* Info notice */}
                            <div className="flex items-start gap-2 bg-muted/50 rounded-lg p-3 text-xs text-muted-foreground">
                                <KeyRound size={13} className="flex-shrink-0 mt-0.5" />
                                <span>
                                    Share these credentials securely. Ask the user to change their password after first login.
                                </span>
                            </div>
                        </div>
                    )}

                    {!createSuccess && (
                        <DialogFooter>
                            <Button variant="outline" onClick={handleCreateClose} disabled={creating}>
                                Cancel
                            </Button>
                            <Button variant="accent" onClick={handleCreate} disabled={creating}>
                                {creating ? "Creating…" : "Create User"}
                            </Button>
                        </DialogFooter>
                    )}
                </DialogContent>
            </Dialog>

            {/* ══ Edit Role Dialog ════════════════════════════════════════════════════ */}
            <Dialog open={!!editUser} onOpenChange={(open) => { if (!open) setEditUser(null); }}>
                <DialogContent className="max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Change Role</DialogTitle>
                        <DialogDescription>
                            Update the system role for <strong>{editUser?.name}</strong>.
                            This immediately affects what they can access.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label>Current role</Label>
                            <div><RoleBadge role={editUser?.role ?? ""} /></div>
                        </div>
                        <div className="space-y-1.5">
                            <Label>New role</Label>
                            <Select value={editRole} onValueChange={(v) => setEditRole(v as UserProfile["role"])}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select role" />
                                </SelectTrigger>
                                <SelectContent>
                                    {ALL_ROLES.map((r) => (
                                        <SelectItem key={r} value={r}>{r}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setEditUser(null)} disabled={saving}>
                            Cancel
                        </Button>
                        <Button
                            onClick={handleSaveRole}
                            disabled={saving || !editRole || editRole === editUser?.role}
                            loading={saving}
                        >
                            Save changes
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
