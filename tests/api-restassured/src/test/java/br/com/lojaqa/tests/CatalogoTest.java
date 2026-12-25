package br.com.lojaqa.tests;

import static br.com.lojaqa.data.DataFactory.product;
import static br.com.lojaqa.data.DataFactory.shopper;
import static br.com.lojaqa.data.DataFactory.unique;
import static org.assertj.core.api.Assertions.assertThat;

import br.com.lojaqa.client.Api;
import br.com.lojaqa.model.NewProduct;
import br.com.lojaqa.model.Product;
import io.restassured.response.Response;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@DisplayName("RN03 Catálogo")
class CatalogoTest extends BaseTest {

    @Test
    @Tag("smoke")
    @DisplayName("[CA03.1] listagem e detalhe são públicos")
    void listIsPublic() {
        Product created = product(1234, 7);

        assertThat(search(Map.of("q", created.name()))).containsExactly(created);
        Response detail = Api.anonymous().products().get(created.id());
        assertThat(detail.statusCode()).isEqualTo(200);
        assertThat(detail.as(Product.class)).isEqualTo(created);
    }

    @Test
    @DisplayName("[CA03.2] q ignora maiúsculas e acentos, nos dois sentidos")
    void searchIgnoresCaseAndAccents() {
        String marker = unique();
        Product accented = product(new NewProduct("Café Ação " + marker, "teste", 100, 1));
        String plainMarker = unique();
        Product plain = product(new NewProduct("Cafe Acao " + plainMarker, "teste", 100, 1));

        assertThat(search(Map.of("q", "CAFE ACAO " + marker))).containsExactly(accented);
        assertThat(search(Map.of("q", "cafÉ AÇÃO " + plainMarker))).containsExactly(plain);
        assertThat(search(Map.of("q", marker.substring(4, 24).toUpperCase()))).containsExactly(accented);
    }

    @Test
    @DisplayName("[CA03.3] category filtra por igualdade exata")
    void categoryIsExactMatch() {
        String category = "cat-" + unique();
        Product inCategory = product(new NewProduct("Produto " + unique(), category, 100, 1));
        product(new NewProduct("Produto " + unique(), category + "-extra", 100, 1));

        assertThat(search(Map.of("category", category))).containsExactly(inCategory);
        assertThat(search(Map.of("category", category.substring(0, category.length() - 1)))).isEmpty();
        assertThat(search(Map.of("category", category.toUpperCase()))).isEmpty();
    }

    @Test
    @DisplayName("[CA03.3] q e category se combinam com E")
    void combinesFilters() {
        String category = "cat-" + unique();
        String marker = unique();
        Product both = product(new NewProduct("Alvo " + marker, category, 100, 1));
        product(new NewProduct("Outro " + unique(), category, 100, 1));
        product(new NewProduct("Alvo " + marker, "cat-" + unique(), 100, 1));

        assertThat(search(Map.of("q", marker, "category", category))).containsExactly(both);
    }

    @Test
    @DisplayName("[CA03.4] busca sem resultado retorna 200 com lista vazia")
    void emptyResult() {
        assertThat(search(Map.of("q", "inexistente-" + unique()))).isEmpty();
    }

    @Test
    @DisplayName("[CA03.5] produto inexistente retorna 404 PRODUCT_NOT_FOUND")
    void unknownProduct() {
        assertError(Api.anonymous().products().get("inexistente-" + unique()), 404, "PRODUCT_NOT_FOUND");
    }

    @Test
    @DisplayName("[CA03.5] adicionar produto inexistente ao carrinho retorna 404 PRODUCT_NOT_FOUND")
    void cannotAddUnknownProduct() {
        assertError(shopper().cart().add("inexistente-" + unique(), 1), 404, "PRODUCT_NOT_FOUND");
    }

    private static List<Product> search(Map<String, String> filters) {
        Response response = Api.anonymous().products().list(filters);
        assertThat(response.statusCode()).isEqualTo(200);
        return List.of(response.as(Product[].class));
    }
}
