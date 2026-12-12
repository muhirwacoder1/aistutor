# TR Tutor student review

The private review opens in sample mode. The Settings button opens artwork import, answer language, curriculum materials, the sample teacher workspace, and sleep.

The tutor uses the original mascot’s neutral face. Its gaze changes while a reply is pending, then it jumps once when the answer arrives. An explicit affirmative or negative reply adds a small nod or head shake. The five coloured bars in the microphone button follow the live audio signal. Open Chat, choose **+ → Add photos & files**, select a file, and send it with a question. The review extracts a cited passage from a PDF with selectable text, a plain-text or Markdown document, or an image with printed English text. File limit is 5 MB. Photo recognition runs in the browser. In a connected student workspace, the file question and matching passage go to the authenticated Convex tutor action.

## Try the review

1. In the connected preview or signed-in student workspace, open Talk, check the greeting, allow the microphone, and ask about fractions. A pause or Send now submits the recording to GPT Audio Mini. Ask a follow-up hands-free, interrupt a reply and end the conversation. Check that the microphone turns off. Type in Chat if the browser lacks voice support.
2. Switch from Talk to Chat using the study navigation. Compare 1/2 and 2/4, then change the interactive fraction model. Ask about osmosis to open the water-movement exercise.
3. Open Canvas to type on a ruled notebook page or switch to Freehand to draw. Read a sketch on demand or enable reading after a pause. Correct the interpretation and ask the tutor on the page. Signed-in students keep their notebook pages, ink, replies, and practice progress on this device. The unsigned sample saves in the current browser tab. The sample handles simple unlabelled line sketches and uses local character recognition. The connected reader interprets handwriting and labelled graphs.
4. Open Quizzes and pick a practice set. Select an answer, check it, then review the explanation. Save and exit to resume in this tab. Results let you retry missed questions. To test assignments, open Teacher preview in settings, create an exercise, switch to Student preview, and submit it. Switch back to the teacher desk to see the score. Sample data lasts for the open session.
5. Use the moon button to show the clock. Wake tutor returns to the workspace.

## Connect a separate staging workspace

Use a dedicated Convex development deployment. Configure the Clerk Convex integration and the server-side GEMINI_API_KEY in that deployment. In the static build environment set VITE_CONVEX_URL and VITE_CLERK_PUBLISHABLE_KEY for staging. Deploy the included functions and schema to that staging backend and enroll staging users with the existing internal school.enroll function. See the original README for enrollment details. Use a fresh Gemini key. The review source and hosted sample contain no Gemini credentials.

Next rollout stages are custom topic generation and textbook exercises, a super-admin console with explicit authorization, and a production release following review of the exact artwork and signed-in flows.

## OpenRouter model trial

Run `npm run test:openrouter` and enter the key at the hidden prompt (or use an existing `OPENROUTER_API_KEY` environment variable) to exercise the four free model IDs against synthetic fractions material before deploying anything. It checks that a two-part question gets a numbered, cited response and that the speech API returns audio. The test makes five provider calls (classification, query embedding, page embeddings, answer, speech).

For the signed-in UI, use a separate Convex development deployment and test school with synthetic, nonpersonal content. Set two **server-side** environment variables in that deployment: `TR_TUTOR_PROVIDER=openrouter-test` and `OPENROUTER_API_KEY`. Point the review build at that staging deployment and its Clerk integration. The unsigned sample runs entirely in the browser. Removing the provider flag restores the existing Gemini path. A failed trial request does not switch to a paid model.

The trial ranks up to 12 recent published pages plus 6 in-scope keyword matches, re-embedding those candidates on demand. It answers across subjects from general knowledge and can search the web for current facts and sources. OpenRouter can charge for web searches. Test chat, read-aloud, file questions and Canvas transcription with sample data. Chat dictation uses on-device transcription. Trial result quality, Kinyarwanda speech and latency require live evaluation.


## Voice preview on your Mac

Run `npm run preview:openrouter` and enter the OpenRouter test key at the hidden prompt. This runs the review on 127.0.0.1:4281 with server-side calls for lesson answers, Canvas transcription, file answers and HeyGen speech. The test key lives in the server process. The static hosted sample has no server credentials.

In Live mode, check the spoken greeting, interrupt a response, and verify a follow-up uses the same WebRTC session. End the conversation and verify the browser releases the microphone. In Audio Mini mode, Talk sends a mono WAV recording to `openai/gpt-audio-mini` on the funded OpenRouter account. The model hears the completed turn and streams its own spoken reply and captions. Interrupt cancels playback and resumes listening. Chat dictation and Read answer aloud use their existing paths.
