import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import Icon from '../../../components/AppIcon';
import { DetailSkeleton } from '../../../components/ui/Skeleton';
import { toast } from 'react-hot-toast';
import EmployeeModal from '../components/EmployeeModal';
import employeeService from '../../../services/employee.service';
import financeService from '../../../services/finance.service';
import uploadService from '../../upload/uploadService';
import designationService from '../../../services/designation.service';
import { taskService } from '../../../services/task.service';
import { leaveService } from '../../../services/leaveService';
import apiClient from '../../../api/client';
import { API_ENDPOINTS } from '../../../api/endpoints';
import useAuthStore from '../../../store/useAuthStore';
import usePermissions from '../../../hooks/usePermissions';
import { attendanceService } from '../../../services/attendance.service';
import AttendanceTimeline, { WorkModeSummary } from '../../attendance/components/AttendanceTimeline';
import AttendanceCalendar from '../../attendance/components/AttendanceCalendar';
import WorkModeBadge from '../../attendance/components/WorkModeBadge';
import IdCardModal from '../components/IdCardModal';
import { exportSingleEmployeeDossier } from '../../../utils/excelExport';
import ModalBehavior from '../../../components/ui/ModalBehavior';

const RECORD_TABS = [
    { key: 'attendance', label: 'Attendance', icon: 'Clock' },
    { key: 'tasks', label: 'Tasks', icon: 'CheckSquare' },
    { key: 'projects', label: 'Projects', icon: 'Briefcase' },
    { key: 'leaves', label: 'Leaves', icon: 'Palmtree' },
    { key: 'documents', label: 'Documents', icon: 'FileText' },
    { key: 'payslips', label: 'Payslips', icon: 'Wallet' },
];

const STATUS_PILL = {
    done: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    'in-progress': 'bg-primary/10 text-primary border-primary/20',
    review: 'bg-amber-50 text-amber-600 border-amber-100',
    todo: 'bg-muted/60 text-muted-foreground border-border',
    approved: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    pending: 'bg-amber-50 text-amber-600 border-amber-100',
    rejected: 'bg-rose-50 text-rose-600 border-rose-100',
    paid: 'bg-emerald-50 text-emerald-600 border-emerald-100',
};

const pill = (status) => STATUS_PILL[status] || 'bg-muted/60 text-muted-foreground border-border';

const inclusiveDays = (start, end) => {
    if (!start || !end) return 1;
    const s = new Date(start), e = new Date(end);
    const diff = Math.round((e - s) / 86400000);
    return Number.isNaN(diff) ? 1 : diff + 1;
};

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

const EmployeeDetailsPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user: currentUser } = useAuthStore();
    const { isAdmin } = usePermissions();
    const [employee, setEmployee] = useState(null);
    const [loading, setLoading] = useState(true);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [roles, setRoles] = useState([]);
    const [isUpdating, setIsUpdating] = useState(false);
    const [activeMenu, setActiveMenu] = useState(null);
    const [payslipRecords, setPayslipRecords] = useState([]);
    const [searchParams, setSearchParams] = useSearchParams();
    const tabFromUrl = searchParams.get('tab') || 'attendance';
    const profileTab = RECORD_TABS.some(t => t.key === tabFromUrl) ? tabFromUrl : 'attendance';
    const setProfileTab = (tabKey) => {
        setSearchParams({ tab: tabKey });
    };
    const [workMode, setWorkMode] = useState(null);

    // Records data
    const [tasks, setTasks] = useState([]);
    const [leaves, setLeaves] = useState([]);
    const [busyPayslip, setBusyPayslip] = useState(null);
    const [uploadingDoc, setUploadingDoc] = useState(false);
    const fileInputRef = useRef(null);

    // Avatar, promotion, birthday, attendance view
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const avatarInputRef = useRef(null);
    const [attendanceView, setAttendanceView] = useState('calendar');
    const [designations, setDesignations] = useState([]);
    const [promoteModal, setPromoteModal] = useState(false);
    const [promoteForm, setPromoteForm] = useState({ designationId: '', salary: '', effectiveDate: '' });
    const [savingPromotion, setSavingPromotion] = useState(false);
    const [emailApprovalModal, setEmailApprovalModal] = useState(false);
    const [emailPreviewMode, setEmailPreviewMode] = useState('preview');
    const [emailDraft, setEmailDraft] = useState({ to: '', subject: '', html: '' });
    const [sendingRevisionEmail, setSendingRevisionEmail] = useState(false);
    const [hrSettings, setHrSettings] = useState({ promotionRequiresApproval: true });
    const [isCeoOrFounder, setIsCeoOrFounder] = useState(false);
    const [pendingPromotions, setPendingPromotions] = useState([]);
    const [reviewingPromotionId, setReviewingPromotionId] = useState(null);
    const [editingDob, setEditingDob] = useState(false);
    const [dobValue, setDobValue] = useState('');
    const [showIdCard, setShowIdCard] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
    const [leaveFormData, setLeaveFormData] = useState({
        startDate: '',
        endDate: '',
        type: 'casual',
        reason: '',
        status: 'APPROVED'
    });

    // Sibling employees for switching between profiles
    const [siblingEmployees, setSiblingEmployees] = useState([]);

    useEffect(() => {
        let isMounted = true;
        const loadAllEmployees = async () => {
            try {
                const res = await employeeService.getAll();
                const list = Array.isArray(res) ? res : (res?.data || []);
                if (isMounted && list.length > 0) {
                    list.sort((a, b) => {
                        const nameA = `${a.user?.firstName || ''} ${a.user?.lastName || ''}`.trim().toLowerCase();
                        const nameB = `${b.user?.firstName || ''} ${b.user?.lastName || ''}`.trim().toLowerCase();
                        return nameA.localeCompare(nameB);
                    });
                    setSiblingEmployees(list);
                }
            } catch (err) {
                console.warn('Failed to load sibling employees:', err);
            }
        };
        loadAllEmployees();
        return () => { isMounted = false; };
    }, [currentUser?.company?.id]);

    useEffect(() => {
        if (!id) return;
        let active = true;
        const loadApprovalContext = async () => {
            try {
                const [settingsRes, meRes, promosRes] = await Promise.all([
                    employeeService.getHrSettings().catch(() => ({ promotionRequiresApproval: true })),
                    employeeService.getHrMe().catch(() => ({ isCeoOrFounder: false })),
                    employeeService.listPromotionRequests(id, 'pending').catch(() => []),
                ]);
                if (!active) return;
                setHrSettings(settingsRes || { promotionRequiresApproval: true });
                const hasExecRole = (currentUser?.roles || []).some((r) =>
                    ['ceo', 'founder', 'ceo & founder', 'super admin'].includes(String(r?.name || r).toLowerCase())
                );
                setIsCeoOrFounder(Boolean(meRes?.isCeoOrFounder || hasExecRole));
                setPendingPromotions(Array.isArray(promosRes) ? promosRes : []);
            } catch (e) {
                console.warn('Failed to load approval context:', e);
            }
        };
        loadApprovalContext();
        return () => { active = false; };
    }, [id, currentUser]);

    useEffect(() => {
        const fetchDetails = async () => {
            try {
                const [empData, rolesData] = await Promise.all([
                    employeeService.getById(id),
                    apiClient.get(API_ENDPOINTS.ACCESS_CONTROL.ROLES, { params: { companyId: currentUser?.company?.id } })
                ]);
                setEmployee(empData);
                setRoles(rolesData.data?.data || rolesData.data || []);
            } catch (error) {
                console.error('Failed to fetch details:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchDetails();
    }, [id, currentUser]);

    // Payslips, work-mode, tasks and leaves — everything that feeds the records
    // tabs is loaded up front so switching tabs is instant.
    useEffect(() => {
        if (!id) return;
        const fetchProfileData = async () => {
            const [timelineResult, payResult, taskResult, leaveResult] = await Promise.allSettled([
                attendanceService.getTimeline(id),
                financeService.getEmployeePayrolls(id),
                taskService.list({ assigneeId: id }),
                leaveService.getEmployeeLeaves(id),
            ]);

            if (timelineResult.status === 'fulfilled') {
                setWorkMode({
                    policy: timelineResult.value?.wfhPolicy || null,
                    requests: timelineResult.value?.wfhRequests || [],
                });
            }
            if (payResult.status === 'fulfilled') {
                setPayslipRecords(Array.isArray(payResult.value) ? payResult.value : []);
            }
            if (taskResult.status === 'fulfilled') {
                setTasks(Array.isArray(taskResult.value) ? taskResult.value : []);
            }
            if (leaveResult.status === 'fulfilled') {
                const res = leaveResult.value;
                const data = res?.data?.data ?? res?.data ?? res ?? [];
                setLeaves(Array.isArray(data) ? data : []);
            }
        };
        fetchProfileData();
    }, [id]);

    // Projects the employee actually works on, derived from their assigned tasks.
    const projects = useMemo(() => {
        const map = new Map();
        tasks.forEach((t) => {
            const key = t.project?.id || t.projectId || 'unassigned';
            if (!map.has(key)) {
                map.set(key, { id: key, name: t.project?.name || 'Unassigned', status: t.project?.status, tasks: [], done: 0 });
            }
            const entry = map.get(key);
            entry.tasks.push(t);
            if (t.status === 'done') entry.done += 1;
        });
        return Array.from(map.values());
    }, [tasks]);

    const handleAction = async (action, payload = {}) => {
        if (!window.confirm(`Are you sure you want to ${action} this employee?`)) return;
        setIsUpdating(true);
        try {
            const updateData = { ...employee, ...payload };
            if (action === 'terminate') updateData.status = 'terminated';
            if (action === 'block') updateData.status = 'blocked';
            if (action === 'inactive') updateData.status = 'inactive';
            if (action === 'active') updateData.status = 'active';

            await employeeService.update(id, updateData);
            const updated = await employeeService.getById(id);
            setEmployee(updated);
            alert(`Employee ${action}d successfully.`);
        } catch (error) {
            console.error(`${action} failed:`, error);
        } finally {
            setIsUpdating(false);
            setActiveMenu(null);
        }
    };

    const handleRoleChange = async (roleId, action) => {
        if (!window.confirm(`Are you sure you want to ${action} this access?`)) return;
        setIsUpdating(true);
        setActiveMenu(null);
        try {
            let newRoleIds = [...(employee.user?.roles?.map(r => r.id) || [])];
            if (action === 'grant') newRoleIds = [roleId];
            else {
                newRoleIds = newRoleIds.filter(rid => rid !== roleId);
                if (newRoleIds.length === 0) {
                    const empRole = roles.find(r => r.name === 'Employee');
                    if (empRole) newRoleIds = [empRole.id];
                }
            }
            await employeeService.update(id, { ...employee, roleIds: newRoleIds, sendPromotionEmail: action === 'grant' });
            const updated = await employeeService.getById(id);
            setEmployee(updated);
        } catch (error) { console.error(error); }
        finally { setIsUpdating(false); }
    };

    // ---- Documents ----
    const persistDocuments = async (documents) => {
        await employeeService.update(id, { ...employee, documents });
        const updated = await employeeService.getById(id);
        setEmployee(updated);
    };

    const handleDocUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingDoc(true);
        try {
            const res = await uploadService.uploadDocument(file);
            const url = res?.url || res?.data?.url;
            if (!url) throw new Error('No URL returned');
            const uploader = [currentUser?.firstName, currentUser?.lastName].filter(Boolean).join(' ') || currentUser?.email || 'User';
            const newDoc = {
                name: file.name,
                size: `${(file.size / 1024).toFixed(1)} KB`,
                url,
                publicId: res?.publicId,
                uploadedAt: new Date().toISOString(),
                uploadedBy: uploader,
            };
            await persistDocuments([...(employee.documents || []), newDoc]);
        } catch (err) {
            console.error('Document upload failed:', err);
            alert('Failed to upload document.');
        } finally {
            setUploadingDoc(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const removeDocument = async (index) => {
        if (!window.confirm('Remove this document?')) return;
        try {
            await persistDocuments((employee.documents || []).filter((_, i) => i !== index));
        } catch (err) {
            console.error('Failed to remove document:', err);
            alert('Failed to remove document.');
        }
    };

    // ---- Avatar (edit profile image) ----
    const handleAvatarUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingAvatar(true);
        try {
            const res = await uploadService.uploadImage(file);
            const url = res?.url || res?.data?.url;
            if (!url) throw new Error('No URL returned');
            await employeeService.update(id, { ...employee, avatar: url });
            const updated = await employeeService.getById(id);
            setEmployee(updated);
        } catch (err) {
            console.error('Avatar upload failed:', err);
            alert('Failed to update profile image.');
        } finally {
            setUploadingAvatar(false);
            if (avatarInputRef.current) avatarInputRef.current.value = '';
        }
    };

    // ---- Promotion ----
    const openPromote = async () => {
        setPromoteForm({ designationId: employee.designationId || '', salary: employee.salary || '', effectiveDate: new Date().toISOString().slice(0, 10) });
        setPromoteModal(true);
        if (designations.length === 0) {
            try {
                setDesignations(await designationService.getAll(currentUser?.company?.id));
            } catch (err) { console.error('Failed to load designations:', err); }
        }
    };

    const buildPromotionEmailTemplate = ({ emp, prevSalary, newSalary, prevDesignation, newDesignation, effectiveDate }) => {
        const empName = [emp?.firstName, emp?.lastName].filter(Boolean).join(' ') || emp?.name || 'Team Member';
        const companyName = emp?.company?.name || 'Our Organization';
        const isPromoted = Boolean(newDesignation && newDesignation !== prevDesignation);
        const subject = isPromoted
            ? `Congratulations on Your Promotion & Compensation Revision — ${companyName}`
            : `Compensation Revision Notification — ${companyName}`;
        const formattedDate = effectiveDate || new Date().toISOString().slice(0, 10);
        const salaryRows = newSalary
            ? `<tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;">Previous Monthly Salary</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#0f172a;">₹${prevSalary || '—'}</td></tr>
               <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;">Revised Monthly Salary</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:700;color:#059669;">₹${newSalary}</td></tr>`
            : '';
        const designationRows = newDesignation
            ? `<tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;">${isPromoted ? 'New Designation' : 'Designation'}</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:700;color:#0f172a;">${newDesignation}</td></tr>`
            : '';
        const html = `<div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
  <div style="background:#0f172a;padding:20px 24px;color:#ffffff;">
    <h2 style="margin:0;font-size:18px;font-weight:700;">${isPromoted ? 'Promotion & Compensation Revision' : 'Compensation Revision Notice'}</h2>
    <p style="margin:4px 0 0;font-size:13px;color:#94a3b8;">${companyName}</p>
  </div>
  <div style="padding:24px;color:#334155;font-size:14px;line-height:1.6;">
    <p style="margin:0 0 12px;">Dear <strong>${empName}</strong>,</p>
    <p style="margin:0 0 16px;">We are pleased to share the official update regarding your ${isPromoted ? 'promotion and compensation revision' : 'compensation revision'} at <strong>${companyName}</strong>, effective from <strong>${formattedDate}</strong>.</p>
    <table style="width:100%;border-collapse:collapse;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;margin:16px 0;font-size:13px;">
      ${designationRows}
      ${salaryRows}
      <tr><td style="padding:8px 12px;color:#64748b;">Effective Date</td><td style="padding:8px 12px;font-weight:600;color:#0f172a;">${formattedDate}</td></tr>
    </table>
    <p style="margin:16px 0 0;">Thank you for your continued dedication and contributions to our team.</p>
    <p style="margin:16px 0 0;font-size:13px;color:#64748b;">Warm regards,<br/><strong style="color:#0f172a;">HR &amp; People Operations — ${companyName}</strong></p>
  </div>
</div>`;
        return { subject, html };
    };

    const submitPromotion = async () => {
        if (!promoteForm.designationId && !promoteForm.salary) {
            alert('Please select a designation or enter a revised salary.');
            return;
        }
        setSavingPromotion(true);
        const prevSalary = employee?.salary || '';
        const prevDesignation = employee?.designation?.name || '';
        try {
            if (hrSettings?.promotionRequiresApproval) {
                await employeeService.submitPromotionRequest({
                    employeeId: id,
                    revisedSalary: promoteForm.salary || undefined,
                    newDesignationId: promoteForm.designationId || undefined,
                    effectiveDate: promoteForm.effectiveDate || undefined,
                });
                const updatedPromos = await employeeService.listPromotionRequests(id, 'pending').catch(() => []);
                setPendingPromotions(Array.isArray(updatedPromos) ? updatedPromos : []);
                setPromoteModal(false);
                toast.success('Submitted for CEO / Founder approval.');
                return;
            }
            await employeeService.update(id, {
                ...employee,
                designationId: promoteForm.designationId || employee.designationId,
                salary: promoteForm.salary || employee.salary,
            });
            const updated = await employeeService.getById(id);
            setEmployee(updated);
            setPromoteModal(false);
            const selectedDesig = designations.find((d) => String(d.id) === String(promoteForm.designationId))?.name || updated?.designation?.name || prevDesignation;
            const { subject, html } = buildPromotionEmailTemplate({
                emp: updated,
                prevSalary,
                newSalary: promoteForm.salary || updated?.salary,
                prevDesignation,
                newDesignation: selectedDesig,
                effectiveDate: promoteForm.effectiveDate,
            });
            setEmailDraft({ to: updated?.email || '', subject, html });
            setEmailPreviewMode('preview');
            setEmailApprovalModal(true);
            toast.success('Revision saved. Review & approve email before sending.');
        } catch (err) {
            console.error('Promotion failed:', err);
            toast.error(err?.response?.data?.message || 'Failed to apply salary revision.');
        } finally {
            setSavingPromotion(false);
        }
    };

    const handleApprovePromotion = async (reqRow) => {
        setReviewingPromotionId(reqRow.id);
        try {
            await employeeService.approvePromotionRequest(reqRow.id);
            const [updated, updatedPromos] = await Promise.all([
                employeeService.getById(id),
                employeeService.listPromotionRequests(id, 'pending').catch(() => []),
            ]);
            setEmployee(updated);
            setPendingPromotions(Array.isArray(updatedPromos) ? updatedPromos : []);
            const { subject, html } = buildPromotionEmailTemplate({
                emp: updated,
                prevSalary: reqRow.previousSalary || '',
                newSalary: reqRow.revisedSalary || updated?.salary,
                prevDesignation: reqRow.previousDesignationName || '',
                newDesignation: reqRow.newDesignationName || updated?.designation?.name || '',
                effectiveDate: reqRow.effectiveDate,
            });
            setEmailDraft({ to: reqRow.employeeEmail || updated?.email || '', subject, html });
            setEmailPreviewMode('preview');
            setEmailApprovalModal(true);
            toast.success('Approved! Review the email preview and click Send.');
        } catch (err) {
            console.error('Approval failed:', err);
            toast.error(err?.response?.data?.message || 'Only CEO or Founder can approve this request.');
        } finally {
            setReviewingPromotionId(null);
        }
    };

    const handleRejectPromotion = async (reqRow) => {
        setReviewingPromotionId(reqRow.id);
        try {
            await employeeService.rejectPromotionRequest(reqRow.id);
            const updatedPromos = await employeeService.listPromotionRequests(id, 'pending').catch(() => []);
            setPendingPromotions(Array.isArray(updatedPromos) ? updatedPromos : []);
            toast.success('Promotion request rejected.');
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Failed to reject request.');
        } finally {
            setReviewingPromotionId(null);
        }
    };

    const sendApprovedRevisionEmail = async () => {
        if (!emailDraft.to.trim()) {
            toast.error('Please enter a recipient email address.');
            return;
        }
        if (!emailDraft.subject.trim() || !emailDraft.html.trim()) {
            toast.error('Subject and email content are required.');
            return;
        }
        setSendingRevisionEmail(true);
        try {
            await employeeService.sendRevisionEmail(id, {
                to: emailDraft.to.trim(),
                subject: emailDraft.subject.trim(),
                html: emailDraft.html,
            });
            toast.success(`Revision email sent to ${emailDraft.to.trim()}`);
            setEmailApprovalModal(false);
        } catch (err) {
            console.error('Send revision email failed:', err);
            toast.error(err?.response?.data?.message || 'Failed to send revision email.');
        } finally {
            setSendingRevisionEmail(false);
        }
    };

    // ---- Birthday ----
    const saveDob = async () => {
        try {
            await employeeService.update(id, { dateOfBirth: dobValue || null });
            const updated = await employeeService.getById(id);
            setEmployee(updated);
            setEditingDob(false);
        } catch (err) {
            console.error('Failed to save birthday:', err);
            alert('Failed to save birthday.');
        }
    };

    // ---- Payslips ----
    const handlePayslip = async (slip, mode) => {
        setBusyPayslip(`${slip.id}-${mode}`);
        try {
            const blob = await financeService.getPayslipPdf(slip.id);
            const url = window.URL.createObjectURL(blob);
            if (mode === 'download') {
                const a = document.createElement('a');
                a.href = url;
                a.download = `payslip-${slip.month || ''}-${slip.year || ''}.pdf`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => window.URL.revokeObjectURL(url), 2000);
            } else {
                window.open(url, '_blank', 'noopener');
                setTimeout(() => window.URL.revokeObjectURL(url), 60000);
            }
        } catch (err) {
            console.error('Payslip fetch failed:', err);
            alert('Unable to load payslip PDF.');
        } finally {
            setBusyPayslip(null);
        }
    };

    const handleSaveEmployee = async (employeeData) => {
        try {
            const payload = {
                employeeCode: employeeData.employeeCode || '',
                firstName: employeeData.firstName || '',
                lastName: employeeData.lastName || '',
                email: employeeData.email || '',
                phone: employeeData.phone || '',
                companyId: currentUser?.company?.id || currentUser?.companyId || '',
                departmentId: employeeData.departmentId || '',
                designationId: employeeData.designationId || '',
                role: employeeData.roleIds?.[0] || '',
                roleIds: employeeData.roleIds || [],
                hireDate: employeeData.hireDate || new Date().toISOString(),
                salary: employeeData.salary || '',
                manager: employeeData.manager || '',
                branch: employeeData.branch || '',
                employmentType: employeeData.employmentType || '',
                status: employeeData.status || 'active',
                address: employeeData.address || '',
                emergencyContact: employeeData.emergencyContact || '',
                emergencyPhone: employeeData.emergencyPhone || '',
                skills: employeeData.skills || [],
                permissionIds: employeeData.permissionIds || [],
                avatar: employeeData.avatar || '',
                documents: employeeData.documents || [],
                startTime: employeeData.startTime || '',
                endTime: employeeData.endTime || '',
                checkInTime: employeeData.checkInTime || '',
                employeeType: employeeData.employeeType || 'office',
                workFromHome: employeeData.workFromHome || false
            };

            await employeeService.update(employee.id, payload);
            toast.success('Employee details updated successfully!');
            setIsEditModalOpen(false);
            
            // Re-fetch details to update UI immediately
            const updatedEmp = await employeeService.getById(id);
            setEmployee(updatedEmp);
        } catch (err) {
            const message = err?.response?.data?.message || err?.message || 'Failed to update employee details.';
            toast.error(message);
            throw new Error(message);
        }
    };

    const handleUpdateLeaveStatus = async (leaveId, newStatus) => {
        try {
            await leaveService.updateStatus(leaveId, newStatus);
            toast.success(`Leave status updated to ${newStatus}`);
            // Re-fetch employee leaves to update UI
            const leavesData = await leaveService.getEmployeeLeaves(id);
            setLeaves(leavesData?.data || leavesData || []);
        } catch (error) {
            console.error('Failed to update leave status:', error);
            toast.error('Failed to update leave status');
        }
    };

    const handleDeleteLeave = async (leaveId) => {
        if (!window.confirm('Are you sure you want to delete this leave record?')) return;
        try {
            await leaveService.delete(leaveId);
            toast.success('Leave record deleted successfully');
            // Re-fetch employee leaves to update UI
            const leavesData = await leaveService.getEmployeeLeaves(id);
            setLeaves(leavesData?.data || leavesData || []);
        } catch (error) {
            console.error('Failed to delete leave record:', error);
            toast.error('Failed to delete leave record');
        }
    };

    const handleRecordLeaveSubmit = async (e) => {
        e.preventDefault();
        try {
            const activeCompanyId = currentUser?.company?.id || currentUser?.companyId;
            const payload = {
                ...leaveFormData,
                employeeId: employee.id,
                companyId: activeCompanyId
            };
            await leaveService.create(payload);
            toast.success('Leave recorded successfully');
            setIsLeaveModalOpen(false);
            
            // Re-fetch employee leaves
            const leavesData = await leaveService.getEmployeeLeaves(id);
            setLeaves(leavesData?.data || leavesData || []);
            
            // Reset form
            setLeaveFormData({
                startDate: '',
                endDate: '',
                type: 'casual',
                reason: '',
                status: 'APPROVED'
            });
        } catch (error) {
            console.error('Failed to record leave:', error);
            toast.error(error?.response?.data?.message || 'Failed to record leave');
        }
    };
    const currentRoleIds = employee?.user?.roles?.map(r => r.id) || [];
    const isIntern = employee?.employmentType?.toLowerCase() === 'intern';
    const documents = employee?.documents || [];
 
    const timeline = employee ? [
        { title: 'Onboarded', date: employee.hireDate, icon: 'UserPlus', color: 'bg-primary' },
        { title: isIntern ? 'Started as Intern' : 'Started as Employee', date: employee.hireDate, icon: 'FileText', color: 'bg-slate-500' },
        currentRoleIds.some(rid => roles.find(r => r.id === rid)?.name === 'Manager') &&
        { title: 'Promoted to Management', date: 'Active', icon: 'TrendingUp', color: 'bg-primary' }
    ].filter(Boolean) : [];

    // Sibling navigation indices for employee switching
    const currentIdx = siblingEmployees.findIndex(e => String(e.id) === String(employee?.id || id));
    const prevEmployee = currentIdx > 0 ? siblingEmployees[currentIdx - 1] : null;
    const nextEmployee = currentIdx >= 0 && currentIdx < siblingEmployees.length - 1 ? siblingEmployees[currentIdx + 1] : null;

    const handleDownloadExcel = () => {
        try {
            const fileName = exportSingleEmployeeDossier(employee, { tasks, leaves });
            toast.success(`Downloaded ${fileName} successfully!`);
        } catch (err) {
            console.error('Failed to export employee dossier:', err);
            toast.error('Failed to generate Excel download.');
        }
    };
 
    return (
        <div className="min-h-screen bg-background">
            <Header />
            <Sidebar isCollapsed={sidebarCollapsed} onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)} />
 
            <main className={`transition-all duration-300 ${sidebarCollapsed ? "lg:ml-16" : "lg:ml-60"} pt-14 pb-6`}>
                <div className="max-w-[1600px] mx-auto px-3 sm:px-4 md:px-5 py-4">

                    {loading ? (
                        <DetailSkeleton />
                    ) : !employee ? (
                        <div className="bg-card rounded-lg p-12 border border-border/60 text-center shadow-sm">
                            <Icon name="UserX" className="text-muted-foreground/30 mx-auto mb-4" size={48} />
                            <h2 className="text-lg font-bold text-foreground mb-1">Employee Not Found</h2>
                            <p className="text-muted-foreground text-sm mb-4">The employee record could not be found or you do not have permission to view it.</p>
                            <button onClick={() => navigate(-1)} className="px-4 py-2 bg-primary text-white text-xs font-bold rounded-xl hover:bg-primary/95 transition-all">Go Back</button>
                        </div>
                    ) : (
                        <>
                            {/* TOP ACTION BAR WITH EMPLOYEE SWITCHER & EXCEL DOWNLOAD */}
                            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between mb-3 bg-card px-2.5 py-2 rounded-lg border border-border gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <button onClick={() => navigate('/employee-management')} className="p-1.5 hover:bg-muted/60 rounded-md transition-colors border border-border/50" title="Back to Employee Directory">
                                        <Icon name="ArrowLeft" size={16} className="text-muted-foreground/70" />
                                    </button>
                                    {/* EMPLOYEE SWITCHER */}
                                    <div className="flex items-center gap-1.5 bg-muted/40 p-1 rounded-xl border border-border/60">
                                        <button
                                            onClick={() => prevEmployee && navigate(`/employees/${prevEmployee.id}${profileTab ? `?tab=${profileTab}` : ''}`)}
                                            disabled={!prevEmployee}
                                            className="p-1.5 hover:bg-card rounded-lg text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-2xs"
                                            title={prevEmployee ? `Previous: ${prevEmployee.user?.firstName || 'Employee'}` : 'First employee'}
                                        >
                                            <Icon name="ChevronLeft" size={16} />
                                        </button>

                                        <div className="relative">
                                            <select
                                                value={employee?.id || id}
                                                onChange={(e) => navigate(`/employees/${e.target.value}${profileTab ? `?tab=${profileTab}` : ''}`)}
                                                className="appearance-none bg-card hover:bg-card/90 text-foreground text-xs font-semibold py-1.5 pl-3 pr-8 rounded-lg border border-border/60 focus:outline-hidden focus:ring-2 focus:ring-primary/20 transition-all cursor-pointer max-w-[170px] sm:max-w-[210px] truncate shadow-2xs"
                                            >
                                                {siblingEmployees.length > 0 ? (
                                                    siblingEmployees.map((emp, idx) => {
                                                        const u = emp.user || {};
                                                        const name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Employee';
                                                        const code = emp.employeeCode || emp.designation?.title || 'Staff';
                                                        return (
                                                            <option key={emp.id} value={emp.id}>
                                                                {idx + 1}. {name} ({code})
                                                            </option>
                                                        );
                                                    })
                                                ) : (
                                                    <option value={employee?.id || id}>
                                                        {employee?.user?.firstName || ''} {employee?.user?.lastName || ''} ({employee?.employeeCode || 'N/A'})
                                                    </option>
                                                )}
                                            </select>
                                            <Icon name="ChevronDown" size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/60 pointer-events-none" />
                                        </div>

                                        <button
                                            onClick={() => nextEmployee && navigate(`/employees/${nextEmployee.id}${profileTab ? `?tab=${profileTab}` : ''}`)}
                                            disabled={!nextEmployee}
                                            className="p-1.5 hover:bg-card rounded-lg text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-2xs"
                                            title={nextEmployee ? `Next: ${nextEmployee.user?.firstName || 'Employee'}` : 'Last employee'}
                                        >
                                            <Icon name="ChevronRight" size={16} />
                                        </button>

                                        {siblingEmployees.length > 0 && (
                                            <span className="text-[10px] font-bold text-muted-foreground/70 px-2 py-0.5 bg-card rounded-md border border-border/40 hidden sm:inline-block">
                                                {currentIdx >= 0 ? currentIdx + 1 : 1}/{siblingEmployees.length}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 self-end lg:self-auto flex-wrap">
                                    <button 
                                        onClick={handleDownloadExcel} 
                                        className="h-8 px-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 text-xs font-medium rounded-md hover:bg-emerald-100 transition-colors flex items-center gap-1.5 border border-emerald-200/60 cursor-pointer"
                                        title="Download complete employee profile as an Excel (.xlsx) file"
                                    >
                                        <Icon name="FileSpreadsheet" size={14} className="text-emerald-600" />
                                        <span>Download Excel</span>
                                    </button>
                                    <button onClick={() => setIsEditModalOpen(true)} className="h-8 px-2.5 bg-blue-50 text-blue-600 text-xs font-medium rounded-md hover:bg-blue-100 transition-colors flex items-center gap-1.5 border border-blue-200/50">
                                        <Icon name="Pencil" size={13} /> Edit Details
                                    </button>
                                    <button onClick={() => navigate(`/hr/people/${id}`)} className="h-8 px-2.5 bg-card text-foreground text-xs font-medium rounded-md hover:bg-muted transition-colors flex items-center gap-1.5 border border-border" title="Manager, probation, salary structure, bank and ID details, career history, leave balance and assets">
                                        <Icon name="IdCard" size={13} /> HR record
                                    </button>
                                    <button onClick={openPromote} className="h-8 px-2.5 bg-indigo-50 text-indigo-600 text-xs font-medium rounded-md hover:bg-indigo-100 transition-colors flex items-center gap-1.5 border border-indigo-200/50">
                                        <Icon name="TrendingUp" size={13} /> Promote
                                    </button>
                                    <button onClick={() => setShowIdCard(true)} className="h-8 px-2.5 bg-primary/10 text-primary text-xs font-medium rounded-md hover:bg-primary/20 transition-colors flex items-center gap-1.5 border border-primary/20">
                                        <Icon name="CreditCard" size={13} /> Generate ID Card
                                    </button>
                                    <div className="relative">
                                        <button onClick={() => setActiveMenu(activeMenu === 'main' ? null : 'main')} className="h-8 w-8 flex items-center justify-center bg-sidebar text-white rounded-md"><Icon name="MoreHorizontal" size={16} /></button>
                                        {activeMenu === 'main' && (
                                            <div className="absolute right-0 mt-2 w-48 bg-card border border-border rounded-xl shadow-md py-2 z-50">
                                                <button onClick={() => handleAction('block')} className="w-full px-4 py-2 text-left text-xs font-bold text-muted-foreground hover:bg-muted/60 flex items-center gap-2"><Icon name="Slash" size={14} /> Block Access</button>
                                                <button onClick={() => handleAction('inactive')} className="w-full px-4 py-2 text-left text-xs font-bold text-muted-foreground hover:bg-muted/60 flex items-center gap-2"><Icon name="Moon" size={14} /> Make Inactive</button>
                                                <div className="border-t border-border/40 my-1"></div>
                                                <button onClick={() => { setActiveMenu(null); navigate(`/offboarding?employeeId=${employee?.id}`); }} className="w-full px-4 py-2 text-left text-xs font-bold text-foreground hover:bg-muted/60 flex items-center gap-2"><Icon name="DoorOpen" size={14} /> Start exit process</button>
                                                <button onClick={() => handleAction('terminate')} className="w-full px-4 py-2 text-left text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2"><Icon name="UserX" size={14} /> Terminate</button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                    {pendingPromotions.length > 0 && (
                        <div className="mb-3 space-y-2">
                            {pendingPromotions.map((reqRow) => (
                                <div key={reqRow.id} className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="space-y-0.5">
                                        <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                                            <Icon name="Clock" size={14} className="text-amber-600" />
                                            <span>Pending CEO / Founder Approval — Promotion &amp; Salary Revision</span>
                                        </div>
                                        <p className="text-[11px] text-amber-800 dark:text-amber-300">
                                            Salary: <strong>₹{reqRow.previousSalary || '—'}</strong> → <strong>₹{reqRow.revisedSalary || '—'}</strong>
                                            {reqRow.newDesignationName ? <> • Designation: <strong>{reqRow.previousDesignationName || '—'}</strong> → <strong>{reqRow.newDesignationName}</strong></> : null}
                                            {reqRow.effectiveDate ? <> • Effective: <strong>{reqRow.effectiveDate}</strong></> : null}
                                            <> • Requested by {reqRow.requestedByName}</>
                                        </p>
                                    </div>
                                    {isCeoOrFounder ? (
                                        <div className="flex items-center gap-2 shrink-0">
                                            <button
                                                type="button"
                                                disabled={reviewingPromotionId === reqRow.id}
                                                onClick={() => handleRejectPromotion(reqRow)}
                                                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                                            >
                                                Reject
                                            </button>
                                            <button
                                                type="button"
                                                disabled={reviewingPromotionId === reqRow.id}
                                                onClick={() => handleApprovePromotion(reqRow)}
                                                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 disabled:opacity-60"
                                            >
                                                {reviewingPromotionId === reqRow.id ? <Icon name="Loader" size={13} className="animate-spin" /> : <Icon name="CheckCircle" size={13} />}
                                                Approve &amp; Preview Email
                                            </button>
                                        </div>
                                    ) : (
                                        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 shrink-0">
                                            Awaiting CEO / Founder Approval
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">

                        {/* LEFT: Profile & Timeline */}
                        <div className="lg:col-span-4 space-y-3">
                            <div className="bg-card rounded-lg p-3 border border-border/60 text-center">
                                <div className="relative w-12 h-12 mx-auto mb-1.5 group">
                                    <div className="w-12 h-12 rounded-md bg-primary/10 border border-border overflow-hidden">
                                        <img src={employee.avatar || `https://ui-avatars.com/api/?name=${employee.user?.firstName}+${employee.user?.lastName}&background=6366f1&color=fff`} className="w-full h-full object-cover rounded-lg" alt="avatar" />
                                    </div>
                                    <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                                    <button
                                        onClick={() => avatarInputRef.current?.click()}
                                        disabled={uploadingAvatar}
                                        title="Edit profile image"
                                        className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                        {uploadingAvatar ? <Icon name="Loader" size={18} className="animate-spin" /> : <Icon name="Camera" size={18} />}
                                    </button>
                                    <button
                                        onClick={() => avatarInputRef.current?.click()}
                                        disabled={uploadingAvatar}
                                        className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-sidebar text-white flex items-center justify-center shadow-sm border-2 border-card"
                                    >
                                        <Icon name="Pencil" size={12} />
                                    </button>
                                </div>
                                <h2 className="text-sm font-semibold text-foreground">{employee.user?.firstName} {employee.user?.lastName}</h2>
                                <p className="text-[10px] font-semibold text-primary uppercase tracking-wide mt-1 px-2 py-0.5 bg-primary/10 inline-block rounded-md">{employee.designation?.name || 'Staff'}</p>
                                {workMode?.policy && (
                                    <div className="mt-2 flex justify-center">
                                        <WorkModeBadge policy={workMode.policy} />
                                    </div>
                                )}

                                {/* Birthday — captured so the admin gets a birthday alert */}
                                <div className="mt-2 pt-2 border-t border-border flex items-center justify-center gap-1.5 text-xs">
                                    <Icon name="Gift" size={14} className="text-primary" />
                                    {editingDob ? (
                                        <span className="flex items-center gap-1.5">
                                            <input 
                                                type="date" 
                                                value={dobValue} 
                                                onChange={(e) => setDobValue(e.target.value)} 
                                                className="border border-border bg-background rounded-md px-2 py-1 text-xs outline-none focus:border-primary" 
                                            />
                                            <button onClick={saveDob} className="text-primary font-bold hover:underline">Save</button>
                                            <button onClick={() => setEditingDob(false)} className="text-muted-foreground/70 hover:text-muted-foreground">Cancel</button>
                                        </span>
                                    ) : (
                                        <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
                                            {employee.dateOfBirth ? (
                                                (() => {
                                                    try {
                                                        const d = new Date(employee.dateOfBirth);
                                                        return isNaN(d.getTime()) ? 'Birthday not set' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
                                                    } catch {
                                                        return 'Birthday not set';
                                                    }
                                                })()
                                            ) : 'Birthday not set'}
                                            <button 
                                                onClick={() => { 
                                                    let val = '';
                                                    if (employee.dateOfBirth) {
                                                        try {
                                                            const d = new Date(employee.dateOfBirth);
                                                            if (!isNaN(d.getTime())) val = d.toISOString().slice(0, 10);
                                                        } catch {}
                                                    }
                                                    setDobValue(val); 
                                                    setEditingDob(true); 
                                                }} 
                                                className="text-primary font-bold hover:underline"
                                            >
                                                {employee.dateOfBirth ? 'Edit' : 'Add'}
                                            </button>
                                        </span>
                                    )}
                                </div>

                                {/* Quick stats — replaces the tall placeholder cards */}
                                <div className="grid grid-cols-3 gap-1 mt-2 pt-2 border-t border-border">
                                    <div>
                                        <p className="text-sm font-semibold text-foreground">{projects.length}</p>
                                        <p className="text-[9px] font-bold text-muted-foreground/70 uppercase tracking-wide">Projects</p>
                                    </div>
                                    <div>
                                        <p className="text-sm font-semibold text-foreground">{tasks.length}</p>
                                        <p className="text-[9px] font-bold text-muted-foreground/70 uppercase tracking-wide">Tasks</p>
                                    </div>
                                    <div>
                                        <p className="text-sm font-semibold text-foreground">{leaves.length}</p>
                                        <p className="text-[9px] font-bold text-muted-foreground/70 uppercase tracking-wide">Leaves</p>
                                    </div>
                                </div>
                            </div>

                            {/* Work arrangement — permanent WFH vs granted days */}
                            {workMode?.policy && (
                                <WorkModeSummary policy={workMode.policy} requests={workMode.requests} />
                            )}

                            {/* Role / Department */}
                            <div className="bg-card rounded-lg px-3 py-2.5 border border-border/60">
                                <h4 className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Internal Role</h4>
                                <p className="text-xs font-semibold text-foreground mt-0.5">{employee.designation?.name || 'Staff Member'}</p>
                                <p className="text-xs text-muted-foreground/70 mt-1 font-medium">Mapped to {employee.department?.name || 'General'} Department</p>
                            </div>

                            {/* TIMELINE */}
                            <div className="bg-card rounded-lg px-3 py-2.5 border border-border/60">
                                <h3 className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-2">Career Journey</h3>
                                <div className="space-y-2">
                                    {timeline.map((item, index) => (
                                        <div key={index} className="flex gap-2.5 relative">
                                            {index !== timeline.length - 1 && <div className="absolute left-3 top-6 w-px h-4 bg-border"></div>}
                                            <div className={`w-6 h-6 rounded-full ${item.color} flex items-center justify-center text-white shrink-0`}>
                                                <Icon name={item.icon} size={12} />
                                            </div>
                                            <div>
                                                <p className="text-xs font-semibold text-foreground leading-tight">{item.title}</p>
                                                <p className="text-[10px] text-muted-foreground font-medium uppercase">{item.date && item.date !== 'Active' ? fmtDate(item.date) : 'Active'}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* RIGHT: Responsibilities & Records */}
                        <div className="lg:col-span-8 space-y-3">

                            {isAdmin && (
                                <div className="bg-card rounded-lg border border-border/60 overflow-hidden">
                                    <div className="px-3 py-2 border-b border-border bg-muted/20 flex items-center justify-between">
                                        <h3 className="text-xs font-semibold text-foreground">Responsibility Management</h3>
                                        <span className="text-[10px] font-bold text-muted-foreground/70 uppercase">Status: <span className="text-emerald-500">{employee.status}</span></span>
                                    </div>

                                    <div className="divide-y divide-border">
                                        {roles.map((role) => {
                                            const isActive = currentRoleIds.includes(role.id);
                                            const isAdminRole = role.name === 'Admin';
                                            const canBeAdmin = currentRoleIds.some(rid => roles.find(r => r.id === rid)?.name === 'Manager');
                                            if (isAdminRole && !canBeAdmin && !isActive) return null;

                                            return (
                                                <div key={role.id} className="px-3 py-1.5 flex items-center justify-between gap-2 hover:bg-muted/30 transition-colors">
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5">
                                                            <h4 className="text-xs font-semibold text-foreground truncate">{role.name === 'Manager' ? 'Department Oversight' : role.name === 'Admin' ? 'System Administration' : 'Standard Operations'}</h4>
                                                            {isActive && <span className="px-1.5 py-0.5 bg-primary text-white text-[9px] font-semibold rounded uppercase shrink-0">Current</span>}
                                                        </div>
                                                        <p className="text-[11px] text-muted-foreground truncate">{role.description || 'Access level definition.'}</p>
                                                    </div>
                                                    <button onClick={() => handleRoleChange(role.id, isActive ? 'revoke' : 'grant')} className={`h-6 px-2 rounded-md text-[10px] font-semibold transition-colors shrink-0 ${isActive ? 'bg-muted text-muted-foreground' : 'bg-sidebar text-white'}`}>
                                                        {isActive ? 'Revoke Access' : `Grant Access`}
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* ===== UNIFIED RECORDS PANEL ===== */}
                            <div className="bg-card rounded-lg border border-border/60 overflow-hidden">
                                <div className="px-3 py-2 border-b border-border bg-muted/20 flex items-center gap-1 overflow-x-auto">
                                    <h3 className="text-xs font-semibold text-foreground mr-auto pl-1 shrink-0">Employee Records</h3>
                                    {RECORD_TABS.map((tab) => (
                                        <button
                                            key={tab.key}
                                            onClick={() => setProfileTab(tab.key)}
                                            className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors shrink-0 ${profileTab === tab.key ? 'bg-sidebar text-white' : 'text-muted-foreground hover:bg-muted'}`}
                                        >
                                            <span className="flex items-center gap-1.5"><Icon name={tab.icon} size={13} /> {tab.label}</span>
                                        </button>
                                    ))}
                                </div>

                                {/* Attendance */}
                                {profileTab === 'attendance' && (
                                    <div className="p-3">
                                        <div className="flex items-center gap-0.5 mb-2 w-fit bg-muted/60 p-0.5 rounded-md">
                                            <button onClick={() => setAttendanceView('calendar')} className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 ${attendanceView === 'calendar' ? 'bg-card text-foreground' : 'text-muted-foreground'}`}>
                                                <Icon name="Calendar" size={12} /> Calendar
                                            </button>
                                            <button onClick={() => setAttendanceView('timeline')} className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 ${attendanceView === 'timeline' ? 'bg-card text-foreground' : 'text-muted-foreground'}`}>
                                                <Icon name="List" size={12} /> Timeline
                                            </button>
                                        </div>
                                        {attendanceView === 'calendar'
                                            ? <div className="max-w-[420px]"><AttendanceCalendar employeeId={id} compact /></div>
                                            : <AttendanceTimeline employeeId={id} />}
                                    </div>
                                )}

                                {/* Tasks */}
                                {profileTab === 'tasks' && (
                                    <div className="p-3">
                                        {tasks.length === 0 ? (
                                            <EmptyState icon="CheckSquare" title="No tasks assigned" hint="Tasks assigned to this employee will appear here." />
                                        ) : (
                                            <div className="space-y-2">
                                                {tasks.map((t) => (
                                                    <div key={t.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/40 hover:bg-muted/60 border border-transparent hover:border-border transition-all">
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-bold text-foreground truncate">{t.title}</p>
                                                            <p className="text-[10px] text-muted-foreground/70 font-medium mt-0.5 flex items-center gap-2">
                                                                <span className="flex items-center gap-1"><Icon name="Briefcase" size={11} /> {t.project?.name || 'No project'}</span>
                                                                {t.dueDate && <span className="flex items-center gap-1"><Icon name="Calendar" size={11} /> {fmtDate(t.dueDate)}</span>}
                                                            </p>
                                                        </div>
                                                        <div className="flex items-center gap-2 shrink-0 ml-3">
                                                            {typeof t.progress === 'number' && <span className="text-[10px] font-bold text-muted-foreground/70">{t.progress}%</span>}
                                                            <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full uppercase border ${pill(t.status)}`}>{t.status || 'todo'}</span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Projects */}
                                {profileTab === 'projects' && (
                                    <div className="p-3">
                                        {projects.length === 0 ? (
                                            <EmptyState icon="Briefcase" title="No active projects" hint="Projects the employee is working on will appear here." />
                                        ) : (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                {projects.map((p) => {
                                                    const pct = p.tasks.length ? Math.round((p.done / p.tasks.length) * 100) : 0;
                                                    return (
                                                        <div key={p.id} className="p-4 rounded-lg bg-muted/40 border border-border/60">
                                                            <div className="flex items-center justify-between mb-2">
                                                                <p className="text-sm font-bold text-foreground truncate">{p.name}</p>
                                                                <span className="text-[10px] font-bold text-muted-foreground/70">{p.done}/{p.tasks.length}</span>
                                                            </div>
                                                            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                                                                <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                                                            </div>
                                                            <p className="text-[10px] text-muted-foreground/70 font-medium mt-2">{p.tasks.length} task{p.tasks.length !== 1 ? 's' : ''} · {pct}% done</p>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Leaves */}
                                {profileTab === 'leaves' && (
                                    <div className="p-3">
                                        <div className="flex items-center justify-between mb-4 border-b border-border/40 pb-3">
                                            <p className="text-xs font-bold text-muted-foreground/70 uppercase tracking-wide">Leave History ({leaves.length})</p>
                                            <button
                                                onClick={() => setIsLeaveModalOpen(true)}
                                                className="px-3 py-1.5 bg-sidebar text-white text-xs font-bold rounded-xl flex items-center gap-1.5 hover:opacity-95 transition-all shadow-sm"
                                            >
                                                <Icon name="Plus" size={13} /> Record Leave
                                            </button>
                                        </div>

                                        {leaves.length === 0 ? (
                                            <EmptyState icon="Palmtree" title="No leave records" hint="Leave requests taken by this employee will appear here." />
                                        ) : (
                                            <div className="space-y-2">
                                                {leaves.map((lv) => (
                                                    <div key={lv.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border border-transparent hover:border-border transition-all">
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-bold text-foreground capitalize">{lv.type} leave · {inclusiveDays(lv.startDate, lv.endDate)} day{inclusiveDays(lv.startDate, lv.endDate) !== 1 ? 's' : ''}</p>
                                                            <p className="text-[10px] text-muted-foreground/70 font-medium mt-0.5">{fmtDate(lv.startDate)} → {fmtDate(lv.endDate)}{lv.reason ? ` · ${lv.reason}` : ''}</p>
                                                        </div>
                                                        <div className="flex items-center gap-2 shrink-0 ml-3">
                                                            <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full uppercase border ${pill(lv.status)}`}>{lv.status || 'pending'}</span>
                                                            
                                                            {lv.status?.toUpperCase() === 'PENDING' && (
                                                                <>
                                                                    <button
                                                                        onClick={() => handleUpdateLeaveStatus(lv.id, 'APPROVED')}
                                                                        title="Approve Leave"
                                                                        className="p-1.5 border border-emerald-200 rounded-lg hover:bg-emerald-50 text-emerald-600 transition-colors"
                                                                    >
                                                                        <Icon name="Check" size={12} />
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleUpdateLeaveStatus(lv.id, 'REJECTED')}
                                                                        title="Reject Leave"
                                                                        className="p-1.5 border border-rose-200 rounded-lg hover:bg-rose-50 text-rose-600 transition-colors"
                                                                    >
                                                                        <Icon name="X" size={12} />
                                                                    </button>
                                                                </>
                                                            )}
                                                            <button
                                                                onClick={() => handleDeleteLeave(lv.id)}
                                                                title="Delete Leave Record"
                                                                className="p-1.5 border border-border rounded-lg hover:bg-muted text-muted-foreground hover:text-rose-600 transition-colors"
                                                            >
                                                                <Icon name="Trash" size={12} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Documents */}
                                {profileTab === 'documents' && (
                                    <div className="p-3">
                                        <div className="flex items-center justify-between mb-4">
                                            <p className="text-xs font-bold text-muted-foreground/70 uppercase tracking-wide">Attached Files ({documents.length})</p>
                                            <input ref={fileInputRef} type="file" className="hidden" onChange={handleDocUpload} />
                                            <button
                                                onClick={() => fileInputRef.current?.click()}
                                                disabled={uploadingDoc}
                                                className="px-4 py-2 bg-sidebar text-white text-xs font-bold rounded-xl flex items-center gap-2 disabled:opacity-60"
                                            >
                                                {uploadingDoc ? <Icon name="Loader" size={14} className="animate-spin" /> : <Icon name="Upload" size={14} />}
                                                {uploadingDoc ? 'Uploading…' : 'Upload Document'}
                                            </button>
                                        </div>
                                        {documents.length === 0 ? (
                                            <EmptyState icon="FileText" title="No documents yet" hint="Upload contracts, ID proofs or certificates — you can add your own too." />
                                        ) : (
                                            <div className="space-y-2">
                                                {documents.map((doc, idx) => (
                                                    <div key={idx} className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border border-transparent hover:border-border transition-all">
                                                        <div className="flex items-center gap-3 min-w-0">
                                                            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                                                                <Icon name="FileText" size={15} className="text-primary" />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="text-sm font-bold text-foreground truncate">{doc.name}</p>
                                                                <p className="text-[10px] text-muted-foreground/70 font-medium mt-0.5">
                                                                    {doc.size ? `${doc.size} · ` : ''}{doc.uploadedBy ? `by ${doc.uploadedBy}` : ''}{doc.uploadedAt ? ` · ${fmtDate(doc.uploadedAt)}` : ''}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2 shrink-0 ml-3">
                                                            <button onClick={() => window.open(doc.url, '_blank', 'noopener')} title="Preview" className="p-2 border border-border rounded-lg hover:bg-muted/60 text-muted-foreground"><Icon name="Eye" size={14} /></button>
                                                            <a href={doc.url} download target="_blank" rel="noopener noreferrer" title="Download" className="p-2 border border-border rounded-lg hover:bg-muted/60 text-muted-foreground"><Icon name="Download" size={14} /></a>
                                                            <button onClick={() => removeDocument(idx)} title="Remove" className="p-2 border border-rose-50 rounded-lg text-rose-500 hover:bg-rose-50"><Icon name="Trash2" size={14} /></button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Payslips */}
                                {profileTab === 'payslips' && (
                                    <div className="p-3">
                                        {payslipRecords.length === 0 ? (
                                            <EmptyState icon="Wallet" title="No payslips available" hint="Payslip records will appear here after payroll is processed." />
                                        ) : (
                                            <div className="space-y-2">
                                                {payslipRecords.map((slip) => (
                                                    <div key={slip.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/40 hover:bg-muted/60 transition-all border border-transparent hover:border-border">
                                                        <div className="flex items-center gap-3 min-w-0">
                                                            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                                                                <Icon name="FileText" size={15} className="text-primary" />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="text-sm font-bold text-foreground">
                                                                    {new Date(0, (slip.month || 1) - 1).toLocaleString('default', { month: 'long' })} {slip.year}
                                                                </p>
                                                                <p className="text-[10px] text-muted-foreground/70 font-medium mt-0.5">Net Salary: ₹{slip.netSalary?.toLocaleString('en-IN') || '0'}</p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2 shrink-0 ml-3">
                                                            <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full uppercase border ${pill(slip.status)}`}>{slip.status || 'pending'}</span>
                                                            <button onClick={() => handlePayslip(slip, 'preview')} disabled={busyPayslip === `${slip.id}-preview`} title="Preview" className="p-2 border border-border rounded-lg hover:bg-muted/60 text-muted-foreground disabled:opacity-50">
                                                                {busyPayslip === `${slip.id}-preview` ? <Icon name="Loader" size={14} className="animate-spin" /> : <Icon name="Eye" size={14} />}
                                                            </button>
                                                            <button onClick={() => handlePayslip(slip, 'download')} disabled={busyPayslip === `${slip.id}-download`} title="Download" className="p-2 border border-border rounded-lg hover:bg-muted/60 text-muted-foreground disabled:opacity-50">
                                                                {busyPayslip === `${slip.id}-download` ? <Icon name="Loader" size={14} className="animate-spin" /> : <Icon name="Download" size={14} />}
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </>
            )}
                </div>
            </main>

            {/* ID CARD MODAL */}
            {showIdCard && (
                <IdCardModal
                    employee={employee}
                    company={employee.company || currentUser?.company}
                    onClose={() => setShowIdCard(false)}
                />
            )}

            {/* PROMOTION MODAL */}
            {promoteModal  && <ModalBehavior onClose={() => setPromoteModal(false)} />}
            {promoteModal && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" onClick={() => setPromoteModal(false)}>
                    <div className="bg-card w-full max-w-md rounded-2xl shadow-xl border border-border" onClick={(e) => e.stopPropagation()}>
                        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                            <h3 className="text-sm font-bold text-foreground flex items-center gap-2"><Icon name="TrendingUp" size={16} className="text-emerald-600" /> Revise Salary / Promote Employee</h3>
                            <button onClick={() => setPromoteModal(false)} className="p-1 hover:bg-muted/60 rounded-lg text-muted-foreground/70"><Icon name="X" size={18} /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wide">Revised Salary (₹ Monthly)</label>
                                <input type="text" value={promoteForm.salary} onChange={(e) => setPromoteForm((f) => ({ ...f, salary: e.target.value }))} placeholder="e.g. 15000" className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-sm" />
                            </div>
                            <div>
                                <label className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wide">New Designation (Optional)</label>
                                <select value={promoteForm.designationId} onChange={(e) => setPromoteForm((f) => ({ ...f, designationId: e.target.value }))} className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-sm bg-card">
                                    <option value="">Keep current designation…</option>
                                    {designations.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wide">Effective Date</label>
                                <input type="date" value={promoteForm.effectiveDate} onChange={(e) => setPromoteForm((f) => ({ ...f, effectiveDate: e.target.value }))} className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-sm" />
                            </div>
                        </div>
                        <div className="px-6 py-4 border-t border-border flex justify-end gap-2">
                            <button onClick={() => setPromoteModal(false)} className="px-4 py-2 text-xs font-bold text-muted-foreground rounded-xl hover:bg-muted/60">Cancel</button>
                            <button onClick={submitPromotion} disabled={savingPromotion} className="px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl flex items-center gap-2 disabled:opacity-60">
                                {savingPromotion && <Icon name="Loader" size={14} className="animate-spin" />}
                                {hrSettings?.promotionRequiresApproval ? 'Submit for Approval' : 'Apply & Review Email'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* PROMOTION / SALARY REVISION EMAIL APPROVAL & PREVIEW MODAL */}
            {emailApprovalModal && <ModalBehavior onClose={() => setEmailApprovalModal(false)} />}
            {emailApprovalModal && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" onClick={() => setEmailApprovalModal(false)}>
                    <div className="bg-card w-full max-w-2xl rounded-2xl shadow-xl border border-border overflow-hidden" onClick={(e) => e.stopPropagation()}>
                        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                                    <Icon name="Mail" size={16} className="text-emerald-600" /> Approve & Send Revision Email
                                </h3>
                                <p className="text-[11px] text-muted-foreground mt-0.5">Preview or edit the notification template before manually sending it to the employee.</p>
                            </div>
                            <button onClick={() => setEmailApprovalModal(false)} className="text-muted-foreground/70 hover:text-muted-foreground"><Icon name="X" size={18} /></button>
                        </div>
                        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wide">Recipient Email (To)</label>
                                    <input
                                        type="email"
                                        value={emailDraft.to}
                                        onChange={(e) => setEmailDraft((d) => ({ ...d, to: e.target.value }))}
                                        placeholder="employee@company.com"
                                        className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-xs bg-background"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wide">Email Subject</label>
                                    <input
                                        type="text"
                                        value={emailDraft.subject}
                                        onChange={(e) => setEmailDraft((d) => ({ ...d, subject: e.target.value }))}
                                        className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-xs bg-background"
                                    />
                                </div>
                            </div>
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <label className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wide">Email Message / Template</label>
                                    <div className="inline-flex rounded-lg border border-border p-0.5 bg-muted/40">
                                        <button
                                            type="button"
                                            onClick={() => setEmailPreviewMode('preview')}
                                            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition ${emailPreviewMode === 'preview' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}
                                        >
                                            Preview
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setEmailPreviewMode('edit')}
                                            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition ${emailPreviewMode === 'edit' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}
                                        >
                                            Edit Template
                                        </button>
                                    </div>
                                </div>
                                {emailPreviewMode === 'preview' ? (
                                    <div className="border border-border rounded-xl bg-white p-4 overflow-auto max-h-[340px]" dangerouslySetInnerHTML={{ __html: emailDraft.html }} />
                                ) : (
                                    <textarea
                                        rows={12}
                                        value={emailDraft.html}
                                        onChange={(e) => setEmailDraft((d) => ({ ...d, html: e.target.value }))}
                                        className="w-full border border-border rounded-xl p-3 text-xs font-mono bg-background text-foreground"
                                    />
                                )}
                            </div>
                        </div>
                        <div className="px-6 py-4 border-t border-border flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={() => setEmailApprovalModal(false)}
                                className="px-4 py-2 text-xs font-bold text-muted-foreground rounded-xl hover:bg-muted/60"
                            >
                                Skip / Don&apos;t Send
                            </button>
                            <button
                                type="button"
                                onClick={sendApprovedRevisionEmail}
                                disabled={sendingRevisionEmail}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 disabled:opacity-60"
                            >
                                {sendingRevisionEmail ? <Icon name="Loader" size={14} className="animate-spin" /> : <Icon name="Send" size={14} />}
                                Approve & Send Email
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* EDIT EMPLOYEE MODAL */}
            {isEditModalOpen && (
                <EmployeeModal
                    isOpen={isEditModalOpen}
                    onClose={() => setIsEditModalOpen(false)}
                    employee={{
                        ...employee,
                        firstName: employee?.user?.firstName || '',
                        lastName: employee?.user?.lastName || '',
                        email: employee?.user?.email || '',
                        phone: employee?.user?.phone || '',
                        roleIds: employee?.user?.roles?.map(r => typeof r === 'string' ? r : (r?.id || r)) || [],
                        permissionIds: employee?.user?.permissions?.map(p => typeof p === 'string' ? p : (p?.id || p)) || [],
                        departmentId: employee?.department?.id || employee?.departmentId || ''
                    }}
                    mode="edit"
                    onSave={handleSaveEmployee}
                />
            )}

            {/* RECORD LEAVE MODAL */}
            {isLeaveModalOpen  && <ModalBehavior onClose={() => setIsLeaveModalOpen(false)} />}
            {isLeaveModalOpen && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" onClick={() => setIsLeaveModalOpen(false)}>
                    <div className="bg-card w-full max-w-md rounded-2xl shadow-xl border border-border" onClick={(e) => e.stopPropagation()}>
                        <form onSubmit={handleRecordLeaveSubmit}>
                            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                                    <Icon name="Palmtree" size={16} className="text-primary" /> Record Leave
                                </h3>
                                <button type="button" onClick={() => setIsLeaveModalOpen(false)} className="p-1 hover:bg-muted/60 rounded-lg text-muted-foreground/70"><Icon name="X" size={18} /></button>
                            </div>
                            <div className="p-6 space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wide">Start Date</label>
                                        <input
                                            type="date"
                                            required
                                            value={leaveFormData.startDate}
                                            onChange={(e) => setLeaveFormData(prev => ({ ...prev, startDate: e.target.value }))}
                                            className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-sm bg-card"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wide">End Date</label>
                                        <input
                                            type="date"
                                            required
                                            value={leaveFormData.endDate}
                                            onChange={(e) => setLeaveFormData(prev => ({ ...prev, endDate: e.target.value }))}
                                            className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-sm bg-card"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wide">Leave Type</label>
                                    <select
                                        value={leaveFormData.type}
                                        onChange={(e) => setLeaveFormData(prev => ({ ...prev, type: e.target.value }))}
                                        className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-sm bg-card"
                                    >
                                        <option value="casual">Casual Leave</option>
                                        <option value="sick">Sick Leave</option>
                                        <option value="unpaid">Unpaid Leave</option>
                                        <option value="earned">Earned Leave</option>
                                        <option value="maternity">Maternity Leave</option>
                                        <option value="paternity">Paternity Leave</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wide">Status</label>
                                    <select
                                        value={leaveFormData.status}
                                        onChange={(e) => setLeaveFormData(prev => ({ ...prev, status: e.target.value }))}
                                        className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-sm bg-card"
                                    >
                                        <option value="APPROVED">Approved (Direct Grant)</option>
                                        <option value="PENDING">Pending Review</option>
                                        <option value="REJECTED">Rejected</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wide">Reason / Notes</label>
                                    <textarea
                                        rows="3"
                                        required
                                        placeholder="Enter the reason or approval notes..."
                                        value={leaveFormData.reason}
                                        onChange={(e) => setLeaveFormData(prev => ({ ...prev, reason: e.target.value }))}
                                        className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-sm bg-card resize-none"
                                    />
                                </div>
                            </div>
                            <div className="px-6 py-4 border-t border-border flex justify-end gap-2">
                                <button type="button" onClick={() => setIsLeaveModalOpen(false)} className="px-4 py-2 text-xs font-bold text-muted-foreground rounded-xl hover:bg-muted/60">Cancel</button>
                                <button type="submit" className="px-4 py-2 bg-sidebar text-white text-xs font-bold rounded-xl flex items-center gap-2">
                                    Save Leave Record
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

const EmptyState = ({ icon, title, hint }) => (
    <div className="text-center py-10">
        <Icon name={icon} size={36} className="text-slate-200 mx-auto mb-3" />
        <p className="text-sm font-bold text-muted-foreground/70">{title}</p>
        <p className="text-[10px] text-muted-foreground/70 mt-1">{hint}</p>
    </div>
);

export default EmployeeDetailsPage;
