package br.com.lojaqa.tests;

import static br.com.lojaqa.data.DataFactory.admin;
import static br.com.lojaqa.data.DataFactory.order;
import static br.com.lojaqa.data.DataFactory.product;
import static br.com.lojaqa.data.DataFactory.reload;
import static br.com.lojaqa.data.DataFactory.shopper;
import static br.com.lojaqa.data.DataFactory.unique;
import static org.assertj.core.api.Assertions.assertThat;

import br.com.lojaqa.data.Shopper;
import br.com.lojaqa.model.Order;
import br.com.lojaqa.model.Product;
import io.restassured.response.Response;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("RN08 Ciclo de vida do pedido")
class CicloDeVidaTest extends BaseTest {

    /** Tabela de transição de estados completa: 4 estados x 3 ações. "-" = inválida. */
    @ParameterizedTest(name = " » {0} + {1} = {2}")
    @CsvSource({
            "CREATED,   pay,    PAID",
            "CREATED,   cancel, CANCELLED",
            "CREATED,   ship,   -",
            "PAID,      pay,    -",
            "PAID,      cancel, CANCELLED",
            "PAID,      ship,   SHIPPED",
            "SHIPPED,   pay,    -",
            "SHIPPED,   cancel, -",
            "SHIPPED,   ship,   -",
            "CANCELLED, pay,    -",
            "CANCELLED, cancel, -",
            "CANCELLED, ship,   -"
    })
    @DisplayName("[CA08.1] tabela de transição de estados")
    void stateTransition(String from, String action, String expected) {
        Shopper user = shopper();
        Product item = product(1000, 5);
        String id = order(user, item, 2).id();
        driveTo(user, id, from);
        int stockBefore = reload(item).stock();

        Response response = perform(user, id, action);

        if ("-".equals(expected)) {
            assertError(response, 409, "INVALID_TRANSITION");
            assertThat(orderOf(user, id).status()).isEqualTo(from);
            assertThat(reload(item).stock()).isEqualTo(stockBefore);
        } else {
            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.as(Order.class).status()).isEqualTo(expected);
            assertThat(orderOf(user, id).status()).isEqualTo(expected);
        }
    }

    @ParameterizedTest(name = " » cancelar pedido {0} devolve os itens ao estoque uma única vez")
    @ValueSource(strings = {"CREATED", "PAID"})
    @DisplayName("[CA08.2] cancelamento devolve estoque")
    void cancelRestoresStock(String from) {
        Shopper user = shopper();
        Product first = product(1000, 5);
        Product second = product(2000, 4);
        cart(user.cart().add(first.id(), 2));
        cart(user.cart().add(second.id(), 3));
        String id = user.orders().checkout().then().statusCode(201).extract().as(Order.class).id();
        driveTo(user, id, from);
        assertThat(reload(first).stock()).isEqualTo(3);
        assertThat(reload(second).stock()).isEqualTo(1);

        perform(user, id, "cancel").then().statusCode(200);

        assertThat(reload(first).stock()).isEqualTo(5);
        assertThat(reload(second).stock()).isEqualTo(4);
        assertError(perform(user, id, "cancel"), 409, "INVALID_TRANSITION");
        assertThat(reload(first).stock()).isEqualTo(5);
        assertThat(reload(second).stock()).isEqualTo(4);
    }

    @Test
    @Tag("smoke")
    @DisplayName("[CA08.3] dono paga e administrador envia o pedido")
    void ownerPaysAdminShips() {
        Shopper user = shopper();
        String id = order(user, product(1000, 5), 1).id();

        user.orders().action(id, "pay").then().statusCode(200);
        Response shipped = admin().orders().action(id, "ship");

        assertThat(shipped.statusCode()).isEqualTo(200);
        assertThat(orderOf(user, id).status()).isEqualTo("SHIPPED");
    }

    @Test
    @DisplayName("[CA08.3] usuário comum não envia pedido, nem o próprio nem o de outro (403)")
    void customerCannotShip() {
        Shopper owner = shopper();
        String id = order(owner, product(1000, 5), 1).id();
        owner.orders().action(id, "pay").then().statusCode(200);

        assertError(owner.orders().action(id, "ship"), 403, "FORBIDDEN");
        assertError(shopper().orders().action(id, "ship"), 403, "FORBIDDEN");
        assertThat(orderOf(owner, id).status()).isEqualTo("PAID");
    }

    @ParameterizedTest(name = " » administrador não executa {0} em pedido de outro usuário")
    @ValueSource(strings = {"pay", "cancel"})
    @DisplayName("[CA08.3] pay e cancel são exclusivos do dono")
    void onlyOwnerPaysOrCancels(String action) {
        Shopper owner = shopper();
        String id = order(owner, product(1000, 5), 1).id();

        assertError(admin().orders().action(id, action), 404, "ORDER_NOT_FOUND");
        assertThat(orderOf(owner, id).status()).isEqualTo("CREATED");
    }

    @Test
    @DisplayName("[CA07.4] envio de pedido inexistente pelo administrador retorna 404")
    void shipUnknownOrder() {
        assertError(admin().orders().action("inexistente-" + unique(), "ship"), 404, "ORDER_NOT_FOUND");
    }

    private static Response perform(Shopper owner, String id, String action) {
        return "ship".equals(action) ? admin().orders().action(id, action) : owner.orders().action(id, action);
    }

    private static void driveTo(Shopper owner, String id, String state) {
        switch (state) {
            case "CREATED" -> {
            }
            case "PAID" -> perform(owner, id, "pay").then().statusCode(200);
            case "SHIPPED" -> {
                driveTo(owner, id, "PAID");
                perform(owner, id, "ship").then().statusCode(200);
            }
            case "CANCELLED" -> perform(owner, id, "cancel").then().statusCode(200);
            default -> throw new IllegalArgumentException(state);
        }
    }
}
