/**
 * Serializes online `joinOrCreate` attempts so a leave during an in-flight
 * join cannot leave a second seat in the same OnlineRoom.
 *
 * Each join and leave bumps a generation token. When a stale join resolves,
 * that room is left immediately and never adopted as the active seat.
 * The next join waits until pending leave/cleanup finishes, so two Colyseus
 * connections from this client cannot overlap.
 */

export type LeaveableOnlineRoom = {
  leave: (consented?: boolean) => unknown;
  reconnection?: { enabled: boolean };
};

export const ONLINE_JOIN_ABANDONED_MESSAGE = "Online join abandoned";

export class OnlineJoinAbandonedError extends Error {
  constructor() {
    super(ONLINE_JOIN_ABANDONED_MESSAGE);
    this.name = "OnlineJoinAbandonedError";
  }
}

export function isOnlineJoinAbandoned(error: unknown): boolean {
  if (error instanceof OnlineJoinAbandonedError) return true;
  if (error instanceof Error && error.name === "OnlineJoinAbandonedError") return true;
  return false;
}

export type OnlineJoinLifecycle<TRoom extends LeaveableOnlineRoom> = {
  generation(): number;
  activeRoom(): TRoom | null;
  /** Resolves after the current join/leave chain is idle. */
  waitUntilIdle(): Promise<void>;
  /**
   * Join or reuse the active room. Returns `null` when this attempt was
   * abandoned by a later leave or a newer join.
   */
  join(connect: () => Promise<TRoom>): Promise<TRoom | null>;
  /**
   * Drop the active room and abandon any in-flight join. Resolves after
   * those rooms have been left.
   */
  leave(): Promise<void>;
  /**
   * Forget the active room without leaving it. Used when Colyseus already
   * dropped the seat (`onLeave`) or another path already called `room.leave`.
   */
  release(room?: TRoom | null): void;
};

async function leaveRoom(room: LeaveableOnlineRoom): Promise<void> {
  if (room.reconnection) {
    room.reconnection.enabled = false;
  }
  try {
    await Promise.resolve(room.leave(true));
  } catch {
    // A stale seat may already be gone. The next join still proceeds.
  }
}

export function createOnlineJoinLifecycle<
  TRoom extends LeaveableOnlineRoom,
>(): OnlineJoinLifecycle<TRoom> {
  let generation = 0;
  let active: TRoom | null = null;
  let chain: Promise<void> = Promise.resolve();

  const enqueue = (work: () => Promise<void>): Promise<void> => {
    const next = chain.then(work, work);
    chain = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };

  return {
    generation() {
      return generation;
    },
    activeRoom() {
      return active;
    },
    waitUntilIdle() {
      return chain;
    },
    join(connect) {
      const token = ++generation;
      let adopted: TRoom | null = null;
      const run = enqueue(async () => {
        if (token !== generation) return;
        if (active) {
          adopted = active;
          return;
        }
        let room: TRoom;
        try {
          room = await connect();
        } catch (error) {
          if (token !== generation) return;
          throw error;
        }
        if (token !== generation) {
          await leaveRoom(room);
          return;
        }
        active = room;
        adopted = room;
      });
      return run.then(() => {
        if (adopted && active === adopted) return adopted;
        return null;
      });
    },
    leave() {
      generation += 1;
      const room = active;
      active = null;
      return enqueue(async () => {
        if (room) await leaveRoom(room);
      });
    },
    release(room) {
      if (room && active && active !== room) return;
      active = null;
    },
  };
}

/** Shared by Play Online matchmaking joins and `colyseusService.disconnect`. */
export const onlineJoinLifecycle = createOnlineJoinLifecycle<LeaveableOnlineRoom>();
