package com.mizan.app;
import org.json.*;
/** A regular price is valid without a discount. Missing/stockless prices are explicitly distinct. */
public final class CataloguePrice {
 public static JSONObject read(JSONObject offer)throws JSONException{if(offer==null)offer=new JSONObject();double price=offer.optDouble("Price",0),list=offer.optDouble("ListPrice",0);if(!Double.isFinite(price)||price<0)price=0;if(!Double.isFinite(list)||list<0)list=0;boolean available=offer.optDouble("AvailableQuantity",0)>0&&price>0;double shown=price>0?price:list;return new JSONObject().put("preco",shown>0?shown:JSONObject.NULL).put("precoDe",available&&list>price?list:JSONObject.NULL).put("available",available).put("priceKind",available?"current":shown>0?"reference":"not_reported").put("discounted",available&&list>price);}
}
