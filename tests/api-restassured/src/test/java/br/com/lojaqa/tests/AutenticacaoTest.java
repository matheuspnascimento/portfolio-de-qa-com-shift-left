package br.com.lojaqa.tests;

import static br.com.lojaqa.data.DataFactory.email;
import static br.com.lojaqa.data.DataFactory.shopper;
import static org.assertj.core.api.Assertions.assertThat;

import br.com.lojaqa.client.Api;
import br.com.lojaqa.data.Shopper;
import br.com.lojaqa.model.Credentials;
import br.com.lojaqa.model.Session;
import io.restassured.response.Response;
import java.util.function.Function;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

@DisplayName("RN02 Login e bloqueio")
class AutenticacaoTest extends BaseTest {
    private static final String WRONG = "Errada1234";

    static Stream<Arguments> protectedRoutes() {
        return Stream.of(
                route("POST /auth/logout", api -> api.auth().logout()),
                route("GET /cart", api -> api.cart().get()),
                route("POST /cart/items", api -> api.cart().add("qualquer", 1)),
                route("PUT /cart/items/{id}", api -> api.cart().update("qualquer", 1)),
                route("DELETE /cart/items/{id}", api -> api.cart().remove("qualquer")),
                route("POST /cart/coupon", api -> api.cart().applyCoupon("QA10")),
                route("DELETE /cart/coupon", api -> api.cart().removeCoupon()),
                route("GET /orders", api -> api.orders().list()),
                route("POST /orders", api -> api.orders().checkout()),
                route("GET /orders/{id}", api -> api.orders().get("qualquer")),
                route("POST /orders/{id}/pay", api -> api.orders().action("qualquer", "pay")),
                route("POST /orders/{id}/cancel", api -> api.orders().action("qualquer", "cancel")),
                route("POST /orders/{id}/ship", api -> api.orders().action("qualquer", "ship")));
    }

    private static Arguments route(String label, Function<Api, Response> call) {
        return Arguments.of(label, call);
    }

    @Test
    @Tag("smoke")
    @DisplayName("[CA02.1] credenciais corretas retornam 200 com token utilizável")
    void logsIn() {
        Shopper user = shopper();

        Response response = login(user.email(), user.password());

        assertThat(response.statusCode()).isEqualTo(200);
        Api.as(response.as(Session.class).token()).cart().get().then().statusCode(200);
    }

    @Test
    @DisplayName("[CA02.2] e-mail inexistente e senha errada têm resposta idêntica")
    void doesNotRevealAccountExistence() {
        Shopper user = shopper();

        Response wrongPassword = login(user.email(), WRONG);
        Response unknownEmail = login(email(), WRONG);

        assertError(wrongPassword, 401, "INVALID_CREDENTIALS");
        assertError(unknownEmail, 401, "INVALID_CREDENTIALS");
        assertThat(unknownEmail.asString()).isEqualTo(wrongPassword.asString());
    }

    @Test
    @Tag("smoke")
    @DisplayName("[CA02.3] três falhas respondem 401 e a 4ª tentativa, mesmo correta, retorna 423")
    void locksAfterThirdFailure() {
        Shopper user = shopper();
        for (int attempt = 1; attempt <= 3; attempt++) {
            assertError(login(user.email(), WRONG), 401, "INVALID_CREDENTIALS");
        }

        assertError(login(user.email(), user.password()), 423, "ACCOUNT_LOCKED");
        assertError(login(user.email(), WRONG), 423, "ACCOUNT_LOCKED");
    }

    @Test
    @DisplayName("[CA02.4] sucesso antes da 3ª falha zera o contador")
    void successResetsFailureCounter() {
        Shopper user = shopper();
        for (int round = 1; round <= 2; round++) {
            assertError(login(user.email(), WRONG), 401, "INVALID_CREDENTIALS");
            assertError(login(user.email(), WRONG), 401, "INVALID_CREDENTIALS");
            assertThat(login(user.email(), user.password()).statusCode()).as("rodada %d", round).isEqualTo(200);
        }
    }

    @ParameterizedTest(name = " » {0}")
    @MethodSource("protectedRoutes")
    @DisplayName("[CA02.5] rota protegida sem token retorna 401")
    void requiresToken(String label, Function<Api, Response> call) {
        assertError(call.apply(Api.anonymous().lenient()), 401, "UNAUTHENTICATED");
    }

    @ParameterizedTest(name = " » {0}")
    @MethodSource("protectedRoutes")
    @DisplayName("[CA02.5] rota protegida com token inválido retorna 401")
    void rejectsInvalidToken(String label, Function<Api, Response> call) {
        assertError(call.apply(Api.as("token-invalido-0000000000000000000000000000").lenient()),
                401, "UNAUTHENTICATED");
    }

    @Test
    @DisplayName("[CA02.6] token deixa de valer após o logout")
    void logoutRevokesToken() {
        Shopper user = shopper();
        user.cart().get().then().statusCode(200);

        user.api().auth().logout().then().statusCode(204);

        assertError(user.cart().get(), 401, "UNAUTHENTICATED");
        assertError(user.api().auth().logout(), 401, "UNAUTHENTICATED");
    }

    private static Response login(String email, String password) {
        return Api.anonymous().auth().login(new Credentials(email, password));
    }
}
