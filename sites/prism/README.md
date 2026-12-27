# Badass Studio

Run `pnpm --dir sites/prism dev` from the repository root and open `/?studio` on the printed Vite URL. The gallery opens the collection first. Select **Studio** in its header to edit a card.

- Drop or choose a PNG, JPEG or WebP. A 5:7 image fills the print without cropping. Use **Fit** to keep a different aspect ratio entirely visible, or **Fill** to crop. Drag to adjust the crop.
- Choose a full image, foil frame or caption area. **Text** adds independent labels with a typeface, size and color. Drag a label to move it. With the card focused, the arrow keys move the selected label or image. Hold Shift for larger steps.
- Switch on **Foil** or choose **Prism**, **Shatter** or **Etch**. Move a pointer or finger across the print to shift the light. For a cropped image, use the Preview tab to move the light without reframing the image.
- Choose **Preview** and then **Reveal**. A framed upload gets a second version in the other metal. Other layouts use a generated back. You can also upload a back and edit each side independently. Use the arrows to switch sides, or compare the pair on desktop. Reveal works in both directions.
- **Export PNG** saves the displayed side at 1060 × 1484 pixels with rounded corners, text and the current reflection.
- Files stay in memory in the current tab. Switching between Demo and Studio keeps the draft. Reloading clears it. Reset keeps the uploaded pictures, clears the edits on the current side and restores the default effects.

The editable example uses an original AI-generated portrait in [reika.webp](src/reika.webp). Its text and frame are rendered separately. [composition.ts](src/composition.ts) defines the print geometry. The collection and transition use vgpu when available with a Canvas 2D fallback.
