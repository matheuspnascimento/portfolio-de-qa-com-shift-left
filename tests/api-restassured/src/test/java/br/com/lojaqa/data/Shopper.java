package br.com.lojaqa.data;

import br.com.lojaqa.client.Api;
import br.com.lojaqa.client.CartClient;
import br.com.lojaqa.client.OrderClient;

/** Usuário recém-criado, exclusivo do teste que o pediu. */
public record Shopper(String email, String password, String token) {
    public Api api() {
        return Api.as(token);
    }

    public CartClient cart() {
        return api().cart();
    }

    public OrderClient orders() {
        return api().orders();
    }
}
