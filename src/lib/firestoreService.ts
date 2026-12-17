import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit,
  orderBy,
  increment,
} from 'firebase/firestore';
import { db, auth, serverTimestamp, handleFirestoreError, OperationType } from './firebase.ts';
import type {
  School,
  LearningResource,
  Quiz,
  QuizAttempt,
  StudyTask,
  BookmarkItem,
  Assignment,
  Submission,
  SchoolConnection,
  SchoolProject,
  Announcement,
  NotificationItem,
  ResourceReport,
  AuditLog,
  UserProfile,
  ParentStudentLink,
} from '../types/index.ts';

function slugId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

// --- Schools ---
export async function fetchVerifiedSchools(): Promise<School[]> {
  try {
    const q = query(
      collection(db, 'schools'),
      where('verificationStatus', '==', 'verified'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<School, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'schools');
  }
}

export async function fetchAllSchoolsAdmin(): Promise<School[]> {
  try {
    const q = query(collection(db, 'schools'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<School, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'schools');
  }
}

export async function registerSchool(
  data: Omit<School, 'id' | 'adminUid' | 'verificationStatus' | 'createdAt' | 'updatedAt'>,
  isAdmin = false,
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required to register a school.');
  const id = slugId('sch');
  const payload: Record<string, unknown> = {
    name: data.name.trim().slice(0, 160),
    board: data.board,
    city: data.city.trim().slice(0, 80),
    state: data.state.trim().slice(0, 80),
    adminUid: uid,
    verificationStatus: isAdmin ? 'verified' : 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (data.address) payload.address = data.address.trim().slice(0, 260);
  if (data.district) payload.district = data.district.trim().slice(0, 80);
  if (data.officialEmail) payload.officialEmail = data.officialEmail.trim().slice(0, 160);
  if (data.contactPhone) payload.contactPhone = data.contactPhone.trim().slice(0, 40);
  if (data.adminName) payload.adminName = data.adminName.trim().slice(0, 120);
  if (data.description) payload.description = data.description.trim().slice(0, 1000);
  if (typeof data.studentCount === 'number') payload.studentCount = Math.max(0, Math.min(100000, Math.floor(data.studentCount)));

  try {
    await setDoc(doc(db, 'schools', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `schools/${id}`);
  }
}

export async function fetchSchoolById(schoolId: string): Promise<School | null> {
  if (!schoolId) return null;
  try {
    const snap = await getDoc(doc(db, 'schools', schoolId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<School, 'id'>) };
  } catch {
    return null;
  }
}

export async function updateSchoolProfile(
  schoolId: string,
  updates: Partial<Pick<School, 'name' | 'address' | 'city' | 'district' | 'state' | 'officialEmail' | 'contactPhone' | 'adminName' | 'description' | 'studentCount'>>,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'schools', schoolId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `schools/${schoolId}`);
  }
}

export async function updateSchoolVerification(
  schoolId: string,
  status: 'verified' | 'rejected' | 'pending',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'schools', schoolId), {
      verificationStatus: status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `schools/${schoolId}`);
  }
}

// --- Learning Resources (GyanSetu Notes) ---
export async function fetchPublicApprovedResources(): Promise<LearningResource[]> {
  try {
    const q = query(
      collection(db, 'learning_resources'),
      where('visibility', '==', 'public'),
      where('approvalStatus', '==', 'approved'),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LearningResource, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'learning_resources');
  }
}

export async function fetchSchoolPrivateResources(schoolId: string): Promise<LearningResource[]> {
  if (!schoolId || !auth.currentUser) return [];
  try {
    const q = query(
      collection(db, 'learning_resources'),
      where('visibility', '==', 'school_private'),
      where('schoolId', '==', schoolId),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LearningResource, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'learning_resources');
  }
}

export async function fetchMyUploadedResources(): Promise<LearningResource[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = query(
      collection(db, 'learning_resources'),
      where('contributorUid', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LearningResource, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'learning_resources');
  }
}

export async function fetchAllResourcesForModeration(schoolId?: string): Promise<LearningResource[]> {
  try {
    const q = schoolId
      ? query(collection(db, 'learning_resources'), where('schoolId', '==', schoolId), limit(80))
      : query(collection(db, 'learning_resources'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LearningResource, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'learning_resources');
  }
}

export async function uploadLearningResource(
  data: {
    title: string;
    description?: string;
    resourceType: string;
    board: string;
    session: string;
    classLevel: string;
    subject: string;
    chapter: string;
    language: string;
    contributorName: string;
    schoolId: string;
    schoolName: string;
    visibility: 'public' | 'school_private';
    fileName?: string;
    fileType?: string;
    contentMarkdown?: string;
    copyrightDeclared: boolean;
  },
  isAdmin = false,
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required to upload resources.');
  if (!data.copyrightDeclared) throw new Error('You must accept the copyright originality declaration.');

  const id = slugId('res');
  const payload: Record<string, unknown> = {
    title: data.title.trim().slice(0, 180),
    description: (data.description || '').trim().slice(0, 1500),
    resourceType: data.resourceType.slice(0, 48),
    board: data.board.slice(0, 40),
    session: data.session.slice(0, 24),
    classLevel: data.classLevel.slice(0, 32),
    subject: data.subject.trim().slice(0, 80),
    chapter: data.chapter.trim().slice(0, 160),
    language: data.language.slice(0, 40),
    contributorUid: uid,
    contributorName: data.contributorName.trim().slice(0, 120),
    schoolId: (data.schoolId || 'independent').slice(0, 128),
    schoolName: (data.schoolName || 'Independent Learner').slice(0, 160),
    visibility: data.visibility,
    approvalStatus: isAdmin ? 'approved' : 'pending',
    fileName: (data.fileName || 'study-note.md').slice(0, 180),
    fileType: (data.fileType || 'Notes / Markdown').slice(0, 40),
    contentMarkdown: (data.contentMarkdown || '').slice(0, 15000),
    copyrightDeclared: true,
    version: 1,
    ratingSum: 0,
    ratingCount: 0,
    downloadCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'learning_resources', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `learning_resources/${id}`);
  }
}

export async function moderateResource(
  resourceId: string,
  approvalStatus: 'approved' | 'rejected' | 'pending',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'learning_resources', resourceId), {
      approvalStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `learning_resources/${resourceId}`);
  }
}

export async function rateOrTrackResource(resourceId: string, stars?: number, isDownload?: boolean): Promise<void> {
  if (!auth.currentUser) return;
  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (stars && stars >= 1 && stars <= 5) {
    updates.ratingSum = increment(stars);
    updates.ratingCount = increment(1);
  }
  if (isDownload) {
    updates.downloadCount = increment(1);
  }
  try {
    await updateDoc(doc(db, 'learning_resources', resourceId), updates);
  } catch {
    // non-fatal for seed resources not yet persisted in Firestore
  }
}

// --- Quizzes & Attempts ---
export async function fetchPublicQuizzes(): Promise<Quiz[]> {
  try {
    const q = query(collection(db, 'quizzes'), where('visibility', '==', 'public'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Quiz, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quizzes');
  }
}

export async function createQuizDoc(data: Omit<Quiz, 'id' | 'creatorUid' | 'createdAt'>): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required.');
  const id = slugId('quiz');
  try {
    await setDoc(doc(db, 'quizzes', id), {
      ...data,
      title: data.title.trim().slice(0, 180),
      creatorUid: uid,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `quizzes/${id}`);
  }
}

export async function saveQuizAttempt(data: Omit<QuizAttempt, 'id' | 'userId' | 'createdAt'>): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in to save your quiz score.');
  const id = slugId('att');
  try {
    await setDoc(doc(db, 'quiz_attempts', id), {
      userId: uid,
      quizId: data.quizId.slice(0, 128),
      quizTitle: data.quizTitle.slice(0, 180),
      subject: data.subject.slice(0, 80),
      classLevel: (data.classLevel || 'Class 10').slice(0, 32),
      score: Number(data.score),
      totalMarks: Math.max(1, Number(data.totalMarks)),
      percentage: Math.min(100, Math.max(0, Number(data.percentage))),
      timeSpentSeconds: Math.max(0, Math.floor(data.timeSpentSeconds)),
      strongTopics: (data.strongTopics || []).slice(0, 20),
      weakTopics: (data.weakTopics || []).slice(0, 20),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `quiz_attempts/${id}`);
  }
}

export async function fetchMyQuizAttempts(): Promise<QuizAttempt[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = query(
      collection(db, 'quiz_attempts'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuizAttempt, 'id'>) }));
  } catch {
    // Fallback without orderBy if composite index is still building
    try {
      const q = query(collection(db, 'quiz_attempts'), where('userId', '==', uid), limit(30));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuizAttempt, 'id'>) }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'quiz_attempts');
    }
  }
}

// --- Study Planner Tasks ---
export async function fetchMyStudyTasks(): Promise<StudyTask[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = query(collection(db, 'study_tasks'), where('userId', '==', uid), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudyTask, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'study_tasks');
  }
}

export async function createStudyTask(
  data: Omit<StudyTask, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in to save study tasks.');
  const id = slugId('task');
  try {
    await setDoc(doc(db, 'study_tasks', id), {
      userId: uid,
      title: data.title.trim().slice(0, 160),
      subject: data.subject.trim().slice(0, 80),
      taskType: data.taskType,
      dueDate: data.dueDate.slice(0, 32),
      timeSlot: (data.timeSlot || '06:00 PM').slice(0, 40),
      dayOfWeek: (data.dayOfWeek || 'Monday').slice(0, 20),
      priority: data.priority,
      completed: Boolean(data.completed),
      notes: (data.notes || '').trim().slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `study_tasks/${id}`);
  }
}

export async function updateStudyTask(
  taskId: string,
  updates: Partial<Pick<StudyTask, 'title' | 'subject' | 'taskType' | 'dueDate' | 'timeSlot' | 'dayOfWeek' | 'priority' | 'completed' | 'notes'>>,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'study_tasks', taskId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `study_tasks/${taskId}`);
  }
}

export async function deleteStudyTask(taskId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'study_tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `study_tasks/${taskId}`);
  }
}

// --- Bookmarks ---
export async function fetchMyBookmarks(): Promise<BookmarkItem[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = query(collection(db, 'bookmarks'), where('userId', '==', uid), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BookmarkItem, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bookmarks');
  }
}

export async function addBookmark(data: Omit<BookmarkItem, 'id' | 'userId' | 'createdAt'>): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in to bookmark items.');
  const id = slugId('bm');
  try {
    await setDoc(doc(db, 'bookmarks', id), {
      userId: uid,
      targetId: data.targetId.slice(0, 128),
      targetType: data.targetType,
      title: data.title.slice(0, 180),
      subject: (data.subject || '').slice(0, 80),
      board: (data.board || '').slice(0, 40),
      classLevel: (data.classLevel || '').slice(0, 32),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `bookmarks/${id}`);
  }
}

export async function removeBookmark(bookmarkId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'bookmarks', bookmarkId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `bookmarks/${bookmarkId}`);
  }
}

// --- Assignments & Submissions ---
export async function fetchSchoolAssignments(schoolId: string): Promise<Assignment[]> {
  if (!schoolId || !auth.currentUser) return [];
  try {
    const q = query(collection(db, 'assignments'), where('schoolId', '==', schoolId), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Assignment, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'assignments');
  }
}

export async function createAssignment(data: Omit<Assignment, 'id' | 'teacherUid' | 'createdAt'>): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required.');
  const id = slugId('asg');
  try {
    await setDoc(doc(db, 'assignments', id), {
      teacherUid: uid,
      teacherName: data.teacherName.slice(0, 120),
      schoolId: data.schoolId.slice(0, 128),
      classLevel: data.classLevel.slice(0, 32),
      subject: data.subject.slice(0, 80),
      title: data.title.trim().slice(0, 180),
      description: (data.description || '').trim().slice(0, 2000),
      dueDate: data.dueDate.slice(0, 32),
      maxMarks: Math.max(1, Math.min(500, Math.floor(data.maxMarks))),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `assignments/${id}`);
  }
}

export async function submitAssignmentWork(data: {
  assignmentId: string;
  assignmentTitle: string;
  studentName: string;
  schoolId: string;
  content: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required.');
  const id = slugId('sub');
  try {
    await setDoc(doc(db, 'submissions', id), {
      assignmentId: data.assignmentId.slice(0, 128),
      assignmentTitle: data.assignmentTitle.slice(0, 180),
      studentUid: uid,
      studentName: data.studentName.slice(0, 120),
      schoolId: data.schoolId.slice(0, 128),
      content: data.content.trim().slice(0, 5000),
      status: 'submitted',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `submissions/${id}`);
  }
}

export async function fetchSchoolSubmissions(schoolId: string): Promise<Submission[]> {
  if (!schoolId || !auth.currentUser) return [];
  try {
    const q = query(collection(db, 'submissions'), where('schoolId', '==', schoolId), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Submission, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'submissions');
  }
}

export async function fetchMySubmissions(): Promise<Submission[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = query(collection(db, 'submissions'), where('studentUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Submission, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'submissions');
  }
}

export async function gradeSubmission(
  submissionId: string,
  marksAwarded: number,
  feedback: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'submissions', submissionId), {
      status: 'reviewed',
      marksAwarded,
      feedback: feedback.trim().slice(0, 1500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `submissions/${submissionId}`);
  }
}

// --- School Connections & Projects ---
export async function fetchSchoolConnections(schoolId: string): Promise<SchoolConnection[]> {
  if (!schoolId || !auth.currentUser) return [];
  try {
    const qFrom = query(collection(db, 'school_connections'), where('fromSchoolId', '==', schoolId), limit(30));
    const qTo = query(collection(db, 'school_connections'), where('toSchoolId', '==', schoolId), limit(30));
    const [sFrom, sTo] = await Promise.all([getDocs(qFrom), getDocs(qTo)]);
    const map = new Map<string, SchoolConnection>();
    [...sFrom.docs, ...sTo.docs].forEach((d) => {
      map.set(d.id, { id: d.id, ...(d.data() as Omit<SchoolConnection, 'id'>) });
    });
    return Array.from(map.values());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'school_connections');
  }
}

export async function requestSchoolConnection(data: {
  fromSchoolId: string;
  fromSchoolName: string;
  toSchoolId: string;
  toSchoolName: string;
  purpose: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required.');
  const id = slugId('conn');
  try {
    await setDoc(doc(db, 'school_connections', id), {
      fromSchoolId: data.fromSchoolId.slice(0, 128),
      fromSchoolName: data.fromSchoolName.slice(0, 160),
      toSchoolId: data.toSchoolId.slice(0, 128),
      toSchoolName: data.toSchoolName.slice(0, 160),
      requesterUid: uid,
      purpose: data.purpose.trim().slice(0, 500),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `school_connections/${id}`);
  }
}

export async function respondSchoolConnection(
  connectionId: string,
  status: 'accepted' | 'declined',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'school_connections', connectionId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `school_connections/${connectionId}`);
  }
}

export async function fetchSchoolProjects(): Promise<SchoolProject[]> {
  try {
    const q = query(
      collection(db, 'school_projects'),
      where('status', 'in', ['open', 'active', 'completed']),
      limit(40),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SchoolProject, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'school_projects');
  }
}

export async function createSchoolProject(
  data: Omit<SchoolProject, 'id' | 'creatorUid' | 'createdAt' | 'participantsCount'>,
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required.');
  const id = slugId('proj');
  try {
    await setDoc(doc(db, 'school_projects', id), {
      title: data.title.trim().slice(0, 180),
      category: data.category.trim().slice(0, 60),
      description: data.description.trim().slice(0, 1500),
      hostSchoolId: data.hostSchoolId.slice(0, 128),
      hostSchoolName: data.hostSchoolName.slice(0, 160),
      creatorUid: uid,
      targetClasses: (data.targetClasses || 'Classes 6–12').slice(0, 80),
      eventDate: data.eventDate.slice(0, 40),
      status: data.status,
      participantsCount: 1,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `school_projects/${id}`);
  }
}

// --- Announcements, Notifications, Reports, Audit Logs, Users (Admin) ---
export async function fetchAnnouncements(schoolId?: string): Promise<Announcement[]> {
  try {
    const qPlatform = query(collection(db, 'announcements'), where('scope', '==', 'platform'), limit(20));
    const results: Announcement[] = [];
    const platSnap = await getDocs(qPlatform);
    platSnap.docs.forEach((d) => results.push({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) }));

    if (schoolId && auth.currentUser) {
      const qSchool = query(collection(db, 'announcements'), where('schoolId', '==', schoolId), limit(20));
      const schSnap = await getDocs(qSchool);
      schSnap.docs.forEach((d) => {
        if (!results.find((r) => r.id === d.id)) {
          results.push({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) });
        }
      });
    }
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'announcements');
  }
}

export async function createAnnouncement(data: {
  title: string;
  body: string;
  scope: 'platform' | 'school';
  schoolId?: string;
  authorName: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required.');
  const id = slugId('ann');
  const payload: Record<string, unknown> = {
    title: data.title.trim().slice(0, 180),
    body: data.body.trim().slice(0, 2000),
    scope: data.scope,
    authorUid: uid,
    authorName: data.authorName.slice(0, 120),
    createdAt: serverTimestamp(),
  };
  if (data.schoolId) payload.schoolId = data.schoolId.slice(0, 128);
  try {
    await setDoc(doc(db, 'announcements', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `announcements/${id}`);
  }
}

export async function fetchMyNotifications(): Promise<NotificationItem[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = query(collection(db, 'notifications'), where('userId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function createResourceReport(data: {
  resourceId: string;
  resourceTitle: string;
  reason: string;
  details?: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required to submit a moderation report.');
  const id = slugId('rep');
  try {
    await setDoc(doc(db, 'resource_reports', id), {
      resourceId: data.resourceId.slice(0, 128),
      resourceTitle: data.resourceTitle.slice(0, 180),
      reporterUid: uid,
      reason: data.reason.slice(0, 80),
      details: (data.details || '').trim().slice(0, 800),
      status: 'open',
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `resource_reports/${id}`);
  }
}

export async function fetchAdminUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserVerificationAdmin(
  userId: string,
  verificationStatus: 'verified' | 'rejected' | 'pending',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', userId), {
      verificationStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function fetchAdminReports(): Promise<ResourceReport[]> {
  try {
    const snap = await getDocs(query(collection(db, 'resource_reports'), limit(60)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ResourceReport, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'resource_reports');
  }
}

export async function resolveReportAdmin(reportId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'resource_reports', reportId), { status: 'resolved' });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `resource_reports/${reportId}`);
  }
}

export async function writeAuditLog(action: string, targetType: string, targetId: string, summary: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await addDoc(collection(db, 'audit_logs'), {
      actorUid: user.uid,
      actorEmail: user.email || '',
      action: action.slice(0, 80),
      targetType: targetType.slice(0, 60),
      targetId: targetId.slice(0, 128),
      summary: summary.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch {
    // audit log best-effort
  }
}

export async function fetchAuditLogsAdmin(): Promise<AuditLog[]> {
  try {
    const snap = await getDocs(query(collection(db, 'audit_logs'), limit(80)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'audit_logs');
  }
}

// --- Parent-Student Authorized Links ---
export async function fetchMyParentLinks(): Promise<ParentStudentLink[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = query(collection(db, 'parent_student_links'), where('parentUid', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ParentStudentLink, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'parent_student_links');
  }
}

export async function createParentLinkRequest(data: {
  studentEmail: string;
  studentName: string;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  const id = slugId('plink');
  try {
    await setDoc(doc(db, 'parent_student_links', id), {
      parentUid: user.uid,
      parentEmail: (user.email || '').slice(0, 200),
      studentEmail: data.studentEmail.trim().toLowerCase().slice(0, 200),
      studentName: data.studentName.trim().slice(0, 120),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `parent_student_links/${id}`);
  }
}

export async function deleteParentLink(linkId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'parent_student_links', linkId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `parent_student_links/${linkId}`);
  }
}

export async function fetchAllParentLinksAdmin(): Promise<ParentStudentLink[]> {
  try {
    const snap = await getDocs(query(collection(db, 'parent_student_links'), limit(60)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ParentStudentLink, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'parent_student_links');
  }
}

export async function verifyParentLinkAdmin(linkId: string, status: 'verified' | 'pending'): Promise<void> {
  try {
    await updateDoc(doc(db, 'parent_student_links', linkId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `parent_student_links/${linkId}`);
  }
}
