-- ============================================================================
-- YASHWANT SINGH PORTFOLIO — INITIAL SEED DATA (IDEMPOTENT)
-- ============================================================================
-- Run AFTER supabase/schema.sql in the Supabase SQL Editor.
-- Safe to re-run without duplicating rows.
-- ============================================================================

-- 1. Personal Info (single primary row)
insert into public.personal_info (
  full_name,
  professional_title,
  tagline,
  email,
  phone,
  professional_summary,
  about_intro,
  profile_image_url,
  resume_url,
  github_url,
  linkedin_url,
  is_primary,
  is_published
)
values (
  'Yashwant Singh',
  'Data Science Student | AI/ML Enthusiast | Python Developer',
  'Turning Data into Insights and Ideas into Intelligent Solutions.',
  'Yashwant.singh.btech@gmail.com',
  '72222968335',
  'B.Tech Data Science student with a strong foundation in Python, SQL, Machine Learning, and Data Analysis. Hands-on experience in AI/ML, Power BI, MongoDB, and Google Cloud through projects and technical programs. Seeking opportunities to apply data-driven problem-solving skills to real-world challenges.',
  'I focus on combining structured computer science fundamentals with practical data workflows—from querying relational and NoSQL databases to building analytical dashboards, machine learning pipelines, and cloud-based solutions.',
  'assets/profile.jpg',
  'assets/resume.pdf',
  'https://github.com/Yashwant-singh-btech',
  'https://www.linkedin.com/in/yashwant-singh-btech',
  true,
  true
)
on conflict (is_primary) where is_primary = true do nothing;

-- 2. Education
insert into public.education (
  degree,
  institution,
  specialization,
  start_year,
  end_year,
  cgpa,
  percentage,
  coursework,
  display_order,
  is_published
)
select
  'B.Tech',
  'Oriental College of Technology, Bhopal',
  'Data Science',
  2024,
  2028,
  8.41,
  null,
  array['Python', 'SQL', 'Machine Learning', 'DSA', 'OOP', 'Data Analysis'],
  1,
  true
where not exists (
  select 1 from public.education
  where degree = 'B.Tech'
    and institution = 'Oriental College of Technology, Bhopal'
    and start_year = 2024
);

insert into public.education (
  degree,
  institution,
  specialization,
  start_year,
  end_year,
  cgpa,
  percentage,
  coursework,
  display_order,
  is_published
)
select
  'Class XII',
  'Umadutta Smariti H.S. School',
  'PCM',
  2021,
  2023,
  null,
  86.00,
  array['Physics', 'Chemistry', 'Mathematics'],
  2,
  true
where not exists (
  select 1 from public.education
  where degree = 'Class XII'
    and institution = 'Umadutta Smariti H.S. School'
    and start_year = 2021
);

-- 3. Skill Categories
insert into public.skill_categories (name, kicker, display_order)
values
  ('Programming Languages', 'Languages', 1),
  ('Core Computer Science', 'Foundations', 2),
  ('Data Science', 'Analysis Stack', 3),
  ('Machine Learning', 'Modeling', 4),
  ('Databases', 'Storage', 5),
  ('Data Visualization', 'BI & Reporting', 6),
  ('Cloud', 'Infrastructure', 7),
  ('Development Tools', 'Workflow', 8)
on conflict (name) do nothing;

-- 4. Skills (mapped cleanly to skill_categories)
with skill_seed (category, skill_name, display_order) as (
  values
    ('Programming Languages', 'Python', 1),
    ('Programming Languages', 'SQL', 2),
    ('Core Computer Science', 'Data Structures and Algorithms', 3),
    ('Core Computer Science', 'Object-Oriented Programming', 4),
    ('Data Science', 'NumPy', 5),
    ('Data Science', 'Pandas', 6),
    ('Data Science', 'Matplotlib', 7),
    ('Data Science', 'Seaborn', 8),
    ('Machine Learning', 'Scikit-learn', 9),
    ('Machine Learning', 'Machine Learning', 10),
    ('Databases', 'MySQL', 11),
    ('Databases', 'MongoDB', 12),
    ('Data Visualization', 'Power BI', 13),
    ('Cloud', 'Google Cloud Platform (GCP)', 14),
    ('Development Tools', 'GitHub', 15),
    ('Development Tools', 'Jupyter Notebook', 16),
    ('Development Tools', 'Google Colab', 17)
)
insert into public.skills (category_id, category, skill_name, display_order, is_published)
select sc.id, ss.category, ss.skill_name, ss.display_order, true
from skill_seed ss
left join public.skill_categories sc on sc.name = ss.category
on conflict (category, skill_name) do nothing;

-- 5. Projects
insert into public.projects (
  project_name,
  description,
  highlights,
  technologies,
  project_image_url,
  github_url,
  live_demo_url,
  disclaimer,
  featured,
  display_order,
  is_published
)
values
  (
    'AI-Based Real-Time Stress & Trauma Assessment',
    'Developed an AI-assisted screening concept to analyze voice and text for stress and trauma indicators.',
    array[
      'Applied NLP and speech-analysis techniques to identify patterns associated with emotional distress.',
      'Designed a Stress Vulnerability Index (SVI).',
      'Categorized cases into Low, Moderate, High, and Critical risk levels.',
      'Designed the system for integration with digital and voice-based grievance-support platforms.'
    ],
    array['Python', 'NLP', 'Machine Learning'],
    '',
    '',
    '',
    'AI-assisted screening concept only — not a clinically validated diagnostic tool.',
    true,
    1,
    true
  ),
  (
    'Power BI Data Analytics Project',
    'Built interactive dashboards and transformed real-world datasets to support analytical decision-making.',
    array[
      'Developed interactive dashboards and reports using Power BI.',
      'Cleaned and transformed datasets.',
      'Created visualizations to communicate data-driven insights.',
      'Worked with real-world datasets for analytical decision-making.'
    ],
    array['Power BI', 'Data Cleaning', 'Analytics'],
    '',
    '',
    '',
    '',
    false,
    2,
    true
  ),
  (
    'MongoDB Project / Internship',
    'Applied NoSQL database concepts using MongoDB for storing, querying, and managing application data.',
    array[
      'Worked with MongoDB for storing and managing data.',
      'Performed database operations and queries on collections.',
      'Applied NoSQL database concepts.',
      'Gained practical experience in database management and data handling.'
    ],
    array['MongoDB', 'NoSQL', 'Queries'],
    '',
    '',
    '',
    '',
    false,
    3,
    true
  )
on conflict (project_name) do nothing;

-- 6. Relational Join: project_skills
insert into public.project_skills (project_id, skill_id)
select p.id, s.id
from public.projects p
join public.skills s on (
  (p.project_name = 'AI-Based Real-Time Stress & Trauma Assessment' and s.skill_name in ('Python', 'Machine Learning'))
  or (p.project_name = 'Power BI Data Analytics Project' and s.skill_name = 'Power BI')
  or (p.project_name = 'MongoDB Project / Internship' and s.skill_name = 'MongoDB')
)
on conflict do nothing;

-- 7. Experience
insert into public.experience (
  organization,
  position,
  description,
  highlights,
  start_date,
  end_date,
  display_order,
  is_published
)
values
  (
    'Google Cloud Arcade',
    'Participant',
    'Hands-on Google Cloud labs and technical learning program.',
    array[
      'Completed hands-on Google Cloud labs and technical learning activities.',
      'Gained practical exposure to cloud computing and Google Cloud services.'
    ],
    '2026',
    '2026',
    1,
    true
  ),
  (
    'Google Cloud Facilitator Program',
    'Program Participant',
    'Participated in cloud learning and hands-on technical activities.',
    array[
      'Participated in cloud learning and hands-on technical activities.',
      'Supported/promoted participation in Google Cloud learning initiatives.'
    ],
    '2026',
    '2026',
    2,
    true
  ),
  (
    'Power BI Data Analytics Project',
    'Data Analytics Project',
    'Developed interactive dashboards and transformed real-world datasets for analytical decision-making.',
    array[
      'Developed interactive dashboards and reports using Power BI.',
      'Cleaned and transformed datasets for analysis and visualization.',
      'Created visualizations to communicate data-driven insights.',
      'Worked with real-world datasets to support analytical decision-making.'
    ],
    '',
    '',
    3,
    true
  ),
  (
    'MongoDB Project / Internship',
    'Database Project / Internship',
    'Applied NoSQL database concepts using MongoDB for storing and managing data.',
    array[
      'Worked with MongoDB for storing and managing data.',
      'Performed database operations and queries on collections.',
      'Applied NoSQL database concepts to practical tasks.',
      'Gained hands-on experience in database management and data handling.'
    ],
    '',
    '',
    4,
    true
  )
on conflict (organization, position, start_date) do nothing;

-- 8. Certifications
insert into public.certifications (
  certification_name,
  issuing_organization,
  certificate_url,
  issue_date,
  display_order,
  is_published
)
values
  ('AI Essentials', 'Coursera', '', '', 1, true),
  ('Prompt Essentials', 'Coursera', '', '', 2, true),
  ('Programming in C++ / Object-Oriented Programming', 'NPTEL', '', '', 3, true),
  ('Python for Data Science', 'NPTEL', '', '', 4, true),
  ('Machine Learning', 'NPTEL', '', '', 5, true),
  ('Foundation of Programming with Python', 'EXCELR', '', '', 6, true),
  ('Power BI Workshop', 'Coding Thinkers', '', '', 7, true),
  ('TCS iON Career Edge – Young Professional', 'TCS iON', '', '', 8, true),
  ('Google Cloud Arcade', 'Google Cloud', '', '', 9, true)
on conflict (certification_name, issuing_organization) do nothing;
