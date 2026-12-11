import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {compareProducts,productFacts,validGtin} from '../../docs/mobile/comparison.mjs';
export const FEATURES=['bias','title_overlap','brand_match','type_match','gtin_match','common_attributes','different_attributes','missing_attributes','type_conflict','data_conflict'];
const tokens=s=>new Set(String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().match(/[a-z0-9]+/g)||[]);
export function pairFeatures(a,b){const x=tokens(a.nome),y=tokens(b.nome),union=new Set([...x,...y]),intersection=[...x].filter(t=>y.has(t)).length,r=compareProducts(a,b),fa=productFacts(a),fb=productFacts(b);return [1,union.size?intersection/union.size:0,Number(!!a.marca&&a.marca===b.marca),Number(!!fa.kind&&fa.kind===fb.kind),Number(!!validGtin(a.gtin)&&a.gtin===b.gtin),Math.min(10,r.equal?.length||0)/10,Math.min(10,r.different?.length||0)/10,Math.min(10,r.missing?.length||0)/10,Number(r.relation==='different_type'),Number(r.relation==='data_conflict')];}
const hash=s=>createHash('sha256').update(s).digest('hex');
const sigmoid=n=>1/(1+Math.exp(-Math.max(-30,Math.min(30,n))));
const score=(weights,x)=>sigmoid(x.reduce((s,v,i)=>s+v*weights[i],0));
function metrics(rows,weights,threshold){let tp=0,fp=0,fn=0,tn=0;for(const r of rows){const p=score(weights,r.x)>=threshold;if(p&&r.y)tp++;else if(p)fp++;else if(r.y)fn++;else tn++;}return {records:rows.length,tp,fp,fn,tn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null};}
export function trainPairModel(records){
 if(!Array.isArray(records)||records.length<500)throw Error('at_least_500_reviewed_pairs_required');
 const groups=new Map(),identityGroups=new Map(),seenPairs=new Set();let positives=0;
 for(const r of records){if(r.reviewed!==true||typeof r.expectedComparable!=='boolean'||!r.a?.nome||!r.b?.nome||typeof r.group!=='string'||!r.group.trim())throw Error('reviewed_pairs_with_family_group_required');
 // A product identity may never cross family groups or train/test partitions.
 for(const p of [r.a,r.b]){const identity=validGtin(p.gtin)?'gtin:'+p.gtin:'title:'+String(p.nome).toLowerCase().trim();if(identityGroups.has(identity)&&identityGroups.get(identity)!==r.group)throw Error('product_crosses_family_groups');identityGroups.set(identity,r.group);}
 const pair=[r.a,r.b].map(p=>validGtin(p.gtin)?'gtin:'+p.gtin:'title:'+String(p.nome).toLowerCase().trim()).sort().join('|');if(seenPairs.has(pair))throw Error('duplicate_pair');seenPairs.add(pair);
 if(!groups.has(r.group))groups.set(r.group,[]);groups.get(r.group).push({x:pairFeatures(r.a,r.b),y:Number(r.expectedComparable)});positives+=Number(r.expectedComparable);
 }
 if(groups.size<25||positives<100||records.length-positives<100)throw Error('insufficient_family_or_class_coverage');
 const ids=[...groups.keys()].sort((a,b)=>hash(a).localeCompare(hash(b))),train=[],calibration=[],test=[];
 ids.forEach((id,i)=>{const bucket=i/ids.length<.6?train:i/ids.length<.8?calibration:test;bucket.push(...groups.get(id));});
 for(const split of [train,calibration,test])if(split.length<50||split.filter(r=>r.y).length<20||split.filter(r=>!r.y).length<20)throw Error('insufficient_split_class_coverage');
 const weights=FEATURES.map(()=>0);
 for(let epoch=0;epoch<600;epoch++){const gradient=FEATURES.map(()=>0);for(const r of train){const error=score(weights,r.x)-r.y;r.x.forEach((v,i)=>gradient[i]+=error*v);}weights.forEach((w,i)=>weights[i]-=.2*(gradient[i]/train.length+(i?.005*w:0)));}
 let threshold=.95;for(const t of [.5,.6,.7,.8,.85,.9,.95,.98,.99]){const m=metrics(calibration,weights,t);if(m.precision!==null&&m.precision>=.98&&m.tp>=20){threshold=t;break;}}
 const evaluation=metrics(test,weights,threshold),calibrationMetrics=metrics(calibration,weights,threshold);
 return {schema:1,engine:'logistic_pair_relevance',modelTrained:true,features:FEATURES,weights,threshold,createdAt:new Date().toISOString(),datasetSha256:hash(JSON.stringify(records)),split:'product-family-disjoint train60/calibration20/test20',counts:{records:records.length,families:groups.size,train:train.length,calibration:calibration.length,test:test.length},calibration:calibrationMetrics,evaluation,qualityGatePassed:evaluation.precision!==null&&evaluation.precision>=.98&&evaluation.tp>=20&&calibrationMetrics.precision>=.98&&calibrationMetrics.tp>=20,productionEnabled:false,performanceEquivalenceClaimed:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const [file,out]=process.argv.slice(2);if(!file||!out)throw Error('Usage: node mobile/intelligence/train.mjs reviewed.jsonl output-directory');const rows=(await readFile(file,'utf8')).split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line)),model=trainPairModel(rows);await mkdir(out,{recursive:true});await writeFile(out+'/pair-model.json',JSON.stringify(model,null,2));console.log(JSON.stringify({modelTrained:true,qualityGatePassed:model.qualityGatePassed,productionEnabled:false,evaluation:model.evaluation}));}
