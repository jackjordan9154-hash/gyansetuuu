export type UserRole = 'student' | 'teacher' | 'school_admin' | 'parent' | 'super_admin';

export type VerificationStatus = 'pending' | 'verified' | 'rejected';

export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  classLevel?: string;
  board?: string;
  schoolId?: string;
  schoolName?: string;
  state?: string;
  city?: string;
  preferredLanguage: string;
  subjectsTaught?: string;
  classesTaught?: string;
  verificationStatus: VerificationStatus;
  parentalConsentConfirmed?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface School {
  id: string;
  name: string;
  board: 'CBSE' | 'ICSE' | 'ISC' | 'NCERT' | 'State Board';
  address?: string;
  city: string;
  district?: string;
  state: string;
  officialEmail?: string;
  contactPhone?: string;
  adminUid: string;
  adminName?: string;
  description?: string;
  verificationStatus: VerificationStatus;
  studentCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LearningResource {
  id: string;
  title: string;
  description?: string;
  resourceType: string;
  board: string;
  session: string;
  classLevel: string;
  subject: string;
  chapter: string;
  language: string;
  contributorUid: string;
  contributorName: string;
  schoolId: string;
  schoolName: string;
  visibility: 'public' | 'school_private';
  approvalStatus: 'pending' | 'approved' | 'rejected';
  fileName?: string;
  fileType?: string;
  contentMarkdown?: string;
  copyrightDeclared: boolean;
  version: number;
  ratingSum?: number;
  ratingCount?: number;
  downloadCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuizQuestion {
  id: string;
  type: 'mcq' | 'true_false' | 'fill_blank' | 'numerical' | 'short_answer';
  topic: string;
  question: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
  marks: number;
}

export interface Quiz {
  id: string;
  title: string;
  category: string;
  board: string;
  classLevel: string;
  subject: string;
  chapter?: string;
  durationMinutes: number;
  creatorUid: string;
  creatorName?: string;
  schoolId?: string;
  visibility: 'public' | 'school_private';
  questions: QuizQuestion[];
  createdAt?: unknown;
}

export interface QuizAttempt {
  id: string;
  userId: string;
  quizId: string;
  quizTitle: string;
  subject: string;
  classLevel?: string;
  score: number;
  totalMarks: number;
  percentage: number;
  timeSpentSeconds: number;
  strongTopics?: string[];
  weakTopics?: string[];
  createdAt?: unknown;
}

export interface StudyTask {
  id: string;
  userId: string;
  title: string;
  subject: string;
  taskType: 'study' | 'assignment' | 'revision' | 'exam';
  dueDate: string;
  timeSlot?: string;
  dayOfWeek?: string;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BookmarkItem {
  id: string;
  userId: string;
  targetId: string;
  targetType: 'resource' | 'chapter';
  title: string;
  subject?: string;
  board?: string;
  classLevel?: string;
  createdAt?: unknown;
}

export interface Assignment {
  id: string;
  teacherUid: string;
  teacherName: string;
  schoolId: string;
  classLevel: string;
  subject: string;
  title: string;
  description?: string;
  dueDate: string;
  maxMarks: number;
  createdAt?: unknown;
}

export interface Submission {
  id: string;
  assignmentId: string;
  assignmentTitle?: string;
  studentUid: string;
  studentName: string;
  schoolId: string;
  content: string;
  status: 'submitted' | 'reviewed';
  feedback?: string;
  marksAwarded?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolConnection {
  id: string;
  fromSchoolId: string;
  fromSchoolName: string;
  toSchoolId: string;
  toSchoolName: string;
  requesterUid: string;
  purpose: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolProject {
  id: string;
  title: string;
  category: string;
  description: string;
  hostSchoolId: string;
  hostSchoolName: string;
  creatorUid: string;
  targetClasses?: string;
  eventDate: string;
  status: 'open' | 'active' | 'completed';
  participantsCount?: number;
  createdAt?: unknown;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  scope: 'platform' | 'school';
  schoolId?: string;
  authorUid: string;
  authorName: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: string;
  read: boolean;
  link?: string;
  createdAt?: unknown;
}

export interface ResourceReport {
  id: string;
  resourceId: string;
  resourceTitle: string;
  reporterUid: string;
  reason: string;
  details?: string;
  status: 'open' | 'resolved';
  createdAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail?: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export interface ParentStudentLink {
  id: string;
  parentUid: string;
  parentEmail: string;
  studentUid?: string;
  studentEmail: string;
  studentName: string;
  status: 'pending' | 'verified';
  createdAt?: unknown;
}

export interface ChapterData {
  id: string;
  board: 'NCERT' | 'CBSE' | 'ICSE' | 'ISC';
  session: string;
  classLevel: string;
  subject: string;
  chapterNumber: number;
  title: string;
  officialSource: string;
  sourceUrl: string;
  lastVerifiedDate: string;
  reviewStatus: 'verified' | 'awaiting_verification';
  introduction: string;
  learningObjectives: string[];
  topics: { heading: string; summary: string }[];
  detailedNotes: string;
  definitions: { term: string; meaning: string }[];
  importantTerms: string[];
  diagramDescription: string;
  tableData?: { headers: string[]; rows: string[][] };
  formulas: { name: string; expression: string; units: string }[];
  derivations: { title: string; steps: string[] }[];
  solvedExamples: { problem: string; solution: string }[];
  realLifeApplications: string[];
  importantQuestions: string[];
  shortQuestions: { q: string; a: string }[];
  longQuestions: { q: string; a: string }[];
  applicationQuestions: { q: string; a: string }[];
  mcqs: { question: string; options: string[]; answer: string; explanation: string }[];
  practiceExercises: string[];
  summary: string;
  quickRevision: string[];
  flashcards: { front: string; back: string }[];
  glossary: { word: string; definition: string }[];
  references: { label: string; url: string }[];
  availableLanguages: string[];
}
