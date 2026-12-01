import React, { useState, useEffect, useMemo } from 'react';
import {
    Shield,
    Check,
    X,
    Search,
    Info,
    AlertCircle,
    Users,
    UserCheck,
    Lock,
    KeyRound,
    User,
    ChevronRight,
    Sliders,
    Save,
    RotateCcw
} from 'lucide-react';
import employeeService from '../../../services/employee.service';
import accessControlService from '../../../services/access-control.service';
import useAuthStore from '../../../store/useAuthStore';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import { isAdminUser } from '../../../config/roles';

const getPermissionSentence = (action, resource) => {
    const cleanAction = action === 'manage' ? 'manage' : action === 'read' ? 'view' : action === 'update' ? 'update' : action === 'create' ? 'create' : action;
    
    let formattedResource = resource;
    if (resource === 'employee') formattedResource = 'employees';
    else if (resource === 'user') formattedResource = 'users';
    else if (resource === 'project') formattedResource = 'projects';
    else if (resource === 'task') formattedResource = 'tasks';
    else if (resource === 'attendance') formattedResource = 'attendance records';
    else if (resource === 'leave') formattedResource = 'leaves';
    else if (resource === 'payroll') formattedResource = 'payroll';
    else if (resource === 'job') formattedResource = 'jobs';
    else if (resource === 'client') formattedResource = 'clients';
    else if (resource === 'expense') formattedResource = 'expenses';
    else if (resource === 'access-control') formattedResource = 'user permissions and roles';
    else if (resource === 'notification') formattedResource = 'notifications';
    else if (resource === 'monitoring') formattedResource = 'monitoring details';
    
    return `User can ${cleanAction} ${formattedResource}`;
};

const UserPermissionsPage = () => {
    const [employees, setEmployees] = useState([]);
    const [roles, setRoles] = useState([]);
    const [permissions, setPermissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedRoleFilter, setSelectedRoleFilter] = useState('All');

    // Sidebar layouts
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    // Editor State
    const [selectedEmployee, setSelectedEmployee] = useState(null);
    const [selectedRoleIds, setSelectedRoleIds] = useState([]);
    const [selectedPermissionIds, setSelectedPermissionIds] = useState([]);
    const [successMessage, setSuccessMessage] = useState('');
    const [errorMessage, setErrorMessage] = useState('');

    const { user: loggedInUser } = useAuthStore();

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
            const companyId = loggedInUser?.company?.id;
            const [empData, rolesData, permsData] = await Promise.all([
                employeeService.getAll({ companyId }),
                accessControlService.getAllRoles(companyId),
                accessControlService.getAllPermissions()
            ]);
            setEmployees(empData);
            setRoles(rolesData);
            setPermissions(permsData);
            return empData;
        } catch (error) {
            console.error('Error fetching security and user access data:', error);
            setErrorMessage('Failed to fetch users and access details. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleSelectEmployee = (emp) => {
        setSelectedEmployee(emp);
        setSuccessMessage('');
        setErrorMessage('');

        // Populate current user roles
        const currentRoleIds = emp.user?.roles?.map(r => r.id) || [];
        setSelectedRoleIds(currentRoleIds);

        // Populate current user direct permissions
        const currentPermissionIds = emp.user?.permissions?.map(p => p.id) || [];
        setSelectedPermissionIds(currentPermissionIds);
    };

    const handleToggleRole = (roleId) => {
        // Prevent removing the Employee role to ensure basic portal access
        const empRole = roles.find(r => r.name === 'Employee');
        if (empRole && roleId === empRole.id && selectedRoleIds.includes(roleId)) {
            return; // Can't uncheck the basic Employee role
        }

        setSelectedRoleIds(prev => {
            if (prev.includes(roleId)) {
                return prev.filter(id => id !== roleId);
            } else {
                return [...prev, roleId];
            }
        });
    };

    const handleTogglePermission = (permId) => {
        setSelectedPermissionIds(prev => {
            if (prev.includes(permId)) {
                return prev.filter(id => id !== permId);
            } else {
                return [...prev, permId];
            }
        });
    };

    const handleSelectAllPermissionsOfResource = (resource, permissionList) => {
        const resourcePermIds = permissionList.filter(p => p.resource === resource).map(p => p.id);
        const allSelected = resourcePermIds.every(id => selectedPermissionIds.includes(id));

        if (allSelected) {
            // Remove all
            setSelectedPermissionIds(prev => prev.filter(id => !resourcePermIds.includes(id)));
        } else {
            // Add missing ones
            setSelectedPermissionIds(prev => [...new Set([...prev, ...resourcePermIds])]);
        }
    };

    const handleResetToDefault = () => {
        if (!selectedEmployee) return;
        setSelectedPermissionIds([]); // Clears direct permissions, relying 100% on roles
    };

    const handleSaveChanges = async () => {
        if (!selectedEmployee) return;

        // Guard against locking out oneself
        if (selectedEmployee.user?.id === loggedInUser?.id) {
            const hasAdminRole = selectedRoleIds.some(rid => {
                const roleObj = roles.find(r => r.id === rid);
                return roleObj && ['Admin', 'Super Admin', 'ADMIN'].includes(roleObj.name);
            });
            if (!hasAdminRole) {
                setErrorMessage('Safety lock: You cannot remove your own administrator status to avoid losing console access.');
                return;
            }
        }

        setSaving(true);
        setSuccessMessage('');
        setErrorMessage('');

        try {
            await employeeService.update(selectedEmployee.id, {
                roleIds: selectedRoleIds,
                permissionIds: selectedPermissionIds
            });
            setSuccessMessage(`Access policies updated successfully for ${selectedEmployee.user?.firstName || 'user'}!`);
            // Refresh local dataset and get the fresh list
            const freshEmployees = await fetchData();
            // Reselect updated employee to show accurate UI badges
            const updatedEmp = freshEmployees?.find(e => e.id === selectedEmployee.id);
            if (updatedEmp) {
                handleSelectEmployee(updatedEmp);
            }
        } catch (error) {
            console.error('Error updating employee permissions:', error);
            setErrorMessage(error.response?.data?.message || 'Failed to update access control. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    // Filters and search logic
    const filteredEmployees = useMemo(() => {
        return employees.filter(emp => {
            const name = `${emp.user?.firstName || ''} ${emp.user?.lastName || ''}`.toLowerCase();
            const email = (emp.user?.email || '').toLowerCase();
            const matchesSearch = name.includes(searchTerm.toLowerCase()) || email.includes(searchTerm.toLowerCase());

            if (selectedRoleFilter === 'All') return matchesSearch;

            const hasRole = emp.user?.roles?.some(r => r.name === selectedRoleFilter);
            return matchesSearch && hasRole;
        });
    }, [employees, searchTerm, selectedRoleFilter]);

    // Statistics counts
    const stats = useMemo(() => {
        const total = employees.length;
        const admins = employees.filter(e => e.user?.roles?.some(r => ['Admin', 'Super Admin', 'ADMIN'].includes(r.name))).length;
        const customPerms = employees.filter(e => e.user?.permissions?.length > 0).length;
        return { total, admins, customPerms };
    }, [employees]);

    // Grouping of permission list by resource types
    const groupedPermissions = useMemo(() => {
        return permissions.reduce((acc, perm) => {
            if (!acc[perm.resource]) acc[perm.resource] = [];
            acc[perm.resource].push(perm);
            return acc;
        }, {});
    }, [permissions]);

    // Check if the current user is an Admin
    const isCurrentUserAdmin = isAdminUser(loggedInUser);

    if (!isCurrentUserAdmin) {
        return (
            <div className="min-h-screen bg-muted/60 flex flex-col items-center justify-center p-6">
                <div className="bg-card rounded-lg p-8 max-w-md w-full border border-border text-center shadow-sm">
                    <div className="w-16 h-16 bg-red-100 rounded-lg flex items-center justify-center text-red-600 mx-auto mb-6">
                        <Lock size={32} />
                    </div>
                    <h2 className="text-2xl font-bold text-foreground">Access Denied</h2>
                    <p className="text-muted-foreground mt-2">
                        Only administrators are authorized to access and modify user access control policies and permission layers.
                    </p>
                    <button
                        onClick={() => window.history.back()}
                        className="mt-6 inline-flex items-center px-6 py-2.5 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl transition-all shadow-md "
                    >
                        Go Back
                    </button>
                </div>
            </div>
        );
    }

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
                <div className="p-3 sm:p-4 md:p-5 flex-1">
                    <div className="max-w-7xl mx-auto space-y-3">
                        <p className="text-muted-foreground text-xs">Roles and direct permission overlays</p>

                        <div className="grid grid-cols-3 gap-2.5">
                            {[
                                { label: 'Users', value: stats.total, icon: Users, tone: 'text-primary bg-primary/10' },
                                { label: 'Admins', value: stats.admins, icon: Shield, tone: 'text-primary bg-primary/10' },
                                { label: 'Custom overlays', value: stats.customPerms, icon: Sliders, tone: 'text-amber-600 bg-amber-50' },
                            ].map((s) => (
                                <div key={s.label} className="bg-card rounded-lg border border-border px-3 py-2.5 flex items-center gap-2.5">
                                    <div className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${s.tone}`}>
                                        <s.icon size={15} />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide truncate">{s.label}</p>
                                        <h3 className="text-lg font-semibold text-foreground tabular-nums leading-tight">{s.value}</h3>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                            <div className="lg:col-span-5 bg-card border border-border rounded-lg overflow-hidden flex flex-col max-h-[calc(100vh-8rem)] lg:sticky lg:top-16 self-start">
                                <div className="px-3 py-2.5 border-b border-border bg-muted/40 space-y-2">
                                    <div className="relative">
                                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={13} />
                                        <input
                                            type="text"
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                            placeholder="Search users…"
                                            className="w-full h-8 pl-8 pr-3 bg-background border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-primary text-xs"
                                        />
                                    </div>
                                    <div className="flex items-center gap-1 overflow-x-auto">
                                        {['All', 'Admin', 'Manager', 'Employee'].map((roleFilter) => (
                                            <button
                                                key={roleFilter}
                                                onClick={() => setSelectedRoleFilter(roleFilter)}
                                                className={`h-6 px-2 rounded text-[10px] font-medium transition-colors border shrink-0 ${
                                                    selectedRoleFilter === roleFilter
                                                        ? 'bg-primary border-primary text-white'
                                                        : 'bg-card border-border text-muted-foreground hover:bg-muted'
                                                }`}
                                            >
                                                {roleFilter === 'All' ? 'All' : roleFilter}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex-1 overflow-y-auto divide-y divide-border/60">
                                    {loading ? (
                                        [1, 2, 3, 4].map(i => (
                                            <div key={i} className="px-3 py-2.5 animate-pulse flex items-center gap-2.5">
                                                <div className="w-8 h-8 bg-muted rounded-full" />
                                                <div className="space-y-1.5 flex-1">
                                                    <div className="h-3 bg-muted rounded w-2/3" />
                                                    <div className="h-2.5 bg-muted rounded w-1/2" />
                                                </div>
                                            </div>
                                        ))
                                    ) : filteredEmployees.length === 0 ? (
                                        <div className="p-6 text-center text-muted-foreground">
                                            <AlertCircle className="mx-auto opacity-40 mb-2" size={24} />
                                            <p className="text-xs">No users found</p>
                                        </div>
                                    ) : (
                                        filteredEmployees.map((emp) => {
                                            const isSelected = selectedEmployee?.id === emp.id;
                                            const employeeName = emp.user?.name || `${emp.user?.firstName || ''} ${emp.user?.lastName || ''}`.trim() || 'No Name';
                                            return (
                                                <button
                                                    key={emp.id}
                                                    onClick={() => handleSelectEmployee(emp)}
                                                    className={`w-full px-3 py-2 flex items-center justify-between text-left transition-colors hover:bg-muted/40 ${
                                                        isSelected ? 'bg-primary/10 border-l-2 border-l-primary' : ''
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                        <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center text-primary text-xs font-semibold uppercase shrink-0">
                                                            {emp.user?.avatar ? (
                                                                <img src={emp.user.avatar} alt="" className="w-8 h-8 rounded-full object-cover" />
                                                            ) : (
                                                                employeeName.charAt(0)
                                                            )}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <h4 className="font-medium text-foreground text-xs truncate flex items-center gap-1.5">
                                                                {employeeName}
                                                                {emp.user?.id === loggedInUser?.id && (
                                                                    <span className="text-[9px] bg-muted text-muted-foreground px-1 py-0.5 rounded">You</span>
                                                                )}
                                                            </h4>
                                                            <p className="text-muted-foreground text-[10px] truncate">{emp.user?.email}</p>
                                                            <div className="flex items-center gap-1 mt-1 flex-wrap">
                                                                {emp.user?.roles?.map((r) => (
                                                                    <span
                                                                        key={r.id}
                                                                        className={`text-[9px] font-medium px-1.5 py-0.5 rounded border ${
                                                                            ['Admin', 'Super Admin', 'ADMIN'].includes(r.name)
                                                                                ? 'bg-red-50 border-red-200 text-red-600'
                                                                                : r.name === 'Manager'
                                                                                    ? 'bg-amber-50 border-amber-200 text-amber-600'
                                                                                    : 'bg-muted border-border text-muted-foreground'
                                                                        }`}
                                                                    >
                                                                        {r.name}
                                                                    </span>
                                                                ))}
                                                                {emp.user?.permissions?.length > 0 && (
                                                                    <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-primary/10 text-primary">
                                                                        +{emp.user.permissions.length}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <ChevronRight className={`text-muted-foreground shrink-0 ${isSelected ? 'text-primary' : ''}`} size={14} />
                                                </button>
                                            );
                                        })
                                    )}
                                </div>
                            </div>

                            <div className="lg:col-span-7">
                                {selectedEmployee ? (
                                    <div className="bg-card border border-border rounded-lg overflow-hidden flex flex-col">
                                        <div className="px-3.5 py-2.5 border-b border-border bg-muted/40 flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <div className="w-8 h-8 bg-primary text-white rounded-md flex items-center justify-center text-xs font-semibold uppercase shrink-0">
                                                    {selectedEmployee.user?.firstName?.charAt(0) || 'U'}
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className="text-sm font-semibold text-foreground truncate">
                                                        {selectedEmployee.user?.firstName} {selectedEmployee.user?.lastName}
                                                    </h3>
                                                    <p className="text-[10px] text-muted-foreground">
                                                        Code: <span className="font-medium text-foreground">{selectedEmployee.employeeCode || 'N/A'}</span>
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={handleResetToDefault}
                                                className="inline-flex items-center gap-1 h-7 px-2 bg-background border border-border text-muted-foreground hover:text-foreground rounded-md text-[11px] font-medium transition-colors"
                                                title="Clear direct overlays"
                                            >
                                                <RotateCcw size={12} />
                                                Reset
                                            </button>
                                        </div>

                                        {successMessage && (
                                            <div className="mx-3 mt-3 p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-md flex items-center gap-2 text-xs font-medium">
                                                <UserCheck size={14} className="text-emerald-600 shrink-0" />
                                                <span>{successMessage}</span>
                                            </div>
                                        )}
                                        {errorMessage && (
                                            <div className="mx-3 mt-3 p-2.5 bg-red-50 border border-red-200 text-red-800 rounded-md flex items-center gap-2 text-xs font-medium">
                                                <AlertCircle size={14} className="text-red-600 shrink-0" />
                                                <span>{errorMessage}</span>
                                            </div>
                                        )}

                                        <div className="p-3.5 space-y-4">
                                            <div className="space-y-2">
                                                <div className="flex items-center gap-1.5">
                                                    <Shield size={14} className="text-primary" />
                                                    <h4 className="text-xs font-semibold text-foreground">Security Roles</h4>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                                                    {roles.map(role => {
                                                        const isSelected = selectedRoleIds.includes(role.id);
                                                        return (
                                                            <button
                                                                type="button"
                                                                key={role.id}
                                                                onClick={() => handleToggleRole(role.id)}
                                                                className={`flex items-center justify-between px-2.5 py-2 rounded-md border text-left transition-colors ${
                                                                    isSelected
                                                                        ? 'bg-primary border-primary text-white'
                                                                        : 'bg-card border-border text-muted-foreground hover:border-primary/40'
                                                                }`}
                                                            >
                                                                <div className="min-w-0">
                                                                    <span className="text-[11px] font-semibold block truncate">{role.name}</span>
                                                                    <span className={`text-[10px] block line-clamp-1 ${isSelected ? 'text-white/70' : 'text-muted-foreground'}`}>
                                                                        {role.description || 'Default permissions'}
                                                                    </span>
                                                                </div>
                                                                {isSelected && <Check size={13} className="shrink-0 ml-1" />}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <div className="flex items-center gap-1.5">
                                                    <Sliders size={14} className="text-primary" />
                                                    <h4 className="text-xs font-semibold text-foreground">Direct Overlays</h4>
                                                </div>
                                                <div className="space-y-2">
                                                    {Object.entries(groupedPermissions).map(([resource, perms]) => {
                                                        const resourcePermIds = perms.map(p => p.id);
                                                        const isAllSelected = resourcePermIds.every(id => selectedPermissionIds.includes(id));

                                                        return (
                                                            <div key={resource} className="bg-muted/30 border border-border rounded-md p-2.5 space-y-1.5">
                                                                <div className="flex items-center justify-between pb-1.5 border-b border-border/60">
                                                                    <span className="text-[11px] font-semibold text-foreground capitalize">{resource}</span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleSelectAllPermissionsOfResource(resource, permissions)}
                                                                        className="text-[10px] text-primary font-medium"
                                                                    >
                                                                        {isAllSelected ? 'Deselect' : 'Select all'}
                                                                    </button>
                                                                </div>
                                                                <div className="space-y-1">
                                                                    {perms.map(perm => {
                                                                        const isChecked = selectedPermissionIds.includes(perm.id);
                                                                        return (
                                                                            <div
                                                                                key={perm.id}
                                                                                className="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-card border border-border/60"
                                                                            >
                                                                                <span className="text-[11px] text-foreground">
                                                                                    {getPermissionSentence(perm.action, perm.resource)}
                                                                                </span>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handleTogglePermission(perm.id)}
                                                                                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                                                                                        isChecked ? 'bg-primary' : 'bg-border'
                                                                                    }`}
                                                                                >
                                                                                    <span
                                                                                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-card shadow transition ${
                                                                                            isChecked ? 'translate-x-4' : 'translate-x-0'
                                                                                        }`}
                                                                                    />
                                                                                </button>
                                                                            </div>
                                                                        );
                                                                    })}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="px-3.5 py-2.5 bg-muted/40 border-t border-border flex items-center justify-between gap-2">
                                            <p className="hidden sm:block text-[10px] text-muted-foreground">
                                                Updates apply to the active session immediately.
                                            </p>
                                            <div className="flex gap-1.5 w-full sm:w-auto justify-end">
                                                <button
                                                    type="button"
                                                    disabled={saving}
                                                    onClick={() => setSelectedEmployee(null)}
                                                    className="h-8 px-3 text-[11px] font-medium text-muted-foreground hover:bg-muted rounded-md transition-colors"
                                                >
                                                    Cancel
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={saving}
                                                    onClick={handleSaveChanges}
                                                    className="h-8 px-3 bg-primary hover:bg-primary/90 text-white text-[11px] font-medium rounded-md transition-colors flex items-center gap-1.5 disabled:opacity-50"
                                                >
                                                    {saving ? (
                                                        <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                                    ) : (
                                                        <Save size={13} />
                                                    )}
                                                    {saving ? 'Saving…' : 'Save'}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="bg-card border border-dashed border-border rounded-lg p-10 text-center text-muted-foreground flex flex-col items-center justify-center min-h-[280px]">
                                        <div className="w-11 h-11 bg-muted rounded-full flex items-center justify-center text-primary/60 mb-3">
                                            <KeyRound size={20} />
                                        </div>
                                        <h3 className="text-sm font-semibold text-foreground">Select an employee</h3>
                                        <p className="text-xs text-muted-foreground max-w-xs mt-1">
                                            Pick someone from the list to edit roles and permission overlays.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default UserPermissionsPage;
