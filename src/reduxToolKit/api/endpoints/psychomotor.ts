import { paraApi } from "../baseApi";

/** Ratings by trait, 1–5, as the rating form edits them. */
export type TraitRatings = Record<string, number>;

export interface SavePsychomotorPayload {
  studentId: string;
  session: string;
  term: string;
  affective: TraitRatings;
  psychomotor: TraitRatings;
  /** Replace earlier ratings for the term instead of averaging with them. */
  replace?: boolean;
}

export interface PsychomotorRecord {
  id?: string;
  studentId: string;
  term: string;
  session: string;
  ratings?: { affective?: Record<string, number | null>; psychomotor?: Record<string, number | null> };
  updatedAt?: string;
  createdAt?: string;
}

// ---------------------------------------------------------------------------
// Psychomotor & affective ratings, per student per term.
// ---------------------------------------------------------------------------
const psychomotorApi = paraApi.injectEndpoints({
  endpoints: (builder) => ({
    // POST /psychomotor/ratings
    savePsychomotorRatings: builder.mutation<PsychomotorRecord, SavePsychomotorPayload>({
      query: (body) => ({
        url: "/api/proxy/psychomotor/ratings",
        method: "POST",
        data: body,
      }),
      invalidatesTags: (_r, _e, { studentId, session, term }) => [
        { type: "PsychomotorRating", id: `${studentId}|${session}|${term}` },
        { type: "ReportCard", id: "LIST" },
      ],
    }),

    // GET /psychomotor/ratings?studentId=&session=&term= — the student's record for the term, if any
    getPsychomotorRatings: builder.query<
      PsychomotorRecord | null,
      { studentId: string; session: string; term: string }
    >({
      query: (params) => ({
        url: "/api/proxy/psychomotor/ratings",
        params,
      }),
      transformResponse: (res: any) => {
        const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        return list[0] ?? null;
      },
      providesTags: (_r, _e, { studentId, session, term }) => [
        { type: "PsychomotorRating", id: `${studentId}|${session}|${term}` },
      ],
    }),
  }),
  overrideExisting: true,
});

export const {
  useSavePsychomotorRatingsMutation,
  useGetPsychomotorRatingsQuery,
  useLazyGetPsychomotorRatingsQuery,
} = psychomotorApi;

export default psychomotorApi;
