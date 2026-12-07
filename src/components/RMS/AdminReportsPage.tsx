"use client";

import { useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/reduxToolKit/store";
import { getTenantInfo } from "@/reduxToolKit/user/userThunks";
import { fetchClasses } from "@/reduxToolKit/admin/adminThunks";
import { Header } from "@/components/RMS/header";
import { ReportCardsWorkspace } from "@/components/Report/ReportCardsWorkspace";

/** Report cards for admins, the principal and VPs: every class in the school. */
export function AdminReportsPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { classes, loading } = useSelector((s: RootState) => s.admin);
  const { user, tenantInfo } = useSelector((s: RootState) => s.user);
  const hasRole = !!user?.roles?.length;

  useEffect(() => {
    if (!hasRole) return;
    dispatch(fetchClasses(undefined));
    dispatch(getTenantInfo());
  }, [dispatch, hasRole]);

  const classList = useMemo(
    () => (classes || []).map((c: any) => ({ id: c.id, name: c.name })),
    [classes],
  );

  return (
    <div className="min-h-screen">
      <Header schoolLogo={tenantInfo?.logoUrl} schoolName={tenantInfo?.name || "ParaLearn School"} />
      <main className="max-w-7xl mx-auto px-4 py-6">
        <ReportCardsWorkspace classes={classList} classesLoading={loading} tourKey="admin_reports_v2" />
      </main>
    </div>
  );
}
