import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase, type ChangeRequest, type RequestNote, type CRStatus } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge, PriorityBadge } from "@/components/StatusBadge";
import { ArrowLeft, ExternalLink, MessageSquare } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/request/$id")({
  head: () => ({ meta: [{ title: "Request Detail" }] }),
  component: RequestDetail,
});

function RequestDetail() {
  const { id } = Route.useParams();
  const { session, role, loading, user } = useAuth();
  const navigate = useNavigate();
  const [req, setReq] = useState<ChangeRequest | null>(null);
  const [notes, setNotes] = useState<RequestNote[]>([]);
  const [newNote, setNewNote] = useState("");
  const [denyReason, setDenyReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/login", replace: true });
  }, [session, loading, navigate]);

  const load = useCallback(async () => {
    const { data: r } = await supabase.from("change_requests").select("*").eq("id", id).maybeSingle();
    setReq(r as ChangeRequest | null);
    if (role === "developer" || role === "observer") {
      const { data: n } = await supabase
        .from("request_notes").select("*").eq("request_id", id).order("created_at", { ascending: true });
      setNotes((n as RequestNote[]) ?? []);
    }
    setFetching(false);
  }, [id, role]);

  useEffect(() => { if (session && role) load(); }, [session, role, load]);

  async function updateStatus(status: CRStatus, extra: Partial<ChangeRequest> = {}) {
    setBusy(true);
    const { error } = await supabase
      .from("change_requests")
      .update({ status, updated_at: new Date().toISOString(), ...extra })
      .eq("id", id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`Marked ${status}`);
    load();
  }

  async function addNote() {
    if (!newNote.trim()) return;
    setBusy(true);
    const { error } = await supabase.from("request_notes").insert({
      request_id: id, author_id: user!.id, body: newNote.trim(),
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    setNewNote("");
    load();
  }

  async function approve() {
    await updateStatus("approved", { deny_reason: null, approved_at: new Date().toISOString() });
  }

  async function deny() {
    if (!denyReason.trim()) { toast.error("Reason required to deny"); return; }
    await updateStatus("denied", { deny_reason: denyReason.trim(), denied_at: new Date().toISOString() });
    setDenyReason("");
  }

  if (loading || fetching) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Loading…</div>;
  }
  if (!req) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3">
        <p>Request not found.</p>
        <Button asChild variant="outline"><Link to="/dashboard">Back to dashboard</Link></Button>
      </div>
    );
  }

  const isAdmin = role === "admin";
  const isDev = role === "developer";
  const isObserver = role === "observer";

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-4">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/dashboard"><ArrowLeft className="mr-1 h-4 w-4" /> Back</Link>
          </Button>
          <h1 className="truncate text-lg font-semibold">Request detail</h1>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-4 px-4 py-6">
        <section className="rounded-lg border border-border bg-card p-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={req.status} />
            <PriorityBadge priority={req.priority} />
            <span className="text-xs font-medium text-blue-700">{req.system}</span>
            <span className="ml-auto text-xs text-muted-foreground">
              {new Date(req.created_at).toLocaleString()}
            </span>
          </div>
          <h2 className="mt-3 text-xl font-semibold">{req.heading}</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{req.description}</p>

          <a href={req.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm text-blue-600 hover:underline break-all">
            <ExternalLink className="h-4 w-4 shrink-0" /> {req.url}
          </a>

          {req.screenshots && req.screenshots.length > 0 && (
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {req.screenshots.map((src) => (
                <a key={src} href={src} target="_blank" rel="noreferrer" className="block overflow-hidden rounded border border-border">
                  <img src={src} alt="screenshot" className="h-32 w-full object-cover" />
                </a>
              ))}
            </div>
          )}

          {req.voice_note && (
            <div className="mt-4">
              <p className="mb-1 text-xs font-medium text-muted-foreground">Voice message</p>
              <audio controls src={req.voice_note} className="w-full" />
            </div>
          )}
        </section>

        {/* Deny reason — visible to dev + observer (not admin per spec, but admin set it) */}
        {req.status === "denied" && req.deny_reason && !isAdmin && (
          <section className="rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-xs font-semibold uppercase text-red-700">Admin deny reason</p>
            <p className="mt-1 text-sm text-red-900 whitespace-pre-wrap">{req.deny_reason}</p>
          </section>
        )}
        {req.status === "denied" && req.deny_reason && isAdmin && (
          <section className="rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-xs font-semibold uppercase text-red-700">Your deny reason</p>
            <p className="mt-1 text-sm text-red-900 whitespace-pre-wrap">{req.deny_reason}</p>
          </section>
        )}

        {/* Developer actions */}
        {isDev && (
          <section className="rounded-lg border border-border bg-card p-6 space-y-3">
            <h3 className="font-medium">Developer actions</h3>
            <div className="flex flex-wrap gap-2">
              {(req.status === "submitted" || req.status === "denied") && (
                <Button onClick={() => updateStatus("in_progress")} disabled={busy}>
                  Mark In Progress
                </Button>
              )}
              {(req.status === "in_progress" || req.status === "submitted" || req.status === "denied") && (
                <Button variant="secondary" onClick={() => updateStatus("completed", { deny_reason: null })} disabled={busy}>
                  Mark Complete
                </Button>
              )}
            </div>
          </section>
        )}

        {/* Admin actions: review completed requests */}
        {isAdmin && req.status === "completed" && (
          <section className="rounded-lg border border-border bg-card p-6 space-y-3">
            <h3 className="font-medium">Review</h3>
            <div className="flex flex-wrap gap-2">
              <Button onClick={approve} disabled={busy} className="bg-green-600 hover:bg-green-700">Approve</Button>
            </div>
            <div className="space-y-2 pt-2">
              <p className="text-xs font-medium text-muted-foreground">Deny — reason required</p>
              <Textarea rows={3} value={denyReason} onChange={(e) => setDenyReason(e.target.value)} placeholder="Why is this being denied?" />
              <Button variant="destructive" onClick={deny} disabled={busy || !denyReason.trim()}>Deny</Button>
            </div>
          </section>
        )}

        {/* Internal notes — dev + observer only */}
        {(isDev || isObserver) && (
          <section className="rounded-lg border border-border bg-card p-6">
            <h3 className="mb-3 flex items-center gap-2 font-medium">
              <MessageSquare className="h-4 w-4" /> Internal notes
              <span className="text-xs font-normal text-muted-foreground">(hidden from Admin)</span>
            </h3>
            <ul className="space-y-2">
              {notes.length === 0 && <li className="text-sm text-muted-foreground">No notes yet.</li>}
              {notes.map((n) => (
                <li key={n.id} className="rounded border border-border bg-background p-3">
                  <p className="whitespace-pre-wrap text-sm">{n.body}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{new Date(n.created_at).toLocaleString()}</p>
                </li>
              ))}
            </ul>
            {isDev && (
              <div className="mt-4 space-y-2">
                <Textarea rows={3} value={newNote} onChange={(e) => setNewNote(e.target.value)} placeholder="Add an internal note…" />
                <Button onClick={addNote} disabled={busy || !newNote.trim()} size="sm">Add note</Button>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
