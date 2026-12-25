package br.com.lojaqa.tests;

import static br.com.lojaqa.data.DataFactory.order;
import static br.com.lojaqa.data.DataFactory.product;
import static br.com.lojaqa.data.DataFactory.reload;
import static br.com.lojaqa.data.DataFactory.shopper;
import static br.com.lojaqa.data.DataFactory.unique;
import static org.assertj.core.api.Assertions.assertThat;

import br.com.lojaqa.data.Shopper;
import br.com.lojaqa.model.Cart;
import br.com.lojaqa.model.Order;
import br.com.lojaqa.model.Product;
import io.restassured.response.Response;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@DisplayName("RN07 Pedido")
class PedidoTest extends BaseTest {

    @Test
    @Tag("smoke")
    @DisplayName("[CA07.1] finalizar cria pedido CREATED, baixa estoque e esvazia carrinho e cupom")
    void checkout() {
        Shopper user = shopper();
        Product item = product(6000, 5);
        cart(user.cart().add(item.id(), 2));
        Cart before = cart(user.cart().applyCoupon("QA10"));

        Response response = user.orders().checkout();

        assertThat(response.statusCode()).isEqualTo(201);
        Order order = response.as(Order.class);
        assertThat(order.status()).isEqualTo("CREATED");
        assertThat(order.items()).isEqualTo(before.items());
        assertThat(order.coupon()).isEqualTo("QA10");
        assertThat(List.of(order.subtotalCents(), order.discountCents(), order.shippingCents(), order.totalCents()))
                .containsExactly(12000, 1200, 2000, 12800);
        assertThat(reload(item).stock()).isEqualTo(3);
        assertThat(cartOf(user)).isEqualTo(new Cart(List.of(), null, 0, 0, 0, 0));
        assertThat(orderOf(user, order.id())).isEqualTo(order);
    }

    @Test
    @DisplayName("[CA07.1] a lista traz os pedidos do próprio usuário, do mais recente para o mais antigo")
    void listsOwnOrdersNewestFirst() {
        Shopper user = shopper();
        Product item = product(1000, 5);
        Order older = order(user, item, 1);
        Order newer = order(user, item, 1);
        order(shopper(), item, 1);

        assertThat(ordersOf(user)).containsExactly(newer, older);
    }

    @Test
    @DisplayName("[CA07.2] carrinho vazio retorna 422 EMPTY_CART")
    void emptyCart() {
        Shopper user = shopper();

        assertError(user.orders().checkout(), 422, "EMPTY_CART");
        assertThat(ordersOf(user)).isEmpty();
    }

    @Test
    @DisplayName("[CA07.3] estoque que deixou de ser suficiente retorna 409 e nada é alterado")
    void checkoutIsAtomic() {
        Shopper user = shopper();
        Product available = product(6000, 5);
        Product disputed = product(5000, 1);
        cart(user.cart().add(available.id(), 2));
        cart(user.cart().add(disputed.id(), 1));
        Cart before = cart(user.cart().applyCoupon("QA10"));
        order(shopper(), disputed, 1);

        assertError(user.orders().checkout(), 409, "INSUFFICIENT_STOCK");

        assertThat(cartOf(user)).isEqualTo(before);
        assertThat(reload(available).stock()).isEqualTo(5);
        assertThat(reload(disputed).stock()).isZero();
        assertThat(ordersOf(user)).isEmpty();
    }

    @RepeatedTest(value = 5, name = " ({currentRepetition}/{totalRepetitions})")
    @DisplayName("[CA07.3] disputa simultânea pela última unidade: um 201 e um 409")
    void lastUnitRace() throws Exception {
        Product item = product(1000, 1);
        List<Shopper> buyers = List.of(shopper(), shopper());
        buyers.forEach(buyer -> cart(buyer.cart().add(item.id(), 1)));

        CountDownLatch ready = new CountDownLatch(buyers.size());
        CountDownLatch go = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(buyers.size());
        try {
            List<Future<Response>> pending = buyers.stream().map(buyer -> pool.submit(() -> {
                ready.countDown();
                go.await();
                return buyer.orders().checkout();
            })).toList();
            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            go.countDown();

            List<Response> responses = List.of(
                    pending.get(0).get(30, TimeUnit.SECONDS),
                    pending.get(1).get(30, TimeUnit.SECONDS));

            assertThat(responses).extracting(Response::statusCode).containsExactlyInAnyOrder(201, 409);
            assertThat(responses).filteredOn(r -> r.statusCode() == 409)
                    .allSatisfy(r -> assertError(r, 409, "INSUFFICIENT_STOCK"));
            assertThat(reload(item).stock()).isZero();
            assertThat(ordersOf(buyers.get(0)).size() + ordersOf(buyers.get(1)).size()).isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    @DisplayName("[CA07.4] pedido de outro usuário responde como inexistente e não é alterado")
    void otherUsersOrderIsHidden() {
        Shopper owner = shopper();
        Shopper intruder = shopper();
        Order order = order(owner, product(1000, 5), 1);
        Response unknown = intruder.orders().get("inexistente-" + unique());
        Response others = intruder.orders().get(order.id());

        assertError(unknown, 404, "ORDER_NOT_FOUND");
        assertError(others, 404, "ORDER_NOT_FOUND");
        assertThat(others.asString()).isEqualTo(unknown.asString());
        assertError(intruder.orders().action(order.id(), "pay"), 404, "ORDER_NOT_FOUND");
        assertError(intruder.orders().action(order.id(), "cancel"), 404, "ORDER_NOT_FOUND");
        assertThat(ordersOf(intruder)).isEmpty();
        assertThat(orderOf(owner, order.id())).isEqualTo(order);
    }

    private static List<Order> ordersOf(Shopper user) {
        Response response = user.orders().list();
        assertThat(response.statusCode()).isEqualTo(200);
        return List.of(response.as(Order[].class));
    }
}
