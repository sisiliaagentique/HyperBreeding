/** Tiny typed event emitter used to decouple simulation from UI/rendering. */
export class Emitter<E extends Record<string, unknown>> {
  private handlers: { [K in keyof E]?: Set<(payload: E[K]) => void> } = {};

  on<K extends keyof E>(type: K, fn: (payload: E[K]) => void): () => void {
    (this.handlers[type] ??= new Set()).add(fn);
    return () => this.handlers[type]?.delete(fn);
  }

  emit<K extends keyof E>(type: K, payload: E[K]) {
    this.handlers[type]?.forEach((fn) => fn(payload));
  }
}
