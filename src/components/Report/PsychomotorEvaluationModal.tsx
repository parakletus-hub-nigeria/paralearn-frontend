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
import { Sparkles, Loader2 } from "lucide-react";
import {
  PsychomotorRatingForm,
  DEFAULT_AFFECTIVE_KEYS,
  DEFAULT_PSYCHOMOTOR_KEYS,
} from "@/components/finance/PsychomotorRatingInput";
import {
  useSavePsychomotorRatingsMutation,
  useGetPsychomotorRatingsQuery,
} from "@/reduxToolKit/api/endpoints/psychomotor";

/**
 * Where each trait on the form is stored on the server: its domain and key.
 * The form's names and the server's differ for a few traits.
 */
const TRAIT_STORAGE: Record<string, { domain: "affective" | "psychomotor"; key: string }> = {
  punctuality: { domain: "affective", key: "punctuality" },
  neatness: { domain: "affective", key: "neatness" },
  politeness: { domain: "affective", key: "politeness" },
  honesty: { domain: "affective", key: "honesty" },
  attentiveness: { domain: "affective", key: "attentiveness" },
  peerRelationship: { domain: "affective", key: "peerRelationship" },
  leadership: { domain: "affective", key: "leadership" },
  handwriting: { domain: "psychomotor", key: "handwriting" },
  sportsAndGames: { domain: "psychomotor", key: "gamesAndSports" },
  crafts: { domain: "psychomotor", key: "crafts" },
  musicalSkills: { domain: "psychomotor", key: "musicalSkills" },
};

const FORM_KEYS = [...DEFAULT_AFFECTIVE_KEYS, ...DEFAULT_PSYCHOMOTOR_KEYS];

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  studentId: string;
  session: string;
  term: string;
  studentName?: string;
  onSavedSuccess?: () => void;
}

export function PsychomotorEvaluationModal({
  open,
  onOpenChange,
  studentId,
  session,
  term,
  studentName,
  onSavedSuccess,
}: Props) {
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const ready = open && !!studentId && !!session && !!term;

  const { data: existing, isFetching } = useGetPsychomotorRatingsQuery(
    { studentId, session, term },
    { skip: !ready },
  );
  const [saveRatings, { isLoading: isSaving }] = useSavePsychomotorRatingsMutation();

  useEffect(() => {
    if (!open) return;
    const initial: Record<string, number> = {};
    FORM_KEYS.forEach((formKey) => {
      const where = TRAIT_STORAGE[formKey];
      const stored = where ? existing?.ratings?.[where.domain]?.[where.key] : null;
      initial[formKey] = typeof stored === "number" ? stored : 0;
    });
    setRatings(initial);
  }, [existing, open, studentId]);

  const handleChange = (key: string, value: number) => {
    setRatings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    if (!ready) return;
    const affective: Record<string, number> = {};
    const psychomotor: Record<string, number> = {};
    Object.entries(ratings).forEach(([formKey, value]) => {
      const where = TRAIT_STORAGE[formKey];
      if (!where || !value) return;
      (where.domain === "affective" ? affective : psychomotor)[where.key] = value;
    });
    if (!Object.keys(affective).length && !Object.keys(psychomotor).length) {
      toast.error("Give at least one rating before saving");
      return;
    }

    try {
      await saveRatings({ studentId, session, term, affective, psychomotor, replace: true }).unwrap();
      toast.success("Ratings saved. Remake the report card to include them.");
      onSavedSuccess?.();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.data?.message || e?.message || "Failed to save ratings");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-5 w-5 text-amber-500" />
            Psychomotor &amp; Affective Ratings
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            {studentName ? `${studentName} · ` : ""}
            {term} {session}
          </p>
        </DialogHeader>

        {isFetching ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="py-2">
            <PsychomotorRatingForm ratings={ratings} onChange={handleChange} />
          </div>
        )}

        <DialogFooter className="pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving || isFetching || !ready}
            className="gap-2 bg-primary font-semibold text-primary-foreground text-xs"
          >
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save ratings
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
