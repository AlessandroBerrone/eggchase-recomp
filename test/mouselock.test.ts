import assert from "node:assert/strict";
import { test } from "node:test";
import { MouseLock } from "../src/ui/mouselock.ts";

/** Una pagina finta, con un browser che concede o rifiuta il blocco. */
function setup() {
  const page = Object.assign(new EventTarget(), {
    pointerLockElement: null as unknown,
    exitPointerLock: () => release(),
  });
  const state = { wanted: true, refuse: 0, requests: 0, changes: [] as boolean[] };
  const release = () => {
    page.pointerLockElement = null;
    page.dispatchEvent(new Event("pointerlockchange"));
  };
  const answer = () => {
    if (state.refuse-- > 0) page.dispatchEvent(new Event("pointerlockerror"));
    else {
      page.pointerLockElement = target;
      page.dispatchEvent(new Event("pointerlockchange"));
    }
  };
  let pending = false;
  const target = {
    ownerDocument: page,
    requestPointerLock: () => {
      state.requests++;
      pending = true;
    },
  };
  const lock = new MouseLock(target as unknown as HTMLElement, () => state.wanted, (byUser) => state.changes.push(byUser));
  const settle = () => {
    if (pending) {
      pending = false;
      answer();
    }
  };
  return { lock, state, release, settle };
}

test("mouse: si blocca in partita e si libera quando non serve più, senza sembrare un Esc", () => {
  const { lock, state, settle } = setup();
  lock.update();
  settle();
  assert.equal(lock.active, true);
  state.wanted = false;
  lock.update();
  assert.equal(lock.active, false);
  assert.deepEqual(state.changes, [false, false]);
});

test("mouse: se lo libera il browser, la partita lo viene a sapere", () => {
  const { lock, state, settle, release } = setup();
  lock.update();
  settle();
  release();
  assert.deepEqual(state.changes, [false, true]);
});

test("mouse: un permesso arrivato a partita già in pausa viene restituito", () => {
  const { lock, state, settle } = setup();
  lock.update();
  state.wanted = false;
  lock.update();
  settle();
  assert.equal(lock.active, false);
  assert.ok(!state.changes.includes(true));
});

test("mouse: subito dopo un Esc il browser rifiuta, e si riprova finché serve", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { lock, state, settle } = setup();
  state.refuse = 3;
  lock.update();
  for (let i = 0; i < 3; i++) {
    settle();
    t.mock.timers.tick(250);
  }
  settle();
  assert.equal(lock.active, true);
  assert.equal(state.requests, 4);
});

test("mouse: se il browser rifiuta sempre, si smette di chiedere", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { lock, state, settle } = setup();
  state.refuse = Infinity;
  lock.update();
  for (let i = 0; i < 30; i++) {
    settle();
    t.mock.timers.tick(250);
  }
  assert.equal(lock.active, false);
  assert.equal(state.requests, 9);
});
