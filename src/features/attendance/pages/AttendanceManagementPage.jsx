import React, { useState, useEffect } from 'react';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import { getISTDateString } from '../../../utils/dateUtils';
import {
  AttendanceTable,
  AttendanceFilters,
  AttendanceAnalytics,
  AttendanceActions,
  AttendanceHistoryModal,
  AttendanceModal,
  TakeAttendanceModal,
  WFHRequestManager,
  useAttendanceStore
} from 'features/attendance';
import useAuthStore from '../../../store/useAuthStore';
import Icon from '../../../components/AppIcon';
import api from '../../../api/client';
import { isAdminUser } from '../../../config/roles';

const colorMap = {
  slate: { bg: 'bg-muted/60', border: 'border-border', text: 'text-foreground', icon: 'text-muted-foreground/70', label: 'text-muted-foreground/70' },
  emerald: { bg: 'bg-emerald-50', border: 'border-emerald-100', text: 'text-emerald-700', icon: 'text-emerald-600', label: 'text-emerald-600/70' },
  rose: { bg: 'bg-rose-50', border: 'border-rose-100', text: 'text-rose-700', icon: 'text-rose-600', label: 'text-rose-600/70' },
  amber: { bg: 'bg-amber-50', border: 'border-amber-100', text: 'text-amber-700', icon: 'text-amber-600', label: 'text-amber-600/70' },
  sky: { bg: 'bg-primary/10', border: 'border-border', text: 'text-primary', icon: 'text-primary', label: 'text-primary/70' },
};

const StatCard = ({ label, value, icon, color }) => {
  const c = colorMap[color] || colorMap.slate;
  return (
    <div className={`${c.bg} border ${c.border} px-3 py-2.5 rounded-lg`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`text-lg font-semibold ${c.text} tracking-tight leading-none`}>{value ?? 0}</span>
        <div className={`w-7 h-7 bg-card rounded-md flex items-center justify-center ${c.icon} border ${c.border}`}>
          <Icon name={icon} size={14} />
        </div>
      </div>
      <p className={`text-[10px] font-medium uppercase tracking-wide ${c.label} mt-1.5`}>{label}</p>
    </div>
  );
};

const AttendanceManagement = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { user, isAuthenticated } = useAuthStore();
  const {
    attendanceData,
    filteredData,
    employees,
    analyticsData,
    loading,
    filters,
    fetchAttendanceData,
    setFilters,
    checkIn,
    checkOut,
    updateRecord,
    createRecord
  } = useAttendanceStore();

  const [selectedEmployees, setSelectedEmployees] = useState([]);
  const [showAnalytics, setShowAnalytics] = useState(true);
  const [wfhOpen, setWfhOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isTakeAttendanceOpen, setIsTakeAttendanceOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [historyEmployee, setHistoryEmployee] = useState(null);


  const isAdmin = isAdminUser(user);

  useEffect(() => {
    if (isAuthenticated && user?.company?.id) {
      fetchAttendanceData(user.company.id);
    }
  }, [user, isAuthenticated, fetchAttendanceData]);

  useEffect(() => {
    if (!wfhOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setWfhOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [wfhOpen]);

  const handleCheckIn = async (employeeId) => {
    if (!window.confirm('Are you sure you want to check in this employee?')) return;
    const label = window.prompt('Enter check-in label/reason (e.g. Late check, etc.):');
    if (label === null) return;
    try {
      await checkIn(employeeId, user.company.id, label);
      alert('Check-in successful');
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to check in');
    }
  };

  const handleCheckOut = async (attendanceId) => {
    if (!window.confirm('Are you sure you want to check out this employee?')) return;
    const label = window.prompt('Enter check-out label/reason (e.g. Early departure, Finished work, etc.):');
    if (label === null) return;
    const notes = window.prompt('Enter checkout notes (optional):');
    if (notes === null) return;
    try {
      await checkOut(attendanceId, user.company.id, notes, label);
      alert('Check-out successful');
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to check out');
    }
  };

  const handleFilterChange = (newFilters) => {
    setFilters(newFilters);
  };

  const handleSaveAttendance = async (data) => {
    try {
      await createRecord(data, user.company.id);
      setIsModalOpen(false);
      alert('Attendance record created successfully');
    } catch (error) {
      alert('Failed to create attendance record');
    }
  };

  const handleUpdateAttendance = async (id, data) => {
    try {
      await updateRecord(id, data, user.company.id);
      alert('Attendance record updated successfully');
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to update attendance record');
    }
  };

  const handleRevoke = async (employeeId) => {
    if (!window.confirm('Are you sure you want to revoke today\'s attendance for this employee? This will delete their current check-in/out record.')) return;
    try {
      await useAttendanceStore.getState().revokeAttendance(employeeId, user.company.id);
      alert('Attendance revoked successfully. Employee can now check in again.');
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to revoke attendance');
    }
  };

  const handleSaveBulkAttendance = async (records) => {
    try {
      for (const record of records) {
        await createRecord(record, user.company.id);
      }
      setIsTakeAttendanceOpen(false);
      alert('Attendance records saved successfully');
    } catch (error) {
      alert('Failed to save some attendance records');
    }
  };

  const handleViewHistory = (employee) => {
    setHistoryEmployee(employee);
    setIsHistoryModalOpen(true);
  };

  const handleToggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  const handleBulkAction = async (action, employeeIds) => {
    if (!employeeIds || employeeIds.length === 0) {
      alert('Please select employees first');
      return;
    }

    if (action === 'mark_present') {
      const label = window.prompt('Enter label/reason for bulk check-in (e.g. On Time, Training, etc.):');
      if (label === null) return;
      try {
        await useAttendanceStore.getState().bulkCheckIn(employeeIds, user.company.id, 'Bulk Check-in', label);
        alert(`Successfully marked ${employeeIds.length} employees as present`);
      } catch (error) {
        alert('Failed to execute bulk check-in');
      }
    } else if (action === 'mark_half_day') {
      if (!window.confirm(`Mark ${employeeIds.length} selected employee(s) as half-day? This will affect their payroll.`)) return;
      try {
        for (const empId of employeeIds) {
          const today = new Date().toISOString().split('T')[0];
          await useAttendanceStore.getState().updateRecord(empId, { status: 'half-day', notes: 'Marked half-day by admin' }, user.company.id);
        }
        alert(`${employeeIds.length} employee(s) marked as half-day`);
      } catch (error) {
        alert('Failed to mark half-day for some employees');
      }
    } else if (action === 'mark_absent') {
      if (!window.confirm(`Mark ${employeeIds.length} selected employee(s) as absent?`)) return;
      try {
        for (const empId of employeeIds) {
          await useAttendanceStore.getState().updateRecord(empId, { status: 'absent', notes: 'Marked absent by admin' }, user.company.id);
        }
        alert(`${employeeIds.length} employee(s) marked as absent`);
      } catch (error) {
        alert('Failed to mark absent for some employees');
      }
    } else {
      console.log(`Bulk action ${action} for employees:`, employeeIds);
    }
  };

  const handleExportReport = () => {
    console.log('Exporting attendance report...');
    alert('Report generation started');
  };

  const handleManualEntry = () => {
    setIsModalOpen(true);
  };

  const handleTakeAttendance = () => {
    setIsTakeAttendanceOpen(true);
  };

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const toggleMobileSidebar = () => {
    setIsMobileSidebarOpen(!isMobileSidebarOpen);
  };

  const attendanceStats = {
    totalEmployees: employees?.length || 0,
    presentToday: attendanceData?.filter((emp) => emp?.hasRecord && emp?.status !== 'not_checked_in')?.length || 0,
    absentToday: employees?.length - (attendanceData?.filter((emp) => emp?.hasRecord && emp?.status !== 'not_checked_in')?.length || 0),
    lateArrivals: attendanceData?.filter((emp) => emp?.hasRecord && emp?.status === 'late')?.length || 0,
    earlyCheckins: attendanceData?.filter((emp) => emp?.hasRecord && emp?.status === 'early_checkin')?.length || 0,
    earlyDepartures: attendanceData?.filter((emp) => emp?.hasRecord && emp?.status === 'early_departure')?.length || 0,
    checkedOutTotal: attendanceData?.filter((emp) => emp?.hasRecord && emp?.checkOutTime && emp?.checkOutTime !== '--')?.length || 0,
  };

  return (
    <div className="min-h-screen bg-background">
      <Header onToggleSidebar={toggleMobileSidebar} />
      <Sidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
      />
      <main className={`transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'} pt-14 pb-6`}>
        <div className="p-3 sm:p-4 md:p-5 max-w-[1600px] mx-auto space-y-4">

          {/* Header Section */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">Daily presence, check-ins, and exceptions.</p>
            <button
              onClick={() => setShowAnalytics(!showAnalytics)}
              className={`inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-md transition-colors border ${showAnalytics
 ? 'bg-primary/10 border-border text-primary'
 : 'bg-card border-border text-muted-foreground hover:bg-muted/60'
 }`}
            >
              <Icon name="BarChart2" size={14} />
              <span>{showAnalytics ? 'Hide Analytics' : 'Show Analytics'}</span>
            </button>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            <StatCard label="Total Team" value={attendanceStats?.totalEmployees} icon="Users" color="slate" />
            <StatCard label="Present" value={attendanceStats?.presentToday} icon="UserCheck" color="emerald" />
            <StatCard label="Absent" value={attendanceStats?.absentToday} icon="UserX" color="rose" />
            <StatCard label="Late" value={attendanceStats?.lateArrivals} icon="Clock" color="amber" />
            <StatCard label="Early Check-in" value={attendanceStats?.earlyCheckins} icon="Sun" color="sky" />
          </div>

          {/* Analytics Panel */}
          {showAnalytics &&
            <div>
              <AttendanceAnalytics analyticsData={analyticsData} />
            </div>
          }


          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setWfhOpen(true)}
              className="w-full flex items-center gap-2 h-9 px-3 bg-card border border-border rounded-lg text-left hover:bg-muted/40 transition-colors"
            >
              <Icon name="Home" size={14} className="text-primary shrink-0" />
              <span className="text-xs font-medium text-foreground">Work from home requests</span>
              <span className="text-[11px] text-muted-foreground hidden sm:inline">Pending and history</span>
              <Icon name="ChevronRight" size={14} className="ml-auto text-muted-foreground shrink-0" />
            </button>
            <AttendanceActions
              selectedEmployees={selectedEmployees}
              onBulkAction={handleBulkAction}
              onExportReport={handleExportReport}
              onManualEntry={handleManualEntry}
              onTakeAttendance={handleTakeAttendance}
              totalRecords={filteredData?.length}
            />
            <AttendanceTable
              attendanceData={filteredData}
              loading={loading}
              selectedEmployees={selectedEmployees}
              onSelectionChange={setSelectedEmployees}
              onCheckIn={handleCheckIn}
              onCheckOut={handleCheckOut}
              onUpdate={handleUpdateAttendance}
              onRevoke={handleRevoke}
              onViewHistory={handleViewHistory}
            />
          </div>
        </div>

        <AttendanceModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSave={handleSaveAttendance}
          employees={employees}
        />

        <TakeAttendanceModal
          isOpen={isTakeAttendanceOpen}
          onClose={() => setIsTakeAttendanceOpen(false)}
          onSave={handleSaveBulkAttendance}
          employees={employees}
          existingAttendance={attendanceData}
        />

        <AttendanceHistoryModal
          isOpen={isHistoryModalOpen}
          onClose={() => setIsHistoryModalOpen(false)}
          employee={historyEmployee}
        />

        {wfhOpen && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/40 animate-in fade-in duration-200"
            onClick={() => setWfhOpen(false)}
          >
            <div
              role="dialog"
              aria-label="Work from home requests"
              className="w-full max-w-lg max-h-[80vh] overflow-y-auto bg-card border border-border rounded-xl shadow-lg p-3 animate-in fade-in zoom-in-95 slide-in-from-bottom-2 duration-300"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-xs font-semibold text-foreground">Work from home requests</p>
                <button
                  type="button"
                  onClick={() => setWfhOpen(false)}
                  className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Close"
                >
                  <Icon name="X" size={14} />
                </button>
              </div>
              <WFHRequestManager />
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default AttendanceManagement;