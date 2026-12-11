package com.mizan.app;
import org.jsoup.Jsoup;
import org.jsoup.nodes.*;
import java.net.URI;
import java.util.*;
/** Parses public product cards only. Never executes store scripts or reads account data. */
public final class BeautyCatalogue {
 public record Product(String title,String brand,String sku,double price,String url,List<String> photos){}
 private static String unquote(String s){if(s.length()>1&&s.startsWith("\"")&&s.endsWith("\""))s=s.substring(1,s.length()-1);return s.replace("\\\"","\"");}
 private static boolean safe(String s){try{URI u=URI.create(s);return "https".equals(u.getScheme())&&u.getHost()!=null&&u.getUserInfo()==null;}catch(Exception e){return false;}}
 public static List<Product> parse(String html){if(html.length()>3000000)throw new IllegalArgumentException("response_too_large");List<Product> items=new ArrayList<>();Set<String> seen=new HashSet<>();Document doc=Jsoup.parse(html,"https://www.belezanaweb.com.br");
 for(Element card:doc.select("article.showcase-item[data-sku]")){if(items.size()>=60)break;try{Element info=card.selectFirst("[data-name][data-price]"),link=card.selectFirst("a.showcase-card-link-overlay[href]");if(info==null||link==null)continue;String title=unquote(info.attr("data-name")),sku=card.attr("data-sku"),url=link.absUrl("href");double price=Double.parseDouble(info.attr("data-price"));URI uri=URI.create(url);if(title.trim().isEmpty()||sku.trim().isEmpty()||!Double.isFinite(price)||price<=0||!safe(url)||!Arrays.asList("www.belezanaweb.com.br","belezanaweb.com.br").contains(uri.getHost())||!seen.add(sku+"|"+url))continue;
 List<String> photos=new ArrayList<>();for(Element img:card.select("img.showcase-image")){String photo=img.hasAttr("data-src")?img.attr("data-src"):img.attr("src");if(safe(photo)&&!photos.contains(photo)&&photos.size()<5)photos.add(photo);}items.add(new Product(title,unquote(info.attr("data-brand")),sku,price,url,photos));}catch(Exception ignored){}}
 return items;
 }
}
