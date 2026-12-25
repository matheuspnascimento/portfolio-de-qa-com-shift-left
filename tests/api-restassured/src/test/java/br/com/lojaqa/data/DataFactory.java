package br.com.lojaqa.data;

import br.com.lojaqa.client.Api;
import br.com.lojaqa.config.TestConfig;
import br.com.lojaqa.model.Credentials;
import br.com.lojaqa.model.NewProduct;
import br.com.lojaqa.model.NewUser;
import br.com.lojaqa.model.Order;
import br.com.lojaqa.model.Product;
import br.com.lojaqa.model.Session;
import java.util.UUID;

public final class DataFactory {
    public static final String PASSWORD = "Senha1234";

    private DataFactory() {
    }

    public static String unique() {
        return UUID.randomUUID().toString().replace("-", "");
    }

    public static String email() {
        return "qa." + unique() + "@lojaqa.test";
    }

    public static NewUser newUser() {
        return new NewUser("Pessoa de Teste", email(), PASSWORD);
    }

    public static Shopper shopper() {
        NewUser user = newUser();
        Session session = Api.anonymous().auth().register(user)
                .then().statusCode(201).extract().as(Session.class);
        return new Shopper(user.email(), user.password(), session.token());
    }

    public static Product product(int priceCents, int stock) {
        return product(new NewProduct("Produto " + unique(), "teste", priceCents, stock));
    }

    public static Product product(NewProduct body) {
        return Api.anonymous().products().createTestProduct(body)
                .then().statusCode(201).extract().as(Product.class);
    }

    public static Product reload(Product product) {
        return Api.anonymous().products().get(product.id())
                .then().statusCode(200).extract().as(Product.class);
    }

    /** Sessão administrativa; somente login correto, para nunca bloquear a conta. */
    public static Api admin() {
        Credentials credentials = new Credentials(TestConfig.adminEmail(), TestConfig.adminPassword());
        String token = Api.anonymous().auth().login(credentials)
                .then().statusCode(200).extract().as(Session.class).token();
        return Api.as(token);
    }

    public static Order order(Shopper shopper, Product product, int quantity) {
        shopper.cart().add(product.id(), quantity).then().statusCode(200);
        return shopper.orders().checkout().then().statusCode(201).extract().as(Order.class);
    }
}
