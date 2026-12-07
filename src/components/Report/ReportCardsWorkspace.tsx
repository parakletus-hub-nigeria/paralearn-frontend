"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import Image from "next/image";
import { toast } from "sonner";
import { RootState } from "@/reduxToolKit/store";
import apiClient from "@/lib/api";
import { useSessionsAndTerms } from "@/hooks/useSessionsAndTerms";
import { useGetSchoolReportCardTemplatesQuery } from "@/reduxToolKit/api/endpoints/settings";
import {
  useApproveReportsMutation,
  useDeleteClassReportCardJobMutation,
  useDeleteClassReportCardsMutation,
  useDeleteReportCardMutation,
  useGetClassReadinessQuery,
  useGetClassReportJobQuery,
  useGetClassReportJobsQuery,
  useGetReportCardsQuery,
  useQueueClassReportCardsMutation,
  useQueueStudentReportCardMutation,
  type ClassReportJob,
  type ReportCardRow,
} from "@/reduxToolKit/api/endpoints/reports";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  CheckCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  ImageOff,
  LayoutTemplate,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  Star,
  Trash,
  Undo2,
} from "lucide-react";
import { ProductTour } from "@/components/common/ProductTour";
import { ShareReportModal } from "./ShareReportModal";
import { SignReportModal } from "./SignReportModal";
import { BulkShareReportModal } from "./BulkShareReportModal";
import { PsychomotorEvaluationModal } from "./PsychomotorEvaluationModal";

export interface WorkspaceClass {
  id: string;
  name: string;
}

interface RosterStudent {
  id: string;
  firstName: string;
  lastName: string;
  /** Admission number, when the school has set one. */
  admissionNumber: string | null;
}

type View = "home" | "check" | "booklets";

const APPROVER_ROLES = ["admin", "vp", "principal", "superadmin", "super-admin"];

const tourSteps = [
  { target: ".rc-filters", content: "First tap your class and the term.", disableBeacon: true },
  { target: ".rc-steps", content: "Then do the steps from top to bottom. Each step has one big button. A green tick means it is done." },
];

const fmtDate = (d?: string | null) =>
  d
    ? new Date(d).toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";
const errorText = (e: any, fallback: string) => e?.data?.message || e?.message || fallback;

// ── Building blocks: large targets, plain words ──────────────────────────────
type StepState = "done" | "todo" | "doing" | "waiting" | "blocked";
interface StepProps {
  n: number;
  state: StepState;
  title: string;
  text: string;
  action: React.ReactNode;
}

const STEP_LOOK: Record<StepState, { bg: string; fg: string; word: string }> = {
  done: { bg: "var(--emerald-signal)", fg: "var(--emerald-signal)", word: "Done" },
  todo: { bg: "var(--violet-ink)", fg: "var(--violet-ink)", word: "To do" },
  doing: { bg: "var(--cobalt-signal)", fg: "var(--cobalt-signal)", word: "Working" },
  waiting: { bg: "var(--border-fine)", fg: "var(--foreground-muted)", word: "Later" },
  blocked: { bg: "var(--amber-signal)", fg: "var(--amber-signal)", word: "Waiting" },
};

function Step({ n, state, title, text, action }: StepProps) {
  const look = STEP_LOOK[state];
  return (
    <li
      className="flex gap-4 p-4"
      style={{
        borderRadius: "var(--radius-lg)",
        border: `1px solid ${state === "todo" || state === "blocked" ? look.bg : "var(--border-fine)"}`,
        opacity: state === "waiting" ? 0.7 : 1,
      }}
      aria-current={state === "todo" ? "step" : undefined}
    >
      <span
        className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold text-white"
        style={{ background: look.bg, color: state === "waiting" ? "var(--foreground-muted)" : "white" }}
        aria-hidden
      >
        {state === "done" ? <Check className="w-6 h-6" /> : state === "doing" ? <Loader2 className="w-5 h-5 animate-spin" /> : n}
      </span>
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-semibold" style={{ color: "var(--foreground)" }}>{title}</h3>
          <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: look.fg }}>{look.word}</span>
        </div>
        <p className="text-base" style={{ color: "var(--foreground-muted)" }}>{text}</p>
        {action && <div className="pt-1">{action}</div>}
      </div>
    </li>
  );
}

function BigButton({
  children,
  onClick,
  variant,
  loading,
  disabled,
  color = "var(--violet-ink)",
}: {
  children: React.ReactNode;
  onClick: () => void;
  variant?: "outline";
  loading?: boolean;
  disabled?: boolean;
  color?: string;
}) {
  return (
    <Button
      onClick={onClick}
      disabled={disabled || loading}
      variant={variant === "outline" ? "outline" : "default"}
      className={`h-12 px-6 text-base gap-2 w-full sm:w-auto ${variant === "outline" ? "" : "text-white"}`}
      style={variant === "outline" ? { borderColor: color, color } : { background: color }}
    >
      {loading && <Loader2 className="w-5 h-5 animate-spin" />}
      {children}
    </Button>
  );
}

function ChoiceButton({ selected, onClick, children, small }: { selected: boolean; onClick: () => void; children: React.ReactNode; small?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`${small ? "min-h-10 px-3 text-sm" : "min-h-12 px-4 text-base"} font-medium text-left transition-colors inline-flex items-center gap-2`}
      style={{
        borderRadius: "var(--radius-lg)",
        border: `2px solid ${selected ? "var(--violet-ink)" : "var(--border-fine)"}`,
        background: selected ? "var(--violet-tint)" : "transparent",
        color: selected ? "var(--violet-ink)" : "var(--foreground)",
      }}
    >
      {selected && <Check className="w-4 h-4 shrink-0" />}
      {children}
    </button>
  );
}

function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-2 min-h-11 text-base font-medium" style={{ color: "var(--violet-ink)" }}>
      <ArrowLeft className="w-5 h-5" /> Back to the steps
    </button>
  );
}

function cardSentence(card: ReportCardRow | undefined, making: boolean): { text: string; color: string; icon: React.ReactNode } {
  if (making) return { text: "Being made…", color: "var(--cobalt-signal)", icon: <Loader2 className="w-4 h-4 animate-spin" /> };
  if (!card) return { text: "No card yet", color: "var(--foreground-muted)", icon: <FileText className="w-4 h-4" /> };
  if (card.isStale) return { text: "Out of date: marks changed after it was made", color: "var(--amber-signal)", icon: <AlertTriangle className="w-4 h-4" /> };
  if (card.status === "published") return { text: "Published: student and parents can see it", color: "var(--emerald-signal)", icon: <CheckCircle2 className="w-4 h-4" /> };
  if (card.status === "rejected") return { text: `Sent back${card.rejectionReason ? `: ${card.rejectionReason}` : ""}`, color: "var(--crimson-signal)", icon: <Undo2 className="w-4 h-4" /> };
  const signed = card.signatureStatus === "PRINCIPAL_APPROVED" ? ", signed by principal" : card.signatureStatus === "TEACHER_SIGNED" ? ", signed by class teacher" : "";
  return { text: `${card.status === "approved" ? "Approved" : "Made"}, not published yet${signed}`, color: "var(--foreground)", icon: <Clock className="w-4 h-4" /> };
}

function StudentRow(p: {
  name: string;
  admissionNumber: string | null;
  card?: ReportCardRow;
  making: boolean;
  canApprove: boolean;
  canMake: boolean;
  busy: boolean;
  onMake: () => void;
  onPublish: () => void;
  onApprove: () => void;
  onReturn: () => void;
  onSign: () => void;
  onShare: () => void;
  onRate: () => void;
  onDelete: () => void;
}) {
  const { card, making } = p;
  const s = cardSentence(card, making);
  const notPublished = card && card.status !== "published" && card.status !== "rejected";

  // The one thing to do next for this student.
  let main: React.ReactNode = null;
  if (!making && (!card || card.isStale || card.status === "rejected")) {
    main = (
      <Button className="h-11 gap-2 text-white" style={{ background: "var(--violet-ink)" }} disabled={!p.canMake} onClick={p.onMake}>
        <RefreshCw className="w-4 h-4" /> {card ? "Make again" : "Make card"}
      </Button>
    );
  } else if (!making && notPublished && p.canApprove) {
    main = (
      <Button className="h-11 gap-2 text-white" style={{ background: "var(--emerald-signal)" }} disabled={p.busy} onClick={p.onPublish}>
        <CheckCircle2 className="w-4 h-4" /> Publish
      </Button>
    );
  } else if (!making && notPublished && card.signatureStatus === "DRAFT") {
    main = (
      <Button className="h-11 gap-2 text-white" style={{ background: "var(--violet-ink)" }} onClick={p.onSign}>
        <ShieldCheck className="w-4 h-4" /> Sign
      </Button>
    );
  } else if (!making && card?.status === "published") {
    main = (
      <Button variant="outline" className="h-11 gap-2" onClick={p.onShare}>
        <Send className="w-4 h-4" /> Send to parent
      </Button>
    );
  }

  return (
    <li className="p-4 flex flex-col sm:flex-row sm:items-center gap-3" style={{ border: "1px solid var(--border-fine)", borderRadius: "var(--radius-lg)" }}>
      <div className="flex-1 min-w-0">
        <p className="text-base font-semibold" style={{ color: "var(--foreground)" }}>
          {p.name || "—"}
          {p.admissionNumber && <span className="ml-2 text-xs font-mono font-normal" style={{ color: "var(--foreground-muted)" }}>{p.admissionNumber}</span>}
        </p>
        <p className="text-sm mt-0.5 flex items-start gap-1.5" style={{ color: s.color }}>
          <span className="mt-0.5 shrink-0">{s.icon}</span>
          <span>{s.text}</span>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {card?.documentUrl && (
          <Button asChild variant="outline" className="h-11 gap-2">
            <a href={card.documentUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="w-4 h-4" /> Open card
            </a>
          </Button>
        )}
        {main}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-11 gap-1">
              More <ChevronDown className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem className="py-2.5" onSelect={p.onRate}>
              <Star className="w-4 h-4 mr-2" /> Rate behaviour and skills
            </DropdownMenuItem>
            {card && !making && (
              <>
                <DropdownMenuItem className="py-2.5" onSelect={p.onSign}>
                  <ShieldCheck className="w-4 h-4 mr-2" /> Sign the card
                </DropdownMenuItem>
                <DropdownMenuItem className="py-2.5" disabled={!p.canMake} onSelect={p.onMake}>
                  <RefreshCw className="w-4 h-4 mr-2" /> Make the card again
                </DropdownMenuItem>
                {card.status === "published" && (
                  <DropdownMenuItem className="py-2.5" onSelect={p.onShare}>
                    <Send className="w-4 h-4 mr-2" /> Send to parent
                  </DropdownMenuItem>
                )}
                {p.canApprove && card.status === "pending" && (
                  <DropdownMenuItem className="py-2.5" onSelect={p.onApprove}>
                    <CheckCircle className="w-4 h-4 mr-2" /> Approve, publish later
                  </DropdownMenuItem>
                )}
                {p.canApprove && card.status !== "rejected" && (
                  <DropdownMenuItem className="py-2.5" onSelect={p.onReturn}>
                    <Undo2 className="w-4 h-4 mr-2" /> Send back to be fixed
                  </DropdownMenuItem>
                )}
                {(p.canApprove || card.status !== "published") && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="py-2.5" style={{ color: "var(--crimson-signal)" }} onSelect={p.onDelete}>
                      <Trash className="w-4 h-4 mr-2" /> Delete the card
                    </DropdownMenuItem>
                  </>
                )}
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
}

// ── Template picker ──────────────────────────────────────────────────────────
function TemplatePicker({
  open,
  onOpenChange,
  templates,
  selectedId,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  templates: any[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const option = (id: string, name: string, description: string, thumb?: string) => {
    const selected = selectedId === id;
    return (
      <button
        key={id}
        onClick={() => {
          onSelect(id);
          onOpenChange(false);
        }}
        className="relative overflow-hidden text-left transition-all"
        style={{
          borderRadius: "var(--radius-xl)",
          border: `2px solid ${selected ? "var(--violet-ink)" : "var(--border-fine)"}`,
          boxShadow: selected ? "var(--shadow-card)" : "none",
        }}
      >
        <div className="aspect-[3/4] flex items-center justify-center overflow-hidden" style={{ background: "var(--violet-tint)" }}>
          {thumb ? (
            <Image src={thumb} alt={name} width={300} height={400} className="w-full h-full object-cover" />
          ) : id === "__active__" ? (
            <LayoutTemplate className="w-10 h-10" style={{ color: "var(--violet-ink)", opacity: 0.5 }} />
          ) : (
            <ImageOff className="h-10 w-10 text-slate-300" />
          )}
        </div>
        <div className="p-3" style={{ borderTop: "1px solid var(--border-fine)" }}>
          <p className="font-semibold text-sm truncate" style={{ color: "var(--foreground)" }}>{name}</p>
          {description && <p className="text-xs mt-0.5 line-clamp-1" style={{ color: "var(--foreground-muted)" }}>{description}</p>}
        </div>
        {selected && (
          <div className="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center" style={{ background: "var(--violet-ink)" }}>
            <CheckCircle2 className="w-4 h-4 text-white" />
          </div>
        )}
      </button>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Choose a report card template</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
          {option("__active__", "School default", "The school's first active template")}
          {templates.map((t: any) =>
            option(t.id, t.template?.name ?? "Template", t.template?.description ?? "", t.template?.thumbnailUrl),
          )}
        </div>
        {templates.length === 0 && (
          <p className="text-sm text-center" style={{ color: "var(--foreground-muted)" }}>
            No other templates are active. Add templates in School Settings.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ── Main workspace ───────────────────────────────────────────────────────────
export function ReportCardsWorkspace({
  classes,
  classesLoading,
  tourKey,
}: {
  classes: WorkspaceClass[];
  classesLoading?: boolean;
  tourKey: string;
}) {
  const { user } = useSelector((s: RootState) => s.user);
  const roles: string[] = ((user as any)?.roles || []).map((r: any) => String(r).toLowerCase());
  const canApprove = roles.some((r) => APPROVER_ROLES.includes(r));

  const [classId, setClassId] = useState("");
  const [session, setSession] = useState("");
  const [term, setTerm] = useState("");
  const [view, setView] = useState<View>("home");
  // Each screen starts at its top, so the change is seen on a phone.
  const screenTop = useRef<HTMLDivElement>(null);
  const firstView = useRef(true);
  useEffect(() => {
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    if (view !== "home") screenTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [view]);
  const [templateId, setTemplateId] = useState("__active__");
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);

  const { sessionOptions, getTermsForSession, currentSession, currentTerm } = useSessionsAndTerms();
  const termOptions = useMemo(() => (session ? getTermsForSession(session) : []), [session, getTermsForSession]);
  // Start on the school's current term, once; after that the choice is the user's.
  const defaulted = useRef(false);
  useEffect(() => {
    if (defaulted.current || !currentSession) return;
    defaulted.current = true;
    setSession(currentSession);
    setTerm(currentTerm || "");
  }, [currentSession, currentTerm]);
  useEffect(() => {
    if (!classId && classes.length === 1) setClassId(classes[0].id);
  }, [classes, classId]);

  const { data: schoolTemplates = [] } = useGetSchoolReportCardTemplatesQuery();
  const activeTemplates = useMemo(() => schoolTemplates.filter((t: any) => t.isActive), [schoolTemplates]);
  const chosenTemplate = activeTemplates.find((t: any) => t.id === templateId);
  const resolvedTemplateId = templateId === "__active__" ? undefined : templateId;

  const chosen = !!classId && !!session && !!term;
  const args = { classId, session, term };
  const className = classes.find((c) => c.id === classId)?.name || "this class";

  // ── Data ──────────────────────────────────────────────────────────────────
  const readiness = useGetClassReadinessQuery(args, { skip: !chosen });
  // Cards being made one at a time: the PDF time each student's card had
  // when it was queued ("" for none), and when it was queued.
  const [awaiting, setAwaiting] = useState<Map<string, { was: string; at: number }>>(new Map());
  const cards = useGetReportCardsQuery(args, {
    skip: !chosen,
    pollingInterval: awaiting.size ? 5000 : 0,
  });
  const jobs = useGetClassReportJobsQuery(args, { skip: !chosen });

  const cardList = cards.data ?? [];
  const cardByStudent = useMemo(() => new Map(cardList.map((c) => [c.studentId, c])), [cardList]);

  // A card is done when its PDF time changes; give up after three minutes
  // (the job failed). Checked on a timer, not only when the list changes.
  const cardByStudentRef = useRef(cardByStudent);
  cardByStudentRef.current = cardByStudent;
  useEffect(() => {
    if (!awaiting.size) return;
    const settle = () =>
      setAwaiting((prev) => {
        const next = new Map(prev);
        prev.forEach(({ was, at }, studentId) => {
          const card = cardByStudentRef.current.get(studentId);
          const now = card?.generatedAt ?? "";
          if ((card && now !== was) || Date.now() - at > 180_000) next.delete(studentId);
        });
        return next.size === prev.size ? prev : next;
      });
    settle();
    const timer = setInterval(settle, 5000);
    return () => clearInterval(timer);
  }, [awaiting.size, cardByStudent]);

  // Whole-class run in progress: the server knows, so leaving the page or
  // changing filters never loses it.
  const running = (jobs.data ?? []).find((j) => j.status === "processing");
  const live = useGetClassReportJobQuery(
    { classId, recordId: running?.id || "" },
    { skip: !running, pollingInterval: running ? 3000 : 0 },
  );
  const liveJob: ClassReportJob | undefined = running ? { ...running, ...(live.data || {}) } : undefined;
  const lastStatus = useRef<Record<string, string>>({});
  useEffect(() => {
    const job = live.data;
    if (!job || job.status === "processing") return;
    if (lastStatus.current[job.id] === job.status) return;
    lastStatus.current[job.id] = job.status;
    jobs.refetch();
    cards.refetch();
    readiness.refetch();
    if (job.status === "completed") {
      toast.success(job.format === "combined" ? "The booklet is ready. Open it from Class booklets." : "Report cards are ready to review.");
    } else if (job.status === "partial") {
      toast.warning("Finished, but some students' cards could not be made. See the details.");
    } else if (job.status === "failed") {
      toast.error(job.failureReason || "Making report cards failed");
    }
  }, [live.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Roster ────────────────────────────────────────────────────────────────
  const [students, setStudents] = useState<RosterStudent[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  useEffect(() => {
    if (!classId) {
      setStudents([]);
      return;
    }
    let cancelled = false;
    setLoadingStudents(true);
    apiClient
      .get(`/api/proxy/classes/${classId}/roster`)
      .then((res) => {
        const body = res.data?.data ?? res.data;
        const list: any[] = body?.students ?? [];
        if (cancelled) return;
        setStudents(
          list.map((s) => ({
            id: s.id,
            firstName: s.firstName || "",
            lastName: s.lastName || "",
            admissionNumber: s.studentId && s.studentId !== s.id ? s.studentId : null,
          })),
        );
      })
      .catch((e) => {
        if (!cancelled) {
          setStudents([]);
          toast.error(errorText(e?.response, "Could not load the class list"));
        }
      })
      .finally(() => !cancelled && setLoadingStudents(false));
    return () => {
      cancelled = true;
    };
  }, [classId]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const [queueClass, { isLoading: queueingClass }] = useQueueClassReportCardsMutation();
  const [queueStudent] = useQueueStudentReportCardMutation();
  const [approve, { isLoading: approving }] = useApproveReportsMutation();
  const [deleteCard] = useDeleteReportCardMutation();
  const [deleteClassCards, { isLoading: deletingAll }] = useDeleteClassReportCardsMutation();
  const [deleteJob] = useDeleteClassReportCardJobMutation();

  const ready = !!readiness.data?.ready;
  const canMake = chosen && ready && !running && !queueingClass;

  const makeForClass = async (format: "combined" | "individual") => {
    if (!canMake) return;
    try {
      const res = await queueClass({ ...args, format, templateId: resolvedTemplateId }).unwrap();
      if (res.alreadyRunning) toast.info("Report cards for this class are already being made.");
      else toast.success(format === "combined" ? "Making the booklet…" : `Making report cards for ${readiness.data?.students ?? ""} students…`);
      jobs.refetch();
    } catch (e: any) {
      toast.error(errorText(e, "Could not start"));
    }
  };

  const [startingStudents, setStartingStudents] = useState<Set<string>>(new Set());
  const makeForStudents = async (studentIds: string[], regenerate = false) => {
    if (!chosen || !ready || !studentIds.length) return;
    setStartingStudents((prev) => new Set([...prev, ...studentIds]));
    let queued = 0;
    let upToDate = 0;
    const failures: string[] = [];
    for (const studentId of studentIds) {
      try {
        const was = cardByStudent.get(studentId)?.generatedAt ?? "";
        const res: any = await queueStudent({ studentId, ...args, templateId: resolvedTemplateId, regenerate }).unwrap();
        if (res?.queued) {
          queued++;
          setAwaiting((prev) => new Map(prev).set(studentId, { was, at: Date.now() }));
        } else upToDate++;
      } catch (e: any) {
        failures.push(errorText(e, "failed"));
      }
    }
    setStartingStudents((prev) => {
      const next = new Set(prev);
      studentIds.forEach((id) => next.delete(id));
      return next;
    });
    if (queued) toast.success(`${queued} report card${queued === 1 ? " is" : "s are"} being made`);
    if (upToDate) toast.info(`${upToDate} already up to date. Use “Remake” to make a new one anyway.`);
    if (failures.length) toast.error(failures[0]);
    cards.refetch();
  };

  const [search, setSearch] = useState("");
  useEffect(() => {
    setAwaiting(new Map());
    setView("home");
  }, [classId, session, term]);

  const runApproval = async (action: "approve" | "reject" | "publish", ids: string[], rejectionReason?: string) => {
    if (!ids.length) return;
    try {
      const res = await approve({ action, reportCardIds: ids, rejectionReason }).unwrap();
      const verb = action === "approve" ? "approved" : action === "publish" ? "published" : "sent back";
      if (res.processed) toast.success(`${res.processed} report card${res.processed === 1 ? "" : "s"} ${verb}`);
      if (res.failed) toast.error(`${res.failed} not ${verb}: ${res.errors?.[0]?.error ?? ""}`);
    } catch (e: any) {
      toast.error(errorText(e, "Could not update the report cards"));
    }
  };

  const [returnDialog, setReturnDialog] = useState<{ open: boolean; ids: string[] }>({ open: false, ids: [] });
  const [returnReason, setReturnReason] = useState("");

  const removeCard = async (card: ReportCardRow) => {
    const warn =
      card.status === "published"
        ? `Delete ${card.studentName}'s PUBLISHED report card? The student and parents will lose access to it.`
        : `Delete ${card.studentName}'s report card?`;
    if (!confirm(warn)) return;
    try {
      await deleteCard(card.id).unwrap();
      toast.success("Report card deleted");
    } catch (e: any) {
      toast.error(errorText(e, "Could not delete the report card"));
    }
  };

  const removeAll = async () => {
    if (!confirm(`Delete ALL ${cardList.length} report cards and booklets for ${className}, ${term} ${session}? Published cards will disappear for students and parents. This cannot be undone.`)) return;
    try {
      const res: any = await deleteClassCards(args).unwrap();
      toast.success(res?.message || "Deleted");
    } catch (e: any) {
      toast.error(errorText(e, "Could not delete"));
    }
  };

  const removeJob = async (job: ClassReportJob) => {
    if (!confirm("Remove this entry from the history? A booklet PDF is deleted too.")) return;
    try {
      await deleteJob(job.id).unwrap();
      toast.success("Removed");
    } catch (e: any) {
      toast.error(errorText(e, "Could not remove it"));
    }
  };

  // ── Modals ────────────────────────────────────────────────────────────────
  const [shareFor, setShareFor] = useState<ReportCardRow | null>(null);
  const [signFor, setSignFor] = useState<ReportCardRow | null>(null);
  const [ratingsFor, setRatingsFor] = useState<{ id: string; name: string } | null>(null);
  const [bulkShareOpen, setBulkShareOpen] = useState(false);

  // ── Derived counts ────────────────────────────────────────────────────────
  const count = (status: string) => cardList.filter((c) => c.status === status).length;
  const staleCards = cardList.filter((c) => c.isStale);
  const publishedCards = cardList.filter((c) => c.status === "published");
  const readyToPublish = cardList.filter((c) => (c.status === "pending" || c.status === "approved") && !c.isStale);
  const missing = students.filter((s) => !cardByStudent.has(s.id));
  const makingAny = !!running || awaiting.size > 0 || startingStudents.size > 0;
  const [publishAsk, setPublishAsk] = useState(false);

  const nameOf = (s: RosterStudent) => `${s.firstName} ${s.lastName}`.trim();
  const termLabel = `${term} ${session}`.trim();

  // One list of every student, with their card if there is one.
  const rows = useMemo(() => {
    const list = students.map((s) => ({ studentId: s.id, name: nameOf(s), admissionNumber: s.admissionNumber, card: cardByStudent.get(s.id) }));
    // Cards for students no longer on the roster still need to be seen.
    cardList.forEach((c) => {
      if (!students.some((s) => s.id === c.studentId)) list.push({ studentId: c.studentId, name: c.studentName, admissionNumber: c.admissionNumber, card: c });
    });
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [students, cardList, cardByStudent]);

  type Filter = "all" | "nocard" | "stale" | "waiting" | "returned" | "published";
  const [filter, setFilter] = useState<Filter>("all");
  const matches = (r: (typeof rows)[number], f: Filter) =>
    f === "all" ||
    (f === "nocard" && !r.card) ||
    (f === "stale" && !!r.card?.isStale) ||
    (f === "waiting" && (r.card?.status === "pending" || r.card?.status === "approved")) ||
    (f === "returned" && r.card?.status === "rejected") ||
    (f === "published" && r.card?.status === "published");
  const shownRows = rows.filter((r) => matches(r, filter) && (!search.trim() || `${r.name} ${r.admissionNumber ?? ""}`.toLowerCase().includes(search.trim().toLowerCase())));

  const goCheck = (f: Filter = "all") => {
    setFilter(f);
    setSearch("");
    setView("check");
  };

  // ── Steps ─────────────────────────────────────────────────────────────────
  const marksDone = ready;
  const cardsDone = cardList.length > 0 && missing.length === 0 && staleCards.length === 0 && !makingAny;
  const publishDone = cardList.length > 0 && publishedCards.length === cardList.length;
  const fixMissingOrStale = () => {
    if (!cardList.length) return makeForClass("individual");
    return makeForStudents([...missing.map((s) => s.id), ...staleCards.map((c) => c.studentId)], true);
  };

  const steps: StepProps[] = [
    {
      n: 1,
      state: readiness.isFetching && !readiness.data ? "doing" : marksDone ? "done" : "blocked",
      title: "Teachers enter marks",
      text: !readiness.data
        ? readiness.isError
          ? errorText(readiness.error, "Could not check this class")
          : `Checking marks for ${className}…`
        : marksDone
          ? `${readiness.data.studentsWithMarks} of ${readiness.data.students} students have marks in ${readiness.data.subjectsWithAssessments} subjects.` +
            (readiness.data.studentsWithMarks < readiness.data.students ? " Students with no marks will not get a position." : "")
          : `No marks have been entered for ${className} in ${termLabel}. Ask the subject teachers to enter them first.`,
      action:
        readiness.data && !ready && readiness.data.otherTermsWithMarks[0] ? (
          <BigButton
            variant="outline"
            onClick={() => {
              const other = readiness.data!.otherTermsWithMarks[0];
              setSession(other.session);
              setTerm(other.term);
            }}
          >
            Go to {readiness.data.otherTermsWithMarks[0].term} instead
          </BigButton>
        ) : null,
    },
    {
      n: 2,
      state: !ready ? "waiting" : makingAny ? "doing" : cardsDone ? "done" : "todo",
      title: "Make the report cards",
      text: makingAny
        ? liveJob?.progress
          ? `Making cards: ${liveJob.progress.done} of ${liveJob.progress.total} done. You can leave this page; it keeps going.`
          : "Making cards. You can leave this page; it keeps going."
        : !cardList.length
          ? `The computer works out totals, averages and positions and makes a card for each of the ${students.length || readiness.data?.students || ""} students.`
          : staleCards.length || missing.length
            ? [
                staleCards.length ? `${staleCards.length} card${staleCards.length === 1 ? " is" : "s are"} out of date because marks changed.` : "",
                missing.length ? `${missing.length} student${missing.length === 1 ? " has" : "s have"} no card yet.` : "",
              ].join(" ")
            : `All ${cardList.length} cards are made and up to date.`,
      action:
        ready && !makingAny && !cardsDone ? (
          <BigButton onClick={fixMissingOrStale} loading={queueingClass}>
            {!cardList.length ? `Make ${students.length || ""} report cards` : `Make ${missing.length + staleCards.length} card${missing.length + staleCards.length === 1 ? "" : "s"} again`}
          </BigButton>
        ) : null,
    },
    {
      n: 3,
      state: !cardList.length ? "waiting" : count("rejected") ? "todo" : publishDone || !readyToPublish.length ? "done" : "todo",
      title: canApprove ? "Look at the cards" : "Look at and sign the cards",
      text: !cardList.length
        ? "When the cards are made, open a few and check the names and marks."
        : count("rejected")
          ? `${count("rejected")} card${count("rejected") === 1 ? " was" : "s were"} sent back to be fixed.`
          : canApprove
            ? "Open a few cards and check them. If one is wrong, send it back with a short note."
            : "Open each card, check it, then sign it as class teacher.",
      action: cardList.length ? (
        <BigButton variant="outline" onClick={() => goCheck(count("rejected") ? "returned" : "all")}>
          Open the list of cards
        </BigButton>
      ) : null,
    },
    {
      n: 4,
      state: !cardList.length ? "waiting" : publishDone ? "done" : readyToPublish.length ? "todo" : "waiting",
      title: "Publish the cards",
      text: publishDone
        ? `All ${cardList.length} cards are published. Students and parents can see them.`
        : !canApprove
          ? readyToPublish.length
            ? `${readyToPublish.length} card${readyToPublish.length === 1 ? " is" : "s are"} waiting for the head teacher or admin to publish.`
            : "The head teacher or admin publishes the cards."
          : readyToPublish.length
            ? `${readyToPublish.length} card${readyToPublish.length === 1 ? " is" : "s are"} ready. Students and parents only see a card after it is published.`
            : "Students and parents only see a card after it is published.",
      action:
        canApprove && readyToPublish.length && !makingAny ? (
          <BigButton onClick={() => setPublishAsk(true)} loading={approving} color="var(--emerald-signal)">
            Publish {readyToPublish.length} card{readyToPublish.length === 1 ? "" : "s"}
          </BigButton>
        ) : null,
    },
    {
      n: 5,
      state: publishedCards.length ? "todo" : "waiting",
      title: "Tell the parents",
      text: !publishedCards.length
        ? "After publishing, send each parent a message with their child's card."
        : `${publishedCards.filter((c) => !!c.parentPhone).length} of ${publishedCards.length} published students have a parent phone number.`,
      action: publishedCards.length ? (
        <BigButton variant="outline" onClick={() => setBulkShareOpen(true)}>
          Send to parents
        </BigButton>
      ) : null,
    },
  ];

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 max-w-4xl">
      <ProductTour tourKey={tourKey} steps={tourSteps} />

      <div>
        <h1 className="text-3xl font-bold" style={{ color: "var(--foreground)", fontFamily: "var(--font-manrope)" }}>
          Report cards
        </h1>
        <p className="mt-1 text-base" style={{ color: "var(--foreground-muted)" }}>
          Choose a class, then follow the steps from top to bottom.
        </p>
      </div>

      {/* Choose class and term */}
      <Card className="rc-filters p-5 space-y-5">
        <div>
          <p className="text-base font-semibold mb-3" style={{ color: "var(--foreground)" }}>Which class?</p>
          {classesLoading ? (
            <p className="flex items-center gap-2 text-sm" style={{ color: "var(--foreground-muted)" }}>
              <Loader2 className="w-4 h-4 animate-spin" /> Loading your classes…
            </p>
          ) : !classes.length ? (
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>You have no classes yet. Ask the school admin to add you to a class.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {classes.map((c) => (
                <ChoiceButton key={c.id} selected={classId === c.id} onClick={() => { setClassId(c.id); setView("home"); }}>
                  {c.name}
                </ChoiceButton>
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="text-base font-semibold mb-3" style={{ color: "var(--foreground)" }}>
            Which term?{" "}
            <span className="text-sm font-normal" style={{ color: "var(--foreground-muted)" }}>({session || "no session"})</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {termOptions.map((o) => (
              <ChoiceButton key={o.id || o.value} selected={term === o.value} onClick={() => setTerm(o.value)}>
                {o.label}
              </ChoiceButton>
            ))}
          </div>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer" style={{ color: "var(--violet-ink)" }}>Another school year or card design</summary>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-2 block">
                <span className="text-sm font-medium" style={{ color: "var(--foreground-muted)" }}>School year</span>
                <Select value={session} onValueChange={(v) => { setSession(v); setTerm(""); }}>
                  <SelectTrigger><SelectValue placeholder="Choose the year" /></SelectTrigger>
                  <SelectContent>
                    {sessionOptions.map((o) => <SelectItem key={o.id || o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </label>
              <div className="space-y-2">
                <span className="text-sm font-medium block" style={{ color: "var(--foreground-muted)" }}>Card design</span>
                <Button variant="outline" className="gap-2 w-full justify-start" onClick={() => setTemplatePickerOpen(true)}>
                  <LayoutTemplate className="w-4 h-4" /> {chosenTemplate?.template?.name ?? "School default"}
                </Button>
              </div>
            </div>
          </details>
        </div>
      </Card>

      <TemplatePicker
        open={templatePickerOpen}
        onOpenChange={setTemplatePickerOpen}
        templates={activeTemplates}
        selectedId={templateId}
        onSelect={setTemplateId}
      />

      <div ref={screenTop} className="scroll-mt-4" />
      {!chosen ? (
        <Card className="p-10 text-center" style={{ color: "var(--foreground-muted)" }}>
          <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
          <p className="text-lg font-medium">{classId ? "Now choose the term" : "Start by choosing a class above"}</p>
        </Card>
      ) : view === "home" ? (
        <>
          <Card className="rc-steps p-5">
            <h2 className="text-xl font-bold mb-1" style={{ color: "var(--foreground)" }}>{className}, {termLabel}</h2>
            <p className="text-sm mb-5" style={{ color: "var(--foreground-muted)" }}>Do each step in order. A green tick means the step is done.</p>
            <ol className="space-y-3">
              {steps.map((s) => <Step key={s.n} {...s} />)}
            </ol>
          </Card>

          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm px-1">
            <button className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline" style={{ color: "var(--violet-ink)" }} onClick={() => setView("booklets")}>
              <BookOpen className="w-4 h-4" /> Print the whole class as one booklet
            </button>
            {canApprove && cardList.length > 0 && (
              <button className="inline-flex items-center gap-1.5 underline-offset-4 hover:underline" style={{ color: "var(--crimson-signal)" }} disabled={deletingAll} onClick={removeAll}>
                <Trash className="w-4 h-4" /> Delete all cards for this class and term
              </button>
            )}
          </div>
        </>
      ) : view === "check" ? (
        <Card className="p-5 space-y-4">
          <BackLink onClick={() => setView("home")} />
          <div>
            <h2 className="text-xl font-bold" style={{ color: "var(--foreground)" }}>Cards for {className}, {termLabel}</h2>
            <p className="text-sm mt-1" style={{ color: "var(--foreground-muted)" }}>
              Tap <strong>Open card</strong> to see it.{" "}
              {canApprove ? "If it is right, tap Publish. If it is wrong, tap More, then Send back." : "If it is right, tap Sign."}
            </p>
          </div>

          {makingAny && (
            <p className="flex items-center gap-2 text-sm p-3" role="status" style={{ borderRadius: "var(--radius-lg)", background: "var(--cobalt-tint)", color: "var(--cobalt-signal)" }}>
              <Loader2 className="w-4 h-4 animate-spin" /> Cards are being made. This list updates by itself.
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            {([
              ["all", "Everyone"],
              ["nocard", "No card yet"],
              ["stale", "Out of date"],
              ["waiting", "Not published"],
              ["returned", "Sent back"],
              ["published", "Published"],
            ] as Array<[Filter, string]>).map(([f, label]) => {
              const n = rows.filter((r) => matches(r, f)).length;
              if (f !== "all" && !n) return null;
              return (
                <ChoiceButton key={f} small selected={filter === f} onClick={() => setFilter(f)}>
                  {label} ({n})
                </ChoiceButton>
              );
            })}
          </div>
          {rows.length > 8 && (
            <Input placeholder="Find a student by name" value={search} onChange={(e) => setSearch(e.target.value)} className="h-11 text-base" />
          )}

          {loadingStudents || cards.isLoading ? (
            <div className="flex justify-center py-10"><Loader2 className="w-7 h-7 animate-spin" style={{ color: "var(--violet-ink)" }} /></div>
          ) : !shownRows.length ? (
            <p className="text-center py-10" style={{ color: "var(--foreground-muted)" }}>Nobody to show here.</p>
          ) : (
            <ul className="space-y-2">
              {shownRows.map((r) => (
                <StudentRow
                  key={r.studentId}
                  name={r.name}
                  admissionNumber={r.admissionNumber}
                  card={r.card}
                  making={startingStudents.has(r.studentId) || awaiting.has(r.studentId) || (!!running && !r.card)}
                  canApprove={canApprove}
                  canMake={ready && !running}
                  busy={approving}
                  onMake={() => makeForStudents([r.studentId], !!r.card)}
                  onPublish={() => r.card && runApproval("publish", [r.card.id])}
                  onApprove={() => r.card && runApproval("approve", [r.card.id])}
                  onReturn={() => { if (!r.card) return; setReturnReason(""); setReturnDialog({ open: true, ids: [r.card.id] }); }}
                  onSign={() => r.card && setSignFor(r.card)}
                  onShare={() => r.card && setShareFor(r.card)}
                  onRate={() => setRatingsFor({ id: r.studentId, name: r.name })}
                  onDelete={() => r.card && removeCard(r.card)}
                />
              ))}
            </ul>
          )}
        </Card>
      ) : (
        <Card className="p-5 space-y-4">
          <BackLink onClick={() => setView("home")} />
          <div>
            <h2 className="text-xl font-bold" style={{ color: "var(--foreground)" }}>Print the whole class</h2>
            <p className="text-sm mt-1" style={{ color: "var(--foreground-muted)" }}>
              This makes one PDF with every student&apos;s card in {className}, ready to print. It is not sent to anyone.
            </p>
          </div>
          <BigButton onClick={() => makeForClass("combined")} disabled={!canMake} loading={queueingClass}>
            Make the booklet
          </BigButton>
          {!ready && readiness.data && <p className="text-sm" style={{ color: "var(--amber-signal)" }}>There are no marks for this term yet.</p>}

          <h3 className="text-base font-semibold pt-2" style={{ color: "var(--foreground)" }}>Made before</h3>
          {jobs.isLoading ? (
            <div className="flex justify-center py-6"><Loader2 className="w-6 h-6 animate-spin" style={{ color: "var(--violet-ink)" }} /></div>
          ) : !(jobs.data ?? []).length ? (
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>Nothing yet.</p>
          ) : (
            <ul className="space-y-2">
              {(jobs.data ?? []).map((job) => {
                const j = job.id === liveJob?.id ? liveJob : job;
                return (
                  <li key={j.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3" style={{ border: "1px solid var(--border-fine)", borderRadius: "var(--radius-lg)" }}>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{j.format === "combined" ? "Class booklet" : "Cards for each student"}</p>
                      <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
                        {fmtDate(j.createdAt)} ·{" "}
                        {j.status === "processing"
                          ? `Being made${j.progress ? ` (${j.progress.done} of ${j.progress.total})` : "…"}`
                          : j.status === "completed"
                            ? "Done"
                            : j.status === "partial"
                              ? "Done, but some cards could not be made"
                              : "Did not work"}
                      </p>
                      {j.failureReason && <p className="text-xs mt-1" style={{ color: j.status === "failed" ? "var(--crimson-signal)" : "var(--foreground-muted)" }}>{j.failureReason}</p>}
                    </div>
                    <div className="flex gap-2">
                      {j.documentUrl && j.status !== "processing" && (
                        <Button asChild variant="outline" className="h-11 gap-2">
                          <a href={j.documentUrl} target="_blank" rel="noopener noreferrer"><ExternalLink className="w-4 h-4" /> Open</a>
                        </Button>
                      )}
                      {j.status !== "processing" && (
                        <Button variant="ghost" className="h-11 gap-2" style={{ color: "var(--crimson-signal)" }} onClick={() => removeJob(j)}>
                          <Trash className="w-4 h-4" /> Remove
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}

      {/* Publish, asked once */}
      <Dialog open={publishAsk} onOpenChange={setPublishAsk}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Publish {readyToPublish.length} report card{readyToPublish.length === 1 ? "" : "s"}?</DialogTitle>
          </DialogHeader>
          <p className="text-base" style={{ color: "var(--foreground-muted)" }}>
            Students and parents will be able to see them. You can still send a card back later if you find a mistake.
          </p>
          {staleCards.length > 0 && (
            <p className="text-sm" style={{ color: "var(--amber-signal)" }}>
              {staleCards.length} out-of-date card{staleCards.length === 1 ? " is" : "s are"} left out. Make {staleCards.length === 1 ? "it" : "them"} again first.
            </p>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" className="h-11" onClick={() => setPublishAsk(false)}>Not yet</Button>
            <Button
              className="h-11 text-white"
              style={{ background: "var(--emerald-signal)" }}
              disabled={approving}
              onClick={async () => {
                setPublishAsk(false);
                await runApproval("publish", readyToPublish.map((c) => c.id));
              }}
            >
              Yes, publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Return dialog */}
      <Dialog open={returnDialog.open} onOpenChange={(open) => setReturnDialog((d) => ({ ...d, open }))}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Send this card back to be fixed</DialogTitle>
          </DialogHeader>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            Write what is wrong, so the teacher knows what to fix. Students and parents cannot see the card until it is made again.
          </p>
          <Textarea rows={3} value={returnReason} onChange={(e) => setReturnReason(e.target.value)} placeholder="e.g. Maths CA2 marks are missing" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setReturnDialog({ open: false, ids: [] })}>Cancel</Button>
            <Button
              disabled={!returnReason.trim() || approving}
              onClick={async () => {
                await runApproval("reject", returnDialog.ids, returnReason.trim());
                setReturnDialog({ open: false, ids: [] });
              }}
              style={{ background: "var(--crimson-signal)" }}
              className="text-white"
            >
              Send back
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ShareReportModal
        open={!!shareFor}
        onOpenChange={(o) => !o && setShareFor(null)}
        reportCardId={shareFor?.id ?? ""}
        studentName={shareFor?.studentName}
        defaultPhone={shareFor?.parentPhone ?? ""}
        defaultEmail=""
      />

      <SignReportModal
        open={!!signFor}
        onOpenChange={(o) => !o && setSignFor(null)}
        reportCardId={signFor?.id ?? ""}
        studentName={signFor?.studentName}
        signatureStatus={signFor?.signatureStatus}
        canSignAsPrincipal={canApprove}
      />

      <PsychomotorEvaluationModal
        open={!!ratingsFor}
        onOpenChange={(o) => !o && setRatingsFor(null)}
        studentId={ratingsFor?.id ?? ""}
        studentName={ratingsFor?.name}
        session={session}
        term={term}
        onSavedSuccess={() => cards.refetch()}
      />

      <BulkShareReportModal
        open={bulkShareOpen}
        onOpenChange={setBulkShareOpen}
        classId={classId}
        className={className}
        session={session}
        term={term}
        publishedCount={publishedCards.length}
        withPhoneCount={publishedCards.filter((c) => !!c.parentPhone).length}
      />
    </div>
  );
}
