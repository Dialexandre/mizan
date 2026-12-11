import {RaDataHub} from './reclameaqui.mjs';
// Read a secret only from the server process environment; never echo the key.
const provider=new RaDataHub({apiKey:process.env.RA_API_KEY,allowedCompanyIds:(process.env.RA_ALLOWED_COMPANY_IDS||'').split(',').filter(Boolean),displayLicensed:process.env.RA_DISPLAY_LICENSED==='true'});
if(process.argv[2]==='lookup'){const data=await provider.lookupCompany(process.argv[3]);console.log(JSON.stringify(data,null,2));}else console.log(JSON.stringify(provider.status(),null,2));
