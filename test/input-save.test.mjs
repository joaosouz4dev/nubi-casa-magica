import { test } from "node:test";
import assert from "node:assert/strict";
import { Input } from "../src/core/input.js";
import { Save } from "../src/systems/save.js";

class Surface {
  listeners = new Map();
  addEventListener(name, fn) {
    if (!this.listeners.has(name)) this.listeners.set(name, []);
    this.listeners.get(name).push(fn);
  }
  emit(name, data = {}) { for (const fn of this.listeners.get(name) || []) fn(data); }
  getBoundingClientRect() { return { left: 0, top: 0 }; }
}

function input() {
  globalThis.window = new Surface();
  globalThis.document = new Surface();
  document.body = { classList: { contains: () => false } };
  const canvas = new Surface();
  const events = [];
  new Input(canvas, { emit: (type, payload) => events.push({ type, payload }) });
  return { canvas, events };
}
const touch = (identifier, clientX = 10) => ({ identifier, clientX, clientY: 20 });
const event = (...touches) => ({ touches, changedTouches: touches });

test("cancelled touch and focus loss release the drag without a tap", () => {
  const { canvas, events } = input();
  canvas.emit("touchstart", event(touch(1)));
  canvas.emit("touchcancel", event(touch(1)));
  assert.equal(events.filter(e => e.type === "tap").length, 0);
  assert.equal(events.at(-1).payload.cancelled, true);
  canvas.emit("mousedown", { clientX: 1, clientY: 2 });
  window.emit("blur");
  window.emit("mouseup", { clientX: 1, clientY: 2 });
  assert.equal(events.filter(e => e.type === "tap").length, 0);
  canvas.emit("mousedown", { clientX: 1, clientY: 2 });
  window.emit("mouseup", { clientX: 1, clientY: 2 });
  assert.equal(events.filter(e => e.type === "tap").length, 1);
});

test("a second finger cannot finish or move the active touch", () => {
  const { canvas, events } = input();
  canvas.emit("touchstart", event(touch(1)));
  canvas.emit("touchstart", event(touch(2, 300)));
  canvas.emit("touchmove", event(touch(2, 350)));
  canvas.emit("touchend", event(touch(2, 350)));
  assert.equal(events.length, 1);
  canvas.emit("touchend", event(touch(1)));
  assert.equal(events.at(-1).type, "tap");
  assert.equal(events.at(-1).payload.x, 10);
});

test("invalid local saves recover and old partial saves retain progress", () => {
  for (const raw of ["null", "[]", '"invalid"', "{", '{"discoveries":null,"accessories":[]}']) {
    globalThis.localStorage = { getItem: () => raw, setItem() {} };
    const save = new Save();
    assert.equal(save.currentPet(), "nubi");
    assert.equal(save.addDiscovery("test"), true);
  }
  globalThis.localStorage = { getItem: () => '{"stars":{"total":42},"discoveries":{"kitchen":true}}', setItem() {} };
  const save = new Save();
  assert.equal(save.state.stars.total, 42);
  assert.equal(save.state.discoveries.kitchen, true);
  assert.deepEqual(save.state.accessories, {});
});
