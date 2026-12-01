# TR Tutor student review

The private review opens in sample mode. The Settings button opens artwork import, answer language, curriculum materials, the sample teacher workspace, and sleep.

Choose **Workspace settings → Load artwork** and select your unzipped assets folder. The picker looks inside subfolders for **Mascot.svg** and **talking animation.svg**, and remembers both images in the current browser. To bundle the SVGs for every visitor, run the following from the extracted review source on your Mac.

```bash
cd "$HOME/Downloads/TR_Tutor_Review"
bash import-artwork.sh "$HOME/Downloads/TR_Tutor/assets"
npm ci
npm run check
```

The build is in dist. The commands build a separate review copy. The existing Cloudflare Worker continues serving its previously deployed build.

## Try the review

1. Start talking, allow the microphone, and ask about fractions. Voice input uses the browser’s speech recognition. Listening follows microphone levels, and Talk speaks its answer using the browser’s speech synthesizer. Type in Chat if the browser lacks voice support.
2. Switch from Talk to Chat using the bottom island. Compare 1/2 and 2/4, then change the interactive fraction model. Ask about osmosis to open the water-movement exercise.
3. In Canvas, draw with a mouse, touch, or pen. Pan, zoom, undo and redo. Choose Read my drawing. In a connected student workspace the tutor transcribes the image. Check the text and send it to Chat. The sample review accepts a typed transcription.
4. Go to Quizzes and select a practice topic. To test assignments, open Teacher preview in settings, create an exercise, switch to Student preview, and submit it. Switch back to the teacher desk to see the score. Sample data lasts for the open session.
5. Say “turn off” during voice input, or use the moon button, to show the clock. Wake tutor returns to the workspace.

## Connect a separate staging workspace

Use a dedicated Convex development deployment. Configure the Clerk Convex integration and the server-side GEMINI_API_KEY in that deployment. In the static build environment set VITE_CONVEX_URL and VITE_CLERK_PUBLISHABLE_KEY for staging. Deploy the included functions and schema to that staging backend and enroll staging users with the existing internal school.enroll function. See the original README for enrollment details. Use a fresh Gemini key. The review source and hosted sample contain no Gemini credentials.

Next rollout stages are custom topic generation and textbook exercises, a super-admin console with explicit authorization, and a production release following review of the exact artwork and signed-in flows.
