import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { MIG, STUBS } from "./helpers/juego-db.mjs";

/**
 * Compra de cosméticos de perfil contra Postgres real, con la réplica fiel del
 * trigger de producción. Primero demuestra el fallo con la función de
 * producción tal cual; luego aplica la migración 20261217070000 y prueba la
 * compra correcta, saldo insuficiente, cosmético inexistente, doble compra,
 * concurrencia y que la excepción del trigger no sirve para nada más.
 */
const URL_BASE = process.env.JUEGO_TEST_DATABASE_URL;
const FIX = "20261217070000_purchase_profile_cosmetic_internal_op.sql";

// Definición de producción ANTES de la corrección (lectura del 17-12-2026).
const ORIGINAL = `
create or replace function public.purchase_profile_cosmetic(p_cosmetic_id text)
returns table(success boolean, new_balance integer, owned_cosmetic_id text)
language plpgsql security definer set search_path to '' as $function$
declare
  v_user_id uuid := auth.uid();
  v_cosmetic public.community_profile_cosmetics%rowtype;
  v_balance integer;
begin
  if v_user_id is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_cosmetic_id is null or char_length(p_cosmetic_id) > 64 then raise exception 'Invalid cosmetic id' using errcode = '22023'; end if;
  select * into v_cosmetic from public.community_profile_cosmetics where id = p_cosmetic_id and is_active = true for share;
  if not found then raise exception 'Cosmetic not available' using errcode = 'P0002'; end if;
  select coins into v_balance from public.profiles where id = v_user_id for update;
  if not found then raise exception 'Profile not found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.user_profile_cosmetics where user_id = v_user_id and cosmetic_id = v_cosmetic.id) then
    return query select false, v_balance, v_cosmetic.id; return;
  end if;
  if v_balance < v_cosmetic.price_coins then raise exception 'Insufficient PeakCoins' using errcode = 'P0001'; end if;
  update public.profiles set coins = coins - v_cosmetic.price_coins where id = v_user_id returning coins into v_balance;
  insert into public.user_profile_cosmetics (user_id, cosmetic_id, price_paid) values (v_user_id, v_cosmetic.id, v_cosmetic.price_coins);
  insert into private.peakcoin_cosmetic_ledger (user_id, cosmetic_id, amount, balance_after) values (v_user_id, v_cosmetic.id, v_cosmetic.price_coins, v_balance);
  insert into private.community_security_audit (actor_user_id, target_user_id, action_key, details)
  values (v_user_id, v_user_id, 'profile_cosmetic_purchased', jsonb_build_object('cosmetic_id', v_cosmetic.id, 'amount', v_cosmetic.price_coins, 'balance_after', v_balance));
  return query select true, v_balance, v_cosmetic.id;
end; $function$;
revoke all on function public.purchase_profile_cosmetic(text) from public, anon;
grant execute on function public.purchase_profile_cosmetic(text) to authenticated;
`;

let admin;
let dbName;
let dbUrl;
const clients = [];
async function connect(role, uid) {
  const c = new pg.Client({ connectionString: dbUrl });
  await c.connect();
  clients.push(c);
  if (role) await c.query(`set role ${role}`);
  if (uid) await c.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  return c;
}
let root;

before(async () => {
  if (!URL_BASE) throw new Error("Falta JUEGO_TEST_DATABASE_URL (Postgres desechable). No se salta en silencio.");
  admin = new pg.Client({ connectionString: URL_BASE });
  await admin.connect();
  dbName = `cosm_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  await admin.query(`create database ${dbName}`);
  const u = new URL(URL_BASE);
  u.pathname = `/${dbName}`;
  dbUrl = u.toString();
  root = await connect();
  await root.query(STUBS);
  await root.query(ORIGINAL);
  await root.query("insert into public.community_profile_cosmetics(id, name, price_coins) values ('marco-oro','Marco',100), ('banner-azul','Banner',40), ('retirado','Viejo',1)");
  await root.query("update public.community_profile_cosmetics set is_active = false where id = 'retirado'");
});

after(async () => {
  for (const c of clients) await c.end().catch(() => {});
  if (admin) {
    if (dbName) await admin.query(`drop database if exists ${dbName} with (force)`).catch(() => {});
    await admin.end();
  }
});

async function user(coins) {
  const id = randomUUID();
  await root.query("insert into public.profiles(id, coins) values ($1,$2)", [id, coins]);
  return id;
}
const buy = async (uid, cosmetic, c) => (await (c ?? (await connect("authenticated", uid))).query("select * from public.purchase_profile_cosmetic($1)", [cosmetic])).rows[0];
const coins = async (uid) => (await root.query("select coins from public.profiles where id=$1", [uid])).rows[0].coins;

test("1) antes de la corrección: la compra legítima falla por el trigger y no cobra", async () => {
  const u = await user(500);
  await assert.rejects(buy(u, "marco-oro"), /campos protegidos/);
  assert.equal(await coins(u), 500);
  // Aplica la corrección para el resto de pruebas.
  await root.query(readFileSync(MIG + FIX, "utf8"));
});

test("2) compra correcta: cobra, da la propiedad, escribe ledger y auditoría", async () => {
  const u = await user(500);
  const r = await buy(u, "marco-oro");
  assert.deepEqual(r, { success: true, new_balance: 400, owned_cosmetic_id: "marco-oro" });
  assert.equal(await coins(u), 400);
  assert.equal((await root.query("select count(*)::int n from public.user_profile_cosmetics where user_id=$1", [u])).rows[0].n, 1);
  const l = (await root.query("select amount, balance_after from private.peakcoin_cosmetic_ledger where user_id=$1", [u])).rows;
  assert.deepEqual(l, [{ amount: 100, balance_after: 400 }]);
  assert.equal((await root.query("select count(*)::int n from private.community_security_audit where actor_user_id=$1 and action_key='profile_cosmetic_purchased'", [u])).rows[0].n, 1);
});

test("3) saldo insuficiente, inexistente, retirado, sin sesión: rechazan sin cobrar", async () => {
  const u = await user(30);
  await assert.rejects(buy(u, "marco-oro"), /Insufficient/);
  await assert.rejects(buy(u, "no-existe"), /not available/);
  await assert.rejects(buy(u, "retirado"), /not available/);
  await assert.rejects(buy(u, "x".repeat(65)), /Invalid/);
  const anon = await connect("authenticated");
  await assert.rejects(anon.query("select * from public.purchase_profile_cosmetic('banner-azul')"), /Authentication required/);
  assert.equal(await coins(u), 30);
});

test("4) doble compra y 30 compras concurrentes cobran una sola vez", async () => {
  const u = await user(1000);
  assert.equal((await buy(u, "banner-azul")).success, true);
  assert.equal((await buy(u, "banner-azul")).success, false, "segunda compra no cobra");
  const v = await user(1000);
  const conns = await Promise.all(Array.from({ length: 6 }, () => connect("authenticated", v)));
  const rs = await Promise.all(Array.from({ length: 30 }, (_, i) => buy(v, "marco-oro", conns[i % 6])));
  assert.equal(rs.filter((r) => r.success).length, 1);
  assert.equal(await coins(v), 900);
  assert.equal((await root.query("select count(*)::int n from private.peakcoin_cosmetic_ledger where user_id=$1", [v])).rows[0].n, 1);
});

test("5) la excepción del trigger no sirve para otra cosa", async () => {
  const u = await user(10);
  const c = await connect("authenticated", u);
  // Con la marca puesta a mano: sin política de UPDATE, no toca ninguna fila.
  await c.query("select set_config('peakscore.internal_operation','purchase_profile_cosmetic', false)");
  const upd = await c.query("update public.profiles set coins = 999999, role = 'admin' where id = $1", [u]).catch(() => ({ rowCount: 0 }));
  assert.equal(upd.rowCount, 0);
  assert.equal(await coins(u), 10);
  // Aunque tuviera una política de UPDATE, el trigger sigue bloqueando sin la marca.
  await root.query("create policy tmp_update_own on public.profiles for update to authenticated using (id = auth.uid())");
  await root.query("grant update on public.profiles to authenticated");
  try {
    const d = await connect("authenticated", u);
    await assert.rejects(d.query("update public.profiles set coins = 999999 where id = $1", [u]), /campos protegidos/);
    // El nombre (campo no protegido) sí se puede cambiar: el trigger no afecta otras operaciones del perfil.
    await d.query("update public.profiles set full_name = 'Nuevo' where id = $1", [u]);
    // Y la compra limpia la marca al terminar el UPDATE: después, en la misma transacción, ya no vale.
    const w = await user(100);
    const e = await connect("authenticated", w);
    await e.query("begin");
    const r = (await e.query("select * from public.purchase_profile_cosmetic('banner-azul')")).rows[0];
    assert.equal(r.success, true);
    await assert.rejects(e.query("update public.profiles set coins = 999999 where id = $1", [w]), /campos protegidos/);
    await e.query("rollback");
    assert.equal(await coins(w), 100);
  } finally {
    await root.query("drop policy tmp_update_own on public.profiles");
    await root.query("revoke update on public.profiles from authenticated");
  }
  assert.equal(await coins(u), 10);
});
