package com.mizan.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Mizan Pro: assinatura mensal pela Google Play (R$ 9,99/mês, 1º mês grátis).
 * O preço e o mês grátis vêm do Play Console (produto "mizan_pro", oferta com fase gratuita);
 * o app só mostra o que a Play devolve. Sem servidor: o direito ao Pro é a compra ativa
 * que a própria Play informa em queryPurchasesAsync, conferida a cada abertura do app.
 */
final class Assinatura implements PurchasesUpdatedListener {
    static final String PRODUCT_ID = "mizan_pro";
    interface Resposta { void pronto(JSONObject status, String erro); }

    private final Activity activity;
    private final LocalState state;
    private final BillingClient client;
    private volatile ProductDetails details;
    private volatile boolean ready;
    private Resposta compraPendente;

    Assinatura(Activity activity, LocalState state) {
        this.activity = activity; this.state = state;
        client = BillingClient.newBuilder(activity).setListener(this)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .build();
        connect();
    }

    private void connect() {
        if (client.isReady()) { ready = true; carregar(); return; }
        client.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult r) {
                ready = r.getResponseCode() == BillingClient.BillingResponseCode.OK;
                if (ready) carregar();
            }
            @Override public void onBillingServiceDisconnected() { ready = false; }
        });
    }

    private void carregar() {
        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder().setProductList(Collections.singletonList(
            QueryProductDetailsParams.Product.newBuilder().setProductId(PRODUCT_ID).setProductType(BillingClient.ProductType.SUBS).build())).build();
        client.queryProductDetailsAsync(params, (r, result) -> {
            if (r.getResponseCode() == BillingClient.BillingResponseCode.OK && result != null && !result.getProductDetailsList().isEmpty())
                details = result.getProductDetailsList().get(0);
        });
        atualizar();
    }

    /** Confere na Play se a assinatura continua ativa (abertura do app e volta ao primeiro plano). */
    void atualizar() {
        if (!client.isReady()) { connect(); return; }
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(), (r, compras) -> {
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) return; // offline: mantém o último estado conhecido
            processar(compras, true);
        });
    }

    private void processar(List<Purchase> compras, boolean listaCompleta) {
        boolean ativo = false;
        if (compras != null) for (Purchase p : compras) {
            if (!p.getProducts().contains(PRODUCT_ID) || p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) continue;
            ativo = true;
            if (!p.isAcknowledged()) client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(), ack -> { });
        }
        if (ativo || listaCompleta) state.pro(ativo);
    }

    JSONObject status() throws JSONException {
        JSONObject s = new JSONObject().put("available", ready && details != null).put("active", state.isPro()).put("productId", PRODUCT_ID);
        ProductDetails d = details;
        if (d == null || d.getSubscriptionOfferDetails() == null) return s;
        String preco = null; boolean gratis = false; String periodoGratis = null;
        for (ProductDetails.SubscriptionOfferDetails oferta : d.getSubscriptionOfferDetails()) {
            for (ProductDetails.PricingPhase fase : oferta.getPricingPhases().getPricingPhaseList()) {
                if (fase.getPriceAmountMicros() == 0) { gratis = true; periodoGratis = fase.getBillingPeriod(); }
                else preco = fase.getFormattedPrice();
            }
        }
        return s.put("price", preco == null ? JSONObject.NULL : preco).put("trial", gratis).put("trialPeriod", periodoGratis == null ? JSONObject.NULL : periodoGratis);
    }

    /** Abre a tela de pagamento da Google Play. A oferta com mês grátis só vem para quem ainda tem direito a ela. */
    void comprar(Resposta resposta) {
        ProductDetails d = details;
        if (!client.isReady() || d == null || d.getSubscriptionOfferDetails() == null || d.getSubscriptionOfferDetails().isEmpty()) { resposta.pronto(null, "billing_unavailable"); return; }
        String token = null;
        for (ProductDetails.SubscriptionOfferDetails oferta : d.getSubscriptionOfferDetails()) {
            boolean temGratis = false;
            for (ProductDetails.PricingPhase fase : oferta.getPricingPhases().getPricingPhaseList()) if (fase.getPriceAmountMicros() == 0) temGratis = true;
            if (temGratis) { token = oferta.getOfferToken(); break; }
            if (token == null) token = oferta.getOfferToken();
        }
        List<BillingFlowParams.ProductDetailsParams> itens = new ArrayList<>();
        itens.add(BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(d).setOfferToken(token).build());
        compraPendente = resposta;
        BillingResult r = client.launchBillingFlow(activity, BillingFlowParams.newBuilder().setProductDetailsParamsList(itens).build());
        if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) { compraPendente = null; resposta.pronto(null, "billing_unavailable"); }
    }

    @Override public void onPurchasesUpdated(BillingResult r, List<Purchase> compras) {
        int code = r.getResponseCode();
        if (code == BillingClient.BillingResponseCode.OK) processar(compras, false);
        else if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) atualizar();
        Resposta resposta = compraPendente; compraPendente = null;
        if (resposta == null) return;
        try {
            String erro = code == BillingClient.BillingResponseCode.OK || code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED ? null
                : code == BillingClient.BillingResponseCode.USER_CANCELED ? "purchase_cancelled" : "purchase_failed";
            resposta.pronto(status(), erro);
        } catch (JSONException e) { resposta.pronto(null, "purchase_failed"); }
    }

    /** Cancelar ou trocar o cartão é sempre na própria Google Play. */
    void gerenciar() {
        Uri uri = Uri.parse("https://play.google.com/store/account/subscriptions?sku=" + PRODUCT_ID + "&package=" + activity.getPackageName());
        activity.startActivity(new Intent(Intent.ACTION_VIEW, uri));
    }

    void encerrar() { client.endConnection(); }
}
