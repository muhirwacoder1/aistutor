# TR Tutor student review

The private review opens in sample mode. The Settings button opens artwork import, answer language, curriculum materials, the sample teacher workspace, and sleep.

The tutor uses the original mascot’s neutral face. Its gaze changes while a reply is pending, then it jumps once when the answer arrives. An explicit affirmative or negative reply adds a small nod or head shake. The five coloured bars in the microphone button follow the live audio signal. Open Chat, choose **+ → Add photos & files**, select a file, and send it with a question. The review extracts a cited passage from a PDF with selectable text, a plain-text or Markdown document, or an image with printed English text. File limit is 5 MB. Photo recognition runs in the browser. In a connected student workspace, the file question and matching passage go to the authenticated Convex tutor action.

## Try the review

1. Start talking, allow the microphone, and ask about fractions. Voice input uses the browser’s speech recognition. Listening follows microphone levels, and Talk speaks its answer using the browser’s speech synthesizer. Type in Chat if the browser lacks voice support.
2. Switch from Talk to Chat using the bottom island. Compare 1/2 and 2/4, then change the interactive fraction model. Ask about osmosis to open the water-movement exercise.
3. In Canvas, draw with a mouse, touch, or pen. Pan, zoom, undo and redo. Choose Read my drawing. In a connected student workspace the tutor transcribes the image. Check the text and send it to Chat. The sample review accepts a typed transcription.
4. Go to Quizzes and select a practice topic. To test assignments, open Teacher preview in settings, create an exercise, switch to Student preview, and submit it. Switch back to the teacher desk to see the score. Sample data lasts for the open session.
5. Say “turn off” during voice input, or use the moon button, to show the clock. Wake tutor returns to the workspace.

## Connect a separate staging workspace

Use a dedicated Convex development deployment. Configure the Clerk Convex integration and the server-side GEMINI_API_KEY in that deployment. In the static build environment set VITE_CONVEX_URL and VITE_CLERK_PUBLISHABLE_KEY for staging. Deploy the included functions and schema to that staging backend and enroll staging users with the existing internal school.enroll function. See the original README for enrollment details. Use a fresh Gemini key. The review source and hosted sample contain no Gemini credentials.

Next rollout stages are custom topic generation and textbook exercises, a super-admin console with explicit authorization, and a production release following review of the exact artwork and signed-in flows.

## OpenRouter model trial

Run `npm run test:openrouter` and enter the key at the hidden prompt (or use an existing `OPENROUTER_API_KEY` environment variable) to exercise the four free model IDs against synthetic fractions material before deploying anything. It checks that a two-part question gets a numbered, cited response and that the speech API returns audio. The test makes five provider calls (classification, query embedding, page embeddings, answer, speech).

For the signed-in UI, use a separate Convex development deployment and test school with synthetic, nonpersonal content. Set two **server-side** environment variables in that deployment: `TR_TUTOR_PROVIDER=openrouter-test` and `OPENROUTER_API_KEY`. Point the review build at that staging deployment and its Clerk integration. The unsigned sample runs entirely in the browser. Removing the provider flag restores the existing Gemini path. A failed trial request does not switch to a paid model.

The trial ranks up to 12 recent published pages plus 6 in-scope keyword matches, re-embedding those candidates on demand. It searches the curriculum, without a web-search provider. Test chat, read-aloud, file questions and Canvas transcription with sample data. Dictation still uses browser speech recognition. Trial result quality, Kinyarwanda speech and latency require live evaluation.


## Voice preview on your Mac

Run `npm run preview:openrouter` and enter the OpenRouter test key at the hidden prompt. This runs the review on 127.0.0.1:4281 with server-side calls for lesson answers, Canvas transcription, file answers and HeyGen speech. The test key lives in the server process. The static hosted sample has no server credentials.

Speech input records the microphone and transcribes locally with Whisper Tiny in a browser worker. A pause submits the recording, and Stop listening submits it immediately. The initial use downloads the model and later uses the browser cache. Playback is unlocked when the user starts listening, so delayed API responses can play. Cancelling playback or leaving the screen stops pending audio. Check voice input with a real microphone on the target browser.

Verification fed a synthetic spoken question through the real MediaRecorder, mono WAV conversion and Whisper worker in both development and built previews. Both correctly transcribed “Why are two quarters equal to one half?”. The built preview generated a real tutor answer and played a 16.89-second HeyGen reply to completion.

The four original OpenRouter models are still used for classification, retrieval, answering and speech output. Audio input uses free browser inference because a live trial of the free Nano Omni endpoint returned HTTP 402 requiring at least $0.50 balance for audio input. English was tested. Recognition accuracy in Kinyarwanda requires evaluation.
