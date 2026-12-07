import apiClient from "@/lib/api";

/**
 * Does this school still need the first-time setup?
 *
 * Only a school with no academic sessions AND no classes needs it.
 * Returns null when it cannot tell (slow network, server error). Callers
 * must then treat the school as set up: sending an existing school back
 * to the wizard is worse than showing a new one an empty dashboard,
 * which links to setup anyway.
 */
export async function schoolNeedsSetup(timeoutMs = 12000): Promise<boolean | null> {
  const get = (path: string) =>
    Promise.race([
      apiClient.get(`/api/proxy${path}`),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), timeoutMs)),
    ]).then((res: any) => {
      const body = res?.data?.data ?? res?.data;
      if (Array.isArray(body)) return body.length;
      if (Array.isArray(body?.items)) return body.items.length;
      if (typeof body?.total === "number") return body.total;
      throw new Error("unexpected response");
    });

  try {
    const [sessions, classes] = await Promise.allSettled([get("/academic/sessions"), get("/classes?limit=1")]);
    if ((sessions.status === "fulfilled" && sessions.value > 0) || (classes.status === "fulfilled" && classes.value > 0)) {
      return false;
    }
    if (sessions.status === "fulfilled" && classes.status === "fulfilled") return true;
    return null;
  } catch {
    return null;
  }
}
