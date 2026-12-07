import { paraApi } from "../baseApi";

// ---------------------------------------------------------------------------
// Report card endpoints
//
// The life of a report card: a teacher or admin makes it (it starts as
// "pending", awaiting approval), an admin approves or returns it, then
// publishes it. Only published cards reach students and parents.
// ---------------------------------------------------------------------------

export type ReportCardStatus = "pending" | "approved" | "rejected" | "published";

/** One saved report card, as listed for a class and term. */
export interface ReportCardRow {
  id: string;
  studentId: string;
  studentName: string;
  admissionNumber: string | null;
  parentName: string | null;
  parentPhone: string | null;
  status: ReportCardStatus;
  signatureStatus: "DRAFT" | "TEACHER_SIGNED" | "PRINCIPAL_APPROVED" | "PUBLISHED";
  documentUrl: string;
  bytes: number;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  publishedAt: string | null;
  rejectionReason: string | null;
  /** When this PDF was made (approving or signing does not change it). */
  generatedAt: string;
  /** Marks, comments or ratings changed after this PDF was made. */
  isStale: boolean;
}

/** What a class has for a term, checked before cards are made. */
export interface ClassReadiness {
  classId: string;
  className: string;
  session: string;
  term: string;
  students: number;
  studentsWithMarks: number;
  subjects: number;
  subjectsWithAssessments: number;
  assessments: number;
  cards: Partial<Record<ReportCardStatus, number>>;
  otherTermsWithMarks: Array<{ session: string; term: string; marks: number }>;
  ready: boolean;
}

/** A class-wide run: a printable booklet, or every student's card. */
export interface ClassReportJob {
  id: string;
  classId: string;
  session: string;
  term: string;
  format: "combined" | "individual";
  status: "processing" | "completed" | "partial" | "failed";
  documentUrl: string | null;
  bytes: number | null;
  failureReason: string | null;
  createdAt: string;
  completedAt: string | null;
  progress?: { done: number; total: number } | null;
}

export interface BulkShareResult {
  queuedWhatsApp: number;
  alreadySent: number;
  notPublished: number;
  missingContact: number;
}

const classTermQuery = (p: { session: string; term: string }) =>
  new URLSearchParams({ session: p.session, term: p.term }).toString();

const reportsApi = paraApi.injectEndpoints({
  endpoints: (builder) => ({
    // GET /reports/school/statistics?session=...&term=...
    getSchoolStatistics: builder.query<any, { session: string; term: string }>({
      query: ({ session, term }) => ({
        url: `/api/proxy/reports/school/statistics?${classTermQuery({ session, term })}`,
      }),
      providesTags: [{ type: "Statistics" }],
    }),

    // GET /reports/approval-queue?status=...
    getApprovalQueue: builder.query<any[], string | void>({
      query: (status = "pending") => ({
        url: `/api/proxy/reports/approval-queue?status=${encodeURIComponent(status as string)}`,
      }),
      transformResponse: (res: any) => (Array.isArray(res) ? res : []),
      providesTags: [{ type: "ApprovalQueue" }],
    }),

    // GET /reports/class/:id/booklet-preview?session=...&term=...
    getBookletPreview: builder.query<any, { classId: string; session: string; term: string }>({
      query: ({ classId, session, term }) => ({
        url: `/api/proxy/reports/class/${classId}/booklet-preview?${classTermQuery({ session, term })}`,
      }),
      providesTags: (_r, _e, { classId }) => [{ type: "BookletPreview", id: classId }],
    }),

    // GET /grades/report-cards/:studentId — on-the-fly grades (students: published terms only)
    getStudentReportCard: builder.query<any, { studentId: string; session: string; term: string }>({
      query: ({ studentId, session, term }) => ({
        url: `/api/proxy/grades/report-cards/${studentId}?${classTermQuery({ session, term })}`,
      }),
      providesTags: (_r, _e, { studentId }) => [{ type: "ReportCard", id: studentId }],
    }),

    // GET /reports/student/:studentId/report-card/pdf — the saved card.
    // Students get it only once it is published (404 before, 402 if fees are owed).
    getPublishedReportCard: builder.query<
      { reportCardId: string; documentUrl: string; status: string; publishedAt: string | null },
      { studentId: string; session: string; term: string }
    >({
      query: ({ studentId, session, term }) => ({
        url: `/api/proxy/reports/student/${studentId}/report-card/pdf?${classTermQuery({ session, term })}`,
      }),
      providesTags: (_r, _e, { studentId }) => [{ type: "ReportCard", id: `published-${studentId}` }],
    }),

    // GET /reports/report-cards?classId=&session=&term=
    getReportCards: builder.query<ReportCardRow[], { classId: string; session: string; term: string }>({
      query: ({ classId, session, term }) => ({
        url: `/api/proxy/reports/report-cards?${new URLSearchParams({ classId, session, term }).toString()}`,
      }),
      transformResponse: (res: any) => (Array.isArray(res) ? res : []),
      providesTags: [{ type: "ReportCard", id: "LIST" }],
    }),

    // GET /reports/class/:classId/report-cards/readiness?session=&term=
    getClassReadiness: builder.query<ClassReadiness, { classId: string; session: string; term: string }>({
      query: ({ classId, session, term }) => ({
        url: `/api/proxy/reports/class/${classId}/report-cards/readiness?${classTermQuery({ session, term })}`,
      }),
      providesTags: [{ type: "ReportCard", id: "READINESS" }],
    }),

    // GET /reports/class/:classId/report-cards/history?session=&term=
    getClassReportJobs: builder.query<ClassReportJob[], { classId: string; session: string; term: string }>({
      query: ({ classId, session, term }) => ({
        url: `/api/proxy/reports/class/${classId}/report-cards/history?${classTermQuery({ session, term })}`,
      }),
      transformResponse: (res: any) => (Array.isArray(res) ? res : []),
      providesTags: [{ type: "ReportCard", id: "JOBS" }],
    }),

    // GET /reports/class/:classId/report-cards/status?recordId=
    getClassReportJob: builder.query<ClassReportJob, { classId: string; recordId: string }>({
      query: ({ classId, recordId }) => ({
        url: `/api/proxy/reports/class/${classId}/report-cards/status?recordId=${encodeURIComponent(recordId)}`,
      }),
    }),

    // POST /reports/class/:classId/report-cards/queue?session=&term=&format=&templateId=
    queueClassReportCards: builder.mutation<
      { recordId: string; status: string; format: string; alreadyRunning?: boolean },
      { classId: string; session: string; term: string; format: "combined" | "individual"; templateId?: string }
    >({
      query: ({ classId, ...params }) => ({
        url: `/api/proxy/reports/class/${classId}/report-cards/queue`,
        method: "POST",
        params,
      }),
      invalidatesTags: [{ type: "ReportCard", id: "JOBS" }],
    }),

    // GET /reports/student/:studentId/:classId/report-card/pdf — make (or remake) one card
    queueStudentReportCard: builder.mutation<
      any,
      { studentId: string; classId: string; session: string; term: string; templateId?: string; regenerate?: boolean }
    >({
      query: ({ studentId, classId, session, term, templateId, regenerate }) => ({
        url: `/api/proxy/reports/student/${studentId}/${classId}/report-card/pdf`,
        params: {
          session,
          term,
          ...(templateId ? { templateId } : {}),
          ...(regenerate ? { regenerate: "true" } : {}),
        },
      }),
    }),

    // POST /reports/approve
    approveReports: builder.mutation<
      { processed: number; failed: number; errors: Array<{ reportCardId: string; error: string }> },
      { action: "approve" | "reject" | "publish"; reportCardIds: string[]; rejectionReason?: string }
    >({
      query: (body) => ({ url: "/api/proxy/reports/approve", method: "POST", data: body }),
      invalidatesTags: [
        { type: "ApprovalQueue" },
        { type: "ReportCard", id: "LIST" },
        { type: "ReportCard", id: "READINESS" },
      ],
    }),

    // POST /reports/submit-for-approval
    submitForApproval: builder.mutation<any, any>({
      query: (body) => ({ url: "/api/proxy/reports/submit-for-approval", method: "POST", data: body }),
      invalidatesTags: [{ type: "ApprovalQueue" }],
    }),

    // POST /reports/generate-and-notify
    generateAndNotify: builder.mutation<any, any>({
      query: (body) => ({ url: "/api/proxy/reports/generate-and-notify", method: "POST", data: body }),
      invalidatesTags: [{ type: "ReportCard", id: "LIST" }, { type: "Report" }],
    }),

    // DELETE /reports/report-cards/:id
    deleteReportCard: builder.mutation<any, string>({
      query: (id) => ({ url: `/api/proxy/reports/report-cards/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "ReportCard", id: "LIST" }, { type: "ReportCard", id: "READINESS" }],
    }),

    // DELETE /reports/class/:classId/report-cards?session=&term= (admins)
    deleteClassReportCards: builder.mutation<any, { classId: string; session: string; term: string }>({
      query: ({ classId, session, term }) => ({
        url: `/api/proxy/reports/class/${classId}/report-cards?${classTermQuery({ session, term })}`,
        method: "DELETE",
      }),
      invalidatesTags: [
        { type: "ReportCard", id: "LIST" },
        { type: "ReportCard", id: "JOBS" },
        { type: "ReportCard", id: "READINESS" },
      ],
    }),

    // DELETE /reports/class-jobs/:id
    deleteClassReportCardJob: builder.mutation<any, string>({
      query: (id) => ({ url: `/api/proxy/reports/class-jobs/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "ReportCard", id: "JOBS" }],
    }),

    // GET /reports/verify/:signatureProof (public verification page)
    verifyReportSignature: builder.query<
      {
        verified: boolean;
        student: { name: string; id: string; class: string; term: string; session: string };
        academicSummary: { totalScore: number; average: number; position?: string; decision?: string };
        signatures: Array<{ role: string; signerName: string; signedAt: string }>;
        verificationProof: string;
        verifiedAt: string;
      },
      string
    >({
      query: (signatureProof) => ({
        url: `/api/proxy/reports/verify/${encodeURIComponent(signatureProof)}`,
      }),
      transformResponse: (res: any, _meta, signatureProof) => {
        const d = res?.data ?? res ?? {};
        return {
          verified: !!d.isValid,
          student: {
            name: d.studentName || "",
            id: "",
            class: d.schoolName || "",
            term: d.term || "",
            session: d.session || "",
          },
          academicSummary: {
            totalScore: Number(d.summary?.totalScore) || 0,
            average: Number(d.summary?.average) || 0,
            position: d.summary?.position || undefined,
          },
          signatures: (d.signatures || []).map((s: any) => ({
            role: s.role,
            signerName: s.signedBy,
            signedAt: s.signedAt,
          })),
          verificationProof: signatureProof,
          verifiedAt: new Date().toISOString(),
        };
      },
    }),

    // GET /reports/:id/audit-trail
    getReportAuditTrail: builder.query<any[], string>({
      query: (id) => ({ url: `/api/proxy/reports/${id}/audit-trail` }),
      transformResponse: (res: any) => {
        const data = res?.data ?? res;
        const entries = Array.isArray(data) ? data : Array.isArray(data?.entries) ? data.entries : [];
        return entries.map((e: any) => ({
          ...e,
          action: "Signed",
          role: e.role ?? (e.signerRole ? String(e.signerRole).replace(/_/g, " ").toLowerCase() : undefined),
        }));
      },
      providesTags: (_r, _e, id) => [{ type: "SignatureAudit", id }],
    }),

    // POST /reports/sign — the role is checked against who the user is
    signReportCard: builder.mutation<
      { results: Array<{ reportCardId: string; success: boolean; error?: string; newStatus?: string }> },
      { reportCardId: string; signerRole: "CLASS_TEACHER" | "PRINCIPAL" }
    >({
      query: ({ reportCardId, signerRole }) => ({
        url: "/api/proxy/reports/sign",
        method: "POST",
        data: { reportCardIds: [reportCardId], signerRole },
      }),
      invalidatesTags: (_r, _e, { reportCardId }) => [
        { type: "ReportCard", id: "LIST" },
        { type: "SignatureAudit", id: reportCardId },
      ],
    }),

    // POST /reports/share/bulk — tell parents of a class their published cards are ready
    bulkShareReports: builder.mutation<
      BulkShareResult,
      { classId: string; term: string; session: string; studentIds?: string[] }
    >({
      query: (body) => ({ url: "/api/proxy/reports/share/bulk", method: "POST", data: body }),
    }),

    // POST /reports/report-cards/:id/share/whatsapp
    shareReportCardWhatsapp: builder.mutation<any, { reportCardId: string; phone: string }>({
      query: ({ reportCardId, phone }) => ({
        url: `/api/proxy/reports/report-cards/${reportCardId}/share/whatsapp`,
        method: "POST",
        data: { phone },
      }),
    }),

    // POST /reports/report-cards/:id/share/email
    shareReportCardEmail: builder.mutation<any, { reportCardId: string; email: string }>({
      query: ({ reportCardId, email }) => ({
        url: `/api/proxy/reports/report-cards/${reportCardId}/share/email`,
        method: "POST",
        data: { email },
      }),
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetSchoolStatisticsQuery,
  useGetApprovalQueueQuery,
  useGetBookletPreviewQuery,
  useGetStudentReportCardQuery,
  useGetPublishedReportCardQuery,
  useGetReportCardsQuery,
  useGetClassReadinessQuery,
  useGetClassReportJobsQuery,
  useGetClassReportJobQuery,
  useLazyGetClassReportJobQuery,
  useQueueClassReportCardsMutation,
  useQueueStudentReportCardMutation,
  useApproveReportsMutation,
  useSubmitForApprovalMutation,
  useGenerateAndNotifyMutation,
  useDeleteReportCardMutation,
  useDeleteClassReportCardsMutation,
  useDeleteClassReportCardJobMutation,
  useVerifyReportSignatureQuery,
  useLazyVerifyReportSignatureQuery,
  useGetReportAuditTrailQuery,
  useSignReportCardMutation,
  useBulkShareReportsMutation,
  useShareReportCardWhatsappMutation,
  useShareReportCardEmailMutation,
} = reportsApi;
