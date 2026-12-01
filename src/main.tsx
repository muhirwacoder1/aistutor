import { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { Sample } from "./Sample";
import "./style.css";

declare global { interface Window { TR_CONFIG?: { convexUrl?: string; clerkKey?: string } } }
const url = window.TR_CONFIG?.convexUrl || import.meta.env.VITE_CONVEX_URL;
const key = window.TR_CONFIG?.clerkKey || import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const Cloud = lazy(() => import("./Cloud"));
createRoot(document.getElementById("root")!).render(
  url && key ? <Suspense fallback={<p className="gate">Opening your workspace…</p>}><Cloud url={url} publishableKey={key}/></Suspense> :
  (url || key) ? <p className="gate">Both the Clerk publishable key and Convex deployment URL are required to open this workspace.</p> : <Sample/>
);
