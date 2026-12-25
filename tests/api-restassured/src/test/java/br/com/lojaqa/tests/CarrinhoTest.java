package br.com.lojaqa.tests;

import static br.com.lojaqa.data.DataFactory.product;
import static br.com.lojaqa.data.DataFactory.shopper;
import static org.assertj.core.api.Assertions.assertThat;

import br.com.lojaqa.data.Shopper;
import br.com.lojaqa.model.Cart;
import br.com.lojaqa.model.LineItem;
import br.com.lojaqa.model.Product;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("RN04 Carrinho")
class CarrinhoTest extends BaseTest {

    static Stream<Arguments> invalidQuantities() {
        return Stream.of(
                Arguments.of("zero", 0),
                Arguments.of("negativa", -1),
                Arguments.of("onze", 11),
                Arguments.of("decimal", 1.5),
                Arguments.of("texto", "2"),
                Arguments.of("nula", null));
    }

    @ParameterizedTest(name = " » {0}")
    @ValueSource(ints = {1, 10})
    @DisplayName("[CA04.1] aceita quantidade no limite")
    void acceptsBoundaryQuantity(int quantity) {
        Shopper user = shopper();
        Product item = product(500, 20);

        Cart cart = cart(user.cart().add(item.id(), quantity));

        assertThat(cart.items()).containsExactly(
                new LineItem(item.id(), item.name(), 500, quantity, 500 * quantity));
        assertThat(cartOf(user)).isEqualTo(cart);
    }

    @ParameterizedTest(name = " » {0}")
    @MethodSource("invalidQuantities")
    @DisplayName("[CA04.1] adicionar rejeita quantidade inválida")
    void rejectsInvalidQuantityOnAdd(String label, Object quantity) {
        Shopper user = shopper();
        Product item = product(500, 20);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("productId", item.id());
        body.put("quantity", quantity);

        assertError(user.api().lenient().cart().addRaw(body), 400, "VALIDATION_ERROR");
        assertThat(cartOf(user).items()).isEmpty();
    }

    @ParameterizedTest(name = " » {0}")
    @MethodSource("invalidQuantities")
    @DisplayName("[CA04.1] alterar rejeita quantidade inválida")
    void rejectsInvalidQuantityOnUpdate(String label, Object quantity) {
        Shopper user = shopper();
        Product item = product(500, 20);
        Cart before = cart(user.cart().add(item.id(), 2));
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("quantity", quantity);

        assertError(user.api().lenient().cart().updateRaw(item.id(), body), 400, "VALIDATION_ERROR");
        assertThat(cartOf(user)).isEqualTo(before);
    }

    @Test
    @Tag("smoke")
    @DisplayName("[CA04.2] adicionar produto já presente soma as quantidades até 10")
    void addingAgainSumsQuantities() {
        Shopper user = shopper();
        Product item = product(500, 20);
        cart(user.cart().add(item.id(), 4));

        Cart cart = cart(user.cart().add(item.id(), 6));

        assertThat(cart.items()).containsExactly(new LineItem(item.id(), item.name(), 500, 10, 5000));
        assertThat(cartOf(user)).isEqualTo(cart);
    }

    @Test
    @DisplayName("[CA04.2] soma acima de 10 retorna 400 e o carrinho não muda")
    void sumAboveTenIsRejected() {
        Shopper user = shopper();
        Product item = product(500, 20);
        Cart before = cart(user.cart().add(item.id(), 6));

        assertError(user.cart().add(item.id(), 5), 400, "VALIDATION_ERROR");
        assertThat(cartOf(user)).isEqualTo(before);
    }

    @Test
    @DisplayName("[CA04.3] quantidade igual ao estoque é aceita e acima retorna 409 sem alterar o carrinho")
    void stockBoundaryOnAdd() {
        Shopper user = shopper();
        Product item = product(500, 3);

        assertError(user.cart().add(item.id(), 4), 409, "INSUFFICIENT_STOCK");
        assertThat(cartOf(user).items()).isEmpty();

        Cart before = cart(user.cart().add(item.id(), 3));
        assertError(user.cart().add(item.id(), 1), 409, "INSUFFICIENT_STOCK");
        assertThat(cartOf(user)).isEqualTo(before);
    }

    @Test
    @DisplayName("[CA04.3] alterar para quantidade acima do estoque retorna 409 sem alterar o carrinho")
    void stockBoundaryOnUpdate() {
        Shopper user = shopper();
        Product item = product(500, 3);
        Cart before = cart(user.cart().add(item.id(), 2));

        assertError(user.cart().update(item.id(), 4), 409, "INSUFFICIENT_STOCK");
        assertThat(cartOf(user)).isEqualTo(before);
    }

    @Test
    @DisplayName("[CA04.3] a regra de 1 a 10 é avaliada antes do estoque")
    void rangeRuleComesBeforeStock() {
        Shopper user = shopper();
        Product item = product(500, 2);

        assertError(user.api().lenient().cart().add(item.id(), 11), 400, "VALIDATION_ERROR");
    }

    @Test
    @DisplayName("[CA04.4] o carrinho é individual por usuário")
    void cartIsPerUser() {
        Shopper owner = shopper();
        Shopper other = shopper();
        Product item = product(500, 5);
        Cart before = cart(owner.cart().add(item.id(), 2));

        assertThat(cartOf(other).items()).isEmpty();
        assertError(other.cart().update(item.id(), 1), 404, "ITEM_NOT_FOUND");
        assertError(other.cart().remove(item.id()), 404, "ITEM_NOT_FOUND");
        assertThat(cartOf(owner)).isEqualTo(before);
    }

    @Test
    @DisplayName("[CA04.5] alterar ou remover item fora do carrinho retorna 404 ITEM_NOT_FOUND")
    void unknownItem() {
        Shopper user = shopper();
        Product item = product(500, 5);

        assertError(user.cart().update(item.id(), 1), 404, "ITEM_NOT_FOUND");
        assertError(user.cart().remove(item.id()), 404, "ITEM_NOT_FOUND");
    }

    @Test
    @DisplayName("[CA04.5] item presente pode ser alterado (substitui) e removido")
    void updatesAndRemovesExistingItem() {
        Shopper user = shopper();
        Product item = product(500, 5);
        cart(user.cart().add(item.id(), 2));

        assertThat(cart(user.cart().update(item.id(), 5)).items())
                .extracting(LineItem::quantity).containsExactly(5);
        assertThat(cart(user.cart().remove(item.id())).items()).isEmpty();
        assertThat(cartOf(user).items()).isEmpty();
    }
}
