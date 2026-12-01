/**
 * Option F comes in two flavours that share everything except the hero's centrepiece and the way
 * the projects are shown. Pick with the address: `/` is F1, `/?v=2` is F2.
 *
 * - F1 "Orbit": a dot galaxy in the hero that leans toward the cursor; projects circle on a ring.
 * - F2 "Type": no object, the giant letters themselves react to the cursor; projects in a
 *   drifting carousel.
 */
export const OPTION: 1 | 2 = new URLSearchParams(window.location.search).get('v') === '2' ? 2 : 1

/** Page gutters, shared by every section so edges line up. */
export const GUTTER = 'px-5 md:px-8 xl:px-12'

/** Ease-out-expo, used for the big reveals. */
export const EXPO = [0.16, 1, 0.3, 1] as const
