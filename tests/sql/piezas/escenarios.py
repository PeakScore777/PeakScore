import subprocess, json, threading
L='00000000-0000-0000-0000-000000000001'; M='00000000-0000-0000-0000-000000000002'; O='00000000-0000-0000-0000-000000000003'
C1='11111111-1111-1111-1111-111111111111'
def q(sql):
    r=subprocess.run(['su','postgres','-c','/usr/lib/postgresql/16/bin/psql -h /tmp/w -p 54399 -U postgres -q -t -A postgres'],input=sql,capture_output=True,text=True)
    return (r.stdout.strip() or r.stderr.strip().split('\n')[0])
def item(x,y,h,p='muro_piedra_clara',w=1,hh=1): return dict(pieza=p,gx=x,gy=y,rot=0,w=w,h=hh,honor=h)
def col(u,items,k): return q("select public.el_pieza_colocar('%s','%s'::jsonb,'%s')"%(u,json.dumps(items),k))
hon=lambda: q("select honor_disponible from public.el_clanes where id='%s'"%C1)
print('1 sin honor suficiente:',col(L,[item(i,5,350) for i in range(10)],'req-lote-0001'),'| honor',hon())
print('2 lote de 5 a 100:',col(L,[item(i,5,100) for i in range(5)],'req-lote-0002'),'| honor',hon())
print('3 repetida:',col(L,[item(0,5,100)],'req-lote-0002'),'| honor',hon())
print('4 solape:',col(L,[item(2,5,100)],'req-solap-0003'),'| honor',hon())
print('5 miembro sin permiso:',col(M,[item(9,9,10)],'req-perm-00004'))
ID=q("select id from public.el_clan_piezas where gx=0 limit 1")
print('6 mover libre:',q("select public.el_pieza_mover('%s','%s',20,20,1,1,1)"%(L,ID)))
print('6b mover a ocupada:',q("select public.el_pieza_mover('%s','%s',3,5,0,1,1)"%(L,ID)))
print('6c mover sin permiso:',q("select public.el_pieza_mover('%s','%s',21,21,0,1,1)"%(M,ID)))
print('7 quitar:',q("select public.el_pieza_quitar('%s',array['%s']::uuid[])"%(L,ID)),'| otra vez:',q("select public.el_pieza_quitar('%s',array['%s']::uuid[])"%(L,ID)))
print('8 otro clan quita pieza ajena:',q("select public.el_pieza_quitar('%s',array(select id from public.el_clan_piezas limit 1))"%O))
q("update public.el_clanes set honor_disponible=700 where id='%s'"%C1)
res={}
def run(k,x): res[k]=col(L,[item(x,30,600)],'req-sim-%s-0005'%k)
t=[threading.Thread(target=run,args=(k,x)) for k,x in (('a',30),('b',31))]
[x.start() for x in t]; [x.join() for x in t]
print('9 simultaneas 600+600 con 700:',res,'| honor',hon(),'| piezas',q("select count(*) from public.el_clan_piezas where gy=30"))
q("update public.el_clanes set honor_disponible=5000 where id='%s'"%C1)
t=[threading.Thread(target=lambda k=k: res.__setitem__(k,col(L,[item(50,50,10)],'req-cel-%s-0007'%k))) for k in ('a','b')]
[x.start() for x in t]; [x.join() for x in t]
print('10 misma celda:',res['a'][:40],'/',res['b'][:40],'| piezas',q("select count(*) from public.el_clan_piezas where gx=50 and gy=50"),'| honor',hon())
print('11 ref de honor unica por peticion:',q("select count(*) from private.el_honor where fuente='mejora'"))
