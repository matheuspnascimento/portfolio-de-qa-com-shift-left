package br.com.lojaqa.tests;

import static br.com.lojaqa.data.DataFactory.PASSWORD;
import static br.com.lojaqa.data.DataFactory.email;
import static br.com.lojaqa.data.DataFactory.newUser;
import static br.com.lojaqa.data.DataFactory.unique;
import static org.assertj.core.api.Assertions.assertThat;

import br.com.lojaqa.client.Api;
import br.com.lojaqa.model.Credentials;
import br.com.lojaqa.model.NewUser;
import br.com.lojaqa.model.Session;
import io.restassured.response.Response;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("RN01 Cadastro")
class CadastroTest extends BaseTest {

    static Stream<Arguments> validNames() {
        return Stream.of(
                Arguments.of("mínimo de 3", "a".repeat(3)),
                Arguments.of("máximo de 60", "a".repeat(60)),
                Arguments.of("60 após o trim", "  " + "a".repeat(60) + "  "));
    }

    static Stream<Arguments> invalidNames() {
        return Stream.of(
                Arguments.of("vazio", ""),
                Arguments.of("2 caracteres", "ab"),
                Arguments.of("2 após o trim", "   ab   "),
                Arguments.of("só espaços", "      "),
                Arguments.of("61 caracteres", "a".repeat(61)));
    }

    static Stream<Arguments> validPasswords() {
        return Stream.of(
                Arguments.of("mínimo de 8", "abcdefg1"),
                Arguments.of("máximo de 64", "a1".repeat(32)));
    }

    static Stream<Arguments> invalidPasswords() {
        return Stream.of(
                Arguments.of("7 caracteres", "abcdef1"),
                Arguments.of("65 caracteres", "a1".repeat(32) + "a"),
                Arguments.of("sem dígito", "abcdefgh"),
                Arguments.of("sem letra", "12345678"),
                Arguments.of("vazia", ""));
    }

    @ParameterizedTest(name = " » {0}")
    @MethodSource("validNames")
    @DisplayName("[CA01.1] aceita nome")
    void acceptsName(String label, String name) {
        register(new NewUser(name, email(), PASSWORD)).then().statusCode(201);
    }

    @ParameterizedTest(name = " » {0}")
    @MethodSource("invalidNames")
    @DisplayName("[CA01.1] rejeita nome")
    void rejectsName(String label, String name) {
        assertInvalidField(register(new NewUser(name, email(), PASSWORD)), "name");
    }

    @Test
    @Tag("smoke")
    @DisplayName("[CA01.2] cadastra, autentica e normaliza o e-mail (trim + minúsculas)")
    void normalizesEmail() {
        String normalized = email();
        Response response = register(new NewUser("Pessoa de Teste", "  " + normalized.toUpperCase() + "  ", PASSWORD));

        assertThat(response.statusCode()).isEqualTo(201);
        Session session = response.as(Session.class);
        assertThat(session.user().email()).isEqualTo(normalized);
        assertThat(session.user().role()).isEqualTo("customer");
        Api.as(session.token()).cart().get().then().statusCode(200);
        Api.anonymous().auth().login(new Credentials(normalized, PASSWORD)).then().statusCode(200);
    }

    @Test
    @DisplayName("[CA01.2] e-mail duplicado, mesmo com outra caixa e espaços, retorna 409 EMAIL_TAKEN")
    void rejectsDuplicatedEmail() {
        NewUser user = newUser();
        register(user).then().statusCode(201);

        assertError(register(user), 409, "EMAIL_TAKEN");
        assertError(register(new NewUser(user.name(), " " + user.email().toUpperCase() + " ", PASSWORD)),
                409, "EMAIL_TAKEN");
    }

    @ParameterizedTest(name = " » \"{0}\"")
    @ValueSource(strings = {"", "sem-arroba.test", "usuario@", "@lojaqa.test", "com espaco@lojaqa.test", "dois@@lojaqa.test"})
    @DisplayName("[CA01.2] rejeita e-mail")
    void rejectsInvalidEmail(String invalid) {
        assertInvalidField(register(new NewUser("Pessoa de Teste", invalid, PASSWORD)), "email");
    }

    @ParameterizedTest(name = " » {0}")
    @MethodSource("validPasswords")
    @DisplayName("[CA01.3] aceita senha")
    void acceptsPassword(String label, String password) {
        register(new NewUser("Pessoa de Teste", email(), password)).then().statusCode(201);
    }

    @ParameterizedTest(name = " » {0}")
    @MethodSource("invalidPasswords")
    @DisplayName("[CA01.3] rejeita senha")
    void rejectsPassword(String label, String password) {
        assertInvalidField(register(new NewUser("Pessoa de Teste", email(), password)), "password");
    }

    @Test
    @DisplayName("[CA01.4] details[] traz todos os campos inválidos")
    void reportsEveryInvalidField() {
        Response response = register(new NewUser("a", "invalido", "123"));

        assertError(response, 400, "VALIDATION_ERROR");
        assertThat(response.jsonPath().getList("error.details.field", String.class))
                .contains("name", "email", "password");
    }

    @Test
    @DisplayName("[CA01.4] corpo vazio aponta os três campos obrigatórios")
    void reportsMissingFields() {
        Response response = register(Map.of());

        assertError(response, 400, "VALIDATION_ERROR");
        assertThat(response.jsonPath().getList("error.details.field", String.class))
                .contains("name", "email", "password");
    }

    @Test
    @DisplayName("[CA01.5] senha e hash não aparecem em nenhuma resposta")
    void neverExposesPassword() {
        String password = "Segredo" + unique();
        NewUser user = new NewUser("Pessoa de Teste", email(), password);
        Response created = register(user);
        Response duplicated = register(user);
        Response login = Api.anonymous().auth().login(new Credentials(user.email(), password));
        Response wrong = Api.anonymous().auth().login(new Credentials(user.email(), password + "x"));
        Response invalid = register(new NewUser("a", user.email(), password));

        assertThat(List.of(created.statusCode(), duplicated.statusCode(), login.statusCode(),
                wrong.statusCode(), invalid.statusCode())).containsExactly(201, 409, 200, 401, 400);
        assertThat(List.of(created, duplicated, login, wrong, invalid))
                .allSatisfy(response -> assertThat(response.asString())
                        .doesNotContain(password)
                        .doesNotContainPattern("(?i)\"(password|passwordHash|password_hash|senha|hash|salt)\"\\s*:")
                        .doesNotContainPattern("\\$(2[aby]|argon2|scrypt)"));
    }

    private static Response register(Object body) {
        // lenient: várias entradas violam de propósito o schema da requisição
        return Api.anonymous().lenient().auth().register(body);
    }

    private static void assertInvalidField(Response response, String field) {
        assertError(response, 400, "VALIDATION_ERROR");
        assertThat(response.jsonPath().getList("error.details.field", String.class)).contains(field);
    }
}
