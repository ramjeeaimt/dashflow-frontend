import apiClient from '../api/client';

const unwrap = (res) => (res?.data?.data !== undefined ? res.data.data : res?.data);
const arr = (v) => (Array.isArray(v) ? v : []);
const H = (path) => `/hr${path}`;

/**
 * Standard-HRM API (backend module `hr`). Thin wrappers so pages read like
 * `hr.leave.types()`; every call returns the unwrapped payload.
 */
const get = async (path, params) => unwrap(await apiClient.get(H(path), { params }));
const post = async (path, body) => unwrap(await apiClient.post(H(path), body));
const put = async (path, body) => unwrap(await apiClient.put(H(path), body));
const patch = async (path, body) => unwrap(await apiClient.patch(H(path), body));
const del = async (path) => unwrap(await apiClient.delete(H(path)));

const hr = {
  me: () => get('/me'),
  settings: () => get('/settings'),
  saveSettings: (settings) => put('/settings', { settings }),

  leave: {
    types: async () => arr(await get('/leave/types')),
    createType: (d) => post('/leave/types', d),
    updateType: (id, d) => patch(`/leave/types/${id}`, d),
    myBalances: async (year) => arr(await get('/leave/balances/me', { year })),
    balances: async (employeeId, year) => arr(await get(`/leave/balances/${employeeId}`, { year })),
    allBalances: async (year) => arr(await get('/leave/balances', { year })),
    ledger: async (employeeId, year) => arr(await get(`/leave/ledger/${employeeId}`, { year })),
    adjust: (d) => post('/leave/adjust', d),
    encash: (d) => post('/leave/encash', d),
    carryForward: (fromYear) => post('/leave/carry-forward', { fromYear }),
    myCompOffs: async () => arr(await get('/comp-off/me')),
    requestCompOff: (d) => post('/comp-off', d),
  },

  team: {
    orgChart: async () => arr(await get('/org-chart')),
    mine: () => get('/team'),
    approvals: () => get('/approvals'),
    decide: (kind, id, d) => patch(`/approvals/${kind}/${id}`, d),
  },

  attendance: {
    myRegularizations: async () => arr(await get('/regularizations/me')),
    requestRegularization: (d) => post('/regularizations', d),
    myOvertime: async () => arr(await get('/overtime/me')),
    overtime: async (month, year) => arr(await get('/overtime', { month, year })),
    requestOvertime: (d) => post('/overtime', d),
    shifts: async () => arr(await get('/shifts')),
    createShift: (d) => post('/shifts', d),
    updateShift: (id, d) => patch(`/shifts/${id}`, d),
    deleteShift: (id) => del(`/shifts/${id}`),
    assignShift: (id, employeeIds) => post(`/shifts/${id}/assign`, { employeeIds }),
    roster: (from, to) => get('/shifts/roster', { from, to }),
    saveRoster: (cells) => put('/shifts/roster', { cells }),
    myRoster: (from, to) => get('/shifts/roster/me', { from, to }),
  },

  people: {
    details: (id = 'me') => get(`/people/${id}/details`),
    saveDetails: (id = 'me', d) => put(`/people/${id}/details`, d),
    employment: (id = 'me') => get(`/people/${id}/employment`),
    saveEmployment: (id, d) => patch(`/people/${id}/employment`, d),
    history: async (id = 'me') => arr(await get(`/people/${id}/history`)),
    addEvent: (id, d) => post(`/people/${id}/history`, d),
    assets: async (id = 'me') => arr(await get(`/people/${id}/assets`)),
  },

  onboarding: {
    list: async (status) => arr(await get('/onboarding', { status })),
    mine: () => get('/onboarding/me'),
    start: (d) => post('/onboarding', d),
    toggle: (id, key, done) => patch(`/onboarding/${id}/checklist`, { key, done }),
    addItem: (id, d) => post(`/onboarding/${id}/checklist`, d),
    complete: (id) => patch(`/onboarding/${id}/complete`),
    cancel: (id) => patch(`/onboarding/${id}/cancel`),
  },

  assets: {
    list: async (params) => arr(await get('/assets', params)),
    create: (d) => post('/assets', d),
    update: (id, d) => patch(`/assets/${id}`, d),
    remove: (id) => del(`/assets/${id}`),
    assign: (id, d) => post(`/assets/${id}/assign`, d),
    giveBack: (id, d) => post(`/assets/${id}/return`, d),
    history: async (id) => arr(await get(`/assets/${id}/history`)),
  },

  payroll: {
    ptStates: async () => arr(await get('/payroll/pt-states')),
    structure: (id = 'me') => get(`/payroll/structure/${id}`),
    saveStructure: (id, d) => put(`/payroll/structure/${id}`, d),
    preview: (id, d) => post(`/payroll/structure/${id}/preview`, d),
    myDeclaration: (fy) => get('/payroll/declarations/me', { fy }),
    saveDeclaration: (d) => put('/payroll/declarations/me', d),
    declarations: async (fy) => arr(await get('/payroll/declarations', { fy })),
    verifyDeclaration: (id, items) => patch(`/payroll/declarations/${id}/verify`, { items }),
    taxStatement: (id = 'me', fy) => get(`/payroll/tax-statement/${id}`, { fy }),
    bankFile: (month, year) => get('/payroll/bank-file', { month, year }),
    register: (month, year) => get('/payroll/statutory-register', { month, year }),
  },

  loans: {
    mine: async () => arr(await get('/loans/me')),
    request: (d) => post('/loans/request', d),
    list: async (status) => arr(await get('/loans', { status })),
    create: (d) => post('/loans', d),
    recoveries: async (id) => arr(await get(`/loans/${id}/recoveries`)),
    close: (id) => patch(`/loans/${id}/close`),
  },

  claims: {
    mine: async () => arr(await get('/claims/me')),
    submit: (d) => post('/claims', d),
    withdraw: (id) => del(`/claims/${id}`),
    list: async (status) => arr(await get('/claims', { status })),
  },

  performance: {
    cycles: async () => arr(await get('/performance/cycles')),
    createCycle: (d) => post('/performance/cycles', d),
    updateCycle: (id, d) => patch(`/performance/cycles/${id}`, d),
    launch: (id) => post(`/performance/cycles/${id}/launch`),
    close: (id) => post(`/performance/cycles/${id}/close`),
    cycleReviews: async (id) => arr(await get(`/performance/cycles/${id}/reviews`)),
    goals: async (employeeId = 'me', cycleId) => arr(await get(`/performance/goals/${employeeId}`, { cycleId })),
    createGoal: (d) => post('/performance/goals', d),
    updateGoal: (id, d) => patch(`/performance/goals/${id}`, d),
    deleteGoal: (id) => del(`/performance/goals/${id}`),
    myReviews: async () => arr(await get('/performance/reviews/me')),
    teamReviews: async () => arr(await get('/performance/reviews/team')),
    selfReview: (id, d) => post(`/performance/reviews/${id}/self`, d),
    managerReview: (id, d) => post(`/performance/reviews/${id}/manager`, d),
    finalize: (id, d) => patch(`/performance/reviews/${id}/finalize`, d),
  },

  hiring: {
    jobs: async () => arr(await get('/recruitment/jobs')),
    createJob: (d) => post('/recruitment/jobs', d),
    updateJob: (id, d) => patch(`/recruitment/jobs/${id}`, d),
    candidates: async (jobId) => arr(await get('/recruitment/candidates', { jobId })),
    addCandidate: (d) => post('/recruitment/candidates', d),
    setCandidateStatus: (id, status) => patch(`/recruitment/candidates/${id}/status`, { status }),
    board: () => get('/recruitment/board'),
    myInterviews: async () => arr(await get('/recruitment/my-interviews')),
    pipeline: (applicationId) => get(`/recruitment/applications/${applicationId}`),
    schedule: (d) => post('/recruitment/interviews', d),
    setInterviewStatus: (id, status) => patch(`/recruitment/interviews/${id}/status`, { status }),
    feedback: (id, d) => post(`/recruitment/interviews/${id}/feedback`, d),
    createOffer: (d) => post('/recruitment/offers', d),
    setOfferStatus: (id, status) => patch(`/recruitment/offers/${id}/status`, { status }),
    convert: (id, d) => post(`/recruitment/offers/${id}/convert`, d),
  },

  engage: {
    announcements: async () => arr(await get('/announcements')),
    announce: (d) => post('/announcements', d),
    updateAnnouncement: (id, d) => patch(`/announcements/${id}`, d),
    deleteAnnouncement: (id) => del(`/announcements/${id}`),
    courses: async () => arr(await get('/training/courses')),
    createCourse: (d) => post('/training/courses', d),
    updateCourse: (id, d) => patch(`/training/courses/${id}`, d),
    enroll: (id, d) => post(`/training/courses/${id}/enroll`, d),
    enrollments: async (id) => arr(await get(`/training/courses/${id}/enrollments`)),
    myTraining: async () => arr(await get('/training/me')),
    updateMyTraining: (id, d) => patch(`/training/me/${id}`, d),
    surveys: async () => arr(await get('/surveys')),
    createSurvey: (d) => post('/surveys', d),
    updateSurvey: (id, d) => patch(`/surveys/${id}`, d),
    setSurveyStatus: (id, status) => patch(`/surveys/${id}/status`, { status }),
    answer: (id, answers) => post(`/surveys/${id}/answer`, { answers }),
    results: (id) => get(`/surveys/${id}/results`),
    myTickets: async () => arr(await get('/helpdesk/me')),
    tickets: async (status) => arr(await get('/helpdesk', { status })),
    raise: (d) => post('/helpdesk', d),
    comment: (id, text) => post(`/helpdesk/${id}/comments`, { text }),
    updateTicket: (id, d) => patch(`/helpdesk/${id}`, d),
  },

  reports: {
    summary: (from, to) => get('/reports/summary', { from, to }),
  },
};

/** Best human-readable message from an API error. */
export const errMsg = (err, fallback = 'Something went wrong') => {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(', ');
  return msg || err?.message || fallback;
};

/** Upload a receipt / proof file; returns its URL. */
export const uploadFile = async (file) => {
  const fd = new FormData();
  fd.append('file', file);
  const res = unwrap(await apiClient.post('/upload/document', fd, { headers: { 'Content-Type': 'multipart/form-data' } }));
  return res?.url || res?.secure_url || res?.data?.url || (typeof res === 'string' ? res : null);
};

export default hr;
