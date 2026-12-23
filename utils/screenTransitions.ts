/**
 * Shared stack and modal transition config.
 *
 * Stack screens slide from the right. OS Reduce Motion swaps that for a 150ms
 * fade. Replace animations default to push; back/exit navigations set pop
 * immediately before replace or dismissTo so the destination can read it.
 */

import {
  REDUCE_MOTION_FADE_MS,
  SLIDE_DURATION_MS,
  stackAnimation,
  type StackMotion,
} from "./modeSelect";

export { REDUCE_MOTION_FADE_MS, SLIDE_DURATION_MS, stackAnimation };
export type { StackMotion };

export type ReplaceAnimation = "push" | "pop";

export const BOTTOM_SHEET_MODAL_ANIMATION = "slide" as const;
export const DIALOG_MODAL_ANIMATION = "fade" as const;

let pendingReplaceAnimation: ReplaceAnimation = "push";

export function setPendingReplaceAnimation(animation: ReplaceAnimation): void {
  pendingReplaceAnimation = animation;
}

export function pendingReplaceAnimationType(): ReplaceAnimation {
  return pendingReplaceAnimation;
}

export function resetPendingReplaceAnimation(): void {
  pendingReplaceAnimation = "push";
}

export function stackNavigatorOptions(motion: StackMotion): {
  headerShown: false;
  gestureEnabled: false;
  animation: StackMotion["animation"];
  animationDuration: number;
  animationTypeForReplace: ReplaceAnimation;
} {
  return {
    headerShown: false,
    gestureEnabled: false,
    animation: motion.animation,
    animationDuration: motion.animationDuration,
    animationTypeForReplace: pendingReplaceAnimationType(),
  };
}

export type ReplaceRouter = {
  replace: (href: never) => void;
};

export type ExitRouter = {
  dismissTo: (href: never) => void;
};

/** Forward replace: Sign-In -> Play Online, Lobby -> Chart, match flow. */
export function forwardReplace(router: ReplaceRouter, href: string): void {
  setPendingReplaceAnimation("push");
  router.replace(href as never);
}

/** Back/exit replace when the target may not be on the stack. */
export function exitReplace(router: ReplaceRouter, href: string): void {
  setPendingReplaceAnimation("pop");
  router.replace(href as never);
}

/**
 * Back/exit: pop to an existing screen when it is already on the stack.
 * `dismissTo` replaces with a pop animation when the target is missing.
 */
export function exitTo(router: ExitRouter, href: string): void {
  setPendingReplaceAnimation("pop");
  router.dismissTo(href as never);
}

export function modalAnimationFor(kind: "sheet" | "dialog"): "slide" | "fade" {
  return kind === "sheet" ? BOTTOM_SHEET_MODAL_ANIMATION : DIALOG_MODAL_ANIMATION;
}
