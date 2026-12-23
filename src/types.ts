export interface Meta {
  /** Fixed for good: never reuse or renumber */
  no: number
  name: string
  /** How it is made, in a few words: "WebGL shader", "DOM, springs", "Canvas 2D" */
  technique: string
  /** What to do in the demo, a few words */
  hint: string
}

/** Fills `el` with the running effect. Returns the function that removes every trace of it. */
export type Mount = (el: HTMLElement) => () => void
