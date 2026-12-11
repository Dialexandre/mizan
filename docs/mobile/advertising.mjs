import {safeHttps} from './search.mjs';
// Only reviewed, contracted campaigns may be added here. Empty means no advertising traffic.
export const CAMPAIGNS=Object.freeze([]);
export function campaignEligible(c,now=Date.now()){
 if(!c||c.approved!==true||c.contractConfirmed!==true||!['sponsored_card','short_video','long_video'].includes(c.format))return false;
 if(!c.id||!c.advertiser||!c.title||!safeHttps(c.destination))return false;
 const start=Date.parse(c.startsAt),end=Date.parse(c.endsAt);if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||now<start||now>=end)return false;
 if(c.format==='sponsored_card')return safeHttps(c.image);
 return safeHttps(c.video)&&safeHttps(c.poster)&&Number.isFinite(c.durationSeconds)&&c.durationSeconds>0&&c.durationSeconds<=(c.format==='short_video'?30:60);
}
export function activeCampaigns(list=CAMPAIGNS,now=Date.now()){return list.filter(c=>campaignEligible(c,now)).slice(0,3);}
