-- =====================================================================
-- 04_catalogue_research.sql  (generated from catalogue/teamacademy-2026-12-08.json)
-- Website research of www.teamacademy.net, done on 2026-12-08.
-- Loads 46 products into the REVIEW QUEUE only (catalogue_candidates,
-- status "pending"). Nothing appears in the trackers until the admin approves it
-- in the app (Team Academy > Review research). Safe to run more than once:
-- an item whose web address is already in the queue is skipped, and existing
-- products are never changed or deleted.
-- =====================================================================
insert into public.catalogue_candidates
  (suggested_tracker, name, description, category, product_url, published_price,
   duration, modules, source_site, source_url, researched_on, flags)
select v.t, v.name, v.description, v.category, v.url, v.price, v.duration, v.modules,
       v.site, v.src, v.researched::date, v.flags
from (values
  ('course', 'Microsoft Power BI', 'Microsoft PowerBI – Instructor Led Training Program. Learn how to effectively use Microsoft Power BI to analyze data, build insightful dashboards, and make data-driven decisions. Includes 7 case studies & CPD accredited certification.', 'Instructor Led Programs (Courses)', 'https://www.teamacademy.net/microsoft-power-bi', '$495', null, 'LMS: 108 lessons
Power Query - Shaping your Enterprise Data
Data Modelling & Relationships between entities
Dax Functions
Visualisation I
Visualisation II
Power BI Sample Dashboards
Mock Test
Internship Project
Power BI Case Studies & Reports', 'www.teamacademy.net', 'https://www.teamacademy.net/instructorledprograms', '2026-12-08', array['Also listed under: Microsoft Certifications, Most Popular', 'Page names exam: Microsoft PL-300 Exam Preparation – reclassify to Certifications if you track it as an exam-prep product', 'A second page with the same content exists: /power-bi-business-and-data-analyst-training-program']::text[]),
  ('course', 'Microsoft Copilot – AI Business Practitioner Certified Training Program', 'Learn how to effectively use Copilot across Microsoft 365 apps to streamline tasks, improve workflow, and make smarter decisions and enhance your productivity.', 'Instructor Led Programs (Courses)', 'https://www.teamacademy.net/copilot', '$495', null, 'Prompt Engineering
Module 1: Foundations of LLM models & prompt engineering
Module 2: Microsoft Office productivity tools with Copilot
Module 3: Persona based prompting, projects & notebooks
Module 4: Research, analytics, KPIs & strategy with AI agents
Module 5: Workflow automation, enterprise AI tools & business app creation using AI
Module 6: Machine learning model for predictive and prescriptive modelling
Module 7: Graphics & video generation using AI
Module 8: Agent creation using Copilot, Gemini Pro, Claude & custom GPT
Module 9: AI agentic framework - MCPs, tools, triggers & automation workflow with Copilot Studio
Case Studies, Q&A, Presentation & Internship
Microsoft Copilot Agent - Development & Deployment', 'www.teamacademy.net', 'https://www.teamacademy.net/instructorledprograms', '2026-12-08', array['Name differs across the site: ''MS Copilot'' (Courses page), ''Copilot & Claude LLM'' (homepage), page title above']::text[]),
  ('course', 'Microsoft Power Apps & Power Automate', 'Microsoft Power Apps and Power Automate are low-code tools that help organizations build custom apps and automate everyday business tasks. This instructor-led program gives hands-on experience creating applications and workflows using real-world business scenarios.', 'Instructor Led Programs (Courses)', 'https://www.teamacademy.net/microsoft-power-apps-power-automate', '$493.76', null, 'LMS: 12 lessons', 'www.teamacademy.net', 'https://www.teamacademy.net/instructorledprograms', '2026-12-08', array['Also listed under: Most Popular', 'Page names exam: Microsoft Power Platform Functional Consultant (PL-200)']::text[]),
  ('course', 'Python Programming', 'Python Programming Specialist – Instructor Led Training Program. Covers key concepts such as syntax, data structures and functions, from fundamentals to advanced concepts.', 'Instructor Led Programs (Courses)', 'https://www.teamacademy.net/python-programming', '$400', null, 'LMS: 23 lessons
Mock Tests', 'www.teamacademy.net', 'https://www.teamacademy.net/instructorledprograms', '2026-12-08', array['Also listed under: Tech Programs, Most Popular', 'Page mentions a ''Python Programming Certificate''']::text[]),
  ('course', 'Advanced Excel', 'Advanced Excel Training Program: sophisticated features, formulas and functions beyond basic spreadsheet tasks to analyze data, automate calculations and improve efficiency. Participants may opt to pursue the Microsoft Office Specialist (MOS) Excel certification.', 'Instructor Led Programs (Courses)', 'https://www.teamacademy.net/advanced-excel', '$360', null, 'LMS: 27 lessons', 'www.teamacademy.net', 'https://www.teamacademy.net/instructorledprograms', '2026-12-08', array['Also listed under: Microsoft Certifications, Most Popular']::text[]),
  ('course', 'Database Administrator with MySQL', 'A practical, hands-on program to build real-world database management skills: the complete lifecycle of managing relational databases, from design and deployment to optimization, automation and performance tuning.', 'Instructor Led Programs (Courses)', 'https://www.teamacademy.net/database-administrator-with-mysql', '$489.79', null, 'LMS: 15 lessons', 'www.teamacademy.net', 'https://www.teamacademy.net/instructorledprograms', '2026-12-08', array['Listed as ''My SQL'' on the Courses page; also under Tech Programs', 'Page names exam: Oracle Certified Professional: MySQL Database Administrator']::text[]),
  ('course', 'Certified Java Programmer', 'Java programming program from the basics of Java syntax to developing scalable solutions, building strong programming skills and real-world solutions.', 'Instructor Led Programs (Courses)', 'https://www.teamacademy.net/certified-java-programmer', '$360', null, 'LMS: 15 lessons', 'www.teamacademy.net', 'https://www.teamacademy.net/instructorledprograms', '2026-12-08', array['Listed as ''JAVA Programming'' on the Courses page', 'Page names exam: Oracle Certified Professional: Java SE 17 Developer', 'Website issue: this page''s meta description is copied from Advanced Excel']::text[]),
  ('course', 'Programming for beginners C & C++', 'A first step into software development, embedded systems and game programming: the fundamentals of C, then the object-oriented world of C++.', 'Tech Programs', 'https://www.teamacademy.net/01b1e888-1afd-469c-9cbc-dbd5ea203a20', '$385', null, 'LMS: 1 lesson', 'www.teamacademy.net', 'https://www.teamacademy.net/tech-programs', '2026-12-08', array['Also listed under: Most Popular', 'Page names exam: C++ Certified Associate Programmer (CPA)', 'Website issue: product URL is a random ID, not a readable address']::text[]),
  ('course', 'Copilot for Excel', 'Microsoft Copilot with Excel for Applied Data Analysis – a self-paced course: analyze data faster with AI-driven insights, simplify complex datasets, automate tasks and generate actionable reports.', 'Short Courses', 'https://www.teamacademy.net/copilot-for-excel', '$99', null, 'LMS: 18 lessons
Module 2: Excel Essentials with Copilot
Module 3: Data Analysis & Visualization
Module 4: Predictive Analytics
Module 5: Risk Management
Module 6: Advanced Insights', 'www.teamacademy.net', 'https://www.teamacademy.net/short-course', '2026-12-08', array['Delivery: self-paced (per product page)', 'Module 1 not shown on the page']::text[]),
  ('course', 'Primavera P6 Certification', 'Instructor-led professional training on Primavera P6 V29 for professionals in project management planning and governance. Participants receive a Primavera P6 Completion Certificate.', 'Project Management', 'https://www.teamacademy.net/primavera-p6-project-professional-training-and-certification', '$495', null, 'LMS: 42 lessons
PLANNING & SCHEDULING BEST PRACTICES AND FRAMEWORK
PLANNING ENGINEERING - THEORETICAL FRAMEWORK
PRIMAVERA PRACTICAL TRAINING', 'www.teamacademy.net', 'https://www.teamacademy.net/management', '2026-12-08', array['Also listed under: Most Popular', 'Page shows ''120 Days'' – check whether this is course length or access period', 'Similar product: ''Primavera P6 - Project Planning & Controls'' (/primavera-p6-training-program) – possible duplicate']::text[]),
  ('course', 'Certified Gen AI Business Practitioner', 'Practical skills to leverage AI for business strategy, process optimization, productivity and data-driven decision-making across operations, marketing, finance and customer experience; a strong foundation in Generative AI concepts, tools and use cases.', 'Speciality Program', 'https://www.teamacademy.net/artificial-intelligence', '$1,648', null, 'LMS: 154 lessons
Prompt Playbook
Module 1: Prompt Engineering for Business Users
Module 2 - Advanced Prompting Techniques
Module 3 - Gen AI Analytics for Managers
Module 4 - Risk Assessment, Governance & Documentation with Gen AI
Module 5 - Conversational AI Bot Development
Module 6 - Business Process Automation using Open AI
Module 7 - AI Product Engineering & LLM Pricing Models
Module 8 - AI for Professional Communication & Personal Branding
AI Application by Case Study', 'www.teamacademy.net', 'https://www.teamacademy.net/speciality-training-program', '2026-12-08', array['Product page headline says ''Microsoft Certified AI Business Practitioner'' – confirm the correct name']::text[]),
  ('course', 'Generative AI For CXOs & Business Leaders', 'Executive-focused program to help senior leaders understand, adopt and govern Generative AI for business impact: growth, efficiency and innovation.', 'Speciality Program', 'https://www.teamacademy.net/generative-ai-for-cxos-business-leaders', '$1,650.82', null, 'LMS: 36 lessons
Module 1: Generative AI Fundamentals for Business Leaders
Module 2: Strategic Use Cases of Generative AI Across the Enterprise
Module 3: AI-Driven Decision-Making & Executive Insights
Module 4: AI Strategy, Investment & Value Realization
Module 5: AI Governance, Ethics & Risk Management
Module 6: Leading AI-Enabled Organizational Change
Module 7: Executive Capstone & Certification', 'www.teamacademy.net', 'https://www.teamacademy.net/speciality-training-program', '2026-12-08', array[]::text[]),
  ('course', 'Generative AI For Marketing & Sales', 'Hands-on program for professionals responsible for customer acquisition, engagement, conversion and growth: AI-powered marketing intelligence and sales enablement.', 'Speciality Program', 'https://www.teamacademy.net/generative-ai-for-marketing-sales', '$770.38', null, 'LMS: 34 lessons
Module 1: Marketing & Sales Foundations & the Role of Generative AI
Module 2: AI-Assisted Customer Research & Insights
Module 3: AI for Content Creation & Campaign Planning
Module 4: Lead Generation, Qualification & Sales Enablement
Module 5: Forecasting, Performance & Revenue Insights with AI
Module 6: AI-Powered Reporting & Executive Communication
Module 7: Capstone AI Marketing & Sales Project & Certification', 'www.teamacademy.net', 'https://www.teamacademy.net/speciality-training-program', '2026-12-08', array[]::text[]),
  ('course', 'Generative AI For Risk Management Professionals', 'Hands-on program that equips professionals with AI-driven risk management skills: using Generative AI for smarter risk analysis, proactive insights and better decision-making.', 'Speciality Program', 'https://www.teamacademy.net/generative-ai-for-risk-management-professionals', '$770.38', null, 'LMS: 37 lessons', 'www.teamacademy.net', 'https://www.teamacademy.net/speciality-training-program', '2026-12-08', array[]::text[]),
  ('course', 'ISO 31000 Enterprise Risk Management', 'International guidelines for managing all types of risk across organizations: integrating risk management into culture and structures, tailoring frameworks, continuous improvement and leadership commitment.', 'Speciality Program', 'https://www.teamacademy.net/iso-31000-erm', '$2,033', null, 'LMS: 1 lesson', 'www.teamacademy.net', 'https://www.teamacademy.net/speciality-training-program', '2026-12-08', array[]::text[]),
  ('course', 'Microsoft Fabric - Data Engineering & Analytics Professional', 'All-in-one data analytics platform training: data storage, integration, governance and visualization with OneLake, Data Factory and Dataflows Gen2.', 'Speciality Program', 'https://www.teamacademy.net/microsoft-fabric-data-engineering-analytics-professional', '$1,634.91', null, 'Get started with Microsoft Fabric
Ingest Data with Microsoft Fabric
Implement a Data Warehouse with Microsoft Fabric
Implement a Lakehouse with Microsoft Fabric
Work with Semantic Models in Microsoft Fabric
Implement Real-Time Intelligence with Microsoft Fabric
Administer and Govern Microsoft Fabric
Manage & Monitor Microsoft Fabric Environment', 'www.teamacademy.net', 'https://www.teamacademy.net/speciality-training-program', '2026-12-08', array['Also featured on the homepage (Speciality programs)']::text[]),
  ('course', 'Microsoft Project Certification', 'Microsoft Project – Corporate Project Management Program: instructor-led training to plan, track and control projects with Microsoft Project (planning, scheduling, resources, cost tracking, reporting).', 'Speciality Program', 'https://www.teamacademy.net/microsoft-project-certification', '$6,073', null, 'LMS: 27 lessons
Module 1: Project Management Fundamentals & Microsoft Project Overview
Module 2: Project Setup & Planning
Module 3: Resource Planning & Cost Management
Module 5: Reporting & Stakeholder Communication
Module 6: Advanced Microsoft Project Features
Module 7: Certification & Corporate Readiness', 'www.teamacademy.net', 'https://www.teamacademy.net/speciality-training-program', '2026-12-08', array['Name says ''Certification'' but the description is a corporate training course – check classification', 'Module 4 not shown on the page']::text[]),
  ('course', 'Microsoft Project Server - EPPM', 'Microsoft Project Online – Enterprise Project & Portfolio Management: corporate instructor-led training to manage projects and portfolios at scale with enterprise-wide visibility and governance.', 'Speciality Program', 'https://www.teamacademy.net/microsoft-project-server-eppm', '$7,115', null, 'Module 1: Enterprise Project & Portfolio Management Concepts
Module 2: Microsoft Project Online Architecture
Module 3: Enterprise Project Configuration
Module 4: Resource & Capacity Management
Module 5: Portfolio Management & Strategic Alignment
Module 6: Reporting & Executive Dashboards
Module 7: Governance, Controls & Best Practices
Module 8: Certification & Enterprise Readiness', 'www.teamacademy.net', 'https://www.teamacademy.net/speciality-training-program', '2026-12-08', array[]::text[]),
  ('course', 'Microsoft SharePoint Administration', 'Live, instructor-led corporate course in SharePoint Online administration and governance: sites, permissions, document libraries, security and governance.', 'Speciality Program', 'https://www.teamacademy.net/microsoft-sharepoint-administration', '$1,632.63', null, 'Module 1: Introduction to Office 365 and SharePoint
Module 2: SharePoint Sites & Navigation
Module 3: Document Libraries
Module 4: Migrating data
Module 5: Web Parts, Web Apps & Lists
Module 6: Custom Lists & Templates
Module 7: Security & Permissions', 'www.teamacademy.net', 'https://www.teamacademy.net/speciality-training-program', '2026-12-08', array['Page names exam: Microsoft 365 Certified: Teams Administrator Associate (MS-700) – check this is the intended exam']::text[]),
  ('course', 'Power BI For CXOs & Business Leaders', 'Hands-on Power BI program for senior leaders: interactive, real-time dashboards for strategy, growth and governance decisions.', 'Speciality Program', 'https://www.teamacademy.net/power-bi-for-cxos-business-leaders', '$1,650.82', null, 'LMS: 36 lessons
Module 1: Executive Data Foundations & Business KPIs
Module 2: Power BI Fundamentals for Executives
Module 3: Financial & Performance Analytics for CXOs
Module 4: Operations, Sales & Customer Analytics
Module 5: Risk, Governance & Strategic Insights
Module 6: Executive Decision-Making & Insight Consumption
Module 7: Capstone Executive Dashboard Review & Certification', 'www.teamacademy.net', 'https://www.teamacademy.net/speciality-training-program', '2026-12-08', array[]::text[]),
  ('course', 'Presentation Techniques using Prezi & AI Tools', 'Hands-on presentation skills program: storytelling, audience engagement and dynamic, visually engaging presentations with Prezi and AI tools.', 'Speciality Program', 'https://www.teamacademy.net/presentation-techniques-using-prezi-ai-tools', '$220.11', null, 'LMS: 37 lessons
Module 1: Presentation Foundations & Communication Structure
Module 2: Visual Storytelling with Prezi
Module 3: Content Design & Slide Creativity
Module 4: AI Tools for Presentation Creation
Module 5: Delivery Skills & Audience Engagement
Module 6: Real-World Presentation Scenarios
Module 7: Capstone Presentation Project & Certification', 'www.teamacademy.net', 'https://www.teamacademy.net/speciality-training-program', '2026-12-08', array[]::text[]),
  ('course', 'Primavera P6 - Project Planning & Controls', 'Oracle Primavera – Project Planning & Controls corporate training: resource-loaded schedules, baselines, progress tracking and performance dashboards.', 'Speciality Program', 'https://www.teamacademy.net/primavera-p6-training-program', '$6,098', null, null, 'www.teamacademy.net', 'https://www.teamacademy.net/speciality-training-program', '2026-12-08', array['Price taken from the Speciality Program listing (not shown on the product page)', 'Page names exam: Oracle Primavera P6 Professional (OCP)', 'Similar product: ''Primavera P6 Certification'' – possible duplicate']::text[]),
  ('course', 'Certified Data Scientist - Machine Learning with NumPy, Pandas, Scikit & SQL', 'Principles of machine learning, data analytics and predictive modelling with practical work in NumPy, Pandas, Scikit-learn and SQL.', 'Speciality programs (homepage)', 'https://www.teamacademy.net/certified-data-scientist-machine-learning-with-numpy-panda-scikit-sql', '$960', null, null, 'www.teamacademy.net', 'https://www.teamacademy.net/', '2026-12-08', array['Only found on the homepage, not on the Speciality Program page', 'Website issue: this page''s meta description is copied from Python Programming']::text[]),
  ('course', 'Research Methodology & Academic Writing', 'Instructor-led research training covering the whole research process from conceptualization to publication: methodologies, data collection and communication of findings.', 'Not on any listing page (found in sitemap)', 'https://www.teamacademy.net/research-methodology-and-academic-writing', '$960', null, 'LMS: 21 lessons', 'www.teamacademy.net', 'https://www.teamacademy.net/sitemap.xml', '2026-12-08', array['Not linked from any listing page – confirm it is still on sale', 'Page shows ''120 Days'' – check whether this is course length or access period']::text[]),
  ('course', 'Power BI - Business and Data Analyst Training Program', 'Same content as Microsoft Power BI (instructor-led, 7 case studies, PL-300 preparation).', 'Not on any listing page (found in sitemap)', 'https://www.teamacademy.net/power-bi-business-and-data-analyst-training-program', '$495', null, null, 'www.teamacademy.net', 'https://www.teamacademy.net/sitemap.xml', '2026-12-08', array['Possible duplicate of ''Microsoft Power BI'' – reject unless it is a separate product']::text[]),
  ('course', 'Power BI Self Placed Training Program', 'Self-paced e-learning with guided lab exercises and dedicated Fabric account access: 60 lessons, 36 hours, 20+ business case studies, based on Microsoft PL-300 best practices.', 'Not on any listing page (found in sitemap)', 'https://www.teamacademy.net/power-bi-self-placed-training-program', '$299', '36 hours (60 lessons)', 'Power Query - Shaping your Enterprise Data
Data Modelling & Relationships between entities
DAX & KPIs
Effective Story telling with Power BI Reports & Dashboards
Collaborate & Communicate with Fabric Online
Power Platforms Fundamentals & Integration with Power BI
Certification
Case Study', 'www.teamacademy.net', 'https://www.teamacademy.net/sitemap.xml', '2026-12-08', array['Not linked from any listing page', 'Page header also says ''Free E Learning Course'' while showing $299 – confirm price']::text[]),
  ('course', 'Power BI For Project Management Planning & Governance', 'Hands-on Power BI program for project managers and PMO professionals: interactive dashboards for project planning, monitoring and governance.', 'Master Program page (/master-program)', 'https://www.teamacademy.net/power-bi-for-project-management-planning-governance', '$770.38', null, 'LMS: 14 lessons', 'www.teamacademy.net', 'https://www.teamacademy.net/master-program', '2026-12-08', array['Listed on the /master-program page but shown as a single Course (14 lessons) – choose Courses or Master Programs']::text[]),
  ('certification', 'PMP Exam Preparation', 'PMP Exam Preparation Training Program for the Project Management Professional (PMP)® certification from the Project Management Institute (PMI). Instructors are PMI Authorized Training Partner instructors.', 'Instructor Led Programs (Courses)', 'https://www.teamacademy.net/pmp-certification-project-management-professional-exam', '$495', '45 hours', 'LMS: 146 lessons
Introduction to PMP
Business Environment
Start the Project
Plan the Project
Lead the Project
Support Team Performance
Close the Project
PMP Most Important Questions with Explanation
Mock Tests
PMI Special Videos', 'www.teamacademy.net', 'https://www.teamacademy.net/instructorledprograms', '2026-12-08', array['Listed under Courses and Project Management on the website – classified here as exam-prep for an external credential (PMP®)']::text[]),
  ('certification', 'CPHQ Exam Preparation', 'CPHQ Exam Preparation – Instructor Led Training Program: quality management and performance improvement strategies in healthcare. Includes case studies & CPD accredited certification.', 'Instructor Led Programs (Courses)', 'https://www.teamacademy.net/certified-professional-in-healthcare-quality', '$1,100', null, 'LMS: 125 lessons
Recorded Sessions
Reference materials
Mock Tests', 'www.teamacademy.net', 'https://www.teamacademy.net/instructorledprograms', '2026-12-08', array['Listed under Courses and Health Care on the website – classified here as exam-prep for an external credential (CPHQ)']::text[]),
  ('certification', 'Microsoft Office Specialist', 'Word, Excel, PowerPoint and other key applications. Participants may opt to pursue the Microsoft Office Specialist (MOS) certification.', 'Instructor Led Programs (Courses)', 'https://www.teamacademy.net/microsoft-office-specialist', '$100', null, 'LMS: 2 lessons', 'www.teamacademy.net', 'https://www.teamacademy.net/instructorledprograms', '2026-12-08', array['Listed under Courses, Microsoft Certifications and Most Popular', 'Price differs: $400 on the Courses page, $100 on the product page']::text[]),
  ('certification', 'ITIL® 4 Foundation', 'ITIL Foundation corporate training: modern IT service management best practices, guiding principles and frameworks.', 'Speciality Program', 'https://www.teamacademy.net/itil-information-technology-infrastructure-library-itil-exam-preparation', '$819.79', null, 'Course Materials
Module 1 - Introduction
Module 2 - Key Concepts of Service Management
Module 3 - Key Concepts of ITIL 4
Module 4 - Guiding Principles
Module 5 - Management Practices
Mock Tests', 'www.teamacademy.net', 'https://www.teamacademy.net/speciality-training-program', '2026-12-08', array['Also on the homepage Courses list as ''ITIL V4 Foundations''']::text[]),
  ('certification', 'PMI-RMP® – Risk Management Professional', 'Corporate instructor-led training to identify, analyze and manage project risks using PMI standards: risk planning, qualitative and quantitative analysis, mitigation.', 'Speciality Program', 'https://www.teamacademy.net/risk-management-professionals', '$396.23', '45 hours', null, 'www.teamacademy.net', 'https://www.teamacademy.net/speciality-training-program', '2026-12-08', array[]::text[]),
  ('certification', 'Program Management Professional (PgMP)®', 'PMI PgMP® certification program for experienced professionals managing multiple related projects aligned to strategic objectives.', 'Speciality Program', 'https://www.teamacademy.net/pgmp', '$1,230', null, 'LMS: 18 lessons
Reference materials
Videos
Presentations', 'www.teamacademy.net', 'https://www.teamacademy.net/speciality-training-program', '2026-12-08', array[]::text[]),
  ('certification', 'CISSP – Certified Information Systems Security Professional', 'Vendor-neutral cybersecurity credential preparation: design, implement and manage a best-in-class cybersecurity program.', 'Not on any listing page (found in sitemap)', 'https://www.teamacademy.net/cissp', '$495', null, 'Module 1 - Security and Risk Management
Module 2 - Asset Security
Module 3 - Security Architecture and Engineering
Module 4 - Communication and Network Security
Module 5 - Identity and Access Management
Module 6 - Security Assessment and Testing
Module 7 - Security Operations
Module 8 - Software Development Security', 'www.teamacademy.net', 'https://www.teamacademy.net/sitemap.xml', '2026-12-08', array['Not linked from any listing page – confirm it is still on sale', '''3 hours'' on the page looks like the exam duration, so duration was left blank']::text[]),
  ('master_program', 'Microsoft PowerBI + Copilot', 'Master Program integrating Microsoft Power BI for advanced data visualization with Microsoft Copilot to simplify analysis, automate reporting and accelerate decisions.', 'Master Programs', 'https://www.teamacademy.net/ai-microsoft-power-bi', '$625.84', null, 'Microsoft Power BI
Microsoft Copilot', 'www.teamacademy.net', 'https://www.teamacademy.net/masterprogram', '2026-12-08', array['Page shows ''120 days'' – check whether this is course length or access period', 'Components inferred from the program name']::text[]),
  ('master_program', 'Microsoft Excel + Power BI', 'Essential Excel skills combined with Business Intelligence tools: organize, visualize and interpret data through interactive dashboards and reports.', 'Master Programs', 'https://www.teamacademy.net/excel-powerbi', '$625.84', null, 'Bundle: 2 items
Advanced Excel
Microsoft Power BI', 'www.teamacademy.net', 'https://www.teamacademy.net/masterprogram', '2026-12-08', array['Components inferred from the program name']::text[]),
  ('master_program', 'Project Management + Microsoft Copilot', 'Combines PMP methodologies with AI: predictive analytics, risk forecasting, automated reporting and intelligent decision support for project managers.', 'Master Programs', 'https://www.teamacademy.net/pmp-ai', '$625.84', null, 'Bundle: 2 items
PMP Exam Preparation
Microsoft Copilot', 'www.teamacademy.net', 'https://www.teamacademy.net/masterprogram', '2026-12-08', array['Page shows ''120 days'' – check whether this is course length or access period', 'Website issue: product page meta description is copied from the Power BI + AI program', 'Components inferred from the program name']::text[]),
  ('master_program', 'Project Management + Microsoft Power BI', 'Integrates Microsoft Power BI with PMP methodologies to track, analyze and visualize project data with real-time dashboards and performance analytics.', 'Master Programs', 'https://www.teamacademy.net/project-management-professionals-pmp-microsoft-power-bi', '$625.84', null, 'Bundle: 2 items
PMP Exam Preparation
Microsoft Power BI', 'www.teamacademy.net', 'https://www.teamacademy.net/masterprogram', '2026-12-08', array['Page shows ''120 days'' – check whether this is course length or access period', 'Components inferred from the program name']::text[]),
  ('master_program', 'CPHQ Exam Prep + Microsoft Power BI', 'Combines Business Intelligence with the expertise required for the Certified Professional in Healthcare Quality (CPHQ) credential.', 'Master Programs', 'https://www.teamacademy.net/cphq-bi', '$925.15', null, 'Bundle: 2 items
CPHQ Exam Preparation
Microsoft Power BI', 'www.teamacademy.net', 'https://www.teamacademy.net/masterprogram', '2026-12-08', array['Page shows ''120 days'' – check whether this is course length or access period', 'Website issue: listing and meta descriptions talk about AI + Power BI, not CPHQ', 'Components inferred from the program name']::text[]),
  ('master_program', 'CPHQ + Microsoft Copilot', 'Prepares healthcare professionals in quality management (CPHQ framework) and AI-powered efficiency with Microsoft Copilot.', 'Master Programs', 'https://www.teamacademy.net/cphq-ai', '$925.15', null, 'Bundle: 2 items
CPHQ Exam Preparation
Microsoft Copilot', 'www.teamacademy.net', 'https://www.teamacademy.net/masterprogram', '2026-12-08', array['Price taken from the Master Programs listing (not shown on the product page)', 'Page shows ''120 days'' – check whether this is course length or access period']::text[]),
  ('master_program', 'CPHQ + Project Management', 'CPHQ credentials with PMP methodologies for healthcare leaders: plan, manage and deliver quality-improvement initiatives.', 'Master Programs', 'https://www.teamacademy.net/certified-professional-in-healthcare-quality-project-management-professionals', '$925.15', null, 'Bundle: 2 items
CPHQ Exam Preparation
PMP Exam Preparation', 'www.teamacademy.net', 'https://www.teamacademy.net/masterprogram', '2026-12-08', array['Price taken from the Master Programs listing (not shown on the product page)', 'Page shows ''120 days'' – check whether this is course length or access period']::text[]),
  ('master_program', 'Python + Microsoft Copilot', 'Python for data analysis, scripting and process automation, with Microsoft Copilot to accelerate development and improve code accuracy.', 'Master Programs', 'https://www.teamacademy.net/python-ai', '$925.15', null, 'Bundle: 2 items
Python Programming
Microsoft Copilot', 'www.teamacademy.net', 'https://www.teamacademy.net/masterprogram', '2026-12-08', array['Product page headline: ''Certified Professionals in Python programming & Artificial Intelligence''']::text[]),
  ('master_program', 'Python + Microsoft Excel', 'Combines the simplicity of spreadsheets with the power of programming for automation, efficiency and insight generation.', 'Master Programs', 'https://www.teamacademy.net/python-microsoft-excel', '$925.15', null, 'Bundle: 2 items
Python Programming
Advanced Excel', 'www.teamacademy.net', 'https://www.teamacademy.net/masterprogram', '2026-12-08', array['Components inferred from the program name']::text[]),
  ('master_program', 'Python Programming + Microsoft Power BI', 'Python for data collection, cleaning, transformation and statistical analysis, paired with Power BI dashboards for data-driven decisions.', 'Master Programs', 'https://www.teamacademy.net/certified-professionals-in-python-programming-data-analytics', '$925.15', '50 hours of live training (as shown on page)', 'Bundle: 2 items
Python Programming
Microsoft Power BI', 'www.teamacademy.net', 'https://www.teamacademy.net/masterprogram', '2026-12-08', array['Also listed under: Tech Programs, Microsoft Certifications']::text[]),
  ('master_program', 'My SQL + Microsoft Power BI', 'Bridges raw database data and business insight: extract, transform and visualize MySQL data with Power BI.', 'Master Programs', 'https://www.teamacademy.net/my-sql-power-bi', '$625.84', null, 'Database Administrator with MySQL
Microsoft Power BI', 'www.teamacademy.net', 'https://www.teamacademy.net/masterprogram', '2026-12-08', array['Components inferred from the program name']::text[]),
  ('master_program', 'Gen AI Project Management', 'Integrates PMP® project management principles with Generative AI across planning, scheduling, governance, monitoring and risk management. Includes case studies, 24 PDUs & CPD accredited certification.', 'Master Program page (/master-program)', 'https://www.teamacademy.net/genaiprojectmanagement', '$1,648', null, 'Understand & Design the Gen AI – PMP Framework
Prompt Engineering for Project Management
Advanced Gen AI Prompting Techniques for Project Management
Gen AI for Project Management Lifecycle
AI for Project Governance, Prediction, and Analysis
Gen AI Toolkits for Project Managers
Case Studies Overview', 'www.teamacademy.net', 'https://www.teamacademy.net/master-program', '2026-12-08', array['Also shown under Speciality programs on the homepage – choose Courses or Master Programs', 'Not on the main /masterprogram page']::text[])
) as v(t, name, description, category, url, price, duration, modules, site, src, researched, flags)
where not exists (select 1 from public.catalogue_candidates c where lower(c.product_url) = lower(v.url));

-- Not imported (for your information):
--  * Exam Simulators: No exam simulator product is published on the public website. 'Exam Labs' (header link teamacademy.click/exams and footer link) opens the TalentLMS login at https://teamacademy.talentlms.com/ – content is behind a login. Mock tests appear only as components inside PMP, CPHQ, ITIL, Power BI and Python products. The Exam Simulators tracker therefore starts empty; add simulators manually.
--  * Broken/unsafe storefront links: The TalentLMS login page menu links to myteamacademy.com (Courses, Master Programs, Products, Services). That domain now shows an unrelated site ('Calculating Infinity' blog) and the collection pages return 404. Recommend removing these links from TalentLMS.
--  * Consulting services (not training): Microsoft Power Apps Development Service (/microsoft-power-apps), Microsoft Fabric Data Warehousing implementation service (/microsoft-fabric-datawarehousing), Microsoft Project Server Online EPPM implementation (/microsoft-project-server-online-eppm), plus other service pages – these are Team Solutions services and were left out.
--  * Free e-learning / demo pages: Free lead-magnet pages (e.g. /powerbifreeelearning, /aifreeelearning, /genaipmpfreeelearning, /free-e-learning-genaibp, /power-bi-free-demo-class, /free-power-bi-overview-training-program, /free-ebook-copilot) were not treated as products.
--  * Regional landing pages: Country pages for AI and Power BI training (Saudi Arabia, Singapore, Malaysia, Bahrain, Philippines, Turkey, UAE) are marketing variants of existing courses, not separate products.
--  * Digital downloads: Power BI Finance Dashboard (/power-bi-finance-dashboard, 3 files) and Project Management templates/dashboards pages – not training products. The Project Management downloads page still contains placeholder 'Lorem ipsum' text.
--  * Placeholder pages: /exam-application-services shows placeholder 'Lorem ipsum' text; /risk-management and /exam-services are empty.
--  * Microsoft Certifications category: Category page /microsoft-certifications groups Advanced Excel, Microsoft Office Specialist, Microsoft Power BI and Python + Power BI. It is a category, not a product; the products are flagged individually.
