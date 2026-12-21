import { afterEach, describe, expect, it } from "vitest";
import { renderGrid, wait } from "../../test/helpers";
import { duration, QUICK_MS } from "./motion";

const root = () => document.querySelector<HTMLElement>(".jdt-root")!;
const columnMenu = (name: string) =>
  document.querySelector<HTMLButtonElement>(
    `button[aria-label="${name} column menu"]`,
  )!;
const chevron = (rowId: string) =>
  document.querySelector<HTMLButtonElement>(
    `[data-row-id="${rowId}"][data-col-id="__expand"] button`,
  )!;

/** Animations other than the ones the grid had before motion: the chevron's turn. */
function newAnimations(): Animation[] {
  return document.getAnimations().filter((a) => {
    const target = (a.effect as KeyframeEffect | null)
      ?.target as Element | null;
    return !target?.closest(".jdt-expand");
  });
}

/** A stand-in for the OS reduced-motion setting, switchable at runtime. */
function stubReducedMotion(initial: boolean) {
  const real = window.matchMedia;
  let reduce = initial;
  const listeners = new Set<() => void>();
  window.matchMedia = ((query: string) => {
    if (!query.includes("prefers-reduced-motion"))
      return real.call(window, query);
    return {
      get matches() {
        return reduce;
      },
      media: query,
      addEventListener: (_: string, cb: () => void) => listeners.add(cb),
      removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
    } as unknown as MediaQueryList;
  }) as typeof window.matchMedia;
  return {
    set(value: boolean) {
      reduce = value;
      listeners.forEach((cb) => cb());
    },
    restore() {
      window.matchMedia = real;
    },
  };
}

let restore: (() => void) | null = null;
afterEach(() => {
  restore?.();
  restore = null;
});

describe("motion switch", () => {
  it("without motion, adds no mark and runs nothing new when a menu opens and a row expands (R136, AE23)", async () => {
    await renderGrid({
      renderDetail: () => <div style={{ height: 80 }}>details</div>,
    });
    expect(root().hasAttribute("data-motion")).toBe(false);
    columnMenu("Name").click();
    await wait(30);
    expect(document.querySelector(".jdt-popover")).not.toBeNull();
    expect(newAnimations()).toEqual([]);
    document.body.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true }),
    );
    await wait(30);
    expect(document.querySelector(".jdt-popover")).toBeNull();
    chevron("p1").click();
    await wait(30);
    expect(newAnimations()).toEqual([]);
    expect(document.querySelector("[data-closing]")).toBeNull();
  });

  it("marks the root when motion is on and the OS allows it", async () => {
    const stub = stubReducedMotion(false);
    restore = stub.restore;
    await renderGrid({ motion: true });
    expect(root().hasAttribute("data-motion")).toBe(true);
  });

  it("follows the OS reduced-motion setting, also when it changes (R125, AE24)", async () => {
    const stub = stubReducedMotion(true);
    restore = stub.restore;
    await renderGrid({
      motion: true,
      renderDetail: () => <div style={{ height: 80 }}>details</div>,
    });
    expect(root().hasAttribute("data-motion")).toBe(false);
    chevron("p1").click();
    await wait(30);
    expect(newAnimations()).toEqual([]);
    stub.set(false);
    await wait(30);
    expect(root().hasAttribute("data-motion")).toBe(true);
    stub.set(true);
    await wait(30);
    expect(root().hasAttribute("data-motion")).toBe(false);
  });

  it("stops running motion at once when the OS asks for reduced motion mid-slide", async () => {
    const stub = stubReducedMotion(false);
    restore = stub.restore;
    await renderGrid({
      motion: true,
      theme: { motionScale: 6 },
      renderDetail: () => <div style={{ height: 80 }}>details</div>,
    });
    chevron("p1").click();
    await wait(30);
    const running = () => newAnimations().filter((a) => a.playState === "running");
    expect(running().length).toBeGreaterThan(0);
    stub.set(true);
    await wait(20);
    expect(running()).toEqual([]);
  });

  it("accepts a speed of 0", async () => {
    await renderGrid({ motion: true, theme: { motionScale: 0 } });
    expect(root().style.getPropertyValue("--jdt-motion-scale")).toBe("0");
  });

  it("writes the speed setting to its CSS variable (R126)", async () => {
    await renderGrid({ motion: true, theme: { motionScale: 2 } });
    expect(root().style.getPropertyValue("--jdt-motion-scale")).toBe("2");
  });
});

describe("duration", () => {
  it("multiplies the base time by --jdt-motion-scale", () => {
    const el = document.createElement("div");
    document.body.appendChild(el);
    expect(duration(QUICK_MS, el)).toBe(QUICK_MS);
    el.style.setProperty("--jdt-motion-scale", "2");
    expect(duration(QUICK_MS, el)).toBe(QUICK_MS * 2);
    el.style.setProperty("--jdt-motion-scale", "nonsense");
    expect(duration(QUICK_MS, el)).toBe(QUICK_MS);
    el.remove();
  });
});
