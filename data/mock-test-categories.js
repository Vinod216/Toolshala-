window.mockTestData = (() => {
  const createExam = (slug, title, category, difficulty = 'Intermediate', duration = 60, questions = 50) => ({
    slug,
    title,
    category,
    description: `${title} focused MCQ practice for ${category.toLowerCase()}.`,
    practiceIntro: `Build confidence in ${title} with targeted topic-wise and full-length sets.`,
    difficulty,
    questionsCount: questions,
    duration: `${duration} min`,
    ctaText: 'Explore Exam'
  });

  const exams = {
    bstc: createExam('bstc', 'BSTC', 'Teaching Exams', 'Beginner', 180, 200),
    ptet: createExam('ptet', 'PTET', 'Teaching Exams', 'Intermediate', 180, 200),
    reet: {
      ...createExam('reet', 'REET', 'Teaching Exams', 'Intermediate', 150, 150),
      description: 'REET Level 1 and Level 2 full-length mock tests with Child Development & Pedagogy, Language, Mathematics, EVS, Science and Social Studies practice.',
      practiceIntro: 'Attempt REET full-length mock tests with 150 questions and a 150-minute timer to build exam speed, section balance, and confidence.'
    },
    ctet: {
      ...createExam('ctet', 'CTET', 'Teaching Exams', 'Intermediate', 150, 150),
      description: 'CTET Paper 1 and Paper 2 full-length mock tests with 150 questions and a 150-minute timer covering Child Development, Languages, Mathematics, EVS, Science & Social Studies.',
      practiceIntro: 'Attempt CTET full-length mock tests with 150 questions and a 150-minute timer for Paper 1 and Paper 2 readiness.'
    },
    '3rd-grade': {
      ...createExam('3rd-grade', '3rd Grade', 'Teaching Exams', 'Intermediate', 150, 150),
      description: '3rd Grade full-length mock tests with 150 questions and a 150-minute timer, aligned to the updated REET Mains Level 1 exam pattern.',
      practiceIntro: 'Attempt 3rd Grade full-length mock tests with 150 questions and a 150-minute timer to build speed, accuracy, and exam confidence.'
    },
    '2nd-grade': {
      ...createExam('2nd-grade', '2nd Grade', 'Teaching Exams', 'Advanced', 120, 100),
      description: 'RPSC 2nd Grade (Senior Teacher) Paper-I full-length mock tests with 100 questions and a 120-minute timer covering Rajasthan GK, Current Affairs, India/World GK & Educational Psychology.',
      practiceIntro: 'Attempt 2nd Grade Paper-I mock tests with 100 questions and a 120-minute timer for RPSC Senior Teacher preparation.'
    },
    '1st-grade': {
      ...createExam('1st-grade', '1st Grade', 'Teaching Exams', 'Advanced', 90, 75),
      description: 'RPSC 1st Grade (School Lecturer) Paper-I mock tests with 75 questions and a 90-minute timer covering History, Mental Ability, Maths, Hindi-English, Current Affairs, Science, Polity, Geography & Educational Management.',
      practiceIntro: 'Attempt 1st Grade Paper-I mock tests with 75 questions and a 90-minute timer for RPSC School Lecturer preparation.'
    },
    kvs: {
      ...createExam('kvs', 'KVS PRT', 'Teaching Exams', 'Intermediate', 120, 100),
      description: 'KVS PRT Tier-1 mock tests with 100 questions (300 marks) and a 120-minute timer covering General Reasoning, Numeric Ability, Computer Literacy, GK, English & Hindi.',
      practiceIntro: 'Attempt KVS PRT Tier-1 full-length mock tests with 100 questions and a 120-minute timer to qualify for Tier-2.'
    },
    dsssb: {
      ...createExam('dsssb', 'DSSSB PRT', 'Teaching Exams', 'Intermediate', 120, 200),
      description: 'DSSSB PRT (Assistant Teacher Primary) mock tests with 200 questions (200 marks) and a 120-minute timer covering Section A (GA, Reasoning, Arithmetic, Hindi, English) and Section B (Teaching Methodology / NCTE Pedagogy).',
      practiceIntro: 'Attempt DSSSB PRT One-Tier CBT mock tests with 200 questions, 200 marks, and a 120-minute timer (-0.25 negative marking).'
    },
    pti: {
      ...createExam('pti', 'PTI 3rd Grade', 'Teaching Exams', 'Intermediate', 120, 100),
      description: 'Rajasthan PTI 3rd Grade (RSMSSB) mock tests covering Paper-I (100 Qs, 200 Marks: Rajasthan, India & World GK, Educational Psychology) and Paper-II (130 Qs, 260 Marks: Physical Education, Anatomy, Kinesiology, Yoga & Sports) with 1/3 negative marking.',
      practiceIntro: 'Attempt Rajasthan PTI 3rd Grade mock tests aligned with Paper-I (100 Qs, 200 Marks) and Paper-II (130 Qs, 260 Marks) with a 120-minute timer (-1/3rd negative marking).'
    },
    'assistant-professor': {
      ...createExam('assistant-professor', 'Assistant Professor', 'Teaching Exams', 'Advanced', 120, 100),
      description: 'RPSC Assistant Professor (College Education) Paper-III mock tests with 100 questions (50 marks) and a 120-minute timer covering History, Art, Culture, Geography, Polity, Economy and Contemporary Events of Rajasthan.',
      practiceIntro: 'Attempt RPSC Assistant Professor Paper-III (General Studies of Rajasthan) mock tests with 100 questions, 50 marks, and a 120-minute timer (1/3rd negative marking).'
    },
    'ugc-net': {
      ...createExam('ugc-net', 'UGC NET Paper 1', 'Teaching Exams', 'Advanced', 60, 50),
      description: 'UGC NET Paper 1 (Teaching & Research Aptitude) mock tests with 50 questions (100 marks) and a 60-minute timer covering all 10 official units.',
      practiceIntro: 'Attempt UGC NET Paper 1 mock tests with 50 questions and a 60-minute timer for JRF and Assistant Professor readiness.'
    },
    ras: {
      ...createExam('ras', 'RAS', 'Rajasthan Govt Exams', 'Advanced', 180, 150),
      description: 'RPSC RAS (Prelims) mock tests with 150 questions (200 Marks) and a 180-minute timer (1/3rd Negative Marking).',
      practiceIntro: 'Attempt RPSC RAS (Prelims) mock tests with 150 questions, 200 Marks, and a 180-minute timer (1/3rd Negative Marking).'
    },
    'sub-inspector': {
      ...createExam('sub-inspector', 'Sub Inspector', 'Rajasthan Govt Exams', 'Advanced', 120, 100),
      description: 'Rajasthan Police Sub Inspector (RPSC SI) mock tests with 100 questions (200 Marks (Each Paper)) and a 120-minute timer (1/3rd Negative Marking).',
      practiceIntro: 'Attempt Rajasthan Police Sub Inspector (RPSC SI) mock tests with 100 questions, 200 Marks (Each Paper), and a 120-minute timer (1/3rd Negative Marking).'
    },
    constable: {
      ...createExam('constable', 'Constable', 'Rajasthan Govt Exams', 'Intermediate', 120, 150),
      description: 'Rajasthan Police Constable mock tests with 150 questions (150 Marks) and a 120-minute timer (1/4th (0.25) Negative Marking).',
      practiceIntro: 'Attempt Rajasthan Police Constable mock tests with 150 questions, 150 Marks, and a 120-minute timer (1/4th (0.25) Negative Marking).'
    },
    'cet-12th': {
      ...createExam('cet-12th', 'CET 12th', 'Rajasthan Govt Exams', 'Intermediate', 150, 120),
      description: 'Rajasthan CET (12th / Senior Secondary Level) mock tests with 120 questions (240 Marks) and a 150-minute timer (1/3rd Negative Marking).',
      practiceIntro: 'Attempt Rajasthan CET (12th / Senior Secondary Level) mock tests with 120 questions, 240 Marks, and a 150-minute timer (1/3rd Negative Marking).'
    },
    'cet-graduation': {
      ...createExam('cet-graduation', 'CET Graduation', 'Rajasthan Govt Exams', 'Intermediate', 180, 150),
      description: 'Rajasthan CET (Graduation Level) mock tests with 150 questions (300 Marks) and a 180-minute timer (No / As per RSSB Scheme).',
      practiceIntro: 'Attempt Rajasthan CET (Graduation Level) mock tests with 150 questions, 300 Marks, and a 180-minute timer (No / As per RSSB Scheme).'
    },
    vdo: {
      ...createExam('vdo', 'VDO', 'Rajasthan Govt Exams', 'Intermediate', 180, 160),
      description: 'Rajasthan VDO (Gram Vikas Adhikari) mock tests with 160 questions (200 Marks) and a 180-minute timer (1/3rd Negative Marking).',
      practiceIntro: 'Attempt Rajasthan VDO (Gram Vikas Adhikari) mock tests with 160 questions, 200 Marks, and a 180-minute timer (1/3rd Negative Marking).'
    },
    patwar: {
      ...createExam('patwar', 'Patwar', 'Rajasthan Govt Exams', 'Intermediate', 180, 150),
      description: 'Rajasthan Patwari (RSSB Patwar) mock tests with 150 questions (300 Marks) and a 180-minute timer (1/3rd Negative Marking).',
      practiceIntro: 'Attempt Rajasthan Patwari (RSSB Patwar) mock tests with 150 questions, 300 Marks, and a 180-minute timer (1/3rd Negative Marking).'
    },
    'jail-prahari': {
      ...createExam('jail-prahari', 'Jail Prahari', 'Rajasthan Govt Exams', 'Beginner', 120, 100),
      description: 'Rajasthan Jail Prahari (Warden) syllabus and exam pattern: 100 questions, 400 marks and 120 minutes.',
      practiceIntro: 'Review the Jail Prahari syllabus and check the exam page for available practice papers.'
    },
    'lab-assistant': {
      ...createExam('lab-assistant', 'Lab Assistant', 'Rajasthan Govt Exams', 'Intermediate', 120, 100),
      description: 'Rajasthan Lab Assistant (Science / Geography) mock tests with 100 questions (200 Marks (Each Paper)) and a 120-minute timer (1/3rd Negative Marking).',
      practiceIntro: 'Attempt Rajasthan Lab Assistant (Science / Geography) mock tests with 100 questions, 200 Marks (Each Paper), and a 120-minute timer (1/3rd Negative Marking).'
    },
    'woman-supervisor': {
      ...createExam('woman-supervisor', 'Woman Supervisor', 'Rajasthan Govt Exams', 'Intermediate', 180, 200),
      description: 'Rajasthan Woman Supervisor (Mahila Paryavekshak) mock tests with 200 questions (200 Marks) and a 180-minute timer (1/3rd Negative Marking).',
      practiceIntro: 'Attempt Rajasthan Woman Supervisor (Mahila Paryavekshak) mock tests with 200 questions, 200 Marks, and a 180-minute timer (1/3rd Negative Marking).'
    },
    librarian: {
      ...createExam('librarian', 'Librarian', 'Rajasthan Govt Exams', 'Intermediate', 120, 100),
      description: 'Rajasthan Librarian Grade-III mock tests with 100 questions (200 Marks (Each Paper)) and a 120-minute timer (1/3rd Negative Marking).',
      practiceIntro: 'Attempt Rajasthan Librarian Grade-III mock tests with 100 questions, 200 Marks (Each Paper), and a 120-minute timer (1/3rd Negative Marking).'
    },
    stenographer: {
      ...createExam('stenographer', 'Stenographer', 'Rajasthan Govt Exams', 'Intermediate', 180, 150),
      description: 'Rajasthan Stenographer (RSSB) mock tests with 150 questions (100 Marks (Each Paper)) and a 180-minute timer (As per RSSB Scheme).',
      practiceIntro: 'Attempt Rajasthan Stenographer (RSSB) mock tests with 150 questions, 100 Marks (Each Paper), and a 180-minute timer (As per RSSB Scheme).'
    },
    ldc: {
      ...createExam('ldc', 'LDC', 'Rajasthan Govt Exams', 'Intermediate', 180, 150),
      description: 'Rajasthan LDC (Junior Assistant / Clerk Grade-II) mock tests with 150 questions (100 Marks (Each Paper)) and a 180-minute timer (1/3rd Negative Marking).',
      practiceIntro: 'Attempt Rajasthan LDC (Junior Assistant / Clerk Grade-II) mock tests with 150 questions, 100 Marks (Each Paper), and a 180-minute timer (1/3rd Negative Marking).'
    },
    'ssc-cgl': createExam('ssc-cgl', 'SSC CGL', 'Central Govt Exams'), 'ssc-gd': createExam('ssc-gd', 'SSC GD (Constable)', 'Central Govt Exams', 'Beginner', 45, 40),
    'delhi-police': createExam('delhi-police', 'Delhi Police', 'Central Govt Exams'), 'ssc-chsl': createExam('ssc-chsl', 'SSC CHSL', 'Central Govt Exams'), mts: createExam('mts', 'MTS', 'Central Govt Exams', 'Beginner', 45, 40),
    ntpc: createExam('ntpc', 'NTPC', 'Central Govt Exams'), 'technician-grade-3': createExam('technician-grade-3', 'Technician Grade 3', 'Central Govt Exams'), 'technician-grade-1': createExam('technician-grade-1', 'Technician Grade 1', 'Central Govt Exams'),
    'crpf-constable': createExam('crpf-constable', 'CRPF Constable', 'Central Govt Exams'), army: createExam('army', 'Army', 'Central Govt Exams'), nda: createExam('nda', 'NDA', 'Central Govt Exams'),
    'airforce-x': createExam('airforce-x', 'Airforce X', 'Central Govt Exams'), 'airforce-y': createExam('airforce-y', 'Airforce Y', 'Central Govt Exams'), 'airforce-x-y': createExam('airforce-x-y', 'Airforce X and Y', 'Central Govt Exams'),
    'eo-ro': createExam('eo-ro', 'EO & RO', 'Civil Services Exams'), uppcs: createExam('uppcs', 'UPPCS', 'Civil Services Exams'), 'ro-aro': createExam('ro-aro', 'RO & ARO', 'Civil Services Exams'),
    bpsc: createExam('bpsc', 'BPSC', 'Civil Services Exams'), upsc: createExam('upsc', 'UPSC', 'Civil Services Exams', 'Advanced', 120, 100), ncert: createExam('ncert', 'NCERT', 'Civil Services Exams', 'Beginner', 30, 30),
    'norcet-11': createExam('norcet-11', 'NORCET 11', 'Nursing Exams'), 'norcet-12': createExam('norcet-12', 'NORCET 12', 'Nursing Exams'), rrb: createExam('rrb', 'RRB', 'Nursing Exams'),
    'rajasthan-staff-nurse': createExam('rajasthan-staff-nurse', 'Rajasthan Staff Nurse', 'Nursing Exams'), 'aiims-cre': createExam('aiims-cre', 'AIIMS-CRE', 'Nursing Exams'), 'ssc-nursing-officer': createExam('ssc-nursing-officer', 'SSC Nursing Officer', 'Nursing Exams'),
    'up-sub-inspector': createExam('up-sub-inspector', 'UP Sub Inspector', 'Other State Govt Exams'), 'up-constable': createExam('up-constable', 'UP Constable', 'Other State Govt Exams', 'Beginner', 45, 40), 'up-home-guard': createExam('up-home-guard', 'UP Home Guard', 'Other State Govt Exams', 'Beginner', 45, 40),
    'high-court-ro-aro': createExam('high-court-ro-aro', 'High Court RO/ARO', 'Other State Govt Exams'), 'high-court-group-c-d': createExam('high-court-group-c-d', 'High Court Group C & D', 'Other State Govt Exams'), 'forest-guard': createExam('forest-guard', 'Forest Guard', 'Other State Govt Exams'), 'up-vdo': createExam('up-vdo', 'UP VDO', 'Other State Govt Exams'),
    'rssb-teaching-associate': createExam('rssb-teaching-associate', 'RSSB Teaching Associate', 'Agriculture Exams'), jet: createExam('jet', 'JET', 'Agriculture Exams'), 'agriculture-supervisor': createExam('agriculture-supervisor', 'Agriculture Supervisor', 'Agriculture Exams'), 'veterinary-officer': createExam('veterinary-officer', 'Veterinary Officer', 'Agriculture Exams'), 'pashu-parichar': createExam('pashu-parichar', 'Pashu Parichar', 'Agriculture Exams'), 'food-safety-officer': createExam('food-safety-officer', 'Food Safety Officer', 'Agriculture Exams'), 'grade-1-school-lecturer': createExam('grade-1-school-lecturer', 'Grade 1st School Lecturer', 'Agriculture Exams'), 'cuet-ug-agriculture': createExam('cuet-ug-agriculture', 'CUET UG Agriculture', 'Agriculture Exams'),
    'jee-11': createExam('jee-11', 'JEE Main & Advanced Class 11', 'College Entrance Exams', 'Advanced', 90, 75), 'jee-12': createExam('jee-12', 'JEE Main & Advanced Class 12', 'College Entrance Exams', 'Advanced', 120, 90), 'neet-11': createExam('neet-11', 'NEET UG Class 11', 'College Entrance Exams', 'Advanced', 90, 75), 'neet-12': createExam('neet-12', 'NEET UG Class 12', 'College Entrance Exams', 'Advanced', 120, 90),
    'state-judicial-services': createExam('state-judicial-services', 'State Judicial Services', 'Miscellaneous Exams'), 'ssc-je': createExam('ssc-je', 'SSC JE', 'Miscellaneous Exams'), 'rssb-je': createExam('rssb-je', 'RSSB JE', 'Miscellaneous Exams'), 'rpsc-ae': createExam('rpsc-ae', 'RPSC AE', 'Miscellaneous Exams'), reasoning: createExam('reasoning', 'Reasoning', 'Miscellaneous Exams'), mathematics: createExam('mathematics', 'Mathematics', 'Miscellaneous Exams'), 'general-hindi': createExam('general-hindi', 'General Hindi', 'Miscellaneous Exams'), 'general-english': createExam('general-english', 'General English', 'Miscellaneous Exams'), 'computer-knowledge': createExam('computer-knowledge', 'Computer Knowledge', 'Miscellaneous Exams'), history: createExam('history', 'History', 'Miscellaneous Exams'), geography: createExam('geography', 'Geography', 'Miscellaneous Exams'), psychology: createExam('psychology', 'Psychology', 'Miscellaneous Exams'), pedagogy: createExam('pedagogy', 'Pedagogy', 'Miscellaneous Exams'), 'teaching-methods': createExam('teaching-methods', 'Teaching Methods', 'Miscellaneous Exams')
  };

  const categories = [
    { slug: 'teaching-exams', title: 'Teaching Exams', description: 'Practice teaching-focused exams with pedagogy and subject coverage.', exams: ['bstc','ptet','reet','ctet','3rd-grade','2nd-grade','1st-grade','kvs','dsssb','pti','assistant-professor','ugc-net'] },
    { slug: 'rajasthan-govt-exams', title: 'Rajasthan Govt Exams', description: 'State-level mock tests for key Rajasthan recruitment exams.', exams: ['ras','sub-inspector','constable','cet-12th','cet-graduation','vdo','patwar','jail-prahari','lab-assistant','woman-supervisor','librarian','stenographer','ldc'] },
    { slug: 'central-govt-exams', title: 'Central Govt Exams', description: 'Practice 14 SSC, RRB, Delhi Police, CRPF, Army, NDA and Air Force exam tracks with 10 timed mocks each.', exams: ['ssc-cgl','ssc-gd','delhi-police','ssc-chsl','mts','ntpc','technician-grade-3','technician-grade-1','crpf-constable','army','nda','airforce-x','airforce-y','airforce-x-y'] },
    { slug: 'civil-services-exams', title: 'Civil Services Exams', description: 'Civil services prelims-oriented practice and revision mocks.', exams: ['eo-ro','uppcs','ro-aro','bpsc','upsc','ncert'] },
    { slug: 'nursing-exams', title: 'Nursing Exams', description: 'Targeted nursing recruitment and entrance mock tests.', exams: ['norcet-11','norcet-12','rrb','rajasthan-staff-nurse','aiims-cre','ssc-nursing-officer'] },
    { slug: 'other-state-govt-exams', title: 'Other State Govt Exams', description: 'Mock tests for state-level exams beyond Rajasthan.', exams: ['up-sub-inspector','up-constable','up-home-guard','high-court-ro-aro','high-court-group-c-d','forest-guard','up-vdo'] },
    { slug: 'agriculture-exams', title: 'Agriculture Exams', description: 'Agriculture and allied sector mock tests for aspirants.', exams: ['rssb-teaching-associate','jet','agriculture-supervisor','veterinary-officer','pashu-parichar','food-safety-officer','grade-1-school-lecturer','cuet-ug-agriculture'] },
    { slug: 'college-entrance-exams', title: 'College Entrance Exams', description: 'Exam practice for engineering and medical entrance pathways.', exams: ['jee-11','jee-12','neet-11','neet-12'] },
    { slug: 'miscellaneous-exams', title: 'Miscellaneous Exams', description: 'Additional topic-based and specialized exam practice tracks.', exams: ['state-judicial-services','ssc-je','rssb-je','rpsc-ae','reasoning','mathematics','general-hindi','general-english','computer-knowledge','history','geography','psychology','pedagogy','teaching-methods'] }
  ].map((category) => ({ ...category, featuredCount: category.exams.length, ctaText: 'Explore Category', ctaLink: `./mock-test/${category.slug}.html` }));

  // Use the primary category to set each exam URL.
  const categoryByTitle = new Map(categories.map(category => [category.title, category]));
  for (const exam of Object.values(exams)) {
    const category = categoryByTitle.get(exam.category);
    if (!category?.exams.includes(exam.slug)) throw new Error(`Missing primary category for ${exam.slug}`);
    exam.categorySlug = category.slug;
    exam.ctaLink = `/mock-test/${category.slug}/${exam.slug}.html`;
  }

  // Existing KVS and DSSSB PRT files include the role in their filenames.
  function numberedPapers(exam) {
    const stem = exam.ctaLink.replace(/\.html$/, '') + (['kvs', 'dsssb'].includes(exam.slug) ? '-prt' : '');
    return Array.from({ length: 10 }, (_, i) => ({
      number: i + 1,
      path: stem + '-mock-test-' + (i + 1) + '.html'
    }));
  }

  const reetMockDescriptions = {
    1: 'REET Level 1/2 full-length mock with 150 questions covering CDP, Language I-II, Mathematics, EVS, Science and Social Studies for exam-pattern practice.',
    2: 'REET mock test for improving speed and accuracy with balanced pedagogy, language, maths and environmental studies question coverage.',
    3: 'Section-balanced REET practice paper designed to strengthen Child Development, teaching methods, language skills and subject knowledge.',
    4: 'REET full paper simulation with 150 MCQs and 150-minute timing to practise attempt order, accuracy and syllabus-based revision.',
    5: 'REET preparation mock focused on exam endurance, topic recall and mixed-difficulty questions across all major teacher eligibility sections.',
    6: 'REET revision test for identifying weak areas in pedagogy, language, maths, EVS, science and social studies before final practice.',
    7: 'REET exam-style mock test to build confidence with full-length timing, section-wise coverage and answer review support.',
    8: 'Advanced REET practice set for consistent scoring, better time management and focused revision across the complete syllabus.',
    9: 'Near-exam REET mock simulation for refining final strategy, reducing guesswork and checking readiness with 150 questions.',
    10: 'Final REET full-length mock test for complete self-assessment with exam-pattern questions, timer discipline and detailed review.'
  };

  const ptetMockDescriptions = {
    1: 'PTET exam-pattern full-length mock to balance reasoning, teaching aptitude, language skills, and Rajasthan awareness in one attempt.',
    2: 'Focused PTET practice set for improving speed and accuracy with mixed-difficulty questions across all key sections.',
    3: 'Section-balanced PTET mock designed for better time allocation and cleaner question selection under exam pressure.',
    4: 'Concept-reinforcement PTET test to strengthen reasoning flow, pedagogy judgment, and language usage accuracy.',
    5: 'Mid-preparation PTET mock for tracking consistency and building confidence in full-paper timed attempts.',
    6: 'PTET revision mock aimed at sharper accuracy, faster solving rhythm, and reduced guesswork in mixed questions.',
    7: 'Readiness-driven PTET set for identifying weak areas before final exam-phase practice and correction.',
    8: 'Advanced PTET full-length practice for maintaining focus and stable performance through all sections.',
    9: 'Near-exam PTET simulation to refine final strategy, attempt order, and time control across the complete paper.',
    10: 'Final PTET mock for comprehensive self-evaluation before exam day with end-to-end pattern practice.'
  };

  const bstcMockDescriptions = {
    1: 'Full BSTC pattern simulation with mixed pedagogy, reasoning, language, and Rajasthan GK practice in one timed set.',
    2: 'Balanced BSTC revision test to strengthen accuracy across all major sections with steady difficulty progression.',
    3: 'Exam-paced BSTC mock focused on question selection, time control, and consistent scoring across topics.',
    4: 'Comprehensive BSTC practice set for concept recall, elimination skills, and section-wise performance tuning.',
    5: 'Structured BSTC mock for mid-phase preparation with practical coverage of frequently tested objective formats.',
    6: 'High-utility BSTC test designed to improve speed while maintaining accuracy in mixed-topic MCQ attempts.',
    7: 'Readiness-focused BSTC mock that helps identify weak areas before final revision and full-length practice.',
    8: 'Advanced BSTC revision set for improving consistency under timed conditions and tighter attempt strategy.',
    9: 'Near-exam BSTC mock to practice endurance, maintain focus, and refine your final attempt plan.',
    10: 'Final BSTC full-length practice set for complete self-check before exam day with overall readiness review.'
  };

  const thirdGradeMockDescriptions = {
    1: '3rd Grade full-length starter mock with 150 questions and a 150-minute timer covering the updated REET Mains Level 1 pattern.',
    2: '3rd Grade practice test with 150 questions and a 150-minute timer for balanced subject coverage, speed, and accuracy.',
    3: 'Section-balanced 3rd Grade mock with 150 questions and a 150-minute timer for focused syllabus revision.',
    4: '3rd Grade exam-pattern simulation with 150 questions and a 150-minute timer to practise attempt strategy and time control.',
    5: 'Mid-preparation 3rd Grade mock with 150 questions and a 150-minute timer for tracking full-paper readiness.',
    6: '3rd Grade revision test with 150 questions and a 150-minute timer to identify weak areas across the updated syllabus.',
    7: '3rd Grade exam-style mock with 150 questions and a 150-minute timer for consistent section-wise practice.',
    8: 'Advanced 3rd Grade practice set with 150 questions and a 150-minute timer for complete syllabus coverage.',
    9: 'Near-exam 3rd Grade simulation with 150 questions and a 150-minute timer to refine final strategy and accuracy.'
  };

  function examHubSeo(exam) {
    const heading = `${exam.title} Mock Tests`;
    const profile = overviewByExam[exam.slug] ?? exam.description;
    return {
      heading,
      title: `${heading} | ToolShala`,
      description: `${profile} See question counts and time limits, then choose a published mock test.`
    };
  }

  const descriptionsByExam = {
    bstc: bstcMockDescriptions,
    ptet: ptetMockDescriptions,
    reet: reetMockDescriptions,
    '3rd-grade': thirdGradeMockDescriptions
  };

  const overviewByExam = {
    'jail-prahari': 'Practise reasoning, general science, and Rajasthan GK for the Rajasthan Jail Prahari exam.',
    'sub-inspector': 'Practise Rajasthan Police Sub Inspector Paper-I (General Hindi) in a timed mock test.',
    pti: 'Practise Rajasthan GK, current affairs, and educational psychology for PTI Paper-I.'
  };

  const marksByExam = { ras: 200, 'sub-inspector': 200, constable: 150, 'jail-prahari': 400 };

  function escapeCardText(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
  }

  // Used by both the server-side export and browser-only GitHub Pages hubs.
  // Times and counts are ToolShala's configured practice format, not a claim
  // that an unpublished paper exists or that this is an official exam pattern.
  function renderNumberedPaperCard(exam, { number }, href, { configuredFormat = false, discoverable = true } = {}) {
    const title = escapeCardText(`${exam.title} Mock Test ${number}`);
    const description = descriptionsByExam[exam.slug]?.[number] ?? overviewByExam[exam.slug] ?? exam.description;
    const marks = marksByExam[exam.slug];
    const format = `${exam.questionsCount} questions • ${exam.duration}${marks ? ` • ${marks} marks` : ''}`;
    const badge = exam.categorySlug === 'teaching-exams' ? exam.difficulty : `Mock Test ${number}`;
    return `          <article class="feature-card" data-paper-number="${number}">
            <p class="template-badge">${escapeCardText(badge)}</p>
            <h3 class="mt-3">${title}</h3>
            <p class="mock-paper-description">${escapeCardText(description)}</p>
            <p class="template-meta">${configuredFormat ? 'Practice format: ' : ''}${escapeCardText(format)}</p>
            <div class="template-actions mt-4"><a href="${escapeCardText(href)}"${discoverable ? '' : ' rel="nofollow"'} class="btn-primary" aria-label="Attempt ${title}">Attempt Test</a></div>
          </article>`;
  }

  // Category-page copy reflects the papers actually provided in each exam hub.
  // Keep the underlying exam IDs and routes unchanged.
  const categoryProfiles = {
    bstc: ['BSTC (Pre D.El.Ed)', 'Mental Ability, Rajasthan GK, Teaching Aptitude, Hindi and English.', 200, 600, 180],
    ptet: ['PTET', 'Mental Ability, Teaching Attitude and Aptitude, General Awareness and Language Proficiency.', 200, 600, 180],
    reet: ['REET Level 1', 'Child Development & Pedagogy, Languages I–II, Mathematics and Environmental Studies.', 150, 150, 150],
    ctet: ['CTET Paper 1', 'Child Development & Pedagogy, Languages I–II, Mathematics and Environmental Studies for primary classes.', 150, 150, 150],
    '3rd-grade': ['3rd Grade Level 1 (REET Mains)', 'Rajasthan GK, school subjects, pedagogy, educational psychology and information technology.', 150, 300, 150],
    '2nd-grade': ['2nd Grade Paper 1 (RPSC Senior Teacher)', 'Rajasthan GK and current affairs, India and World GK, and educational psychology.', 100, 200, 120],
    '1st-grade': ['1st Grade Paper 1 (RPSC School Lecturer)', 'History, mental ability, mathematics, Hindi/English, current affairs, science, polity, geography and educational management.', 75, 150, 90],
    kvs: ['KVS PRT Tier 1', 'General Reasoning, Numeric Ability, Computer Literacy, GK and current affairs, English and Hindi.', 100, 300, 120],
    dsssb: ['DSSSB PRT', 'Section A: general awareness, reasoning, arithmetic, Hindi and English; Section B: teaching methodology and pedagogy.', 200, 200, 120],
    pti: ['PTI 3rd Grade Paper 1', 'Rajasthan, India and World GK, current affairs and educational psychology.', 100, 200, 120],
    'assistant-professor': ['RPSC Assistant Professor Paper 3', 'General Studies of Rajasthan: history, art, culture, geography, polity, economy and current affairs.', 100, 50, 120],
    'ugc-net': ['UGC NET Paper 1', 'Teaching and research aptitude, communication, reasoning, data interpretation, ICT, environment and higher education.', 50, 100, 60],
    ras: ['RPSC RAS Prelims', 'Rajasthan and Indian history, culture, geography, polity, economy, science, reasoning and current affairs.', 150, 200, 180],
    'sub-inspector': ['Rajasthan Police SI Paper 1 (General Hindi)', 'Hindi grammar: Sandhi, Samas, prefixes and suffixes, word and sentence correction, terminology and idioms.', 100, 200, 120],
    constable: ['Rajasthan Police Constable', 'Reasoning, computer knowledge, general knowledge, science, current affairs, women and child rights, and Rajasthan GK.', 150, 150, 120],
    'cet-12th': ['Rajasthan CET 12th Level', 'Rajasthan and India GK, science, public health, reasoning, mathematics, Hindi, English and computer knowledge.', 120, 240, 150],
    'cet-graduation': ['Rajasthan CET Graduation Level', 'Rajasthan and India GK, science, reasoning, mathematics, Hindi, English and computer knowledge.', 150, 300, 180],
    vdo: ['Rajasthan VDO (Gram Vikas Adhikari)', 'Hindi, English, mathematics, GK, geography, Rajasthan agriculture, economy, history, culture and computer knowledge.', 160, 200, 180],
    patwar: ['Rajasthan Patwari', 'General science, India and Rajasthan GK, Hindi, English, reasoning, mathematics and computer knowledge.', 150, 300, 180],
    'jail-prahari': ['Rajasthan Jail Prahari (Jail Warder)', 'Reasoning, general science, general studies, current affairs and Rajasthan GK.', 100, 400, 120],
    'lab-assistant': ['Rajasthan Lab Assistant Paper 1', 'Rajasthan history, art, culture, geography, current affairs, India and World GK, and educational psychology.', 100, 200, 120],
    'woman-supervisor': ['Rajasthan Woman Supervisor (Mahila Paryavekshak)', 'Hindi, English, maths, reasoning, Rajasthan GK, managerial qualities, nutrition, health, ICDS and child development.', 200, 200, 180],
    librarian: ['Rajasthan Librarian Grade 3 Paper 1', 'Rajasthan history, culture, geography, current affairs, India and World GK, and educational psychology.', 100, 200, 120],
    stenographer: ['Rajasthan Stenographer & PA Grade II Paper 1', 'Current affairs, Indian geography, everyday science and Rajasthan geography, agriculture, economy, history and culture.', 150, 100, 180],
    ldc: ['Rajasthan LDC / Junior Assistant Paper 1', 'Rajasthan GK, current affairs, everyday science and mathematics.', 150, 100, 180],
    'ssc-cgl': ['SSC CGL Tier 1', 'General Intelligence & Reasoning, General Awareness, Quantitative Aptitude and English Comprehension.', 100, 200, 60],
    'ssc-gd': ['SSC GD Constable', 'General Intelligence & Reasoning, GK and General Awareness, Elementary Mathematics and language practice.', 80, 160, 60],
    'delhi-police': ['SSC Delhi Police Constable (Executive)', 'General knowledge and current affairs, reasoning, numerical ability and computer fundamentals.', 100, 100, 90],
    'ssc-chsl': ['SSC CHSL Tier 1', 'English Language, General Intelligence, Quantitative Aptitude and General Awareness.', 100, 200, 60],
    mts: ['SSC MTS Session 1', 'Numerical and Mathematical Ability, Reasoning Ability and Problem Solving.', 40, 120, 45],
    ntpc: ['RRB NTPC CBT 1', 'General Awareness (40 questions), Mathematics (30) and General Intelligence & Reasoning (30).', 100, 100, 90],
    'technician-grade-3': ['RRB Technician Grade 3 CBT', 'General Science, Mathematics, General Intelligence & Reasoning, and General Awareness.', 100, 100, 90],
    'technician-grade-1': ['RRB Technician Grade 1 Signal CBT', 'Basic Science & Engineering, Mathematics, Basics of Computers & Applications, General Intelligence & Reasoning, and General Awareness.', 100, 100, 90],
    'crpf-constable': ['CRPF Constable (Technical & Tradesmen)', 'General Intelligence & Reasoning, General Knowledge & General Awareness, Elementary Mathematics and Hindi language.', 100, 100, 120],
    army: ['Indian Army Agniveer GD', 'General Knowledge, General Science, Mathematics and Logical Reasoning.', 50, 100, 60],
    nda: ['UPSC NDA Paper 1 (Mathematics)', 'Algebra, Matrices, Trigonometry, 2D/3D Geometry, Calculus, Vectors, Statistics and Probability.', 120, 300, 150],
    'airforce-x': ['Indian Air Force Agniveer Vayu (Group X)', '10+2 English, Physics and Mathematics (Science Subjects).', 70, 70, 60],
    'airforce-y': ['Indian Air Force Agniveer Vayu (Group Y)', 'English and RAGA (Reasoning, Arithmetic & General Awareness; Other Than Science Subjects).', 50, 50, 45],
    'airforce-x-y': ['Indian Air Force Agniveer Vayu (Group X & Y)', 'English, Physics, Mathematics and RAGA (Reasoning, Arithmetic & General Awareness).', 100, 100, 85]
  };
  // Share the same verified central-exam names and format with the search index
  // and the mock-test homepage instead of the old generic placeholder data.
  for (const slug of categories.find(category => category.slug === 'central-govt-exams').exams) {
    const [title, description, questionsCount, marks, minutes] = categoryProfiles[slug];
    Object.assign(exams[slug], { title, description, questionsCount, duration: `${minutes} min`,
      practiceIntro: `Practice ${title} with ${questionsCount} questions, ${marks} marks and a ${minutes}-minute timer.` });
    marksByExam[slug] = marks;
  }
  const topicPracticeExams = new Set(['bstc', 'ptet', 'reet']);

  function renderCategoryExamSection(exam, index, href, { reveal = true } = {}) {
    const profile = categoryProfiles[exam.slug];
    if (!profile) return null;
    const [name, topics, questions, marks, minutes, status] = profile;
    const available = questions !== undefined && status !== 'planned';
    const format = questions === undefined
      ? 'Mock tests not yet published'
      : `${status === 'planned' ? 'Planned format: ' : ''}${questions} questions • ${marks} marks • ${minutes} min`;
    const hasTopicPractice = topicPracticeExams.has(exam.slug);
    const title = escapeCardText(name);
    const desc = escapeCardText(topics);
    const url = escapeCardText(href);
    const meta = escapeCardText(format);
    const sectionIntro = available
      ? `Practice ${title} with ${meta.toLowerCase()}. Review the subject coverage and choose a mock test.`
      : `Explore the ${title} exam track. Mock tests are not yet published.`;
    const practiceDescription = available
      ? `Revise ${title} topics and practise the ${hasTopicPractice ? 'topic-wise and full-length sets' : 'timed full-length paper'} available in the exam hub.`
      : `View the ${title} exam hub for preparation updates and future mock tests.`;
    const practiceMeta = available
      ? (hasTopicPractice ? 'Topic-wise practice + full-length mocks' : 'Timed full-length mocks • Answer review')
      : 'Mock tests not yet published';
    const revealClass = reveal ? ' reveal' : '';
    const cta = available ? 'Practice Now' : 'View Exam';
    return `<section class="mb-8" id="exam-${escapeCardText(exam.slug)}"><div class="section-head${revealClass}"><h3>${index + 1}. ${title}</h3><p>${sectionIntro}</p></div><div class="grid gap-5 lg:grid-cols-2"><article class="feature-card${revealClass} h-full"><p class="template-badge">${available ? escapeCardText(exam.difficulty || 'All levels') : 'Exam Track'}</p><h3 class="mt-3">${title}</h3><p>${desc}</p><p class="template-meta">${meta}</p><div class="template-actions mt-4"><a href="${url}" class="btn-primary" aria-label="Explore ${title}">Explore ${title}</a></div></article><article class="feature-card${revealClass} h-full"><p class="template-badge">${available ? 'Practice Sets' : 'Exam Overview'}</p><h3 class="mt-3">${title} ${available ? 'Practice Sets' : 'Exam Overview'}</h3><p>${practiceDescription}</p><p class="template-meta">${practiceMeta}</p><div class="template-actions mt-4"><a href="${url}" class="btn-primary" aria-label="${cta} for ${title}">${cta}</a></div></article></div></section>`;
  }

  return { exams, categories, numberedPapers, renderNumberedPaperCard, examHubSeo, renderCategoryExamSection };
})();
