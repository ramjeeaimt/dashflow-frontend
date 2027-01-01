import React, { useEffect, useState, useMemo } from "react";
import {
    Check, X, Clock, AlertCircle, ChevronDown, ChevronUp,
    Info, Search, Filter, Download, UserCheck, CalendarDays,
    MoreVertical, MessageSquare, Trash2
} from "lucide-react";
import financeService from "services/finance.service";
import { employeeService } from "services/employee.service";
import { leaveService } from "services/leaveService";
import Sidebar from "components/ui/Sidebar";
import Header from "components/ui/Header";
import useAuthStore from "store/useAuthStore";
import ModalBehavior from '../../../components/ui/ModalBehavior';

const AdminLeaveManagement = () => {
    const { user } = useAuthStore();
    const [leaves, setLeaves] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterStatus, setFilterStatus] = useState("ALL");
    const [expandedRow, setExpandedRow] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");

    // New Modal State for Decisions
    const [decisionModal, setDecisionModal] = useState({ isOpen: false, type: null, leaveId: null, note: '' });
    const [isSubmitting, setIsSubmitting] = useState(false);


    // Add Leave Modal States
    const [isAddLeaveModalOpen, setIsAddLeaveModalOpen] = useState(false);
    const [employeesList, setEmployeesList] = useState([]);
    const [isAddingLeave, setIsAddingLeave] = useState(false);
    const [addLeaveForm, setAddLeaveForm] = useState({
        employeeId: '',
        type: 'casual',
        startDate: '',
        endDate: '',
        reason: ''
    });

    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    const toggleMobileSidebar = () => {
        setIsMobileSidebarOpen(!isMobileSidebarOpen);
    };

    const handleToggleSidebar = () => {
        setSidebarCollapsed(!sidebarCollapsed);
    };

    const fetchAllLeaves = async () => {
        setLoading(true);
        try {
            const data = await financeService.getAllLeaves();
            setLeaves(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("UI Fetch Error:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchAllLeaves(); }, []);

    useEffect(() => {
        const fetchEmployees = async () => {
            try {
                const data = await employeeService.getAll();
                setEmployeesList(Array.isArray(data) ? data : (data?.data || []));
            } catch (err) {
                console.error("Failed to fetch employees:", err);
            }
        };
        fetchEmployees();
    }, []);

    const handleAddLeaveSubmit = async (e) => {
        e.preventDefault();
        if (addLeaveForm.startDate > addLeaveForm.endDate) {
            return alert("Start date cannot be after end date.");
        }
        setIsAddingLeave(true);
        try {
            await leaveService.create(addLeaveForm);
            alert("Leave record added successfully as PENDING review! You can approve it from the decision list.");
            setIsAddLeaveModalOpen(false);
            setAddLeaveForm({
                employeeId: '',
                type: 'casual',
                startDate: '',
                endDate: '',
                reason: ''
            });
            fetchAllLeaves();
        } catch (err) {
            console.error("Failed to create leave:", err);
            alert(err.response?.data?.message || "Failed to create leave record.");
        } finally {
            setIsAddingLeave(false);
        }
    };

    const handleStatusUpdate = async (id, status, note) => {
        if (!id) return alert("Error: ID not found!");

        setIsSubmitting(true);
        try {
            const reviewerName = user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : 'Admin';
            const finalNote = note || (status === 'REJECTED' ? 'Deduct two days of salary' : 'Approved');
            await financeService.updateLeaveStatus(
                id,
                status,
                finalNote,
                reviewerName,
                status === 'REJECTED' ? 2 : 1
            );
            setLeaves(prev => prev.map(l =>
                (l._id === id || l.id === id)
                    ? { ...l, status: status.toUpperCase(), adminComment: finalNote, reviewedByName: reviewerName, deductDays: status === 'REJECTED' ? 2 : 1 }
                    : l
            ));
            setExpandedRow(null);
            setDecisionModal({ isOpen: false, type: null, leaveId: null, note: '' });
        } catch (err) {
            console.error("Handler Error:", err);
            alert("Update failed!");
        } finally {
            setIsSubmitting(false);
        }
    };


    const handleDeleteLeave = async (id) => {
        if (!window.confirm("Are you sure you want to delete this leave record permanently?")) return;
        try {
            await financeService.deleteLeave(id);
            setLeaves(prev => prev.filter(l => (l._id !== id && l.id !== id)));
            alert("Leave record deleted successfully!");
        } catch (err) {
            console.error("Delete Error:", err);
            alert("Delete failed! This might be because the backend needs a restart to pick up the new Delete route.");
        }
    };

    const filteredLeaves = useMemo(() => {
        return leaves.filter(l => {
            const statusMatch = filterStatus === "ALL" || l.status === filterStatus;
            const firstName = l.employee?.user?.firstName || "";
            const lastName = l.employee?.user?.lastName || "";
            const fullName = `${firstName} ${lastName}`.toLowerCase();
            const nameMatch = fullName.includes(searchTerm.toLowerCase()) ||
                (l.employee?.employeeCode || "").toLowerCase().includes(searchTerm.toLowerCase());
            return statusMatch && nameMatch;
        });
    }, [leaves, filterStatus, searchTerm]);

    const stats = useMemo(() => {
        // Today's date on this device (YYYY-MM-DD), not UTC
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        const isApproved = (l) => String(l.status || "").toUpperCase() === "APPROVED";
        return {
            pending: leaves.filter(l => String(l.status || "").toUpperCase() === "PENDING").length,
            approved: leaves.filter(isApproved).length,
            onLeaveToday: leaves.filter(l => isApproved(l)
                && String(l.startDate || "").slice(0, 10) <= today
                && String(l.endDate || l.startDate || "").slice(0, 10) >= today).length,
        };
    }, [leaves]);

    return (
        <div className="min-h-screen bg-muted/50 font-sans text-foreground">
            <Header onToggleSidebar={toggleMobileSidebar} />
            <Sidebar
                isCollapsed={sidebarCollapsed}
                onToggleCollapse={handleToggleSidebar}
                isMobileOpen={isMobileSidebarOpen}
                onMobileClose={() => setIsMobileSidebarOpen(false)}
            />

            <main className={`transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'} pt-14 pb-6`}>
                <div className="p-3 sm:p-4 md:p-5 max-w-[1600px] mx-auto space-y-3">

                    {/* Stats & Header Bar */}
                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
                        <p className="text-xs text-muted-foreground">Approvals, records, and penalties.</p>

                        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                            <StatBox label="Pending" value={stats.pending} color="amber" icon={<Clock size={14} />} />
                            <StatBox label="Approved" value={stats.approved} color="emerald" icon={<UserCheck size={14} />} />
                            <StatBox label="Out Today" value={stats.onLeaveToday} color="rose" icon={<CalendarDays size={14} />} />
                            
                            <button
                                onClick={() => setIsAddLeaveModalOpen(true)}
                                className="ml-auto lg:ml-1 inline-flex items-center gap-1.5 h-8 bg-primary hover:bg-primary/95 text-white font-medium px-3 rounded-md text-xs transition-colors shrink-0"
                            >
                                <CalendarDays size={14} /> Add Leave Record
                            </button>
                        </div>
                    </div>

                    {/* Compact Filter Toolbar */}
                    <div className="flex flex-col sm:flex-row gap-2.5 items-center justify-between bg-card px-3 py-2 rounded-lg border border-border shadow-xs">
                        <div className="flex bg-muted/60 p-0.5 rounded-lg border border-border/60">
                            {["ALL", "PENDING", "APPROVED", "REJECTED"].map((s) => (
                                <button
                                    key={s}
                                    onClick={() => setFilterStatus(s)}
                                    className={`px-3 py-1 rounded-md text-[11px] font-semibold tracking-wide transition-all ${filterStatus === s
                                        ? "bg-card text-primary shadow-xs border border-border/80"
                                        : "text-muted-foreground hover:text-foreground"
                                    }`}
                                >
                                    {s}
                                </button>
                            ))}
                        </div>
                        <div className="relative w-full sm:w-72">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/70" size={14} />
                            <input
                                type="text"
                                placeholder="Search employee or ID..."
                                className="w-full h-8 pl-9 pr-3 bg-muted/50 border border-border/80 rounded-md text-xs font-medium focus:bg-card focus:border-primary outline-none transition-all placeholder:text-muted-foreground/60"
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Compact Decision Table */}
                    <div className="bg-card border border-border rounded-lg overflow-hidden shadow-xs">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-muted/40 border-b border-border/80">
                                    <tr className="text-muted-foreground text-[10px] uppercase font-semibold tracking-wider">
                                        <th className="px-4 py-2.5 font-semibold">Employee</th>
                                        <th className="px-3 py-2.5 font-semibold">Category</th>
                                        <th className="px-4 py-2.5 font-semibold">Schedule</th>
                                        <th className="px-4 py-2.5 font-semibold">Verification & Status</th>
                                        <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/40">
                                    {loading ? (
                                        <SkeletonRows />
                                    ) : filteredLeaves.length > 0 ? (
                                        filteredLeaves.map((leave) => (
                                            <LeaveRow
                                                key={leave._id || leave.id}
                                                leave={leave}
                                                onDelete={handleDeleteLeave}
                                                isExpanded={expandedRow === (leave._id || leave.id)}
                                                onToggle={() => setExpandedRow(expandedRow === (leave._id || leave.id) ? null : (leave._id || leave.id))}
                                                onOpenDecisionModal={(type, id) => setDecisionModal({
                                                    isOpen: true,
                                                    type,
                                                    leaveId: id,
                                                    note: type === 'REJECTED' ? 'Deduct two days of salary' : 'Approved'
                                                })}
                                            />
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan="5" className="px-4 py-12 text-center">
                                                <div className="w-10 h-10 bg-muted/60 rounded-full flex items-center justify-center mx-auto mb-2 text-muted-foreground">
                                                    <Search size={18} />
                                                </div>
                                                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">No matching leave records</p>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </main>

            {/* Decision Modal */}
            {decisionModal.isOpen  && <ModalBehavior onClose={() => setDecisionModal({ isOpen: false, type: null, leaveId: null, note: '' })} />}
            {decisionModal.isOpen && (
                <div className="fixed inset-0 bg-sidebar/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-card rounded-lg w-full max-w-md shadow-sm overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className={`p-6 border-b ${decisionModal.type === 'APPROVED' ? 'bg-emerald-50 border-emerald-100' : 'bg-rose-50 border-rose-100'}`}>
                            <h3 className={`text-xl font-semibold flex items-center gap-2 ${decisionModal.type === 'APPROVED' ? 'text-emerald-700' : 'text-rose-700'}`}>
                                {decisionModal.type === 'APPROVED' ? <Check size={24} /> : <X size={24} />}
                                {decisionModal.type === 'APPROVED' ? 'Approve Leave Request' : 'Reject Leave Request'}
                            </h3>
                            <p className={`text-xs mt-1 font-bold tracking-wide uppercase ${decisionModal.type === 'APPROVED' ? 'text-emerald-600/70' : 'text-rose-600/70'}`}>
                                Please provide a mandatory note below
                            </p>
                        </div>
                        <div className="p-6 space-y-4">
                            <textarea
                                autoFocus
                                placeholder={decisionModal.type === 'APPROVED' ? "Type approval note/conditions here..." : "Type rejection reason here..."}
                                className="w-full p-4 bg-muted/60 border border-border rounded-lg text-sm font-medium outline-none focus:ring-2 focus:ring-ring focus:border-primary transition-all shadow-inner resize-none"
                                rows="3"
                                value={decisionModal.note}
                                onChange={(e) => setDecisionModal(prev => ({ ...prev, note: e.target.value }))}
                            />

                            {decisionModal.type === 'REJECTED' && (
                                <div className="space-y-2">
                                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide block">Quick Reason Presets:</span>
                                    <div className="flex flex-wrap gap-1.5">
                                        {[
                                            'Deduct two days of salary',
                                            'Unapproved absence — penalty applied',
                                            'Critical project delivery pending',
                                            'Personal leave quota exceeded'
                                        ].map(preset => (
                                            <button
                                                key={preset}
                                                type="button"
                                                onClick={() => setDecisionModal(prev => ({ ...prev, note: preset }))}
                                                className="text-[10px] font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 px-2.5 py-1 rounded-md transition-colors"
                                            >
                                                {preset}
                                            </button>
                                        ))}
                                    </div>
                                    <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-2.5 text-[10px] text-amber-800 space-y-0.5 mt-2">
                                        <span className="font-bold flex items-center gap-1 text-amber-900">
                                            <AlertCircle size={12} className="text-amber-600" /> Company Rejection Policy
                                        </span>
                                        <p className="leading-relaxed">
                                            If the employee is absent on rejected leave days, <strong>2 days of salary per day</strong> will be deducted in monthly payroll.
                                        </p>
                                    </div>
                                </div>
                            )}

                            <div className="flex gap-3 pt-2">
                                <button
                                    onClick={() => setDecisionModal({ isOpen: false, type: null, leaveId: null, note: '' })}
                                    disabled={isSubmitting}
                                    className="flex-1 py-3 px-4 rounded-xl font-semibold text-xs uppercase tracking-wide text-muted-foreground bg-muted hover:bg-border hover:text-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={() => handleStatusUpdate(decisionModal.leaveId, decisionModal.type, decisionModal.note)}
                                    disabled={isSubmitting}
                                    className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-xs uppercase tracking-wide text-white shadow-md transition-all disabled:opacity-70 disabled:cursor-wait ${decisionModal.type === 'APPROVED' ? 'bg-emerald-500 hover:bg-emerald-600 ' : 'bg-rose-500 hover:bg-rose-600 '
                                 }`}
                                >
                                    {isSubmitting ? (
                                        <>
                                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            Processing...
                                        </>
                                    ) : (
                                        'Confirm'
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}


            {/* Add Leave Modal */}
            {isAddLeaveModalOpen  && <ModalBehavior onClose={() => setIsAddLeaveModalOpen(false)} />}
            {isAddLeaveModalOpen && (
                <div className="fixed inset-0 bg-sidebar/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-card rounded-2xl w-full max-w-lg shadow-sm border border-border overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-6 border-b border-border flex justify-between items-center bg-muted/40">
                            <div>
                                <h3 className="text-lg font-bold text-foreground">Add Leave Record</h3>
                                <p className="text-xs text-muted-foreground/80 mt-1">Record a leave on behalf of an employee.</p>
                            </div>
                            <button 
                                onClick={() => setIsAddLeaveModalOpen(false)}
                                className="p-1.5 hover:bg-muted text-muted-foreground rounded-full transition-all"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleAddLeaveSubmit} className="p-6 space-y-4">
                            {/* Employee Dropdown */}
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">Select Employee</label>
                                <select
                                    required
                                    value={addLeaveForm.employeeId}
                                    onChange={(e) => setAddLeaveForm(prev => ({ ...prev, employeeId: e.target.value }))}
                                    className="w-full p-3 bg-muted/60 border border-border rounded-xl text-sm font-medium focus:bg-card focus:border-primary outline-none transition-all"
                                >
                                    <option value="">-- Choose Employee --</option>
                                    {employeesList.map(emp => (
                                        <option key={emp.id} value={emp.id}>
                                            {emp.user ? `${emp.user.firstName} ${emp.user.lastName || ''}`.trim() : 'Unnamed'} ({emp.employeeCode})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Leave Type */}
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">Leave Type</label>
                                <select
                                    required
                                    value={addLeaveForm.type}
                                    onChange={(e) => setAddLeaveForm(prev => ({ ...prev, type: e.target.value }))}
                                    className="w-full p-3 bg-muted/60 border border-border rounded-xl text-sm font-medium focus:bg-card focus:border-primary outline-none transition-all"
                                >
                                    <option value="sick">Sick Leave</option>
                                    <option value="casual">Casual Leave</option>
                                    <option value="earned">Earned Leave</option>
                                    <option value="unpaid">Unpaid Leave</option>
                                </select>
                            </div>

                            {/* Dates */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">Start Date</label>
                                    <input
                                        type="date"
                                        required
                                        value={addLeaveForm.startDate}
                                        onChange={(e) => setAddLeaveForm(prev => ({ ...prev, startDate: e.target.value }))}
                                        className="w-full p-3 bg-muted/60 border border-border rounded-xl text-sm font-medium focus:bg-card focus:border-primary outline-none transition-all"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">End Date</label>
                                    <input
                                        type="date"
                                        required
                                        value={addLeaveForm.endDate}
                                        onChange={(e) => setAddLeaveForm(prev => ({ ...prev, endDate: e.target.value }))}
                                        className="w-full p-3 bg-muted/60 border border-border rounded-xl text-sm font-medium focus:bg-card focus:border-primary outline-none transition-all"
                                    />
                                </div>
                            </div>

                            {/* Reason */}
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">Reason</label>
                                <textarea
                                    required
                                    placeholder="Provide a reason for the leave record..."
                                    className="w-full p-3 bg-muted/60 border border-border rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-ring focus:border-primary transition-all resize-none animate-none"
                                    rows="3"
                                    value={addLeaveForm.reason}
                                    onChange={(e) => setAddLeaveForm(prev => ({ ...prev, reason: e.target.value }))}
                                />
                            </div>

                            {/* Actions */}
                            <div className="flex gap-3 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setIsAddLeaveModalOpen(false)}
                                    className="flex-1 py-3 px-4 rounded-xl font-bold text-xs uppercase tracking-wide text-muted-foreground bg-muted hover:bg-border transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isAddingLeave}
                                    className="flex-1 py-3 px-4 rounded-xl font-bold text-xs uppercase tracking-wide text-white bg-primary hover:bg-primary/90 transition-all disabled:opacity-50"
                                >
                                    {isAddingLeave ? 'Adding...' : 'Add Record'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

const LeaveRow = ({ leave, onDelete, isExpanded, onToggle, onOpenDecisionModal }) => {
    const lId = leave._id || leave.id;
    const firstName = leave.employee?.user?.firstName || "Unknown";
    const lastName = leave.employee?.user?.lastName || "";
    const fullName = `${firstName} ${lastName}`.trim();
    const empCode = leave.employee?.employeeCode || "N/A";

    const durationDays = useMemo(() => {
        if (!leave.startDate) return 1;
        if (!leave.endDate) return 1;
        const start = new Date(leave.startDate);
        const end = new Date(leave.endDate);
        const diff = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
        return diff > 0 ? diff : 1;
    }, [leave.startDate, leave.endDate]);

    return (
        <>
            <tr className={`group transition-colors ${isExpanded ? 'bg-primary/[0.04]' : 'hover:bg-muted/30'}`}>
                <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0 border border-primary/20">
                            {firstName.charAt(0)}{lastName ? lastName.charAt(0) : (firstName.charAt(1) || '')}
                        </div>
                        <div className="min-w-0">
                            <p className="font-semibold text-foreground text-xs leading-tight truncate">{fullName}</p>
                            <p className="text-[10px] text-muted-foreground font-mono mt-0.5 leading-none">{empCode}</p>
                        </div>
                    </div>
                </td>
                <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className="text-[10px] font-semibold text-muted-foreground uppercase bg-muted/60 px-2 py-0.5 rounded border border-border/70">
                        {leave.type || leave.leaveType || 'General'}
                    </span>
                </td>
                <td className="px-4 py-2.5 whitespace-nowrap">
                    <div className="text-xs font-medium text-foreground flex items-center gap-1.5">
                        <span>{new Date(leave.startDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span>
                        {leave.endDate && (
                            <>
                                <span className="text-muted-foreground/60">–</span>
                                <span>{new Date(leave.endDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span>
                            </>
                        )}
                        {durationDays > 0 && (
                            <span className="text-[10px] font-semibold text-muted-foreground bg-muted/70 px-1.5 py-0.2 rounded">
                                {durationDays}d
                            </span>
                        )}
                    </div>
                </td>
                <td className="px-4 py-2.5">
                    <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${
                                leave.status === 'PENDING' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                leave.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                'bg-rose-50 text-rose-700 border-rose-200'
                            }`}>
                                {leave.status}
                            </span>
                            {leave.status !== 'PENDING' && (
                                <span className="text-[10px] text-muted-foreground truncate">
                                    by <span className="text-foreground font-semibold">{leave.reviewedByName || 'Admin'}</span>
                                </span>
                            )}
                            {leave.status === 'REJECTED' && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200/80">
                                    <AlertCircle size={9} className="text-amber-600" /> -2d
                                </span>
                            )}
                        </div>
                        {leave.adminComment && (
                            <div className="flex items-center gap-1 text-[10px] text-muted-foreground bg-muted/40 px-2 py-0.5 rounded border border-border/50 max-w-xs truncate" title={leave.adminComment}>
                                <MessageSquare size={10} className="shrink-0 text-muted-foreground/60" />
                                <span className="truncate italic">"{leave.adminComment}"</span>
                            </div>
                        )}
                    </div>
                </td>

                <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <div className="flex justify-end items-center gap-1">
                        <button
                            onClick={onToggle}
                            className={`p-1.5 rounded-md transition-all ${isExpanded ? 'bg-primary text-white shadow-xs' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
                            title="View Notes & Details"
                        >
                            <MessageSquare size={14} />
                        </button>

                        {leave.status === 'PENDING' && (
                            <>
                                <button
                                    onClick={() => onOpenDecisionModal('APPROVED', lId)}
                                    className="p-1.5 rounded-md transition-all text-emerald-600 hover:bg-emerald-50"
                                    title="Approve Request"
                                >
                                    <Check size={15} />
                                </button>
                                <button
                                    onClick={() => onOpenDecisionModal('REJECTED', lId)}
                                    className="p-1.5 rounded-md transition-all text-rose-600 hover:bg-rose-50"
                                    title="Reject Request"
                                >
                                    <X size={15} />
                                </button>
                            </>
                        )}

                        <button
                            onClick={() => onDelete(lId)}
                            className="p-1.5 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded-md transition-all"
                            title="Delete Record"
                        >
                            <Trash2 size={14} />
                        </button>
                    </div>
                </td>
            </tr>

            {isExpanded && (
                <tr className="bg-primary/[0.02]">
                    <td colSpan="5" className="px-6 py-3 border-l-2 border-primary">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            <div className="bg-card p-3 rounded-lg border border-border space-y-1">
                                <span className="text-[10px] font-bold text-primary uppercase tracking-wide flex items-center gap-1.5">
                                    <Info size={11} /> Employee Reason
                                </span>
                                <p className="text-muted-foreground font-medium italic leading-relaxed">
                                    "{leave.reason || "No reason specified."}"
                                </p>
                            </div>
                            <div className="bg-card p-3 rounded-lg border border-border space-y-1">
                                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                                    <MessageSquare size={11} /> Administrator Note
                                </span>
                                {leave.status !== 'PENDING' ? (
                                    <p className="text-foreground font-medium leading-relaxed">
                                        {leave.adminComment || "No administrator note provided."}
                                    </p>
                                ) : (
                                    <div className="text-amber-800 bg-amber-50 p-2 rounded border border-amber-200 text-xs flex items-center gap-2">
                                        <Clock size={14} className="text-amber-500 shrink-0" />
                                        <span>Pending review. Click Approve or Reject to record a decision note.</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </td>
                </tr>
            )}
        </>
    );
};

// Sub-components
const StatBox = ({ label, value, color, icon }) => {
    const colorClasses = {
        amber: { bg: 'bg-amber-50', text: 'text-amber-600', border: 'hover:border-amber-300' },
        emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600', border: 'hover:border-emerald-300' },
        rose: { bg: 'bg-rose-50', text: 'text-rose-600', border: 'hover:border-rose-300' },
    }[color] || { bg: 'bg-muted', text: 'text-foreground', border: 'hover:border-border' };

    return (
        <div className={`bg-card border border-border px-3 py-1.5 rounded-lg flex items-center gap-2.5 shadow-xs transition-all ${colorClasses.border}`}>
            <div className={`w-7 h-7 rounded-md ${colorClasses.bg} ${colorClasses.text} flex items-center justify-center shrink-0`}>
                {icon}
            </div>
            <div>
                <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider leading-none">{label}</p>
                <p className="text-base font-bold text-foreground leading-tight mt-0.5">{value}</p>
            </div>
        </div>
    );
};

const SkeletonRows = () => (
    [1, 2, 3, 4, 5].map(i => (
        <tr key={i}>
            <td colSpan="5" className="px-4 py-2.5">
                <div className="h-8 bg-muted/60 w-full rounded animate-pulse" />
            </td>
        </tr>
    ))
);

export default AdminLeaveManagement;