import { emptyDesign, makeImage, makeLine, makeShape, makeText, uid } from './design';

// Starter templates. Text uses {{merge_fields}} that are filled per recipient.
// Keep HTML on one line: text boxes preserve whitespace (white-space: pre-wrap).

const T = (x, y, w, html, style = {}, extra = {}) => makeText({ x, y, w, h: 24, html, style, ...extra });
const page = (elements, extra = {}) => ({ id: uid(), elements, ...extra });

const PORTRAIT_W = 794;
const M = 72; // page margin
const CONTENT_W = PORTRAIT_W - M * 2;

/** Logo, company name and contact line across the top of a letter. */
const letterhead = (accent = '#1d4ed8') => [
  makeShape({ x: 0, y: 0, w: PORTRAIT_W, h: 10, fill: accent }),
  makeImage({ x: M, y: 40, w: 170, h: 64, bind: 'company_logo', anchor: 'left' }),
  T(360, 44, 362, '{{company_name}}', { fontSize: 20, fontWeight: 700, align: 'right', color: '#0f172a', fontFamily: 'Montserrat' }),
  T(360, 76, 362, '{{company_address}}<br>{{company_email}} · {{company_phone}}', { fontSize: 11, align: 'right', color: '#64748b', lineHeight: 1.5 }),
  makeLine({ x: M, y: 128, w: CONTENT_W, color: '#e2e8f0', thickness: 1 }),
];

const footer = (accent = '#1d4ed8') => [
  makeLine({ x: M, y: 1052, w: CONTENT_W, color: '#e2e8f0', thickness: 1 }),
  T(M, 1064, CONTENT_W, '{{company_name}} · {{company_website}}', { fontSize: 10, align: 'center', color: '#94a3b8' }),
  makeShape({ x: 0, y: 1113, w: PORTRAIT_W, h: 10, fill: accent }),
];

const signatureBlock = (x, y, label = 'Authorised Signatory') => [
  makeImage({ x, y, w: 170, h: 60, bind: 'company_signature', anchor: 'left' }),
  makeLine({ x, y: y + 66, w: 210, color: '#94a3b8', thickness: 1 }),
  T(x, y + 74, 260, `${label}<br><b>{{company_name}}</b>`, { fontSize: 12, color: '#334155', lineHeight: 1.5 }),
];

const letter = ({ accent, heading, salutation, body, signLabel }) => {
  const d = emptyDesign();
  d.pages = [
    page([
      ...letterhead(accent),
      T(M, 156, CONTENT_W, 'Date: {{today}}', { fontSize: 12, align: 'right', color: '#475569' }),
      T(M, 200, CONTENT_W, heading, { fontSize: 20, fontWeight: 700, align: 'center', letterSpacing: 2, color: '#0f172a', fontFamily: 'Montserrat' }),
      T(M, 268, CONTENT_W, salutation, { fontSize: 14, fontWeight: 600, color: '#0f172a' }),
      T(M, 306, CONTENT_W, body, { fontSize: 14, lineHeight: 1.8, color: '#1e293b', align: 'justify' }),
      ...signatureBlock(M, 760, signLabel),
      ...footer(accent),
    ]),
  ];
  return d;
};

// ── Letters ──────────────────────────────────────────────────────────────

const experienceLetter = () =>
  letter({
    accent: '#1d4ed8',
    heading: 'EXPERIENCE CERTIFICATE',
    salutation: 'To whom it may concern',
    body:
      'This is to certify that <b>{{name}}</b> (Employee code: {{employee_code}}) was employed with <b>{{company_name}}</b> as <b>{{designation}}</b> in the {{department}} department from <b>{{joining_date}}</b> to <b>{{last_working_day}}</b>.<br><br>During this period {{first_name}} was sincere, hardworking and committed to the work, and was a valued member of the team who consistently delivered good results.<br><br>We thank {{first_name}} for the contributions made to the company and wish every success in future endeavours.',
  });

const relievingLetter = () =>
  letter({
    accent: '#0f766e',
    heading: 'RELIEVING LETTER',
    salutation: 'Dear {{name}},',
    body:
      'This is with reference to your resignation from the position of <b>{{designation}}</b> in the {{department}} department.<br><br>We confirm that your resignation has been accepted and you are relieved from your duties at <b>{{company_name}}</b> with effect from the close of business on <b>{{last_working_day}}</b>. You were with us from {{joining_date}}.<br><br>Your full and final settlement will be processed as per company policy. Please note that any confidential information you had access to during your employment remains the property of the company.<br><br>We thank you for your contributions and wish you the very best for the future.',
  });

const offerLetter = () => {
  const d = letter({
    accent: '#7c3aed',
    heading: 'OFFER OF EMPLOYMENT',
    salutation: 'Dear {{name}},',
    body:
      'We are pleased to offer you the position of <b>{{designation}}</b> in the {{department}} team at <b>{{company_name}}</b>. We were impressed with your experience and believe you will be a great addition to the team.<ul><li>Date of joining: <b>{{joining_date}}</b></li><li>Annual cost to company: <b>₹ __________</b></li><li>Probation period: 6 months</li><li>Work location: {{company_address}}</li></ul><br>This offer is subject to verification of your documents and references. Please sign and return a copy of this letter to confirm your acceptance.<br><br>We look forward to welcoming you on board.',
    signLabel: 'HR Manager',
  });
  d.pages[0].elements.push(
    makeLine({ x: 470, y: 826, w: 252, color: '#94a3b8', thickness: 1 }),
    T(470, 834, 252, 'Accepted by<br><b>{{name}}</b>', { fontSize: 12, color: '#334155', align: 'left' }),
  );
  return d;
};

const recommendationLetter = () =>
  letter({
    accent: '#b45309',
    heading: 'LETTER OF RECOMMENDATION',
    salutation: 'To the hiring team,',
    body:
      'It is my pleasure to recommend <b>{{name}}</b>, who worked with <b>{{company_name}}</b> as <b>{{designation}}</b> from {{joining_date}} to {{last_working_day}}.<br><br>During this time {{first_name}} showed strong technical ability, sound judgement and an excellent attitude towards work and colleagues. {{first_name}} took ownership of responsibilities, learnt quickly and was always willing to help the team succeed.<br><br>I am confident that {{first_name}} will be an asset to any organisation and recommend {{first_name}} without reservation. Please feel free to contact me at {{company_email}} for any further information.',
    signLabel: 'Reporting Manager',
  });

// ── Certificates (landscape) ───────────────────────────────────────────────

const L_W = 1123;
const L_H = 794;

const certificate = ({ theme, title, subtitle, lead, body }) => {
  const d = emptyDesign({ orientation: 'landscape' });
  d.page.background = theme.paper;
  d.pages = [
    page([
      makeShape({ x: 24, y: 24, w: L_W - 48, h: L_H - 48, fill: null, stroke: theme.accent, strokeWidth: 4 }),
      makeShape({ x: 40, y: 40, w: L_W - 80, h: L_H - 80, fill: null, stroke: theme.accent, strokeWidth: 1 }),
      makeShape({ x: 40, y: 40, w: 90, h: 90, fill: theme.accent, shape: 'rect', rotation: 0, opacity: 0.12 }),
      makeShape({ x: L_W - 130, y: L_H - 130, w: 90, h: 90, fill: theme.accent, opacity: 0.12 }),
      makeImage({ x: (L_W - 160) / 2, y: 70, w: 160, h: 60, bind: 'company_logo' }),
      T(161, 140, 800, title, { fontFamily: 'Playfair Display', fontSize: 54, fontWeight: 700, align: 'center', color: theme.ink, lineHeight: 1.2 }),
      T(161, 214, 800, subtitle, { fontSize: 16, fontWeight: 600, align: 'center', color: theme.accent, letterSpacing: 6, uppercase: true }),
      T(161, 276, 800, lead, { fontSize: 15, align: 'center', color: '#475569' }),
      T(161, 306, 800, '{{name}}', { fontFamily: 'Great Vibes', fontSize: 64, align: 'center', color: theme.ink, lineHeight: 1.3 }),
      makeLine({ x: 311, y: 398, w: 500, color: theme.accent, thickness: 1 }),
      T(211, 418, 700, body, { fontSize: 15, align: 'center', color: '#334155', lineHeight: 1.7 }),
      T(150, 572, 240, '{{today}}', { fontSize: 15, align: 'center', color: theme.ink, fontWeight: 600 }),
      makeLine({ x: 150, y: 600, w: 240, color: '#94a3b8', thickness: 1 }),
      T(150, 608, 240, 'Date', { fontSize: 12, align: 'center', color: '#64748b', uppercase: true, letterSpacing: 2 }),
      makeImage({ x: 763, y: 530, w: 160, h: 64, bind: 'company_signature' }),
      makeLine({ x: 733, y: 600, w: 240, color: '#94a3b8', thickness: 1 }),
      T(733, 608, 240, 'Authorised Signatory', { fontSize: 12, align: 'center', color: '#64748b', uppercase: true, letterSpacing: 2 }),
      makeShape({ x: (L_W - 96) / 2, y: 540, w: 96, h: 96, shape: 'ellipse', fill: theme.accent, stroke: theme.paper, strokeWidth: 4 }),
      T((L_W - 96) / 2, 574, 96, '★', { fontSize: 24, align: 'center', color: theme.paper, lineHeight: 1 }),
      T(161, 690, 800, '{{company_name}} · {{company_website}}', { fontSize: 11, align: 'center', color: '#94a3b8', letterSpacing: 1 }),
    ]),
  ];
  return d;
};

const appreciationCertificate = () =>
  certificate({
    theme: { accent: '#c8a24a', ink: '#1e293b', paper: '#fffdf7' },
    title: 'Certificate',
    subtitle: 'of appreciation',
    lead: 'This certificate is proudly presented to',
    body: 'in recognition of outstanding dedication, hard work and valuable contribution to <b>{{company_name}}</b>.',
  });

const completionCertificate = () =>
  certificate({
    theme: { accent: '#1d4ed8', ink: '#0f172a', paper: '#ffffff' },
    title: 'Certificate',
    subtitle: 'of completion',
    lead: 'This is to certify that',
    body: 'has successfully completed an internship as <b>{{designation}}</b> at <b>{{company_name}}</b> from {{joining_date}} to {{last_working_day}}, and showed commitment and a keen interest in learning.',
  });

// ── Policy (multi-page) ──────────────────────────────────────────────────

const policyPage = (accent, content, withHeading, headingTitle = 'Employee Privacy Policy') => {
  const els = [...letterhead(accent)];
  let y = 156;
  if (withHeading) {
    els.push(
      T(M, 156, CONTENT_W, headingTitle, { fontSize: 26, fontWeight: 700, color: '#0f172a', fontFamily: 'Montserrat' }),
      T(M, 198, CONTENT_W, 'Effective from {{today}} · Applies to all employees of {{company_name}}', { fontSize: 12, color: '#64748b' }),
    );
    y = 240;
  }
  els.push(T(M, y, CONTENT_W, content, { fontSize: 12.5, lineHeight: 1.65, color: '#1e293b' }));
  els.push(...footer(accent));
  return page(els);
};

const privacyPolicy = () => {
  const accent = '#0f766e';
  const d = emptyDesign();
  d.pages = [
    policyPage(
      accent,
      '<h3>1. Purpose</h3>This policy explains what personal information {{company_name}} collects about you as an employee, why we collect it, how we keep it safe and the choices you have.<br><br><h3>2. Information we collect</h3><ul><li>Identity and contact details: name, address, phone number, email and emergency contact.</li><li>Employment details: designation, department, manager, joining date, salary and bank details for payroll.</li><li>Identity documents you share for verification, such as PAN, Aadhaar or passport.</li><li>Attendance records: check-in and check-out times, location at check-in when enabled, leave and work-from-home requests.</li><li>Work activity in company systems: tasks, time tracking and, where enabled and disclosed to you, screen monitoring during working hours.</li></ul><br><h3>3. How we use your information</h3><ul><li>To run payroll, pay salaries and meet tax and statutory obligations.</li><li>To manage attendance, leave, performance and career growth.</li><li>To keep our premises, systems and data secure.</li><li>To contact you or your emergency contact when needed.</li></ul><br><h3>4. Monitoring at work</h3>Any monitoring is limited to working hours and company devices or accounts, and is used only for security, productivity reporting and compliance. We tell you in advance which tools are enabled.',
      true,
    ),
    policyPage(
      accent,
      '<h3>5. Who we share it with</h3>We share information only with people who need it to do their job, and with trusted service providers (such as payroll, banking and cloud hosting) bound by confidentiality. We share information with authorities only when the law requires it. We never sell your personal data.<br><br><h3>6. How long we keep it</h3>We keep employment records for as long as you work with us and afterwards for the period required by law (for example, tax and payroll records). Information we no longer need is deleted or anonymised.<br><br><h3>7. Keeping it secure</h3>Access to personal data is restricted by role, protected by passwords and encryption, and logged. Please report any suspected data breach to HR immediately.<br><br><h3>8. Your rights</h3>You can ask to see the personal information we hold about you, ask us to correct anything that is wrong, and ask questions about how it is used. Some information must be kept to meet legal obligations.<br><br><h3>9. Contact</h3>For any questions about this policy or your data, contact the HR team at <b>{{company_email}}</b>.<br><br><h3>10. Changes to this policy</h3>We may update this policy from time to time. We will tell you about significant changes, and the latest version is always available in Dashflow under My documents.<br><br><i>By acknowledging this policy in Dashflow, you confirm that you have read and understood it.</i>',
      false,
    ),
  ];
  return d;
};

/** Full employee handbook based on company HR policies (logo + signature from Branding). */
const companyPolicy = () => {
  const accent = '#1e3a8a';
  const d = emptyDesign();
  d.pages = [
    policyPage(
      accent,
      '<h3>1. Working hours &amp; attendance</h3>{{company_name}} believes in maintaining a balance between discipline and flexibility. Employees are expected to work <b>10:00 AM to 07:00 PM</b> from Monday to Saturday, with a 1-hour lunch break from 01:30 PM to 02:30 PM. Depending on departmental workload, Saturday may be a half-day or off day with prior notice.<br><br>Employees must record attendance daily using the designated HRMS / biometric system. Repeated late attendance (more than 3 times per month) will be flagged, and HR may issue a notice or mark a half day. Work-from-home or hybrid working may be offered as per departmental discretion.<br><br><h3>2. Leave policy</h3><ul><li><b>Casual leave (CL):</b> 12 days per calendar year (accrued monthly).</li><li><b>Sick leave (SL):</b> as per company allotment; a medical certificate may be required.</li><li><b>Privilege leave (PL):</b> as allotted annually for planned vacations.</li><li><b>Maternity leave:</b> as per applicable government regulations.</li></ul>All leave must be applied via the HR portal. Unused CL/SL may lapse if not availed in the same year; PL may be carried over or encashed as per management decision.<br><br><b>Important:</b> casual leave taken without prior intimation of at least one week may result in a deduction of three days’ salary for a single day of leave.',
      true,
      'Company Policies',
    ),
    policyPage(
      accent,
      '<h3>3. Probation, confirmation &amp; appraisals</h3>All new employees undergo a probation period of <b>3 months</b> (or as stated in the offer), during which performance, punctuality, behaviour and job fit are monitored. At the end of probation, HR and the reporting manager conduct a review and confirmation is issued in writing. Appraisals are conducted annually based on performance metrics, team feedback and goal achievements.<br><br><h3>4. Code of conduct</h3>Employees are expected to act professionally at all times:<ul><li>Respectful communication with colleagues, clients and vendors.</li><li>No discrimination based on gender, race, religion, caste or disability.</li><li>Zero tolerance towards harassment (sexual or otherwise).</li><li>Protection of company assets and proprietary data.</li><li>Conflicts of interest must be disclosed to HR.</li></ul>Violations may result in disciplinary action including warnings, suspension or termination.<br><br><h3>5. Dress code</h3>Smart casuals (collared shirts/t-shirts, trousers/jeans, closed footwear) from Monday to Saturday. Client-facing teams and formal events require business formal attire. Casual Saturday may allow a relaxed dress code, subject to decency.',
      false,
    ),
    policyPage(
      accent,
      '<h3>6. Salary, benefits &amp; reimbursements</h3>Salary is credited to the employee’s bank account by the 20th–25th of every month. The salary slip typically includes basic pay, HRA (if applicable), conveyance and other allowances, and PF/ESI/TDS deductions as applicable.<br><br>As per company policy, salary for the first days of employment may be withheld as a joining hold and released with the full and final settlement. Reimbursements for travel, mobile, internet or food require valid bills. Health insurance and gratuity may apply after confirmation.<br><br><h3>7. Resignation, termination &amp; exit</h3>Employees must serve a <b>60-day notice period</b> before resignation unless a shorter notice is approved by HR and the department head. Upon resignation: submit a formal letter/email, complete handovers and asset returns, attend an exit interview, and receive full &amp; final settlement within the stated release window. {{company_name}} may terminate employment with due process for disciplinary or performance issues.<br><br><h3>8. Grievance &amp; whistleblower</h3>Employees are encouraged to report issues or unfair treatment to HR without fear of retaliation. Grievances may be submitted in person, by email or via a feedback form and will be investigated confidentially. Unethical behaviour or financial misconduct may also be reported anonymously.',
      false,
    ),
    policyPage(
      accent,
      '<h3>9. IT usage &amp; data security</h3>Employees must use company IT assets responsibly:<ul><li>Do not share login credentials or company data externally.</li><li>Only approved software may be installed on devices.</li><li>Use email and internet professionally.</li></ul>Violations of data security may lead to suspension or legal action under applicable IT law.<br><br><h3>10. Non-disclosure (NDA)</h3>This Non-Disclosure Agreement is entered into on <b>{{today}}</b> between <b>{{company_name}}</b> (the “Disclosing Party”), with registered office at {{company_address}}, and <b>{{name}}</b> (the “Receiving Party”).<br><br><b>10A.</b> Confidential Information means any non-public proprietary data disclosed by the company.<br><b>10B.</b> The Receiving Party shall maintain confidentiality, not disclose it to third parties without written consent, and not use it except as permitted.<br><b>10C.</b> Exclusions: information already known, publicly known through no fault of the Receiving Party, or lawfully obtained from a third party.<br><b>10D.</b> This NDA remains in effect during association with {{company_name}} and for <b>two (2) years</b> thereafter.<br><b>10E–10F.</b> Breach may result in legal remedies. This agreement is governed by the laws of India.',
      false,
    ),
    (() => {
      const els = [...letterhead(accent)];
      els.push(
        T(
          M,
          156,
          CONTENT_W,
          '<h3>11. Policy changes &amp; acknowledgement</h3>Company policies may evolve to meet business and legal requirements. Employees will be notified via email or meetings when updates occur. Each employee is expected to acknowledge reading and understanding this handbook. Non-compliance will be viewed seriously.<br><br><h3>12. Employee service agreement</h3>This agreement is made on <b>{{today}}</b> between <b>{{company_name}}</b> and <b>{{name}}</b>, employed as <b>{{designation}}</b> (joining date: {{joining_date}}).<ul><li><b>Service period:</b> the employee agrees to serve for the minimum period stated in their offer / bond terms.</li><li><b>Training cost recovery:</b> if the company incurs training costs and the employee resigns before completing the agreed period, training/administrative costs may be recovered as stated in writing.</li><li><b>Notice:</b> a minimum of 60 days’ notice is required after the bond period; during the bond period resignation requires approval with any agreed recovery.</li><li><b>Confidentiality &amp; non-compete:</b> confidential information must not be disclosed; the employee agrees not to join a direct competitor or solicit clients for 6 months after leaving, where enforceable.</li></ul><br><i>By acknowledging this policy in Dashflow, you confirm that you have read, understood and accept these terms.</i>',
          { fontSize: 12.5, lineHeight: 1.65, color: '#1e293b' },
        ),
        ...signatureBlock(M, 780, 'Authorised Signatory'),
        makeLine({ x: 430, y: 846, w: 220, color: '#94a3b8', thickness: 1 }),
        T(430, 854, 260, 'Acknowledged by<br><b>{{name}}</b>', { fontSize: 12, color: '#334155', lineHeight: 1.5 }),
        ...footer(accent),
      );
      return page(els);
    })(),
  ];
  return d;
};

// ── Proposal (multi-page) ──────────────────────────────────────────────────

const proposal = () => {
  const ink = '#0f172a';
  const accent = '#2563eb';
  const d = emptyDesign();
  const cover = page([
    makeShape({ x: 0, y: 0, w: PORTRAIT_W, h: 700, fill: ink }),
    makeShape({ x: 0, y: 700, w: PORTRAIT_W, h: 8, fill: accent }),
    makeShape({ x: 520, y: -120, w: 420, h: 420, shape: 'ellipse', fill: accent, opacity: 0.25 }),
    makeImage({ x: M, y: 72, w: 180, h: 60, bind: 'company_logo', anchor: 'left' }),
    T(M, 300, 620, 'PROPOSAL', { fontSize: 14, fontWeight: 700, letterSpacing: 6, color: '#93c5fd' }),
    T(M, 330, 620, 'Website & Mobile App Development', { fontSize: 44, fontWeight: 800, color: '#ffffff', lineHeight: 1.15, fontFamily: 'Montserrat' }),
    T(M, 470, 560, 'A plan to design, build and launch a modern digital experience for {{client_company}}.', { fontSize: 16, color: '#cbd5e1', lineHeight: 1.6 }),
    T(M, 760, 300, 'PREPARED FOR', { fontSize: 11, fontWeight: 700, letterSpacing: 3, color: '#64748b' }),
    T(M, 782, 300, '<b>{{name}}</b><br>{{client_company}}<br>{{client_address}}', { fontSize: 14, color: ink, lineHeight: 1.6 }),
    T(420, 760, 300, 'PREPARED BY', { fontSize: 11, fontWeight: 700, letterSpacing: 3, color: '#64748b' }),
    T(420, 782, 300, '<b>{{company_name}}</b><br>{{company_email}}<br>{{company_phone}}', { fontSize: 14, color: ink, lineHeight: 1.6 }),
    T(M, 1040, CONTENT_W, 'Date: {{today}}  ·  Valid for 30 days', { fontSize: 12, color: '#64748b' }),
  ]);

  const heading = (y, text) => T(M, y, CONTENT_W, text, { fontSize: 22, fontWeight: 700, color: ink, fontFamily: 'Montserrat' });
  const phase = (x, n, title, text) => [
    makeShape({ x, y: 760, w: 200, h: 180, fill: '#f1f5f9', radius: 12 }),
    T(x + 18, 778, 164, `PHASE ${n}`, { fontSize: 11, fontWeight: 700, color: accent, letterSpacing: 2 }),
    T(x + 18, 800, 164, `<b>${title}</b>`, { fontSize: 15, color: ink }),
    T(x + 18, 830, 164, text, { fontSize: 12, color: '#475569', lineHeight: 1.5 }),
  ];
  const scope = page([
    makeShape({ x: 0, y: 0, w: PORTRAIT_W, h: 10, fill: accent }),
    heading(64, 'About us'),
    T(M, 104, CONTENT_W, '{{company_name}} is a technology partner that helps businesses design and build digital products. Our team of designers and engineers has delivered websites, mobile apps and business software for clients across industries.', { fontSize: 13, lineHeight: 1.7, color: '#334155' }),
    heading(200, 'Understanding your needs'),
    T(M, 240, CONTENT_W, '{{client_company}} wants to reach more customers online, make it easier for them to buy, and reduce the manual work behind each order. This proposal covers a responsive website, a mobile app for Android and iOS, and an admin dashboard.', { fontSize: 13, lineHeight: 1.7, color: '#334155' }),
    heading(352, 'Scope of work'),
    T(M, 392, CONTENT_W, '<ul><li><b>Discovery & design:</b> workshops, user journeys, wireframes and visual design.</li><li><b>Website:</b> responsive, SEO-friendly website with a content management system.</li><li><b>Mobile app:</b> Android and iOS app with login, catalogue, cart and payments.</li><li><b>Admin dashboard:</b> orders, customers, reports and user roles.</li><li><b>Launch & support:</b> deployment, app store submission and 3 months of support.</li></ul>', { fontSize: 13, lineHeight: 1.8, color: '#334155' }),
    heading(700, 'Timeline'),
    ...phase(M, 1, 'Discover & design', 'Weeks 1–3. Requirements, wireframes and approved designs.'),
    ...phase(M + 225, 2, 'Build', 'Weeks 4–10. Development with a demo every two weeks.'),
    ...phase(M + 450, 3, 'Launch', 'Weeks 11–12. Testing, go-live and handover.'),
  ]);

  const rowY = (i) => 150 + i * 44;
  const rows = [
    ['Discovery & UI/UX design', '₹ 1,20,000'],
    ['Website development', '₹ 1,80,000'],
    ['Mobile app (Android & iOS)', '₹ 3,40,000'],
    ['Admin dashboard', '₹ 1,40,000'],
    ['Launch & 3 months support', '₹ 60,000'],
  ];
  const pricing = page([
    makeShape({ x: 0, y: 0, w: PORTRAIT_W, h: 10, fill: accent }),
    heading(64, 'Investment'),
    makeShape({ x: M, y: 112, w: CONTENT_W, h: 38, fill: ink, radius: 6 }),
    T(M + 16, 121, 400, 'Item', { fontSize: 12, fontWeight: 700, color: '#ffffff', uppercase: true, letterSpacing: 1 }),
    T(M + 410, 121, 224, 'Amount', { fontSize: 12, fontWeight: 700, color: '#ffffff', align: 'right', uppercase: true, letterSpacing: 1 }),
    ...rows.flatMap(([item, amt], i) => [
      makeShape({ x: M, y: rowY(i) + 6, w: CONTENT_W, h: 44, fill: i % 2 ? '#ffffff' : '#f8fafc' }),
      T(M + 16, rowY(i) + 18, 400, item, { fontSize: 13, color: '#1e293b' }),
      T(M + 410, rowY(i) + 18, 224, amt, { fontSize: 13, color: '#1e293b', align: 'right' }),
    ]),
    makeLine({ x: M, y: rowY(5) + 12, w: CONTENT_W, color: ink, thickness: 2 }),
    T(M + 16, rowY(5) + 24, 400, '<b>Total (excluding GST)</b>', { fontSize: 15, color: ink }),
    T(M + 410, rowY(5) + 24, 224, '<b>₹ 8,40,000</b>', { fontSize: 15, color: accent, align: 'right' }),
    heading(520, 'Payment terms'),
    T(M, 560, CONTENT_W, '<ul><li>40% on signing, 30% on design approval, 30% on launch.</li><li>GST at 18% is charged extra as applicable.</li><li>Changes outside this scope are estimated and billed separately.</li></ul>', { fontSize: 13, lineHeight: 1.8, color: '#334155' }),
    heading(700, 'Acceptance'),
    T(M, 740, CONTENT_W, 'Sign below to accept this proposal and its terms.', { fontSize: 13, color: '#334155' }),
    makeLine({ x: M, y: 860, w: 280, color: '#94a3b8', thickness: 1 }),
    T(M, 868, 280, 'For <b>{{client_company}}</b><br>{{name}}', { fontSize: 12, color: '#334155' }),
    makeImage({ x: 442, y: 792, w: 170, h: 60, bind: 'company_signature', anchor: 'left' }),
    makeLine({ x: 442, y: 860, w: 280, color: '#94a3b8', thickness: 1 }),
    T(442, 868, 280, 'For <b>{{company_name}}</b><br>Authorised Signatory', { fontSize: 12, color: '#334155' }),
    ...footer(accent),
  ]);
  d.pages = [cover, scope, pricing];
  return d;
};

// ── Gallery ──────────────────────────────────────────────────────────────

export const STARTER_TEMPLATES = [
  { key: 'experience', title: 'Experience letter', category: 'experience_letter', build: experienceLetter },
  { key: 'relieving', title: 'Relieving letter', category: 'relieving_letter', build: relievingLetter },
  { key: 'offer', title: 'Offer letter', category: 'offer_letter', build: offerLetter },
  { key: 'lor', title: 'Letter of recommendation', category: 'recommendation_letter', build: recommendationLetter },
  { key: 'appreciation', title: 'Certificate of appreciation', category: 'certificate', build: appreciationCertificate },
  { key: 'completion', title: 'Internship certificate', category: 'certificate', build: completionCertificate },
  { key: 'privacy', title: 'Employee privacy policy', category: 'policy', build: privacyPolicy },
  { key: 'company-policy', title: 'Company policies handbook', category: 'policy', build: companyPolicy },
  { key: 'proposal', title: 'Project proposal', category: 'proposal', build: proposal },
  { key: 'blank', title: 'Blank page', category: 'other', build: () => emptyDesign() },
  { key: 'blank-landscape', title: 'Blank landscape', category: 'certificate', build: () => emptyDesign({ orientation: 'landscape' }) },
];
