package br.com.lojaqa.tests;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.lojaqa.data.Shopper;
import br.com.lojaqa.model.Cart;
import br.com.lojaqa.model.Order;
import br.com.lojaqa.support.LogOnFailure;
import io.restassured.response.Response;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.extension.ExtendWith;

@Tag("regression")
@ExtendWith(LogOnFailure.class)
abstract class BaseTest {

    static void assertError(Response response, int status, String code) {
        assertThat(response.statusCode()).as("status (%s)", code).isEqualTo(status);
        assertThat(response.jsonPath().getString("error.code")).as("error.code").isEqualTo(code);
    }

    static Cart cart(Response response) {
        assertThat(response.statusCode()).as("status do carrinho").isEqualTo(200);
        return response.as(Cart.class);
    }

    static Cart cartOf(Shopper shopper) {
        return cart(shopper.cart().get());
    }

    static Order orderOf(Shopper shopper, String id) {
        Response response = shopper.orders().get(id);
        assertThat(response.statusCode()).isEqualTo(200);
        return response.as(Order.class);
    }
}
