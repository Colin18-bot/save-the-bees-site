import test from 'node:test';
import assert from 'node:assert/strict';
import {syncProductionBrevoConsent as sync} from './production-policy.mjs';
const email = 'member2@example.invalid';
const envDefaults = {
  SUPABASE_URL: 'https://uihngfpmoasnofyrvpmw.supabase.co',
  BREVO_FREE_LIST_ID: '3', BREVO_PREMIUM_LIST_ID: '4',
  BREVO_HIVETAG_SYNC_API_KEY: 'FAKE-UNIT-TEST-KEY',
  BREVO_HIVETAG_SYNC_WRITE_ENABLED:'true',
};
const defaultUser = { email, email_confirmed_at: '2027-01-01T00:00:00Z' };
const profile = (overrides = {}) => ({
  email, subscription_level: 'free', marketing_email_consent: true,
  brevo_contact_id: null, marketing_email_consent_version:'v1', marketing_email_consent_source:'registration', marketing_email_consent_updated_at:'2027-01-01T00:00:00Z', ...overrides
});
const makeContact = (listIds = [], overrides = {}) => ({
  id: 98765, email, listIds, emailBlacklisted: false, listUnsubscribed: [],
  attributes: { FIRSTNAME: 'Mock' }, smsBlacklisted: true,
  ...overrides
});
const json = (value, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { 'Content-Type': 'application/json' },
});
function mockBrevo(initial, options = {}) {
  let state = initial == null ? null : structuredClone(initial);
  const requests = [];
  const get = () => structuredClone(state);
  async function fetcher(url, request) {
    const u = new URL(url);
    assert.equal(u.origin, 'https://api.brevo.com');
    assert.equal(request.headers['api-key'], envDefaults.BREVO_HIVETAG_SYNC_API_KEY);
    const body = request.body === undefined ? undefined : JSON.parse(request.body);
    requests.push({ method: request.method, path: u.pathname, body });
    switch (request.method) {
      case 'GET':
        assert.equal(decodeURIComponent(u.pathname.slice('/v3/contacts/'.length)), email);
        assert.equal(u.searchParams.get('identifierType'), 'email_id');
        if (state == null) return json({}, 404);
        return json(state);
      case 'POST':
        assert.equal(u.pathname, '/v3/contacts');
        assert.equal(state, null);
        assert.deepEqual(Object.keys(body).sort(), ['email', 'listIds', 'updateEnabled']);
        assert.equal(body.email, email);
        assert.equal(body.updateEnabled, false);
        assert(body.listIds.every(id => [3, 4].includes(id)));
        state = makeContact(body.listIds);
        return json({ id: state.id }, 201);
      case 'PUT': {
        assert.equal(u.pathname, '/v3/contacts/' + state.id);
        assert.equal(u.searchParams.get('identifierType'), 'contact_id');
        assert(Object.keys(body).every(k => ['listIds', 'unlinkListIds'].includes(k)));
        assert([...(body.listIds || []), ...(body.unlinkListIds || [])].every(id => [3,4].includes(id)));
        if (options.failPut) return json({}, 503);
        state.listIds = [...new Set([...state.listIds, ...(body.listIds || [])])]
          .filter(id => !(body.unlinkListIds || []).includes(id));
        if (options.externalChange) state.listIds.push(7);
        return new Response(null, { status: 204 });
      }
      default: throw new Error('Unexpected HTTP method ' + request.method);
    }
  }
  const writes = () => requests.filter(r => r.method !== 'GET');
  const saved = new Set(options.remembered ? [email] : []);
  const store = {
    has: async (addr) => { if (options.failSuppressionRead) throw Error("Suppression lookup failed"); return saved.has(addr); },
    record: async (addr) => { if (options.failSuppressionWrite) throw Error("Suppression evidence could not be saved"); saved.add(addr); },
  };
  const run = (p = profile(), u = defaultUser, e = {}) =>
    sync(u, p, key => ({ ...envDefaults, ...e })[key], fetcher, store,{mode:options.mode??"write",assertCurrent:async()=>!options.changed});
  return { get, requests, writes, run, saved, clearRemoteUnsubscribe:()=>{state.listUnsubscribed=[];state.emailBlacklisted=false;} };
}
const lists = m => [...m.get().listIds].sort((a,b)=>a-b);
const nonListFields = m => { const c = m.get(); delete c.listIds; return c; };
test('shared contact: opt-in adds only HiveTag Free and preserves other lists/attributes', async () => {
  const m = mockBrevo(makeContact([2,8,11,12]));
  const before = nonListFields(m);
  const r = await m.run();
  assert.equal(r.status, 'subscribed');
  assert.equal(r.contactId, '98765');
  assert.deepEqual(lists(m), [2, 3, 8, 11, 12]);
  assert.deepEqual(nonListFields(m), before);
  assert.deepEqual(m.writes().map(x => x.body), [{listIds:[3]}]);
});
test('shared contact: tier upgrade removes production Free, adds production Premium only', async () => {
  const m = mockBrevo(makeContact([2,8,3,11]));
  const r = await m.run(profile({subscription_level:'premium',brevo_contact_id:'98765'}));
  assert.equal(r.listId, 4);
  assert.deepEqual(lists(m), [2, 4, 8, 11]);
  assert.deepEqual(m.writes().map(x => x.body), [{listIds:[4],unlinkListIds:[3]}]);
});
test('shared contact: withdrawal removes both production lists, retains other subscriptions', async () => {
  const m = mockBrevo(makeContact([2,8,3,4,12]));
  const r=await m.run(profile({marketing_email_consent:false,brevo_contact_id:'98765'}));
  assert.equal(r.status,'not_subscribed');
  assert.deepEqual(lists(m), [2, 8, 12]);
  assert.deepEqual(m.writes().map(x=>x.body),[{unlinkListIds:[3,4]}]);
});
test('unlinked opted-out contact on unrelated list is not modified or claimed', async () => {
  const m=mockBrevo(makeContact([8]));
  const r=await m.run(profile({marketing_email_consent:false}));
  assert.equal(r.contactId,null);
  assert.equal(m.writes().length,0);
  assert.deepEqual(lists(m), [8]);
});
test('existing contact with no lists can opt in, without a duplicate create', async () => {
  const m=mockBrevo(makeContact([]));
  assert.equal((await m.run()).status,'subscribed');
  assert.deepEqual(lists(m), [3]);
  assert.deepEqual(m.writes().map(x=>x.method),['PUT']);
});
test('global email blacklist remains in place and prevents membership additions', async () => {
  const m=mockBrevo(makeContact([8,3],{emailBlacklisted:true}));
  assert.equal((await m.run()).status,'suppressed');
  assert.equal(m.get().emailBlacklisted,true);
  assert.deepEqual(lists(m), [8]);
  assert.deepEqual(m.writes().map(x=>x.body),[{unlinkListIds:[3]}]);
});
test('HiveTag list unsubscribe prevents re-addition or tier movement', async () => {
  const m=mockBrevo(makeContact([8],{listUnsubscribed:[3]}));
  assert.equal((await m.run(profile({subscription_level:'premium'}))).status,'suppressed');
  assert.deepEqual(lists(m), [8]);
  assert.deepEqual(m.get().listUnsubscribed,[3]);
  assert.equal(m.writes().length,0);
});
test('unrelated list unsubscribe is preserved, not cleared', async () => {
  const m=mockBrevo(makeContact([2],{listUnsubscribed:[8]}));
  assert.equal((await m.run()).status,'subscribed');
  assert.deepEqual(m.get().listUnsubscribed,[8]);
  assert.deepEqual(lists(m), [2, 3]);
});
test('already-correct list state is idempotent', async () => {
  const m=mockBrevo(makeContact([8,3]));
  assert.equal((await m.run()).status,'subscribed');
  assert.equal(m.writes().length,0);
});
test('brand-new opted-in verified contact is created once', async () => {
  const m=mockBrevo(null);
  assert.equal((await m.run()).status,'subscribed');
  assert.deepEqual(lists(m), [3]);
  assert.deepEqual(m.writes().map(x=>x.method),['POST']);
});
test('no contact is created when opted out', async () => {
  const m=mockBrevo(null);
  assert.equal((await m.run(profile({marketing_email_consent:false}))).status,'not_subscribed');
  assert.equal(m.get(),null);
  assert.equal(m.writes().length,0);
});
test('wrong project, unverified address, or wrong list IDs are blocked before Brevo requests',async()=>{
  const m=mockBrevo(makeContact([8]));
  await assert.rejects(m.run(profile(),defaultUser,{SUPABASE_URL:'https://ifftieqpxlychzrqetto.supabase.co'}),/Wrong production/);
  await assert.rejects(m.run(profile(),{...defaultUser,email:'outside@example.invalid'}),/does not match/);
  await assert.rejects(m.run(profile(),defaultUser,{BREVO_FREE_LIST_ID:'11',BREVO_PREMIUM_LIST_ID:'12'}),/configuration/);
  assert.equal(m.requests.length,0);
});
test('mismatched contact ID or email and missing suppression state fail closed', async () => {
  for (const [initial,p] of [
    [makeContact([8]),profile({brevo_contact_id:'123'})],
    [makeContact([8],{email:'different@example.invalid'}),profile()],
    [makeContact([8],{emailBlacklisted:undefined}),profile()],
    [makeContact([8],{listIds:[-1]}),profile()],
  ]) {
    const m=mockBrevo(initial);
    await assert.rejects(m.run(p),/safety checks|suppression status/);
    assert.equal(m.writes().length,0);
  }
});
test('uncertain email verification or no explicit consent stays blocked', async () => {
  const m=mockBrevo(null);
  await assert.rejects(m.run(profile(),{...defaultUser,email_confirmed_at:null}),/not confirmed/);
  await assert.rejects(m.run(profile({marketing_email_consent:null})),/no explicit consent/);
  assert.equal(m.requests.length,0);
});
test('detect and report a concurrent change to unrelated membership without restoring it',async()=>{
  const m=mockBrevo(makeContact([8]),{externalChange:true});
  await assert.rejects(m.run(),/could not be verified/);
  assert.deepEqual(lists(m), [3, 7, 8]);
  assert.deepEqual(m.writes().map(x=>x.body),[{listIds:[3]}]);
});
test('temporary Brevo API failure causes no unrelated list modifications',async()=>{
  const m=mockBrevo(makeContact([8,3]),{failPut:true});
  await assert.rejects(m.run(profile({marketing_email_consent:false})),/HTTP 503/);
  assert.deepEqual(lists(m), [3, 8]);
});

test('Brevo unsubscribe remains blocked after provider forgets list-level evidence on unlink', async()=>{
  const m=mockBrevo(makeContact([8,3],{listUnsubscribed:[3]}));
  assert.equal((await m.run()).status,'suppressed');
  assert(m.saved.has(email));
  assert.deepEqual(lists(m), [8]);
  m.clearRemoteUnsubscribe();
  assert.equal((await m.run(profile({subscription_level:'premium'}))).status,'suppressed');
  assert.deepEqual(lists(m), [8]);
  assert.equal(m.writes().length,1);
});
test('remembered suppression blocks new contact creation even if Brevo contact is missing',async()=>{
  const m=mockBrevo(null,{remembered:true});
  assert.equal((await m.run()).status,'suppressed');
  assert.equal(m.writes().length,0);
});
test('failure to save suppression evidence prevents unlinking',async()=>{
  const m=mockBrevo(makeContact([8,3],{listUnsubscribed:[3]}),{failSuppressionWrite:true});
  await assert.rejects(m.run(),/evidence could not be saved/);
  assert.equal(m.writes().length,0);
  assert.deepEqual(lists(m), [3, 8]);
});
test('suppression lookup outage prevents any Brevo call',async()=>{
  const m=mockBrevo(makeContact([8]),{failSuppressionRead:true});
  await assert.rejects(m.run(),/Suppression lookup failed/);
  assert.equal(m.requests.length,0);
});

test('read-only audit identifies a new eligible contact without creating it',async()=>{
 const m=mockBrevo(null,{mode:'audit'});assert.equal((await m.run()).status,'would_create');assert.equal(m.writes().length,0);
});
test('read-only audit does not save suppression or unlink remote membership',async()=>{
 const m=mockBrevo(makeContact([3],{emailBlacklisted:true}),{mode:'audit'});
 assert.equal((await m.run()).status,'suppressed');assert.equal(m.writes().length,0);assert.equal(m.saved.size,0);
});
test('production writes must be explicitly enabled even if a caller requests them',async()=>{
 const m=mockBrevo(null);await assert.rejects(m.run(profile(),defaultUser,{BREVO_HIVETAG_SYNC_WRITE_ENABLED:'false'}),/writes disabled/);assert.equal(m.requests.length,0);
});
test('new withdrawal or state change immediately before mutation aborts',async()=>{
 const m=mockBrevo(null,{changed:true});await assert.rejects(m.run(),/state changed/);assert.equal(m.writes().length,0);
});
test('banned, deleted or unconfirmed accounts never create marketing contacts',async()=>{
 for(const u of [{...defaultUser,banned_until:'2099-01-01'},{...defaultUser,deleted_at:'2027-01-01'},{...defaultUser,email_confirmed_at:null}]) {
  const m=mockBrevo(null);await assert.rejects(m.run(profile(),u),/active profile/);assert.equal(m.requests.length,0);
 }
});
test('affirmative decision without a recorded source, version and date is rejected',async()=>{
 for(const p of [profile({marketing_email_consent_source:null}),profile({marketing_email_consent_version:null}),profile({marketing_email_consent_updated_at:null})]){
  const m=mockBrevo(null);await assert.rejects(m.run(p),/consent evidence/);assert.equal(m.requests.length,0);
 }
});
test('legacy transactional Brevo key alone cannot be used',async()=>{
 const m=mockBrevo(null);await assert.rejects(m.run(profile(),defaultUser,{BREVO_HIVETAG_SYNC_API_KEY:undefined,BREVO_API_KEY:'transactional-fake'}),/configuration/);assert.equal(m.requests.length,0);
});
