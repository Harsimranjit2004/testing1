import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/lib/auth";
import { supabase, type CRPriority, type CRSystem } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { VoiceRecorder } from "@/components/VoiceRecorder";
import { ArrowLeft, Upload, X } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/new")({
  head: () => ({ meta: [{ title: "New Change Request" }] }),
  component: NewRequest,
});

function NewRequest() {
  const { session, role, loading, user } = useAuth();
  const navigate = useNavigate();
  const [system, setSystem] = useState<CRSystem>("HKMIS");
  const [priority, setPriority] = useState<CRPriority>("normal");
  const [heading, setHeading] = useState("");
  const [description, setDescription] = useState("");
  const [url, setUrl] = useState("");
  const [screenshots, setScreenshots] = useState<File[]>([]);
  const [voiceBlob, setVoiceBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!session) navigate({ to: "/login", replace: true });
    else if (role && role !== "admin") navigate({ to: "/dashboard", replace: true });
  }, [session, role, loading, navigate]);

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    setScreenshots((cur) => [...cur, ...files].slice(0, 3));
    e.target.value = "";
  };

  const removeFile = (idx: number) => setScreenshots((cur) => cur.filter((_, i) => i !== idx));

  async function uploadBlob(bucket: string, name: string, blob: Blob, contentType: string) {
    const path = `${user!.id}/${Date.now()}-${name}`;
    const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType, upsert: false });
    if (error) throw error;
    return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!url.trim()) { toast.error("URL is required"); return; }
    setBusy(true);
    try {
      const ssUrls: string[] = [];
      for (const f of screenshots) ssUrls.push(await uploadBlob("screenshots", f.name, f, f.type));
      let voiceUrl: string | null = null;
      if (voiceBlob) voiceUrl = await uploadBlob("voice-notes", "voice.webm", voiceBlob, "audio/webm");

      const { error } = await supabase.from("change_requests").insert({
        submitted_by: user!.id,
        system, priority, heading, description, url,
        screenshots: ssUrls,
        voice_note: voiceUrl,
      });
      if (error) throw error;
      toast.success("Request submitted");
      navigate({ to: "/dashboard" });
    } catch (err: any) {
      toast.error(err.message ?? "Failed to submit");
    } finally {
      setBusy(false);
    }
  };

  if (loading || !session || role !== "admin") {
    return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Loading…</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-4">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/dashboard"><ArrowLeft className="mr-1 h-4 w-4" /> Back</Link>
          </Button>
          <h1 className="text-lg font-semibold">New Change Request</h1>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        <form onSubmit={onSubmit} className="space-y-5 rounded-lg border border-border bg-card p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>System</Label>
              <Select value={system} onValueChange={(v) => setSystem(v as CRSystem)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="HKMIS">HKMIS</SelectItem>
                  <SelectItem value="BWMIS">BWMIS</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as CRPriority)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="heading">Heading</Label>
            <Input id="heading" required maxLength={200} value={heading} onChange={(e) => setHeading(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" required rows={5} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="url">URL <span className="text-red-600">*</span></Label>
            <Input id="url" required placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Screenshots (up to 3)</Label>
            <div className="flex flex-wrap items-center gap-2">
              {screenshots.map((f, i) => (
                <div key={i} className="flex items-center gap-2 rounded border border-border bg-background px-2 py-1 text-xs">
                  <span className="max-w-[140px] truncate">{f.name}</span>
                  <button type="button" onClick={() => removeFile(i)} className="text-muted-foreground hover:text-red-600">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {screenshots.length < 3 && (
                <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-dashed border-border bg-background px-3 py-1 text-xs hover:bg-accent">
                  <Upload className="h-3 w-3" /> Add image
                  <input type="file" accept="image/*" multiple className="hidden" onChange={handleFiles} />
                </label>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Voice message (optional)</Label>
            <VoiceRecorder onChange={setVoiceBlob} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" asChild>
              <Link to="/dashboard">Cancel</Link>
            </Button>
            <Button type="submit" disabled={busy}>{busy ? "Submitting…" : "Submit request"}</Button>
          </div>
        </form>
      </main>
    </div>
  );
}
