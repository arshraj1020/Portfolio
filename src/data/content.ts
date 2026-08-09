// Single source of truth. Everything on the page reads from here.
// Reconciled from résumé (primary), GitHub (arshraj1020), and LinkedIn.

export const profile = {
  name: 'Arsh Raj',
  roles: [
    'AI Engineer',
    'Computer Vision Researcher',
    'Machine Learning Engineer',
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
  // Short line used under the assembled name.
  tagline: 'Teaching machines to see, hear, and act.',
};

export const education = [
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

export interface Experience {
  role: string;
  org: string;
  place: string;
  period: string;
  summary: string;
  points: string[];
  // A short "world" phrase — the mood each memory reconstructs.
  world: string;
}

export const experience: Experience[] = [
  {
    role: 'Research Intern',
    org: 'Indian Institute of Technology (IIT) Mandi',
    place: 'Mandi, Himachal Pradesh',
    period: 'May 2026 – Jul 2026',
    world: 'a signal, pulled clean from noise',
    summary:
      'Research on machine learning and deep learning for speech enhancement, under faculty guidance.',
    points: [
      'Built and evaluated CNN-, RNN-, and Autoencoder-based architectures for speech denoising.',
      'Ran audio preprocessing with STFT, spectrogram generation, and feature extraction for robust training.',
      'Measured model quality with SNR, PESQ, and other objective speech-quality metrics.',
    ],
  },
  {
    role: 'UI/UX Intern',
    org: 'Mojingo',
    place: 'Remote',
    period: 'Dec 2025 – Feb 2026',
    world: 'a mood, given an interface',
    summary:
      'Designed interfaces for a mood-based social companion platform at an early-stage startup.',
    points: [
      'Designed user-friendly interfaces for a mood-based social companion platform.',
      'Improved usability through intuitive layouts and accessibility enhancements.',
      'Aligned design decisions with product goals alongside the engineering team.',
    ],
  },
];

export interface Project {
  title: string;
  kind: string;
  period: string;
  stack: string[];
  problem: string;
  solution: string;
  highlights: string[];
  github?: string;
  live?: string;
  // Visual archetype for the 3D object.
  form: 'monolith' | 'capsule' | 'archive';
}

export const projects: Project[] = [
  {
    title: 'Robot Imitation Learning from Human Demonstrations',
    kind: 'Computer Vision & Deep Learning Research',
    period: 'Jan 2026 – Present',
    stack: ['Python', 'YOLOv8', 'MediaPipe', 'TensorFlow', 'OpenCV', 'ViViT', 'VideoMAE'],
    problem:
      'Robots struggle to learn manipulation tasks the way people do — by watching. Turning raw video of a human into a repeatable robot action is an open research problem.',
    solution:
      'A framework that lets a robot replicate human manipulation tasks from visual demonstrations, combining detection, hand-pose estimation, and motion understanding into one pipeline.',
    highlights: [
      'Integrated YOLOv8 and MediaPipe for object detection, trajectory tracking, and hand-pose estimation.',
      'Designed a trajectory-segmentation pipeline and generated Pixel Variance Images (PVI) for action recognition using EfficientNet, ViViT, and VideoMAE.',
      'Co-author on a research manuscript based on this work, currently in preparation for publication.',
    ],
    form: 'monolith',
  },
  {
    title: 'Multiple Disease Prediction System',
    kind: 'Machine Learning',
    period: 'Dec 2024 – Aug 2025',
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
    title: 'Enhanced Workshop Booking System',
    kind: 'FOSSEE, IIT Bombay — UI/UX Enhancement',
    period: 'Jan 2026 – Feb 2026',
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
    github: 'https://github.com/arshraj1020/workshopbooking',
    form: 'archive',
  },
];

export interface Skill {
  name: string;
  // The verb — what this tool does in Arsh's hands.
  does: string;
  group: 'Languages' | 'ML / DL' | 'Computer Vision' | 'Frameworks' | 'Data' | 'Tools';
}

export const skills: Skill[] = [
  { name: 'Python', does: 'builds the systems', group: 'Languages' },
  { name: 'Java', does: 'structures the backends', group: 'Languages' },
  { name: 'JavaScript', does: 'moves the interface', group: 'Languages' },
  { name: 'SQL', does: 'queries the truth', group: 'Languages' },
  { name: 'TensorFlow', does: 'trains neural networks', group: 'ML / DL' },
  { name: 'Keras', does: 'shapes the layers', group: 'ML / DL' },
  { name: 'Scikit-learn', does: 'fits the models', group: 'ML / DL' },
  { name: 'XGBoost', does: 'boosts the signal', group: 'ML / DL' },
  { name: 'OpenCV', does: 'reads the pixels', group: 'Computer Vision' },
  { name: 'MediaPipe', does: 'tracks the motion', group: 'Computer Vision' },
  { name: 'YOLOv8', does: 'finds the objects', group: 'Computer Vision' },
  { name: 'React', does: 'constructs interfaces', group: 'Frameworks' },
  { name: 'Spring Boot', does: 'serves the logic', group: 'Frameworks' },
  { name: 'Streamlit', does: 'ships the demo', group: 'Frameworks' },
  { name: 'Hibernate', does: 'maps the objects', group: 'Frameworks' },
  { name: 'MySQL', does: 'stores the state', group: 'Data' },
  { name: 'PostgreSQL', does: 'holds the records', group: 'Data' },
  { name: 'Git', does: 'connects the timelines', group: 'Tools' },
  { name: 'Docker-ready workflow', does: 'ships repeatably', group: 'Tools' },
];

export const achievements = [
  { value: 1000, suffix: '+', label: 'DSA problems solved across platforms' },
  { value: 350, suffix: '+', label: 'problems solved on LeetCode' },
  { value: 15, suffix: '', label: 'public repositories on GitHub' },
  { value: 2, suffix: '', label: 'research & internship roles' },
];

export const certifications = [
  { name: 'Decode Java + DSA 1.0', by: 'Physics Wallah (PW Skills)' },
  { name: 'Oracle Cloud Infrastructure 2025 Certified Foundations Associate', by: 'Oracle University' },
];

// GitHub — reconstructed from screenshots, not embedded.
export const github = {
  handle: 'arshraj1020',
  followers: 2,
  following: 3,
  repoCount: 15,
  languages: [
    { name: 'Python', share: 42, color: '#4B8BBE' },
    { name: 'JavaScript', share: 24, color: '#E8C34A' },
    { name: 'Java', share: 20, color: '#C88A3A' },
    { name: 'PHP', share: 8, color: '#7A7FB0' },
    { name: 'Other', share: 6, color: '#5A6472' },
  ],
  repos: [
    { name: 'vakil-connect', desc: 'AI-powered lawyer discovery and appointment booking platform.', lang: 'Java', color: '#C88A3A', updated: 'today' },
    { name: 'cloth-bend-segmentation', desc: 'Real-time cloth bend trajectory segmentation using YOLOv8 OBB with automatic bend-point detection.', lang: 'Python', color: '#4B8BBE', updated: '5 days ago' },
    { name: 'YOLO-Trajectory-Segmentation', desc: 'Object trajectory tracking & segmentation with YOLOv8, motion-start detection, and bend-angle analysis.', lang: 'Python', color: '#4B8BBE', updated: '3 weeks ago' },
    { name: 'road-incident-detection-system', desc: 'Detects road incidents from video streams.', lang: 'Python', color: '#4B8BBE', updated: 'Jun 2' },
    { name: 'multiple-disease-prediction', desc: 'Streamlit ML app predicting diabetes, heart disease, and Parkinson’s.', lang: 'Python', color: '#4B8BBE', updated: 'Mar 30' },
    { name: 'legal-platform-frontend', desc: 'Frontend for an AI legal-services platform.', lang: 'JavaScript', color: '#E8C34A', updated: 'May 15' },
    { name: 'Data-Structure-Visualizers', desc: 'Interactive visualizers for core data structures.', lang: 'JavaScript', color: '#E8C34A', updated: 'Aug 20, 2025' },
    { name: 'workshop_booking', desc: 'Redesigned workshop booking interface (FOSSEE, Django).', lang: 'Python', color: '#4B8BBE', updated: '5 days ago' },
  ],
};
