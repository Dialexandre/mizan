import {PRODUCT_RULES as R} from '../docs/mobile/product-rules.mjs';
const quoted=s=>JSON.stringify(s),array=rows=>'new String[][]{'+rows.map(row=>'{'+row.map(quoted).join(',')+'}').join(',')+'}';
export function javaProductRules(){return `package com.mizan.app;
// Generated from docs/mobile/product-rules.mjs; do not edit.
final class ProductRules {
static final String[][] REPLACEMENTS=${array(R.replacements)};
static final String[][] ACCESSORIES=${array(R.accessories)};
static final String[][] KINDS=${array(R.kinds)};
static final String[][] GENERIC_TOKENS=${array(Object.entries(R.genericTokens).flatMap(([kind,tokens])=>tokens.map(token=>[kind,token])))};
${[['CONDITION_STOP',R.conditionStop],['ANDROID_EVIDENCE',R.androidEvidence],['UNITS',R.units],['BUNDLE',R.bundle],['STOP',R.stop],['PHONE_EVIDENCE',R.phoneEvidence],['MODEL',R.model],['USED',R.used],['COMPATIBILITY',R.compatibility]].map(([k,v])=>'static final String '+k+'='+quoted(v)+';').join('\n')}
static final String[] VARIANTS={${R.variants.map(quoted).join(',')}};
}`;}
