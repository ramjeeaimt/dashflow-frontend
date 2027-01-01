import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import attendanceService from '../../../services/attendance.service';
import employeeService from '../../../services/employee.service';
import toast from 'react-hot-toast';
import overtimeService, { overtimeErrorMessage } from '../../../services/overtime.service';
import holidayService from '../../../services/holiday.service';
import { taskService } from '../../../services/task.service';
import { projectService } from '../../../services/project.service';
import { usePayrollStore } from '../../../store/payrollStore';
import useAuthStore from '../../../store/useAuthStore';
import {
    Clock,
    MapPin,
    XCircle,
    Calendar,
    History,
    TrendingUp,
    AlertCircle
} from 'lucide-react';
import Icon from '../../../components/AppIcon';
import { formatTime12h } from '../../../utils/dateUtils';
import AttendanceHistoryModal from '../../attendance/components/AttendanceHistoryModal';
import EmployeePayrollPage from 'features/payroll/pages/EmployeePayrollPage';
import LeaveForm from './LeaveForm';
import LocationVerification from '../components/LocationVerification';
import OutingPanel from '../../attendance/components/OutingPanel';

const EmployeeDashboard = () => {
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [loading, setLoading] = useState(false);
    const [todayAttendance, setTodayAttendance] = useState(null);
    const [employee, setEmployee] = useState(null);
    const [locationData, setLocationData] = useState({
        latitude: null,
        longitude: null,
        address: 'Fetching location...',
        verified: false
    });
    const [location, setLocation] = useState(''); // Keep for manual override if needed
    const [notes, setNotes] = useState('');
    const [attendanceHistory, setAttendanceHistory] = useState([]);
    const [geoLoading, setGeoLoading] = useState(false);
    const [showHistoryModal, setShowHistoryModal] = useState(false);

    const { user, isAuthenticated } = useAuthStore();
    const [currentTime, setCurrentTime] = useState(new Date());
    const navigate = useNavigate();

    // Finalized payslips (backend scopes an employee to their own sent/paid records)
    const { payrolls, fetchEmployeePayrolls } = usePayrollStore();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const latestPayslip = React.useMemo(() => {
        const finalized = (payrolls || []).filter((p) => ['sent', 'paid'].includes(p.status));
        return [...finalized].sort((a, b) =>
            (b.year - a.year) || (b.month - a.month),
        )[0] || null;
    }, [payrolls]);

    const [holidaysList, setHolidaysList] = useState(
        Array.isArray(user?.company?.holidays) ? user.company.holidays : []
    );
    const [assignedTasks, setAssignedTasks] = useState([]);
    const [assignedProjects, setAssignedProjects] = useState([]);

    useEffect(() => {
        let cancelled = false;
        setAssignedTasks([]);
        setAssignedProjects([]);
        const loadWorkSummary = async () => {
            const compId = user?.company?.id || user?.companyId;
            if (!isAuthenticated || !compId) return;
            const [tRes, pRes] = await Promise.allSettled([
                taskService.list({ mine: true }),
                projectService.getMine(),
            ]);
            if (cancelled) return;
            if (tRes.status === 'fulfilled' && Array.isArray(tRes.value)) {
                setAssignedTasks(tRes.value);
            }
            if (pRes.status === 'fulfilled' && Array.isArray(pRes.value)) {
                setAssignedProjects(pRes.value);
            }
        };
        loadWorkSummary();
        return () => { cancelled = true; };
    }, [isAuthenticated, user?.id, user?.company?.id, user?.companyId]);

    useEffect(() => {
        const loadHolidays = async () => {
            const compId = user?.company?.id || user?.companyId;
            if (!compId) return;
            try {
                const list = await holidayService.getHolidays(compId);
                if (Array.isArray(list) && list.length > 0) {
                    setHolidaysList(list);
                }
            } catch (err) {
                console.error('Failed to load upcoming holidays:', err);
            }
        };
        loadHolidays();
    }, [user?.company?.id, user?.companyId]);

    const upcomingHolidays = React.useMemo(() => {
        const list = Array.isArray(holidaysList) && holidaysList.length > 0
            ? holidaysList
            : (Array.isArray(user?.company?.holidays) ? user.company.holidays : []);
        const todayStr = new Date().toISOString().split('T')[0];
        return list
            .filter((h) => h.date >= todayStr)
            .sort((a, b) => (a.date > b.date ? 1 : -1))
            .slice(0, 3);
    }, [holidaysList, user?.company?.holidays]);

    useEffect(() => {
        if (isAuthenticated && user?.id) {
            fetchEmployeePayrolls({ employeeId: user.id });
        }
    }, [isAuthenticated, user?.id, fetchEmployeePayrolls]);



    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        if (isAuthenticated && user?.id) {
            fetchEmployeeAndData();
        }
    }, [user, isAuthenticated]);

    const fetchEmployeeAndData = async () => {
        if (!isAuthenticated || !user?.id) return;
        try {
            setLoading(true);
            const employees = await employeeService.getAll({ userId: user.id });

            if (Array.isArray(employees) && employees.length > 0) {
                const emp = employees[0];
                setEmployee(emp);
                const attendance = await attendanceService.getTodayAttendance(emp.id);
                setTodayAttendance(attendance);

                // Get history (last 5 records)
                // Assuming getAll supports limit or pagination, otherwise we slice frontend side
                const history = await attendanceService.getAll({ employeeId: emp.id });
                // Sort by date desc if not already
                const sortedHistory = Array.isArray(history)
                    ? history.sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5)
                    : [];
                setAttendanceHistory(sortedHistory);
            }
        } catch (err) {
            console.error('Error fetching data:', err);
        } finally {
            setLoading(false);
        }
    };

    const getUserLocation = () => {
        if (!navigator.geolocation) {
            alert('Geolocation is not supported by your browser');
            return;
        }

        setGeoLoading(true);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;

                setLocationData({
                    latitude,
                    longitude,
                    address: 'GPS coordinates retrieved.',
                    verified: true
                });

                // Also update the string location for backward compatibility
                setLocation(`${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
                setGeoLoading(false);
            },
            (error) => {
                console.error('Error getting location:', error);
                // alert('Unable to retrieve your location. Please check your browser settings.');
                setLocationData(prev => ({ ...prev, verified: false, address: 'Enable GPS to verify location' }));
                setGeoLoading(false);
            }
        );
    };

    const handleCheckIn = async () => {
        if (!employee) {
            alert('Attendance profile not found. Please contact your admin to link your account.');
            return;
        }

        if (locationData.latitude == null || locationData.longitude == null) {
            alert('Device GPS location is required. Please click "Get GPS" and allow location access.');
            return;
        }

        try {
            setLoading(true);

            const currentLat = locationData.latitude;
            const currentLng = locationData.longitude;
            const gpsLocation = `${currentLat.toFixed(6)}, ${currentLng.toFixed(6)}`;

            await attendanceService.checkIn(employee.id, gpsLocation, notes, currentLat, currentLng);
            alert('Checked in successfully!');
            await fetchEmployeeAndData();
            setNotes('');
        } catch (err) {
            console.error('Error checking in:', err);
            alert('Failed to check in. ' + (err.response?.data?.message || ''));
        } finally {
            setLoading(false);
        }
    };

    const handleCheckOut = async () => {
        if (!todayAttendance) {
            alert('No check-in record found for today');
            return;
        }

        if (locationData.latitude == null || locationData.longitude == null) {
            alert('Device GPS location is required. Please click "Get GPS" and allow location access.');
            return;
        }

        try {
            setLoading(true);
            const currentLat = locationData.latitude;
            const currentLng = locationData.longitude;

            await attendanceService.checkOut(todayAttendance.id, notes, currentLat, currentLng);
            alert('Checked out successfully!');
            await fetchEmployeeAndData();
            setNotes('');
            setLocation('');
        } catch (err) {
            console.error('Error checking out:', err);
            alert('Failed to check out. ' + (err.response?.data?.message || ''));
        } finally {
            setLoading(false);
        }
    };

    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    const handleToggleSidebar = () => {
        setSidebarCollapsed(!sidebarCollapsed);
    };

    const toggleMobileSidebar = () => {
        setIsMobileSidebarOpen(!isMobileSidebarOpen);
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

            <main className={`transition-all duration-300 ${
 sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'
 } pt-16 pb-8`}>
                <div className="p-4 sm:p-6 max-w-7xl mx-auto">
                    {/* Welcome Header */}
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8">
                        <p className="text-muted-foreground">
                            Welcome back, {user?.firstName || 'Employee'}!
                        </p>
                        {/* <div>
                            <EmployeePayrollPage/>
                        </div> */}
                        {/* <div>
                            <LeaveForm employeeId={user?.id} />
                        </div> */}

                        <div className="flex items-center space-x-4 mt-4 lg:mt-0 bg-card p-3 rounded-xl card-shadow border border-border">
                            <Clock className="w-5 h-5 text-primary" />
                            <div className="text-right">
                                <p className="text-sm font-semibold text-foreground">
                                    {currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {currentTime.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Quick Attendance Card */}
                        <div className="lg:col-span-2 space-y-6">
                            <div className="bg-card rounded-xl shadow-sm border border-border p-6">
                                <div className="flex items-center justify-between mb-6">
                                    <h2 className="text-xl font-semibold flex items-center">
                                        <Icon name="CheckCircle" size={20} className="mr-2 text-primary" />
                                        Quick Attendance
                                    </h2>
                                    <div className={`px-3 py-1 rounded-full text-sm font-medium ${todayAttendance?.checkOutTime
 ? 'bg-muted text-muted-foreground'
 : todayAttendance?.isOut
 ? 'bg-amber-100 text-amber-700'
 : todayAttendance
 ? 'bg-green-100 text-green-700'
 : 'bg-primary/10 text-primary'
 }`}>
                                        {todayAttendance?.checkOutTime
                                            ? 'Completed'
                                            : todayAttendance?.isOut
                                                ? 'Out of Office'
                                                : todayAttendance
                                                ? 'Checked In'
                                                : 'Not Started'}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {/* Status Display */}
                                    <div className="bg-muted/50 rounded-lg p-5 border border-border">
                                        <h3 className="text-sm font-medium text-muted-foreground mb-4 uppercase tracking-wider">Today's Session</h3>

                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center">
                                                    <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center mr-3">
                                                        <Icon name="LogIn" size={14} className="text-green-600" />
                                                    </div>
                                                    <span className="text-sm font-medium">Check In</span>
                                                </div>
                                                <span className={`text-sm ${todayAttendance ? 'font-semibold text-foreground' : 'text-muted-foreground/70 italic'}`}>
                                                    {formatTime12h(todayAttendance?.checkInTime)}
                                                </span>
                                            </div>

                                            <div className="w-px h-4 bg-muted ml-4"></div>

                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center">
                                                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mr-3">
                                                        <Icon name="LogOut" size={14} className="text-primary" />
                                                    </div>
                                                    <span className="text-sm font-medium">Check Out</span>
                                                </div>
                                                <span className={`text-sm ${todayAttendance?.checkOutTime ? 'font-semibold text-foreground' : 'text-muted-foreground/70 italic'}`}>
                                                    {formatTime12h(todayAttendance?.checkOutTime)}
                                                </span>
                                            </div>
                                        </div>

                                        {todayAttendance && !todayAttendance.checkOutTime && (
                                            <div className="mt-6 pt-4 border-t border-border">
                                                <p className="text-xs text-center text-green-600 font-medium">
                                                    You are currently active since {formatTime12h(todayAttendance.checkInTime)}
                                                </p>
                                            </div>
                                        )}
                                    </div>

                                    {/* Action Form */}
                                    <div className="flex flex-col justify-between">
                                        <div className="space-y-4">
                                            <div>
                                                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1.5 pl-1">
                                                    Location (Device GPS)
                                                </label>
                                                <div className="relative">
                                                    <input
                                                        type="text"
                                                        value={location}
                                                        readOnly
                                                        placeholder="Click Get GPS for device location..."
                                                        className="w-full pl-9 pr-24 py-2 text-sm border border-border rounded-lg bg-muted/40 text-foreground cursor-not-allowed focus:outline-none"
                                                        disabled={loading || (todayAttendance && todayAttendance.checkOutTime)}
                                                    />
                                                    <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground/70" />

                                                    <button
                                                        onClick={getUserLocation}
                                                        disabled={geoLoading || (todayAttendance && todayAttendance.checkOutTime)}
                                                        className="absolute right-1 top-1 bottom-1 px-3 bg-muted hover:bg-muted text-xs font-medium text-muted-foreground rounded-md transition-colors"
                                                    >
                                                        {geoLoading ? '...' : 'Get GPS'}
                                                    </button>
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1.5 pl-1">
                                                    Notes
                                                </label>
                                                <textarea
                                                    value={notes}
                                                    onChange={(e) => setNotes(e.target.value)}
                                                    placeholder="Add optional notes..."
                                                    rows={2}
                                                    className="w-full px-4 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none"
                                                    disabled={loading || (todayAttendance && todayAttendance.checkOutTime)}
                                                />
                                            </div>
                                        </div>

                                        <div className="mt-4 space-y-2">
                                            {!todayAttendance && (
                                                <button
                                                    onClick={handleCheckIn}
                                                    disabled={loading}
                                                    className="w-full bg-primary text-white py-2.5 rounded-xl hover:bg-primary/90 transition shadow-xs font-semibold text-xs tracking-wider uppercase flex items-center justify-center space-x-2"
                                                >
                                                    {loading ? (
                                                        <span className="animate-pulse">Checking In...</span>
                                                    ) : (
                                                        <>
                                                            <Icon name="LogIn" size={17} />
                                                            <span>Check In Now</span>
                                                        </>
                                                    )}
                                                </button>
                                            )}

                                            {todayAttendance && !todayAttendance.checkOutTime && (
                                                <>
                                                    <button
                                                        onClick={handleCheckOut}
                                                        disabled={loading}
                                                        className="w-full bg-rose-600 hover:bg-rose-700 text-white py-2.5 rounded-xl transition shadow-xs font-semibold text-xs tracking-wider uppercase flex items-center justify-center space-x-2"
                                                    >
                                                        {loading ? (
                                                            <span className="animate-pulse">Checking Out...</span>
                                                        ) : (
                                                            <>
                                                                <Icon name="LogOut" size={17} />
                                                                <span>Check Out Now</span>
                                                            </>
                                                        )}
                                                    </button>
                                                </>
                                            )}

                                            {todayAttendance && todayAttendance.checkOutTime && (
                                                <div className="w-full bg-muted text-muted-foreground py-2.5 rounded-xl text-center text-xs font-semibold tracking-wide uppercase cursor-default border border-border">
                                                    Attendance Completed
                                                </div>
                                            )}

                                            {/* Overtime needs a finished day (check-in and check-out). */}
                                            {todayAttendance && todayAttendance.checkOutTime && (
                                                <button
                                                    onClick={async () => {
                                                        try {
                                                            const saved = await overtimeService.promptAndCreate();
                                                            if (saved) toast.success('Overtime request sent');
                                                        } catch (e) {
                                                            toast.error(overtimeErrorMessage(e));
                                                        }
                                                    }}
                                                    className="w-full bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 py-2.5 rounded-xl transition font-semibold text-xs tracking-wider uppercase flex items-center justify-center space-x-2 mt-2"
                                                >
                                                    <Icon name="Clock" size={17} />
                                                    <span>Request Overtime</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Mid-day outings: Going Out / I'm Back */}
                            {todayAttendance && (
                                <OutingPanel
                                    attendance={todayAttendance}
                                    onChange={(updated) => setTodayAttendance(updated)}
                                />
                            )}

                            {/* Location Verification & Details */}
                            <LocationVerification
                                location={locationData}
                                onRefreshLocation={getUserLocation}
                                workMode={employee?.employeeType || 'office'}
                            />
                        </div>

                        {/* Right column: assigned projects, assigned tasks, upcoming holidays, attendance history */}
                        <div className="lg:col-span-1 space-y-4">
                            {/* Assigned Tasks */}
                            <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
                                <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                                    <h2 className="font-semibold flex items-center text-sm">
                                        <Icon name="CheckSquare" size={16} className="mr-2 text-primary" />
                                        My Tasks
                                        <span className="ml-1.5 text-[11px] font-medium text-muted-foreground">
                                            ({assignedTasks.length})
                                        </span>
                                    </h2>
                                    <button
                                        onClick={() => navigate('/tasks')}
                                        className="text-xs text-primary hover:underline bg-transparent border-none cursor-pointer"
                                    >
                                        View all
                                    </button>
                                </div>
                                <div className="p-3">
                                    {assignedTasks.length === 0 ? (
                                        <p className="text-xs text-muted-foreground text-center py-3">
                                            No tasks assigned yet.
                                        </p>
                                    ) : (
                                        <ul className="space-y-1.5">
                                            {assignedTasks.slice(0, 4).map((t) => (
                                                <li
                                                    key={t.id}
                                                    onClick={() => navigate(`/tasks?task=${t.id}`)}
                                                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border border-border hover:bg-muted/40 cursor-pointer transition-colors"
                                                >
                                                    <span className="text-xs font-medium text-foreground truncate">
                                                        {t.title}
                                                    </span>
                                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground capitalize shrink-0">
                                                        {String(t.status || 'todo').replace('-', ' ')}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </div>

                            {/* Assigned Projects */}
                            <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
                                <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                                    <h2 className="font-semibold flex items-center text-sm">
                                        <Icon name="FolderKanban" size={16} className="mr-2 text-primary" />
                                        My Projects
                                        <span className="ml-1.5 text-[11px] font-medium text-muted-foreground">
                                            ({assignedProjects.length})
                                        </span>
                                    </h2>
                                    <button
                                        onClick={() => navigate('/tasks')}
                                        className="text-xs text-primary hover:underline bg-transparent border-none cursor-pointer"
                                    >
                                        Open
                                    </button>
                                </div>
                                <div className="p-3">
                                    {assignedProjects.length === 0 ? (
                                        <p className="text-xs text-muted-foreground text-center py-3">
                                            No projects assigned yet.
                                        </p>
                                    ) : (
                                        <ul className="space-y-1.5">
                                            {assignedProjects.slice(0, 4).map((p) => (
                                                <li
                                                    key={p.id}
                                                    onClick={() => navigate(`/tasks`)}
                                                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-md border border-border hover:bg-muted/40 cursor-pointer transition-colors"
                                                >
                                                    <span className="text-xs font-medium text-foreground truncate">
                                                        {p.projectName || p.name || 'Untitled'}
                                                    </span>
                                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary capitalize shrink-0">
                                                        {p.phase || p.status || 'active'}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </div>

                            {/* Upcoming Holidays */}
                            <div className="bg-card rounded-xl shadow-sm border border-border overflow-hidden">
                                <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                                    <h2 className="font-semibold flex items-center text-sm">
                                        <Icon name="CalendarDays" size={16} className="mr-2 text-primary" />
                                        Upcoming Holidays
                                    </h2>
                                    <button
                                        onClick={() => navigate('/holiday-calendar')}
                                        className="text-xs text-primary hover:underline bg-transparent border-none cursor-pointer"
                                    >
                                        View all
                                    </button>
                                </div>
                                <div className="p-4 space-y-2.5">
                                    {upcomingHolidays.length === 0 ? (
                                        <p className="text-xs text-muted-foreground text-center py-3">
                                            No upcoming holidays.
                                        </p>
                                    ) : (
                                        upcomingHolidays.map((h) => (
                                            <div
                                                key={h.id || h.date}
                                                onClick={() => navigate('/holiday-calendar')}
                                                className="flex items-center justify-between p-2.5 rounded-lg border border-border/60 hover:bg-muted/40 transition-colors cursor-pointer"
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                                                        {new Date(h.date + 'T00:00:00').getDate()}
                                                    </div>
                                                    <div className="truncate">
                                                        <p className="text-xs font-semibold text-foreground truncate">{h.name}</p>
                                                        <p className="text-[11px] text-muted-foreground">
                                                            {new Date(h.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', weekday: 'short' })}
                                                        </p>
                                                    </div>
                                                </div>
                                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary shrink-0">
                                                    {h.type === 'half' ? 'Half-Day' : 'Holiday'}
                                                </span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            {/* Attendance History */}
                            <div className="bg-card rounded-xl shadow-sm border border-border">
                                <div className="p-5 border-b border-border flex items-center justify-between">
                                    <h2 className="font-semibold flex items-center">
                                        <History className="w-5 h-5 mr-2 text-primary" />
                                        Recent History
                                    </h2>
                                    <button
                                        onClick={() => setShowHistoryModal(true)}
                                        className="text-xs text-primary hover:underline bg-transparent border-none cursor-pointer"
                                    >
                                        View All
                                    </button>
                                </div>
                                <div className="divide-y divide-border">
                                    {attendanceHistory.length === 0 ? (
                                        <div className="p-8 text-center text-muted-foreground text-sm">
                                            No recent records found.
                                        </div>
                                    ) : (
                                        attendanceHistory.map((record, index) => (
                                            <div key={record.id || index} className="p-4 hover:bg-muted/50 transition-colors">
                                                <div className="flex items-center justify-between mb-2">
                                                    <div className="text-sm font-medium text-foreground">
                                                        {new Date(record.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                                    </div>
                                                    <div className={`text-xs px-2 py-0.5 rounded-full ${record.status === 'present' ? 'bg-green-100 text-green-700' :
 record.status === 'late' ? 'bg-yellow-100 text-yellow-700' :
 record.status === 'early_departure' ? 'bg-orange-100 text-orange-700' :
 record.status === 'absent' ? 'bg-red-100 text-red-700' :
 'bg-muted text-foreground/80'
 }`}>
                                                        {record.status?.replace('_', ' ').toUpperCase() || 'PRESENT'}
                                                    </div>
                                                </div>
                                                <div className="flex items-center justify-between text-xs text-muted-foreground">
                                                    <div className="flex items-center">
                                                        <Icon name="LogIn" size={12} className="mr-1" />
                                                        <span className="font-medium mr-1">In:</span>
                                                        {formatTime12h(record.checkInTime)}
                                                    </div>
                                                    {record.checkOutTime && (
                                                        <div className="flex items-center">
                                                            <Icon name="LogOut" size={12} className="mr-1" />
                                                            <span className="font-medium mr-1">Out:</span>
                                                            {formatTime12h(record.checkOutTime)}
                                                        </div>
                                                    )}
                                                </div>
                                                {record.workHours && (
                                                    <div className="mt-2 text-xs text-muted-foreground/70 flex items-center">
                                                        <Clock size={12} className="mr-1" />
                                                        {record.workHours} hrs
                                                    </div>
                                                )}
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            <AttendanceHistoryModal
                isOpen={showHistoryModal}
                onClose={() => setShowHistoryModal(false)}
                employee={employee}
            />
        </div>
    );
};

export default EmployeeDashboard;
