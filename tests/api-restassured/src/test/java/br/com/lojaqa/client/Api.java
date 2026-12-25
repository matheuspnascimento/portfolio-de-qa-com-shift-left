package br.com.lojaqa.client;

import br.com.lojaqa.config.TestConfig;
import br.com.lojaqa.support.ExchangeLog;
import com.atlassian.oai.validator.OpenApiInteractionValidator;
import com.atlassian.oai.validator.report.LevelResolver;
import com.atlassian.oai.validator.report.ValidationReport;
import com.atlassian.oai.validator.restassured.OpenApiValidationFilter;
import io.restassured.RestAssured;
import io.restassured.config.LogConfig;
import io.restassured.http.ContentType;
import io.restassured.specification.RequestSpecification;
import java.nio.file.Path;

/**
 * Ponto único de montagem das requisições. Toda resposta é validada contra o OpenAPI;
 * no modo "lenient" a validação da requisição é ignorada (entradas propositalmente inválidas).
 */
public final class Api {
    private static final OpenApiValidationFilter STRICT = validation(LevelResolver.defaultResolver());
    private static final OpenApiValidationFilter LENIENT = validation(LevelResolver.create()
            .withLevel("validation.request", ValidationReport.Level.IGNORE)
            .build());

    private final String token;
    private final boolean validateRequest;

    private Api(String token, boolean validateRequest) {
        this.token = token;
        this.validateRequest = validateRequest;
    }

    public static Api anonymous() {
        return new Api(null, true);
    }

    public static Api as(String token) {
        return new Api(token, true);
    }

    public Api lenient() {
        return new Api(token, false);
    }

    public AuthClient auth() {
        return new AuthClient(this);
    }

    public ProductClient products() {
        return new ProductClient(this);
    }

    public CartClient cart() {
        return new CartClient(this);
    }

    public OrderClient orders() {
        return new OrderClient(this);
    }

    RequestSpecification request() {
        RequestSpecification spec = RestAssured.given()
                .config(RestAssured.config().logConfig(LogConfig.logConfig().blacklistHeader("Authorization")))
                // a ordem importa: o log fica dentro da validação para registrar respostas fora do contrato
                .filter(validateRequest ? STRICT : LENIENT)
                .filter(new ExchangeLog())
                .baseUri(TestConfig.baseUrl())
                .basePath("/api")
                .accept(ContentType.JSON);
        if (token != null) {
            spec.header("Authorization", "Bearer " + token);
        }
        return spec;
    }

    RequestSpecification json(Object body) {
        return request().contentType("application/json").body(body);
    }

    private static OpenApiValidationFilter validation(LevelResolver levels) {
        String spec = Path.of(TestConfig.openApiPath()).toAbsolutePath().normalize().toUri().toString();
        return new OpenApiValidationFilter(OpenApiInteractionValidator.createFor(spec)
                .withBasePathOverride("/api")
                .withLevelResolver(levels)
                .build());
    }
}
