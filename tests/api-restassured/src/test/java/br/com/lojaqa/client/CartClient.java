package br.com.lojaqa.client;

import io.restassured.response.Response;
import java.util.Map;

public final class CartClient {
    private final Api api;

    CartClient(Api api) {
        this.api = api;
    }

    public Response get() {
        return api.request().get("/cart");
    }

    public Response add(String productId, int quantity) {
        return addRaw(Map.of("productId", productId, "quantity", quantity));
    }

    public Response addRaw(Object body) {
        return api.json(body).post("/cart/items");
    }

    public Response update(String productId, int quantity) {
        return updateRaw(productId, Map.of("quantity", quantity));
    }

    public Response updateRaw(String productId, Object body) {
        return api.json(body).put("/cart/items/{id}", productId);
    }

    public Response remove(String productId) {
        return api.request().delete("/cart/items/{id}", productId);
    }

    public Response applyCoupon(String code) {
        return api.json(Map.of("code", code)).post("/cart/coupon");
    }

    public Response removeCoupon() {
        return api.request().delete("/cart/coupon");
    }
}
