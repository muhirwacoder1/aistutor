# TR Tutor · Study Room

A hosted React application with a Clerk sign-in and Convex Cloud backend. The student workspace includes lesson questions with page citations, a lesson shelf and an interactive fraction diagram. The teacher workspace imports PDFs or pasted text and reviews pages before publication.

## Deploy the authenticated app

1. In Clerk, create or select the TR application and activate its Convex integration. Copy the Frontend API URL and publishable key. Keep production and development instances paired with their respective Convex deployments.
2. In your TR Convex Cloud deployment, set CLERK_JWT_ISSUER_DOMAIN to the Clerk Frontend API URL. From this project, run npm ci and npx convex deploy with the TR project's production deployment selected. In CI use CONVEX_DEPLOY_KEY as a private build secret.
3. On the static host, set VITE_CONVEX_URL to the production deployment HTTPS URL ending in .convex.cloud and VITE_CLERK_PUBLISHABLE_KEY to the matching public key. Run npm run build and publish dist. Configure the website domain for your Clerk instance. No app server, container or Docker is required.
4. Sign in as an adult tester. An operator grants membership by running school:enroll in the Convex dashboard with {"subject":"user_FROM_CLERK","role":"teacher","schoolCode":"tr-pilot","schoolName":"TR Pilot"}. Enroll a second adult tester as student with the same school code. To bootstrap a school administrator, use the same operator-only enrollment with role `admin`. School Admins can grant student or teacher access in their own school using the account ID shown on the membership-pending screen.
5. As a teacher, import a lesson and publish a page. As the student, open Lesson shelf and ask about that page. Returning the page to review removes it from subsequent tutor searches.

VITE_TR_GRADE and VITE_TR_COURSE optionally set the active grade and course, with defaults P4 and Mathematics. A deployment with neither service setting opens a clearly labeled interactive sample. Sample questions and edits live only in the current tab. A partially configured deployment shows a configuration error. The connected tutor answers across academic subjects and uses published pages when relevant. The learner workspace is intended for adult pilot testing until the project's consent, safeguarding and school deployment requirements are complete.

## Talk

Opening **Talk** starts a session. Connected modes generate the greeting and replies in the same cloud voice. The unsigned demo uses the browser’s speech service.

**Live** uses a persistent WebRTC audio connection to OpenAI after Convex verifies student access. Convex requires both `premium: true` on the student’s membership and a server-only `OPENAI_REALTIME_API_KEY`. Only trusted backend operators can set the membership field. Existing memberships default to standard. This uses separate OpenAI billing for `gpt-realtime-2.1`. During a call microphone audio streams directly to OpenAI. Convex supplies lesson context during setup. Live mode has no web search. Remove the setting to return to Audio Mini.

**Audio Mini** uses `openai/gpt-audio-mini` through OpenRouter for all standard students, plus premium students when the live key is absent or WebRTC is unavailable. A pause or **Send now** sends each question. Talk listens again after playback. Speak over a reply on devices with echo cancellation or choose **Interrupt**. **End conversation** releases the microphone, as does leaving Talk or a minute of inactivity while listening. The server includes the student's language, recent conversation and published lesson excerpts. The browser schedules the returned PCM packets as they arrive. OpenRouter bills this paid model per use.

For the local preview, run `npm ci`, `npm run build` and `npm run preview:openrouter`. Enter the OpenRouter key at the hidden prompt, then open the printed URL. For signed-in Talk, set `OPENROUTER_API_KEY` on the matching Convex deployment and deploy the included Convex HTTP action and frontend. The frontend obtains a Clerk token before calling the deployment's `/talk` route. The chat provider setting is independent.

## Gemini connection

The hosted learner workspace calls school:askGemini, a Convex action. Set GEMINI_API_KEY as a private Convex environment variable. GEMINI_MODEL optionally selects a model, with gemini-3.5-flash-lite as the default. No browser key or Gemini npm dependency is required. The action sends the question and matching published excerpts to Google and enables Google Search. It checks lesson quotations before assigning a book citation and rechecks membership and publication before saving. If Gemini is unavailable, the tutor returns the published lesson extract. The original school:ask mutation remains available to existing clients.

After saving the key, push to the selected cloud deployment and run the operator-only school:checkGemini action. A successful response is {"ok":true,"model":"gemini-3.5-flash-lite"}. This confirms an actual provider response. The sample workspace continues to use its bundled lesson responses. Sign in with a student membership and publish a relevant lesson to use Gemini in the classroom.

## Validate

Use npm run check for TypeScript, tenant and role checks, tutor checks, and the production web build. PDF import keeps the physical page offset and extracts selectable text in the browser. Study answers may use model knowledge, web search and published school material. Imported pages enter the review queue first. Signed-in questions are saved under the authenticated school membership. The question box supports English, Kinyarwanda, and bilingual hints. Source quotations remain in their uploaded language.

See THIRD_PARTY_NOTICES.md for the component and typeface credits.

## Cloudflare deployment

The frontend can run on Cloudflare Workers. The static hosting adapter reads two public runtime bindings, TR_CONVEX_URL and TR_CLERK_PUBLISHABLE_KEY, and serves them from /tr-config.js. The chosen 250tutor deployment is https://careful-mastiff-961.convex.cloud. The Worker keeps the sample accessible while waiting for Clerk. Setting both public values activates the signed-in path without rebuilding the frontend. In a separate static host build, use the VITE_ variables above. The worker holds no lesson, session or school data. After npm run build, node hosting/make-worker.mjs dist /tmp/tr-worker.mjs produces a single ES module for Cloudflare's module upload API.
