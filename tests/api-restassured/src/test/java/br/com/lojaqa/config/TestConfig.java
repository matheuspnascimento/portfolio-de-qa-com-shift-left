package br.com.lojaqa.config;

/** Configuração lida de -D (prioridade) ou variáveis de ambiente. */
public final class TestConfig {
    private TestConfig() {
    }

    public static String baseUrl() {
        String url = value("baseUrl", "API_BASE_URL", "http://localhost:3000");
        return url.replaceAll("/+$", "").replaceAll("/api$", "");
    }

    public static String adminEmail() {
        return value("adminEmail", "ADMIN_EMAIL", "admin@lojaqa.test");
    }

    /** O valor padrão é apenas a massa fixa do ambiente local de teste. */
    public static String adminPassword() {
        return value("adminPassword", "ADMIN_PASSWORD", "Admin1234");
    }

    public static String openApiPath() {
        return value("openapi.path", "OPENAPI_PATH", "../../app/openapi.yaml");
    }

    private static String value(String property, String env, String fallback) {
        String value = System.getProperty(property);
        if (value == null || value.isBlank()) {
            value = System.getenv(env);
        }
        return value == null || value.isBlank() ? fallback : value;
    }
}
