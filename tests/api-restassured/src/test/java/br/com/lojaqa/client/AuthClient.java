package br.com.lojaqa.client;

import io.restassured.response.Response;

public final class AuthClient {
    private final Api api;

    AuthClient(Api api) {
        this.api = api;
    }

    public Response register(Object body) {
        return api.json(body).post("/users");
    }

    public Response login(Object body) {
        return api.json(body).post("/auth/login");
    }

    public Response logout() {
        return api.request().post("/auth/logout");
    }
}
