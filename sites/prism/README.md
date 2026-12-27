# Badass Studio

Run `pnpm --dir sites/prism dev` from the repository root and open `/?studio` on the printed Vite URL. The gallery opens the Holo Archive first. Choose **Create in Studio** (**Studio** on small screens) to design a card with the current finish. Later visits in the same tab preserve Studio’s own settings.

## Card modes

- **Flat** keeps the artwork still. Hover or drag across a print to see the selected foil. Moving away restores the unlit print for Prism and Shatter. Etch holds the last light position.
- **3D** keeps the same layout as **Flat**. In the two-card view, each print tilts independently. Choose **Inspect** to focus on one card.
- The archive starts with **Prism** and **Etch** on. **Prism** and **Shatter** share the foil layer. Select either one again to turn it off. Toggle **Etch** independently to add relief with or without foil.
- In 3D, click, tap or press Enter or Space on the card to reveal the other edition. In the two-card view the prints swap in place. Repeat to reverse the transition. With reduced motion enabled, the print stays level and the editions change instantly.
- On a single card, choose **2×** to examine the print with its selected finish. Drag to pan or use the arrow keys. **Portrait**, **Frame**, **Title** and **Seal** jump straight to each detail. Press Escape to close. A second Escape leaves inspection.
- In Flat mode, choosing a foil previews the light once unless reduced motion is enabled.
- **Etch** works on both editions. On SSR prints the light follows Hisoka’s playing cards and the green flares behind Frieza. On UR prints it follows Hisoka’s hair and Frieza’s energy sphere and lightning. Move across the card or tilt it to shift the highlights. The same relief appears in 2× and Save. Studio generates its own relief from the print.
- The side arrows change editions instantly. **Reveal** names the target edition and plays the light transition. The **?** button explains controls and keyboard shortcuts.
- During loading, a static preview shows the frame, title and seal until the interactive finish is ready. If the image fails or stalls for 10 seconds, use **Retry** to reload it without clearing the Studio draft.

## Studio

- Drop or choose a PNG, JPEG or WebP. A 5:7 image fills the print without cropping. Use **Fit** to keep a different aspect ratio entirely visible, or **Fill** to crop. Drag to adjust the crop.
- Choose a full image, foil frame or caption area. **Text** adds independent labels with a typeface, size and color. Drag a label to move it. With the card focused, the arrow keys move the selected label or image. Hold Shift for larger steps.
- Toggle off all active effects for a matte print. With **Prism**, **Shatter** or **Etch** selected, move a pointer or finger across the print to shift the light. For a cropped image, use the Preview tab to move the light without reframing the image.
- Open **Relief** or choose **Etch**. **Auto** follows changes in brightness and color across the image, frame and lettering. Switch it off to keep just the painted relief. Use **Light** to move the reflection, **Brush** to raise an area and **Erase** to flatten it. Tap or drag on the print. The colored guide disappears when you release. **Undo** removes the last stroke and **Clear strokes** removes all manual edits on this side.
- **Brush size** uses print pixels. **Depth** adjusts the bevel, and **Reflection** adjusts the foil and highlights. Strokes stay in the same place on the card when you reframe a photo. Replacing a picture resets that side’s relief. All processing runs locally.
- Choose **Preview** and then **Reveal**. A framed upload gets a second version in the other metal. Other layouts use a generated back. You can also upload a back and edit each side independently. Use the arrows to switch sides, or compare the pair on desktop. Reveal works in both directions.
- **Export PNG** saves the displayed side at 1060 × 1484 pixels with rounded corners, text and the current reflection.
- Files stay in memory in the current tab. Switching between Archive and Studio keeps the draft. Reloading clears it. Reset keeps the uploaded pictures, clears the edits on the current side and restores the default effects.

The editable example uses an original AI-generated portrait in [reika.webp](src/reika.webp). Its text and frame are rendered separately. [composition.ts](src/composition.ts) defines the print geometry. The collection and transition use vgpu when available with a Canvas 2D fallback.
