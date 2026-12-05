import { ConvexError } from "convex/values";
import {TeacherQuizzes} from "./student/Assignments";
import { useState } from "react";
import { ArrowRight, BookOpen, Check, FilePlus2, Search, X, Upload } from "lucide-react";
import type { FormEvent } from "react";
import type { ReviewItem, Workspace, Batch } from "./model";
import { grade, course } from "./model";
import { readLessonPdf } from "./pdf";
import ContextCards from "./vendor/ContextCards";

export function PageCard({ row }: { row: ReviewItem }) {
  return <ContextCards className="source-card" labels={{header: "Source page", count: String(row.page)}} chunks={[{
    title: row.title, body: row.excerpt, chars: "p. " + row.page, source: row.title, badge: "TR", tone: "source-stamp",
  }]}/>;
}
function ImportForm({ add, close }: { add: Workspace["add"]; close: () => void }) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [format,setFormat] = useState("text");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);setError("");
    try {
      const first = Number(form.get("first"));
      const pages = format === "pdf" ? await readLessonPdf(form.get("pdf") as File, first) : [{ page:first, text:String(form.get("body")).trim() }];
      if (pages.some(p => p.page > 9999 || p.text.length < 20)) throw new Error("Check page numbers and include at least 20 characters per page.");
      await add({title:String(form.get("title")).trim(),language:form.get("lang") as Batch["language"],pages});close();
    } catch (e) {setError(e instanceof Error ? e.message : "Import failed. Please try again.");} finally {setBusy(false);}
  }
  return <form onSubmit={submit} className="import-panel"><div className="row-between"><h2>Import a lesson</h2><button type="button" className="icon-btn" onClick={close} aria-label="Close import"><X size={19}/></button></div>
    <div className="form-grid"><label>Lesson title<input name="title" required minLength={2} maxLength={110} placeholder="e.g. Equivalent fractions"/></label><label>First page<input type="number" name="first" defaultValue={1} min={1} max={9999} required/></label></div>
    <div className="form-grid"><label>Format<select value={format} onChange={e => setFormat(e.target.value)}><option value="text">Paste text</option><option value="pdf">PDF document</option></select></label><label>Source language<select name="lang"><option value="en">English</option><option value="rw">Kinyarwanda</option></select></label></div>
    {format === "pdf" ? <label>PDF · up to 5 MB<input type="file" name="pdf" accept="application/pdf,.pdf" required/></label> : <label>Lesson text<textarea name="body" minLength={20} maxLength={8000} required rows={5}/></label>}
    <label className="check"><input type="checkbox" required/> I have permission to share these pages.</label>
    {error && <p role="alert">{error}</p>}<button className="dark-btn" disabled={busy}><Upload size={15}/>{busy ? "Importing…" : "Add to review"}</button></form>;
}
function MemberForm({ save }: { save: NonNullable<Workspace["setSchoolMember"]> }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const subject = String(fields.get("subject")).trim();
    const role = fields.get("role") === "teacher" ? "teacher" : "student";
    setBusy(true);
    setMessage("");
    try {
      await save(subject, role);
      setMessage(`Saved ${role} access for ${subject}.`);
      form.reset();
    } catch (error) {
      setMessage(error instanceof ConvexError && typeof error.data === "string"
        ? error.data : "Could not save access. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return <form className="import-panel" onSubmit={submit}>
    <h2>School members</h2>
    <p>Ask the member for the account ID on their membership screen.</p>
    <div className="form-grid">
      <label>Account ID<input name="subject" required pattern="user_[a-zA-Z0-9]+" maxLength={105} placeholder="user_…"/></label>
      <label>School role<select name="role"><option value="student">Student</option><option value="teacher">Teacher</option></select></label>
    </div>
    <button className="dark-btn" disabled={busy}>{busy ? "Saving…" : "Save member access"}</button>
    <p role="status">{message}</p>
  </form>;
}

export function Desk({ workspace }: { workspace: Workspace }) {
  const [filter,setFilter] = useState("all");
  const [search,setSearch] = useState("");
  const [selected,setSelected] = useState("");
  const [importing,setImporting] = useState(false);
  const [notice,setNotice] = useState("");
  const [pending,setPending] = useState(false);
  const rows = workspace.rows.filter(r => (filter === "all" || filter === r.status) && r.title.toLowerCase().includes(search.toLowerCase()));
  const row = rows.find(r => r.id === selected);
  return <><div className="title-row"><div><div className="kicker"><span className="active-dot"/>CURRICULUM STUDIO</div><h1>Review <em>desk.</em></h1><p>Read each page before making it available to learners.</p></div><button className="dark-btn" onClick={() => {setImporting(true);setNotice("");}}><FilePlus2 size={16}/>Import lesson</button></div>
    {workspace.setSchoolMember && <MemberForm save={workspace.setSchoolMember}/>}
    {importing && <ImportForm close={() => setImporting(false)} add={async input => {const n=await workspace.add(input);setNotice(n ? `${n} page(s) added to review.` : "Already imported.");setFilter("pending");setSearch("");return n;}}/>}
    <div className="review-tools"><div className="segments">{[["all","All pages"],["pending","In review"],["published","Published"]].map(([v,t])=><button key={v} aria-pressed={v===filter} onClick={()=>setFilter(v)}>{t}</button>)}</div><label className="search"><Search size={15}/><input aria-label="Search loaded lesson pages" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find a lesson"/></label></div>
    <div className="table">{rows.map(r=><button className="table-row" key={r.id} onClick={()=>setSelected(selected===r.id?"":r.id)}><BookOpen size={19}/><span><strong>{r.title}</strong><small>{grade} · {course} · p. {r.page}</small></span><span className={"status "+r.status}>{r.status==="pending"?"In review":"Published"}</span><ArrowRight size={15}/></button>)}{!rows.length&&<p>No matching pages. Import a lesson or change your filters.</p>}</div>
    {workspace.more&&<button className="outline-btn" disabled={workspace.busy} onClick={workspace.more}>Load more pages</button>}
    {row&&<div className="review-detail"><PageCard row={row}/><button className="dark-btn" disabled={pending} onClick={async()=>{setPending(true);try{await workspace.review(row);setNotice(row.status==="pending"?"Page published.":"Page returned to review.");setSelected("");}catch{setNotice("Could not update the page. Try again.");}finally{setPending(false);}}}><Check size={16}/>{row.status==="pending"?"Publish page":"Return to review"}</button></div>}
    {notice&&<p role="status">{notice}</p>}<TeacherQuizzes w={workspace}/></>;
}
