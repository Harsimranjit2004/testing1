import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase, type ChangeRequest, type CRStatus } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { StatusBadge, PriorityBadge } from "@/components/StatusBadge";
import { Plus, LogOut, ExternalLink } from "lucide-react";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Change Requests" }] }),
  component: Dashboard,
});

import { STATUS_LABEL } from "@/lib/supabase";
const STATUS_FILTERS: (CRStatus | "All")[] = ["All", "submitted", "in_progress", "completed", "approved", "denied"];

function Dashboard() {
  const { session, role, loading, signOut, user } = useAuth();
  const navigate = useNavigate();
  const [requests, setRequests] = useState<ChangeRequest[]>([]);
  const [filter, setFilter] = useState<CRStatus | "All">("All");
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/login", replace: true });
  }, [session, loading, navigate]);

  useEffect(() => {
    if (!session) return;
    load();
    const ch = supabase
      .channel("cr-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "change_requests" }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [session]);

  async function load() {
    setFetching(true);
    const { data } = await supabase
      .from("change_requests")
      .select("*")
      .order("created_at", { ascending: false });
    setRequests((data as ChangeRequest[]) ?? []);
    setFetching(false);
  }

  const filtered = useMemo(
    () => (filter === "All" ? requests : requests.filter((r) => r.status === filter)),
    [requests, filter],
  );

  if (loading || !session) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Loading…</div>;
  }

  if (!role) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <h2 className="text-xl font-semibold">No role assigned</h2>
        <p className="text-sm text-muted-foreground max-w-md">
          Your account has no role yet. Ask your admin to add you to <code className="rounded bg-muted px-1">user_roles</code>.
        </p>
        <Button variant="outline" onClick={signOut}>Sign out</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <h1 className="text-lg font-semibold text-foreground">Change Requests</h1>
            <p className="text-xs text-muted-foreground">
              {user?.email} · <span className="font-medium capitalize text-blue-700">{role}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            {role === "admin" && (
              <Button asChild size="sm">
                <Link to="/new"><Plus className="mr-1 h-4 w-4" /> New request</Link>
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={signOut}>
              <LogOut className="mr-1 h-4 w-4" /> Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-4 flex flex-wrap gap-2">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                filter === s
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-border bg-card text-foreground hover:bg-accent"
              }`}
            >
              {s === "All" ? "All" : STATUS_LABEL[s]}
              {s !== "All" && (
                <span className="ml-1 text-[10px] opacity-70">
                  ({requests.filter((r) => r.status === s).length})
                </span>
              )}
            </button>
          ))}
        </div>

        {fetching ? (
          <div className="rounded-md border border-border bg-card p-8 text-center text-sm text-muted-foreground">Loading requests…</div>
        ) : filtered.length === 0 ? (
          <div className="rounded-md border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            No requests found.
          </div>
        ) : (
          <ul className="space-y-3">
            {filtered.map((r) => (
              <li key={r.id}>
                <Link
                  to="/request/$id"
                  params={{ id: r.id }}
                  className="block rounded-lg border border-border bg-card p-4 transition hover:border-blue-300 hover:shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={r.status} />
                        <PriorityBadge priority={r.priority} />
                        <span className="text-xs font-medium text-blue-700">{r.system}</span>
                      </div>
                      <h3 className="mt-2 truncate font-medium text-foreground">{r.heading}</h3>
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{r.description}</p>
                      <div className="mt-2 flex items-center gap-1 text-xs text-blue-600">
                        <ExternalLink className="h-3 w-3" />
                        <span className="truncate">{r.url}</span>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {new Date(r.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
