import React, { useState, useMemo } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Select from '../../../components/ui/Select';

const EmployeeActions = ({
  employees = [], // Add this prop
  selectedEmployees,
  onAddEmployee,
  onBulkAction,
  onImportEmployees,
  onExportEmployees
}) => {
  const [bulkAction, setBulkAction] = useState('');

  const bulkActionOptions = [
    { value: '', label: 'Select bulk action...' },
    { value: 'activate', label: 'Activate Selected' },
    { value: 'deactivate', label: 'Deactivate Selected' },
    { value: 'export', label: 'Export Selected' },
    { value: 'delete', label: 'Delete Selected' },
    { value: 'assign-manager', label: 'Assign Manager' },
    { value: 'change-department', label: 'Change Department' },
    { value: 'bulk-check-in', label: 'Bulk Check-in' },
    { value: 'send-notification', label: 'Send Notification' }
  ];

  const handleBulkAction = () => {
    if (bulkAction && selectedEmployees?.length > 0) {
      onBulkAction(bulkAction, selectedEmployees);
      setBulkAction('');
    }
  };

  const handleFileImport = (event) => {
    const file = event?.target?.files?.[0];
    if (file) {
      onImportEmployees(file);
      event.target.value = '';
    }
  };

  // Calculate counts dynamically
  const employeeCounts = useMemo(() => {
    const total = employees.length;
    const active = employees.filter(e => e.status?.toLowerCase() === 'active').length;
    const inactive = employees.filter(e => e.status?.toLowerCase() === 'in-active' || e.status?.toLowerCase() === 'inactive').length;
    const pending = employees.filter(e => e.status?.toLowerCase() === 'pending').length;
    const terminated = employees.filter(e => e.status?.toLowerCase() === 'terminated').length;

    return { total, active, inactive, pending, terminated };
  }, [employees]);

  const stats = [
    { label: 'Total', count: employeeCounts.total, color: 'text-foreground' },
    { label: 'Active', count: employeeCounts.active, color: 'text-emerald-600' },
    { label: 'Pending', count: employeeCounts.pending, color: 'text-amber-600' },
    { label: 'Inactive', count: employeeCounts.inactive, color: 'text-muted-foreground' },
    { label: 'Terminated', count: employeeCounts.terminated, color: 'text-rose-600' },
  ];

  return (
    <div className="bg-card border-b border-border">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={onAddEmployee}
            className="inline-flex items-center justify-center gap-1.5 h-8 px-3 bg-primary text-white font-medium rounded-md text-xs hover:bg-primary/90 transition-colors"
          >
            <Icon name="Plus" size={14} />
            <span>Add Employee</span>
          </button>

          <div className="relative">
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileImport}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
            />
            <div className="inline-flex items-center gap-1.5 h-8 px-2.5 border border-border bg-card text-foreground font-medium rounded-md text-xs hover:bg-muted/60 transition-colors">
              <Icon name="Upload" size={13} />
              <span>Import</span>
            </div>
          </div>

          <button
            onClick={onExportEmployees}
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 border rounded-md text-xs font-medium transition-colors ${
              selectedEmployees?.length > 0
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 hover:bg-emerald-100'
                : 'border-border bg-card text-foreground hover:bg-muted/60'
            }`}
            title={selectedEmployees?.length > 0 ? `Download Excel for ${selectedEmployees.length} selected` : 'Download Excel for all employees'}
          >
            <Icon name="FileSpreadsheet" size={13} className={selectedEmployees?.length > 0 ? 'text-emerald-600' : 'text-muted-foreground'} />
            <span>{selectedEmployees?.length > 0 ? `Export (${selectedEmployees.length})` : 'Export'}</span>
          </button>

          {selectedEmployees?.length > 0 && (
            <div className="flex items-center gap-1.5 pl-1.5 ml-0.5 border-l border-border">
              <span className="text-[11px] font-medium text-primary px-1">{selectedEmployees.length} selected</span>
              <div className="relative">
                <select
                  value={bulkAction}
                  onChange={(e) => setBulkAction(e.target.value)}
                  className="appearance-none h-8 pl-2.5 pr-7 border border-border bg-card text-foreground font-medium rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-ring/20"
                >
                  {bulkActionOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                </select>
                <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
                  <Icon name="ChevronDown" size={13} />
                </div>
              </div>
              <button
                onClick={handleBulkAction}
                disabled={!bulkAction}
                className="h-8 px-2.5 bg-foreground text-background font-medium rounded-md text-xs disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Apply
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {stats.map((stat) => (
            <div key={stat.label} className="flex items-baseline gap-1">
              <span className={`text-sm font-semibold tabular-nums leading-none ${stat.color}`}>{stat.count}</span>
              <span className="text-[10px] text-muted-foreground">{stat.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default EmployeeActions;