// Browser stand-in for node:vm. The harness context shadows globals; the real DOM replaces its document stub.
class Script {
  constructor(src) { this.src = src; }
  runInContext(ctx) {
    ctx.document = window.document;
    new Function("__ctx", "with (__ctx) {\n" + this.src + "\n}")(ctx);
  }
}
export default { createContext: (c) => c, Script };
