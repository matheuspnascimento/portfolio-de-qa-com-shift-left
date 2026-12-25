package br.com.lojaqa.client;

import io.restassured.response.Response;

public final class OrderClient {
    private final Api api;

    OrderClient(Api api) {
        this.api = api;
    }

    public Response checkout() {
        return api.request().post("/orders");
    }

    public Response list() {
        return api.request().get("/orders");
    }

    public Response get(String id) {
        return api.request().get("/orders/{id}", id);
    }

    public Response action(String id, String action) {
        return api.request().post("/orders/{id}/{action}", id, action);
    }
}
