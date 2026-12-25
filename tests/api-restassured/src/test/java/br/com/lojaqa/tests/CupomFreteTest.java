package br.com.lojaqa.tests;

import static br.com.lojaqa.data.DataFactory.product;
import static br.com.lojaqa.data.DataFactory.shopper;
import static br.com.lojaqa.data.DataFactory.unique;
import static org.assertj.core.api.Assertions.assertThat;

import br.com.lojaqa.data.Shopper;
import br.com.lojaqa.model.Cart;
import br.com.lojaqa.model.Product;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("RN05 e RN06 Cupons, frete e totais")
class CupomFreteTest extends BaseTest {

    @ParameterizedTest(name = " » aceita o código \"{0}\"")
    @ValueSource(strings = {"QA10", "qa10", "  Qa10  "})
    @DisplayName("[CA05.1] código sem distinção de caixa e com trim")
    void couponCodeIsNormalized(String code) {
        Shopper user = withSubtotal(10000);

        Cart cart = cart(user.cart().applyCoupon(code));

        assertThat(cart.coupon()).isEqualToIgnoringCase("QA10");
        assertThat(cart.discountCents()).isEqualTo(1000);
    }

    @Test
    @DisplayName("[CA05.1] código desconhecido retorna 404 COUPON_NOT_FOUND")
    void unknownCoupon() {
        Shopper user = withSubtotal(10000);
        Cart before = cartOf(user);

        assertError(user.cart().applyCoupon("NAOEXISTE" + unique()), 404, "COUPON_NOT_FOUND");
        assertThat(cartOf(user)).isEqualTo(before);
    }

    @Test
    @DisplayName("[CA05.2] cupom expirado retorna 422 COUPON_EXPIRED")
    void expiredCoupon() {
        Shopper user = withSubtotal(30000);
        Cart before = cartOf(user);

        assertError(user.cart().applyCoupon("NATAL2020"), 422, "COUPON_EXPIRED");
        assertThat(cartOf(user)).isEqualTo(before);
    }

    @Test
    @DisplayName("[CA05.3] subtotal de 9999 não atinge o mínimo do QA10")
    void belowMinimum() {
        Shopper user = withSubtotal(9999);
        Cart before = cartOf(user);

        assertError(user.cart().applyCoupon("QA10"), 422, "COUPON_MIN_NOT_REACHED");
        assertThat(cartOf(user)).isEqualTo(before);
    }

    @ParameterizedTest(name = " » QA10 sobre {0} desconta {1} (arredonda para baixo)")
    @CsvSource({"10000, 1000", "10009, 1000", "10019, 1001"})
    @DisplayName("[CA05.3] mínimo atingido e arredondamento")
    void discountIsRoundedDown(int subtotal, int discount) {
        Cart cart = cart(withSubtotal(subtotal).cart().applyCoupon("QA10"));

        assertThat(cart.subtotalCents()).isEqualTo(subtotal);
        assertThat(cart.discountCents()).isEqualTo(discount);
    }

    @Test
    @DisplayName("[CA05.4] aplicar outro cupom substitui o anterior")
    void newCouponReplacesPrevious() {
        Shopper user = withSubtotal(10000);
        cart(user.cart().applyCoupon("QA10"));

        Cart cart = cart(user.cart().applyCoupon("FRETEZERO"));

        assertThat(cart.coupon()).isEqualTo("FRETEZERO");
        assertThat(cart.discountCents()).isZero();
        assertThat(cart.shippingCents()).isZero();
        assertThat(cartOf(user)).isEqualTo(cart);
    }

    @Test
    @DisplayName("[CA05.4] remover o cupom restaura os valores")
    void removingCouponRestoresTotals() {
        Shopper user = withSubtotal(10000);
        Cart before = cartOf(user);
        cart(user.cart().applyCoupon("QA10"));

        assertThat(cart(user.cart().removeCoupon())).isEqualTo(before);
        assertThat(cartOf(user)).isEqualTo(before);
    }

    @Test
    @DisplayName("[CA05.5] reduzir a quantidade abaixo do mínimo remove o cupom")
    void couponIsDroppedWhenQuantityDecreases() {
        Shopper user = shopper();
        Product item = product(5000, 10);
        cart(user.cart().add(item.id(), 2));
        cart(user.cart().applyCoupon("QA10"));

        Cart cart = cart(user.cart().update(item.id(), 1));

        assertThat(cart.coupon()).isNull();
        assertThat(cart.discountCents()).isZero();
        // o cupom não volta sozinho quando o subtotal sobe de novo
        assertThat(cart(user.cart().update(item.id(), 2)).coupon()).isNull();
    }

    @Test
    @DisplayName("[CA05.5] remover um item abaixo do mínimo remove o cupom")
    void couponIsDroppedWhenItemIsRemoved() {
        Shopper user = shopper();
        Product first = product(5000, 5);
        Product second = product(5000, 5);
        cart(user.cart().add(first.id(), 1));
        cart(user.cart().add(second.id(), 1));
        cart(user.cart().applyCoupon("QA10"));

        Cart cart = cart(user.cart().remove(second.id()));

        assertThat(cart.coupon()).isNull();
        assertThat(cart.discountCents()).isZero();
        assertThat(cartOf(user)).isEqualTo(cart);
    }

    @ParameterizedTest(name = " » subtotal {0} com cupom \"{1}\": desconto {2}, frete {3}, total {4}")
    @CsvSource({
            "19999, '',        0,    2000, 21999",
            "20000, '',        0,    0,    20000",
            "22221, QA10,      2222, 2000, 21999",
            "22222, QA10,      2222, 0,    20000",
            "500,   FRETEZERO, 0,    0,    500"
    })
    @DisplayName("[CA06.1] limite do frete grátis considera o desconto")
    void shippingBoundary(int subtotal, String coupon, int discount, int shipping, int total) {
        Shopper user = withSubtotal(subtotal);
        if (!coupon.isEmpty()) {
            cart(user.cart().applyCoupon(coupon));
        }

        Cart cart = cartOf(user);

        assertThat(List.of(cart.subtotalCents(), cart.discountCents(), cart.shippingCents(), cart.totalCents()))
                .containsExactly(subtotal, discount, shipping, total);
    }

    @Test
    @DisplayName("[CA06.2] total = subtotal − desconto + frete com vários itens")
    void totalFormula() {
        Shopper user = shopper();
        Product first = product(3333, 10);
        Product second = product(1001, 10);
        cart(user.cart().add(first.id(), 3));
        cart(user.cart().add(second.id(), 2));

        Cart cart = cart(user.cart().applyCoupon("QA10"));

        assertThat(cart.subtotalCents()).isEqualTo(12001);
        assertThat(cart.discountCents()).isEqualTo(1200);
        assertThat(cart.shippingCents()).isEqualTo(2000);
        assertThat(cart.totalCents()).isEqualTo(12801);
    }

    @Test
    @DisplayName("[CA06.3] carrinho vazio tem todos os valores zerados")
    void emptyCart() {
        Shopper user = shopper();
        Cart empty = new Cart(List.of(), null, 0, 0, 0, 0);
        assertThat(cartOf(user)).isEqualTo(empty);

        Product item = product(500, 5);
        cart(user.cart().add(item.id(), 1));

        assertThat(cart(user.cart().remove(item.id()))).isEqualTo(empty);
    }

    private static Shopper withSubtotal(int cents) {
        Shopper user = shopper();
        cart(user.cart().add(product(cents, 1).id(), 1));
        return user;
    }
}
