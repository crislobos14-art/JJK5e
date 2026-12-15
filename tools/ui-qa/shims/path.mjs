const join = (...p) => p.join("/").replace(/\/+/g, "/");
export default { join, resolve: join, dirname: (p) => String(p).replace(/\/[^/]*$/, "") };
