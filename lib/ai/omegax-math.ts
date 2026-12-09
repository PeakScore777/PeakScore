/**
 * A small, safe expression evaluator for the board's function plots.
 *
 * The model sends a formula as text ("x^2", "2*sin(x) + 1"); it is parsed by
 * this recursive-descent parser (never eval or Function), so a plot is always
 * computed from the real function and a malicious string can do nothing.
 *
 * Grammar: sum := term (("+"|"-") term)*
 *          term := unary (("*"|"/") unary | implicit-product)*
 *          unary := ("+"|"-") unary | power
 *          power := atom ("^" unary)?
 *          atom := number | x | constant | fn "(" sum ")" | "(" sum ")" | "|" sum "|"
 */

type Node =
  | { kind: "num"; value: number }
  | { kind: "x" }
  | { kind: "neg"; arg: Node }
  | { kind: "bin"; op: "+" | "-" | "*" | "/" | "^"; left: Node; right: Node }
  | { kind: "fn"; name: string; arg: Node };

// Own-property lookups only ("constructor", "__proto__" are never names).
const FUNCTIONS: Record<string, (value: number) => number> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan,
  asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sqrt: Math.sqrt, abs: Math.abs, exp: Math.exp,
  ln: Math.log, log: Math.log10, floor: Math.floor, ceil: Math.ceil,
};
const CONSTANTS: Record<string, number> = { pi: Math.PI, "π": Math.PI, e: Math.E };

const MAX_LENGTH = 80;

export class OmegaXMathError extends Error {}

function tokenize(source: string): string[] {
  const tokens: string[] = [];
  const text = source.replace(/\s+/g, "").replace(/[·×]/g, "*").replace(/÷/g, "/").replace(/²/g, "^2").replace(/³/g, "^3").replace(/−/g, "-");
  let index = 0;
  while (index < text.length) {
    const rest = text.slice(index);
    const match = rest.match(/^(\d+(?:\.\d+)?|\.\d+|[a-zA-Zπ]+|[+\-*/^()|,])/);
    if (!match) throw new OmegaXMathError("Unexpected character");
    tokens.push(match[1]);
    index += match[1].length;
  }
  return tokens;
}

export function parseOmegaXExpression(source: string): Node {
  if (typeof source !== "string" || !source.trim() || source.length > MAX_LENGTH) throw new OmegaXMathError("Empty or too long");
  // "y = x^2" and "f(x) = x^2" are accepted: only the right-hand side is plotted.
  const expression = source.includes("=") ? source.slice(source.lastIndexOf("=") + 1) : source;
  const tokens = tokenize(expression);
  let position = 0;
  const peek = () => tokens[position];
  const take = () => tokens[position++];

  const atom = (): Node => {
    const token = take();
    if (token === undefined) throw new OmegaXMathError("Unexpected end");
    if (/^(\d|\.)/.test(token)) return { kind: "num", value: Number(token) };
    if (token === "(") {
      const inner = sum();
      if (take() !== ")") throw new OmegaXMathError("Missing )");
      return inner;
    }
    if (token === "|") {
      const inner = sum();
      if (take() !== "|") throw new OmegaXMathError("Missing |");
      return { kind: "fn", name: "abs", arg: inner };
    }
    const name = token.toLowerCase();
    if (name === "x") return { kind: "x" };
    if (Object.hasOwn(CONSTANTS, name)) return { kind: "num", value: CONSTANTS[name] };
    if (Object.hasOwn(FUNCTIONS, name)) {
      if (take() !== "(") throw new OmegaXMathError("Function needs (");
      const arg = sum();
      if (take() !== ")") throw new OmegaXMathError("Missing )");
      return { kind: "fn", name, arg };
    }
    // "2x", "xsin(x)" split letters: a run like "xx" is x*x.
    if (/^x+$/i.test(token)) {
      let node: Node = { kind: "x" };
      for (let count = 1; count < token.length; count += 1) node = { kind: "bin", op: "*", left: node, right: { kind: "x" } };
      return node;
    }
    throw new OmegaXMathError("Unknown name");
  };
  const power = (): Node => {
    const base = atom();
    if (peek() === "^") {
      take();
      return { kind: "bin", op: "^", left: base, right: unary() };
    }
    return base;
  };
  const unary = (): Node => {
    if (peek() === "-") { take(); return { kind: "neg", arg: unary() }; }
    if (peek() === "+") { take(); return unary(); }
    return power();
  };
  const startsAtom = (token: string | undefined) => token !== undefined && (/^[\d.a-zA-Zπ]/.test(token) || token === "(");
  const term = (): Node => {
    let node = unary();
    for (;;) {
      const token = peek();
      if (token === "*" || token === "/") {
        take();
        node = { kind: "bin", op: token, left: node, right: unary() };
      } else if (startsAtom(token)) {
        // Implicit product: 2x, 3(x+1), x sin(x).
        node = { kind: "bin", op: "*", left: node, right: power() };
      } else {
        return node;
      }
    }
  };
  const sum = (): Node => {
    let node = term();
    while (peek() === "+" || peek() === "-") {
      const op = take() as "+" | "-";
      node = { kind: "bin", op, left: node, right: term() };
    }
    return node;
  };
  const tree = sum();
  if (position !== tokens.length) throw new OmegaXMathError("Unexpected token");
  return tree;
}

export function evaluateOmegaXExpression(node: Node, x: number): number {
  switch (node.kind) {
    case "num": return node.value;
    case "x": return x;
    case "neg": return -evaluateOmegaXExpression(node.arg, x);
    case "fn": return FUNCTIONS[node.name](evaluateOmegaXExpression(node.arg, x));
    case "bin": {
      const left = evaluateOmegaXExpression(node.left, x);
      const right = evaluateOmegaXExpression(node.right, x);
      switch (node.op) {
        case "+": return left + right;
        case "-": return left - right;
        case "*": return left * right;
        case "/": return left / right;
        case "^": return Math.pow(left, right);
      }
    }
  }
}

/** Compiles a formula to a function of x; null if it is not a valid, safe expression. */
export function compileOmegaXFunction(source: string): ((x: number) => number) | null {
  try {
    const tree = parseOmegaXExpression(source);
    return (x: number) => evaluateOmegaXExpression(tree, x);
  } catch {
    return null;
  }
}
