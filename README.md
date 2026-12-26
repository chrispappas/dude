# Dude

A dancing stick figure that is 3D underneath and always flat, solid colour on screen. Pick moves, send bubbles into orbit around its head, arrange it all on a beat timeline, and export video, SVG or PNG.

<img src="docs/demo.svg" alt="The figure dancing while a bar of bubbles spins around its head" width="720">

## Start

Needs Node 22.18 or newer.

```bash
npm install
npm run dev
```

| Command                          | Does                                                     |
| -------------------------------- | -------------------------------------------------------- |
| `npm run dev`                    | Runs the studio with live reload                         |
| `npm run build`                  | Type-checks and builds the studio into `dist`            |
| `npm test`                       | Checks the rig, including every move-to-move change-over |
| `npm run lint`, `npm run format` | Checks and tidies the code                               |
| `npm run render`                 | Renders video or stills without a browser                |

## Build a sequence

A show is a row of clips. Each clip is one move plus one bubble effect, for some number of beats.

1. **New sequence** starts you off with one clip holding the logo pose.
2. Click a tile under **Move** and one under **Bubbles**. They change the selected clip, which is the filled one in the row.
3. **+ Add clip** puts another on the end and selects it. Choose its move and bubbles the same way.
4. Click any clip to go back and change it. **Beats** sets how long it lasts.

## Render from the command line

Every frame is drawn exactly, so nothing drops. Video needs [ffmpeg](https://ffmpeg.org).

```bash
npm run render -- reveal logo.mov --transparent
npm run render -- myshow.json clip.webm --transparent --size 1080x1080
npm run render -- floor still.png --beat 6.5
```

The first argument is a preset (`reveal`, `floor`, `orbit`, `crew`) or a show file copied from the studio's Export section. The output type follows the extension: `.mov` (ProRes 4444), `.webm`, `.mp4`, `.gif`, `.svg` or `.png`. Run it with `--help` for the options.

## How it fits together

```
src/rig/       the figure. Plain TypeScript, no React, no dependencies
  skeleton     bone lengths, and joints from a pose
  pose         making, tracing and blending poses
  poses        nine still figures; moves and bubbles animate them
  show         clips on a timeline: which pose and bubbles at which beat
  shapes       3D joints to flat shapes, with the cut-out lines
  canvas, svg  drawing those shapes
src/studio/    the React app
scripts/       the command-line renderer
```

Two ideas carry most of it:

- **`frame(show, beat, size)` is a pure function.** Any frame can be drawn in any order, so the studio, the exports and the command line always agree.
- **Every shape is the convex hull of a few circles.** That is why one frame can go to canvas, SVG or a tiny software rasteriser without being redrawn for each.

## Add a move

A move turns a beat into a pose. Limb angles are degrees away from hanging down, then forward. Add it to `MOVES` in `src/rig/moves.ts` and it appears in the studio.

```ts
salute: {
  name: 'Salute', beats: 2, at: 0,
  pose: (b) => build({ y: 350, lean: 5 * Math.sin(b * Math.PI), armB: [[120, 10], [220, 20]] }),
},
```

`PoseSpec` in `src/rig/pose.ts` lists everything `build` takes, and `keyed` makes a move from key poses.

## Add a bubble effect

Say where bubble `i` (0 is nearest the head) on each `side` (-1 or 1) should be, and add it to `BUBBLE_MODES` in `src/rig/bubbles.ts`.

```ts
stack: { name: 'Stack', beats: 4, place: (i, side) => ({ p: [side * 60, 130 * (i + 1), 0], r: 60 }) },
```

## Deploy

Every push to `main` builds and deploys to [dude.chrispappas.dev](https://dude.chrispappas.dev) through Cloudflare Workers Builds. The settings are in `cloudflare.config.ts`. To deploy by hand, sign in once with `npx cf auth login`, then run `npm run build && npm run deploy`.

## Credits

The poses were traced from the dancers in Superstar DJ, a 1999 typeface by Font-a-licious. The font itself is not included.
