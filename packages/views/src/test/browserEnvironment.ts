// jsdom has no layout or animation engine. Test reduced motion here and
// exercise both preferences with the real browser.
if (typeof document !== "undefined" && !globalThis.matchMedia) {
  globalThis.matchMedia = (media) =>
    Object.assign(new EventTarget(), {
      media,
      matches: media === "(prefers-reduced-motion: reduce)",
      onchange: null,
      addListener() {},
      removeListener() {},
    });
}

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

if (typeof Element !== "undefined" && !Element.prototype.getAnimations) {
  Object.defineProperty(Element.prototype, "getAnimations", {
    configurable: true,
    value: () => [],
  });
}

// Animate UI highlights use direct HTML animations, even in reduced motion.
// Keep Element untouched so Motion uses its JS driver in the absence of WAAPI.
if (typeof HTMLElement !== "undefined" && !HTMLElement.prototype.animate) {
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value: () => ({
      finished: Promise.resolve(),
      playState: "finished",
      cancel() {},
      finish() {},
    }),
  });
}

// jsdom represents paths as SVGElement and lacks native stroke geometry.
if (typeof SVGElement !== "undefined" && typeof SVGGeometryElement === "undefined") {
  Object.defineProperty(globalThis, "SVGGeometryElement", {
    configurable: true,
    value: class extends SVGElement {},
  });
}
