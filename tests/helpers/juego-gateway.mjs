import { createServer } from "node:http";
import { createHmac } from "node:crypto";
import pg from "pg";

/**
 * Pasarela de prueba que habla como Supabase con las rutas reales del juego,
 * sobre un Postgres REAL:
 *
 * - `POST /rest/v1/rpc/<fn>`: lo que hace PostgREST con un RPC. Ejecuta la
 *   función de verdad en Postgres con el rol que corresponde a la llave
 *   (service_role con la llave de servicio; anon/authenticated si no) y
 *   devuelve el resultado o el error con el mismo formato (`code` = SQLSTATE,
 *   PGRST202 si la función no existe).
 * - `GET /auth/v1/user`: lo que hace GoTrue al validar una sesión. Verifica
 *   un JWT HS256 firmado con el secreto de prueba.
 *
 * Diferencia con Supabase (documentada en docs/el-dorado-seguridad.md):
 * PostgREST y GoTrue están emulados aquí; la base, las funciones, los roles,
 * los permisos, la RLS y las rutas de Next.js son los reales.
 */
export const SERVICE_KEY = "service-role-test-key";
export const ANON_KEY = "anon-test-key";
export const JWT_SECRET = "juego-test-secret-solo-para-pruebas";

const b64u = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");

export function signJwt(sub, ttl = 3600) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64u({ alg: "HS256", typ: "JWT" });
  const body = b64u({ sub, role: "authenticated", aud: "authenticated", iat: now, exp: now + ttl, email: `${sub.slice(0, 8)}@test.local` });
  const sig = createHmac("sha256", JWT_SECRET).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${sig}`;
}

function verifyJwt(token) {
  const [h, b, s] = String(token).split(".");
  if (!h || !b || !s) return null;
  const sig = createHmac("sha256", JWT_SECRET).update(`${h}.${b}`).digest("base64url");
  if (sig !== s) return null;
  const claims = JSON.parse(Buffer.from(b, "base64url").toString());
  return claims.exp > Date.now() / 1000 ? claims : null;
}

/** Cookie de sesión como la escribe @supabase/ssr para esta URL. */
export function sessionCookie(gatewayUrl, sub) {
  const ref = new URL(gatewayUrl).hostname.split(".")[0];
  const access = signJwt(sub);
  const session = {
    access_token: access, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: "no-refresh", user: { id: sub, aud: "authenticated", role: "authenticated", email: `${sub.slice(0, 8)}@test.local`, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
  };
  return `sb-${ref}-auth-token=base64-${b64u(session)}`;
}

export async function startGateway(dbUrl) {
  const pool = new pg.Pool({ connectionString: dbUrl, max: 20 });
  // Al borrar la base de prueba, Postgres corta las conexiones libres: no es un fallo.
  pool.on("error", () => {});
  const state = { caida: false, llamadas: [] };
  const procs = new Map();

  async function procInfo(fn) {
    if (procs.has(fn)) return procs.get(fn);
    const { rows } = await pool.query(
      `select p.proretset, t.typname, (select array_agg(a) from unnest(p.proargnames) a) as names
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_type t on t.oid = p.prorettype
       where n.nspname = 'public' and p.proname = $1`, [fn]);
    const info = rows[0] ?? null;
    procs.set(fn, info);
    return info;
  }

  const server = createServer(async (req, res) => {
    const cors = {
      "access-control-allow-origin": req.headers.origin ?? "*",
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "authorization, apikey, content-type",
      "access-control-allow-methods": "GET, POST, OPTIONS",
    };
    const send = (status, body) => {
      res.writeHead(status, { "content-type": "application/json", ...cors });
      res.end(JSON.stringify(body));
    };
    try {
      const url = new URL(req.url, "http://x");
      if (req.method === "OPTIONS") {
        res.writeHead(204, cors);
        return res.end();
      }
      // Lectura simple de tablas (select=a,b & col=eq.valor & order=col), con el rol y la RLS reales.
      const t = url.pathname.match(/^\/rest\/v1\/([a-z0-9_]+)$/);
      if (req.method === "GET" && t) {
        if (state.caida) return send(503, { code: "PGRST000", message: "database unavailable" });
        const claims = verifyJwt((req.headers.authorization ?? "").replace(/^Bearer /, ""));
        const cols = (url.searchParams.get("select") ?? "*").split(",").filter((c) => /^[a-z0-9_*]+$/.test(c));
        const where = [];
        const vals = [];
        for (const [k, v] of url.searchParams) {
          if (k === "select" || k === "order" || k === "limit") continue;
          if (!/^[a-z0-9_]+$/.test(k) || !v.startsWith("eq.")) continue;
          vals.push(v.slice(3));
          where.push(`${k}::text = $${vals.length}`);
        }
        const order = (url.searchParams.get("order") ?? "").split(".")[0];
        const sql = `select ${cols.length ? cols.join(",") : "*"} from public.${t[1]}${where.length ? ` where ${where.join(" and ")}` : ""}${/^[a-z0-9_]+$/.test(order) ? ` order by ${order}` : ""}`;
        const client = await pool.connect();
        try {
          await client.query("begin");
          await client.query(`set local role ${claims ? "authenticated" : "anon"}`);
          await client.query("select set_config('request.jwt.claim.sub', $1, true)", [claims?.sub ?? ""]);
          const r = await client.query(sql, vals);
          await client.query("commit");
          if ((req.headers.accept ?? "").includes("vnd.pgrst.object")) return send(r.rows.length ? 200 : 406, r.rows[0] ?? { code: "PGRST116" });
          return send(200, r.rows);
        } catch (e) {
          await client.query("rollback").catch(() => {});
          return send(e.code === "42501" ? 403 : 400, { code: e.code, message: e.message });
        } finally {
          client.release();
        }
      }
      if (req.method === "GET" && url.pathname === "/auth/v1/user") {
        const claims = verifyJwt((req.headers.authorization ?? "").replace(/^Bearer /, ""));
        if (!claims) return send(401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
        return send(200, { id: claims.sub, aud: "authenticated", role: "authenticated", email: claims.email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() });
      }
      const m = url.pathname.match(/^\/rest\/v1\/rpc\/([a-z0-9_]+)$/);
      if (req.method === "POST" && m) {
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const args = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
        state.llamadas.push(m[1]);
        if (state.caida) return send(503, { code: "PGRST000", message: "database unavailable" });
        const info = await procInfo(m[1]);
        if (!info) return send(404, { code: "PGRST202", message: `Could not find the function public.${m[1]}` });
        const key = req.headers.apikey;
        const auth = (req.headers.authorization ?? "").replace(/^Bearer /, "");
        let role = "anon";
        let sub = null;
        if (key === SERVICE_KEY && auth === SERVICE_KEY) role = "service_role";
        else {
          const claims = verifyJwt(auth);
          if (claims) { role = "authenticated"; sub = claims.sub; }
        }
        const names = Object.keys(args);
        const values = names.map((k) => (args[k] !== null && typeof args[k] === "object" && !Array.isArray(args[k]) ? JSON.stringify(args[k]) : Array.isArray(args[k]) && args[k].some((x) => x && typeof x === "object") ? JSON.stringify(args[k]) : args[k]));
        const call = `public.${m[1]}(${names.map((k, i) => `${k} => $${i + 1}`).join(", ")})`;
        const client = await pool.connect();
        try {
          await client.query("begin");
          await client.query(`set local role ${role}`);
          await client.query("select set_config('request.jwt.claim.sub', $1, true)", [sub ?? ""]);
          const r = await client.query(info.proretset || info.typname === "record" ? `select * from ${call}` : `select ${call} as v`, values);
          await client.query("commit");
          if (info.proretset || info.typname === "record") return send(200, r.rows);
          return send(200, r.rows[0]?.v ?? null);
        } catch (e) {
          await client.query("rollback").catch(() => {});
          const status = e.code === "42501" ? 403 : 400;
          return send(status, { code: e.code, message: e.message, details: null, hint: null });
        } finally {
          client.release();
        }
      }
      return send(404, { code: "PGRST000", message: "not found" });
    } catch (e) {
      return send(500, { code: "XX000", message: String(e?.message ?? e) });
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}`,
    state,
    async close() {
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
      await pool.end();
    },
  };
}
