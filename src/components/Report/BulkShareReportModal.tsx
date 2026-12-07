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
import { MessageCircle, Loader2, CheckCircle2 } from "lucide-react";
import {
  useBulkShareReportsMutation,
  type BulkShareResult,
} from "@/reduxToolKit/api/endpoints/reports";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  classId: string;
  className?: string;
  session: string;
  term: string;
  /** Published cards in this class and term (what will be sent). */
  publishedCount: number;
  /** Published cards whose student has a parent phone number. */
  withPhoneCount: number;
}

/**
 * Tell the parents of one class that their child's published report card is
 * ready, by WhatsApp. Always the class and term chosen on the page; each
 * parent is messaged once per card, and unpublished cards are never sent.
 */
export function BulkShareReportModal({
  open,
  onOpenChange,
  classId,
  className,
  session,
  term,
  publishedCount,
  withPhoneCount,
}: Props) {
  const [result, setResult] = useState<BulkShareResult | null>(null);
  const [bulkShare, { isLoading }] = useBulkShareReportsMutation();

  useEffect(() => {
    if (open) setResult(null);
  }, [open, classId, session, term]);

  const send = async () => {
    try {
      const res = await bulkShare({ classId, session, term }).unwrap();
      setResult(res);
      toast.success(`${res.queuedWhatsApp} parent message(s) queued`);
    } catch (e: any) {
      toast.error(e?.data?.message || e?.message || "Could not send to parents");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <MessageCircle className="h-5 w-5 text-emerald-600" />
            Tell parents their report cards are ready
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            {className || "This class"} · {term} {session}
          </p>
        </DialogHeader>

        {result ? (
          <div className="py-4 space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
              <CheckCircle2 className="h-7 w-7 text-emerald-600" />
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border p-3">
                <dt className="text-xs text-muted-foreground">Messages queued</dt>
                <dd className="text-2xl font-bold">{result.queuedWhatsApp}</dd>
              </div>
              <div className="rounded-xl border p-3">
                <dt className="text-xs text-muted-foreground">Already sent before</dt>
                <dd className="text-2xl font-bold">{result.alreadySent}</dd>
              </div>
              <div className="rounded-xl border p-3">
                <dt className="text-xs text-muted-foreground">No parent phone</dt>
                <dd className="text-2xl font-bold">{result.missingContact}</dd>
              </div>
              <div className="rounded-xl border p-3">
                <dt className="text-xs text-muted-foreground">Not published (skipped)</dt>
                <dd className="text-2xl font-bold">{result.notPublished}</dd>
              </div>
            </dl>
            <Button className="w-full" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-3 py-2 text-sm">
              {publishedCount === 0 ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                  No report card in this class is published yet. Publish cards first; only published
                  cards are sent.
                </p>
              ) : (
                <p>
                  The parents of <strong>{publishedCount}</strong> student
                  {publishedCount === 1 ? "" : "s"} with a published report card will get a WhatsApp
                  message saying it is ready.{" "}
                  {withPhoneCount < publishedCount && (
                    <span className="text-amber-800">
                      {publishedCount - withPhoneCount} have no parent phone number and will be skipped.
                    </span>
                  )}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                A parent who has already been told about this card is not messaged again.
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                onClick={send}
                disabled={isLoading || publishedCount === 0 || !classId}
                className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                Send to {publishedCount} parent{publishedCount === 1 ? "" : "s"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
