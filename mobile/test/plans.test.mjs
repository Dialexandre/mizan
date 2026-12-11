import test from 'node:test';
import assert from 'node:assert/strict';
import {PLANS,COMMERCE,planCopy,freeAccessCopy} from '../../docs/mobile/plans.mjs';
import {CATALOG,Store} from '../core.mjs';
test('passes, subscriptions and packs have distinct renewal and duration semantics',()=>{const [pass,monthly,pack]=PLANS;assert.equal(pass.durationDays,7);assert.equal(pass.autoRenew,false);assert.equal(monthly.billingPeriod,'P1M');assert.equal(monthly.autoRenew,true);assert.equal(pack.searches,30);assert.equal(pack.autoRenew,false);assert.equal(pack.durationDays,undefined);});
test('proposed paid access cannot grant credits or initiate payment',()=>{assert.equal(COMMERCE.enabled,false);assert.equal(CATALOG.commerceEnabled,false);assert.equal(CATALOG.revenueModel,'hybrid_access_and_ads');for(const p of PLANS){assert.equal(p.purchasable,false);assert.equal(p.priceBRL,null);}const db=new Store();const user=db.createProfile();assert.equal(db.wallet(user.id).plan,'free');assert.equal(db.wallet(user.id).available,5);db.db.close();});
test('plan labels and renewal terms exist in Portuguese and English',()=>{for(const lang of ['pt','en']){const c=planCopy(lang);for(const p of PLANS){assert.ok(c[p.id]);assert.ok(c[p.kind]);}assert.ok(c.renews);assert.ok(c.once);}assert.equal(planCopy('es'),planCopy('pt'));});

test('free beta copy clearly describes no daily cap and no credit deductions',()=>{assert.match(freeAccessCopy('pt').note,/sem cota diária/);assert.match(freeAccessCopy('en').note,/no daily/);assert.equal(freeAccessCopy('pt').short,'Grátis');assert.equal(freeAccessCopy('en').short,'Free');});
