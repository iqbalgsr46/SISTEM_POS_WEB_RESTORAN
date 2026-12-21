import test from 'node:test';
import assert from 'node:assert/strict';
import { createProxySessionCallback, createStaffCallbacks, signIdentity, canAccess } from '../src/lib/staff-auth-core.mjs';

test('Google verified subject is required and registration failure denies login', async () => {
 const calls=[];
 const cb=createStaffCallbacks(async (...args)=>{ calls.push(args); return {status:'pending'}; });
 assert.equal(await cb.signIn({account:{provider:'credentials'},profile:{}}),false);
 assert.equal(await cb.signIn({account:{provider:'google'},profile:{sub:'123',email:'x@example.com',email_verified:false}}),false);
 assert.equal(await cb.signIn({account:{provider:'google'},profile:{sub:'123',email:'x@example.com',email_verified:true,name:'X'}}),true);
 assert.equal(calls.length,1);
 assert.equal(await createStaffCallbacks(async()=>{throw Error('offline');}).signIn({account:{provider:'google'},profile:{sub:'123',email:'x@example.com',email_verified:true}}),false);
test('credentials provider accepts only local:<id> staffSub and resolves live backend me', async () => {
 const calls=[];
 const cb=createStaffCallbacks(async (...args)=>{ calls.push(args); return {id:7,status:'approved',role:'cashier',auth_provider:'local'}; });
 assert.equal(await cb.signIn({account:{provider:'credentials'},user:{staffSub:'evil'}}),false);
 assert.equal(await cb.signIn({account:{provider:'credentials'},user:{staffSub:'local:7'}}),true);
 const token=await cb.jwt({token:{},account:{provider:'credentials'},user:{staffSub:'local:7'}});
 assert.equal(token.googleSub,'local:7');
 const session=await cb.session({session:{user:{}},token});
 assert.equal(session.user.account.role,'cashier');
 assert.equal(calls[0][0],'auth/me');
 assert.deepEqual(calls[0][1].claims,{purpose:'staff',sub:'local:7'});
});
});
test('identity envelope is short lived and binds method URL and body',()=>{
 assert.throws(()=>signIdentity('', 'GET','/api/orders','',{sub:'1'}));
 const token=signIdentity('s'.repeat(64),'PATCH','/api/orders','{}',{sub:'1'});
 const payload=JSON.parse(Buffer.from(token.split('.')[0],'base64url'));
 assert.equal(payload.method,'PATCH'); assert.equal(payload.uri,'/api/orders');
 assert.ok(payload.exp <= Math.floor(Date.now()/1000)+30);
});
 test('pending disabled wrong role cannot access staff pages',()=>{
 assert.equal(canAccess(null,['admin']),false);
 assert.equal(canAccess({status:'pending',role:'admin'},['admin']),false);
 assert.equal(canAccess({status:'disabled',role:'admin'},['admin']),false);
 assert.equal(canAccess({status:'approved',role:'cashier'},['admin']),false);
 assert.equal(canAccess({status:'approved',role:'admin'},['admin']),true);
});

test('jwt stores actor metadata and proxySession avoids redundant auth/me round-trip', async () => {
 const cb = createStaffCallbacks(async () => ({ status: 'approved' }));
 const token = await cb.jwt({
  token: {},
  account: { provider: 'google' },
  profile: { sub: 'sub-admin-1', email: 'msopianm12@gmail.com', email_verified: true, name: 'M Sopian' },
 });
 assert.equal(token.googleSub, 'sub-admin-1');
 assert.equal(token.accountName, 'M Sopian');
 assert.equal(token.accountEmail, 'msopianm12@gmail.com');

 const proxySession = createProxySessionCallback();
 const session = await proxySession({ session: { user: {} }, token });
 assert.equal(session.user.googleSub, 'sub-admin-1');
 assert.equal(session.user.account.name, 'M Sopian');
 assert.equal(session.user.account.email, 'msopianm12@gmail.com');
});
