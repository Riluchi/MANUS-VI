# MANUS-VI · Trail Pen Studio

[Open Studio in English](https://riluchi.github.io/MANUS-VI/?lang=en) · [Visitor handout PDF](https://riluchi.github.io/MANUS-VI/guide.pdf) · [Downloads](https://github.com/Riluchi/MANUS-VI/releases) · [Language reference](language/en.md) · [日本語](../README.md)

Create pen drawings and 3D wireframes in a browser. Replay them stroke by stroke with a dedicated QvPen station in a compatible VRChat world. The gallery, lettering and SVG tools work without a sign-in or an API key. The demo world is under review. No public VRChat instance is linked here.

## Try a drawing

1. Choose [Moonlit owl](https://riluchi.github.io/MANUS-VI/?lang=en#100002) or [Armillary sphere](https://riluchi.github.io/MANUS-VI/?lang=en#300002). Play or scrub the drawing. Drag the 3D preview to rotate it.
2. Choose **Copy for VRChat**. On the station, select **Take pen**. Wait for your name, ask before erasing a previous drawing and select **Clear** if necessary.
3. Select **2D board** or **3D origin**. In 3D, position the marker and drop it before starting from the panel. Grabbing, using or dropping the marker never starts a drawing. On PC, click the input, use **Ctrl+A → Backspace → Ctrl+V → Run text**. You can also enter a gallery code, select **Load code**, check the summary and choose **Run text**.
4. **Stop** cancels remaining strokes. **Return pen** leaves the drawing on display. **Clear** removes it. **Hide for me** only affects your own view.

## Create and share

- **Ask AI** copies instructions for your chosen AI. Paste its response back into Studio to generate and validate strokes. Plain text prompts are also available in [2D](../prompts/2d-en.txt) and [3D](../prompts/3d-en.txt). Nothing is sent automatically.
- **Text** supports Japanese characters, Latin letters and numbers. Each page is a separate drawing. **Import** accepts static SVG and plain drawing commands. For STL and FBX use the [desktop tools](portable/README.md).
- For Codex, ask `$skill-installer` to install `skills/manus-vi-2d` or `skills/manus-vi-3d` from `Riluchi/MANUS-VI`. Try `$manus-vi-3d Create a lighthouse in strokes and check the TXT for VRChat.`
- **Gallery codes** are curated. For personal art, share TXT or use the link button next to Copy. The link contains the pen coordinates. Anyone with the link can read lettering as well as the drawing. Use TXT if your messenger shortens long links.
- [Downloads](https://github.com/Riluchi/MANUS-VI/releases/latest) include the offline HTML, both skills, a Windows studio, sample collection and a Unity station. Choose the Creator edition for the same station with an editor-only command to export Drawing Studio. Install one edition.
- [Workshop examples](../examples/atelier/) include two drawings and generation scripts. An optional [invitation-only event host](relay.md#english) is available for temporary codes. Drawings on its list are public for ten minutes.
- [Unity setup](world.md) and [developer notes](development.md). Code is under [MIT](../LICENSE). Gallery artwork is by Riluchi, [CC BY 4.0](../examples/LICENSE.md). Japanese strokes use KanjiVG © 2009–2026 Ulrich Apel, converted to polylines, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). See [third-party notices](../traildraw/NOTICE.md).
