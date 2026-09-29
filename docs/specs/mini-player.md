# `<mini-player>` — pop content out into a floating window (Soon lab 🔮)

Lab · pattern B. Plan §5.2. Status `experimental`.

## Anatomy
```html
<mini-player id="player" width="360" height="240">
  <video src="…" controls></video>
</mini-player>
<button commandfor="player" command="--pop-out">Pop out</button>
```

## Behavior
- **`--pop-out`:**
  - With the **Document Picture-in-Picture** API (Chrome desktop 116+, Firefox 151; 🔮), open a PiP window (`documentPictureInPicture.requestWindow({ width, height })`), copy the document's stylesheets, and **move** the host's children into the PiP window's body. `moveBefore` isn't available across documents, so use `append` (state such as a video's `currentTime`/playing is restored manually).
  - On `pagehide` of the PiP window, move the children back.
  - Fallback: an in-page floating panel. The host becomes `popover="manual"`, positioned at the inline-end/block-end corner, draggable with `usePointerDrag` + `createScrub`, snapping to corners with velocity projection, and closable.
- **`--pop-in`** returns the content. Every mode change fires `popchange` (`detail: { mode: 'window' | 'floating' | 'inline' }`).
- The floating panel respects safe areas and keeps a 44 px drag target. Keyboard: arrows move it between corners when focused.
- **States:** `window`, `floating`, `inline`, `dragging`.

## API
- **Attributes:** `width`, `height`, `corner` (default `end-end`).
- **Commands:** `--pop-out`, `--pop-in`, `--toggle`.
- **Events:** `popchange`.

## Tests
- The fallback floating mode: pop out, drag to a corner, pop in.
- The Document PiP path, mocked when unsupported (feature detection).
- The event.
- Focus management.
- axe passes.

## Docs demos
Video mini player, timer pop-out, live chat pop-out.

## Patterns
`mini-player`.
