# Badass Studio

Run `pnpm --dir sites/prism dev` from the repository root and open `/?studio` on the printed Vite URL. The gallery opens the collection first. Select **Studio** in its header to edit a card.

## Card modes

- **Flat** keeps the artwork still. Hover or drag across a print to see the selected foil. Moving away restores the unlit print.
- **3D** keeps the same layout as **Flat**. In the two-card view, each print tilts independently. Choose **Inspect** to enlarge one card. Tilt left to bring out the engraved motifs, right for a burst of fine rays around the seal, and up or down to catch the metallic sheen. Choose **Etch** on a UR card to catch the engraved details.
- In 3D, click, tap or press Enter or Space on the card to reveal the other edition. In the two-card view the prints swap in place. Repeat to reverse the transition. With reduced motion enabled, the print stays level and the editions change instantly.

## Studio

- Drop or choose a PNG, JPEG or WebP. A 5:7 image fills the print without cropping. Use **Fit** to keep a different aspect ratio entirely visible, or **Fill** to crop. Drag to adjust the crop.
- Choose a full image, foil frame or caption area. **Text** adds independent labels with a typeface, size and color. Drag a label to move it. With the card focused, the arrow keys move the selected label or image. Hold Shift for larger steps.
- Choose **None** for a matte print. With **Prism**, **Shatter** or **Etch** selected, move a pointer or finger across the print to shift the light. For a cropped image, use the Preview tab to move the light without reframing the image.
- Choose **Preview** and then **Reveal**. A framed upload gets a second version in the other metal. Other layouts use a generated back. You can also upload a back and edit each side independently. Use the arrows to switch sides, or compare the pair on desktop. Reveal works in both directions.
- **Export PNG** saves the displayed side at 1060 × 1484 pixels with rounded corners, text and the current reflection.
- Files stay in memory in the current tab. Switching between Demo and Studio keeps the draft. Reloading clears it. Reset keeps the uploaded pictures, clears the edits on the current side and restores the default effects.

The editable example uses an original AI-generated portrait in [reika.webp](src/reika.webp). Its text and frame are rendered separately. [composition.ts](src/composition.ts) defines the print geometry. The collection and transition use vgpu when available with a Canvas 2D fallback.
