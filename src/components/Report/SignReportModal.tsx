"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Loader2, History } from "lucide-react";
import { useSignReportCardMutation } from "@/reduxToolKit/api/endpoints/reports";
import { ReportAuditTrailModal } from "./ReportAuditTrailModal";

type SignerRole = "CLASS_TEACHER" | "PRINCIPAL";

const STATUS_TEXT: Record<string, string> = {
  DRAFT: "Not signed yet",
  TEACHER_SIGNED: "Signed by the class teacher",
  PRINCIPAL_APPROVED: "Signed by the class teacher and the principal",
  PUBLISHED: "Published",
};

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  reportCardId: string;
  studentName?: string;
  signatureStatus?: string;
  /** Admin, principal or VP: may sign as principal. */
  canSignAsPrincipal: boolean;
  onSignedSuccess?: () => void;
}

/**
 * Sign a report card. The class teacher signs first; the principal (or an
 * admin) signs after. The server checks the role against who the user is.
 */
export function SignReportModal({
  open,
  onOpenChange,
  reportCardId,
  studentName,
  signatureStatus = "DRAFT",
  canSignAsPrincipal,
  onSignedSuccess,
}: Props) {
  const [auditTrailOpen, setAuditTrailOpen] = useState(false);
  const [signReportCard, { isLoading }] = useSignReportCardMutation();

  const nextRole: SignerRole | null =
    signatureStatus === "DRAFT"
      ? "CLASS_TEACHER"
      : signatureStatus === "TEACHER_SIGNED" && canSignAsPrincipal
        ? "PRINCIPAL"
        : null;
  const [role, setRole] = useState<SignerRole | null>(nextRole);
  useEffect(() => {
    if (open) setRole(nextRole);
  }, [open, nextRole]);

  const handleSign = async () => {
    if (!role) return;
    try {
      const res = await signReportCard({ reportCardId, signerRole: role }).unwrap();
      const outcome = res?.results?.[0];
      if (!outcome?.success) {
        toast.error(outcome?.error || "Could not sign this report card");
        return;
      }
      toast.success(role === "PRINCIPAL" ? "Signed as principal" : "Signed as class teacher");
      onSignedSuccess?.();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.data?.message || e?.message || "Could not sign this report card");
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2">
              <DialogTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                Sign report card
              </DialogTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setAuditTrailOpen(true)}
                className="h-8 text-xs gap-1 text-primary"
              >
                <History className="h-3.5 w-3.5" />
                Signatures
              </Button>
            </div>
            {studentName && <p className="text-xs text-muted-foreground">{studentName}</p>}
          </DialogHeader>

          <div className="space-y-3 py-2 text-sm">
            <p>
              <span className="text-muted-foreground">Now: </span>
              <strong>{STATUS_TEXT[signatureStatus] || signatureStatus}</strong>
            </p>
            {role === "CLASS_TEACHER" && (
              <p>You are signing as the <strong>class teacher</strong>. Only the class&apos;s form teacher or an admin can do this.</p>
            )}
            {role === "PRINCIPAL" && (
              <p>You are signing as the <strong>principal</strong>, after the class teacher.</p>
            )}
            {!role && (
              <p className="text-muted-foreground">
                {signatureStatus === "TEACHER_SIGNED"
                  ? "The class teacher has signed. The principal or an admin signs next."
                  : "No further signature is needed."}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            {role && (
              <Button onClick={handleSign} disabled={isLoading} className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white">
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                Sign
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ReportAuditTrailModal
        open={auditTrailOpen}
        onOpenChange={setAuditTrailOpen}
        reportCardId={reportCardId}
        studentName={studentName}
      />
    </>
  );
}
