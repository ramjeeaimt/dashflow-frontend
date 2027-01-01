export const API_ENDPOINTS = {
    AUTH: {
        LOGIN: '/auth/login',
        REGISTER: '/auth/register',
        REGISTER_COMPANY: '/auth/register/company',
        PROFILE: '/auth/profile',
    },
    ATTENDANCE: {
        BASE: '/attendance',
        CHECK_IN: '/attendance/check-in',
        BULK_CHECK_IN: '/attendance/bulk-check-in',
        CHECK_OUT: '/attendance/check-out',
        STEP_OUT: '/attendance/step-out',
        STEP_IN: '/attendance/step-in',
        TODAY: (employeeId) => `/attendance/today/${employeeId}`,
        ANALYTICS: '/attendance/analytics',
        TIMELINE: (employeeId) => `/attendance/timeline/${employeeId}`,
        RECORD: (id) => `/attendance/${id}`,
        REVOKE: (employeeId) => `/attendance/revoke/${employeeId}`,
        WAIVE_LATE: (id) => `/attendance/${id}/waive-late`,
        WAIVE_LATE_BY_DATE: '/attendance/waive-late-by-date',
        SAVE_DAY: '/attendance/admin/save-day',
    },
    EMPLOYEES: {
        BASE: '/employees',
        BY_ID: (id) => `/employees/${id}`,
        STATS: '/employees/stats/count',
        LAST_CODE: '/employees/last-code',
    },
    PROJECTS: {
        BASE: '/projects',
        BY_ID: (id) => `/projects/${id}`,
        CLIENTS: '/projects/clients'
    },
    TASKS: {
        BOARD_OPTIONS: '/tasks/board-options',
        BASE: '/tasks',
        BY_ID: (id) => `/tasks/${id}`,
        MOVE: (id) => `/tasks/${id}/move`,
        RESPOND: (id) => `/tasks/${id}/respond`,
        COMMENTS: (id) => `/tasks/${id}/comments`,
        ACTIVITY: (id) => `/tasks/${id}/activity`,
        TIME_LOGS: (id) => `/tasks/${id}/time-logs`,
    },
    TEAM_CHAT: {
        BOOTSTRAP: '/team-chat/bootstrap',
        CHANNELS: '/team-chat/channels',
        CHANNEL: (id) => `/team-chat/channels/${id}`,
        MEMBERS: (id) => `/team-chat/channels/${id}/members`,
        MEMBER: (id, userId) => `/team-chat/channels/${id}/members/${userId}`,
        PREFERENCES: (id) => `/team-chat/channels/${id}/preferences`,
        MESSAGES: (id) => `/team-chat/channels/${id}/messages`,
        MESSAGE: (id) => `/team-chat/messages/${id}`,
        REACTIONS: (id) => `/team-chat/messages/${id}/reactions`,
        DM: '/team-chat/dm',
        UPLOAD: '/team-chat/upload',
        LEAVE: (id) => `/team-chat/channels/${id}/leave`,
    },
    DESIGNATIONS: {
        BASE: '/designations',
        BY_ID: (id) => `/designations/${id}`,
    },
    DEPARTMENTS: {
        BASE: '/departments',
        BY_ID: (id) => `/departments/${id}`,
    },
    DASHBOARD: {
        BASE: '/dashboard',
        STATS: '/dashboard/metrics',
        CHARTS: '/dashboard/charts',
        FEED: '/dashboard/feed',
        FINANCIALS: '/dashboard/financials',
    },
    FINANCE: {
        BASE: '/finance',
        PAYROLL: '/finance/payroll',
        PAYROLL_BY_ID: (id) => `/finance/payroll/${id}`
    },


    TIME_TRACKING: {
        BASE: '/time-tracking',
    },
    ACCESS_CONTROL: {
        BASE: '/access-control',
        ROLES: '/access-control/roles',
        PERMISSIONS: '/access-control/permissions',
    },

    UPLOAD_IMAGE: {
        IMAGE: "/upload/image",
        DOCUMENT: "/upload/document",
        AVATAR: "/upload/profileImage"
    },
    PRODUCTIVITY_ANALYTICS: {
        GET_ANALYTICS: "/productivity"

    },

    LEAVES: {
        BASE: '/leaves',
        BY_ID: (id) => `/leaves/${id}`,
        //  Add this line to match your @Patch(':id/status') controller
        UPDATE_STATUS: (id) => `/leaves/${id}/status`,
        BY_EMPLOYEE: (employeeId) => `/leaves?employeeId=${employeeId}`,
    },
    OVERTIME: {
        CREATE: '/hr/overtime',
        ME: '/hr/overtime/me',
    },
    WFH_REQUESTS: {
        BASE: '/wfh-requests',
        BY_ID: (id) => `/wfh-requests/${id}`,
        UPDATE_STATUS: (id) => `/wfh-requests/${id}/status`,
    },
    OFFBOARDING: {
        BASE: '/offboarding',
        STATS: '/offboarding/stats',
        MINE: '/offboarding/me',
        RESIGN: '/offboarding/resign',
        BY_ID: (id) => `/offboarding/${id}`,
        ACTION: (id, action) => `/offboarding/${id}/${action}`,
    },
    DOCUMENTS: {
        BASE: '/documents',
        BY_ID: (id) => `/documents/${id}`,
        ACTION: (id, action) => `/documents/${id}/${action}`,
        RECIPIENTS: '/documents/recipients',
        BRANDS: '/documents/brands',
        BRAND: (id) => `/documents/brands/${id}`,
        ACTIVATE_BRAND: (id) => `/documents/brands/${id}/activate`,
        DELIVERIES: '/documents/deliveries',
        REVOKE: (id) => `/documents/deliveries/${id}/revoke`,
        MINE: '/documents/me',
        MY_POLICY: (id) => `/documents/me/policies/${id}`,
        MY_RECEIVED: (id) => `/documents/me/received/${id}`,
        SHARED: (token) => `/shared-documents/${token}`,
    },
    NOTIFICATIONS: {
        BASE: '/notifications',
        MINE: '/notifications/mine',
        SEND: '/notifications/send',
        HISTORY: '/notifications/history',
        STATS: '/notifications/stats',
        MARK_READ: '/notifications/mark-read',
        CLEAR: '/notifications/clear',
        FCM_TOKEN: '/notifications/fcm-token',
    },
    ASSISTANT: {
        USAGE: '/assistant/usage',
        CHAT: '/assistant/chat',
    }
    ,
    // Dashflow's own backend (company-scoped). Never an outside host: the
    // shared client sends the login token with these.
    JOBS: {
        BASE: '/jobs',
        BY_ID: (id) => `/jobs/${id}`,
        CREATE_APPLICATION: (jobId) => `/jobs/${jobId}/applications`,
        APPLICATIONS: '/jobs/applications',
        MESSAGES: '/jobs/messages',
    },
    JOB_APPLICATIONS: {
        BASE: '/applications',
        UPDATE_STATUS: (id) => `/applications/${id}/status`,
    },
    HOLIDAYS: {
        BASE: (companyId) => `/system-company/${companyId}/holidays`,
        BY_ID: (companyId, holidayId) => `/system-company/${companyId}/holidays/${holidayId}`,
    },
    CONTACT: {
        BASE: '/contact',
    }
};
