"use client";

import { k12Request } from "./k12";
import type { SheetRows } from "../engine/parseWorkbook";
import type { ClassResult, TeacherRecord } from "../engine/types";

/**
 * The shared, online part of results: subject teachers send sheets, the form teacher accepts
 * them and computes the class, Exams & Records checks it, and a school leader approves it
 * with the stamp. Everything here needs a connection; the cards themselves are still drawn
 * on the device.
 */

export type ReviewStatus = "draft" | "awaiting_qa" | "awaiting_approval" | "approved" | "returned";
export type SubmissionStatus = "submitted" | "accepted" | "returned";
export type ReviewAction = "submit" | "qa_pass" | "qa_return" | "approve" | "approval_return" | "reopen";

export interface TermRef {
  session?: string;
  term?: string;
}

export interface SubmissionSummary {
  students: number;
  scored: number;
  components: string[];
  warnings: string[];
}

export interface SubmissionInfo {
  id: string;
  status: SubmissionStatus;
  note: string | null;
  submittedAt: string;
  updatedAt?: string;
  summary?: SubmissionSummary | null;
  source?: "excel" | "table";
  fileName?: string | null;
  submittedBy?: string | null;
  reviewedBy?: string | null;
}

export interface MyWork {
  session: string;
  term: string;
  isApprover: boolean;
  isExamsOfficer: boolean;
  hasStamp: boolean;
  /** Any teacher can work on any class; leaders too. */
  canDoTeacherWork?: boolean;
  allClasses?: Array<{ classId: string; className: string; review: { status: ReviewStatus; returnNote: string | null } | null; assigned: boolean }>;
  formClasses: Array<{ classId: string; className: string; review: { status: ReviewStatus; returnNote: string | null } | null }>;
  subjectClasses: Array<{
    classId: string;
    subjectId: string;
    className: string;
    subjectName: string;
    submission: SubmissionInfo | null;
    locked: boolean;
  }>;
}

export interface HistoryEntry {
  at: string;
  by: string;
  action: string;
  note: string | null;
  /** leader, form teacher, subject teacher or unassigned teacher */
  capacity?: string | null;
}

export interface ActivityEntry {
  at: string;
  action: string;
  by: string;
  capacity: string | null;
  subjectId: string | null;
  note: string | null;
}

export interface ClassBoard {
  session: string;
  term: string;
  class: { id: string; name: string };
  permissions: { isFormTeacher: boolean; canManage: boolean; canQualityCheck: boolean; canApprove: boolean; uploadSubjectIds: string[]; assignedSubjectIds?: string[] };
  hasStamp: boolean;
  activity?: ActivityEntry[];
  subjects: Array<{ subjectId: string; subjectName: string; submission: SubmissionInfo | null }>;
  review: {
    status: ReviewStatus;
    computedAt: string | null;
    computedBy: string | null;
    qaAt: string | null;
    qaBy: string | null;
    approvedAt: string | null;
    approvedBy: string | null;
    returnNote: string | null;
    returnedBy: string | null;
    history: HistoryEntry[];
    isStale: boolean;
  } | null;
}

export interface ClassReview {
  status: ReviewStatus;
  session: string;
  term: string;
  results: ClassResult;
  teacherData: TeacherRecord[] | null;
  approvedAt: string | null;
  approvedBy: string | null;
  stampUrl: string | null;
  history: HistoryEntry[];
}

export interface Queue {
  session: string;
  term: string;
  hasStamp: boolean;
  classes: Array<{
    classId: string;
    className: string;
    subjects: number;
    sheets: { submitted: number; accepted: number; returned: number };
    review: { status: ReviewStatus; computedAt: string | null; returnNote: string | null } | null;
  }>;
}

const q = (ref: TermRef = {}) => {
  const p = new URLSearchParams();
  if (ref.session) p.set("session", ref.session);
  if (ref.term) p.set("term", ref.term);
  const s = p.toString();
  return s ? `?${s}` : "";
};
const base = "/result-workflow";

export const getMyWork = (ref?: TermRef) => k12Request<MyWork>(`${base}/me${q(ref)}`);
export const getQueue = (ref?: TermRef) => k12Request<Queue>(`${base}/queue${q(ref)}`);
export const getClassBoard = (classId: string, ref?: TermRef) => k12Request<ClassBoard>(`${base}/classes/${classId}${q(ref)}`);
export const getSubmission = (id: string) =>
  k12Request<SubmissionInfo & { sheets: SheetRows[]; classId: string; subjectId: string }>(`${base}/submissions/${id}`);

export const sendSubmission = (input: TermRef & {
  classId: string;
  subjectId: string;
  sheets: SheetRows[];
  summary: SubmissionSummary;
  source: "excel" | "table";
  fileName?: string;
}) => k12Request<{ id: string; status: SubmissionStatus }>(`${base}/submissions`, { method: "PUT", json: input });

export const acceptSubmission = (id: string) => k12Request(`${base}/submissions/${id}/accept`, { method: "POST", json: {} });
export const returnSubmission = (id: string, note: string) => k12Request(`${base}/submissions/${id}/return`, { method: "POST", json: { note } });

export const getClassReview = (classId: string, ref?: TermRef) => k12Request<ClassReview>(`${base}/classes/${classId}/results${q(ref)}`);
export const saveComputed = (classId: string, input: TermRef & { results: ClassResult; teacherData?: TeacherRecord[] }) =>
  k12Request<{ status: ReviewStatus }>(`${base}/classes/${classId}/results`, { method: "PUT", json: input });
export const moveReview = (classId: string, action: ReviewAction, input: TermRef & { note?: string } = {}) =>
  k12Request<{ status: ReviewStatus }>(`${base}/classes/${classId}/results/${action}`, { method: "POST", json: input });

export interface WorkflowSettings {
  stampUrl: string | null;
  examsOfficers: Array<{ id: string; name: string }>;
}
export const getWorkflowSettings = () => k12Request<WorkflowSettings>(`${base}/settings`);
export const setExamsOfficers = (userIds: string[]) =>
  k12Request<WorkflowSettings>(`${base}/settings/exams-officers`, { method: "PUT", json: { userIds } });
export function uploadStamp(file: File) {
  const form = new FormData();
  form.append("file", file);
  return k12Request<{ stampUrl: string }>(`${base}/settings/stamp`, { method: "POST", form });
}
export const removeStamp = () => k12Request<{ stampUrl: null }>(`${base}/settings/stamp`, { method: "DELETE" });

/** The stamp picture as bytes for the PDF; null when it cannot be fetched. */
export async function fetchStampBytes(url: string): Promise<{ bytes: Uint8Array; type: "png" | "jpg" } | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    const png = bytes[0] === 0x89 && bytes[1] === 0x50;
    const jpg = bytes[0] === 0xff && bytes[1] === 0xd8;
    return png || jpg ? { bytes, type: png ? "png" : "jpg" } : null;
  } catch {
    return null;
  }
}

/** Plain words for each status, as people in a school say them. */
export const REVIEW_WORDS: Record<ReviewStatus, string> = {
  draft: "Computed, not sent yet",
  awaiting_qa: "With Exams & Records",
  awaiting_approval: "Waiting for approval",
  approved: "Approved and stamped",
  returned: "Sent back to the form teacher",
};
export const SUBMISSION_WORDS: Record<SubmissionStatus, string> = {
  submitted: "Sent, waiting for the form teacher",
  accepted: "Accepted",
  returned: "Sent back to fix",
};
