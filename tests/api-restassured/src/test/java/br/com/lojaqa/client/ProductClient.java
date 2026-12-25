package br.com.lojaqa.client;

import io.restassured.response.Response;
import java.util.Map;

public final class ProductClient {
    private final Api api;

    ProductClient(Api api) {
        this.api = api;
    }

    public Response list(Map<String, String> filters) {
        return api.request().queryParams(filters).get("/products");
    }

    public Response get(String id) {
        return api.request().get("/products/{id}", id);
    }

    public Response createTestProduct(Object body) {
        return api.json(body).post("/test-support/products");
    }
}
