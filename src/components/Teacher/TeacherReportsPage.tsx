"use client";

import { useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/reduxToolKit/store";
import { fetchAcademicCurrent, fetchTeacherClasses } from "@/reduxToolKit/teacher/teacherThunks";
import { TeacherHeader } from "./TeacherHeader";
import { ReportCardsWorkspace } from "@/components/Report/ReportCardsWorkspace";

/** Report cards for teachers: only the classes they are assigned to. */
export function TeacherReportsPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { teacherClasses, loading } = useSelector((s: RootState) => s.teacher);
  const { user } = useSelector((s: RootState) => s.user);
  const teacherId = (user as any)?.id || (user as any)?.teacherId;

  useEffect(() => {
    if (!teacherId) return;
    dispatch(fetchAcademicCurrent());
    dispatch(fetchTeacherClasses({ teacherId }));
  }, [dispatch, teacherId]);

  const classList = useMemo(() => {
    const byId = new Map<string, { id: string; name: string }>();
    (teacherClasses || []).forEach((item: any) => {
      const id = item.class?.id || item.classId || item.id;
      const name = item.class?.name || item.className || item.name;
      if (id && name && !byId.has(id)) byId.set(id, { id, name });
    });
    return Array.from(byId.values());
  }, [teacherClasses]);

  return (
    <div className="w-full">
      <TeacherHeader />
      <main>
        <ReportCardsWorkspace classes={classList} classesLoading={loading} tourKey="teacher_reports_v2" />
      </main>
    </div>
  );
}
