import apiClient from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';

export const attendanceService = {
    // Check in
    async checkIn(employeeId, location = '', notes = '', latitude = null, longitude = null) {
        const response = await apiClient.post(API_ENDPOINTS.ATTENDANCE.CHECK_IN, {
            employeeId,
            location,
            notes,
            latitude,
            longitude
        });
        const resData = response.data;
        return resData?.data !== undefined ? resData.data : resData;
    },

    // Bulk Check-in
    async bulkCheckIn(employeeIds, notes = '') {
        const response = await apiClient.post(API_ENDPOINTS.ATTENDANCE.BULK_CHECK_IN, {
            employeeIds,
            notes
        });
        const resData = response.data;
        return resData?.data !== undefined ? resData.data : resData;
    },

    // Check out
    async checkOut(attendanceId, notes = '', latitude = null, longitude = null) {
        const response = await apiClient.post(API_ENDPOINTS.ATTENDANCE.CHECK_OUT, {
            attendanceId,
            notes,
            latitude,
            longitude
        });
        const resData = response.data;
        return resData?.data !== undefined ? resData.data : resData;
    },

    // Step out mid-day ("Going Out") with a reason
    async stepOut(attendanceId, reason, description = '', latitude = null, longitude = null) {
        const response = await apiClient.post(API_ENDPOINTS.ATTENDANCE.STEP_OUT, {
            attendanceId,
            reason,
            description,
            latitude,
            longitude
        });
        const resData = response.data;
        return resData?.data !== undefined ? resData.data : resData;
    },

    // Come back from an outing ("I'm Back")
    async stepIn(attendanceId, latitude = null, longitude = null) {
        const response = await apiClient.post(API_ENDPOINTS.ATTENDANCE.STEP_IN, {
            attendanceId,
            latitude,
            longitude
        });
        const resData = response.data;
        return resData?.data !== undefined ? resData.data : resData;
    },

    // Get all attendance records with filters
    async getAll(filters = {}) {
        const response = await apiClient.get(API_ENDPOINTS.ATTENDANCE.BASE, { params: filters });
        const resData = response.data;
        const data = resData?.data !== undefined ? resData.data : resData;
        return Array.isArray(data) ? data : [];
    },

    // Get attendance by ID
    async getById(id) {
        const response = await apiClient.get(`${API_ENDPOINTS.ATTENDANCE.BASE}/${id}`);
        const resData = response.data;
        return resData?.data !== undefined ? resData.data : resData;
    },

    // Get today's attendance for an employee
    async getTodayAttendance(employeeId) {
        const response = await apiClient.get(API_ENDPOINTS.ATTENDANCE.TODAY(employeeId));
        const resData = response.data;
        return resData?.data !== undefined ? resData.data : resData;
    },

    // Gap-free day-by-day timeline for one employee: every calendar date in the
    // window, including weekends, leave and work-from-home days.
    async getTimeline(employeeId, { startDate, endDate } = {}) {
        const params = {};
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
        const response = await apiClient.get(
            API_ENDPOINTS.ATTENDANCE.TIMELINE(employeeId),
            { params }
        );
        const resData = response.data;
        return resData?.data !== undefined ? resData.data : resData;
    },

    // Get attendance analytics
    async getAnalytics(filters = {}) {
        const response = await apiClient.get(API_ENDPOINTS.ATTENDANCE.ANALYTICS, { params: filters });
        const resData = response.data;
        return resData?.data !== undefined ? resData.data : resData;
    },

    // Create manual attendance record
    async create(attendanceData) {
        const response = await apiClient.post(API_ENDPOINTS.ATTENDANCE.BASE, attendanceData);
        const resData = response.data;
        return resData?.data !== undefined ? resData.data : resData;
    },

    // Get attendance for date range
    async getByDateRange(startDate, endDate, employeeId = null) {
        const params = { startDate, endDate };
        if (employeeId) {
            params.employeeId = employeeId;
        }
        const response = await apiClient.get(API_ENDPOINTS.ATTENDANCE.BASE, { params });
        const resData = response.data;
        const data = resData?.data !== undefined ? resData.data : resData;
        return Array.isArray(data) ? data : [];
    },

    // Update attendance record
    async update(id, attendanceData) {
        const response = await apiClient.patch(`${API_ENDPOINTS.ATTENDANCE.BASE}/${id}`, attendanceData);
        const resData = response.data;
        return resData?.data !== undefined ? resData.data : resData;
    },
    
    // Revoke attendance record (for today)
    async revoke(employeeId) {
        const response = await apiClient.post(API_ENDPOINTS.ATTENDANCE.REVOKE(employeeId));
        const resData = response.data;
        return resData?.data !== undefined ? resData.data : resData;
    },

    // Toggle late deduction waived status for an attendance record
    async toggleWaiveLate(id, waived, reason = '') {
        const response = await apiClient.patch(API_ENDPOINTS.ATTENDANCE.WAIVE_LATE(id), { waived, reason });
        const resData = response.data;
        return resData?.data !== undefined ? resData.data : resData;
    },

    // Waive late deduction by employee ID and date
    async waiveLateByDate(employeeId, date, waived, reason = '') {
        const response = await apiClient.post(API_ENDPOINTS.ATTENDANCE.WAIVE_LATE_BY_DATE, { employeeId, date, waived, reason });
        const resData = response.data;
        return resData?.data !== undefined ? resData.data : resData;
    },

    // Admin edit / manual override attendance for any date
    async adminSaveDay(data) {
        const response = await apiClient.post(API_ENDPOINTS.ATTENDANCE.SAVE_DAY, data);
        const resData = response.data;
        return resData?.data !== undefined ? resData.data : resData;
    }
};

export default attendanceService;
