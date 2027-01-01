import React, { useState, useEffect } from 'react';
import {
    Shield,
    Plus,
    Edit2,
    Trash2,
    Check,
    X,
    ChevronRight,
    Lock,
    Search,
    Info,
    AlertCircle
} from 'lucide-react';
import accessControlService from '../../../services/access-control.service';
import useAuthStore from '../../../store/useAuthStore';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import ModalBehavior from '../../../components/ui/ModalBehavior';
import { isAdminUser, isPlatformSuperAdmin } from '../../../config/roles';

// Names that can never carry the "Admin role" tick (the server refuses them too).
const NO_ADMIN_FLAG_NAMES = ['super admin', 'employee', 'manager'];
const roleIsAdmin = (role) => role?.isAdmin === true || String(role?.name || '').trim().toLowerCase() === 'admin';

const RolesManagement = () => {
    const [roles, setRoles] = useState([]);
    const [permissions, setPermissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentRole, setCurrentRole] = useState(null);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [roleForm, setRoleForm] = useState({
        name: '',
        description: '',
        permissionIds: [],
        isAdmin: false
    });

    const { user } = useAuthStore();
    // Only admins may make a role an admin role; only the platform may seed permissions.
    const canTickAdmin = isAdminUser(user) || (user?.roles || []).some((r) => r.isAdmin);
    const isPlatform = isPlatformSuperAdmin(user);
    const editingGlobalRole = !!currentRole && !(currentRole.companyId || currentRole.company?.id);
    const showAdminTick =
        canTickAdmin &&
        !editingGlobalRole &&
        !NO_ADMIN_FLAG_NAMES.includes(String(roleForm.name || '').trim().toLowerCase());

    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    const toggleMobileSidebar = () => {
        setIsMobileSidebarOpen(!isMobileSidebarOpen);
    };

    const handleToggleSidebar = () => {
        setSidebarCollapsed(!sidebarCollapsed);
    };

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [rolesData, permsData] = await Promise.all([
                accessControlService.getAllRoles(user?.company?.id),
                accessControlService.getAllPermissions()
            ]);
            setRoles(rolesData);
            setPermissions(permsData);
        } catch (error) {
            console.error('Error fetching access control data:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSeedPermissions = async () => {
        setLoading(true);
        try {
            await accessControlService.seedPermissions();
            await fetchData();
            alert('Default permissions seeded successfully!');
        } catch (error) {
            console.error('Error seeding permissions:', error);
            alert('Failed to seed permissions. Check console for details.');
        } finally {
            setLoading(false);
        }
    };

    const handleOpenModal = (role = null) => {
        if (role) {
            setCurrentRole(role);
            setRoleForm({
                name: role.name,
                description: role.description || '',
                permissionIds: role.permissions?.map(p => p.id) || [],
                isAdmin: role.isAdmin === true
            });
        } else {
            setCurrentRole(null);
            setRoleForm({
                name: '',
                description: '',
                permissionIds: [],
                isAdmin: false
            });
        }
        setIsModalOpen(true);
    };

    const handleTogglePermission = (id) => {
        setRoleForm(prev => {
            const exists = prev.permissionIds.includes(id);
            if (exists) {
                return { ...prev, permissionIds: prev.permissionIds.filter(pid => pid !== id) };
            } else {
                return { ...prev, permissionIds: [...prev.permissionIds, id] };
            }
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        // The tick is sent only by admins, and cleared when the name can't carry it.
        const { isAdmin, ...rest } = roleForm;
        const payload = canTickAdmin
            ? { ...rest, isAdmin: showAdminTick ? !!isAdmin : false }
            : rest;
        if (editingGlobalRole) delete payload.isAdmin;
        try {
            if (currentRole) {
                await accessControlService.updateRole(currentRole.id, payload);
            } else {
                await accessControlService.createRole({
                    ...payload,
                    companyId: user?.company?.id
                });
            }
            setIsModalOpen(false);
            fetchData();
        } catch (error) {
            console.error('Error saving role:', error);
            alert(error.response?.data?.message || 'Failed to save role');
        }
    };

    const handleDeleteRole = async (roleId) => {
        if (window.confirm('Are you sure you want to delete this role? This action cannot be undone.')) {
            try {
                setLoading(true);
                await accessControlService.deleteRole(roleId);
                await fetchData();
            } catch (error) {
                console.error('Error deleting role:', error);
                alert(error.response?.data?.message || 'Failed to delete role');
            } finally {
                setLoading(false);
            }
        }
    };

    const groupedPermissions = permissions.reduce((acc, perm) => {
        if (!acc[perm.resource]) acc[perm.resource] = [];
        acc[perm.resource].push(perm);
        return acc;
    }, {});

    return (
        <div className="min-h-screen bg-background">
            <Header onToggleSidebar={toggleMobileSidebar} />
            <Sidebar 
                isCollapsed={sidebarCollapsed} 
                onToggleCollapse={handleToggleSidebar}
                isMobileOpen={isMobileSidebarOpen}
                onMobileClose={() => setIsMobileSidebarOpen(false)}
            />

            <main className={`transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'} pt-14 pb-6 flex flex-col min-h-screen`}>
                <div className="p-3 sm:p-4 md:p-5">
                    <div className="max-w-6xl mx-auto space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <p className="text-muted-foreground text-xs">What your team can see and do</p>
                            <div className="flex items-center gap-2">
                                {permissions.length === 0 && isPlatform && (
                                    <button
                                        onClick={handleSeedPermissions}
                                        className="inline-flex items-center gap-1.5 h-8 px-3 bg-amber-500 hover:bg-amber-600 text-white rounded-md text-xs font-medium transition-colors"
                                    >
                                        <Shield size={14} />
                                        Initialize
                                    </button>
                                )}
                                <button
                                    onClick={() => handleOpenModal()}
                                    className="inline-flex items-center gap-1.5 h-8 px-3 bg-primary hover:bg-primary/90 text-white rounded-md text-xs font-medium transition-colors"
                                >
                                    <Plus size={14} />
                                    New Role
                                </button>
                            </div>
                        </div>

                        {loading ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 animate-pulse">
                                {[1, 2, 3].map(i => (
                                    <div key={i} className="h-32 bg-card rounded-lg border border-border" />
                                ))}
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {roles.map((role) => (
                                    <div
                                        key={role.id}
                                        className="group bg-card rounded-lg border border-border hover:border-primary/30 transition-colors p-3.5 flex flex-col"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <div className="w-8 h-8 shrink-0 bg-primary/10 rounded-md flex items-center justify-center text-primary">
                                                    <Shield size={16} />
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className="text-sm font-medium text-foreground truncate">
                                                        {role.name}
                                                        {roleIsAdmin(role) && (
                                                            <span className="ml-1.5 align-middle text-[10px] font-normal text-primary bg-primary/10 px-1.5 py-0.5 rounded">Admin</span>
                                                        )}
                                                    </h3>
                                                    <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                                                        {role.description || 'No description'}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex gap-0.5 shrink-0">
                                                <button
                                                    onClick={() => handleOpenModal(role)}
                                                    className="p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded transition-colors"
                                                >
                                                    <Edit2 size={13} />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteRole(role.id)}
                                                    className="p-1.5 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 rounded transition-colors"
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="pt-2.5 mt-2.5 border-t border-border flex items-center justify-between">
                                            <span className="text-[10px] font-medium text-muted-foreground">Role</span>
                                            <span className="text-[10px] font-medium text-primary bg-primary/10 px-1.5 py-0.5 rounded tabular-nums">
                                                {role.permissions?.length || 0} perms
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Role Editor Modal */}
                {isModalOpen  && <ModalBehavior onClose={() => setIsModalOpen(false)} />}
                {isModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <div className="absolute inset-0 bg-sidebar/60 backdrop-blur-sm" onClick={() => setIsModalOpen(false)} />

                        <div className="bg-card w-full max-w-3xl max-h-[85vh] rounded-lg shadow-sm overflow-hidden relative z-10 flex flex-col">
                            <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-primary text-white">
                                <div className="flex items-center gap-2.5">
                                    <Lock size={16} />
                                    <div>
                                        <h2 className="text-sm font-semibold">{currentRole ? 'Edit Role' : 'Create Role'}</h2>
                                        <p className="text-primary-foreground/70 text-[10px]">Access control</p>
                                    </div>
                                </div>
                                <button onClick={() => setIsModalOpen(false)} className="p-1.5 hover:bg-white/10 rounded-md transition-colors">
                                    <X size={18} />
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="flex-1 overflow-hidden flex flex-col">
                                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Role Name</label>
                                            <input
                                                type="text"
                                                required
                                                value={roleForm.name}
                                                onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
                                                className="w-full h-8 px-2.5 bg-background border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-primary text-xs"
                                                placeholder="e.g. Project Manager"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Description</label>
                                            <input
                                                type="text"
                                                value={roleForm.description}
                                                onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                                                className="w-full h-8 px-2.5 bg-background border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-primary text-xs"
                                                placeholder="What can this role do?"
                                            />
                                        </div>
                                    </div>

                                    {showAdminTick && (
                                        <label className="flex items-start gap-2.5 p-3 bg-muted/30 border border-border rounded-md cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={!!roleForm.isAdmin}
                                                onChange={(e) => setRoleForm({ ...roleForm, isAdmin: e.target.checked })}
                                                className="mt-0.5 h-3.5 w-3.5 accent-primary"
                                            />
                                            <span>
                                                <span className="block text-xs font-medium text-foreground">Admin role (full access)</span>
                                                <span className="block text-[11px] font-normal text-foreground mt-0.5">
                                                    Everyone with this role becomes an admin of this company and can do everything, whatever permissions are ticked below.
                                                </span>
                                            </span>
                                        </label>
                                    )}

                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Permissions</label>
                                            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                                                <Info size={11} /> Select capabilities
                                            </span>
                                        </div>

                                        <div className="space-y-3">
                                            {Object.keys(groupedPermissions).length === 0 ? (
                                                <div className="flex flex-col items-center justify-center p-8 bg-muted/20 border border-dashed border-border rounded-lg text-center">
                                                    <AlertCircle size={28} className="text-amber-500 mb-2 opacity-60" />
                                                    <h3 className="text-sm font-semibold text-foreground">No Permissions Found</h3>
                                                    <p className="text-muted-foreground text-xs max-w-xs mt-1">
                                                        {isPlatform
                                                            ? <>Close and click <b>Initialize</b> to seed default permissions.</>
                                                            : 'Ask the platform team to add the default permissions.'}
                                                    </p>
                                                </div>
                                            ) : (
                                                Object.entries(groupedPermissions).map(([resource, perms]) => (
                                                    <div key={resource} className="bg-muted/30 rounded-md border border-border p-3">
                                                        <div className="flex items-center gap-2 mb-2">
                                                            <span className="text-xs font-semibold text-foreground capitalize">{resource}</span>
                                                            <div className="h-px flex-1 bg-border" />
                                                        </div>
                                                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-1.5">
                                                            {perms.map(perm => {
                                                                const isSelected = roleForm.permissionIds.includes(perm.id);
                                                                return (
                                                                    <button
                                                                        type="button"
                                                                        key={perm.id}
                                                                        onClick={() => handleTogglePermission(perm.id)}
                                                                        className={`flex items-center justify-center gap-1 h-7 px-2 rounded-md border text-[10px] font-medium uppercase transition-colors ${
                                                                            isSelected
                                                                                ? 'bg-primary border-primary text-white'
                                                                                : 'bg-card border-border text-muted-foreground hover:border-primary/50'
                                                                        }`}
                                                                    >
                                                                        {isSelected && <Check size={11} />}
                                                                        {perm.action}
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="px-4 py-2.5 bg-muted/50 border-t border-border flex items-center justify-between gap-3">
                                    <p className="hidden md:block text-[10px] text-muted-foreground">
                                        Changes apply to linked users immediately.
                                    </p>
                                    <div className="flex gap-2 w-full md:w-auto justify-end">
                                        <button
                                            type="button"
                                            onClick={() => setIsModalOpen(false)}
                                            className="h-8 px-3 text-xs font-medium text-muted-foreground hover:bg-muted rounded-md transition-colors"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            className="h-8 px-4 bg-primary hover:bg-primary/90 text-white text-xs font-medium rounded-md transition-colors"
                                        >
                                            {currentRole ? 'Update' : 'Create'}
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
};

export default RolesManagement;
