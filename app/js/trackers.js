// Team Academy product trackers: field definitions.
//
// HOW TO MAP YOUR EXCEL TEMPLATE LATER
// ------------------------------------
// 1. Shared columns that every tracker has are in SHARED_FIELDS (typed database columns).
// 2. Columns specific to one tracker are in TRACKERS[x].extras (stored in products.extra).
// 3. Any other column from your course-deployment Excel template can be added to
//    TEMPLATE_FIELDS below — it then appears on all four trackers, in the form,
//    in Excel export and as an import column. No database change is needed.
// 4. Columns in an imported sheet that match nothing are still kept (in "extra")
//    and shown under "Other imported fields", so no data is lost.
//
// Field types: text | longtext | number | date | bool | url | select | product (link to
// another product) | products (several linked products).

export const STAGES_FALLBACK = [
  ['Idea', 10], ['Curriculum outline', 20], ['Content development', 45], ['Review & QA', 60],
  ['LMS setup', 75], ['Shopify & marketing', 90], ['Launched', 100],
].map(([name, pct], i) => ({ name, pct, sort: i + 1 }));

export const DELIVERY_MODES = ['Classroom', 'Virtual live', 'Blended', 'Self-paced online', 'Corporate on-site'];

export const SHARED_FIELDS = [
  { key: 'product_code', label: 'Product ID', type: 'text' },
  { key: 'name', label: 'Name', type: 'text', required: true },
  { key: 'category', label: 'Category', type: 'text' },
  { key: 'owner_id', label: 'Owner', type: 'person' },
  { key: 'trainer_sme', label: 'Trainer/SME', type: 'text' },
  { key: 'delivery_mode', label: 'Delivery mode', type: 'select', options: DELIVERY_MODES },
  { key: 'duration', label: 'Duration', type: 'text', hint: 'e.g. 5 days / 40 hours' },
  { key: 'stage', label: 'Current stage', type: 'stage' },
  { key: 'status', label: 'Status', type: 'status' },
  { key: 'start_date', label: 'Start date', type: 'date' },
  { key: 'target_launch_date', label: 'Target launch date', type: 'date' },
  { key: 'actual_launch_date', label: 'Actual launch date', type: 'date' },
  { key: 'pct_complete', label: '% complete', type: 'readonly' },
  { key: 'price_qar', label: 'Price (QAR)', type: 'number' },
  { key: 'shopify_listed', label: 'Shopify listed', type: 'bool' },
  { key: 'shopify_link', label: 'Shopify link', type: 'url' },
  { key: 'lms_uploaded', label: 'LMS uploaded', type: 'bool' },
  { key: 'lms_link', label: 'LMS link', type: 'url' },
  { key: 'mkt_brochure', label: 'Marketing: brochure ready', type: 'bool' },
  { key: 'mkt_ad', label: 'Marketing: ad ready', type: 'bool' },
  { key: 'mkt_landing_page', label: 'Marketing: landing page ready', type: 'bool' },
  { key: 'next_action', label: 'Next action', type: 'text' },
  { key: 'next_action_due', label: 'Next action due', type: 'date' },
  { key: 'notes_risks', label: 'Notes/risks', type: 'longtext' },
];

// Add the extra columns of your Excel template here, e.g.
// { key: 'vendor_course_id', label: 'Vendor course ID', type: 'text' },
export const TEMPLATE_FIELDS = [];

export const TRACKERS = {
  course: {
    label: 'Courses', singular: 'Course', icon: '📘',
    extras: [
      { key: 'course_code', label: 'Course code', type: 'text', hint: 'e.g. PL-300' },
      { key: 'official', label: 'Official Microsoft/PMI', type: 'bool' },
      { key: 'lab_files_ready', label: 'Lab files ready', type: 'bool' },
      { key: 'next_batch_date', label: 'Next batch date', type: 'date' },
      { key: 'enrolments', label: 'Enrolments', type: 'number' },
    ],
  },
  master_program: {
    label: 'Master Programs', singular: 'Master Program', icon: '🎓',
    extras: [
      { key: 'linked_courses', label: 'Linked courses', type: 'products', tracker: 'course' },
      { key: 'total_hours', label: 'Total hours', type: 'number' },
      { key: 'capstone_defined', label: 'Capstone defined', type: 'bool' },
      { key: 'cohort_start', label: 'Cohort start', type: 'date' },
      { key: 'seats_sold', label: 'Seats sold', type: 'number' },
      { key: 'seats_target', label: 'Seats target', type: 'number' },
    ],
  },
  certification: {
    label: 'Certifications', singular: 'Certification', icon: '🏅',
    extras: [
      { key: 'awarding_body', label: 'Awarding body', type: 'text' },
      { key: 'exam_code', label: 'Exam code', type: 'text' },
      { key: 'certifier_template', label: 'Certifier template', type: 'text', hint: 'Template name or link' },
      { key: 'profile_verification', label: 'profile.teamacademy.net verification', type: 'bool' },
      { key: 'validity', label: 'Validity', type: 'text', hint: 'e.g. 3 years' },
    ],
  },
  exam_simulator: {
    label: 'Exam Simulators', singular: 'Exam Simulator', icon: '🧪',
    extras: [
      { key: 'linked_certification', label: 'Linked certification', type: 'product', tracker: 'certification' },
      { key: 'qbank_target', label: 'Question bank target', type: 'number' },
      { key: 'qbank_done', label: 'Question bank done', type: 'number' },
      { key: 'mock_exams', label: 'Mock exams', type: 'number' },
      { key: 'qa_pct', label: 'QA %', type: 'number' },
      { key: 'deployed', label: 'Deployed', type: 'bool' },
      { key: 'active_users', label: 'Active users', type: 'number' },
    ],
  },
};

export const trackerFields = tracker => [...TRACKERS[tracker].extras, ...TEMPLATE_FIELDS];

