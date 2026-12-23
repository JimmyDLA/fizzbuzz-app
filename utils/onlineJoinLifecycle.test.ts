/**
 * Rapid Matchmake leave-and-rejoin must abandon a stale in-flight join
 * and never adopt that seat as the active room.
 */
import {
  createOnlineJoinLifecycle,
  isOnlineJoinAbandoned,
  OnlineJoinAbandonedError,
  type LeaveableOnlineRoom,
} from "./onlineJoinLifecycle";

function assert(condition: unknown, label: string): asserts condition {
  if (!condition) throw new Error(label);
}

function assertEqual(actual: unknown, expected: unknown, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

type FakeRoom = LeaveableOnlineRoom & {
  id: string;
  left: boolean;
  leaveCalls: number;
};

function fakeRoom(id: string): FakeRoom {
  const room: FakeRoom = {
    id,
    left: false,
    leaveCalls: 0,
    reconnection: { enabled: true },
    leave() {
      room.left = true;
      room.leaveCalls += 1;
      room.reconnection!.enabled = false;
    },
  };
  return room;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function runOnlineJoinLifecycleTests(): Promise<void> {
  assertEqual(isOnlineJoinAbandoned(new OnlineJoinAbandonedError()), true, "abandoned error is detected");
  assertEqual(isOnlineJoinAbandoned(new Error("nope")), false, "other errors are not abandoned joins");

  {
    const lifecycle = createOnlineJoinLifecycle<FakeRoom>();
    const firstJoin = deferred<FakeRoom>();
    const events: string[] = [];
    const roomA = fakeRoom("a");
    const roomB = fakeRoom("b");

    const first = lifecycle.join(async () => {
      events.push("connect-a");
      return firstJoin.promise;
    });

    for (let i = 0; i < 20 && events[0] !== "connect-a"; i += 1) {
      await Promise.resolve();
    }
    assertEqual(events.join(","), "connect-a", "first join starts immediately");

    const left = lifecycle.leave();
    const second = lifecycle.join(async () => {
      events.push("connect-b");
      assertEqual(roomA.left, true, "stale room is left before the next joinOrCreate");
      return roomB;
    });

    firstJoin.resolve(roomA);
    const firstResult = await first;
    await left;
    const secondResult = await second;

    assertEqual(firstResult, null, "stale in-flight join is not adopted");
    assertEqual(roomA.left, true, "stale joinOrCreate is left as soon as it resolves");
    assertEqual(roomA.reconnection?.enabled, false, "stale room cannot reconnect");
    assertEqual(secondResult?.id, "b", "the later join becomes the active room");
    assertEqual(lifecycle.activeRoom()?.id, "b", "lifecycle stores only the current seat");
    assertEqual(roomB.left, false, "the current seat stays connected");
    assertEqual(events.join(","), "connect-a,connect-b", "the next join waits for stale cleanup");
  }

  {
    const lifecycle = createOnlineJoinLifecycle<FakeRoom>();
    const room = fakeRoom("live");
    const adopted = await lifecycle.join(async () => room);
    assertEqual(adopted?.id, "live", "a completed join is adopted");
    await lifecycle.leave();
    assertEqual(room.left, true, "leave drops the active room");
    assertEqual(lifecycle.activeRoom(), null, "leave clears the active room");
  }

  {
    const lifecycle = createOnlineJoinLifecycle<FakeRoom>();
    const room = fakeRoom("reuse");
    await lifecycle.join(async () => room);
    let connectCalls = 0;
    const reused = await lifecycle.join(async () => {
      connectCalls += 1;
      return fakeRoom("other");
    });
    assertEqual(reused?.id, "reuse", "a second join reuses the active seat");
    assertEqual(connectCalls, 0, "reuse does not open a second Colyseus connection");
    await lifecycle.leave();
  }

  {
    const lifecycle = createOnlineJoinLifecycle<FakeRoom>();
    const firstJoin = deferred<FakeRoom>();
    const roomA = fakeRoom("overlap-a");
    const roomB = fakeRoom("overlap-b");
    let firstStarted = false;
    const first = lifecycle.join(() => {
      firstStarted = true;
      return firstJoin.promise;
    });
    for (let i = 0; i < 20 && !firstStarted; i += 1) {
      await Promise.resolve();
    }
    assertEqual(firstStarted, true, "overlapping case waits until the first join is in flight");
    const second = lifecycle.join(async () => roomB);
    firstJoin.resolve(roomA);
    assertEqual(await first, null, "an overlapping newer join abandons the earlier attempt");
    assertEqual(roomA.left, true, "the abandoned overlapping join is left");
    assertEqual((await second)?.id, "overlap-b", "the newer overlapping join is adopted");
    assertEqual(lifecycle.activeRoom()?.id, "overlap-b", "only the newest overlapping join stays active");
    await lifecycle.leave();
  }

  {
    const lifecycle = createOnlineJoinLifecycle<FakeRoom>();
    const firstJoin = deferred<FakeRoom>();
    const roomA = fakeRoom("queued-a");
    let firstConnectCalls = 0;
    const first = lifecycle.join(() => {
      firstConnectCalls += 1;
      return firstJoin.promise;
    });
    const roomB = fakeRoom("queued-b");
    const second = lifecycle.join(async () => roomB);
    firstJoin.resolve(roomA);
    assertEqual(await first, null, "a join superseded before it can adopt is abandoned");
    if (firstConnectCalls > 0) {
      assertEqual(roomA.left, true, "if the stale connect started, that room is left");
    } else {
      assertEqual(roomA.left, false, "a superseded join that never connected has no seat to leave");
    }
    assertEqual((await second)?.id, "queued-b", "the queued newer join still connects");
    await lifecycle.leave();
  }
}

void runOnlineJoinLifecycleTests().then(() => {
  console.log("utils/onlineJoinLifecycle.test.ts passed");
});
