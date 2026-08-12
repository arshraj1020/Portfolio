// Local content source.
//
// This module is the CURRENT implementation behind `src/api`. Components must
// not import it directly — they go through the data-access layer so that a
// Spring Boot API can replace this file without touching the UI.
//
// Sourcing rule: every claim here must be traceable to the résumé or to
// something verifiable in this repository. Nothing is embellished. Fields that
// require an external API are `null`, never a plausible-looking placeholder.

import type {
  Achievement,
  Certification,
  Education,
  Experience,
  GitHubProfile,
  Profile,
  Project,
  Skill,
} from '../api/types';

export const profile: Profile = {
  name: 'Arsh Raj',
  headline: 'Backend / AI Engineer',
  roles: [
    'Backend Engineer',
    'AI / ML Engineer',
    'Computer Vision Researcher',
    'Full-Stack Developer',
  ],
  location: 'Ranchi, India',
  email: 'officialarshraj@gmail.com',
  phone: '+91 95343 81236',
  socials: {
    github: 'https://github.com/arshraj1020',
    linkedin: 'https://linkedin.com/in/arsh-raj-a763322a4',
    leetcode: 'https://leetcode.com/u/arshraj1020/',
    instagram: 'https://instagram.com/__arsh_raj',
  },
  /**
   * THE positioning line. One sentence, one place.
   *
   * There were three competing versions of this: an unused `tagline` here, a
   * hardcoded line in the hero, and a third in Recruiter Mode — so the first
   * thing a reader learned about him depended on which door they came in
   * through. The hero and Recruiter Mode both read this field now.
   *
   * It names the target role first and the differentiator second, because that
   * is the actual story: backend engineering, arrived at through computer
   * vision rather than instead of it.
   */
  tagline:
    'Backend engineering in Java and Spring Boot, with a computer-vision research background.',
};

export const education: Education[] = [
  {
    school: 'VIT Bhopal University',
    place: 'Bhopal, Madhya Pradesh',
    degree: 'B.Tech, Computer Science & Engineering (AI & Machine Learning)',
    detail: 'CGPA 8.23 / 10',
    period: 'Aug 2023 – Present',
  },
  {
    school: 'D.A.V Public School',
    place: 'Ranchi, Jharkhand',
    degree: '10+2, Science',
    detail: '',
    period: 'Aug 2021 – Apr 2023',
  },
];

export const experience: Experience[] = [
  {
    role: 'Research Intern — Computer Vision & Robot Imitation Learning',
    org: 'Indian Institute of Technology (IIT) Mandi',
    place: 'Mandi, Himachal Pradesh',
    period: 'May 2026 – Jul 2026',
    world: 'a gesture, turned into an instruction',
    summary: 'Computer vision pipelines for robot imitation learning, under faculty guidance.',
    points: [
      'Engineered computer vision pipelines in Python with YOLOv8 and OpenCV for custom object detection, segmentation, and tracking of cloth, bottles, mops, and other manipulation objects in robot demonstration videos.',
      'Built trajectory extraction and Pixel Variance Image (PVI) generation pipelines, automating dataset creation for robot imitation learning.',
      'Implemented and benchmarked transformer- and CNN-based action recognition architectures (ViViT, VideoMAE, EfficientNet, VGG) in PyTorch and TensorFlow for temporal action segmentation.',
    ],
  },
  {
    role: 'UI/UX Intern',
    org: 'Mojingo',
    place: 'Remote',
    period: 'Dec 2025 – Feb 2026',
    world: 'a mood, given an interface',
    summary: 'Interface work for an early-stage social companion platform.',
    points: [
      'Translated product requirements into shipped features within an Agile delivery cycle, collaborating with engineers to validate technical feasibility of interface specifications and reduce design-to-implementation rework.',
    ],
  },
];

// Ordered by how strongly each piece of work demonstrates the target profile:
// backend engineering first, then applied AI/CV, then earlier work.
export const projects: Project[] = [
  {
    id: 'vakilconnect',
    title: 'VakilConnect',
    kind: 'Legal-Tech Backend Platform',
    period: '2026',
    domain: 'Backend',
    // Stack verified against the repository README, not the résumé. The résumé
    // says MySQL and Docker; the repo runs PostgreSQL 16 and lists "No Docker
    // or CI" under Known Limitations. The repo wins.
    stack: [
      'Java 21',
      'Spring Boot 3.5',
      'Spring Security',
      'JWT',
      'PostgreSQL 16',
      'Flyway',
      'Next.js 15',
      'Testcontainers',
    ],
    problem:
      'Finding a lawyer in India usually means asking around and hoping the recommendation is sound. Making that checkable needs verified credentials, real availability, and ratings that can only come from consultations that actually happened — which is a backend problem before it is an interface one.',
    solution:
      'A full-stack platform with three roles — client, lawyer, admin. A Spring Boot 3.5 API over PostgreSQL 16 handles auth, RBAC, discovery, the booking lifecycle and reviews; a Next.js 15 frontend consumes it. The schema is Flyway-managed with Hibernate in validate mode.',
    highlights: [
      'Stateless JWT with BCrypt hashing and role-based access enforced server-side — the token carries no role claim, so authorization happens where it is authoritative.',
      'Double-booking prevented by a partial unique index in PostgreSQL rather than application logic that could be raced.',
      '224 backend integration tests running against a real PostgreSQL 16 via Testcontainers, applying the actual Flyway migrations with ddl-auto: validate.',
      'Flyway-managed schema (V1–V6), a normalised reference-data model with trigram-backed city search, and a GlobalExceptionHandler mapping typed exceptions onto 400/401/403/404/409.',
    ],
    github: 'https://github.com/arshraj1020/vakil-connect',
    live: 'https://vakil-connect-sage.vercel.app',
    form: 'monolith',
    playground: 'vakilconnect',
    architecture: 'vakilconnect',
  },
  {
    id: 'traffic-incident-analysis',
    title: 'AI-Powered Traffic Incident Analysis System',
    kind: 'Computer Vision & Deep Learning',
    period: '2026',
    domain: 'Computer Vision',
    stack: ['Python', 'YOLOv8', 'PyTorch', 'OpenCV', 'Object Tracking'],
    problem:
      'Traffic camera footage is mostly uneventful, which is exactly why people are bad at watching it. The signal — a near miss, a collision — is rare, brief, and easy to miss.',
    solution:
      'An end-to-end computer vision system that classifies road incidents from video streams as No Incident, Near Collision, or Collision, each with a confidence score.',
    highlights: [
      'Built an end-to-end system classifying road incidents from video streams into three categories, each with a confidence score.',
      'Integrated YOLOv8 multi-class detection with multi-object tracking and automated CSV reporting.',
      'Profiled and optimised the inference pipeline to raise frame throughput on long videos.',
    ],
    github: 'https://github.com/arshraj1020/road-incident-detection-system',
    form: 'capsule',
  },
  {
    id: 'robot-imitation-learning',
    title: 'Robot Imitation Learning from Human Demonstrations',
    kind: 'Computer Vision Research · IIT Mandi',
    period: 'May 2026 – Jul 2026',
    domain: 'Computer Vision',
    stack: [
      'Python',
      'YOLOv8',
      'PyTorch',
      'TensorFlow',
      'OpenCV',
      'ViViT',
      'VideoMAE',
      'EfficientNet',
    ],
    problem:
      'Robots struggle to learn manipulation tasks the way people do — by watching. Turning raw video of a human into a repeatable robot action is an open research problem.',
    solution:
      'Vision pipelines that take demonstration video through detection, trajectory extraction, and Pixel Variance Image generation, then benchmark transformer- and CNN-based architectures for temporal action segmentation.',
    highlights: [
      'Detection, segmentation, and tracking of manipulation objects — cloth, bottles, mops — in demonstration video using YOLOv8 and OpenCV.',
      'Trajectory extraction and Pixel Variance Image (PVI) pipelines that automate dataset creation.',
      'Benchmarked ViViT, VideoMAE, EfficientNet, and VGG in PyTorch and TensorFlow for temporal action segmentation.',
    ],
    form: 'monolith',
  },
  {
    id: 'multiple-disease-prediction',
    title: 'Multiple Disease Prediction System',
    kind: 'Machine Learning',
    period: 'Dec 2024 – Aug 2025',
    domain: 'AI / ML',
    stack: ['Python', 'Streamlit', 'Scikit-learn', 'XGBoost', 'Random Forest'],
    problem:
      'Screening for different diseases usually means different tools. People need one place to get a fast, first-pass risk read.',
    solution:
      'A Streamlit web app that predicts diabetes, heart disease, and Parkinson’s disease from user inputs, in real time.',
    highlights: [
      'Implemented ML models including XGBoost and Random Forest across three disease domains.',
      'Designed an intuitive interface for real-time predictions.',
    ],
    github: 'https://github.com/arshraj1020/multiple-disease-prediction',
    form: 'capsule',
  },
  {
    id: 'workshop-booking',
    title: 'Enhanced Workshop Booking System',
    kind: 'FOSSEE, IIT Bombay — UI/UX Enhancement',
    period: 'Jan 2026 – Feb 2026',
    domain: 'Frontend',
    stack: ['React', 'HTML', 'CSS', 'Bootstrap', 'Django'],
    problem:
      'An open-source workshop booking tool worked, but its booking flow and interface were inconsistent and dated.',
    solution:
      'A redesigned, responsive UI/UX for the workshop booking system, built to sit cleanly on top of the existing Django backend.',
    highlights: [
      'Redesigned the workshop booking system’s UI/UX end to end.',
      'Built a responsive interface compatible with the Django backend.',
      'Improved booking flow and interface consistency.',
    ],
    github: 'https://github.com/arshraj1020/workshop_booking',
    form: 'archive',
  },
];

/**
 * The toolkit.
 *
 * ORDERED BY EVIDENCE. Within each group, tools that a project in this
 * portfolio demonstrably uses come first; ones sourced only from the résumé
 * follow. Nothing is deleted — but an interviewer who opens a repository
 * should meet the strongest claims first, and should not find the site leading
 * with something the code contradicts.
 *
 * FIVE ENTRIES HAVE NO SUPPORT IN THIS REPOSITORY, and four are contradicted
 * by it. They are kept because they are on the résumé, and marked here so the
 * discrepancy is visible rather than buried:
 *
 *   MySQL          - VakilConnect's README specifies PostgreSQL 16.
 *   Docker         - that README lists "No Docker or CI" under Known Limitations.
 *   CI/CD          - same, and this portfolio has no CI either.
 *   Microservices  - every artefact here describes a modular monolith.
 *   Swagger/OpenAPI- no springdoc dependency exists in the backend pom.
 *
 * Worth reconciling with the résumé before an interview; see the Phase 15
 * report. Not silently removed, because that is the résumé's call, not the
 * site's.
 */
export const skills: Skill[] = [
  // Languages — Java and Python both carry real projects; SQL is exercised by
  // the Flyway schema and the trigram search in VakilConnect.
  { name: 'Java', does: 'carries the backend', group: 'Languages' },
  { name: 'Python', does: 'builds the models', group: 'Languages' },
  { name: 'SQL', does: 'queries the truth', group: 'Languages' },
  { name: 'JavaScript', does: 'moves the interface', group: 'Languages' },

  // Backend — the first four are demonstrated by VakilConnect and by this
  // portfolio's own Spring Boot service. The last three are résumé-only.
  { name: 'Spring Boot', does: 'serves the logic', group: 'Backend' },
  { name: 'Spring Security', does: 'guards the routes', group: 'Backend' },
  { name: 'JWT Auth', does: 'proves who you are', group: 'Backend' },
  { name: 'REST APIs', does: 'defines the contract', group: 'Backend' },
  { name: 'JDBC', does: 'talks to the database', group: 'Backend' },
  { name: 'Swagger / OpenAPI', does: 'documents the surface', group: 'Backend' },
  { name: 'Microservices', does: 'splits the monolith', group: 'Backend' },

  // Data — PostgreSQL first: it is the database both Spring Boot projects run.
  { name: 'PostgreSQL', does: 'holds the records', group: 'Data' },
  { name: 'MySQL', does: 'stores the state', group: 'Data' },

  // ML / AI — all four appear in the disease-prediction or research work.
  { name: 'PyTorch', does: 'trains the networks', group: 'ML / AI' },
  { name: 'TensorFlow', does: 'serves the graphs', group: 'ML / AI' },
  { name: 'Scikit-learn', does: 'fits the models', group: 'ML / AI' },
  { name: 'XGBoost', does: 'boosts the signal', group: 'ML / AI' },

  // Computer Vision — YOLOv8 and OpenCV run in two projects; MediaPipe is
  // résumé-sourced.
  { name: 'YOLOv8', does: 'finds the objects', group: 'Computer Vision' },
  { name: 'OpenCV', does: 'reads the pixels', group: 'Computer Vision' },
  { name: 'MediaPipe', does: 'tracks the motion', group: 'Computer Vision' },

  // Frontend
  { name: 'React', does: 'constructs interfaces', group: 'Frontend' },
  { name: 'Streamlit', does: 'ships the demo', group: 'Frontend' },

  // Tools — Git and Maven build this repository; Postman is résumé-sourced;
  // Docker and CI/CD are contradicted by it (see the note above).
  { name: 'Git', does: 'connects the timelines', group: 'Tools' },
  { name: 'Maven', does: 'builds the project', group: 'Tools' },
  { name: 'Postman', does: 'probes the endpoints', group: 'Tools' },
  { name: 'Docker', does: 'makes it reproducible', group: 'Tools' },
  { name: 'CI/CD', does: 'ships it repeatedly', group: 'Tools' },
];

// Every figure below is traceable to the résumé.
export const achievements: Achievement[] = [
  { value: 1000, suffix: '+', label: 'DSA problems solved across platforms' },
  { value: 350, suffix: '+', label: 'problems solved on LeetCode' },
  { value: 2000, suffix: '+', label: 'students supported — TCS campus drive, 2025' },
  { value: 2, suffix: '', label: 'research & internship roles' },
];

export const certifications: Certification[] = [
  {
    name: 'Oracle Cloud Infrastructure 2025 Certified Foundations Associate',
    by: 'Oracle University',
  },
  { name: 'Decode Java + DSA 1.0', by: 'Physics Wallah (PW Skills)' },
];

/**
 * GitHub.
 *
 * The LOCAL fallback list: which repositories are worth showing, with a
 * one-line description of each. It is used only in demo mode. In API mode the
 * backend asks GitHub directly and this list is never downloaded.
 *
 * Everything that changes over time — counts, stars, language shares,
 * last-updated timestamps, the contribution graph — is `null` and stays that
 * way here. An earlier version hardcoded them, including an
 * `updated: 'today'` that was permanently wrong and a seeded-random
 * contribution graph presented as real activity.
 *
 * Phase 12 trimmed this list. It previously named eight repositories, four of
 * which could not be verified as existing on the live account. A curated list
 * is only worth having if every entry is real, so the unverifiable ones were
 * removed rather than left in on the assumption they were fine.
 */
export const github: GitHubProfile = {
  handle: 'arshraj1020',
  repoCount: null,
  followers: null,
  following: null,
  contributions: null,
  // Empty on purpose. Language shares are computed by the backend from the
  // whole account; inventing them from this subset would be a different number
  // wearing the same label.
  languages: [],
  repos: [
    {
      name: 'vakil-connect',
      desc: 'Lawyer discovery and appointment booking platform.',
      lang: 'Java',
      color: '#C88A3A',
      url: 'https://github.com/arshraj1020/vakil-connect',
      updatedAt: null,
      stars: null,
      forks: null,
    },
    {
      name: 'road-incident-detection-system',
      desc: 'Classifies road incidents from video streams with YOLOv8 and multi-object tracking.',
      lang: 'Python',
      color: '#4B8BBE',
      url: 'https://github.com/arshraj1020/road-incident-detection-system',
      updatedAt: null,
      stars: null,
      forks: null,
    },
    {
      name: 'multiple-disease-prediction',
      desc: 'Streamlit ML app predicting diabetes, heart disease, and Parkinson\u2019s.',
      lang: 'Python',
      color: '#4B8BBE',
      url: 'https://github.com/arshraj1020/multiple-disease-prediction',
      updatedAt: null,
      stars: null,
      forks: null,
    },
    {
      name: 'workshop_booking',
      desc: 'Redesigned workshop booking interface (FOSSEE, Django).',
      lang: 'Python',
      color: '#4B8BBE',
      url: 'https://github.com/arshraj1020/workshop_booking',
      updatedAt: null,
      stars: null,
      forks: null,
    },
  ],
};
