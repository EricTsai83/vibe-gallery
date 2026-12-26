import { presets, type Settings } from "./controls";
import { createWaves } from "./waves";

const context = document.querySelector("canvas")!.getContext("2d");
if (context) {
  mountControls(context);
} else {
  document.querySelector("footer")!.remove();
  document.querySelector("section p")!.textContent = "Canvas 2D is unavailable in this browser.";
}

function mountControls(ctx: CanvasRenderingContext2D) {
  const group = document.querySelector("[role=group]")!;
  const reset = document.querySelector<HTMLButtonElement>("#reset")!;
  let settings = presets.Drift;
  const render = createWaves(ctx, settings);

  const buttons = Object.entries(presets).map(([name, preset]) => {
    const button = document.createElement("button");
    button.textContent = name;
    button.onclick = () => select(preset);
    group.append(button);
    return { button, preset };
  });

  const controls = (Object.keys(settings) as (keyof Settings)[]).map((key) => {
    const label = document.createElement("label");
    const value = document.createElement("span");
    const input = document.createElement("input");
    input.type = "range";
    input.setAttribute("aria-label", key);
    input.oninput = () => {
      settings = { ...settings, [key]: input.valueAsNumber };
      value.textContent = input.value + "%";
      render(settings);
    };
    label.append(key, value, input);
    reset.before(label);
    return { key, value, input };
  });

  function select(next: Settings) {
    settings = next;
    for (const { input, value, key } of controls) {
      input.value = String(settings[key]);
      value.textContent = input.value + "%";
    }
    for (const { button, preset } of buttons) {
      button.setAttribute("aria-pressed", String(preset === next));
    }
    render(settings);
  }

  reset.onclick = () => select(presets.Drift);
  select(presets.Drift);
}
