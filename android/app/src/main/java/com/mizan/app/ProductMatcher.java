package com.mizan.app;
import java.text.Normalizer;
import java.util.*;
import java.util.regex.*;
import java.util.concurrent.ConcurrentHashMap;
/** Shared-rule conservative product matching, independent of Android APIs. */
public final class ProductMatcher {
    private static final ConcurrentHashMap<String,Pattern> PATTERNS=new ConcurrentHashMap<>();
    private static Pattern pattern(String rule){return PATTERNS.computeIfAbsent(rule,Pattern::compile);}
    private static boolean has(String rule,String text){return pattern(rule).matcher(text).find();}
    private static String category(String[][] rules,String text){for(String[] rule:rules)if(has(rule[1],text))return rule[0];return null;}
    public static String text(String value){String n=Normalizer.normalize(value==null?"":value,Normalizer.Form.NFD).replaceAll("\\p{M}","").toLowerCase(Locale.ROOT);Matcher units=pattern(ProductRules.UNITS).matcher(n);StringBuffer converted=new StringBuffer();while(units.find()){java.math.BigDecimal amount=new java.math.BigDecimal(units.group(2).replace(',','.'));String replacement=units.group();if(amount.signum()>0&&amount.compareTo(new java.math.BigDecimal("1000000"))<=0)replacement=units.group(1)+amount.multiply(new java.math.BigDecimal("1000")).toBigIntegerExact().toString()+(units.group(3).startsWith("kg")||units.group(3).startsWith("quilo")?"g":"ml");units.appendReplacement(converted,Matcher.quoteReplacement(replacement));}units.appendTail(converted);n=converted.toString();for(String[] rule:ProductRules.REPLACEMENTS)n=pattern(rule[0]).matcher(n).replaceAll(rule[1]);return n.replaceAll("[^a-z0-9]+"," ").trim();}
    private static boolean generic(String word,String kind){for(String[] rule:ProductRules.GENERIC_TOKENS)if(Objects.equals(rule[0],kind)&&rule[1].equals(word))return true;return false;}
    public static boolean broadPhoneQuery(String query){String q=text(query);return "phone".equals(category(ProductRules.KINDS,q))&&category(ProductRules.ACCESSORIES,q)==null&&!has(ProductRules.MODEL,q);}
    public static String catalogueQuery(String query){String q=text(query),kind=category(ProductRules.KINDS,q);List<String> words=new ArrayList<>();for(String w:q.split(" "))if(!("phone".equals(kind)&&w.equals("android"))&&!(has(ProductRules.USED,q)&&has(ProductRules.CONDITION_STOP,w)))words.add(w);return String.join(" ",words);}
    public static String retrievalQuery(String query){String base=catalogueQuery(query),kind=category(ProductRules.KINDS,text(query));if("phone".equals(kind)&&category(ProductRules.ACCESSORIES,text(query))==null&&base.contains("galaxy"))return "smartphone "+(base.contains("samsung")?"":"Samsung ")+base;if("phone".equals(kind)&&text(query).contains("android")&&category(ProductRules.ACCESSORIES,text(query))==null)return "smartphone "+(base.isEmpty()?"Android":base);return base.isEmpty()?query:base;}
    public static boolean matches(String title,String query){return matches(title,query,false);}
    public static boolean matches(String title,String query,boolean includeUsed){
        String q=text(query),n=text(title);if(q.isEmpty()||n.isEmpty())return false;
        if(!has(ProductRules.BUNDLE,q)&&has(ProductRules.BUNDLE,n))return false;
        String accessory=category(ProductRules.ACCESSORIES,q),foundAccessory=category(ProductRules.ACCESSORIES,n),kind=category(ProductRules.KINDS,q);
        if(!Objects.equals(accessory,foundAccessory))return false;
        if(has(ProductRules.USED,q)&&!has(ProductRules.USED,n))return false;
        if(!includeUsed&&!has(ProductRules.USED,q)&&has(ProductRules.USED,n))return false;
        if(kind!=null&&accessory==null){if(!kind.equals(category(ProductRules.KINDS,n)))return false;if(kind.equals("phone")&&!has(ProductRules.PHONE_EVIDENCE,n))return false;}
        if("phone".equals(kind)&&Arrays.asList(q.split(" ")).contains("android")&&!has(ProductRules.ANDROID_EVIDENCE,n))return false;
        Set<String> tokens=new HashSet<>(Arrays.asList(n.split(" "))),queryTokens=new HashSet<>(Arrays.asList(q.split(" ")));List<String> words=new ArrayList<>();
        for(String w:q.split(" "))if(!w.isEmpty()&&!has(ProductRules.STOP,w)&&!(has(ProductRules.USED,q)&&has(ProductRules.CONDITION_STOP,w)))words.add(w);
        if(words.isEmpty())return false;for(String w:words)if(!tokens.contains(w)&&!generic(w,kind))return false;
        if(has(ProductRules.MODEL,q))for(String v:ProductRules.VARIANTS)if(tokens.contains(v)&&!queryTokens.contains(v))return false;
        if(accessory==null&&!has(ProductRules.COMPATIBILITY,q)){Matcher m=pattern(ProductRules.COMPATIBILITY).matcher(n);if(m.find()&&m.start()>2){Set<String> tail=new HashSet<>(Arrays.asList(n.substring(m.end()).trim().split(" ")));if(tail.containsAll(words))return false;}}
        return true;
    }
}
