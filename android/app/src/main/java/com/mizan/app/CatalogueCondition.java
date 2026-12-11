package com.mizan.app;
import org.json.*;
import java.text.Normalizer;
import java.util.*;
/** Condition belongs to this SKU, and remains a source declaration, never a certification. */
public final class CatalogueCondition {
 private static String norm(String s){return Normalizer.normalize(s,Normalizer.Form.NFD).replaceAll("\\p{M}","").toLowerCase(Locale.ROOT);}
 public static JSONObject read(JSONObject product,JSONObject sku,String storeId)throws JSONException{
  String declaration="";for(Iterator<String> keys=sku.keys();keys.hasNext();){String key=keys.next();String k=norm(key);if(k.equals("condicao")||k.equals("estado de conservacao")){declaration=String.valueOf(sku.opt(key));break;}}
  if(declaration.isEmpty())for(Iterator<String> keys=product.keys();keys.hasNext();){String key=keys.next();String k=norm(key);if(k.equals("condicao")||k.equals("condicao do produto")||k.equals("estado de conservacao")){declaration=String.valueOf(product.opt(key));break;}}
  String title=sku.optString("nameComplete",product.optString("productName")),text=norm(title+" "+declaration),type="unknown",grade="unknown";
  if(text.matches(".*\\b(recondicionad[oa]|refurbished)\\b.*"))type="refurbished";
  else if(text.matches(".*\\b(usad[oa]|seminov[oa]|como novo)\\b.*"))type="used";
  else if(text.matches(".*\\b(novo|nova|lacrado|lacrada)\\b.*"))type="new";
  if(storeId.equals("trocafone")&&norm(declaration).matches(".*\\b(excelente|muito bom|bom|outlet)\\b.*")&&type.equals("unknown"))type="used";
  if(type.equals("used")||type.equals("refurbished")){if(text.matches(".*\\b(excelente|como novo|otimo estado)\\b.*"))grade="excellent";else if(text.contains("muito bom"))grade="very_good";else if(text.matches(".*\\bbom\\b.*"))grade="good";}
  return new JSONObject().put("type",type).put("grade",grade).put("sourceText",declaration.length()>240?declaration.substring(0,240):declaration).put("verified",false);
 }
}
