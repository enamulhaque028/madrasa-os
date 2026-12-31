# Demo video and Bangla guide

Made from the in-app demo, so nothing real appears. Everything goes to `video-out/`, which git ignores.

1. Build and serve the site: `npx vite build --outDir video-out/site`, then `npx vite preview --outDir video-out/site --port 4190`.
2. `node tools/video/props.mjs http://localhost:4190/ video-out/props` makes the invented photo, paper and Excel list.
3. Read out the lines of `tools/video/script.mjs` (the current voice is Google AI Studio's, "Charon"), one sound file for each entry of
   `TAKES`, saved as `video-out/voice/raw/<chapters>.wav`. `node tools/video/voice.mjs $PWD/video-out` cuts them into lines.
4. `FAST=1 node tools/video/record.mjs http://localhost:4190/ $PWD/video-out` prints the papers that the film shows (macOS only).
5. `node tools/video/record.mjs http://localhost:4190/ $PWD/video-out [chapter ...]` films, in real time. Run it alone: a busy
   computer makes the motion jerky.
6. `node tools/video/join.mjs $PWD/video-out` puts the film, voice, subtitles and chapter marks together.
7. Stop the preview server before `npm run test:e2e`: Vite allows only one for a project.

Listen to the result, or have the lines transcribed and compared with `script.mjs`: a wrong cut in the voice cannot be seen.

The guide: words in `tools/guide/content.mjs`, then `node tools/guide/make.mjs http://localhost:4190/ $PWD/video-out`.
