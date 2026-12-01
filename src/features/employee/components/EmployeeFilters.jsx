import React from 'react';
import Icon from '../../../components/AppIcon';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import Button from '../../../components/ui/Button';

const EmployeeFilters = ({ 
  searchTerm, 
  onSearchChange, 
  filters,  
  onFilterChange, 
  onClearFilters,
  resultCount 
}) => {



  const departmentOptions = [
    { value: '', label: 'All Departments' },
    { value: 'engineering', label: 'Engineering' },
    { value: 'marketing', label: 'Marketing' },
    { value: 'sales', label: 'Sales' },
    { value: 'hr', label: 'Human Resources' },
    { value: 'finance', label: 'Finance' },
    { value: 'operations', label: 'Operations' },
    { value: 'design', label: 'Design' },
    { value: 'support', label: 'Customer Support' }
  ];

  const branchOptions = [
    { value: '', label: 'All Branches' },
    { value: 'headquarters', label: 'Headquarters' },
    { value: 'new-york', label: 'New York Office' },
    { value: 'san-francisco', label: 'San Francisco Office' },
    { value: 'london', label: 'London Office' },
    { value: 'singapore', label: 'Singapore Office' },
    { value: 'remote', label: 'Remote' }
  ];

  const employmentTypeOptions = [
    { value: '', label: 'All Types' },
    { value: 'full-time', label: 'Full-time' },
    { value: 'part-time', label: 'Part-time' },
    { value: 'contract', label: 'Contract' },
    { value: 'intern', label: 'Intern' },
    { value: 'consultant', label: 'Consultant' }
  ];

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
    { value: 'pending', label: 'Pending' },
    { value: 'terminated', label: 'Terminated' }
  ];

  const hasActiveFilters = filters?.department || filters?.branch || filters?.employmentType || filters?.status;

  const filterFields = [
    { value: filters?.department, options: departmentOptions, key: 'department' },
    { value: filters?.branch, options: branchOptions, key: 'branch' },
    { value: filters?.employmentType, options: employmentTypeOptions, key: 'employmentType' },
    { value: filters?.status, options: statusOptions, key: 'status' },
  ];

  return (
    <div className="bg-card border-b border-border px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64 sm:flex-none">
          <input
            type="text"
            placeholder="Search name, email, or ID"
            value={searchTerm}
            onChange={(e) => onSearchChange(e?.target?.value)}
            className="w-full h-8 pl-8 pr-3 bg-background border border-border text-xs rounded-md focus:outline-none focus:ring-2 focus:ring-ring/20 focus:border-primary/40 font-medium placeholder:text-muted-foreground/70"
          />
          <Icon
            name="Search"
            size={14}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
        </div>

        {filterFields.map((f) => (
          <div key={f.key} className="relative w-[calc(50%-0.25rem)] sm:w-[148px]">
            <select
              value={f.value}
              onChange={(e) => onFilterChange(f.key, e.target.value)}
              className="w-full appearance-none h-8 pl-2.5 pr-7 border border-border bg-background text-xs font-medium rounded-md text-foreground focus:outline-none focus:ring-2 focus:ring-ring/20 cursor-pointer"
            >
              {f.options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
            <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
              <Icon name="ChevronDown" size={13} />
            </div>
          </div>
        ))}

        <div className="flex items-center gap-2 ml-auto">
          <span className="text-[11px] text-muted-foreground whitespace-nowrap">
            <span className="font-semibold text-foreground">{resultCount}</span> shown
          </span>
          {hasActiveFilters && (
            <button
              onClick={onClearFilters}
              className="h-8 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmployeeFilters;