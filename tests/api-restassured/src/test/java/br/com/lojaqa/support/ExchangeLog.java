package br.com.lojaqa.support;

import io.restassured.filter.Filter;
import io.restassured.filter.FilterContext;
import io.restassured.response.Response;
import io.restassured.specification.FilterableRequestSpecification;
import io.restassured.specification.FilterableResponseSpecification;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Guarda as trocas HTTP do teste corrente para imprimi-las apenas em caso de falha.
 * O header Authorization nunca é registrado; token e senha são mascarados nos corpos.
 */
public final class ExchangeLog implements Filter {
    // Inheritable: threads criadas pelo teste (concorrência) escrevem na mesma lista.
    private static final InheritableThreadLocal<List<String>> ENTRIES = new InheritableThreadLocal<>();

    static void start() {
        ENTRIES.set(Collections.synchronizedList(new ArrayList<>()));
    }

    static String drain() {
        List<String> entries = ENTRIES.get();
        ENTRIES.remove();
        return entries == null ? "" : String.join("\n", entries);
    }

    @Override
    public Response filter(FilterableRequestSpecification request, FilterableResponseSpecification responseSpec,
                           FilterContext context) {
        Response response = context.next(request, responseSpec);
        List<String> entries = ENTRIES.get();
        if (entries != null) {
            Object body = request.getBody();
            entries.add("> " + request.getMethod() + " " + request.getURI()
                    + (body == null ? "" : "\n> " + mask(body.toString()))
                    + "\n< " + response.getStatusCode() + " " + mask(response.asString()));
        }
        return response;
    }

    private static String mask(String text) {
        return text.replaceAll("\"(token|password)\"\\s*:\\s*\"[^\"]*\"", "\"$1\":\"***\"");
    }
}
