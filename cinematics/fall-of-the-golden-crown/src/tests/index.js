// Model sheets and kit tests: index.html?test=<name> loads src/tests/<name>.js (default export fn(g, e, t)).
export async function loadTest(name) { return (await import(`./${name}.js`)).default; }
