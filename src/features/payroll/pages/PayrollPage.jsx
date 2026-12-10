import { toast } from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import React, { useState, useEffect, useMemo } from 'react';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import useAuthStore from '../../../store/useAuthStore';
import financeService from '../../../services/finance.service';
import { employeeService } from '../../../services/employee.service';
import api, { LONG_TIMEOUT } from '../../../api/client';
import PayrollDetailsModal from '../components/PayrollDetailsModal';
import PayrollReviewModal from '../components/PayrollReviewModal';
import { usePayrollStore } from '../../../store/payrollStore';
import { SkeletonRows } from '../../../components/ui/Skeleton';
import { getPayrollPlaceholderData, interpolatePayrollTemplate, generateStandardPayslipId } from '../../../utils/payrollInterpolate';
import SalaryHoldModal from '../components/SalaryHoldModal';
import SalaryHoldsPanel from '../components/SalaryHoldsPanel';

const formatShortDate = (iso) =>
    iso ? new Date(`${String(iso).slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
import PayrollAttendanceModal from '../components/PayrollAttendanceModal';
import ModalBehavior from '../../../components/ui/ModalBehavior';

const formatInr = (value) =>
    Math.round(Number(value) || 0).toLocaleString('en-IN');

const PayrollPage = () => {
    const navigate = useNavigate();
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const currentMonth = new Date().getMonth() + 1;
    const currentYear = new Date().getFullYear();

    const [selectedMonth, setSelectedMonth] = useState(() => {
        const saved = localStorage.getItem('payableMonth');
        return saved ? parseInt(saved, 10) : currentMonth;
    });
    const [selectedYear, setSelectedYear] = useState(() => {
        const saved = localStorage.getItem('payableYear');
        return saved ? parseInt(saved, 10) : currentYear;
    });

    const [payrollData, setPayrollData] = useState(() => {
        const store = usePayrollStore.getState();
        if (store.cachedMonth === selectedMonth && store.cachedYear === selectedYear) {
            return store.payrolls || [];
        }
        return [];
    });
    const [isLoading, setIsLoading] = useState(() => {
        const store = usePayrollStore.getState();
        if (store.cachedMonth === selectedMonth && store.cachedYear === selectedYear) {
            const cached = store.payrolls;
            return !(cached && cached.length > 0);
        }
        return true;
    });
    const [isEmployeesLoading, setIsEmployeesLoading] = useState(true);

    useEffect(() => {
        // Enforce no future dates validation
        const isFuture = selectedYear > currentYear || (selectedYear === currentYear && selectedMonth > currentMonth);
        if (isFuture) {
            setSelectedMonth(currentMonth);
            setSelectedYear(currentYear);
            localStorage.setItem('payableMonth', currentMonth.toString());
            localStorage.setItem('payableYear', currentYear.toString());
        } else {
            localStorage.setItem('payableMonth', selectedMonth.toString());
            localStorage.setItem('payableYear', selectedYear.toString());
        }
    }, [selectedMonth, selectedYear, currentMonth, currentYear]);

    const { user } = useAuthStore();

    // ========== NEW: Email template states ==========
    const [selectedTemplateId, setSelectedTemplateId] = useState('default');
    const [pendingTemplateId, setPendingTemplateId] = useState('default'); // holds selection until applied
    const [templates, setTemplates] = useState([]);

    // ========== NEW: Search filter state ==========
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedPayroll, setSelectedPayroll] = useState(null);
    const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [currentPayrollId, setCurrentPayrollId] = useState(null);
    const [sendingEmails, setSendingEmails] = useState({});
    const [regeneratingIds, setRegeneratingIds] = useState({});
    const [creatingManualIds, setCreatingManualIds] = useState({});
    const [holdModalPayroll, setHoldModalPayroll] = useState(null);
    const [isHoldsPanelOpen, setIsHoldsPanelOpen] = useState(false);
    const [attendancePopup, setAttendancePopup] = useState(null);

    // ========== NEW: Review Modal state ==========
    const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
    const [reviewPayroll, setReviewPayroll] = useState(null);
    const [reviewModalMode, setReviewModalMode] = useState('send');

    // ========== NEW: Manual payroll modal state ==========
    const [isManualModalOpen, setIsManualModalOpen] = useState(false);
    const [isBulkConfirmModalOpen, setIsBulkConfirmModalOpen] = useState(false);
    const [regenerateConfirmModal, setRegenerateConfirmModal] = useState({ isOpen: false, row: null });
    const [employeesList, setEmployeesList] = useState([]);
    const [manualFormData, setManualFormData] = useState({
        employeeId: '',
        basicSalary: '',
        allowances: '',
        deductions: '',
        overtime: '',
        netSalary: '',
        month: selectedMonth,
        year: selectedYear,
        status: 'draft',
        notes: ''
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showInactiveInSelect, setShowInactiveInSelect] = useState(false);

    const months = [
        { value: 1, label: 'January' },
        { value: 2, label: 'February' },
        { value: 3, label: 'March' },
        { value: 4, label: 'April' },
        { value: 5, label: 'May' },
        { value: 6, label: 'June' },
        { value: 7, label: 'July' },
        { value: 8, label: 'August' },
        { value: 9, label: 'September' },
        { value: 10, label: 'October' },
        { value: 11, label: 'November' },
        { value: 12, label: 'December' },
    ];

    // ========== NEW: Auto‑calculate net salary ==========
    useEffect(() => {
        const basic = parseFloat(manualFormData.basicSalary) || 0;
        const allowances = parseFloat(manualFormData.allowances) || 0;
        const deductions = parseFloat(manualFormData.deductions) || 0;
        const overtime = parseFloat(manualFormData.overtime) || 0;
        const net = basic + allowances + overtime - deductions;
        setManualFormData(prev => ({ ...prev, netSalary: net.toFixed(2) }));
    }, [manualFormData.basicSalary, manualFormData.allowances, manualFormData.deductions, manualFormData.overtime]);

    // ========== NEW: Fetch employees when modal opens ==========
    useEffect(() => {
        const activeCompanyId = user?.company?.id || user?.companyId;
        if (isManualModalOpen && activeCompanyId) {
            const fetchEmployees = async () => {
                try {
                    const params = { companyId: activeCompanyId };
                    if (!showInactiveInSelect) {
                        params.status = 'active';
                    }
                    const employees = await employeeService.getAll(params);
                    setEmployeesList(employees);
                } catch (error) {
                    console.error('Failed to fetch employees:', error);
                }
            };
            fetchEmployees();
        }
    }, [isManualModalOpen, showInactiveInSelect, user]);

    const generatePayroll = async () => {
        try {
            setIsLoading(true);

            // 🔹 Generate payroll via Backend
            // The backend is smart enough to skip existing drafts and finalized records
            const activeCompanyId = user?.company?.id || user?.companyId;
            await financeService.bulkGenerateRealPayroll(selectedMonth, selectedYear, activeCompanyId);

            toast.success("Bulk payroll generation completed successfully");
            setIsBulkConfirmModalOpen(false);

            // Refresh
            fetchPayroll();

        } catch (error) {
            console.error("Payroll generation failed:", error);
            toast.error("Error generating payroll ");
        } finally {
            setIsLoading(false);
        }
    };

    const fetchPayroll = async (isQuiet = false) => {
        const activeCompanyId = user?.company?.id || user?.companyId;
        if (!activeCompanyId) return;
        if (!isQuiet) setIsLoading(true);
        try {
            const data = await financeService.getPayroll(activeCompanyId, selectedMonth, selectedYear);
            setPayrollData(data);
            usePayrollStore.setState({
                payrolls: data,
                cachedMonth: selectedMonth,
                cachedYear: selectedYear
            });
        } catch (error) {
            console.error('Failed to fetch payroll:', error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        const activeCompanyId = user?.company?.id || user?.companyId;
        if (activeCompanyId) {
            const store = usePayrollStore.getState();
            const hasCache = store.cachedMonth === selectedMonth && store.cachedYear === selectedYear && store.payrolls?.length > 0;
            fetchPayroll(hasCache);
            fetchAllEmployees();
        }
        // Load persisted template or global active template on mount / when user changes
    }, [user, selectedMonth, selectedYear]);

    useEffect(() => {
        // Determine global active template ID (from user or localStorage)
        const globalActive = localStorage.getItem('global_active_template_id') || (user?.company?.activeEmailTemplateId ? user.company.activeEmailTemplateId.toString() : null);
        const saved = localStorage.getItem('selected_email_template_id');
        const initial = saved ?? (globalActive && globalActive !== 'default' ? globalActive : 'default');
        setSelectedTemplateId(initial);
        setPendingTemplateId(initial);

        // Load custom email templates from backend (fallback to localStorage)
        const loadTemplates = async () => {
            try {
                const resp = await api.get('/email-templates');
                let fetched = resp.data;
                // Unwrap if needed
                if (fetched && fetched.data && Array.isArray(fetched.data)) {
                    fetched = fetched.data;
                } else if (fetched && fetched.templates && Array.isArray(fetched.templates)) {
                    fetched = fetched.templates;
                }
                setTemplates(Array.isArray(fetched) ? fetched : []);
                localStorage.setItem('notification_templates', JSON.stringify(fetched));
            } catch (err) {
                console.error('Failed to fetch templates from backend, using localStorage', err);
                const saved = localStorage.getItem('notification_templates');
                if (saved) setTemplates(JSON.parse(saved));
            }
        };
        loadTemplates();
    }, [user]);

    const fetchAllEmployees = async () => {
        setIsEmployeesLoading(true);
        const activeCompanyId = user?.company?.id || user?.companyId;
        if (!activeCompanyId) {
            setIsEmployeesLoading(false);
            return;
        }
        try {
            const employees = await employeeService.getAll({
                companyId: activeCompanyId,
                status: 'active',
            });
            setEmployeesList(employees);
        } catch (error) {
            console.error('Failed to fetch employees:', error);
        } finally {
            setIsEmployeesLoading(false);
        }
    };

    // ========== NEW: Filtered data based on search term ==========
    const combinedPayrollData = useMemo(() => {
        // Map of existing payrolls by employeeId
        const payrollMap = new Map();
        (payrollData || []).forEach(p => payrollMap.set(p.employeeId, p));

        const lastDayOfMonth = new Date(selectedYear, selectedMonth, 0).getDate();
        const lastDayOfMonthStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(lastDayOfMonth).padStart(2, '0')}`;

        // Filter only active employees who were hired on or before the end of the selected month
        // (New employees hired in later months must NOT show in older month payout lists)
        const activeEmployees = (employeesList || []).filter(e => {
            if ((e.status || 'active').toLowerCase() !== 'active') return false;
            if (payrollMap.has(e.id)) return true; // Keep if already generated
            if (!e.hireDate) return true;
            const hireDateStr = String(e.hireDate).slice(0, 10);
            return hireDateStr <= lastDayOfMonthStr;
        });

        const employeeIds = new Set(activeEmployees.map(e => e.id));

        const visibleEmployees = [...activeEmployees];

        // Anyone with a payslip this month is listed, including people who have
        // since left: it is their final month, which may be on hold.
        (payrollData || []).forEach(p => {
            if (p.employee && !employeeIds.has(p.employeeId)) {
                visibleEmployees.push(p.employee);
                employeeIds.add(p.employeeId);
            }
        });

        const allRows = visibleEmployees
            .filter(emp => (emp.status || 'active').toLowerCase() === 'active' || payrollMap.has(emp.id))
            .map(emp => {
                const existingPayroll = payrollMap.get(emp.id);
                return {
                    isExited: (emp.status || 'active').toLowerCase() !== 'active',
                    id: existingPayroll?.id || `temp-${emp.id}`,
                    isGenerated: !!existingPayroll,
                    employee: emp,
                    employeeId: emp.id,
                    basicSalary: existingPayroll ? Math.round(existingPayroll.basicSalary ?? (emp.salary || 0)) : Math.round(emp.salary || 0),
                    allowances: existingPayroll ? Math.round(existingPayroll.allowances ?? 0) : 0,
                    deductions: existingPayroll ? Math.round(existingPayroll.deductions ?? 0) : 0,
                    leaveDeduction: existingPayroll ? Math.round(existingPayroll.leaveDeduction ?? 0) : 0,
                    halfDeduction: existingPayroll ? Math.round(existingPayroll.halfDeduction ?? 0) : 0,
                    netSalary: existingPayroll ? Math.round(existingPayroll.netSalary ?? 0) : Math.round(emp.salary || 0),
                    status: (existingPayroll?.status === 'pending' ? 'draft' : existingPayroll?.status) || 'not-generated',
                    month: existingPayroll?.month || selectedMonth,
                    year: existingPayroll?.year || selectedYear,
                    record: existingPayroll
                };
            });

        if (!searchTerm.trim()) return allRows;

        const term = searchTerm.toLowerCase();
        return allRows.filter(row => {
            const fullName = `${row.employee.user?.firstName || ''} ${row.employee.user?.lastName || ''}`.toLowerCase();
            const email = (row.employee.user?.email || '').toLowerCase();
            const phone = (row.employee.user?.phone || row.employee.phone || '').toLowerCase();
            const code = (row.employee.employeeCode || '').toLowerCase();

            return fullName.includes(term) || email.includes(term) || phone.includes(term) || code.includes(term);
        });
    }, [payrollData, employeesList, searchTerm, selectedMonth, selectedYear]);

    const renderCustomPayrollHtml = (templateText, rowOrName, month, year, salary, activeTpl = {}) => {
        let placeholderData;
        if (rowOrName && typeof rowOrName === 'object') {
            placeholderData = getPayrollPlaceholderData(rowOrName, month, year);
        } else {
            const empName = typeof rowOrName === 'string' ? rowOrName : 'Employee';
            placeholderData = getPayrollPlaceholderData({
                employeeName: empName,
                basicSalary: salary,
                netPayable: salary,
                netSalary: salary,
                month,
                year
            }, month, year);
        }

        const finalMessage = interpolatePayrollTemplate(templateText, placeholderData);

        const currentYear = new Date().getFullYear();
        const bannerUrl = 'https://res.cloudinary.com/dxju8ikk4/image/upload/v1777468072/difmo_banner_final.png';

        const sigTeam = activeTpl?.signatureTeam || 'Team DIFMO';
        const sigDept = activeTpl?.signatureDept || 'Corporate Support';
        const sigRole = activeTpl?.signatureRole || 'Communications & Experience';
        const sigCompany = activeTpl?.signatureCompany || 'DIFMO Pvt Ltd';
        const sigMeetText = activeTpl?.signatureMeetText || "Let's meet";
        const sigMeetLink = activeTpl?.signatureMeetLink || 'https://www.difmo.com/contact';
        const sigEmail = activeTpl?.signatureEmail || 'info@difmo.com';
        const sigAddress = activeTpl?.signatureAddress || '4/37 Vibhav Khand, Gomtinagr Lucknow, Uttar Pradesh 226016, India';
        const sigWebsite = activeTpl?.signatureWebsite || 'difmo.com';
        const sigWebsiteLink = activeTpl?.signatureWebsiteLink || 'https://www.difmo.com';

        return `
            <div style="font-family: 'Segoe UI', Helvetica, Arial, sans-serif; background: #fff; color: #1e293b; margin: 0; padding: 0;">
                <div style="max-width: 700px; margin: 0;">

                    <!-- Body -->
                    <div style="font-size: 16px; line-height: 1.6; color: #334155;">
                        ${finalMessage}
                    </div>

                    <!-- Signature -->
                    <div style="margin-top: 48px; padding-top: 28px; border-top: 1px solid #f1f5f9;">
                        <img src="https://res.cloudinary.com/dxju8ikk4/image/upload/v1777469595/difmo_vector_icon.png"
                             width="100" height="100"
                             style="border-radius: 50%; object-fit: cover; display: block; margin-bottom: 20px;">

                        <div style="border-top: 1px solid #1e293b; padding-top: 22px; max-width: 650px;">
                            <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                                <tr>
                                    <!-- Left: Identity -->
                                    <td width="55%" valign="top">
                                        <p style="margin: 0 0 2px; font-size: 20px; font-weight: 800; color: #000; letter-spacing: -0.4px;">${sigTeam}</p>
                                        <p style="margin: 0 0 1px; font-size: 15px; color: #1e293b; font-weight: 500;">${sigDept}</p>
                                        <p style="margin: 0 0 12px; font-size: 14px; color: #475569; font-style: italic;">${sigRole}</p>
                                        <p style="margin: 0 0 14px; font-size: 15px; font-weight: 800; color: #000;">${sigCompany}</p>
                                        <a href="${sigMeetLink}" style="color: #d03f13ff; font-size: 14px; font-weight: 700; text-decoration: none;">
                                            ${sigMeetText}
                                        </a>
                                    </td>

                                    <!-- Right: Contact -->
                                    <td width="45%" valign="top">
                                        <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                                            <tr>
                                                <td width="32" valign="top" style="padding-bottom: 14px;">
                                                    <div style="width: 24px; height: 24px; background: #000; border-radius: 50%; text-align: center; line-height: 24px;">
                                                        <span style="color: #fff; font-size: 11px; font-weight: 800;">E</span>
                                                    </div>
                                                </td>
                                                <td style="padding-bottom: 14px; font-size: 14px; font-weight: 600; color: #000; line-height: 1.5;">
                                                    <a href="mailto:${sigEmail}" style="color: #000; text-decoration: none;">${sigEmail}</a>
                                                </td>
                                            </tr>
                                            <tr>
                                                <td width="32" valign="top" style="padding-bottom: 14px;">
                                                    <div style="width: 24px; height: 24px; background: #000; border-radius: 50%; text-align: center; line-height: 24px;">
                                                        <span style="color: #fff; font-size: 11px; font-weight: 800;">A</span>
                                                    </div>
                                                </td>
                                                <td style="padding-bottom: 14px; font-size: 14px; font-weight: 600; color: #000; line-height: 1.5;">
                                                    ${sigAddress}
                                                </td>
                                            </tr>
                                            <tr>
                                                <td width="32" valign="top" style="padding-bottom: 14px;">
                                                    <div style="width: 24px; height: 24px; background: #000; border-radius: 50%; text-align: center; line-height: 24px;">
                                                        <span style="color: #fff; font-size: 11px; font-weight: 800;">W</span>
                                                    </div>
                                                </td>
                                                <td style="padding-bottom: 14px; font-size: 14px; font-weight: 600; color: #000; line-height: 1.5;">
                                                    <a href="${sigWebsiteLink}" style="color: #d03f13ff; text-decoration: none;">${sigWebsite}</a>
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>
                        </div>
                        <div style="border-top: 1px solid #1e293b; margin-top: 22px; max-width: 650px;"></div>
                    </div>

                    <!-- Banner -->
                    <div style="margin-top: 36px; border-radius: 10px; overflow: hidden; line-height: 0;">
                        <img src="${bannerUrl}" alt="Our Services" style="width: 100%; height: auto; display: block;">
                    </div>

                    <!-- Social Links -->
                    <div style="margin-top: 28px;">
                        <a href="#" style="display: inline-block; margin-right: 14px;">
                            <img src="https://cdn-icons-png.flaticon.com/512/145/145807.png" width="22" style="opacity: 0.75; vertical-align: middle;">
                        </a>
                        <a href="#" style="display: inline-block; margin-right: 14px;">
                            <img src="https://cdn-icons-png.flaticon.com/512/145/145802.png" width="22" style="opacity: 0.75; vertical-align: middle;">
                        </a>
                        <a href="#" style="display: inline-block; margin-right: 14px;">
                            <img src="https://cdn-icons-png.flaticon.com/512/145/145812.png" width="22" style="opacity: 0.75; vertical-align: middle;">
                        </a>
                    </div>

                    <!-- Legal -->
                    <div style="margin-top: 36px; font-size: 11px; color: #94a3b8; line-height: 1.5;">
                        <p style="margin: 0;">
                            This email, along with any attachments, documents, project files, source code, designs, business strategies, client information, and other transmitted materials, contains confidential and proprietary information belonging to <b>DIFMO</b>. It is intended solely for the use of the individual, organization, or entity to whom it is addressed.
                            <br/><br/>
                            Any unauthorized access, review, copying, disclosure, distribution, modification, or use of this information is strictly prohibited and may be unlawful.
                            <br/><br/>
                            If you have received this communication in error, please notify us immediately by replying to this email or contacting our support team at <b>info@difmo.com, mailto:info@difmo.com</b>, and permanently delete all copies of this message and its attachments from your system.
                            <br/><br/>
                            Difmo Private Limited is committed to protecting client data, intellectual property, and business confidentiality across all services including AI solutions, web development, mobile applications, cloud services, cybersecurity, and smart technology solutions.
                            <br/><br/>
                            <b>© ${currentYear} Difmo Private Limited. All rights reserved.</b>
                        </p>
                        <p style="margin: 8px 0 0;">&copy; ${currentYear} DIFMO PRIVATE LIMITED. ALL RIGHTS RESERVED.</p>
                    </div>

                </div>
            </div>
        `;
    };

    const handleSendIndividualEmail = async (id, customNotes = null) => {
        if (sendingEmails[id]) return;

        setSendingEmails(prev => ({ ...prev, [id]: true }));
        try {
            const row = combinedPayrollData.find(r => r.id === id);
            let customHtml;

            // Determine template layout choice
            let targetTemplateId = selectedTemplateId;
            if (targetTemplateId === 'default') {
                const globalActiveId = localStorage.getItem('global_active_template_id');
                if (globalActiveId) {
                    targetTemplateId = globalActiveId;
                }
            }

            if (targetTemplateId !== 'default' && row) {
                const activeTpl = templates.find(t => t.id.toString() === targetTemplateId.toString());
                if (activeTpl) {
                    const empName = `${row.employee?.user?.firstName || ''} ${row.employee?.user?.lastName || ''}`.trim() || 'Employee';
                    const netSalaryFormatted = Number(row.netPayable || row.netSalary || row.basicSalary || 0).toFixed(2);
                    customHtml = renderCustomPayrollHtml(activeTpl.message, row, selectedMonth, selectedYear, netSalaryFormatted, activeTpl);

                    if (customNotes && customNotes.trim() !== '') {
                        customHtml = customHtml.replace(
                            '<!-- Signature -->',
                            `<!-- Notes -->\n                    <div style="margin-top: 15px; padding: 15px; background-color: #f8fafc; border-left: 4px solid #3b82f6; border-radius: 4px;">\n                        <h4 style="margin: 0 0 8px 0; color: #1e293b; font-size: 14px; text-transform: uppercase;">Manager Reminders & Notes</h4>\n                        <p style="margin: 0; color: #475569; font-size: 14px; white-space: pre-wrap;">${customNotes}</p>\n                    </div>\n\n                    <!-- Signature -->`
                        );
                    }
                }
            }

            const payload = { customHtml };
            if (customNotes && customNotes.trim() !== '') {
                payload.notes = customNotes;
            }

            await financeService.sendPayrollEmail(id, payload);
            toast.success('Email sent successfully');
        } catch (error) {
            console.error('Failed to send email:', error);
            toast.error('Error sending email');
        } finally {
            setSendingEmails(prev => ({ ...prev, [id]: false }));
        }
    };

    const handleFinalizeAndSend = async (payrollId, payslipHtml, emailBodyHtml) => {
        try {
            // Rendering the PDF (Puppeteer) + SMTP delivery routinely exceeds the
            // default 30s timeout. Use the long timeout so we never abort a job
            // that is actually succeeding on the server.
            const response = await api.post(`/finance/payroll/${payrollId}/send`, {
                payslipHtml,
                emailBodyHtml
            }, { timeout: LONG_TIMEOUT });
            console.log("Payroll Send Response:", response.data);
            if (response.data?.fallbackUsed) {
                console.warn(`Fallback PDF used: ${response.data.fallbackReason}`);
            }
            toast.success('Payslip generated as PDF and sent to employee successfully.', { position: 'top-right' });
            fetchPayroll();
        } catch (error) {
            console.error('Failed to finalize payroll:', error);
            // A client-side abort does NOT mean the server failed — it may still
            // be rendering/sending. Tell the admin not to re-send (duplicate email).
            if (error.code === 'ECONNABORTED' || /timeout/i.test(error.message || '')) {
                toast.error(
                    'Still processing on the server — the payslip may still be delivered. Refresh in a minute before re-sending.',
                    { position: 'top-right', duration: 7000 }
                );
            } else {
                toast.error('Error sending payroll PDF.');
            }
            fetchPayroll(); // resync status either way
            throw error;
        }
    };

    const handleSaveCustomHtml = async (payrollId, payslipHtml, emailBodyHtml) => {
        try {
            await financeService.saveCustomHtml(payrollId, payslipHtml, emailBodyHtml);
            toast.success("Customizations saved successfully.");
            fetchPayroll();
        } catch (error) {
            console.error("Error saving custom HTML:", error);
            toast.error("Failed to save customizations.");
        }
    };

    const handleGenerateIndividual = async (row) => {
        try {
            setIsLoading(true);
            const activeCompanyId = user?.company?.id || user?.companyId;
            await financeService.bulkGenerateRealPayroll(
                selectedMonth,
                selectedYear,
                activeCompanyId,
                row.employeeId
            );
            toast.success("Payroll generated for " + row.employee.user?.firstName);
            fetchPayroll();
        } catch (error) {
            console.error("Individual generation failed:", error);
            toast.error("Error generating payroll");
        } finally {
            setIsLoading(false);
        }
    };

    // ========== NEW: Manual payroll handlers ==========
    const handleManuallyPayroll = () => {
        setIsEditing(false);
        setCurrentPayrollId(null);
        setShowInactiveInSelect(false);
        // Reset form with current month/year
        setManualFormData({
            employeeId: '',
            basicSalary: '',
            allowances: '',
            deductions: '',
            overtime: '',
            netSalary: '',
            month: selectedMonth,
            year: selectedYear,
            status: 'draft',
            notes: ''
        });
        setIsManualModalOpen(true);
    };

    // Apply selected template from pending state
    const applyTemplate = async (templateId = pendingTemplateId) => {
        // Use provided templateId (or fallback to pending)
        setSelectedTemplateId(templateId);
        setPendingTemplateId(templateId);
        localStorage.setItem('selected_email_template_id', templateId);
        // Persist globally for the company
        try {
            await api.patch(`/system-company/${user?.company?.id}`, {
                activeEmailTemplateId: templateId === 'default' ? null : templateId,
            });
            if (templateId === 'default') {
                localStorage.removeItem('global_active_template_id');
            } else {
                localStorage.setItem('global_active_template_id', templateId);
            }
        } catch (err) {
            console.error('Failed to persist active email template:', err);
        }
    };

    const handleEditPayroll = (record) => {
        setIsEditing(true);
        setCurrentPayrollId(record.id);
        setShowInactiveInSelect(true);
        setManualFormData({
            employeeId: record.employeeId,
            basicSalary: record.basicSalary || 0,
            allowances: record.allowances || 0,
            deductions: record.deductions || 0,
            overtime: record.overtime || 0,
            netSalary: record.netSalary || 0,
            month: record.month,
            year: record.year,
            status: record.status,
            notes: record.notes || ''
        });
        setIsManualModalOpen(true);
    };

    const handleDeletePayroll = async (id) => {
        if (!window.confirm('Are you sure you want to delete this payroll record?')) return;

        try {
            await financeService.deletePayroll(id);
            toast.success('Payroll record deleted successfully');
            fetchPayroll();
        } catch (error) {
            console.error('Failed to delete payroll:', error);
            toast.error('Error deleting payroll');
        }
    };

    const handleManualInputChange = (e) => {
        const { name, value } = e.target;
        setManualFormData(prev => {
            const updated = { ...prev, [name]: value };

            // Auto-calculate Net Salary if a financial component changes
            if (['basicSalary', 'allowances', 'deductions', 'overtime'].includes(name)) {
                const basic = parseFloat(updated.basicSalary) || 0;
                const allowances = parseFloat(updated.allowances) || 0;
                const deductions = parseFloat(updated.deductions) || 0;
                const overtime = parseFloat(updated.overtime) || 0;
                updated.netSalary = basic + allowances + overtime - deductions;
            }

            return updated;
        });
    };

    const handleManualSubmit = async (e) => {
        e.preventDefault();
        if (!manualFormData.employeeId) {
            toast.error('Please select an employee');
            return;
        }
        setIsSubmitting(true);
        try {
            const basic = parseFloat(manualFormData.basicSalary) || 0;
            const allowances = parseFloat(manualFormData.allowances) || 0;
            const deductions = parseFloat(manualFormData.deductions) || 0;
            const overtime = parseFloat(manualFormData.overtime) || 0;
            const calculatedNetSalary = basic + allowances + overtime - deductions;
            const activeCompanyId = user?.company?.id || user?.companyId;
            const payload = {
                ...manualFormData,
                basicSalary: basic,
                allowances: allowances,
                deductions: deductions,
                overtime: overtime,
                netSalary: calculatedNetSalary,
                companyId: activeCompanyId,
                month: parseInt(manualFormData.month),
                year: parseInt(manualFormData.year)
            };
            if (isEditing) {
                await financeService.updatePayroll(currentPayrollId, payload);
                toast.success('Payroll record updated successfully');
            } else {
                await financeService.createPayroll(payload);
                toast.success('Payroll record created successfully');
            }
            setIsManualModalOpen(false);
            fetchPayroll(); // Refresh list
        } catch (error) {
            console.error('Failed to create manual payroll:', error);
            toast.error('Error creating payroll');
        } finally {
            setIsSubmitting(false);
        }
    };

    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    const toggleMobileSidebar = () => {
        setIsMobileSidebarOpen(!isMobileSidebarOpen);
    };

    const handleToggleSidebar = () => {
        setSidebarCollapsed(!sidebarCollapsed);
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
            <main className={`transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'} pt-16 pb-8 flex flex-col min-h-screen`}>
                <div className="p-4 sm:p-6">
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
                        <p className="text-muted-foreground text-xs">Manage employee salaries and disbursements</p>
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-2 w-full sm:w-auto">
                                <select
                                    value={selectedMonth}
                                    onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                                    className="flex-1 sm:flex-none bg-card border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                                >
                                    {months.map(m => (
                                        <option
                                            key={m.value}
                                            value={m.value}
                                            disabled={selectedYear === currentYear && m.value > currentMonth}
                                        >
                                            {m.label}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={selectedYear}
                                    onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                                    className="flex-1 sm:flex-none bg-card border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                                >
                                    {Array.from({ length: currentYear - 2023 + 1 }, (_, i) => 2023 + i).map(y => (
                                        <option key={y} value={y}>{y}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                                <Button onClick={() => handleManuallyPayroll()} variant="secondary" iconName="Plus" className="w-full sm:w-auto">Create Manual</Button>
                                <Button onClick={() => setIsBulkConfirmModalOpen(true)} iconName="Plus" className="w-full sm:w-auto">Generate Bulk Payroll</Button>
                            </div>
                        </div>
                    </div>

                    {/* Monthly Summary Stats Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-7 gap-3 mb-6">
                        <div className="bg-card border border-border rounded-xl p-4 flex flex-col justify-between shadow-sm">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Total Employees</span>
                            <span className="text-xl font-bold text-foreground mt-2">{combinedPayrollData.length}</span>
                        </div>
                        <div className="bg-card border border-border rounded-xl p-4 flex flex-col justify-between shadow-sm">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Total Budget</span>
                            <span className="text-xl font-bold text-primary mt-2">
                                ₹{Math.round(combinedPayrollData.filter(r => r.isGenerated).reduce((sum, r) => sum + (parseFloat(r.netSalary) || 0), 0)).toLocaleString('en-IN')}
                            </span>
                        </div>
                        <div className="bg-card border border-border rounded-xl p-4 flex flex-col justify-between shadow-sm">
                            <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Total Distributed</span>
                            <span className="text-xl font-bold text-emerald-600 mt-2">
                                ₹{Math.round(combinedPayrollData.filter(r => r.isGenerated && r.status === 'paid').reduce((sum, r) => sum + (parseFloat(r.netSalary) || 0), 0)).toLocaleString('en-IN')}
                            </span>
                        </div>
                        <div className="bg-card border border-border rounded-xl p-4 flex flex-col justify-between shadow-sm">
                            <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">Draft Count</span>
                            <span className="text-xl font-bold text-amber-500 mt-2">
                                {combinedPayrollData.filter(r => r.isGenerated && r.status === 'draft').length}
                            </span>
                        </div>
                        <div className="bg-card border border-border rounded-xl p-4 flex flex-col justify-between shadow-sm">
                            <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Sent Count</span>
                            <span className="text-xl font-bold text-blue-500 mt-2">
                                {combinedPayrollData.filter(r => r.isGenerated && r.status === 'sent').length}
                            </span>
                        </div>
                        <div className="bg-card border border-border rounded-xl p-4 flex flex-col justify-between shadow-sm">
                            <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Paid Count</span>
                            <span className="text-xl font-bold text-emerald-500 mt-2">
                                {combinedPayrollData.filter(r => r.isGenerated && r.status === 'paid').length}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsHoldsPanelOpen(true)}
                            title="See every held salary and when it is payable"
                            className="bg-card border border-border rounded-xl p-4 flex flex-col justify-between shadow-sm text-left hover:border-orange-400 hover:bg-orange-500/5 transition-colors"
                        >
                            <span className="text-[10px] font-bold text-orange-600 uppercase tracking-wider flex items-center gap-1">
                                <Icon name="PauseCircle" size={11} />
                                Hold Count
                            </span>
                            <span className="text-xl font-bold text-orange-500 mt-2">
                                {combinedPayrollData.filter(r => r.isGenerated && r.status === 'hold').length}
                            </span>
                            <span className="text-[10px] font-semibold text-muted-foreground mt-1 flex items-center gap-0.5">
                                All held salaries <Icon name="ChevronRight" size={10} />
                            </span>
                        </button>
                    </div>

                    {/* ========== NEW: Search input ========== */}
                    <div className="mb-4">
                        <div className="relative">
                            <Icon name="Search" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                            <input
                                type="text"
                                placeholder="Search by name, email, or phone"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full bg-card border border-border rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none "
                            />
                        </div>
                    </div>

                    <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
                        <div className="overflow-x-auto scrollbar-thin scrollbar-thumb-border">
                            <table className="w-full text-left border-collapse min-w-[1040px]">
                                <thead>
                                    <tr className="bg-muted/50 border-b border-border">
                                        <th className="px-4 sm:px-5 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">Employee</th>
                                        <th className="px-4 sm:px-5 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">Basic Salary</th>
                                        <th className="px-4 sm:px-5 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">Allowances</th>
                                        <th className="px-4 sm:px-5 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">Deductions</th>
                                        <th className="px-4 sm:px-5 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">Net Payable</th>
                                        <th className="px-4 sm:px-5 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap">Status</th>
                                        <th className="px-4 sm:px-5 py-3.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide whitespace-nowrap text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {(isLoading || isEmployeesLoading) ? (
                                        <SkeletonRows rows={6} cols={7} />
                                    ) : (!combinedPayrollData || combinedPayrollData.length === 0) ? (
                                        <tr>
                                            <td colSpan="7" className="px-3 sm:px-6 py-12 text-center">
                                                <Icon name="DollarSign" size={48} className="text-muted-foreground/20 mx-auto mb-4" />
                                                <p className="text-foreground font-medium">
                                                    {searchTerm ? 'No matching records found' : 'No employees found'}
                                                </p>
                                                <p className="text-muted-foreground text-sm">
                                                    {searchTerm
                                                        ? 'Try adjusting your search term.'
                                                        : `Active employees for ${months.find(m => m.value === selectedMonth).label} ${selectedYear} will appear here.`}
                                                </p>
                                            </td>
                                        </tr>
                                    ) : (
                                        combinedPayrollData.map((row) => {
                                            const payslipId = row.isGenerated
                                                ? generateStandardPayslipId(row, selectedMonth, selectedYear)
                                                : '';
                                            const leaveDeduction = Number(row.leaveDeduction) || 0;
                                            const halfDeduction = Number(row.halfDeduction) || 0;
                                            const showDeductionSplit = row.isGenerated && (leaveDeduction > 0 || halfDeduction > 0);
                                            return (
                                            <React.Fragment key={row.id}>
                                                <tr className="hover:bg-muted/30 transition-colors">
                                                    <td className="px-4 sm:px-5 py-3.5 align-middle">
                                                        <div className="flex items-center gap-3 min-w-[220px]">
                                                            <Link to={`/employees/${row.employeeId}`} className="w-9 h-9 shrink-0 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs hover:bg-primary/20 transition-colors">
                                                                {row.employee?.user?.firstName?.[0]}{row.employee?.user?.lastName?.[0]}
                                                            </Link>
                                                            <div className="min-w-0">
                                                                <p className="text-sm font-semibold text-foreground leading-tight flex items-center gap-1.5 flex-wrap">
                                                                    <Link to={`/employees/${row.employeeId}`} className="hover:text-primary hover:underline transition-colors whitespace-nowrap">
                                                                        {row.employee?.user?.firstName} {row.employee?.user?.lastName}
                                                                    </Link>
                                                                    {row.isExited && (
                                                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-muted text-foreground text-[9px] font-extrabold uppercase tracking-wider border border-border">
                                                                            Exited
                                                                        </span>
                                                                    )}
                                                                </p>
                                                                <p className="text-xs text-muted-foreground mt-0.5 whitespace-nowrap">
                                                                    {row.employee?.employeeCode}
                                                                </p>
                                                                {payslipId && (
                                                                    <button
                                                                        type="button"
                                                                        className="mt-1 block max-w-[220px] truncate text-left font-mono text-[10px] tracking-tight bg-muted/80 hover:bg-muted text-primary px-1.5 py-0.5 rounded border border-border/70 transition-colors"
                                                                        title={`${payslipId} — click to copy`}
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            navigator.clipboard?.writeText(payslipId);
                                                                            toast.success(`Copied Payslip ID: ${payslipId}`);
                                                                        }}
                                                                    >
                                                                        {payslipId}
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 sm:px-5 py-3.5 text-sm whitespace-nowrap tabular-nums align-middle text-foreground">
                                                        {row.isGenerated ? `₹${formatInr(row.basicSalary)}` : '—'}
                                                    </td>
                                                    <td className="px-4 sm:px-5 py-3.5 text-sm text-emerald-600 whitespace-nowrap tabular-nums align-middle">
                                                        {row.isGenerated ? `+₹${formatInr(row.allowances)}` : '—'}
                                                    </td>
                                                    <td className="px-4 sm:px-5 py-3.5 align-middle whitespace-nowrap">
                                                        {row.isGenerated ? (
                                                            <div className="flex flex-col items-start gap-0.5">
                                                                <span className="text-sm font-medium text-red-600 tabular-nums">
                                                                    -₹{formatInr(Math.abs(Number(row.deductions) || 0))}
                                                                </span>
                                                                {showDeductionSplit && (
                                                                    <span className="text-[11px] font-normal leading-tight text-muted-foreground">
                                                                        {leaveDeduction > 0 && `Leave ₹${formatInr(leaveDeduction)}`}
                                                                        {leaveDeduction > 0 && halfDeduction > 0 && ' · '}
                                                                        {halfDeduction > 0 && `Half-day ₹${formatInr(halfDeduction)}`}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        ) : '—'}
                                                    </td>
                                                    <td className="px-4 sm:px-5 py-3.5 text-sm font-semibold text-foreground whitespace-nowrap tabular-nums align-middle">
                                                        {row.isGenerated ? `₹${formatInr(row.netSalary)}` : '—'}
                                                    </td>
                                                    <td className="px-4 sm:px-5 py-3.5 align-middle whitespace-nowrap">
                                                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                                            row.status === 'paid' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' :
                                                            row.status === 'sent' ? 'bg-blue-100 text-blue-800 border border-blue-200' :
                                                            row.status === 'hold' ? 'bg-orange-100 text-orange-800 border border-orange-300 ring-1 ring-orange-400' :
                                                            row.status === 'unpaid' ? 'bg-rose-100 text-rose-800 border border-rose-200' :
                                                            row.status === 'draft' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                                                            'bg-muted text-muted-foreground border border-border'
                                                        }`}>
                                                            {row.status === 'hold' && <Icon name="PauseCircle" size={10} />}
                                                            {row.status === 'hold' ? 'ON HOLD' : row.status.replace('-', ' ')}
                                                        </span>
                                                        {row.status === 'hold' && row.record?.holdReleaseDate && (
                                                            <span className="block mt-1 text-[10px] text-muted-foreground">
                                                                Payable from {formatShortDate(row.record.holdReleaseDate)}
                                                            </span>
                                                        )}
                                                        {row.record?.holdType === 'joining_security' && Number(row.record?.heldAmount) > 0 && !row.record?.holdReleasedOn && (
                                                            <span className="block mt-1 text-[10px] text-orange-600">
                                                                ₹{formatInr(row.record.heldAmount)} held as security
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 sm:px-5 py-3.5 align-middle">
                                                        <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                                                            {!row.isGenerated ? (
                                                                <>
                                                                    <button
                                                                        onClick={() => handleGenerateIndividual(row)}
                                                                        className="px-3 py-1 bg-primary text-white text-[10px] font-bold rounded-lg hover:bg-primary/90 transition-all uppercase tracking-wider"
                                                                    >
                                                                        Generate
                                                                    </button>
                                                                    <button
                                                                        onClick={async () => {
                                                                            if (creatingManualIds[row.employeeId]) return;
                                                                            try {
                                                                                setCreatingManualIds(prev => ({ ...prev, [row.employeeId]: true }));
                                                                                const activeCompanyId = user?.company?.id || user?.companyId;
                                                                                // 1. Generate the calculated draft using backend logic
                                                                                await financeService.bulkGenerateRealPayroll(
                                                                                    selectedMonth,
                                                                                    selectedYear,
                                                                                    activeCompanyId,
                                                                                    row.employeeId
                                                                                );

                                                                                // 2. Fetch fresh data to get the generated record
                                                                                const freshPayrolls = await financeService.getPayroll(activeCompanyId, selectedMonth, selectedYear);
                                                                                const newRecord = freshPayrolls.find(p => p.employeeId === row.employeeId);

                                                                                if (newRecord) {
                                                                                    // 3. Immediately open the HTML/PDF editor for the new draft
                                                                                    setReviewPayroll(newRecord);
                                                                                    setReviewModalMode('edit');
                                                                                    setIsReviewModalOpen(true);
                                                                                    fetchPayroll(); // update table in background
                                                                                } else {
                                                                                    toast.error('Draft created, but failed to open PDF editor.');
                                                                                    fetchPayroll();
                                                                                }
                                                                            } catch (err) {
                                                                                console.error(err);
                                                                                toast.error('Failed to initialize manual payroll');
                                                                            } finally {
                                                                                setCreatingManualIds(prev => ({ ...prev, [row.employeeId]: false }));
                                                                            }
                                                                        }}
                                                                        disabled={creatingManualIds[row.employeeId]}
                                                                        className="flex items-center gap-1 px-3 py-1 bg-muted text-foreground hover:bg-border text-[10px] font-bold rounded-lg transition-all uppercase tracking-wider whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                                                                    >
                                                                        {creatingManualIds[row.employeeId] ? (
                                                                            <>
                                                                                <Icon name="Loader2" size={12} className="animate-spin" />
                                                                                Creating...
                                                                            </>
                                                                        ) : (
                                                                            "Create Manual"
                                                                        )}
                                                                    </button>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    {row.status === 'hold' ? (
                                                                        <button
                                                                            onClick={() => setHoldModalPayroll(row.record || row)}
                                                                            className="flex items-center gap-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold rounded-lg transition-all uppercase tracking-wider whitespace-nowrap shadow-xs"
                                                                        >
                                                                            <Icon name="CheckCircle2" size={11} />
                                                                            Release Hold
                                                                        </button>
                                                                    ) : row.status === 'draft' ? (
                                                                        <>
                                                                            <button
                                                                                onClick={() => setRegenerateConfirmModal({ isOpen: true, row })}
                                                                                disabled={regeneratingIds[row.id]}
                                                                                className="flex items-center gap-1 px-3 py-1 bg-muted text-foreground text-[10px] font-bold rounded-lg hover:bg-border transition-all uppercase tracking-wider whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                                                                            >
                                                                                {regeneratingIds[row.id] ? (
                                                                                    <>
                                                                                        <Icon name="Loader2" size={12} className="animate-spin" />
                                                                                        Regenerating...
                                                                                    </>
                                                                                ) : (
                                                                                    "Regenerate"
                                                                                )}
                                                                            </button>
                                                                            <button
                                                                                onClick={() => {
                                                                                    setReviewPayroll(row.record ? { ...row.record, employee: row.employee || row.record.employee } : row);
                                                                                    setReviewModalMode('send');
                                                                                    setIsReviewModalOpen(true);
                                                                                }}
                                                                                className="px-3 py-1 bg-amber-500 text-white text-[10px] font-bold rounded-lg hover:bg-amber-600 transition-all uppercase tracking-wider whitespace-nowrap"
                                                                            >
                                                                                Review & Send
                                                                            </button>
                                                                            <button
                                                                                onClick={() => setHoldModalPayroll(row.record || row)}
                                                                                className="flex items-center gap-1 px-2.5 py-1 bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-300 text-[10px] font-bold rounded-lg transition-all uppercase tracking-wider whitespace-nowrap"
                                                                                title="Put salary on hold"
                                                                            >
                                                                                <Icon name="PauseCircle" size={11} />
                                                                                Hold
                                                                            </button>
                                                                        </>
                                                                    ) : row.status === 'sent' ? (
                                                                        <>
                                                                            <button
                                                                                onClick={() => {
                                                                                    setReviewPayroll(row.record ? { ...row.record, employee: row.employee || row.record.employee } : row);
                                                                                    setReviewModalMode('send');
                                                                                    setIsReviewModalOpen(true);
                                                                                }}
                                                                                className="px-3 py-1 bg-amber-500 text-white text-[10px] font-bold rounded-lg hover:bg-amber-600 transition-all uppercase tracking-wider whitespace-nowrap"
                                                                            >
                                                                                Update & Resend
                                                                            </button>
                                                                            <button
                                                                                onClick={() => setHoldModalPayroll(row.record || row)}
                                                                                className="flex items-center gap-1 px-2.5 py-1 bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-300 text-[10px] font-bold rounded-lg transition-all uppercase tracking-wider whitespace-nowrap"
                                                                                title="Put salary on hold"
                                                                            >
                                                                                <Icon name="PauseCircle" size={11} />
                                                                                Hold
                                                                            </button>
                                                                        </>
                                                                    ) : null}
                                                                    <button
                                                                        onClick={() => {
                                                                            const person = row.employee?.user || {};
                                                                            const name = `${person.firstName || ''} ${person.lastName || ''}`.trim() || 'Employee';
                                                                            setAttendancePopup({
                                                                                employeeId: row.employeeId,
                                                                                year: selectedYear,
                                                                                month: selectedMonth - 1,
                                                                                label: name,
                                                                            });
                                                                        }}
                                                                        className="p-2 text-muted-foreground/70 hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                                                                        title="Attendance calendar"
                                                                    >
                                                                        <Icon name="Calendar" size={18} />
                                                                    </button>
                                                                    <button
                                                                        onClick={() => {
                                                                            navigate(`/payroll/${row.record.id}`);
                                                                        }}
                                                                        className="p-2 text-muted-foreground/70 hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                                                                        title="View Details"
                                                                    >
                                                                        <Icon name="Eye" size={18} />
                                                                    </button>
                                                                    <button
                                                                        onClick={() => handleEditPayroll(row.record)}
                                                                        className="p-2 text-muted-foreground/70 hover:text-green-600 hover:bg-green-50 rounded-lg transition-all"
                                                                        title="Edit Payroll Details"
                                                                    >
                                                                        <Icon name="Pencil" size={18} />
                                                                    </button>
                                                                    {(row.status === 'draft' || row.status === 'sent') && (
                                                                        <button
                                                                            onClick={() => {
                                                                                setReviewPayroll(row.record ? { ...row.record, employee: row.employee || row.record.employee } : row);
                                                                                setReviewModalMode('edit');
                                                                                setIsReviewModalOpen(true);
                                                                            }}
                                                                            className="p-2 text-muted-foreground/70 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                                                                            title="Edit Payslip Template HTML"
                                                                        >
                                                                            <Icon name="FileText" size={18} />
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        onClick={() => handleDeletePayroll(row.id)}
                                                                        className="p-2 text-muted-foreground/70 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                                                        title="Delete Payroll Record"
                                                                    >
                                                                        <Icon name="Trash2" size={18} />
                                                                    </button>
                                                                </>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            </React.Fragment>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </main>

            {/* NEW: Manual Payroll Modal*/}
            {isManualModalOpen  && <ModalBehavior onClose={() => setIsManualModalOpen(false)} />}
            {isManualModalOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-card rounded-xl shadow-sm max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                        <div className="p-6 border-b border-border flex justify-between items-center">
                            <h2 className="text-xl font-bold text-foreground">
                                {isEditing ? 'Edit Payroll Entry' : 'Manual Payroll Entry'}
                            </h2>
                            <button onClick={() => setIsManualModalOpen(false)} className="text-muted-foreground hover:text-foreground">
                                <Icon name="X" size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleManualSubmit} className="p-6 space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {/* Employee Selection */}
                                <div className="md:col-span-2">
                                    <div className="flex justify-between items-center mb-1">
                                        <label className="block text-sm font-medium text-foreground">Employee *</label>
                                        {!isEditing && (
                                            <label className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground cursor-pointer select-none">
                                                <input
                                                    type="checkbox"
                                                    checked={showInactiveInSelect}
                                                    onChange={(e) => setShowInactiveInSelect(e.target.checked)}
                                                    className="rounded border-border text-primary focus:ring-primary mr-1.5 h-3.5 w-3.5"
                                                />
                                                Include Inactive Employees
                                            </label>
                                        )}
                                    </div>
                                    <select
                                        name="employeeId"
                                        value={manualFormData.employeeId}
                                        onChange={handleManualInputChange}
                                        required
                                        disabled={isEditing}
                                        className="w-full bg-background disabled:bg-muted border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
                                    >
                                        <option value="">Select Employee</option>
                                        {employeesList.map(emp => (
                                            <option key={emp.id} value={emp.id}>
                                                {emp.user?.firstName} {emp.user?.lastName} ({emp.employeeCode || 'N/A'}){emp.status?.toLowerCase() !== 'active' ? ' - Inactive' : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Month and Year */}
                                <div>
                                    <label className="block text-sm font-medium text-foreground mb-1">Month</label>
                                    <select
                                        name="month"
                                        value={manualFormData.month}
                                        onChange={handleManualInputChange}
                                        disabled={isEditing}
                                        className={`w-full border border-border rounded-lg px-3 py-2 text-sm cursor-pointer ${isEditing ? 'bg-muted text-muted-foreground cursor-not-allowed' : 'bg-background text-foreground'}`}
                                    >
                                        {months.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-foreground mb-1">Year</label>
                                    <select
                                        name="year"
                                        value={manualFormData.year}
                                        onChange={handleManualInputChange}
                                        disabled={isEditing}
                                        className={`w-full border border-border rounded-lg px-3 py-2 text-sm cursor-pointer ${isEditing ? 'bg-muted text-muted-foreground cursor-not-allowed' : 'bg-background text-foreground'}`}
                                    >
                                        {[2023, 2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
                                    </select>
                                </div>

                                {/* Salary Components */}
                                <div>
                                    <label className="block text-sm font-medium text-foreground mb-1">Basic Salary</label>
                                    <input
                                        type="number"
                                        name="basicSalary"
                                        value={manualFormData.basicSalary}
                                        onChange={handleManualInputChange}
                                        min="0"
                                        step="0.01"
                                        className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-foreground mb-1">Allowances</label>
                                    <input
                                        type="number"
                                        name="allowances"
                                        value={manualFormData.allowances}
                                        onChange={handleManualInputChange}
                                        min="0"
                                        step="0.01"
                                        className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-foreground mb-1">Deductions</label>
                                    <input
                                        type="number"
                                        name="deductions"
                                        value={manualFormData.deductions}
                                        onChange={handleManualInputChange}
                                        min="0"
                                        step="0.01"
                                        className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-foreground mb-1">Overtime</label>
                                    <input
                                        type="number"
                                        name="overtime"
                                        value={manualFormData.overtime}
                                        onChange={handleManualInputChange}
                                        min="0"
                                        step="0.01"
                                        className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm"
                                    />
                                </div>

                                {/* Net Salary (auto-calculated, read-only) */}
                                <div>
                                    <label className="block text-sm font-medium text-foreground mb-1">Net Salary</label>
                                    <input
                                        type="number"
                                        name="netSalary"
                                        value={manualFormData.netSalary}
                                        readOnly
                                        className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground"
                                    />
                                </div>

                                {/* Status */}
                                <div>
                                    <label className="block text-sm font-medium text-foreground mb-1">Status</label>
                                    <select
                                        name="status"
                                        value={manualFormData.status}
                                        onChange={handleManualInputChange}
                                        className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm cursor-pointer"
                                    >
                                        <option value="draft">Draft</option>
                                        <option value="sent">Sent</option>
                                        <option value="paid">Paid</option>
                                    </select>
                                </div>

                                {/* Notes */}
                                <div className="md:col-span-2">
                                    <label className="block text-sm font-medium text-foreground mb-1">Notes</label>
                                    <textarea
                                        name="notes"
                                        value={manualFormData.notes}
                                        onChange={handleManualInputChange}
                                        rows="3"
                                        className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm"
                                    ></textarea>
                                </div>
                            </div>

                            <div className="flex justify-end space-x-3 pt-4 border-t border-border">
                                <Button type="button" variant="outline" onClick={() => setIsManualModalOpen(false)}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={isSubmitting}>
                                    {isSubmitting
                                        ? (isEditing ? 'Updating...' : 'Creating...')
                                        : (isEditing ? 'Update Payroll' : 'Create Payroll')}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <PayrollDetailsModal
                isOpen={isDetailsModalOpen}
                onClose={() => setIsDetailsModalOpen(false)}
                payroll={selectedPayroll}
                onSendEmail={handleSendIndividualEmail}
            />

            <PayrollReviewModal
                isOpen={isReviewModalOpen}
                onClose={() => {
                    setIsReviewModalOpen(false);
                    setReviewPayroll(null);
                }}
                payroll={reviewPayroll}
                onSend={handleFinalizeAndSend}
                onSave={handleSaveCustomHtml}
                mode={reviewModalMode}
            />

            {/* Bulk Confirm Modal */}
            {isBulkConfirmModalOpen  && <ModalBehavior onClose={() => setIsBulkConfirmModalOpen(false)} />}
            {isBulkConfirmModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-card rounded-lg shadow-sm w-full max-w-md overflow-hidden">
                        <div className="p-6">
                            <h3 className="text-xl font-bold text-foreground mb-2">Confirm Bulk Generation</h3>
                            <p className="text-sm text-muted-foreground mb-6">
                                Are you sure you want to generate payroll for all active employees for {months.find(m => m.value === selectedMonth)?.label} {selectedYear}? This will calculate their salary based on actual attendance records.
                            </p>
                            <div className="flex justify-end gap-3">
                                <Button
                                    variant="secondary"
                                    onClick={() => setIsBulkConfirmModalOpen(false)}
                                    disabled={isLoading}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    onClick={() => {
                                        setIsBulkConfirmModalOpen(false);
                                        generatePayroll();
                                    }}
                                    disabled={isLoading}
                                    className="bg-primary text-white"
                                >
                                    Confirm
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Regenerate Confirm Modal */}
            {regenerateConfirmModal.isOpen  && <ModalBehavior onClose={() => setRegenerateConfirmModal({ isOpen: false, row: null })} />}
            {regenerateConfirmModal.isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-card rounded-lg shadow-sm w-full max-w-md overflow-hidden">
                        <div className="p-6">
                            <h3 className="text-xl font-bold text-foreground mb-2">Confirm Regeneration</h3>
                            <p className="text-sm text-muted-foreground mb-6">
                                Are you sure you want to regenerate this payroll record? This will recalculate deductions based on the latest attendance and leave data.
                            </p>
                            <div className="flex justify-end gap-3">
                                <Button
                                    variant="secondary"
                                    onClick={() => setRegenerateConfirmModal({ isOpen: false, row: null })}
                                    disabled={regeneratingIds[regenerateConfirmModal.row?.id]}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    onClick={async () => {
                                        const row = regenerateConfirmModal.row;
                                        setRegenerateConfirmModal({ isOpen: false, row: null });
                                        if (regeneratingIds[row.id]) return;
                                        try {
                                            setRegeneratingIds(prev => ({ ...prev, [row.id]: true }));
                                            const activeCompanyId = user?.company?.id || user?.companyId;
                                            await financeService.bulkGenerateRealPayroll(selectedMonth, selectedYear, activeCompanyId, row.employeeId);
                                            await fetchPayroll();
                                            toast.success('Payroll recalculated successfully!');
                                        } catch (err) {
                                            console.error(err);
                                            toast.error('Failed to regenerate payroll.');
                                        } finally {
                                            setRegeneratingIds(prev => ({ ...prev, [row.id]: false }));
                                        }
                                    }}
                                    className="bg-primary text-white"
                                >
                                    Confirm
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {/* Salary Hold / Release Modal */}
            <SalaryHoldModal
                isOpen={!!holdModalPayroll}
                onClose={() => setHoldModalPayroll(null)}
                payroll={holdModalPayroll}
                onUpdated={() => {
                    fetchPayroll();
                }}
            />
            <SalaryHoldsPanel
                isOpen={isHoldsPanelOpen}
                onClose={() => setIsHoldsPanelOpen(false)}
                companyId={user?.company?.id || user?.companyId}
                onChanged={() => fetchPayroll(true)}
            />
            <PayrollAttendanceModal
                open={!!attendancePopup}
                onClose={() => setAttendancePopup(null)}
                employeeId={attendancePopup?.employeeId}
                year={attendancePopup?.year}
                month={attendancePopup?.month}
                label={attendancePopup?.label}
            />
        </div>
    );
};

export default PayrollPage;