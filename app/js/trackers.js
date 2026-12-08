// Team Academy product trackers: field definitions.
//
// HOW TO ADD FIELDS LATER
// -----------------------
// 1. Shared columns that every tracker has are in SHARED_FIELDS (typed database columns).
// 2. Columns specific to one tracker are in TRACKERS[x].extras (stored in products.extra).
// 3. Any other column you want on all four trackers can be added to TEMPLATE_FIELDS
//    below. It then appears in the form, Excel export and import. No database change needed.
// 4. Columns in an imported sheet that match nothing are still kept (in "extra")
//    and shown under "Other imported fields", so no data is lost.
// The deployment pipeline (stages) is NOT defined here: it is configurable in the app
// (Academy → ⚙ Stages) and each product has its own editable copy.
//
// Field types: text | longtext | number | date | bool | url | select | product (link to
// another product) | products (several linked products).

export const DELIVERY_MODES = ['Classroom', 'Virtual live', 'Blended', 'Self-paced online', 'Corporate on-site'];

export const SHARED_FIELDS = [
  { key: 'product_code', label: 'Product ID', type: 'text', group: 'basics' },
  { key: 'name', label: 'Name', type: 'text', required: true, group: 'basics' },
  { key: 'description', label: 'Description', type: 'longtext', group: 'basics' },
  { key: 'category', label: 'Category', type: 'text', group: 'basics', hint: 'as published, e.g. Speciality Program' },
  { key: 'product_url', label: 'Product URL', type: 'url', group: 'basics' },
  { key: 'owner_id', label: 'Product owner', type: 'person', group: 'basics' },
  { key: 'trainer_sme', label: 'Trainer/SME', type: 'text', group: 'basics' },
  { key: 'delivery_mode', label: 'Delivery mode', type: 'select', options: DELIVERY_MODES, group: 'basics' },
  { key: 'duration', label: 'Duration', type: 'text', hint: 'e.g. 45 hours', group: 'basics' },
  { key: 'modules', label: 'Included modules / components', type: 'longtext', group: 'basics' },
  { key: 'published_price', label: 'Published price', type: 'text', hint: 'exactly as on the website', group: 'basics' },
  { key: 'price_qar', label: 'Price (QAR)', type: 'number', group: 'basics' },
  { key: 'status', label: 'Status', type: 'status', group: 'plan' },
  { key: 'start_date', label: 'Start date', type: 'date', group: 'plan' },
  { key: 'target_launch_date', label: 'Target launch date', type: 'date', group: 'plan' },
  { key: 'actual_launch_date', label: 'Actual launch date', type: 'date', group: 'plan' },
  { key: 'pct_complete', label: '% complete', type: 'readonly', group: 'plan' },
  { key: 'next_action', label: 'Next action', type: 'text', group: 'plan' },
  { key: 'next_action_due', label: 'Next action due', type: 'date', group: 'plan' },
  { key: 'shopify_listed', label: 'Shopify listed', type: 'bool', group: 'launch' },
  { key: 'shopify_link', label: 'Shopify link', type: 'url', group: 'launch' },
  { key: 'lms_uploaded', label: 'LMS uploaded', type: 'bool', group: 'launch' },
  { key: 'lms_link', label: 'LMS link', type: 'url', group: 'launch' },
  { key: 'mkt_brochure', label: 'Marketing: brochure ready', type: 'bool', group: 'launch' },
  { key: 'mkt_ad', label: 'Marketing: ad ready', type: 'bool', group: 'launch' },
  { key: 'mkt_landing_page', label: 'Marketing: landing page ready', type: 'bool', group: 'launch' },
  { key: 'notes_risks', label: 'Notes/risks', type: 'longtext', group: 'launch' },
  { key: 'source_site', label: 'Source website', type: 'text', group: 'source' },
  { key: 'source_url', label: 'Source page', type: 'url', group: 'source' },
  { key: 'researched_on', label: 'Date researched', type: 'date', group: 'source' },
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

