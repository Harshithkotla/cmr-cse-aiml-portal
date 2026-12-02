export type LeadershipCategory = 'principal' | 'dean' | 'hod';

export interface LeadershipProfile {
  id: string;
  category: LeadershipCategory;
  order: number;
  role: string;
  name: string;
  designation: string;
  qualification: string;
  department: string;
  image: string;
  bio: string;
}

export interface FacultyMember {
  id: string;
  order: number;
  name: string;
  designation: string;
  qualification: string;
  department: string;
  jntuId: string;
  subjects: string[];
  image: string;
  bio: string;
  active: boolean;
}

export interface SubjectItem {
  id: string;
  code: string;
  name: string;
}

export type RecordingStatus = 'published' | 'archived';

export interface ClassRecording {
  id: string;
  facultyId: string;
  teacherUserId: string;
  title: string;
  subject: string;
  unit: string;
  topic: string;
  academicYear?: string;
  recordingDate: string;
  archiveUrl: string;
  archiveId: string;
  embedUrl: string;
  status: RecordingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherAccount {
  id: string;
  username: string;
  name: string;
  email: string;
  facultyId: string;
  active: boolean;
  mustChangePassword?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: 'admin' | 'teacher';
  facultyId?: string;
  email?: string;
  mustChangePassword?: boolean;
}

export type ResourceFileType = 'PDF' | 'PPT' | 'PPTX';
export type ResourceStatus = 'published' | 'draft';

export interface StudyMaterial {
  id: string;
  facultyId: string;
  teacherUserId: string;
  facultyName?: string;
  department?: string;
  title: string;
  subject: string;
  unit: string;
  topic: string;
  description: string;
  fileType: ResourceFileType;
  fileName: string;
  fileSizeBytes: number;
  archiveIdentifier: string;
  archiveUrl: string;
  downloadUrl: string;
  previewUrl?: string;
  status: ResourceStatus;
  academicYear?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicPortalData {
  leadership: LeadershipProfile[];
  faculty: FacultyMember[];
  recordings: ClassRecording[];
  resources: StudyMaterial[];
  subjects: SubjectItem[];
  source: 'github' | 'local';
}
