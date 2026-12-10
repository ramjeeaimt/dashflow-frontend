import React, { useState, useEffect } from 'react';
import useAuthStore from '../../../store/useAuthStore';
import api from '../../../api/client';
import Button from '../../../components/ui/Button';
import Icon from '../../../components/AppIcon';
import Select from '../../../components/ui/Select';
import ModalBehavior from '../../../components/ui/ModalBehavior';

const ManagerList = () => {
    const { user } = useAuthStore();
    const [managers, setManagers] = useState([]);
    const [allEmployees, setAllEmployees] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([]);
    const [isSaving, setIsSaving] = useState(false);
    const [deletingId, setDeletingId] = useState(null);

    const fetchData = async () => {
        if (!user?.company?.id) return;
        try {
            setLoading(true);
            const response = await api.get(`/employees?companyId=${user.company.id}&t=${Date.now()}`);
            let employeesData = [];
            if (Array.isArray(response.data)) {
                employeesData = response.data;
            } else if (response.data && Array.isArray(response.data.data)) {
                employeesData = response.data.data;
            }

            // Dual-layer filter (Support both new RBAC and legacy role string)
            const managerList = employeesData.filter(emp =>
                emp.user?.roles?.some(r => r.name?.toLowerCase() === 'manager') ||
                emp.role?.toLowerCase() === 'manager'
            );
            
            setManagers(managerList);
            setAllEmployees(employeesData);
        } catch (error) {
            console.error('Failed to fetch data:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [user]);

    const handleAssignManagers = async () => {
        if (selectedEmployeeIds.length === 0) return;
        try {
            setIsSaving(true);
            console.log('[ManagerList] Starting assignment for:', selectedEmployeeIds);
            
            await api.post('/employees/bulk-managers', { employeeIds: selectedEmployeeIds });
            console.log('[ManagerList] POST Success - Closing modal');
            
            setIsModalOpen(false);
            setSelectedEmployeeIds([]);
            
            // Trigger GET immediately with a follow-up after a short delay
            console.log('[ManagerList] Triggering GET refresh');
            await fetchData(); 
            
            setTimeout(() => fetchData(), 1000); // Insurance call
            
            alert('Managers assigned successfully!');
        } catch (error) {
            console.error('[ManagerList] Assignment Error:', error);
            alert('Failed: ' + (error.response?.data?.message || error.message));
        } finally {
            setIsSaving(false);
        }
    };

    const handleRemoveManager = async (employeeId) => {
        if (!window.confirm('Are you sure you want to remove this manager role? The user will remain an active employee.')) return;
        try {
            setDeletingId(employeeId);
            await api.delete(`/employees/${employeeId}/manager-role`);
            await fetchData();
        } catch (error) {
            console.error('Failed to remove manager role:', error);
            alert('Failed to remove manager role');
        } finally {
            setDeletingId(null);
        }
    };

    // Filter out employees who are already managers (either by role or string field)
    const nonManagerOptions = allEmployees
        .filter(emp => 
            !emp.user?.roles?.some(r => r.name?.toLowerCase() === 'manager') &&
            emp.role?.toLowerCase() !== 'manager'
        )
        .map(emp => ({
            value: emp.id,
            label: `${emp.user?.firstName} ${emp.user?.lastName} (${emp.role || 'Employee'})`
        }));

    return (
        <div className="space-y-2">
            <div className="flex justify-between items-center gap-2">
                <p className="text-[11px] text-muted-foreground">
                    Manager portal login uses password <span className="font-medium text-foreground">pasword123</span>.
                </p>
                <div className="flex space-x-1.5 shrink-0">
                    <Button variant="outline" size="xs" onClick={() => fetchData()} iconName="RefreshCw">
                        Refresh
                    </Button>
                    <Button size="xs" onClick={() => setIsModalOpen(true)} iconName="Plus">
                        Add Manager
                    </Button>
                </div>
            </div>

            {loading ? (
                <div className="flex justify-center py-6">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary"></div>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                    {managers.map((manager) => (
                        <div key={manager.id} className="group relative px-3 py-2 border border-border rounded-md bg-card">
                            <div className="flex items-center gap-2.5 pr-6">
                                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-[11px] shrink-0">
                                    {manager.user?.firstName?.[0]}{manager.user?.lastName?.[0]}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-semibold text-xs truncate">
                                        {manager.user?.firstName} {manager.user?.lastName}
                                    </h3>
                                    <div className="flex items-center text-[11px] text-muted-foreground">
                                        <Icon name="Mail" size={11} className="mr-1 shrink-0" />
                                        <span className="truncate">{manager.user?.email}</span>
                                    </div>
                                    <div className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-green-100 text-green-800 mt-1">
                                        Manager
                                    </div>
                                </div>
                            </div>
                            
                            <button 
                                onClick={() => handleRemoveManager(manager.id)}
                                disabled={deletingId === manager.id}
                                className="absolute top-2 right-2 p-1 text-muted-foreground/60 hover:text-destructive transition-colors disabled:opacity-50"
                                title="Remove Manager Role"
                            >
                                {deletingId === manager.id ? (
                                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-destructive border-t-transparent" />
                                ) : (
                                    <Icon name="Trash" size={13} />
                                )}
                            </button>
                        </div>
                    ))}
                    
                    {managers.length === 0 && (
                        <div className="col-span-full border border-dashed border-border rounded-md py-8 flex flex-col items-center justify-center text-center">
                            <Icon name="Users" size={18} className="text-muted-foreground mb-1.5" />
                            <h3 className="text-xs font-medium text-foreground">No managers found</h3>
                            <p className="text-[11px] text-muted-foreground mt-0.5 max-w-sm px-4">
                                Add a manager to promote an existing employee.
                            </p>
                        </div>
                    )}
                </div>
            )}

            {isModalOpen  && <ModalBehavior onClose={() => setIsModalOpen(false)} />}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
                    <div className="bg-background p-4 rounded-lg w-full max-w-md shadow-sm">
                        <div className="flex justify-between items-start mb-3">
                            <div>
                                <h3 className="text-sm font-semibold">Promote to Manager</h3>
                                <p className="text-[11px] text-muted-foreground mt-0.5">Select employees to give manager access.</p>
                            </div>
                            <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground">
                                <Icon name="X" size={16} />
                            </button>
                        </div>

                        <div className="space-y-3">
                            <Select
                                size="sm"
                                label="Employees"
                                options={nonManagerOptions}
                                value={selectedEmployeeIds}
                                onChange={(val) => Array.isArray(val) ? setSelectedEmployeeIds(val) : setSelectedEmployeeIds([val])}
                                placeholder="Search and select employees..."
                                multiple
                                className="w-full"
                                searchable
                            />

                            <div className="bg-primary/10 border-l-2 border-primary px-2.5 py-2 rounded-r">
                                <p className="text-[11px] text-primary">
                                    They get a separate manager password: <span className="font-semibold">pasword123</span>. Employee login stays the same.
                                </p>
                            </div>

                            <div className="flex justify-end space-x-2">
                                <Button variant="ghost" size="xs" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                                <Button 
                                    size="xs"
                                    onClick={handleAssignManagers} 
                                    loading={isSaving}
                                    disabled={selectedEmployeeIds.length === 0}
                                >
                                    Assign ({selectedEmployeeIds.length})
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManagerList;
