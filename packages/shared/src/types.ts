import {
  AttendanceStatus,
  NotificationChannel,
  NotificationType,
  PaymentStatus,
  StudentStatus,
  UserRole,
} from './enums';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

export interface DashboardStats {
  totalStudents: number;
  activeStudents: number;
  debtors: number;
  attendanceRate: number;
  monthlyRevenue: number;
  monthlyAbsences: number;
  popularCourses: { courseId: string; courseName: string; studentCount: number }[];
}

export interface NotificationPayload {
  type: NotificationType;
  channel: NotificationChannel;
  recipientName: string;
  message: string;
  telegramId?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface StudentSummary {
  id: string;
  fullName: string;
  status: StudentStatus;
  groupName: string | null;
  courseName: string | null;
  paymentStatus: PaymentStatus;
}

export interface AttendanceMark {
  studentId: string;
  status: AttendanceStatus;
  lateMinutes?: number;
  comment?: string;
}
